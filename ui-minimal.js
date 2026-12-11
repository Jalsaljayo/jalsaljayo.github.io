// ============================================================================
// 메이드보카 (MadeVoca) 웜 미니멀 UI 다이어트 모듈 (ui-minimal-v3.js · 1~3단계 통합)
// - 1단계: 로그인 · 내 단어장 · 내 정보 · 공통 모달 미니멀화
// - 2단계: 4단계 단어 학습(#screen-builder) · 고전시가 해독(#tab-poem) 미니멀화
// - 3단계: 활동·기록 3칸 벤토 위젯 · 말해보카식 포커스 퀴즈 · 슬림 오답노트 & 배지
// ============================================================================
(function () {
  'use strict';

  let mvWrongExpanded = false;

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

  function formatMinimalMeaningHtml(rawMeaningText) {
    const text = String(rawMeaningText || '').trim();
    const match = text.match(/^\[(기본형:\s*[^\]]+|고전시가\s*·\s*[^\]]+)\]\s*(.*)$/);
    if (match) {
      const chipLabel = match[1].replace(/^기본형:\s*/, '').replace(/^고전시가\s*·\s*/, '');
      return `<span class="mv-base-chip">${esc(chipLabel)}</span>${esc(match[2])}`;
    }
    return esc(text);
  }

  // ==========================================================================
  // [1단계] 로그인 · 내 단어장 · 내 정보 · 공통 모달 다이어트
  // ==========================================================================
  function simplifyLoginScreen() {
    const socialGroup = document.querySelector('#screen-login .social-btn-group');
    if (socialGroup && !socialGroup.dataset.mvSimplified) {
      socialGroup.dataset.mvSimplified = '1';
      const noteDiv = socialGroup.lastElementChild;
      if (noteDiv && noteDiv.querySelector('.btn-link-sm') && !noteDiv.querySelector('a[href*="privacy.html"]')) {
        noteDiv.className = 'mv-login-links';
        noteDiv.removeAttribute('style');
        noteDiv.innerHTML = `
          <a class="btn-link-sm" href="https://madevoca.com/about.html">서비스 소개</a>
          <span>·</span>
          <a class="btn-link-sm" href="https://madevoca.com/privacy.html#terms">이용약관</a>
          <span>·</span>
          <a class="btn-link-sm" href="https://madevoca.com/privacy.html">개인정보처리방침</a>
        `;
      }
    }
  }

  function simplifyWordsTabStatic() {
    const searchInp = document.getElementById('inpWordSearch');
    if (searchInp) searchInp.placeholder = '단어, 뜻 검색';
  }

  function wrapGroupFilterBar() {
    if (typeof window.renderGroupFilterBar !== 'function' || window.renderGroupFilterBar.__mvWrapped) return;
    const orig = window.renderGroupFilterBar;
    const wrapped = function () {
      const res = orig.apply(this, arguments);
      const firstChip = document.querySelector('#groupFilterBar .group-chip');
      if (firstChip && firstChip.innerText.trim() === '전체 그룹') {
        firstChip.innerText = '전체 그룹';
      }
      return res;
    };
    wrapped.__mvWrapped = true;
    window.renderGroupFilterBar = wrapped;
  }

  function wrapRenderMyListForMinimalCards() {
    if (typeof window.renderMyList !== 'function' || window.renderMyList.__mvStep1Wrapped) return;
    const origRender = window.renderMyList;
    const wrapped = function () {
      const res = origRender.apply(this, arguments);

      // 레벨 카드 우측 XP 보조 문구 단축 ('다음 레벨까지 100 XP' -> '다음 -100 XP')
      const xpNextEl = document.getElementById('xpNextText');
      if (xpNextEl) {
        const m = xpNextEl.innerText.match(/(\d+)\s*XP/);
        if (m) xpNextEl.innerText = `다음 레벨까지 ${m[1]} XP`;
      }

      // 3단계 벤토 위젯 실시간 동기화
      syncActivityBentoUI();

      const container = document.getElementById('wordListContainer');
      if (!container) return res;

      const cards = container.querySelectorAll('.word-item-card');
      if (cards.length === 0) {
        const isSearching = Boolean(
          (typeof searchQuery !== 'undefined' && searchQuery) ||
          (typeof groupFilter !== 'undefined' && groupFilter !== 'ALL') ||
          (typeof starFilter !== 'undefined' && starFilter !== 'ALL') ||
          (typeof smartWordFilter !== 'undefined' && smartWordFilter !== 'ALL')
        );
        container.innerHTML = isSearching
          ? `<div class="mv-empty-state"><div class="mv-empty-title">조건에 맞는 단어가 없어요</div><div class="mv-empty-sub">다른 필터를 선택하거나 필터를 초기화해 보세요</div><button type="button" class="mv-empty-reset-btn" onclick="resetAllWordFilters()">필터 · 검색 초기화</button></div>`
          : `<div class="mv-empty-state"><div class="mv-empty-title">첫 단어를 추가해 보세요</div><div class="mv-empty-sub">우측 상단 ＋ 버튼 또는 고전시가 탭</div></div>`;
        return res;
      }

      cards.forEach((card) => {
        const csvTag = card.querySelector('.word-csv-tag');
        if (csvTag) csvTag.innerText = 'CSV';

        const leftCol = card.firstElementChild;
        if (leftCol && leftCol.children.length >= 2) {
          const meanEl = leftCol.children[1];
          if (meanEl && !meanEl.dataset.mvFormatted) {
            const rawTxt = meanEl.innerText || '';
            meanEl.className = 'mv-word-meaning';
            meanEl.removeAttribute('style');
            meanEl.innerHTML = `<span class="mv-word-meaning-body">${formatMinimalMeaningHtml(rawTxt)}</span><span class="mv-word-meaning-mask-pill">터치하여 뜻 확인</span>`;
            meanEl.dataset.mvFormatted = '1';
          }
        }
      });
      return res;
    };
    wrapped.__mvStep1Wrapped = true;
    window.renderMyList = wrapped;
  }

  function simplifyProfileTab() {
    const profPane = document.getElementById('tab-profile');
    if (!profPane || profPane.dataset.mvSimplified === '1') return;
    profPane.dataset.mvSimplified = '1';

    const directChildren = Array.from(profPane.children);
    if (directChildren[0] && directChildren[0].innerText.includes('내 정보')) {
      directChildren[0].style.display = 'none';
    }

    const cards = profPane.querySelectorAll('.profile-box-card');
    if (typeof window.syncMyInfoManageUI === 'function') {
      window.syncMyInfoManageUI();
    }

    if (cards[1]) {
      const headerFlex = cards[1].firstElementChild;
      if (headerFlex) {
        headerFlex.style.marginBottom = '2px';
        headerFlex.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:14px; font-weight:800;">단어장 파일 관리 (CSV)</span>
            <button type="button" class="mv-info-icon-btn" title="CSV 안내" onclick="showToast('CSV 등록 단어는 0 XP로 추가되며, 직접 3·4단계 학습 시 XP가 적립됩니다.')">?</button>
          </div>
          <button type="button" onclick="downloadCsvTemplate()" style="background:none; border:none; color:var(--primary); font-size:12px; font-weight:700; cursor:pointer; padding:0;">양식 받기</button>
        `;
        const descDiv = headerFlex.nextElementSibling;
        if (descDiv && descDiv.tagName === 'DIV' && !descDiv.classList.contains('csv-btn-grid')) {
          descDiv.style.display = 'none';
        }
      }
      const impSpan = document.querySelector('#btnImportCsv span:last-child');
      if (impSpan) impSpan.innerText = '불러오기';
      const expSpan = document.querySelector('#btnExportCsv span:last-child');
      if (expSpan) expSpan.innerText = '내보내기';
    }

    if (cards.length >= 5) {
      cards[2].style.display = 'none';
      cards[3].style.display = 'none';
      cards[4].style.display = 'none';

      const settingsGroup = document.createElement('div');
      settingsGroup.className = 'mv-settings-group';
      settingsGroup.innerHTML = `
        <button type="button" class="mv-setting-row" onclick="playOpeningVideo(true)">
          <span>오프닝 영상 다시보기</span>
          <span class="mv-setting-chevron">재생 ›</span>
        </button>
        <button type="button" class="mv-setting-row" onclick="logoutStudent()">
          <span>로그아웃</span>
          <span class="mv-setting-chevron">›</span>
        </button>
        <button type="button" class="mv-setting-row danger" onclick="confirmAndDeleteMyAccount()">
          <span>회원 탈퇴</span>
          <span class="mv-setting-chevron" style="color:#FCA5A5;">영구 삭제 ›</span>
        </button>
      `;

      const legalFooter = document.createElement('div');
      legalFooter.className = 'mv-legal-footer';
      legalFooter.innerHTML = `
        <div class="mv-legal-links">
          <button type="button" onclick="openLegalModal('TERMS')">이용약관</button>
          <span>·</span>
          <button type="button" onclick="openLegalModal('PRIVACY')">개인정보처리방침</button>
        </div>
        <div>표준국어대사전(공공누리 1유형) · 생성형 AI(Gemini) 자동 분석</div>
      `;

      profPane.appendChild(settingsGroup);
      profPane.appendChild(legalFooter);
    }
  }

  function simplifyCommonModals() {
    const saveEditBtn = document.getElementById('btnSaveWordEdit');
    if (saveEditBtn) saveEditBtn.innerText = '저장';

    const grpDoneBtn = document.getElementById('btnGroupEditDone');
    if (grpDoneBtn) grpDoneBtn.innerText = '완료';

    const newGrpInp = document.getElementById('inpNewGroupName');
    if (newGrpInp) newGrpInp.placeholder = '새 그룹 이름';
  }

  // ==========================================================================
  // [2단계 A] 4단계 단어 학습 (#screen-builder) — 말해보카식 초단문 포커스 뷰
  // ==========================================================================
  function simplifyBuilderStaticDom() {
    const c12TitleSpan = document.querySelector('#card12 > div:first-child > span:first-child');
    if (c12TitleSpan) {
      const starHtml = document.getElementById('bStar1') ? document.getElementById('bStar1').outerHTML : '';
      c12TitleSpan.innerHTML = `${starHtml} 1·2단계 · 문맥 의미`;
    }
    const form12Labels = document.querySelectorAll('#form12 .step-sub-label');
    if (form12Labels[0]) form12Labels[0].innerText = '단어';
    if (form12Labels[1]) form12Labels[1].innerText = '출처 문장';

    const inpW = document.getElementById('inpW');
    if (inpW) inpW.placeholder = '예: 배양, 관조, 어즈버';
    const inpSrc = document.getElementById('inpSrc');
    if (inpSrc) inpSrc.placeholder = '단어가 쓰인 문장 입력';
    const btnS12 = document.getElementById('btnS12');
    if (btnS12) btnS12.innerText = '의미 찾기';

    const c3TitleSpan = document.querySelector('#card3 > div:first-child > span:first-child');
    if (c3TitleSpan) {
      const starHtml = document.getElementById('bStar2') ? document.getElementById('bStar2').outerHTML : '';
      c3TitleSpan.innerHTML = `${starHtml} 3단계 · 유의어 · 반의어`;
    }
    const btnS3 = document.getElementById('btnS3');
    if (btnS3) btnS3.innerText = '유의어 · 반의어 보기';

    const synRechargeDesc = document.querySelector('#synAdRechargeWrap > div:first-child');
    if (synRechargeDesc) {
      synRechargeDesc.innerHTML = '오늘 무료 확인 횟수를 모두 사용했어요.';
    }

    const c4TitleSpan = document.querySelector('#card4 > div:first-child > span:first-child');
    if (c4TitleSpan) {
      const starHtml = document.getElementById('bStar3') ? document.getElementById('bStar3').outerHTML : '';
      c4TitleSpan.innerHTML = `${starHtml} 4단계 · 문장 만들기`;
    }
    const inpMy = document.getElementById('inpMy');
    if (inpMy) inpMy.placeholder = '의미를 살려 나만의 문장 작성';
    const btnS4 = document.getElementById('btnS4');
    if (btnS4) btnS4.innerText = '문장 제출';
  }

  function wrapBuilderDynamicFunctions() {
    if (typeof window.renderStep12Summary === 'function' && !window.renderStep12Summary.__mvWrapped) {
      window.renderStep12Summary = function () {
        if (typeof curItem === 'undefined' || !curItem) return;
        const sum12 = document.getElementById('sum12');
        if (!sum12) return;
        const rawMean = (typeof window.getCleanSingleDisplayMeaning === 'function')
          ? window.getCleanSingleDisplayMeaning(curItem)
          : (curItem.aiMeaning || curItem.meaning || '');
        sum12.innerHTML = `
          <div class="mv-sum-head">
            <div class="mv-sum-word">${esc(curItem.word)}</div>
            <div class="mv-icon-actions">
              <button type="button" id="btnReanalyzeStep12" class="mv-mini-action-btn" title="의미 다시 분석" onclick="reanalyzeCurrentStep12Meaning(false)">↻ 재분석</button>
              <button type="button" class="mv-mini-action-btn" title="AI 오류 신고" onclick="openAiReportModal('STEP12')">ⓘ</button>
            </div>
          </div>
          <div class="mv-sum-src">"${esc(curItem.sourceSentence)}"</div>
          <div class="mv-meaning-highlight">${formatMinimalMeaningHtml(rawMean)}</div>
        `;
      };
      window.renderStep12Summary.__mvWrapped = true;
    }

    if (typeof window.renderStep3Summary === 'function' && !window.renderStep3Summary.__mvWrapped) {
      window.renderStep3Summary = function () {
        if (typeof curItem === 'undefined' || !curItem) return;
        const sum3 = document.getElementById('sum3');
        if (!sum3) return;
        const synText = (typeof window.cleanSynAntText === 'function' ? window.cleanSynAntText(curItem.synonyms, curItem.word) : curItem.synonyms) || '없음';
        const antText = (typeof window.cleanSynAntText === 'function' ? window.cleanSynAntText(curItem.antonyms, curItem.word) : curItem.antonyms) || '없음';
        sum3.innerHTML = `
          <div class="mv-syn-ant-grid">
            <div class="mv-syn-ant-chips">
              <span><span class="mv-syn-label">유의어</span><strong style="color:var(--primary-dark);">${esc(synText)}</strong></span>
              <span><span class="mv-syn-label">반의어</span><strong style="color:var(--text-main);">${esc(antText)}</strong></span>
            </div>
            <button type="button" class="mv-mini-action-btn" title="AI 오류 신고" onclick="openAiReportModal('STEP3')">ⓘ</button>
          </div>
        `;
      };
      window.renderStep3Summary.__mvWrapped = true;
    }

    if (typeof window.updateStep3QuotaUI === 'function' && !window.updateStep3QuotaUI.__mvWrapped) {
      const origQuota = window.updateStep3QuotaUI;
      const wrappedQuota = function () {
        const r = origQuota.apply(this, arguments);
        const lbl = document.getElementById('synFreeRemainLabel');
        const sub = document.getElementById('synQuotaSubLabel');
        if (lbl && typeof window.getSynAntRemainingCount === 'function') {
          lbl.innerText = `오늘 남은 횟수 ${window.getSynAntRemainingCount()}회`;
        }
        if (sub && sub.innerText.includes('0/')) {
          sub.innerText = '';
        }
        const adBtn = document.getElementById('btnWatchAdSyn');
        if (adBtn && !adBtn.disabled) {
          adBtn.innerText = '광고 보고 +5회 충전';
        }
        return r;
      };
      wrappedQuota.__mvWrapped = true;
      window.updateStep3QuotaUI = wrappedQuota;
    }

    if (typeof window.syncBuilder === 'function' && !window.syncBuilder.__mvWrapped) {
      const origSync = window.syncBuilder;
      const wrappedSync = function () {
        const r = origSync.apply(this, arguments);
        const titleEl = document.getElementById('heroTitle');
        const descEl = document.getElementById('heroDesc');
        const step12Badge = document.getElementById('step12XpBadge');

        const btnS12 = document.getElementById('btnS12');
        if (btnS12 && !btnS12.disabled) btnS12.innerText = '의미 찾기';
        const btnS3 = document.getElementById('btnS3');
        if (btnS3 && !btnS3.disabled) btnS3.innerText = '유의어 · 반의어 보기';
        const btnS4 = document.getElementById('btnS4');
        if (btnS4 && !btnS4.disabled) btnS4.innerText = '문장 제출';

        if (typeof curItem === 'undefined' || !curItem) {
          if (titleEl) titleEl.innerText = '새 단어 추가';
          if (descEl) descEl.innerText = '단어와 출처 문장을 입력해 주세요';
          return r;
        }

        const isCsv = (typeof window.isCsvImportedWord === 'function') && window.isCsvImportedWord(curItem);
        const xp = (typeof window.getWordEarnedXp === 'function') ? window.getWordEarnedXp(curItem) : 0;
        const isReRegZero = (!isCsv && (Boolean(curItem.reRegistered) || (curItem.star === 'BRONZE' && xp === 0)));
        if (step12Badge) {
          step12Badge.innerText = isCsv ? 'CSV · 0 XP' : (isReRegZero ? '보상 지급 완료 · 0 XP' : '+10 XP');
        }

        if (curItem.star === 'BRONZE') {
          if (titleEl) {
            titleEl.innerText = isCsv
              ? 'CSV 단어 (0 XP)'
              : (xp > 0 ? `1·2단계 완료 (+${xp} XP)` : '1·2단계 완료 (재등록 · 0 XP)');
          }
          if (descEl) descEl.innerText = isReRegZero ? '이전에 등록했던 단어입니다 · 3단계를 진행해 보세요' : '다음 3단계를 진행해 보세요';
        } else if (curItem.star === 'SILVER') {
          if (titleEl) titleEl.innerText = xp > 0 ? `3단계 완료 (+${xp} XP)` : '3단계 완료 (보상 지급 완료 · 0 XP)';
          if (descEl) descEl.innerText = '나만의 문장을 만들어 완성하세요';
          if (curItem.aiFeedback) {
            const sum4 = document.getElementById('sum4');
            if (sum4) {
              sum4.innerHTML = `
                <div class="mv-step4-box hint">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div><strong>수정 힌트</strong> · ${esc(curItem.aiFeedback)}</div>
                    <button type="button" class="mv-mini-action-btn" style="background:rgba(255,255,255,0.7);" onclick="openAiReportModal('STEP4')">ⓘ</button>
                  </div>
                </div>
              `;
            }
          }
        } else if (curItem.star === 'GOLD') {
          if (titleEl) titleEl.innerText = xp > 0 ? `마스터 완성 (+${xp} XP)` : '마스터 완성 (보상 지급 완료 · 0 XP)';
          if (descEl) descEl.innerText = '';
          const sum4 = document.getElementById('sum4');
          if (sum4) {
            sum4.innerHTML = `
              <div style="font-size:14px; font-weight:700; color:var(--text-main); line-height:1.5;">"${esc(curItem.mySentence)}"</div>
              <div class="mv-step4-box">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                  <div>${esc(curItem.aiFeedback)}</div>
                  <button type="button" class="mv-mini-action-btn" style="background:rgba(255,255,255,0.75);" onclick="openAiReportModal('STEP4')">ⓘ</button>
                </div>
              </div>
            `;
          }
        }
        return r;
      };
      wrappedSync.__mvWrapped = true;
      window.syncBuilder = wrappedSync;
    }

    ['doSaveMandatoryStep12', 'doStep3CheckSynAnt', 'doStep4MySentence'].forEach((fnName) => {
      if (typeof window[fnName] === 'function' && !window[fnName].__mvWrapped) {
        const origFn = window[fnName];
        const wrappedFn = async function () {
          const res = await origFn.apply(this, arguments);
          const btnS12 = document.getElementById('btnS12');
          if (btnS12 && !btnS12.disabled) btnS12.innerText = '의미 찾기';
          const btnS3 = document.getElementById('btnS3');
          if (btnS3 && !btnS3.disabled) btnS3.innerText = '유의어 · 반의어 보기';
          const btnS4 = document.getElementById('btnS4');
          if (btnS4 && !btnS4.disabled) btnS4.innerText = '문장 제출';
          return res;
        };
        wrappedFn.__mvWrapped = true;
        window[fnName] = wrappedFn;
      }
    });
  }

  // ==========================================================================
  // [2단계 B] 고전시가 부분 해독 (#tab-poem) — 미니멀 히어로 & 형광펜 스캔 툴바
  // ==========================================================================
  window.openPoemTipModal = function () {
    let modal = document.getElementById('mvPoemTipModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'modal-overlay';
      modal.id = 'mvPoemTipModal';
      modal.onclick = function (e) { if (e.target === modal) modal.classList.remove('open'); };
      modal.innerHTML = `
        <div class="bottom-sheet">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <div style="font-size:17px; font-weight:800;">고전시가 촬영 팁</div>
            <button type="button" onclick="document.getElementById('mvPoemTipModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px; font-size:13px; color:var(--text-main); margin-bottom:16px;">
            <div style="background:var(--surface-muted); padding:11px 13px; border-radius:13px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <strong>막히는 시어만 문지르기</strong>
              <span style="font-size:12px; color:var(--text-sub);">부분 선택 시 정확도 향상</span>
            </div>
            <div style="background:var(--surface-muted); padding:11px 13px; border-radius:13px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <strong>0.3초 꾹 눌러 위아래 이동</strong>
              <span style="font-size:12px; color:var(--text-sub);">칠해지지 않고 화면 스크롤</span>
            </div>
            <div style="background:var(--surface-muted); padding:11px 13px; border-radius:13px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <strong>수평 · 초점 맞춰 촬영</strong>
              <span style="font-size:12px; color:var(--text-sub);">작은 옛한글·어미까지 인식</span>
            </div>
          </div>
          <button type="button" class="action-btn btn-primary" onclick="document.getElementById('mvPoemTipModal').classList.remove('open')">확인</button>
        </div>
      `;
      document.body.appendChild(modal);
    }
    modal.classList.add('open');
  };

  function simplifyPoemTabDom() {
    const poemPane = document.getElementById('tab-poem');
    if (!poemPane || poemPane.dataset.mvSimplified === '1') return;
    poemPane.dataset.mvSimplified = '1';

    const infoSvg = (typeof window.getLineIcon === 'function') ? window.getLineIcon('info', 14) : '';
    const topTitleEl = poemPane.firstElementChild;
    if (topTitleEl && topTitleEl.innerText.includes('고전시가')) {
      topTitleEl.className = 'mv-poem-top-bar';
      topTitleEl.removeAttribute('style');
      topTitleEl.innerHTML = `
        <span style="font-size:16px; font-weight:800; letter-spacing:-0.3px;">고전시가 해독</span>
        <button type="button" class="mv-tip-pill-btn" style="display:inline-flex; align-items:center; gap:4px;" onclick="openPoemTipModal()">${infoSvg}<span>촬영 팁</span></button>
      `;
    }

    const introCard = document.getElementById('poemIntroCard');
    if (introCard) {
      const children = Array.from(introCard.children);
      if (children[0] && children[0].tagName === 'DIV' && !children[0].classList.contains('poem-btn-row')) children[0].style.display = 'none';
      if (children[1] && children[1].tagName === 'DIV' && !children[1].classList.contains('poem-btn-row')) children[1].style.display = 'none';

      const heroHeader = document.createElement('div');
      const poemSvg = (typeof window.getLineIcon === 'function') ? window.getLineIcon('poem', 22) : '';
      heroHeader.innerHTML = `
        <div class="mv-poem-easter-anchor">
          <div class="mv-poem-hero-icon mv-easter-trigger" id="mvPoemEasterIcon" role="button" tabindex="0" aria-label="고전시가 아이콘">${poemSvg}</div>
          <div class="mv-poem-easter-bubble" id="mvPoemEasterBubble" role="status" aria-live="polite">
            <span class="mv-peb-arrow" aria-hidden="true"></span>
            <div class="mv-peb-body">
              <span class="mv-peb-tag">개발자의 말</span>
              <span class="mv-peb-msg">그런데 고전시가 말고도 읽을 수 있는 모든 언어라면 다 됩니다!</span>
            </div>
          </div>
        </div>
        <div class="mv-poem-hero-title">막히는 구절만 문질러 해석해 보세요</div>
        <div class="mv-poem-hero-sub">현대어 풀이와 고어·어미 뜻을 바로 분석합니다</div>
      `;
      introCard.insertBefore(heroHeader, introCard.firstChild);

      // [v72 이스터에그] 아이콘을 0.42초 꾹 누르면 아래로 말풍선이 뿅 나타남
      const easterIcon = document.getElementById('mvPoemEasterIcon');
      const easterBubble = document.getElementById('mvPoemEasterBubble');
      if (easterIcon && easterBubble && !easterIcon.dataset.easterBound) {
        easterIcon.dataset.easterBound = '1';
        let holdTimer = null;
        let autoHideTimer = null;

        const hideEasterBubble = () => {
          if (autoHideTimer) {
            clearTimeout(autoHideTimer);
            autoHideTimer = null;
          }
          easterBubble.classList.remove('open');
        };

        const revealEasterBubble = () => {
          if (autoHideTimer) clearTimeout(autoHideTimer);
          easterIcon.classList.remove('is-pressing');
          easterIcon.classList.remove('is-popped');
          void easterIcon.offsetWidth;
          easterIcon.classList.add('is-popped');
          easterBubble.classList.add('open');

          if (typeof window.triggerHaptic === 'function') {
            window.triggerHaptic([14, 24, 18]);
          }
          if (window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function') {
            window.MadeVocaSfx.play('COACH_POP');
          }
          autoHideTimer = setTimeout(hideEasterBubble, 5200);
        };

        const cancelHold = () => {
          if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }
          easterIcon.classList.remove('is-pressing');
        };

        const startHold = (ev) => {
          if (ev && ev.type === 'mousedown' && ev.button !== 0) return;
          cancelHold();
          easterIcon.classList.add('is-pressing');
          holdTimer = setTimeout(() => {
            holdTimer = null;
            if (easterBubble.classList.contains('open')) {
              easterIcon.classList.remove('is-pressing');
              hideEasterBubble();
            } else {
              revealEasterBubble();
            }
          }, 420);
        };

        easterIcon.addEventListener('contextmenu', (ev) => { ev.preventDefault(); });
        if (window.PointerEvent) {
          easterIcon.addEventListener('pointerdown', startHold);
          easterIcon.addEventListener('pointerup', cancelHold);
          easterIcon.addEventListener('pointerleave', cancelHold);
          easterIcon.addEventListener('pointercancel', cancelHold);
        } else {
          easterIcon.addEventListener('touchstart', startHold, { passive: true });
          easterIcon.addEventListener('touchend', cancelHold);
          easterIcon.addEventListener('touchcancel', cancelHold);
          easterIcon.addEventListener('mousedown', startHold);
          easterIcon.addEventListener('mouseup', cancelHold);
          easterIcon.addEventListener('mouseleave', cancelHold);
        }

        easterBubble.addEventListener('click', (ev) => {
          ev.stopPropagation();
          hideEasterBubble();
        });

        document.addEventListener('pointerdown', (ev) => {
          if (!easterBubble.classList.contains('open')) return;
          if (easterIcon.contains(ev.target) || easterBubble.contains(ev.target)) return;
          hideEasterBubble();
        }, { passive: true });
      }

      const camBtn = document.getElementById('btnPoemPrimaryCapture');
      if (camBtn) {
        const camWhiteSvg = (typeof window.getLineIcon === 'function') ? window.getLineIcon('cameraWhite', 16) : '';
        camBtn.innerHTML = `<span id="iconPoemCam">${camWhiteSvg}</span><span>촬영하기</span>`;
      }
      const galBtn = document.getElementById('btnPoemGalleryPick');
      if (galBtn) {
        const imgSvg = (typeof window.getLineIcon === 'function') ? window.getLineIcon('image', 16) : '';
        galBtn.innerHTML = `<span id="iconPoemImg">${imgSvg}</span><span>앨범 선택</span>`;
      }
    }

    const guideOverlay = document.getElementById('poemGuideOverlay');
    if (guideOverlay) guideOverlay.innerText = '문질러 구절 선택 · 꾹 누르면 화면 이동';

    const manualLink = document.querySelector('#poemWorkspace .btn-link-sm');
    if (manualLink) {
      manualLink.style.textDecoration = 'none';
      manualLink.style.color = 'var(--text-sub)';
      manualLink.innerText = '직접 텍스트로 입력하기 ›';
    }

    const resCard = document.querySelector('#poemResultArea .poem-Result-card');
    if (resCard) {
      const badge = resCard.querySelector('.dict-badge');
      if (badge) {
        const headWrap = document.createElement('div');
        headWrap.className = 'mv-sum-head';
        headWrap.style.marginBottom = '6px';
        headWrap.innerHTML = `
          <span class="dict-badge" style="margin-bottom:0;">원문 · AI 현대어 풀이</span>
          <button type="button" class="mv-mini-action-btn" title="AI 오류 신고" onclick="openAiReportModal('POEM')">ⓘ</button>
        `;
        resCard.replaceChild(headWrap, badge);
      }
    }

    const addAllBtn = document.getElementById('btnAddAllPoemWords');
    if (addAllBtn) {
      addAllBtn.style.border = 'none';
      addAllBtn.innerText = '+ 전체 담기';
      if (addAllBtn.previousElementSibling) {
        addAllBtn.previousElementSibling.innerText = '핵심 시어 · 어미';
      }
    }
  }

  function wrapPoemDynamicFunctions() {
    ['analyzeSelectedPoemRegion', 'openManualPoemInput'].forEach((fnName) => {
      if (typeof window[fnName] === 'function' && !window[fnName].__mvWrapped) {
        const origFn = window[fnName];
        const wrappedFn = async function () {
          const r = await origFn.apply(this, arguments);
          if (typeof window.updatePoemToolbarState === 'function') {
            window.updatePoemToolbarState();
          }
          return r;
        };
        wrappedFn.__mvWrapped = true;
        window[fnName] = wrappedFn;
      }
    });

    if (typeof window.renderPoemAnalysisResult === 'function' && !window.renderPoemAnalysisResult.__mvWrapped) {
      const origRenderPoem = window.renderPoemAnalysisResult;
      const wrappedRenderPoem = function (data) {
        const r = origRenderPoem.apply(this, arguments);
        const modEl = document.getElementById('poemModernTrans');
        if (modEl && data && data.modernTranslation) {
          modEl.innerText = data.modernTranslation;
        }
        document.querySelectorAll('#poemVocabList .btn-add-voca-mini').forEach((b) => {
          b.innerText = b.classList.contains('added') ? '담김 ✓' : '+ 담기';
        });
        return r;
      };
      wrappedRenderPoem.__mvWrapped = true;
      window.renderPoemAnalysisResult = wrappedRenderPoem;
    }

    if (typeof window.addSinglePoemWordToVocab === 'function' && !window.addSinglePoemWordToVocab.__mvWrapped) {
      const origAddPoem = window.addSinglePoemWordToVocab;
      const wrappedAddPoem = async function (idx, silent) {
        const ok = await origAddPoem.apply(this, arguments);
        const btnEl = document.getElementById('btnPoemAdd_' + idx);
        if (btnEl && btnEl.classList.contains('added')) {
          btnEl.innerText = '담김 ✓';
        }
        return ok;
      };
      wrappedAddPoem.__mvWrapped = true;
      window.addSinglePoemWordToVocab = wrappedAddPoem;
    }
  }

  // ==========================================================================
  // [3단계] 활동·기록 3칸 벤토 위젯 & 포커스 퀴즈 & 오답 노트 · 배지 미니멀화
  // ==========================================================================
  window.openStreakBonusCeleb = function (streakDays, rewardXp, gotFreeze) {
    let ov = document.getElementById('mvStreakClaimCelebOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'mvStreakClaimCelebOverlay';
      ov.className = 'mv-streak-celeb-overlay';
      ov.onclick = function (e) {
        if (e.target === ov) ov.classList.remove('open');
      };
      document.body.appendChild(ov);
    }
    const flameSvg = (typeof window.getLineIcon === 'function') ? window.getLineIcon('flame', 42) : '🔥';
    const freezeTag = gotFreeze
      ? `<div class="mv-sc-freeze-pill">❄️ 7일 연속 달성 기념 · 무료 방어권 +1개 추가 지급!</div>`
      : '';
    ov.innerHTML = `
      <div class="mv-streak-celeb-card">
        <div class="mv-sc-pill">🔥 ${streakDays}일 연속 학습 달성</div>
        <h3 class="mv-sc-title">연속학습 보너스 획득!</h3>
        <div class="mv-sc-emblem-wrap">
          <div class="mv-sc-ring"></div>
          <div class="mv-sc-core">${flameSvg}</div>
        </div>
        <div class="mv-sc-xp-box">
          <span class="mv-sc-xp-val" id="mvStreakCelebXpNum">+0 XP</span>
          <span class="mv-sc-xp-lbl">보너스 경험치</span>
        </div>
        ${freezeTag}
        <button type="button" class="action-btn btn-primary" style="width:100%; margin-top:4px;" onclick="document.getElementById('mvStreakClaimCelebOverlay').classList.remove('open')">확인</button>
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

    const numEl = document.getElementById('mvStreakCelebXpNum');
    const targetXp = Math.max(0, Number(rewardXp) || 20);
    if (numEl) {
      const t0 = performance.now();
      const dur = 420;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        numEl.innerText = `+${Math.round(targetXp * eased)} XP`;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  };

  function syncManualStreakClaimUI() {
    const streakNow = (typeof myUser !== 'undefined' && myUser && myUser.streak) ? Number(myUser.streak) : 1;
    const todayGold = (typeof window.getTodayDirectGoldCount === 'function') ? window.getTodayDirectGoldCount() : 0;
    const qCache = (typeof dailyQuizCache !== 'undefined' && dailyQuizCache) ? dailyQuizCache : {};
    const bonusXp = (typeof window.getDailyQuestBonusXp === 'function') ? window.getDailyQuestBonusXp(streakNow) : 20;
    const questClaimed = Boolean(qCache.questClaimed);
    const questReady = (todayGold >= 3 && !questClaimed);
    const isMilestone7 = (streakNow >= 7 && streakNow % 7 === 0);

    // 1) 연속 벤토 타일 강조 & 도트
    const sTile = document.getElementById('mvBentoTileStreak');
    const sVal = document.getElementById('mvBentoStreakVal');
    const sSub = document.getElementById('mvBentoStreakSub');
    const sDot = document.getElementById('mvBentoStreakDot');
    if (sVal) sVal.innerText = `${streakNow}일`;
    if (sTile) sTile.classList.toggle('highlight-gold', questReady);
    if (sDot) sDot.classList.toggle('show', questReady);
    if (sSub) {
      if (questReady) sSub.innerText = `+${bonusXp} XP 받기!`;
      else if (questClaimed) sSub.innerText = `+${bonusXp} XP 완료`;
      else sSub.innerText = `보너스 +${bonusXp} XP`;
    }

    // 2) 활동·기록 탭 상단 원탭 연속학습 보너스 수령 배너
    const banner = document.getElementById('mvStreakClaimBanner');
    if (banner) {
      if (questReady) {
        banner.style.display = 'flex';
        const bTitle = document.getElementById('mvStreakBannerTitle');
        const bBtn = document.getElementById('btnClaimStreakBanner');
        if (bTitle) {
          bTitle.innerText = `${streakNow}일 연속학습 보너스 도착!`;
        }
        if (bBtn) {
          bBtn.disabled = false;
          bBtn.innerText = `+${bonusXp} XP${isMilestone7 ? ' + 방어권' : ''} 받기`;
        }
      } else {
        banner.style.display = 'none';
      }
    }

    // 3) 연속학습 바텀시트 내부 수동 수령 버튼 동기화
    const sBtn = document.getElementById('btnClaimStreakSheetBonus');
    if (sBtn) {
      if (questReady) {
        sBtn.disabled = false;
        sBtn.className = 'action-btn mv-btn-streak-claim-gold';
        sBtn.innerText = `🔥 ${streakNow}일 연속학습 보너스 +${bonusXp} XP 받기`;
      } else if (questClaimed) {
        sBtn.disabled = true;
        sBtn.className = 'action-btn mv-btn-streak-claim-done';
        sBtn.innerText = `오늘 연속학습 보너스 +${bonusXp} XP 수령 완료 ✓`;
      } else {
        sBtn.disabled = true;
        sBtn.className = 'action-btn mv-btn-streak-claim-wait';
        sBtn.innerText = `오늘 4단계 단어 ${Math.min(todayGold, 3)} / 3개 완성 시 수령 가능`;
      }
    }

    // 4) 하단 탭 바 [활동·기록] 알림 점 연동 (연속보너스 대기 or 배지 대기)
    const navQuiz = document.getElementById('navBtnQuiz');
    if (navQuiz) {
      navQuiz.style.position = 'relative';
      let sNavDot = document.getElementById('mvNavStreakClaimDot');
      if (questReady) {
        if (!sNavDot) {
          sNavDot = document.createElement('span');
          sNavDot.id = 'mvNavStreakClaimDot';
          sNavDot.className = 'mv-nav-streak-claim-dot';
          navQuiz.appendChild(sNavDot);
        }
        sNavDot.style.display = 'block';
      } else if (sNavDot) {
        sNavDot.style.display = 'none';
      }
    }
  }
  window.syncManualStreakClaimUI = syncManualStreakClaimUI;

  window.openMvActivitySheet = function (type) {
    if (type === 'STREAK') {
      const streakNow = (typeof myUser !== 'undefined' && myUser && myUser.streak) ? Number(myUser.streak) : 1;
      const bonusNow = (typeof window.getDailyQuestBonusXp === 'function') ? window.getDailyQuestBonusXp(streakNow) : 20;
      const streakTitle = document.getElementById('mvStreakSheetTitle');
      if (streakTitle) streakTitle.innerText = `${streakNow}일 연속 학습 중`;
      const streakSub = document.getElementById('mvStreakSheetSub');
      if (streakSub) streakSub.innerText = `오늘 4단계 3개 달성 후 아래 버튼을 눌러 +${bonusNow} XP를 받으세요.`;
      syncManualStreakClaimUI();
      const m = document.getElementById('mvStreakSheetModal');
      if (m) m.classList.add('open');
    } else if (type === 'FREEZE') {
      if (typeof window.renderStreakFreezeCard === 'function') window.renderStreakFreezeCard();
      const m = document.getElementById('mvFreezeSheetModal');
      if (m) m.classList.add('open');
    } else if (type === 'QUEST') {
      syncManualStreakClaimUI();
      const m = document.getElementById('mvQuestSheetModal');
      if (m) m.classList.add('open');
    }
  };

  function syncActivityBentoUI() {
    const streakNow = (typeof myUser !== 'undefined' && myUser && myUser.streak) ? Number(myUser.streak) : 1;
    const freezes = (typeof myUser !== 'undefined' && myUser && myUser.streakFreezes != null)
      ? Math.max(0, Math.min(2, Number(myUser.streakFreezes)))
      : 1;
    const todayGold = (typeof window.getTodayDirectGoldCount === 'function') ? window.getTodayDirectGoldCount() : 0;
    const qCache = (typeof dailyQuizCache !== 'undefined' && dailyQuizCache) ? dailyQuizCache : {};
    const bonusXp = (typeof window.getDailyQuestBonusXp === 'function') ? window.getDailyQuestBonusXp(streakNow) : 20;

    // 1) 연속 학습 타일 & 수동 보너스 수령 UI 동기화
    syncManualStreakClaimUI();

    // 2) 방어권 타일
    const fTile = document.getElementById('mvBentoTileFreeze');
    const fVal = document.getElementById('mvBentoFreezeVal');
    const fSub = document.getElementById('mvBentoFreezeSub');
    const fDot = document.getElementById('mvBentoFreezeDot');
    const corr = Number(qCache.correctToday) || 0;
    const quizFreezeReady = (!qCache.quizFreezeClaimed && freezes < 2 && corr >= 5);
    if (fVal) fVal.innerText = `${freezes} / 2`;
    if (fTile) fTile.classList.toggle('highlight-sky', quizFreezeReady);
    if (fDot) fDot.classList.toggle('show', quizFreezeReady);
    if (fSub) {
      if (quizFreezeReady) fSub.innerText = '무료 받기';
      else if (freezes === 0) fSub.innerText = '충전 필요';
      else fSub.innerText = '자동 보호';
    }

    // 3) 오늘 목표 타일
    const qTile = document.getElementById('mvBentoTileQuest');
    const qVal = document.getElementById('mvBentoQuestVal');
    const qSub = document.getElementById('mvBentoQuestSub');
    const qDot = document.getElementById('mvBentoQuestDot');
    const questClaimed = Boolean(qCache.questClaimed);
    const questReady = (todayGold >= 3 && !questClaimed);
    if (qVal) qVal.innerText = questClaimed ? '완료 ✓' : `${Math.min(todayGold, 3)} / 3`;
    if (qTile) qTile.classList.toggle('highlight-gold', questReady);
    if (qDot) qDot.classList.toggle('show', questReady);
    if (qSub) {
      if (questReady) qSub.innerText = `+${bonusXp} XP 받기!`;
      else if (questClaimed) qSub.innerText = `+${bonusXp} XP 완료`;
      else qSub.innerText = '4단계 3개';
    }

    // 방어권 발동 배너 문구 간결화 + 닫기(✕) 버튼 제공
    const bannerEl = document.getElementById('streakFreezeNoticeBanner');
    if (bannerEl && bannerEl.style.display === 'flex' && typeof window.getFreezeShieldSvg === 'function') {
      bannerEl.innerHTML = `
        <div style="display:flex; align-items:center; gap:7px; flex:1; min-width:0;">
          ${window.getFreezeShieldSvg(true, 16)}
          <span>방어권이 발동되어 <strong>${streakNow}일 연속</strong> 기록을 지켰어요!</span>
        </div>
        <button type="button" class="mv-freeze-banner-close" onclick="dismissFreezeNoticeBannerToday()" aria-label="배너 닫기">✕</button>
      `;
    }
    if (typeof window.syncQuizEntryCardUI === 'function') {
      window.syncQuizEntryCardUI();
    }
  }

  function setupQuizTabMinimalDom() {
    const quizPane = document.getElementById('tab-quiz');
    if (!quizPane || quizPane.dataset.mvStep3Done === '1') return;
    quizPane.dataset.mvStep3Done = '1';

    // 1) 상단 중복 타이틀('나의 학습 기록') 숨김
    const firstTitle = quizPane.firstElementChild;
    if (firstTitle && firstTitle.innerText.includes('나의 학습 기록')) {
      firstTitle.style.display = 'none';
    }

    // 2) 레벨 카드(.gamify-card) 1줄 헤더 + 슬림 바로 정돈
    const gamifyCard = quizPane.querySelector('.gamify-card');
    if (gamifyCard) {
      const gTop = gamifyCard.querySelector('.gamify-top');
      const xpTotal = document.getElementById('xpTotalText');
      const xpNext = document.getElementById('xpNextText');
      if (gTop && xpTotal && xpNext) {
        const oldXpRow = xpTotal.parentElement;
        const rightWrap = document.createElement('div');
        rightWrap.style.cssText = 'display:flex; align-items:baseline; gap:6px;';
        xpTotal.style.fontSize = '15.5px';
        xpNext.style.fontSize = '11px';
        xpNext.style.color = 'var(--text-muted)';
        rightWrap.appendChild(xpTotal);
        rightWrap.appendChild(xpNext);
        gTop.appendChild(rightWrap);
        if (oldXpRow && oldXpRow !== gTop) oldXpRow.style.display = 'none';
      }
    }

    // 3) 3칸 벤토 위젯 그리드(#mvActivityBento) 삽입
    const freezeCard = quizPane.querySelector('.freeze-card');
    const questCard = quizPane.querySelector('.daily-quest-box');
    if (gamifyCard && !document.getElementById('mvActivityBento')) {
      const bento = document.createElement('div');
      bento.id = 'mvActivityBento';
      bento.className = 'mv-bento-grid';
      const icFlame = (typeof window.getLineIcon === 'function') ? window.getLineIcon('flame', 14) : '';
      const icShield = (typeof window.getLineIcon === 'function') ? window.getLineIcon('shield', 14) : '';
      const icTarget = (typeof window.getLineIcon === 'function') ? window.getLineIcon('target', 14) : '';
      bento.innerHTML = `
        <button type="button" class="mv-bento-tile" id="mvBentoTileStreak" onclick="openMvActivitySheet('STREAK')">
          <div class="mv-bento-top"><span style="display:inline-flex;align-items:center;gap:4px;">${icFlame}연속</span><span id="mvBentoStreakDot" class="mv-bento-dot"></span></div>
          <div class="mv-bento-val" id="mvBentoStreakVal">1일</div>
          <div class="mv-bento-sub" id="mvBentoStreakSub">보너스 +20 XP</div>
        </button>
        <button type="button" class="mv-bento-tile" id="mvBentoTileFreeze" onclick="openMvActivitySheet('FREEZE')">
          <div class="mv-bento-top"><span style="display:inline-flex;align-items:center;gap:4px;">${icShield}방어권</span><span id="mvBentoFreezeDot" class="mv-bento-dot"></span></div>
          <div class="mv-bento-val" id="mvBentoFreezeVal">1 / 2</div>
          <div class="mv-bento-sub" id="mvBentoFreezeSub">자동 보호</div>
        </button>
        <button type="button" class="mv-bento-tile" id="mvBentoTileQuest" onclick="openMvActivitySheet('QUEST')">
          <div class="mv-bento-top"><span style="display:inline-flex;align-items:center;gap:4px;">${icTarget}목표</span><span id="mvBentoQuestDot" class="mv-bento-dot"></span></div>
          <div class="mv-bento-val" id="mvBentoQuestVal">0 / 3</div>
          <div class="mv-bento-sub" id="mvBentoQuestSub">4단계 3개</div>
        </button>
      `;
      const stageCardBeforeBento = document.getElementById('mvMascotStageCard');
      (stageCardBeforeBento || gamifyCard).insertAdjacentElement('afterend', bento);

      if (!document.getElementById('mvStreakClaimBanner')) {
        const claimBanner = document.createElement('div');
        claimBanner.id = 'mvStreakClaimBanner';
        claimBanner.className = 'mv-streak-claim-banner';
        claimBanner.style.display = 'none';
        claimBanner.innerHTML = `
          <div class="mv-scb-left">
            <span class="mv-scb-badge">🔥 목표 완료</span>
            <span id="mvStreakBannerTitle" class="mv-scb-title">연속학습 보너스 도착!</span>
          </div>
          <button type="button" id="btnClaimStreakBanner" class="mv-scb-btn" onclick="claimDailyQuestBonus(false)">
            +20 XP 받기
          </button>
        `;
        bento.insertAdjacentElement('afterend', claimBanner);
      }
    }

    // 4) 스트릭 / 방어권 / 일일목표 상세 바텀시트 생성 및 기존 카드 이관 (모든 ID 무결성 100% 보존)
    if (!document.getElementById('mvStreakSheetModal')) {
      const sModal = document.createElement('div');
      sModal.className = 'modal-overlay';
      sModal.id = 'mvStreakSheetModal';
      sModal.onclick = function (e) { if (e.target === sModal) sModal.classList.remove('open'); };
      sModal.innerHTML = `
        <div class="bottom-sheet">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div id="mvStreakSheetTitle" style="font-size:17px; font-weight:800;">연속 학습 보너스</div>
            <button type="button" onclick="document.getElementById('mvStreakSheetModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
          </div>
          <div id="mvStreakSheetSub" style="font-size:12px; color:var(--text-sub); margin-bottom:10px;">꾸준히 학습할수록 일일 목표 보너스가 커집니다.</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:12.5px; margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; padding:8.5px 13px; border-radius:12px; background:var(--surface-muted);">
              <span>1 ~ 2일 연속</span><strong style="color:var(--primary-dark);">목표 보너스 +20 XP</strong>
            </div>
            <div style="display:flex; justify-content:space-between; padding:8.5px 13px; border-radius:12px; background:var(--surface-muted);">
              <span>3 ~ 6일 연속</span><strong style="color:var(--primary-dark);">목표 보너스 +25 XP</strong>
            </div>
            <div style="display:flex; justify-content:space-between; padding:8.5px 13px; border-radius:12px; background:var(--surface-muted);">
              <span>7일 연속마다</span><strong style="color:#0284C7;">+30 XP & 무료 방어권 +1</strong>
            </div>
            <div style="display:flex; justify-content:space-between; padding:8.5px 13px; border-radius:12px; background:var(--surface-muted);">
              <span>14일 이상 연속</span><strong style="color:#B45309;">목표 보너스 +40 XP</strong>
            </div>
          </div>
          <button type="button" id="btnClaimStreakSheetBonus" class="action-btn mv-btn-streak-claim-wait" style="margin-bottom:8px;" disabled onclick="claimDailyQuestBonus(false)">오늘 4단계 단어 0 / 3개 완성 시 수령 가능</button>
          <button type="button" class="action-btn" style="background:var(--surface-muted); color:var(--text-main);" onclick="document.getElementById('mvStreakSheetModal').classList.remove('open')">닫기</button>
        </div>
      `;
      document.body.appendChild(sModal);
    }

    if (freezeCard && !document.getElementById('mvFreezeSheetModal')) {
      const fModal = document.createElement('div');
      fModal.className = 'modal-overlay';
      fModal.id = 'mvFreezeSheetModal';
      fModal.onclick = function (e) { if (e.target === fModal) fModal.classList.remove('open'); };
      fModal.innerHTML = `
        <div class="bottom-sheet">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div style="font-size:17px; font-weight:800;">방어권</div>
            <button type="button" onclick="document.getElementById('mvFreezeSheetModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
          </div>
          <div style="font-size:12.5px; color:var(--text-sub); margin-bottom:14px;">결석 시 자동 발동해 연속 기록을 지킵니다 (최대 2개).</div>
          <div class="mv-sheet-card-host" id="mvFreezeCardHost"></div>
          <button type="button" class="action-btn" style="background:var(--surface-muted); color:var(--text-main);" onclick="document.getElementById('mvFreezeSheetModal').classList.remove('open')">닫기</button>
        </div>
      `;
      document.body.appendChild(fModal);

      // 기존 freezeCard 내부 중복 타이틀·설명문 정리 후 시트 안으로 이동
      const fChildren = Array.from(freezeCard.children);
      if (fChildren[1] && fChildren[1].tagName === 'DIV' && !fChildren[1].classList.contains('freeze-btn-grid')) {
        fChildren[1].style.display = 'none';
      }
      const fTitleSpan = freezeCard.querySelector('.freeze-top-row > div:first-child > span:last-child');
      if (fTitleSpan) fTitleSpan.innerText = '보유 슬롯';
      document.getElementById('mvFreezeCardHost').appendChild(freezeCard);
    }

    if (questCard && !document.getElementById('mvQuestSheetModal')) {
      const qModal = document.createElement('div');
      qModal.className = 'modal-overlay';
      qModal.id = 'mvQuestSheetModal';
      qModal.onclick = function (e) { if (e.target === qModal) qModal.classList.remove('open'); };
      qModal.innerHTML = `
        <div class="bottom-sheet">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div style="font-size:17px; font-weight:800;">오늘의 목표</div>
            <button type="button" onclick="document.getElementById('mvQuestSheetModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
          </div>
          <div style="font-size:12.5px; color:var(--text-sub); margin-bottom:14px;">4단계 단어 3개 완성 시 연속 학습 보너스 지급</div>
          <div class="mv-sheet-card-host" id="mvQuestCardHost"></div>
          <button type="button" class="action-btn" style="background:var(--surface-muted); color:var(--text-main);" onclick="document.getElementById('mvQuestSheetModal').classList.remove('open')">닫기</button>
        </div>
      `;
      document.body.appendChild(qModal);

      const qTitleSpan = questCard.querySelector('.daily-quest-head > div:first-child > span:last-child');
      if (qTitleSpan) qTitleSpan.innerText = '4단계 완성 진행도';
      const qSubDesc = document.getElementById('dailyQuestSubDesc');
      if (qSubDesc) qSubDesc.style.display = 'none';
      document.getElementById('mvQuestCardHost').appendChild(questCard);
    }

    // 5) 퀴즈 헤더 · 모드 탭 · 슬림 프로그레스 게이지 바 세팅
    const qHeaderTitle = quizPane.querySelector('.quiz-header-row > div:first-child');
    if (qHeaderTitle) {
      qHeaderTitle.style.fontSize = '16px';
      qHeaderTitle.innerText = '퀴즈';
    }
    const tabNormSpan = document.querySelector('#tabQuizNormal span');
    if (tabNormSpan) tabNormSpan.innerText = '실전';

    const limitBar = document.getElementById('quizLimitBar');
    if (limitBar && !document.getElementById('mvQuizGaugeRow')) {
      const gaugeRow = document.createElement('div');
      gaugeRow.id = 'mvQuizGaugeRow';
      gaugeRow.className = 'mv-quiz-gauge-row';
      gaugeRow.innerHTML = `
        <div class="mv-quiz-gauge-track"><div id="mvQuizGaugeFill" class="mv-quiz-gauge-fill"></div></div>
        <div id="mvQuizGaugeMeta" class="mv-quiz-gauge-meta">남은 10문제</div>
      `;
      limitBar.appendChild(gaugeRow);
    }

    // 6) 활동·기록 퀴즈 진입 카드 초기 상태 동기화
    if (typeof window.syncQuizEntryCardUI === 'function') {
      window.syncQuizEntryCardUI();
    }

    // 7) 성취 배지 헤더 정돈
    const badgeGrid = document.getElementById('badgeCollection');
    if (badgeGrid && badgeGrid.previousElementSibling) {
      const bTitle = badgeGrid.previousElementSibling;
      bTitle.className = 'mv-badge-header';
      bTitle.removeAttribute('style');
      bTitle.innerHTML = `
        <span style="font-size:15px; font-weight:800;">성취 배지</span>
        <span id="mvBadgeCountMeta" style="font-size:12px; font-weight:700; color:var(--text-muted);">0 / 6</span>
      `;
    }
  }

  window.toggleMvWrongExpand = function () {
    mvWrongExpanded = !mvWrongExpanded;
    if (typeof window.renderWrongNotesSection === 'function') {
      window.renderWrongNotesSection();
    }
  };

  function wrapStep3QuizAndGamifyFunctions() {
    // 1) 방어권 카드 업데이트 시 버튼 단문 정리 & 벤토 타일 동기화
    if (typeof window.renderStreakFreezeCard === 'function' && !window.renderStreakFreezeCard.__mvWrapped) {
      const origFreeze = window.renderStreakFreezeCard;
      const wrappedFreeze = function () {
        const r = origFreeze.apply(this, arguments);
        const btnBuy = document.getElementById('btnBuyFreezeXp');
        const btnQuiz = document.getElementById('btnClaimFreezeQuiz');
        const freezes = (typeof myUser !== 'undefined' && myUser && myUser.streakFreezes != null) ? Number(myUser.streakFreezes) : 1;
        const availXp = (typeof window.getMyAvailableXpForShop === 'function')
          ? window.getMyAvailableXpForShop()
          : ((typeof window.getMyTotalXp === 'function') ? window.getMyTotalXp() : 0);

        if (btnBuy) {
          if (freezes >= 2) btnBuy.innerText = '장착 가득 참 (2/2)';
          else if (availXp < 50) btnBuy.innerText = `50 XP 충전 (${availXp} XP 가용)`;
          else btnBuy.innerText = '50 XP로 충전';
        }
        if (btnQuiz && typeof dailyQuizCache !== 'undefined') {
          const corr = Number(dailyQuizCache.correctToday) || 0;
          if (dailyQuizCache.quizFreezeClaimed) btnQuiz.innerText = '오늘 수령 완료 ✓';
          else if (freezes >= 2) btnQuiz.innerText = `퀴즈 ${Math.min(corr, 5)}/5 (가득 참)`;
          else if (corr >= 5) btnQuiz.innerText = '무료 방어권 받기';
          else btnQuiz.innerText = `퀴즈 보상 (${corr}/5 정답)`;
        }
        syncActivityBentoUI();
        return r;
      };
      wrappedFreeze.__mvWrapped = true;
      window.renderStreakFreezeCard = wrappedFreeze;
    }

    // 2) 콤보 배지 초단문화
    if (typeof window.renderQuizComboBadge === 'function' && !window.renderQuizComboBadge.__mvWrapped) {
      const origCombo = window.renderQuizComboBadge;
      const wrappedCombo = function () {
        const r = origCombo.apply(this, arguments);
        const el = document.getElementById('quizComboBadge');
        if (!el || typeof dailyQuizCache === 'undefined') return r;

        if (typeof quizPlayMode !== 'undefined' && quizPlayMode === 'REVIEW') {
          const wCnt = (typeof myWrongNotes !== 'undefined' && Array.isArray(myWrongNotes)) ? myWrongNotes.length : 0;
          el.innerText = `남은 오답 ${wCnt}개`;
          return r;
        }
        const combo = Number(dailyQuizCache.combo) || 0;
        const bonus = (typeof window.getQuizComboBonusXp === 'function') ? window.getQuizComboBonusXp(combo) : 0;
        if (combo <= 0) el.innerText = '+10 XP';
        else if (combo < 3) el.innerText = `${combo}콤보`;
        else el.innerText = `${combo}콤보 · +${10 + bonus} XP`;
        return r;
      };
      wrappedCombo.__mvWrapped = true;
      window.renderQuizComboBadge = wrappedCombo;
    }

    // 3) 슬림 퀴즈 게이지 바 동기화
    if (typeof window.updateQuizStatusHeader === 'function' && !window.updateQuizStatusHeader.__mvWrapped) {
      const origStatus = window.updateQuizStatusHeader;
      const wrappedStatus = function () {
        const res = origStatus.apply(this, arguments);
        const fillEl = document.getElementById('mvQuizGaugeFill');
        const metaEl = document.getElementById('mvQuizGaugeMeta');
        if (!fillEl || !metaEl || !res) return res;

        if (typeof quizPlayMode !== 'undefined' && quizPlayMode === 'REVIEW') {
          const wCnt = (typeof myWrongNotes !== 'undefined' && Array.isArray(myWrongNotes)) ? myWrongNotes.length : 0;
          fillEl.classList.add('review');
          fillEl.style.width = '100%';
          metaEl.innerText = `복습 모드 · 미해결 ${wCnt}개`;
        } else {
          fillEl.classList.remove('review');
          const used = Number(res.qState && res.qState.used) || 0;
          const maxA = Math.max(1, Number(res.maxAllowed) || 10);
          const rem = Math.max(0, Number(res.remaining) || 0);
          const ads = Number(res.qState && res.qState.adWatched) || 0;
          const pct = Math.min(100, Math.round((used / maxA) * 100));
          fillEl.style.width = `${pct}%`;
          const myCnt = (typeof myWords !== 'undefined' && Array.isArray(myWords))
            ? myWords.filter((w) => w && w.word && (w.meaning || w.aiMeaning)).length
            : 0;
          const mixPrefix = myCnt < 30 ? `혼합 출제(${myCnt}/30) · ` : '';
          metaEl.innerText = ads > 0
            ? `${mixPrefix}남은 ${rem}문제 · 충전 ${ads}/3`
            : `${mixPrefix}남은 ${rem}문제`;
        }
        return res;
      };
      wrappedStatus.__mvWrapped = true;
      window.updateQuizStatusHeader = wrappedStatus;
    }

    // 4) 말해보카식 퀴즈 문제·보기 미니멀 포맷팅
    if (typeof window.generateQuiz === 'function' && !window.generateQuiz.__mvWrapped) {
      const origGen = window.generateQuiz;
      const wrappedGen = function () {
        const r = origGen.apply(this, arguments);
        const playArea = document.getElementById('quizPlayArea');
        const limitArea = document.getElementById('quizLimitArea');

        // (A) 일일 한도 도달 화면 간결화
        if (limitArea && limitArea.style.display !== 'none') {
          const qState = (typeof dailyQuizCache !== 'undefined' && dailyQuizCache) ? dailyQuizCache : { adWatched: 0 };
          const adsLeft = Math.max(0, 3 - (Number(qState.adWatched) || 0));
          const lTitle = document.getElementById('limitTitle');
          const lDesc = document.getElementById('limitDesc');
          const adBtn = document.getElementById('btnWatchAdUnlock');
          if (adsLeft > 0) {
            if (lTitle) lTitle.innerText = '오늘 기본 문제를 다 풀었어요';
            if (lDesc) lDesc.innerHTML = `광고 시청 시 <strong>+5문제</strong> 충전 (${adsLeft}/3회 남음)`;
            if (adBtn) adBtn.innerText = '광고 보고 +5문제 충전';
          } else {
            const cdNow = (typeof window.getKstMidnightCountdownStr === 'function') ? window.getKstMidnightCountdownStr() : '00:00:00';
            if (lTitle) lTitle.innerText = '오늘 모든 퀴즈를 완료했어요';
            if (lDesc) lDesc.innerHTML = `초기화까지 <strong class="mv-midnight-timer" data-mv-midnight-timer="1">${cdNow}</strong> · 새로운 퀴즈가 열립니다.`;
            if (adBtn) adBtn.innerText = '오늘 충전 완료 (3/3)';
          }

          let revBtn = document.getElementById('mvBtnGoReviewFromLimit');
          const wCnt = (typeof myWrongNotes !== 'undefined' && Array.isArray(myWrongNotes)) ? myWrongNotes.length : 0;
          if (wCnt > 0) {
            if (!revBtn) {
              revBtn = document.createElement('button');
              revBtn.type = 'button';
              revBtn.id = 'mvBtnGoReviewFromLimit';
              revBtn.className = 'action-btn';
              revBtn.style.cssText = 'margin-top:8px; background:#FEF2F2; color:#DC2626;';
              revBtn.onclick = function () { if (typeof window.openDedicatedQuizScreen === 'function') window.openDedicatedQuizScreen('REVIEW'); else window.switchQuizPlayMode('REVIEW'); };
              limitArea.appendChild(revBtn);
            }
            revBtn.style.display = 'block';
            revBtn.innerText = `오답 복습하러 가기 (${wCnt})`;
          } else if (revBtn) {
            revBtn.style.display = 'none';
          }
          return r;
        }

        // (B) 문제 플레이 화면 불필요 부제 제거 & 원형 번호 옵션 적용
        if (playArea && playArea.style.display !== 'none' && typeof currentQuizData !== 'undefined' && currentQuizData) {
          const badgeEl = document.getElementById('quizTypeBadge');
          const qTitleEl = document.getElementById('quizQuestion');
          const qSubEl = document.getElementById('quizSub');
          const isRev = (typeof quizPlayMode !== 'undefined' && quizPlayMode === 'REVIEW');
          const prefix = isRev ? '복습 · ' : '';
          const qType = currentQuizData.type;
          const ansItem = currentQuizData.item || {};

          if (qType === 'CLOZE') {
            if (badgeEl) badgeEl.innerText = `${prefix}빈칸 채우기`;
            if (qTitleEl) qTitleEl.style.display = 'none';
            if (qSubEl) {
              qSubEl.style.display = 'block';
              qSubEl.innerText = `뜻 · ${ansItem.meaning || ''}`;
            }
          } else if (qType === 'SYNONYM' || qType === 'ANTONYM') {
            const isSyn = (qType === 'SYNONYM');
            if (badgeEl) badgeEl.innerText = `${prefix}${isSyn ? '유의어 찾기' : '반의어 찾기'}`;
            if (qTitleEl) {
              qTitleEl.style.display = 'block';
              qTitleEl.innerText = ansItem.word || '';
            }
            if (qSubEl) {
              qSubEl.style.display = 'block';
              qSubEl.innerText = ansItem.meaning || '';
            }
          } else {
            if (badgeEl) badgeEl.innerText = `${prefix}뜻 맞히기`;
            if (qTitleEl) {
              qTitleEl.style.display = 'block';
              qTitleEl.innerText = ansItem.word || '';
            }
            if (qSubEl) {
              qSubEl.style.display = 'none';
            }
          }

          const optBtns = document.querySelectorAll('#quizOptions .quiz-option-btn');
          optBtns.forEach((btn, idx) => {
            const choiceObj = currentQuizData.choices && currentQuizData.choices[idx];
            const labelTxt = choiceObj ? choiceObj.label : btn.innerText.replace(/^\d+\.\s*/, '');
            btn.innerHTML = `<span class="mv-opt-num">${idx + 1}</span><span style="flex:1;">${esc(labelTxt)}</span>`;
          });
        }
        return r;
      };
      wrappedGen.__mvWrapped = true;
      window.generateQuiz = wrappedGen;
    }

    // 5) 정답 확인 후 다음 버튼 단문화 & 벤토 타일 즉시 갱신
    if (typeof window.checkQuizAnswer === 'function' && !window.checkQuizAnswer.__mvWrapped) {
      const origCheck = window.checkQuizAnswer;
      const wrappedCheck = async function () {
        const r = await origCheck.apply(this, arguments);
        const nextBtn = document.getElementById('btnNextQuiz');
        if (nextBtn && nextBtn.style.display !== 'none') {
          if (typeof quizPlayMode !== 'undefined' && quizPlayMode === 'REVIEW') {
            const wCnt = (typeof myWrongNotes !== 'undefined' && Array.isArray(myWrongNotes)) ? myWrongNotes.length : 0;
            nextBtn.innerText = wCnt > 0 ? '다음 오답' : '오답 복습 완료';
          } else {
            nextBtn.innerText = nextBtn.innerText.includes('충전') ? '추가 충전 확인' : '다음 문제';
          }
        }
        if (typeof window.renderStreakFreezeCard === 'function') window.renderStreakFreezeCard();
        syncActivityBentoUI();
        return r;
      };
      wrappedCheck.__mvWrapped = true;
      window.checkQuizAnswer = wrappedCheck;
    }

    // 6) 오답 노트 리스트 컴팩트 렌더링 (빈 상태 1줄화 + 4개 초과 시 접기/더보기)
    if (typeof window.renderWrongNotesSection === 'function' && !window.renderWrongNotesSection.__mvWrapped) {
      window.renderWrongNotesSection = function () {
        const notes = (typeof myWrongNotes !== 'undefined' && Array.isArray(myWrongNotes)) ? myWrongNotes : [];
        const cnt = notes.length;
        const tabReviewLbl = document.getElementById('tabQuizReviewLabel');
        const cntPill = document.getElementById('wrongNoteCountPill');
        const startBtn = document.getElementById('btnStartWrongReview');
        const listBox = document.getElementById('wrongNoteListContainer');

        if (tabReviewLbl) tabReviewLbl.innerText = `오답 복습 ${cnt}`;
        if (cntPill) cntPill.innerText = `${cnt}`;
        if (typeof window.syncQuizEntryCardUI === 'function') window.syncQuizEntryCardUI();
        const wrongSecEl = document.getElementById('wrongNoteSection');
        if (wrongSecEl && (typeof quizPlayMode === 'undefined' || quizPlayMode !== 'REVIEW' || cnt === 0)) {
          wrongSecEl.style.display = 'none';
        }
        if (!listBox) return;

        if (cnt === 0) {
          listBox.innerHTML = `<div class="mv-wrong-empty-slim">미해결 오답 단어가 없어요 ✓</div>`;
          return;
        }

        const visibleLimit = mvWrongExpanded ? Math.min(cnt, 25) : Math.min(cnt, 4);
        const wordsArr = (typeof myWords !== 'undefined' && Array.isArray(myWords)) ? myWords : [];

        let html = notes.slice(0, visibleLimit).map((item, idx) => {
          const matchedMyWord = wordsArr.find(w => (item.wordId && w.id === item.wordId) || w.word === item.word);
          const openAttr = matchedMyWord
            ? `<button type="button" class="mv-mini-action-btn" style="background:var(--surface);" onclick="openBuilder('${esc(matchedMyWord.id)}')">학습</button>`
            : '';
          return `
            <div class="wrong-note-item">
              <div style="flex:1; min-width:0;">
                <div style="font-size:14.5px; font-weight:800; color:var(--text-main);">
                  <span>${esc(item.word)}</span>
                  <span class="wrong-cnt-tag">${Number(item.wrongCount) || 1}회</span>
                </div>
                <div style="font-size:12.5px; color:var(--text-sub); margin-top:2px; line-height:1.4; word-break:keep-all;">
                  ${formatMinimalMeaningHtml(item.meaning)}
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                ${openAttr}
                <button type="button" class="mv-mini-action-btn" style="background:var(--surface); width:26px; padding:0;" data-idx="${idx}" onclick="removeWrongNoteByIndex(Number(this.dataset.idx))" title="삭제">✕</button>
              </div>
            </div>
          `;
        }).join('');

        if (cnt > 4) {
          html += `
            <button type="button" class="mv-wrong-more-btn" onclick="toggleMvWrongExpand()">
              ${mvWrongExpanded ? '접기 ∧' : `오답 ${cnt - 4}개 더보기 ∨`}
            </button>
          `;
        }
        listBox.innerHTML = html;
      };
      window.renderWrongNotesSection.__mvWrapped = true;
    }

    // 7) 성취 배지 원형 아이콘 링 & 달성 카운터 적용 (v40 성취 배지 전당 활성 시 전용 렌더러 우선)
    if (typeof window.renderBadges === 'function' && !window.renderBadges.__mvWrapped && !window.renderBadges.__v40Achievements) {
      const origBadges = window.renderBadges;
      const wrappedBadges = function () {
        const r = origBadges.apply(this, arguments);
        if (window.MadeVocaAchievements) return r;
        const cards = document.querySelectorAll('#badgeCollection .badge-card');
        let unlockedCnt = 0;
        cards.forEach((c) => {
          if (c.classList.contains('unlocked')) unlockedCnt++;
          const iconDiv = c.firstElementChild;
          if (iconDiv && !iconDiv.classList.contains('mv-badge-icon-ring')) {
            iconDiv.className = 'mv-badge-icon-ring';
            iconDiv.removeAttribute('style');
          }
        });
        const meta = document.getElementById('mvBadgeCountMeta');
        if (meta && cards.length > 0) {
          meta.innerText = `${unlockedCnt} / ${cards.length} 달성`;
        }
        return r;
      };
      wrappedBadges.__mvWrapped = true;
      window.renderBadges = wrappedBadges;
    }
  }

  function bindGlobalEscapeClose() {
    if (document.__mvEscCloseBound) return;
    document.__mvEscCloseBound = true;
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const openModals = document.querySelectorAll('.modal-overlay.open');
      if (openModals.length > 0) {
        const topModal = openModals[openModals.length - 1];
        if (topModal.id !== 'firstProfileModal') topModal.classList.remove('open');
      }
    });
  }

  function initMinimalAllSteps() {
    // Step 1
    simplifyLoginScreen();
    simplifyWordsTabStatic();
    wrapGroupFilterBar();
    wrapRenderMyListForMinimalCards();
    simplifyProfileTab();
    simplifyCommonModals();

    // Step 2
    simplifyBuilderStaticDom();
    wrapBuilderDynamicFunctions();
    simplifyPoemTabDom();
    wrapPoemDynamicFunctions();

    // Step 3
    setupQuizTabMinimalDom();
    wrapStep3QuizAndGamifyFunctions();
    bindGlobalEscapeClose();

    if (typeof myUser !== 'undefined' && myUser) {
      if (typeof window.renderMyList === 'function') window.renderMyList();
      if (typeof window.renderWrongNotesSection === 'function') window.renderWrongNotesSection();
      if (typeof window.renderBadges === 'function') window.renderBadges();
    } else {
      syncActivityBentoUI();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMinimalAllSteps);
  } else {
    initMinimalAllSteps();
  }
})();


// ============================================================================
// [v30 QA 통합 패치 · UI/모달/수식/커스텀 삭제창] BUG-07, BUG-10, BUG-11, BUG-14, BUG-15
// ============================================================================
(function () {
  'use strict';

  const CLEAN_CLOSE_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  function injectQaUiStyles() {
    if (document.getElementById('mvQaUiStyleV30')) return;
    const st = document.createElement('style');
    st.id = 'mvQaUiStyleV30';
    st.textContent = `
      /* [BUG-10] 40자 장문 단어 오버플로우 및 우측 버튼 잘림 완벽 방지 */
      .mv-sum-head {
        align-items: flex-start !important;
        gap: 10px !important;
      }
      .mv-sum-word {
        flex: 1 1 auto !important;
        min-width: 0 !important;
        overflow-wrap: anywhere !important;
        word-break: break-word !important;
        line-height: 1.35 !important;
      }
      .mv-icon-actions {
        flex-shrink: 0 !important;
        margin-top: 2px;
      }

      /* [BUG-14 · BUG-07] style.zoom 배율까지 완벽 보정한 바텀시트 뷰포트 100% 수납 */
      .modal-overlay {
        z-index: 670 !important;
        top: 0 !important; left: 0 !important; right: 0 !important; bottom: auto !important;
        height: var(--mv-vis-h, 100dvh) !important;
        max-height: var(--mv-vis-h, 100dvh) !important;
        align-items: flex-end !important;
        overflow: hidden !important;
      }
      .bottom-sheet {
        max-height: calc(var(--mv-vis-h, 100dvh) - 22px) !important;
        overflow-y: auto !important;
        -webkit-overflow-scrolling: touch;
        padding: 12px 20px calc(18px + env(safe-area-inset-bottom, 0px)) !important;
        animation: none !important;
        transform: none !important;
      }
      .bottom-sheet::before {
        margin: 0 auto 10px !important;
      }

      /* [BUG-07] 깨짐 없는 SVG 닫기 버튼 */
      .mv-clean-close-btn {
        width: 34px !important;
        height: 34px !important;
        border-radius: 10px !important;
        border: none !important;
        background: var(--surface-muted, #F3F1EC) !important;
        color: var(--text-sub, #6B7684) !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        padding: 0 !important;
        flex-shrink: 0 !important;
      }
      .mv-clean-close-btn:active {
        background: #E2E8F0 !important;
        color: var(--text-main, #191F28) !important;
      }

      /* 10문제 완주 결과 요약 배너 */
      .mv-quiz-summary-strip {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin: 10px 0 14px;
        padding: 12px 10px;
        border-radius: 14px;
        background: var(--surface-muted, #F3F1EC);
      }
      .mv-quiz-sum-cell { text-align: center; }
      .mv-quiz-sum-val { font-size: 16px; font-weight: 800; color: var(--primary-dark, #2C6786); }
      .mv-quiz-sum-lbl { font-size: 11px; font-weight: 600; color: var(--text-muted, #8B95A1); margin-top: 2px; }
    `;
    document.head.appendChild(st);
  }

  function upgradeBrokenCloseButtons() {
    const skipOpenBtn = document.getElementById('btnSkipOpening');
    if (skipOpenBtn && !skipOpenBtn.dataset.qaIconFixed) {
      skipOpenBtn.dataset.qaIconFixed = '1';
      skipOpenBtn.style.display = 'inline-flex';
      skipOpenBtn.style.alignItems = 'center';
      skipOpenBtn.style.gap = '4px';
      skipOpenBtn.innerHTML = `<span>건너뛰기</span>${CLEAN_CLOSE_SVG}`;
    }

    const buttons = document.querySelectorAll('.modal-overlay button');
    buttons.forEach((btn) => {
      const txt = (btn.textContent || '').trim();
      if (txt === '✕' || txt === '×' || txt === 'X') {
        if (btn.closest('.wrong-note-item')) {
          btn.innerHTML = CLEAN_CLOSE_SVG;
          return;
        }
        btn.classList.add('mv-clean-close-btn');
        btn.innerHTML = CLEAN_CLOSE_SVG;
        btn.setAttribute('aria-label', '닫기');

        if (!btn.dataset.qaCloseBound) {
          btn.dataset.qaCloseBound = '1';
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const parentModal = btn.closest('.modal-overlay');
            if (parentModal && parentModal.id !== 'firstProfileModal') {
              if (parentModal.id === 'poemCameraModal' && typeof window.closePoemCameraModal === 'function') {
                window.closePoemCameraModal();
              } else {
                parentModal.classList.remove('open');
              }
            }
          });
        }
      }
    });
  }

  // [BUG-15] 브라우저 기본 confirm 대신 인앱 웹뷰 100% 호환 커스텀 삭제 확인 바텀시트
  let pendingConfirmAction = null;
  function openCustomDeleteSheet(wordTitle, onConfirmFn) {
    let modal = document.getElementById('mvCustomConfirmModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'modal-overlay';
      modal.id = 'mvCustomConfirmModal';
      modal.onclick = function (e) { if (e.target === modal) modal.classList.remove('open'); };
      modal.innerHTML = `
        <div class="bottom-sheet">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="font-size:17px; font-weight:800; color:var(--text-main);">단어 삭제</div>
            <button type="button" class="mv-clean-close-btn" onclick="document.getElementById('mvCustomConfirmModal').classList.remove('open')">${CLEAN_CLOSE_SVG}</button>
          </div>
          <div id="mvCustomConfirmDesc" style="font-size:13.5px; color:var(--text-sub); line-height:1.55; margin-bottom:18px;"></div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="action-btn" style="background:var(--surface-muted); color:var(--text-main); width:42%;" onclick="document.getElementById('mvCustomConfirmModal').classList.remove('open')">취소</button>
            <button type="button" id="mvBtnExecConfirmDel" class="action-btn" style="background:#DC2626; color:#FFFFFF; flex:1;">삭제하기</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      document.getElementById('mvBtnExecConfirmDel').onclick = function () {
        modal.classList.remove('open');
        if (typeof pendingConfirmAction === 'function') {
          const fn = pendingConfirmAction;
          pendingConfirmAction = null;
          fn();
        }
      };
    }
    pendingConfirmAction = onConfirmFn;
    const descEl = document.getElementById('mvCustomConfirmDesc');
    if (descEl) descEl.textContent = `'${wordTitle}' 단어를 단어장에서 삭제할까요? 삭제한 단어는 되돌릴 수 없습니다.`;
    modal.classList.add('open');
  }

  function patchQuizSummaryAndDeleteModals() {
    if (typeof window.generateQuiz === 'function' && !window.generateQuiz.__qaSumFixed) {
      const prevGen = window.generateQuiz;
      window.generateQuiz = function () {
        const r = prevGen.apply(this, arguments);
        const limitArea = document.getElementById('quizLimitArea');
        if (limitArea && limitArea.style.display !== 'none' && typeof dailyQuizCache !== 'undefined' && dailyQuizCache) {
          const used = Math.max(1, Number(dailyQuizCache.used) || 10);
          const corr = Math.min(used, Math.max(0, Number(dailyQuizCache.correctToday) || 0));
          const acc = Math.round((corr / used) * 100);
          const maxCombo = Math.max(Number(dailyQuizCache.maxCombo) || 0, Number(dailyQuizCache.combo) || 0);

          let sumStrip = document.getElementById('mvQuizSummaryStrip');
          if (!sumStrip) {
            sumStrip = document.createElement('div');
            sumStrip.id = 'mvQuizSummaryStrip';
            sumStrip.className = 'mv-quiz-summary-strip';
            const lDesc = document.getElementById('limitDesc');
            if (lDesc && lDesc.parentNode) {
              lDesc.parentNode.insertBefore(sumStrip, lDesc);
            }
          }
          sumStrip.innerHTML = `
            <div class="mv-quiz-sum-cell">
              <div class="mv-quiz-sum-val">${corr} / ${used}</div>
              <div class="mv-quiz-sum-lbl">오늘 정답</div>
            </div>
            <div class="mv-quiz-sum-cell">
              <div class="mv-quiz-sum-val">${acc}%</div>
              <div class="mv-quiz-sum-lbl">정답률</div>
            </div>
            <div class="mv-quiz-sum-cell">
              <div class="mv-quiz-sum-val">${maxCombo}콤보</div>
              <div class="mv-quiz-sum-lbl">최고 연속</div>
            </div>
          `;
        }
        return r;
      };
      window.generateQuiz.__qaSumFixed = true;
    }

    // 단어 점 3개(...) 삭제 & 상세 화면 삭제를 커스텀 바텀시트로 교체
    window.deleteWordFromDotMenu = function () {
      const target = (typeof myWords !== 'undefined' ? myWords : []).find((w) => w.id === dotMenuTargetWordId);
      if (!target) return;
      closeWordDotMenu();
      openCustomDeleteSheet(target.word, async () => {
        if (typeof window.markWordXpSettled === 'function') window.markWordXpSettled(target.word);
        myWords = myWords.filter((w) => w.id !== target.id);
        if (wordGroupMap[target.id]) {
          delete wordGroupMap[target.id];
          saveUserGroupsAndMap();
        }
        renderMyList();
        await sb.from('words').delete().eq('id', target.id);
        showToast('단어가 삭제되었습니다.');
      });
    };

    window.doDelete = function () {
      if (typeof curItem === 'undefined' || !curItem) return;
      const target = curItem;
      openCustomDeleteSheet(target.word, async () => {
        if (typeof window.markWordXpSettled === 'function') window.markWordXpSettled(target.word);
        myWords = myWords.filter((w) => w.id !== target.id);
        if (wordGroupMap[target.id]) {
          delete wordGroupMap[target.id];
          saveUserGroupsAndMap();
        }
        goToList();
        await sb.from('words').delete().eq('id', target.id);
        showToast('단어가 삭제되었습니다.');
      });
    };
  }

  function initQaUiPatch() {
    injectQaUiStyles();
    upgradeBrokenCloseButtons();
    patchQuizSummaryAndDeleteModals();

    const obs = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
          upgradeBrokenCloseButtons();
          break;
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initQaUiPatch);
  } else {
    initQaUiPatch();
  }
})();
