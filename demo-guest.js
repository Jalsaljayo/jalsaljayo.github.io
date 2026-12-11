// ============================================================================
// 메이드보카 (MadeVoca) 선생님 소개용 당일 무가입 원탭 체험 모듈 (demo-guest.js v78)
// - 고정 날짜 하드코딩 제거: 실제 접속일(KST) 기준 첫 화면(0ms) 즉시 노출 & 자정 자동 종료
// - 오프닝 영상(사운드 포함) 자동 재생 연동
// - 관리자 화면에서 원탭 [체험 모드 즉시 종료 (OFF)] 및 [체험 계정·기록 일괄 삭제] 지원
// ============================================================================
(function () {
  'use strict';

  const DEVICE_GUEST_STORAGE_KEY = 'madevoca_teacher_demo_v78';
  let serverDemoFlag = ''; // '', 'ON', 'ON:YYYY-MM-DD', 'OFF'
  let flagCheckedFromServer = false;
  let autoStampedTodayByAdmin = false;

  function getTodayKstStr() {
    if (typeof window.getNowKST === 'function') return window.getNowKST().date;
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function getNowKstFullStr() {
    if (typeof window.getNowKST === 'function') return window.getNowKST().full;
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ');
  }

  function isDemoGuestEmail(rawEmail) {
    return /@demo\.madevoca\.com$/i.test(String(rawEmail || '').trim());
  }

  function isDemoEffectiveOpen() {
    const today = getTodayKstStr();
    const flag = String(serverDemoFlag || '').trim().toUpperCase();
    if (flag === 'OFF') return false;
    if (flag === 'ON') return true;
    if (flag.startsWith('ON:')) return flag.slice(3).trim() === today;
    return true;
  }

  function getNaverAuthEndpoint() {
    if (typeof NAVER_AUTH_URL !== 'undefined' && NAVER_AUTH_URL) return NAVER_AUTH_URL;
    if (typeof SUPABASE_URL !== 'undefined' && SUPABASE_URL) return SUPABASE_URL + '/functions/v1/naver-auth';
    return 'https://reerlnjgvhxikcoewpsh.supabase.co/functions/v1/naver-auth';
  }

  function getOrCreateDeviceGuestInfo() {
    try {
      const raw = localStorage.getItem(DEVICE_GUEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.guestKey && parsed.guestTag) return parsed;
      }
    } catch (e) {}
    const arr = new Uint8Array(5);
    crypto.getRandomValues(arr);
    const guestKey = Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
    const guestTag = String(100 + Math.floor(Math.random() * 899));
    const info = { guestKey, guestTag };
    try { localStorage.setItem(DEVICE_GUEST_STORAGE_KEY, JSON.stringify(info)); } catch (e) {}
    return info;
  }

  function injectDemoGuestUI() {
    if (!document.getElementById('mvDemoGuestStyleV78')) {
      const st = document.createElement('style');
      st.id = 'mvDemoGuestStyleV78';
      st.textContent = `
        #mvDemoGuestBox {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 6px;
          margin-bottom: 6px;
        }
        #mvDemoGuestBox.is-closed {
          display: none !important;
        }
        .mv-demo-guest-btn {
          width: 100%;
          height: 54px;
          border: none;
          border-radius: 16px;
          background: linear-gradient(135deg, #3B82A6 0%, #2C6786 100%);
          color: #FFFFFF;
          font-size: 15.5px;
          font-weight: 800;
          letter-spacing: -0.02em;
          box-shadow: 0 8px 22px rgba(59, 130, 166, 0.28);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          transition: transform 0.12s ease, opacity 0.15s ease;
        }
        .mv-demo-guest-btn:active:not(:disabled) {
          transform: scale(0.985);
        }
        .mv-demo-guest-btn:disabled {
          opacity: 0.68;
          cursor: wait;
        }
        .mv-demo-guest-sub {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--primary-dark, #2C6786);
          text-align: center;
          line-height: 1.4;
        }
        .mv-demo-divider {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 2px 0;
          color: var(--text-muted, #8B95A1);
          font-size: 11px;
          font-weight: 600;
        }
        .mv-demo-divider::before,
        .mv-demo-divider::after {
          content: "";
          flex: 1;
          height: 1px;
          background: rgba(25, 31, 40, 0.08);
        }
        .mv-demo-profile-banner {
          background: #EEF5F9;
          border-radius: 18px;
          padding: 15px 16px;
          margin-bottom: 12px;
          display: none;
          flex-direction: column;
          gap: 9px;
        }
        .mv-demo-profile-banner.show {
          display: flex;
        }
      `;
      document.head.appendChild(st);
    }

    const socialGroup = document.querySelector('#screen-login .social-btn-group');
    if (socialGroup && !document.getElementById('mvDemoGuestBox')) {
      const wrap = document.createElement('div');
      wrap.id = 'mvDemoGuestBox';
      wrap.innerHTML = `
        <button type="button" id="btnStartDemoGuest" class="mv-demo-guest-btn" onclick="window.startTeacherDemoGuest()">
          <span>✨</span>
          <span id="demoGuestBtnLabel">회원가입 없이 바로 체험하기</span>
        </button>
        <div class="mv-demo-guest-sub">단어 AI 분석 · 고전시가 해독 · 의상실 소환을 바로 사용해 보세요</div>
        <div class="mv-demo-divider"><span>또는 내 계정으로 시작</span></div>
      `;
      socialGroup.insertBefore(wrap, socialGroup.firstElementChild);
    }

    const profPane = document.getElementById('tab-profile');
    if (profPane && !document.getElementById('mvDemoProfileExitBanner')) {
      const banner = document.createElement('div');
      banner.id = 'mvDemoProfileExitBanner';
      banner.className = 'mv-demo-profile-banner';
      banner.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span style="font-size:13.5px; font-weight:800; color:#191F28;">✨ 무가입 체험 모드로 이용 중</span>
          <span style="font-size:11px; font-weight:800; color:#2C6786; background:#FFFFFF; padding:3px 8px; border-radius:99px;">임시 세션</span>
        </div>
        <div style="font-size:12px; color:#4E5968; line-height:1.45;">
          내 단어장과 학습 기록을 계속 보관하려면 Google 또는 네이버 계정으로 시작해 보세요.
        </div>
        <button type="button" class="action-btn btn-primary" style="margin:0; padding:11px 14px; font-size:13px;" onclick="window.exitDemoGuestToLogin()">
          체험 종료 · 내 계정으로 로그인하기
        </button>
      `;
      profPane.insertBefore(banner, profPane.firstElementChild);
    }

    const adminBody = document.querySelector('#screen-admin .list-body');
    if (adminBody && !document.getElementById('mvAdminDemoControlBox')) {
      const box = document.createElement('div');
      box.id = 'mvAdminDemoControlBox';
      box.className = 'dict-upload-box';
      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
          <div style="font-size:14px; font-weight:800; color:var(--text-main);">선생님 소개용 무가입 체험 모드</div>
          <span id="mvAdminDemoStatusBadge" style="font-size:11px; font-weight:800; padding:3px 9px; border-radius:99px;">확인 중...</span>
        </div>
        <p style="font-size:11.5px; color:var(--text-sub); margin:0 0 10px 0; line-height:1.48;">
          오늘 자정이 지나면 자동으로 닫히며, 소개가 끝난 직후 <strong>[체험 모드 즉시 종료]</strong>를 누르면 코드 수정 없이 즉시 일반 로그인 화면으로 전환됩니다.
        </p>
        <div style="display:flex; gap:6px; margin-bottom:7px;">
          <button type="button" id="btnDemoModeOff" class="action-btn" style="margin:0; flex:1; padding:9.5px; font-size:12.5px; background:#FEF2F2; color:#DC2626;" onclick="window.setAdminDemoGuestMode('OFF')">체험 모드 즉시 종료 (OFF)</button>
          <button type="button" id="btnDemoModeOn" class="action-btn btn-primary" style="margin:0; flex:1; padding:9.5px; font-size:12.5px;" onclick="window.setAdminDemoGuestMode('TODAY')">오늘 체험 켜기 (ON)</button>
        </div>
        <button type="button" id="btnPurgeDemoGuests" class="action-btn" style="margin:0; width:100%; padding:9.5px; font-size:12px; background:var(--surface-muted, #F3F1EC); color:var(--text-main);" onclick="window.purgeAllDemoGuestAccounts()">
          생성된 임시 체험 계정 · 단어 · 기록 일괄 삭제하기
        </button>
      `;
      adminBody.insertBefore(box, adminBody.firstElementChild);
    }
  }

  function syncDemoVisibilityUI() {
    injectDemoGuestUI();
    const open = isDemoEffectiveOpen();

    const loginScr = document.getElementById('screen-login');
    const guestBox = document.getElementById('mvDemoGuestBox');
    if (guestBox) {
      guestBox.classList.toggle('is-closed', !open);
      guestBox.classList.toggle('show', open);
    }
    if (loginScr) {
      loginScr.classList.toggle('mv-demo-closed', !open);
    }

    const isCurGuest = Boolean(typeof myUser !== 'undefined' && myUser && isDemoGuestEmail(myUser.userId));
    const profBanner = document.getElementById('mvDemoProfileExitBanner');
    if (profBanner) profBanner.classList.toggle('show', isCurGuest);

    const badge = document.getElementById('mvAdminDemoStatusBadge');
    if (badge) {
      badge.style.background = open ? '#ECFDF5' : '#F1F5F9';
      badge.style.color = open ? '#059669' : '#64748B';
      badge.textContent = open ? ('체험 버튼 노출 중 ✓ (' + getTodayKstStr() + ')') : '종료됨 (일반 로그인 전용)';
    }
  }

  async function autoStampTodayIfAdminAndUnset() {
    if (autoStampedTodayByAdmin || !flagCheckedFromServer) return;
    if (serverDemoFlag !== '') return;
    if (typeof myUser === 'undefined' || !myUser || !myUser.isAdmin) return;
    autoStampedTodayByAdmin = true;
    const todayVal = 'ON:' + getTodayKstStr();
    try {
      await sb.from('std_dict').upsert({
        word: '__mv_demo_mode',
        definition: todayVal,
        synonyms: '없음',
        antonyms: '없음',
        updated_at: getNowKstFullStr()
      });
      serverDemoFlag = todayVal;
      syncDemoVisibilityUI();
    } catch (e) {}
  }

  async function clearClientSessionToLogin(toastMsg) {
    try {
      sessionStorage.removeItem('madevoca_last_active_tab');
      localStorage.removeItem('madevoca_last_active_tab');
      sessionStorage.removeItem('madevoca_fast_user_v34');
    } catch (e) {}
    try {
      if (typeof sb !== 'undefined' && sb && sb.auth) {
        await sb.auth.signOut();
      }
    } catch (e) {}
    try {
      if (typeof cachedAccessToken !== 'undefined') cachedAccessToken = '';
      if (typeof myUser !== 'undefined') myUser = null;
      if (typeof myWords !== 'undefined') myWords = [];
      if (typeof curItem !== 'undefined') curItem = null;
      if (typeof myGroups !== 'undefined') myGroups = [];
      if (typeof wordGroupMap !== 'undefined') wordGroupMap = {};
      if (typeof myWrongNotes !== 'undefined') myWrongNotes = [];
    } catch (e) {}
    document.documentElement.classList.remove('mv-auth-booting');
    syncDemoVisibilityUI();
    if (typeof window.showScreen === 'function') window.showScreen('screen-login');
    if (toastMsg && typeof window.showToast === 'function') window.showToast(toastMsg);
  }

  async function enforceDemoExpirationIfClosed() {
    if (!flagCheckedFromServer || isDemoEffectiveOpen()) return;
    let curEmail = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? String(myUser.userId) : '';
    if (!curEmail && typeof sb !== 'undefined' && sb && sb.auth) {
      try {
        const { data } = await sb.auth.getSession();
        curEmail = (data && data.session && data.session.user && data.session.user.email) || '';
      } catch (e) {}
    }
    if (isDemoGuestEmail(curEmail)) {
      await clearClientSessionToLogin('무가입 체험 시간이 종료되어 로그인 화면으로 전환되었습니다.');
    }
  }

  async function refreshDemoFlagFromDb() {
    syncDemoVisibilityUI();
    try {
      if (typeof sb !== 'undefined' && sb) {
        const { data, error } = await sb
          .from('std_dict')
          .select('definition')
          .eq('word', '__mv_demo_mode')
          .maybeSingle();
        if (!error) {
          serverDemoFlag = (data && data.definition) ? String(data.definition).trim() : '';
        }
      }
    } catch (e) {
    } finally {
      flagCheckedFromServer = true;
      syncDemoVisibilityUI();
      enforceDemoExpirationIfClosed();
      autoStampTodayIfAdminAndUnset();
    }
  }

  window.exitDemoGuestToLogin = async function () {
    await clearClientSessionToLogin('체험을 종료했습니다. Google 또는 네이버로 시작해 보세요!');
  };

  function primeOpeningVideoOnGesture() {
    if (window.MadeVocaSfx && typeof window.MadeVocaSfx.unlock === 'function') {
      window.MadeVocaSfx.unlock();
    }
    const openVid = document.getElementById('openingVideoPlayer');
    const openOv = document.getElementById('openingVideoOverlay');
    if (!openVid || (openOv && openOv.classList.contains('open'))) return;
    try {
      const soundOn = (typeof window.isMadeVocaSoundOn === 'function') ? Boolean(window.isMadeVocaSoundOn()) : true;
      openVid.playsInline = true;
      openVid.setAttribute('playsinline', '');
      openVid.setAttribute('webkit-playsinline', '');
      openVid.muted = !soundOn;
      openVid.volume = 0;
      const p = openVid.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          const ovNow = document.getElementById('openingVideoOverlay');
          if (!ovNow || !ovNow.classList.contains('open')) {
            try { openVid.pause(); openVid.currentTime = 0; } catch (e) {}
          }
          try { openVid.volume = 1.0; } catch (e) {}
        }).catch(function () {
          try { openVid.volume = 1.0; } catch (e) {}
        });
      } else {
        try { openVid.pause(); openVid.currentTime = 0; openVid.volume = 1.0; } catch (e) {}
      }
    } catch (e) {
      try { openVid.volume = 1.0; } catch (e2) {}
    }
  }

  window.startTeacherDemoGuest = async function () {
    const btn = document.getElementById('btnStartDemoGuest');
    const lbl = document.getElementById('demoGuestBtnLabel');
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = '체험 공간 준비 중...';

    primeOpeningVideoOnGesture();

    try {
      const info = getOrCreateDeviceGuestInfo();
      const res = await fetch(getNaverAuthEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'demo_guest',
          guestKey: info.guestKey,
          guestTag: info.guestTag
        })
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data || !data.ok || !data.demoSession) {
        if (data && data.authUrl) {
          alert('수파베이스 Edge Functions의 [naver-auth]에 동봉된 naver-auth-v78-demo.txt 코드를 먼저 배포해 주세요!');
        } else {
          alert((data && data.error) ? data.error : '체험 공간 연결에 실패했습니다. 다시 한 번 눌러주세요.');
          await refreshDemoFlagFromDb();
        }
        return;
      }

      try {
        localStorage.removeItem('madevoca_opening_seen_' + data.email);
      } catch (e) {}
      const openVid = document.getElementById('openingVideoPlayer');
      if (openVid) {
        try { openVid.volume = 1.0; } catch (e) {}
      }

      if (typeof cachedAccessToken !== 'undefined') {
        cachedAccessToken = data.demoSession.access_token;
      }

      const { data: setRes, error: setErr } = await sb.auth.setSession({
        access_token: data.demoSession.access_token,
        refresh_token: data.demoSession.refresh_token
      });
      if (setErr) throw setErr;

      const userAlreadyReady = Boolean(typeof myUser !== 'undefined' && myUser);
      if (setRes && setRes.user && !userAlreadyReady && typeof handleAuthenticatedUser === 'function') {
        await handleAuthenticatedUser(setRes.user);
      }
      syncDemoVisibilityUI();
    } catch (err) {
      alert('체험 시작 중 오류가 발생했습니다: ' + ((err && err.message) || err));
    } finally {
      if (btn) btn.disabled = false;
      if (lbl) lbl.textContent = '회원가입 없이 바로 체험하기';
    }
  };

  window.setAdminDemoGuestMode = async function (mode) {
    if (typeof myUser === 'undefined' || !myUser || !myUser.isAdmin) return;
    const isOff = (mode === 'OFF');
    const nextVal = isOff ? 'OFF' : ('ON:' + getTodayKstStr());
    const btnOff = document.getElementById('btnDemoModeOff');
    const btnOn = document.getElementById('btnDemoModeOn');
    if (btnOff) btnOff.disabled = true;
    if (btnOn) btnOn.disabled = true;

    try {
      let savedOk = false;
      try {
        const token = (typeof getSafeAccessToken === 'function') ? await getSafeAccessToken() : '';
        if (token) {
          const res = await fetch(getNaverAuthEndpoint(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify({ action: 'set_demo_mode', mode: isOff ? 'OFF' : 'TODAY' })
          });
          const rJson = await res.json().catch(() => null);
          if (res.ok && rJson && rJson.ok) savedOk = true;
        }
      } catch (eEdge) {}

      if (!savedOk) {
        const { error } = await sb.from('std_dict').upsert({
          word: '__mv_demo_mode',
          definition: nextVal,
          synonyms: '없음',
          antonyms: '없음',
          updated_at: getNowKstFullStr()
        });
        if (error) throw error;
      }

      serverDemoFlag = nextVal;
      syncDemoVisibilityUI();
      if (typeof window.showToast === 'function') {
        window.showToast(
          isOff
            ? '체험 모드가 즉시 종료되어 로그인 화면에서 숨겨졌습니다.'
            : '오늘 자정까지 무가입 체험 버튼이 활성화되었습니다.'
        );
      }
    } catch (err) {
      alert('체험 모드 설정 변경 실패: ' + ((err && err.message) || err));
    } finally {
      if (btnOff) btnOff.disabled = false;
      if (btnOn) btnOn.disabled = false;
    }
  };

  async function executePurgeDemoGuests() {
    const btn = document.getElementById('btnPurgeDemoGuests');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '임시 체험 계정 및 기록 정리 중...';
    }
    try {
      const token = (typeof getSafeAccessToken === 'function') ? await getSafeAccessToken() : '';
      const res = await fetch(getNaverAuthEndpoint(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ action: 'purge_demo_guests' })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.error) || '일괄 삭제 처리 실패');
      }
      if (typeof window.loadAdminData === 'function') window.loadAdminData();
      if (typeof window.showToast === 'function') {
        window.showToast(`정리 완료! 임시 체험 계정 ${data.deletedAuthUsers || 0}개와 테스트 기록을 모두 삭제했습니다.`);
      }
    } catch (err) {
      alert('체험 계정 정리 중 오류가 발생했습니다: ' + ((err && err.message) || err));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '생성된 임시 체험 계정 · 단어 · 기록 일괄 삭제하기';
      }
    }
  }

  window.purgeAllDemoGuestAccounts = function () {
    if (typeof myUser === 'undefined' || !myUser || !myUser.isAdmin) return;
    const descMsg = '선생님들이 체험하며 생성한 모든 임시 계정(@demo.madevoca.com)과 단어·리그·의상실 기록을 일괄 삭제할까요?\n(실제 가입한 교사·학생 데이터는 절대 삭제되지 않습니다.)';
    if (typeof window.openMvActionSheet === 'function') {
      window.openMvActionSheet({
        title: '임시 체험 계정 일괄 삭제',
        desc: descMsg,
        confirmText: '일괄 삭제하기',
        danger: true,
        onConfirm: function () {
          const md = document.getElementById('mvUniversalActionModal');
          if (md) md.classList.remove('open');
          executePurgeDemoGuests();
        }
      });
    } else if (confirm(descMsg)) {
      executePurgeDemoGuests();
    }
  };

  function installDemoLifecycleHooks() {
    injectDemoGuestUI();
    syncDemoVisibilityUI();
    refreshDemoFlagFromDb();

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__demoV78Hooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        syncDemoVisibilityUI();
        enforceDemoExpirationIfClosed();
        autoStampTodayIfAdminAndUnset();
        return r;
      };
      window.setupUserView.__demoV78Hooked = true;
    }

    if (typeof window.loadMyProfileTab === 'function' && !window.loadMyProfileTab.__demoV78Hooked) {
      const origProf = window.loadMyProfileTab;
      window.loadMyProfileTab = function () {
        const r = origProf.apply(this, arguments);
        syncDemoVisibilityUI();
        return r;
      };
      window.loadMyProfileTab.__demoV78Hooked = true;
    }

    if (typeof window.openAdminScreen === 'function' && !window.openAdminScreen.__demoV78Hooked) {
      const origAdm = window.openAdminScreen;
      window.openAdminScreen = function () {
        const r = origAdm.apply(this, arguments);
        refreshDemoFlagFromDb();
        return r;
      };
      window.openAdminScreen.__demoV78Hooked = true;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installDemoLifecycleHooks);
  } else {
    installDemoLifecycleHooks();
  }
})();
