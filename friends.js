// ============================================================================
// 메이드보카 (MadeVoca) 7자리 고유 아이디(@영문숫자6자리) · 친구 추가 · 상호 소환권 +10장 초대 모듈 (friends.js v57)
// - 고유 아이디 규격: '@' + 영문 대문자·숫자 결합 6자리 = 총 7자리 (예: @K7M2P9)
// - 내 고유 아이디로 신규 회원가입 시 초대한 사람 + 가입한 사람 모두 소환권 +10장 즉시 지급 & 자동 친구 연결
// - A안 '밀리의 서재 × 토스 × 듀오링고' 웜 미니멀 디자인 시스템 100% 통일
// ============================================================================
(function () {
  'use strict';

  const LETTERS_CLEAR = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const DIGITS_CLEAR = '23456789';
  const PENDING_REF_STORAGE_KEY = 'madevoca_pending_referral_v57';

  const friendState = {
    userId: '',
    myPublicCode: '',
    sqlReady: false,
    syncInFlight: null,
    lastSyncAt: 0,
    activeTab: 'LIST', // 'LIST' | 'FIND'
    friends: [],
    receivedRequests: [],
    sentRequests: [],
    referralCount: 0,
    referralTicketsEarned: 0,
    canRedeemReferral: false,
    referredByCode: '',
    referredByName: '',
    searchQuery: '',
    searchBusy: false,
    searchResult: null,
    actionBusyCode: '',
    redeemBusy: false
  };

  const friendProfileLookup = new Map();

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizePublicCodeInput(raw) {
    const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    return clean ? ('@' + clean) : '';
  }

  window.formatReferralInputEl = function (inpEl) {
    if (!inpEl) return;
    const raw = inpEl.value;
    if (!raw || raw === '@') {
      inpEl.value = raw === '@' ? '@' : '';
      return;
    }
    inpEl.value = normalizePublicCodeInput(raw);
  };

  // 페이지 진입 즉시(OAuth 리다이렉트 전 0ms) 주소창의 ?ref=@XXXXXX 또는 ?invite=XXXXXX 자동 캡처 보존
  (function captureUrlReferralParamOnBoot() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const rawRef = params.get('ref') || params.get('invite') || params.get('code') || '';
      // 주의: OAuth authorization code(?code=...)와 구분하기 위해 ref/invite 우선, 6~7자리만 허용
      const explicitRef = params.get('ref') || params.get('invite') || '';
      if (explicitRef) {
        const norm = normalizePublicCodeInput(explicitRef);
        if (/^@[A-Z0-9]{6}$/.test(norm)) {
          localStorage.setItem(PENDING_REF_STORAGE_KEY, norm);
        }
      }
    } catch (e) {}
  })();

  function isValidSevenCharPublicCode(codeStr) {
    const s = String(codeStr || '').trim().toUpperCase();
    return /^@[A-Z0-9]{6}$/.test(s) && /[A-Z]/.test(s) && /[0-9]/.test(s);
  }

  function isSearchablePublicCode(codeStr) {
    const s = String(codeStr || '').trim().toUpperCase();
    return /^@[A-Z0-9]{6}$/.test(s);
  }

  function deriveFallbackPublicCode(emailOrUid) {
    const seedStr = String(emailOrUid || 'guest').trim().toLowerCase();
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x01000193 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      const c = seedStr.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + i * 31);
      h2 = Math.imul(h2, 2246822519) >>> 0;
    }
    const chars = [
      LETTERS_CLEAR[h1 % LETTERS_CLEAR.length],
      DIGITS_CLEAR[(h1 >>> 5) % DIGITS_CLEAR.length],
      LETTERS_CLEAR[(h1 >>> 10) % LETTERS_CLEAR.length],
      DIGITS_CLEAR[(h2 >>> 3) % DIGITS_CLEAR.length],
      LETTERS_CLEAR[(h2 >>> 9) % LETTERS_CLEAR.length],
      LETTERS_CLEAR[(h2 >>> 15) % LETTERS_CLEAR.length]
    ];
    for (let i = chars.length - 1; i > 0; i--) {
      const j = ((i % 2 === 0 ? h1 : h2) >>> (i * 3)) % (i + 1);
      const tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    return '@' + chars.join('');
  }

  function getMyEffectivePublicCode() {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) return '';
    if (isValidSevenCharPublicCode(friendState.myPublicCode)) {
      return friendState.myPublicCode.toUpperCase();
    }
    if (isValidSevenCharPublicCode(myUser.publicCode)) {
      return String(myUser.publicCode).toUpperCase();
    }
    try {
      const cached = localStorage.getItem('madevoca_pubcode_v56_' + myUser.userId);
      if (isValidSevenCharPublicCode(cached)) return cached.toUpperCase();
    } catch (e) {}
    return deriveFallbackPublicCode(myUser.userId);
  }

  function setMyPublicCode(codeStr, fromServer) {
    if (!codeStr || typeof myUser === 'undefined' || !myUser || !myUser.userId) return;
    const norm = String(codeStr).trim().toUpperCase();
    if (!isSearchablePublicCode(norm)) return;
    friendState.myPublicCode = norm;
    myUser.publicCode = norm;
    if (fromServer) {
      try { localStorage.setItem('madevoca_pubcode_v56_' + myUser.userId, norm); } catch (e) {}
    }
    if (typeof window.__syncFastSnapWithGroups === 'function') {
      try { window.__syncFastSnapWithGroups(); } catch (e) {}
    }
  }

  window.copyMyPublicCode = async function (customCode) {
    const code = String(customCode || getMyEffectivePublicCode() || '').trim();
    if (!code) return;
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(10);
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch (e) {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e2) {}
    }
    if (typeof window.showToast === 'function') {
      window.showToast(`고유 아이디 ${code} 복사 완료!`);
    }
  };

  window.shareMyInviteLink = async function () {
    const myCode = getMyEffectivePublicCode();
    if (!myCode) return;
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(12);

    const baseOrigin = (location.protocol === 'http:' || location.protocol === 'https:') && location.hostname !== 'localhost' && !location.hostname.endsWith('github.io')
      ? (location.origin + location.pathname)
      : 'https://madevoca.com/';
    const cleanBase = baseOrigin.replace(/index\.html$/i, '');
    const shareUrl = `${cleanBase}?ref=${encodeURIComponent(myCode.slice(1))}`;
    const shareText = `[메이드보카] 회원가입할 때 내 고유 아이디 ${myCode} 를 입력하면 우리 둘 다 캐릭터 소환권 +10장을 바로 받아요!`;

    if (navigator.share && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: '메이드보카 친구 초대 (+10회 소환권)',
          text: shareText,
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const fullCopy = `${shareText}\n${shareUrl}`;
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(fullCopy);
        copied = true;
      }
    } catch (e) {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = fullCopy;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e2) {}
    }
    if (typeof window.showToast === 'function') {
      window.showToast(`초대 링크와 아이디(${myCode})가 복사되었어요!`);
    }
  };

  function getRelationshipByCode(publicCode) {
    const norm = String(publicCode || '').trim().toUpperCase();
    if (!norm) return { status: 'NONE' };
    if (norm === getMyEffectivePublicCode()) return { status: 'ME' };
    if (friendState.friends.some((f) => String(f.publicCode || '').toUpperCase() === norm)) {
      return { status: 'FRIEND' };
    }
    const rec = friendState.receivedRequests.find((r) => String(r.publicCode || '').toUpperCase() === norm);
    if (rec) return { status: 'RECEIVED', req: rec };
    const snt = friendState.sentRequests.find((r) => String(r.publicCode || '').toUpperCase() === norm);
    if (snt) return { status: 'SENT', req: snt };
    return { status: 'NONE' };
  }

  // --------------------------------------------------------------------------
  // 1. 모달 DOM & 초대 보상 축하 모달 & 진입 카드 주입
  // --------------------------------------------------------------------------
  function ensureFriendsModalDom() {
    if (!document.getElementById('mvFriendsModal')) {
      const modal = document.createElement('div');
      modal.className = 'modal-overlay';
      modal.id = 'mvFriendsModal';
      modal.style.zIndex = '720';
      modal.onclick = function (e) {
        if (e.target === modal) window.closeFriendsModal();
      };
      modal.innerHTML = `
        <div class="bottom-sheet mv-friends-sheet">
          <div class="mv-fr-topbar">
            <div class="mv-fr-title">친구 · 초대</div>
            <button type="button" class="mv-mp-close-btn" aria-label="닫기" onclick="window.closeFriendsModal()">✕</button>
          </div>

          <div class="mv-fr-invite-banner">
            <div class="mv-frib-top">
              <div class="mv-frib-code-wrap">
                <span class="mv-frib-eyebrow">내 고유 아이디</span>
                <strong id="mvFriendsModalMyCode" class="mv-frib-code">@------</strong>
                <button type="button" class="mv-frib-copy-chip" onclick="window.copyMyPublicCode()">복사</button>
              </div>
              <span id="mvFriendsReferralStatPill" class="mv-frib-stat-pill">서로 소환권 +10장</span>
            </div>
            <div class="mv-frib-bottom">
              <span class="mv-frib-desc">내 아이디로 친구가 가입하면 <strong>둘 다 소환권 10장</strong> 지급!</span>
              <button type="button" class="mv-frib-share-btn" onclick="window.shareMyInviteLink()">초대 공유</button>
            </div>
          </div>

          <div class="mv-fr-seg-tabs" role="tablist">
            <button type="button" id="mvFrTabList" class="mv-fr-seg-btn active" onclick="window.switchFriendsModalTab('LIST')">
              <span>내 친구</span>
              <span id="mvFrTabListCnt" class="mv-fr-tab-cnt">0</span>
            </button>
            <button type="button" id="mvFrTabFind" class="mv-fr-seg-btn" onclick="window.switchFriendsModalTab('FIND')">
              <span>아이디 검색 · 요청</span>
              <span id="mvFrTabReqBadge" class="mv-fr-req-badge" style="display:none;">0</span>
            </button>
          </div>

          <div id="mvFriendsBodyHost" class="mv-fr-body-host"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    if (!document.getElementById('mvReferralCelebOverlay')) {
      const ov = document.createElement('div');
      ov.id = 'mvReferralCelebOverlay';
      ov.className = 'mv-streak-celeb-overlay';
      ov.onclick = function (e) {
        if (e.target === ov) ov.classList.remove('open');
      };
      document.body.appendChild(ov);
    }
  }

  function showReferralTicketCelebModal(opts) {
    ensureFriendsModalDom();
    const o = opts || {};
    const ov = document.getElementById('mvReferralCelebOverlay');
    if (!ov) return;

    // 오프닝 영상이 재생 중일 때는 화면을 가리지 않고 토스트만 표시
    const openVid = document.getElementById('openingVideoOverlay');
    if (openVid && openVid.classList.contains('open')) return;

    const ticketsAdded = Math.max(10, Number(o.ticketsAdded) || 10);
    const pillTxt = o.isInviter ? '🎁 친구 초대 성공 보상' : '🎁 초대 코드 가입 보상';
    const headlineTxt = `소환권 +${ticketsAdded}장 도착!`;
    const subTxt = o.desc || '친구와 서로 캐릭터 소환권 10장씩 받았어요!';

    const ticketSvg = '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 0 0 3V15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a1.5 1.5 0 0 0 0-3Z"/><path d="M13 7v10"/></svg>';

    ov.innerHTML = `
      <div class="mv-streak-celeb-card">
        <div class="mv-sc-pill">${esc(pillTxt)}</div>
        <h3 class="mv-sc-title">${esc(headlineTxt)}</h3>
        <div class="mv-sc-emblem-wrap">
          <div class="mv-sc-ring"></div>
          <div class="mv-sc-core">${ticketSvg}</div>
        </div>
        <div style="font-size:13px; font-weight:600; color:var(--text-sub); line-height:1.45; margin-bottom:14px;">
          ${esc(subTxt)}
        </div>
        <div class="mv-sc-xp-box">
          <span class="mv-sc-xp-val">+${ticketsAdded}장</span>
          <span class="mv-sc-xp-lbl">의상실 소환 티켓</span>
        </div>
        <div style="display:flex; gap:8px; margin-top:4px;">
          <button type="button" class="action-btn" style="flex:1; background:var(--surface-muted); color:var(--text-main);" onclick="document.getElementById('mvReferralCelebOverlay').classList.remove('open')">확인</button>
          <button type="button" class="action-btn btn-primary" style="flex:1.25;" onclick="document.getElementById('mvReferralCelebOverlay').classList.remove('open'); if(window.closeFriendsModal) window.closeFriendsModal(); if(window.openAvatarStudio) window.openAvatarStudio('ROULETTE');">10회 소환 가기</button>
        </div>
      </div>
    `;
    ov.classList.add('open');

    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate([40, 45, 75, 45, 135]);
      } else if (typeof window.triggerHaptic === 'function') {
        window.triggerHaptic([40, 45, 110]);
      }
    } catch (e) {}
    if (typeof window.playRewardSound === 'function') window.playRewardSound('GOLD');
    if (typeof window.fireConfetti === 'function') window.fireConfetti(true);
  }

  function ensureFriendsEntryPoints() {
    ensureFriendsModalDom();

    // 1) 주간리그(#tab-rank) 상단 우측 [친구] 버튼
    const leagueTopRight = document.querySelector('#tab-rank .mv-league-top-bar > div:last-child');
    if (leagueTopRight && !document.getElementById('mvLeagueTopFriendsBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'mvLeagueTopFriendsBtn';
      btn.className = 'mv-league-top-btn mv-league-friends-btn';
      btn.onclick = function () {
        const nextTab = friendState.receivedRequests.length > 0 ? 'FIND' : 'LIST';
        window.openFriendsModal(nextTab);
      };
      btn.innerHTML = `
        <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
        <span>친구</span>
        <span id="mvLeagueFriendsDot" class="mv-fr-notif-dot" style="display:none;"></span>
      `;
      leagueTopRight.insertBefore(btn, leagueTopRight.firstElementChild);
    }

    // 2) 내 정보(#tab-profile) [고유 아이디 · 친구 초대 (+10장)] 카드
    const heroCard = document.querySelector('#tab-profile .mv-profile-hero-card');
    if (heroCard && !document.getElementById('mvProfileFriendsCard')) {
      const card = document.createElement('div');
      card.id = 'mvProfileFriendsCard';
      card.className = 'profile-box-card mv-profile-friends-card';
      card.innerHTML = `
        <div class="mv-pfc-code-row">
          <div class="mv-pfc-left">
            <span class="mv-pfc-label">내 고유 아이디</span>
            <strong id="profMyPublicCodeText" class="mv-pfc-code">@------</strong>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="mv-fr-copy-btn" onclick="window.copyMyPublicCode()">복사</button>
            <button type="button" class="mv-fr-share-gold-btn" onclick="window.shareMyInviteLink()">초대 +10장</button>
          </div>
        </div>
        <button type="button" class="mv-prof-manage-entry-btn mv-pfc-open-btn" onclick="window.openFriendsModal()">
          <div class="mv-pme-left">
            <span class="mv-pme-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </span>
            <div class="mv-pme-texts">
              <span class="mv-pme-title">친구 목록 · 아이디 검색</span>
              <span id="profInviteSubText" class="mv-pme-sub">내 아이디로 친구 가입 시 서로 소환권 +10장</span>
            </div>
          </div>
          <div class="mv-pme-right">
            <span id="profFriendsReqPill" class="mv-pfc-req-pill" style="display:none;">요청 0</span>
            <span id="profFriendsCountMeta" class="mv-pme-badge">0명</span>
            <span class="mv-pme-chevron">›</span>
          </div>
        </button>
      `;
      heroCard.insertAdjacentElement('afterend', card);
    }

    // 3) 내 정보 상단 이름 옆 @고유아이디 칩
    const sumNameEl = document.getElementById('profSummaryName');
    if (sumNameEl && !document.getElementById('profHeroHandleChip')) {
      const wrap = document.createElement('div');
      wrap.className = 'mv-prof-name-inline-row';
      sumNameEl.parentNode.insertBefore(wrap, sumNameEl);
      wrap.appendChild(sumNameEl);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.id = 'profHeroHandleChip';
      chip.className = 'mv-prof-hero-handle-chip';
      chip.title = '터치하여 고유 아이디 복사';
      chip.onclick = function () { window.copyMyPublicCode(); };
      chip.innerText = '@------';
      wrap.appendChild(chip);
    }

    // 4) [내 정보 관리] 바텀시트 안 고유 아이디 행
    const manageModal = document.getElementById('myInfoManageModal');
    const manageAccBox = manageModal ? manageModal.querySelector('.mv-manage-info-box') : null;
    if (manageAccBox && !document.getElementById('mvManagePublicCodeBox')) {
      const codeBox = document.createElement('div');
      codeBox.id = 'mvManagePublicCodeBox';
      codeBox.className = 'mv-manage-info-box';
      codeBox.innerHTML = `
        <span class="mv-manage-info-lbl">고유 아이디</span>
        <div style="display:flex; align-items:center; gap:7px;">
          <strong id="manageModalPublicCode" style="font-size:13.5px; font-weight:800; color:var(--primary-dark); letter-spacing:0.02em;">@------</strong>
          <button type="button" class="mv-fr-copy-btn sm" onclick="window.copyMyPublicCode()">복사</button>
        </div>
      `;
      manageAccBox.insertAdjacentElement('afterend', codeBox);
    }
  }

  function refreshFriendsEntryWidgets() {
    ensureFriendsEntryPoints();
    const myCode = getMyEffectivePublicCode() || '@------';
    const fCnt = friendState.friends.length;
    const reqCnt = friendState.receivedRequests.length;

    ['profMyPublicCodeText', 'profHeroHandleChip', 'manageModalPublicCode', 'mvFriendsModalMyCode'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerText = myCode;
    });

    const statPill = document.getElementById('mvFriendsReferralStatPill');
    if (statPill) {
      statPill.innerText = friendState.referralCount > 0
        ? `초대 ${friendState.referralCount}명 · +${friendState.referralTicketsEarned}장 획득`
        : '서로 소환권 +10장';
    }

    const invSub = document.getElementById('profInviteSubText');
    if (invSub) {
      invSub.innerText = friendState.referralCount > 0
        ? `초대 누적 ${friendState.referralCount}명 (+${friendState.referralTicketsEarned}장 획득) · 친구 가입 시 서로 +10장`
        : '내 아이디로 친구 가입 시 서로 소환권 +10장';
    }

    const fCntEl = document.getElementById('profFriendsCountMeta');
    if (fCntEl) fCntEl.innerText = `${fCnt}명`;

    const reqPill = document.getElementById('profFriendsReqPill');
    if (reqPill) {
      reqPill.style.display = reqCnt > 0 ? 'inline-flex' : 'none';
      reqPill.innerText = `요청 ${reqCnt}`;
    }

    const lgDot = document.getElementById('mvLeagueFriendsDot');
    if (lgDot) lgDot.style.display = reqCnt > 0 ? 'inline-block' : 'none';

    const navProf = document.getElementById('navBtnProfile');
    if (navProf) {
      navProf.style.position = 'relative';
      let pDot = document.getElementById('mvNavProfileFriendDot');
      if (reqCnt > 0) {
        if (!pDot) {
          pDot = document.createElement('span');
          pDot.id = 'mvNavProfileFriendDot';
          pDot.className = 'mv-nav-friend-req-dot';
          navProf.appendChild(pDot);
        }
        pDot.style.display = 'block';
      } else if (pDot) {
        pDot.style.display = 'none';
      }
    }

    const tabListCnt = document.getElementById('mvFrTabListCnt');
    if (tabListCnt) tabListCnt.innerText = String(fCnt);

    const tabReqBadge = document.getElementById('mvFrTabReqBadge');
    if (tabReqBadge) {
      tabReqBadge.style.display = reqCnt > 0 ? 'inline-flex' : 'none';
      tabReqBadge.innerText = String(reqCnt);
    }
  }

  // --------------------------------------------------------------------------
  // 2. 서버 동기화 & 초대 보상 수령 처리 (redeem_referral_signup_bonus)
  // --------------------------------------------------------------------------
  async function syncWalletAfterTicketReward() {
    if (typeof window.forceSyncAvatarState === 'function') {
      try { await window.forceSyncAvatarState(); } catch (e) {}
    }
    if (typeof window.syncAllXpLeagueAvatarSnapshot === 'function') {
      try { await window.syncAllXpLeagueAvatarSnapshot(true); } catch (e) {}
    }
    if (typeof window.refreshAllAvatarWidgets === 'function') {
      try { window.refreshAllAvatarWidgets(); } catch (e) {}
    }
  }

  async function redeemSignupReferral(rawCode, opts) {
    const o = opts || {};
    const code = normalizePublicCodeInput(rawCode);
    if (!isSearchablePublicCode(code)) {
      if (!o.fromOnboarding && typeof window.showToast === 'function') {
        window.showToast('@ 뒤에 영문·숫자 6자리(총 7자리)를 입력해 주세요.');
      }
      return { ok: false, rewarded: false };
    }
    if (code === getMyEffectivePublicCode()) {
      if (typeof window.showToast === 'function') {
        window.showToast('본인의 고유 아이디는 초대 코드로 입력할 수 없어요.');
      }
      return { ok: false, rewarded: false };
    }
    if (typeof sb === 'undefined' || !sb || friendState.redeemBusy) {
      return { ok: false, rewarded: false };
    }

    friendState.redeemBusy = true;
    if (isFriendsModalOpen()) renderFriendsModalBody();

    try {
      const { data, error } = await sb.rpc('redeem_referral_signup_bonus', { p_inviter_code: code });
      if (error) {
        const msg = String(error.message || '');
        if (!o.fromOnboarding && typeof window.showToast === 'function') {
          if (msg.includes('ALREADY_REDEEMED')) window.showToast('이미 초대 코드 보상을 수령한 계정입니다.');
          else if (msg.includes('INVITER_NOT_FOUND')) window.showToast('존재하지 않는 초대 아이디예요.');
          else if (msg.includes('CANNOT_REFER_SELF')) window.showToast('본인의 고유 아이디는 입력할 수 없어요.');
          else if (msg.includes('MUTUAL_REFERRAL_BLOCKED')) window.showToast('내가 초대한 친구의 아이디는 역으로 등록할 수 없어요.');
          else if (msg.includes('SIGNUP_WINDOW_EXPIRED')) window.showToast('초대 코드는 신규 가입 시(24시간 이내)에만 등록할 수 있어요.');
          else window.showToast('초대 코드 확인 중 오류가 발생했어요.');
        }
        return { ok: false, rewarded: false };
      }

      if (data && data.ok && data.rewarded) {
        friendState.canRedeemReferral = false;
        friendState.referredByCode = data.inviterCode || code;
        friendState.referredByName = data.inviterName || '친구';
        try { localStorage.removeItem(PENDING_REF_STORAGE_KEY); } catch (e) {}

        await syncWalletAfterTicketReward();
        await syncFriendsDashboard(true);

        if (!o.fromOnboarding) {
          showReferralTicketCelebModal({
            isInviter: false,
            ticketsAdded: Number(data.ticketsAdded) || 10,
            desc: `${friendState.referredByName}(${friendState.referredByCode})님과 자동으로 친구가 되고 서로 소환권 +10장을 받았어요!`
          });
        }
        return {
          ok: true,
          rewarded: true,
          inviterName: friendState.referredByName,
          inviterCode: friendState.referredByCode,
          ticketsAdded: Number(data.ticketsAdded) || 10
        };
      }
    } catch (e) {
    } finally {
      friendState.redeemBusy = false;
      if (isFriendsModalOpen()) renderFriendsModalBody();
    }
    return { ok: false, rewarded: false };
  }

  window.submitGraceReferralCode = async function () {
    const inp = document.getElementById('inpGraceReferralCode');
    const val = inp ? inp.value : '';
    await redeemSignupReferral(val, { fromOnboarding: false });
  };

  async function syncFriendsDashboard(forceNow) {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) {
      refreshFriendsEntryWidgets();
      return null;
    }

    const uid = String(myUser.userId).toLowerCase().trim();
    if (friendState.userId !== uid) {
      friendState.userId = uid;
      friendState.myPublicCode = '';
      friendState.friends = [];
      friendState.receivedRequests = [];
      friendState.sentRequests = [];
      friendState.referralCount = 0;
      friendState.referralTicketsEarned = 0;
      friendState.canRedeemReferral = false;
      friendState.referredByCode = '';
      friendState.referredByName = '';
      friendState.searchQuery = '';
      friendState.searchResult = null;
      friendState.lastSyncAt = 0;
    }

    refreshFriendsEntryWidgets();

    if (typeof sb === 'undefined' || !sb) return friendState;
    const nowMs = Date.now();
    if (!forceNow && friendState.sqlReady && (nowMs - friendState.lastSyncAt) < 4000) {
      return friendState;
    }
    if (friendState.syncInFlight) return friendState.syncInFlight;

    friendState.syncInFlight = (async () => {
      try {
        const { data, error } = await sb.rpc('get_my_friends_dashboard');
        if (!error && data && data.ok) {
          friendState.sqlReady = true;
          friendState.lastSyncAt = Date.now();
          if (data.myPublicCode) setMyPublicCode(data.myPublicCode, true);
          friendState.friends = Array.isArray(data.friends) ? data.friends : [];
          friendState.receivedRequests = Array.isArray(data.receivedRequests) ? data.receivedRequests : [];
          friendState.sentRequests = Array.isArray(data.sentRequests) ? data.sentRequests : [];
          friendState.referralCount = Math.max(0, Number(data.referralCount) || 0);
          friendState.referralTicketsEarned = Math.max(0, Number(data.referralTicketsEarned) || (friendState.referralCount * 10));
          friendState.canRedeemReferral = Boolean(data.canRedeemReferral);
          friendState.referredByCode = String(data.referredByCode || '');
          friendState.referredByName = String(data.referredByName || '');

          // 내 고유 아이디로 새로 가입한 친구가 있어 미확인 소환권 보상이 도착한 경우!
          const unseen = Array.isArray(data.unseenReferralRewards) ? data.unseenReferralRewards : [];
          if (unseen.length > 0) {
            try { await sb.rpc('ack_my_referral_notifications'); } catch (eAck) {}
            await syncWalletAfterTicketReward();

            const totalAdded = unseen.reduce((acc, r) => acc + (Number(r && r.tickets) || 10), 0);
            const firstFriend = unseen[0] ? (unseen[0].inviteeName || '새 친구') : '새 친구';
            const whoDesc = unseen.length === 1
              ? `내 고유 아이디로 ${firstFriend}님이 새로 가입해 소환권 +${totalAdded}장이 지급되었어요!`
              : `내 고유 아이디로 ${firstFriend}님 외 ${unseen.length - 1}명이 가입해 소환권 +${totalAdded}장이 지급되었어요!`;

            showReferralTicketCelebModal({
              isInviter: true,
              ticketsAdded: totalAdded,
              desc: whoDesc
            });
          }
        } else {
          const { data: codeRes, error: codeErr } = await sb.rpc('ensure_my_public_code');
          if (!codeErr && codeRes && codeRes.publicCode) {
            setMyPublicCode(codeRes.publicCode, true);
          }
        }
      } catch (e) {
      } finally {
        friendState.syncInFlight = null;
        refreshFriendsEntryWidgets();
        if (isFriendsModalOpen()) renderFriendsModalBody();
        if (window.MadeVocaPublicProfile && typeof window.MadeVocaPublicProfile.refreshActionSlot === 'function') {
          window.MadeVocaPublicProfile.refreshActionSlot();
        }
      }
      return friendState;
    })();

    return friendState.syncInFlight;
  }

  // --------------------------------------------------------------------------
  // 3. 친구 모달 렌더링 (탭 1: 내 친구 / 탭 2: 아이디 검색 · 요청 · 초대코드)
  // --------------------------------------------------------------------------
  function renderAvatarAndBadgePairHtml(member) {
    const m = member || {};
    const avHtml = (window.MadeVocaAvatar && typeof window.MadeVocaAvatar.renderAvatar === 'function')
      ? `<div class="league-member-avatar">${window.MadeVocaAvatar.renderAvatar(m.avatar || {}, { size: 38, animate: false, showBg: true })}</div>`
      : '';
    const badgeHtml = (m.repBadge && window.MadeVocaAchievements && typeof window.MadeVocaAchievements.renderLeagueInlineBadge === 'function')
      ? window.MadeVocaAchievements.renderLeagueInlineBadge(m.repBadge, { isMe: false, size: 38, allowParentClick: true })
      : '';
    return `${badgeHtml}${avHtml}`;
  }

  function renderFriendsModalBody() {
    const host = document.getElementById('mvFriendsBodyHost');
    if (!host) return;

    const btnList = document.getElementById('mvFrTabList');
    const btnFind = document.getElementById('mvFrTabFind');
    if (btnList) btnList.classList.toggle('active', friendState.activeTab === 'LIST');
    if (btnFind) btnFind.classList.toggle('active', friendState.activeTab === 'FIND');

    if (friendState.activeTab === 'LIST') {
      if (friendState.friends.length === 0) {
        host.innerHTML = `
          <div class="mv-fr-empty-box">
            <div class="mv-fr-empty-title">아직 추가한 친구가 없어요</div>
            <div class="mv-fr-empty-sub">@7자리 아이디 검색 또는 초대 링크 공유로 친구를 맺어 보세요</div>
            <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
              <button type="button" class="mv-fr-empty-cta" onclick="window.switchFriendsModalTab('FIND')">+ 아이디 검색</button>
              <button type="button" class="mv-fr-empty-cta gold" onclick="window.shareMyInviteLink()">초대하고 +10장 받기</button>
            </div>
          </div>
        `;
        return;
      }

      const sorted = [...friendState.friends].sort((a, b) => {
        const xpDiff = (Number(b.weeklyXp) || 0) - (Number(a.weeklyXp) || 0);
        if (xpDiff !== 0) return xpDiff;
        return (Number(b.streak) || 1) - (Number(a.streak) || 1);
      });

      const listHtml = sorted.map((f, idx) => {
        const r = idx + 1;
        const rClass = r === 1 ? 'r1' : (r === 2 ? 'r2' : (r === 3 ? 'r3' : ''));
        const fKey = 'fr_' + idx;
        friendProfileLookup.set(fKey, f);
        const codeStr = normalizePublicCodeInput(f.publicCode || '');

        return `
          <div class="mv-fr-member-card" onclick="window.openFriendMemberProfile('${fKey}')">
            <div class="mv-fr-member-left">
              <div class="league-rank-badge ${rClass}">${r}</div>
              ${renderAvatarAndBadgePairHtml(f)}
              <div style="min-width:0; margin-left:2px;">
                <div class="mv-fr-name-line">
                  <span class="mv-fr-name">${esc(f.userName || '익명')}</span>
                  ${codeStr ? `<span class="mv-row-handle-tag">${esc(codeStr)}</span>` : ''}
                </div>
                <div class="mv-fr-sub-line">
                  <span>연속 ${Number(f.streak) || 1}일</span>
                  <span>·</span>
                  <span>★ ${Number(f.weeklyGold) || 0}</span>
                </div>
              </div>
            </div>
            <div class="mv-fr-member-right">
              <span class="mv-fr-xp-txt" title="연속 학습 보너스를 포함한 이번 주 총 획득 경험치">주간 총 ${Number(f.weeklyXp) || 0} XP</span>
              <button type="button" class="mv-fr-del-icon-btn" title="친구 끊기" onclick="event.stopPropagation(); window.confirmRemoveFriendByKey('${fKey}')">✕</button>
            </div>
          </div>
        `;
      }).join('');

      host.innerHTML = `<div class="mv-fr-list-wrap">${listHtml}</div>`;
      return;
    }

    // 탭 2: 아이디 검색 · 요청 (+ 신규 가입 24시간 내 초대 코드 미입력자 구제 슬롯)
    let graceReferralHtml = '';
    if (friendState.canRedeemReferral) {
      let savedPending = '';
      try { savedPending = localStorage.getItem(PENDING_REF_STORAGE_KEY) || ''; } catch (e) {}
      graceReferralHtml = `
        <div class="mv-fr-grace-ref-card">
          <div class="mv-fr-grace-head">
            <span>🎁 가입 초대 아이디 입력 (신규 1회)</span>
            <strong style="color:#B45309;">서로 소환권 +10장</strong>
          </div>
          <div class="mv-fr-grace-row">
            <input
              type="text"
              id="inpGraceReferralCode"
              maxlength="7"
              class="mv-fr-grace-input"
              placeholder="초대한 친구 @아이디 7자리"
              value="${esc(savedPending)}"
              oninput="window.formatReferralInputEl(this)"
              onkeydown="if(event.key==='Enter'){event.preventDefault(); window.submitGraceReferralCode();}"
            />
            <button type="button" class="mv-fr-grace-btn" ${friendState.redeemBusy ? 'disabled' : ''} onclick="window.submitGraceReferralCode()">
              ${friendState.redeemBusy ? '확인 중...' : '+10장 받기'}
            </button>
          </div>
        </div>
      `;
    } else if (friendState.referredByCode) {
      graceReferralHtml = `
        <div class="mv-fr-referred-done-chip">
          <span>가입 초대 보상 수령 완료 · <strong>${esc(friendState.referredByName || '친구')} (${esc(friendState.referredByCode)})</strong></span>
          <span style="color:#059669; font-weight:800;">+10장 ✓</span>
        </div>
      `;
    }

    let searchResHtml = '';
    const sr = friendState.searchResult;
    if (friendState.searchBusy) {
      searchResHtml = `<div class="mv-fr-search-msg">고유 아이디를 조회하고 있어요...</div>`;
    } else if (sr) {
      if (sr.errorMsg) {
        searchResHtml = `<div class="mv-fr-search-msg warn">${esc(sr.errorMsg)}</div>`;
      } else if (!sr.found || !sr.member) {
        searchResHtml = `<div class="mv-fr-search-msg">일치하는 @고유아이디 회원을 찾지 못했어요.</div>`;
      } else {
        const m = sr.member;
        const codeStr = normalizePublicCodeInput(m.publicCode || '');
        const sKey = 'search_hit';
        friendProfileLookup.set(sKey, m);
        const rel = sr.isMe ? 'ME' : (getRelationshipByCode(codeStr).status !== 'NONE' ? getRelationshipByCode(codeStr).status : (sr.friendStatus || 'NONE'));

        let actBtnHtml = '';
        const isBusy = (friendState.actionBusyCode === codeStr);
        if (rel === 'ME') {
          actBtnHtml = `<span class="mv-fr-state-pill">내 아이디</span>`;
        } else if (rel === 'FRIEND') {
          actBtnHtml = `<span class="mv-fr-state-pill friend">친구 ✓</span>`;
        } else if (rel === 'SENT') {
          actBtnHtml = `<button type="button" class="mv-fr-act-btn ghost" ${isBusy ? 'disabled' : ''} onclick="event.stopPropagation(); window.respondToFriendByCode('${esc(codeStr)}', 'CANCEL')">신청 취소</button>`;
        } else if (rel === 'RECEIVED') {
          actBtnHtml = `<button type="button" class="mv-fr-act-btn gold" ${isBusy ? 'disabled' : ''} onclick="event.stopPropagation(); window.respondToFriendByCode('${esc(codeStr)}', 'ACCEPT')">수락</button>`;
        } else {
          actBtnHtml = `<button type="button" class="mv-fr-act-btn primary" ${isBusy ? 'disabled' : ''} onclick="event.stopPropagation(); window.sendFriendRequestByCode('${esc(codeStr)}')">+ 친구 신청</button>`;
        }

        searchResHtml = `
          <div class="mv-fr-search-hit-card" onclick="window.openFriendMemberProfile('${sKey}')">
            <div class="mv-fr-member-left">
              ${renderAvatarAndBadgePairHtml(m)}
              <div style="min-width:0; margin-left:2px;">
                <div class="mv-fr-name-line">
                  <span class="mv-fr-name">${esc(m.userName || '익명')}</span>
                  <span class="mv-row-handle-tag">${esc(codeStr)}</span>
                </div>
                <div class="mv-fr-sub-line">
                  <span>연속 ${Number(m.streak) || 1}일</span>
                  <span>·</span>
                  <span title="연속 학습 보너스를 포함한 이번 주 총 획득 경험치">주간 총 ${Number(m.weeklyXp) || 0} XP</span>
                </div>
              </div>
            </div>
            <div style="flex-shrink:0;">${actBtnHtml}</div>
          </div>
        `;
      }
    }

    let receivedHtml = '';
    if (friendState.receivedRequests.length > 0) {
      const rows = friendState.receivedRequests.map((r, idx) => {
        const codeStr = normalizePublicCodeInput(r.publicCode || '');
        const rKey = 'rec_' + idx;
        friendProfileLookup.set(rKey, r);
        const isBusy = (friendState.actionBusyCode === codeStr);
        return `
          <div class="mv-fr-req-card received" onclick="window.openFriendMemberProfile('${rKey}')">
            <div class="mv-fr-member-left">
              ${renderAvatarAndBadgePairHtml(r)}
              <div style="min-width:0; margin-left:2px;">
                <div class="mv-fr-name-line">
                  <span class="mv-fr-name">${esc(r.userName || '익명')}</span>
                  <span class="mv-row-handle-tag">${esc(codeStr)}</span>
                </div>
                <div class="mv-fr-sub-line">친구 요청을 보냈어요</div>
              </div>
            </div>
            <div class="mv-fr-req-btns">
              <button type="button" class="mv-fr-act-btn primary" ${isBusy ? 'disabled' : ''} onclick="event.stopPropagation(); window.respondToFriendByCode('${esc(codeStr)}', 'ACCEPT')">수락</button>
              <button type="button" class="mv-fr-act-btn ghost" ${isBusy ? 'disabled' : ''} onclick="event.stopPropagation(); window.respondToFriendByCode('${esc(codeStr)}', 'REJECT')">거절</button>
            </div>
          </div>
        `;
      }).join('');
      receivedHtml = `
        <div class="mv-fr-sec-block">
          <div class="mv-fr-sec-title">받은 친구 요청 <strong>${friendState.receivedRequests.length}</strong></div>
          ${rows}
        </div>
      `;
    }

    let sentHtml = '';
    if (friendState.sentRequests.length > 0) {
      const rows = friendState.sentRequests.map((r, idx) => {
        const codeStr = normalizePublicCodeInput(r.publicCode || '');
        const sKey = 'snt_' + idx;
        friendProfileLookup.set(sKey, r);
        const isBusy = (friendState.actionBusyCode === codeStr);
        return `
          <div class="mv-fr-req-card" onclick="window.openFriendMemberProfile('${sKey}')">
            <div class="mv-fr-member-left">
              ${renderAvatarAndBadgePairHtml(r)}
              <div style="min-width:0; margin-left:2px;">
                <div class="mv-fr-name-line">
                  <span class="mv-fr-name">${esc(r.userName || '익명')}</span>
                  <span class="mv-row-handle-tag">${esc(codeStr)}</span>
                </div>
                <div class="mv-fr-sub-line">수락 대기 중</div>
              </div>
            </div>
            <button type="button" class="mv-fr-act-btn ghost" ${isBusy ? 'disabled' : ''} onclick="event.stopPropagation(); window.respondToFriendByCode('${esc(codeStr)}', 'CANCEL')">취소</button>
          </div>
        `;
      }).join('');
      sentHtml = `
        <div class="mv-fr-sec-block">
          <div class="mv-fr-sec-title">보낸 요청 <strong>${friendState.sentRequests.length}</strong></div>
          ${rows}
        </div>
      `;
    }

    host.innerHTML = `
      <div class="mv-fr-search-box">
        <div class="mv-fr-search-input-wrap">
          <input
            type="text"
            id="inpFriendPublicCodeSearch"
            maxlength="7"
            class="mv-fr-search-input"
            placeholder="@영문숫자 6자리 친구 검색 (예: @A7K3M9)"
            value="${esc(friendState.searchQuery)}"
            oninput="window.onFriendCodeInputChange(this)"
            onkeydown="if(event.key==='Enter'){event.preventDefault(); window.submitFriendCodeSearch();}"
          />
          ${friendState.searchQuery ? `<button type="button" class="mv-fr-search-clear" onclick="window.clearFriendCodeSearch()">✕</button>` : ''}
        </div>
        <button type="button" class="mv-fr-search-btn" ${friendState.searchBusy ? 'disabled' : ''} onclick="window.submitFriendCodeSearch()">검색</button>
      </div>
      ${searchResHtml}
      ${graceReferralHtml}
      ${receivedHtml}
      ${sentHtml}
    `;
  }

  // --------------------------------------------------------------------------
  // 4. 검색 · 친구 신청 · 수락/거절/삭제 액션 핸들러
  // --------------------------------------------------------------------------
  window.onFriendCodeInputChange = function (inpEl) {
    if (!inpEl) return;
    const raw = inpEl.value;
    if (!raw || raw === '@') {
      friendState.searchQuery = raw === '@' ? '@' : '';
      return;
    }
    const formatted = normalizePublicCodeInput(raw);
    inpEl.value = formatted;
    friendState.searchQuery = formatted;
  };

  window.clearFriendCodeSearch = function () {
    friendState.searchQuery = '';
    friendState.searchResult = null;
    renderFriendsModalBody();
    const inp = document.getElementById('inpFriendPublicCodeSearch');
    if (inp) inp.focus();
  };

  window.submitFriendCodeSearch = async function () {
    const inp = document.getElementById('inpFriendPublicCodeSearch');
    const code = normalizePublicCodeInput(inp ? inp.value : friendState.searchQuery);
    friendState.searchQuery = code;

    if (!isSearchablePublicCode(code)) {
      if (typeof window.showToast === 'function') {
        window.showToast('@ 뒤에 영문·숫자 6자리(총 7자리)를 입력해 주세요.');
      }
      if (inp) inp.focus();
      return;
    }

    if (typeof sb === 'undefined' || !sb) return;
    friendState.searchBusy = true;
    renderFriendsModalBody();

    try {
      const { data, error } = await sb.rpc('search_member_by_public_code', { p_code: code });
      if (error) {
        const msg = String(error.message || '');
        friendState.searchResult = {
          found: false,
          errorMsg: (msg.includes('search_member_by_public_code') || msg.includes('PGRST202'))
            ? '친구 검색 서버와 일시적으로 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
            : '검색 중 일시적인 통신 오류가 발생했어요.'
        };
      } else if (data && data.ok) {
        friendState.searchResult = {
          found: Boolean(data.found),
          isMe: Boolean(data.isMe),
          friendStatus: data.friendStatus || 'NONE',
          member: data.member || null
        };
      } else {
        friendState.searchResult = { found: false };
      }
    } catch (e) {
      friendState.searchResult = { found: false, errorMsg: '검색 중 통신 오류가 발생했어요.' };
    } finally {
      friendState.searchBusy = false;
      renderFriendsModalBody();
    }
  };

  window.sendFriendRequestByCode = async function (targetCode) {
    const code = normalizePublicCodeInput(targetCode);
    if (!isSearchablePublicCode(code) || friendState.actionBusyCode) return;
    if (code === getMyEffectivePublicCode()) {
      if (typeof window.showToast === 'function') window.showToast('본인에게는 친구 신청을 보낼 수 없어요.');
      return;
    }

    friendState.actionBusyCode = code;
    if (isFriendsModalOpen()) renderFriendsModalBody();
    if (window.MadeVocaPublicProfile && typeof window.MadeVocaPublicProfile.refreshActionSlot === 'function') {
      window.MadeVocaPublicProfile.refreshActionSlot();
    }

    try {
      const { data, error } = await sb.rpc('send_friend_request', { p_target_code: code });
      if (error) {
        const msg = String(error.message || '');
        if (msg.includes('send_friend_request') || msg.includes('PGRST202')) {
          console.warn('[MadeVoca Friends RPC]', msg); if (typeof window.showToast === 'function') window.showToast('친구 신청 서버 연결이 지연되고 있어요. 잠시 후 다시 시도해 주세요.');
        } else {
          if (typeof window.showToast === 'function') window.showToast('친구 신청 처리 중 오류가 발생했어요.');
        }
        return;
      }

      if (data && data.ok) {
        if (typeof window.triggerHaptic === 'function') window.triggerHaptic(14);
        if (data.status === 'AUTO_ACCEPTED') {
          if (typeof window.playRewardSound === 'function') window.playRewardSound('GOLD');
          if (typeof window.showToast === 'function') window.showToast('상대방도 요청을 보내 바로 친구가 되었어요! 🎉');
        } else if (data.status === 'ALREADY_FRIEND') {
          if (typeof window.showToast === 'function') window.showToast('이미 등록된 친구입니다.');
        } else if (data.status === 'ALREADY_SENT') {
          if (typeof window.showToast === 'function') window.showToast('이미 친구 신청을 보냈습니다.');
        } else {
          if (typeof window.playRewardSound === 'function') window.playRewardSound('SILVER');
          if (typeof window.showToast === 'function') window.showToast('친구 신청을 보냈어요!');
        }
        await syncFriendsDashboard(true);
      }
    } catch (e) {
    } finally {
      friendState.actionBusyCode = '';
      if (isFriendsModalOpen()) renderFriendsModalBody();
      if (window.MadeVocaPublicProfile && typeof window.MadeVocaPublicProfile.refreshActionSlot === 'function') {
        window.MadeVocaPublicProfile.refreshActionSlot();
      }
    }
  };

  window.respondToFriendByCode = async function (targetCode, actionType) {
    const code = normalizePublicCodeInput(targetCode);
    if (!isSearchablePublicCode(code) || friendState.actionBusyCode) return;

    friendState.actionBusyCode = code;
    if (isFriendsModalOpen()) renderFriendsModalBody();
    if (window.MadeVocaPublicProfile && typeof window.MadeVocaPublicProfile.refreshActionSlot === 'function') {
      window.MadeVocaPublicProfile.refreshActionSlot();
    }

    try {
      const { data, error } = await sb.rpc('respond_friend_request', {
        p_target_code: code,
        p_action: actionType
      });
      if (!error && data && data.ok) {
        if (typeof window.triggerHaptic === 'function') window.triggerHaptic(12);
        if (actionType === 'ACCEPT') {
          if (typeof window.playRewardSound === 'function') window.playRewardSound('GOLD');
          if (typeof window.showToast === 'function') window.showToast('새 친구가 추가되었어요! 🎉');
        } else if (actionType === 'REJECT') {
          if (typeof window.showToast === 'function') window.showToast('친구 요청을 거절했어요.');
        } else if (actionType === 'CANCEL') {
          if (typeof window.showToast === 'function') window.showToast('보낸 친구 신청을 취소했어요.');
        } else if (actionType === 'REMOVE') {
          if (typeof window.showToast === 'function') window.showToast('친구 목록에서 삭제했어요.');
        }
        await syncFriendsDashboard(true);
      }
    } catch (e) {
    } finally {
      friendState.actionBusyCode = '';
      if (isFriendsModalOpen()) renderFriendsModalBody();
      if (window.MadeVocaPublicProfile && typeof window.MadeVocaPublicProfile.refreshActionSlot === 'function') {
        window.MadeVocaPublicProfile.refreshActionSlot();
      }
    }
  };

  window.confirmRemoveFriendByKey = function (lookupKey) {
    const m = friendProfileLookup.get(lookupKey);
    if (!m) return;
    window.confirmRemoveFriend(m.publicCode, m.userName || '친구');
  };

  window.confirmRemoveFriend = function (targetCode, targetName) {
    const code = normalizePublicCodeInput(targetCode);
    if (!code) return;
    if (typeof window.openMvActionSheet === 'function') {
      window.openMvActionSheet({
        title: '친구를 끊을까요?',
        desc: `${targetName || '선택한 회원'}(${code})님을 내 친구 목록에서 삭제합니다.`,
        confirmText: '친구 끊기',
        cancelText: '취소',
        danger: true,
        onConfirm: function () {
          window.respondToFriendByCode(code, 'REMOVE');
        }
      });
    } else if (confirm(`${targetName}(${code})님을 친구 목록에서 삭제할까요?`)) {
      window.respondToFriendByCode(code, 'REMOVE');
    }
  };

  window.openFriendMemberProfile = function (lookupKey) {
    const m = friendProfileLookup.get(lookupKey);
    if (!m || typeof window.openMemberProfileModal !== 'function') return;
    window.openMemberProfileModal(m);
  };

  function renderProfileActionHtml(vm) {
    if (!vm || vm.isMe) return '';
    const code = normalizePublicCodeInput(vm.publicCode || '');
    if (!code) return '';

    const rel = getRelationshipByCode(code).status;
    const effectiveRel = (rel !== 'NONE') ? rel : (vm.friendStatus || 'NONE');
    const isBusy = (friendState.actionBusyCode === code);

    friendProfileLookup.set('modal_cur', { publicCode: code, userName: vm.userName || '친구' });
    if (effectiveRel === 'FRIEND') {
      return `
        <div class="mv-mp-self-btn-row">
          <span class="mv-mp-friend-badge">친구 ✓</span>
          <button type="button" class="mv-mp-mini-btn" ${isBusy ? 'disabled' : ''} onclick="window.confirmRemoveFriendByKey('modal_cur')">친구 끊기</button>
        </div>
      `;
    }
    if (effectiveRel === 'RECEIVED') {
      return `
        <div class="mv-mp-self-btn-row">
          <button type="button" class="mv-mp-mini-btn gold" ${isBusy ? 'disabled' : ''} onclick="window.respondToFriendByCode('${esc(code)}', 'ACCEPT')">친구 수락하기</button>
          <button type="button" class="mv-mp-mini-btn" ${isBusy ? 'disabled' : ''} onclick="window.respondToFriendByCode('${esc(code)}', 'REJECT')">거절</button>
        </div>
      `;
    }
    if (effectiveRel === 'SENT') {
      return `
        <div class="mv-mp-self-btn-row">
          <button type="button" class="mv-mp-mini-btn" ${isBusy ? 'disabled' : ''} onclick="window.respondToFriendByCode('${esc(code)}', 'CANCEL')">친구 신청됨 · 취소</button>
        </div>
      `;
    }
    return `
      <div class="mv-mp-self-btn-row">
        <button type="button" class="mv-mp-mini-btn primary" ${isBusy ? 'disabled' : ''} onclick="window.sendFriendRequestByCode('${esc(code)}')">+ 친구 신청</button>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. 모달 열기 / 닫기 / 라이프사이클 훅
  // --------------------------------------------------------------------------
  function isFriendsModalOpen() {
    const m = document.getElementById('mvFriendsModal');
    return Boolean(m && m.classList.contains('open'));
  }

  window.openFriendsModal = function (tabMode) {
    ensureFriendsEntryPoints();
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(10);
    if (tabMode === 'LIST' || tabMode === 'FIND') {
      friendState.activeTab = tabMode;
    } else if (friendState.receivedRequests.length > 0 && friendState.friends.length === 0) {
      friendState.activeTab = 'FIND';
    }
    refreshFriendsEntryWidgets();
    renderFriendsModalBody();
    const modal = document.getElementById('mvFriendsModal');
    if (modal) modal.classList.add('open');
    syncFriendsDashboard(true);
  };

  window.closeFriendsModal = function () {
    const modal = document.getElementById('mvFriendsModal');
    if (modal) modal.classList.remove('open');
  };

  window.switchFriendsModalTab = function (tabMode) {
    friendState.activeTab = (tabMode === 'FIND') ? 'FIND' : 'LIST';
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(8);
    renderFriendsModalBody();
  };

  function installFriendsLifecycleHooks() {
    ensureFriendsEntryPoints();
    refreshFriendsEntryWidgets();

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__mvFriendsHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        syncFriendsDashboard(true);
        return r;
      };
      window.setupUserView.__mvFriendsHooked = true;
    }

    if (typeof window.syncMyInfoManageUI === 'function' && !window.syncMyInfoManageUI.__mvFriendsHooked) {
      const origSyncProf = window.syncMyInfoManageUI;
      window.syncMyInfoManageUI = function () {
        const r = origSyncProf.apply(this, arguments);
        refreshFriendsEntryWidgets();
        return r;
      };
      window.syncMyInfoManageUI.__mvFriendsHooked = true;
    }

    if (typeof window.loadRanking === 'function' && !window.loadRanking.__mvFriendsHooked) {
      const origLoadRank = window.loadRanking;
      window.loadRanking = async function () {
        const r = await origLoadRank.apply(this, arguments);
        ensureFriendsEntryPoints();
        refreshFriendsEntryWidgets();
        return r;
      };
      window.loadRanking.__mvFriendsHooked = true;
    }

    // 앱/탭으로 다시 돌아왔을 때도 새 초대 보상이 도착했는지 조용히 확인
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && typeof myUser !== 'undefined' && myUser && myUser.userId) {
        if (Date.now() - friendState.lastSyncAt > 15000) {
          syncFriendsDashboard(true);
        }
      }
    });

    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      syncFriendsDashboard(true);
    }
  }

  window.MadeVocaFriends = {
    getMyPublicCode: getMyEffectivePublicCode,
    normalizePublicCodeInput,
    isValidSevenCharPublicCode,
    redeemSignupReferral,
    syncFromServer: syncFriendsDashboard,
    openModal: window.openFriendsModal,
    closeModal: window.closeFriendsModal,
    isOpen: isFriendsModalOpen,
    getRelationshipByCode,
    renderProfileActionHtml
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installFriendsLifecycleHooks);
  } else {
    installFriendsLifecycleHooks();
  }
})();
