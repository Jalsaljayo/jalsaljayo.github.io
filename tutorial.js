// ============================================================================
// 메이드보카 (MadeVoca) 인터랙티브 스포트라이트 코치마크 튜토리얼 모듈 (tutorial.js v2)
// - 주간리그 Top 3 하이라이트와의 충돌 완전 방지 (튜토리얼 완주 후 일반 화면 복귀 시에만 하이라이트 재생)
// - 상단 텍스트 확장 · 스크롤 · 모바일 키보드(visualViewport.offsetTop) 완벽 대응 60fps 정밀 스포트라이트
// - 첫 단어 추가(+) -> 1·2단계 의미(+10 XP) -> 3단계 유·반의어(+10 XP) -> 4단계 마스터 금별(+20 XP) 완주!
// ============================================================================
(function () {
  'use strict';

  const TUTORIAL_STORAGE_PREFIX = 'madevoca_tutorial_done_v1_';
  const ASSET_EXPR_BASE = './assets/avatar/';
  const ASSET_EXPR_VER = '?v=20261207_set30';

  const SAMPLE_DATA = {
    word: '포용',
    sourceSentence: '진정한 리더는 나와 생각이 다른 사람의 의견까지 너그럽게 포용할 줄 알아야 한다.',
    mySentence: '우리 반 친구들은 전학 온 학생의 낯선 실수까지 따뜻하게 포용하며 먼저 손을 내밀었다.'
  };

  const tutState = {
    active: false,
    pendingAutoStart: false,
    step: 0, // 1..6
    autoCheckDoneForUser: '',
    autoLaunchTimer: null,
    syncInterval: null,
    rafId: null,
    resizeObs: null,
    lastBuilderBodyH: 0,
    lastAutoScrollAt: 0,
    step12FilledHint: false,
    step4FilledHint: false,
    transitionLock: false,
    lastRectKey: ''
  };

  function getMyUid() {
    return (typeof myUser !== 'undefined' && myUser && myUser.userId) ? String(myUser.userId) : '';
  }

  function hasCompletedTutorial(uid) {
    if (!uid) return false;
    try {
      return localStorage.getItem(TUTORIAL_STORAGE_PREFIX + uid) === '1';
    } catch (e) {
      return false;
    }
  }

  function markTutorialCompleted(uid) {
    if (!uid) return;
    try {
      localStorage.setItem(TUTORIAL_STORAGE_PREFIX + uid, '1');
    } catch (e) {}
  }

  function shouldAutoRunTutorialNow() {
    const uid = getMyUid();
    if (!uid || hasCompletedTutorial(uid)) return false;
    const nonCsvWords = (typeof myWords !== 'undefined' && Array.isArray(myWords))
      ? myWords.filter((w) => !w.isCsv)
      : [];
    return nonCsvWords.length === 0;
  }

  function getExprImgUrl(exprKey) {
    const key = exprKey || 'expr_default';
    return `${ASSET_EXPR_BASE}${key}.webp${ASSET_EXPR_VER}`;
  }

  function blurActiveBuilderInput() {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) {
      try { ae.blur(); } catch (e) {}
    }
  }

  function isBuilderInputFocused() {
    const ae = document.activeElement;
    if (!ae) return false;
    return ae.id === 'inpW' || ae.id === 'inpSrc' || ae.id === 'inpMy';
  }

  function playCoachSound(kind) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const notes = kind === 'FINISH'
        ? [523.25, 659.25, 783.99, 1046.5]
        : (kind === 'FILL' ? [587.33, 783.99] : [523.25, 659.25]);
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = ctx.currentTime + idx * 0.055;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.23);
      });
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 1. 스포트라이트 30% 암전 레이어 + 4방향 터치 잠금 실드 + 마스코트 말풍선 DOM 주입
  // --------------------------------------------------------------------------
  function injectTutorialDomOnce() {
    if (document.getElementById('mvTutorialRoot')) return;

    const styleEl = document.createElement('style');
    styleEl.id = 'mvTutorialStyle';
    styleEl.textContent = `
      /* 튜토리얼 진행 중 #screen-builder 하단에 넉넉한 스크롤 여백 확보 (위 텍스트가 길어져도 4단계 카드가 완벽히 올라오도록 보장) */
      body.mv-tut-body-pad #screen-builder .builder-body {
        padding-bottom: 240px !important;
      }

      /* 상단 네비게이션 '?' 가이드 미니 버튼 */
      .mv-top-guide-btn {
        width: 32px; height: 32px; border-radius: 10px;
        border: 1px solid rgba(59, 130, 166, 0.22);
        background: var(--surface, #FFFFFF);
        color: var(--primary, #3B82A6);
        font-size: 13.5px; font-weight: 900; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        box-shadow: 0 2px 8px rgba(25, 31, 40, 0.04);
        transition: transform 0.12s ease, background 0.15s ease;
      }
      .mv-top-guide-btn:active { transform: scale(0.92); background: var(--primary-soft, #EAF3F8); }

      #mvTutorialRoot {
        position: fixed; inset: 0; z-index: 820;
        pointer-events: none; display: none; overflow: hidden;
      }
      #mvTutorialRoot.open { display: block; }

      /* 타겟 바깥쪽 클릭 방지 4분할 투명 실드 (root 내부 절대 좌표) */
      .mv-tut-shield {
        position: absolute; z-index: 820;
        background: transparent;
        pointer-events: auto;
      }

      /* 30% 검은색 반투명 암전(rgba(0,0,0,0.32)) + 둥근 타겟 스포트라이트 링 (스크롤 지연 없이 1:1 밀착 추적) */
      #mvTutSpotlight {
        position: absolute; z-index: 821;
        pointer-events: none;
        border-radius: 18px;
        box-shadow:
          0 0 0 9999px rgba(0, 0, 0, 0.32),
          0 0 0 3px #3B82A6,
          0 0 22px rgba(59, 130, 166, 0.45);
        will-change: left, top, width, height;
      }
      #mvTutSpotlight.step-glide {
        transition:
          left 0.22s cubic-bezier(0.22, 1, 0.36, 1),
          top 0.22s cubic-bezier(0.22, 1, 0.36, 1),
          width 0.22s cubic-bezier(0.22, 1, 0.36, 1),
          height 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes mvTutRingPulse {
        0%, 100% { transform: scale(1); opacity: 0.95; }
        50% { transform: scale(1.025); opacity: 0.45; }
      }
      #mvTutSpotlight::after {
        content: ""; position: absolute; inset: -6px;
        border-radius: inherit;
        border: 2px solid #FBBF24;
        animation: mvTutRingPulse 1.5s ease-in-out infinite;
        pointer-events: none;
      }
      #mvTutSpotlight.nudge {
        box-shadow:
          0 0 0 9999px rgba(0, 0, 0, 0.36),
          0 0 0 4.5px #F59E0B,
          0 0 28px rgba(245, 158, 11, 0.72);
      }

      /* 자동 채우기 후 제출 버튼 강조 하이라이트 */
      @keyframes mvTutBtnGlow {
        0%, 100% { box-shadow: 0 0 0 0 rgba(59, 130, 166, 0.55); transform: scale(1); }
        50% { box-shadow: 0 0 0 7px rgba(59, 130, 166, 0); transform: scale(1.018); }
      }
      .mv-tut-btn-pulse {
        animation: mvTutBtnGlow 1.25s ease-in-out infinite !important;
      }

      /* 마스코트 + 말풍선 코치마크 컨테이너 */
      #mvTutCoachCard {
        position: absolute; z-index: 825;
        width: calc(100% - 24px); max-width: 376px;
        pointer-events: auto;
        will-change: left, top;
      }
      #mvTutCoachCard.step-glide {
        transition: top 0.22s cubic-bezier(0.22, 1, 0.36, 1), left 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes mvTutCoachPop {
        from { opacity: 0; transform: translateY(6px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-tut-bubble-box {
        position: relative;
        background: #FFFFFF;
        border: 2px solid #3B82A6;
        border-radius: 22px;
        padding: 12px 13px 12px 11px;
        box-shadow: 0 14px 36px rgba(15, 23, 42, 0.22);
        display: flex; align-items: center; gap: 11px;
        animation: mvTutCoachPop 0.22s ease-out;
      }

      /* 모바일 가상 키보드가 올라왔을 때 입력창을 절대 가리지 않는 슬림 바 모드 */
      #mvTutCoachCard.compact-kb .mv-tut-bubble-box {
        padding: 8px 11px; border-radius: 16px; gap: 9px;
      }
      #mvTutCoachCard.compact-kb .mv-tut-mascot-fig {
        width: 42px; height: 44px; border-radius: 11px;
      }
      #mvTutCoachCard.compact-kb .mv-tut-mascot-fig svg {
        width: 40px; height: 40px;
      }
      #mvTutCoachCard.compact-kb .mv-tut-desc {
        display: none;
      }
      #mvTutCoachCard.compact-kb .mv-tut-action-row {
        margin-top: 5px;
      }

      /* 타겟 방향을 정확히 가리키는 말풍선 꼬리 화살표 */
      .mv-tut-arrow {
        position: absolute; width: 14px; height: 14px;
        background: #FFFFFF;
        transform: rotate(45deg);
        left: var(--arrow-left, 50%);
        margin-left: -7px;
        pointer-events: none;
      }
      .mv-tut-arrow.top {
        top: -8px;
        border-left: 2px solid #3B82A6;
        border-top: 2px solid #3B82A6;
      }
      .mv-tut-arrow.bottom {
        bottom: -8px;
        border-right: 2px solid #3B82A6;
        border-bottom: 2px solid #3B82A6;
      }

      @keyframes mvTutMascotBob {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-4px); }
      }
      .mv-tut-mascot-fig {
        width: 64px; height: 70px; border-radius: 16px;
        background: radial-gradient(circle at 50% 35%, #FFFDF9 0%, #F3EFE6 100%);
        border: 1px solid rgba(59, 130, 166, 0.16);
        flex-shrink: 0; overflow: hidden;
        display: flex; align-items: center; justify-content: center;
        animation: mvTutMascotBob 2.4s ease-in-out infinite;
      }
      .mv-tut-mascot-fig svg {
        width: 62px; height: 62px; display: block;
      }

      .mv-tut-content {
        flex: 1; min-width: 0;
      }
      .mv-tut-meta-row {
        display: flex; justify-content: space-between; align-items: center;
        gap: 6px; margin-bottom: 3px;
      }
      .mv-tut-step-badge {
        font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px;
        background: var(--primary-soft, #EAF3F8); color: var(--primary-dark, #2C6786);
      }
      .mv-tut-skip-btn {
        background: none; border: none; padding: 2px 4px;
        font-size: 11px; font-weight: 700; color: #94A3B8; cursor: pointer;
      }
      .mv-tut-skip-btn:hover, .mv-tut-skip-btn:active { color: #475569; }

      .mv-tut-title {
        font-size: 13.5px; font-weight: 800; color: #191F28;
        letter-spacing: -0.02em; line-height: 1.3;
      }
      .mv-tut-desc {
        font-size: 12px; font-weight: 600; color: #4E5968;
        line-height: 1.44; margin-top: 3px; word-break: keep-all;
      }
      .mv-tut-action-row {
        display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px;
      }
      .mv-tut-autofill-btn {
        border: none; border-radius: 10px; padding: 7px 11px;
        background: linear-gradient(90deg, #FEF3C7 0%, #FDE68A 100%);
        color: #92400E; font-size: 11.5px; font-weight: 800;
        cursor: pointer; box-shadow: 0 2px 6px rgba(245, 158, 11, 0.18);
        display: inline-flex; align-items: center; gap: 4px;
        transition: transform 0.12s ease;
      }
      .mv-tut-autofill-btn:active { transform: scale(0.96); }

      .mv-tut-primary-btn {
        border: none; border-radius: 10px; padding: 8px 13px;
        background: #3B82A6; color: #FFFFFF;
        font-size: 12px; font-weight: 800; cursor: pointer;
        box-shadow: 0 3px 10px rgba(59, 130, 166, 0.25);
      }
      .mv-tut-primary-btn:active { transform: scale(0.96); }
      .mv-tut-ghost-btn {
        border: 1px solid rgba(59, 130, 166, 0.28); border-radius: 10px; padding: 7.5px 11px;
        background: #FFFFFF; color: #2C6786;
        font-size: 11.5px; font-weight: 800; cursor: pointer;
      }
    `;
    document.head.appendChild(styleEl);

    const root = document.createElement('div');
    root.id = 'mvTutorialRoot';
    root.innerHTML = `
      <div id="mvTutShieldTop" class="mv-tut-shield"></div>
      <div id="mvTutShieldBot" class="mv-tut-shield"></div>
      <div id="mvTutShieldLeft" class="mv-tut-shield"></div>
      <div id="mvTutShieldRight" class="mv-tut-shield"></div>
      <div id="mvTutSpotlight"></div>
      <div id="mvTutCoachCard"></div>
    `;
    document.body.appendChild(root);

    ['mvTutShieldTop', 'mvTutShieldBot', 'mvTutShieldLeft', 'mvTutShieldRight'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const sp = document.getElementById('mvTutSpotlight');
          if (sp) {
            sp.classList.add('nudge');
            setTimeout(() => sp.classList.remove('nudge'), 420);
          }
        });
      }
    });
  }

  function ensureTutorialEntryButtons() {
    injectTutorialDomOnce();

    const soundBtn = document.getElementById('btnSoundToggle');
    if (soundBtn && soundBtn.parentNode && !document.getElementById('mvBtnTopTutorial')) {
      const gBtn = document.createElement('button');
      gBtn.type = 'button';
      gBtn.id = 'mvBtnTopTutorial';
      gBtn.className = 'mv-top-guide-btn';
      gBtn.title = '이용방법 안내 (첫 단어 튜토리얼)';
      gBtn.innerText = '?';
      gBtn.onclick = function () { window.startMadeVocaTutorial(true); };
      soundBtn.parentNode.insertBefore(gBtn, soundBtn);
    }

    const profPane = document.getElementById('tab-profile');
    if (profPane && !document.getElementById('mvBtnReplayTutorial')) {
      const settingsGrp = profPane.querySelector('.mv-settings-group');
      if (settingsGrp) {
        const row = document.createElement('button');
        row.type = 'button';
        row.id = 'mvBtnReplayTutorial';
        row.className = 'mv-setting-row';
        row.onclick = function () { window.startMadeVocaTutorial(true); };
        row.innerHTML = `
          <span>이용방법 안내 (첫 단어 튜토리얼)</span>
          <span class="mv-setting-chevron">시작 ›</span>
        `;
        settingsGrp.insertBefore(row, settingsGrp.firstElementChild);
      } else {
        const replayOpenBtn = document.getElementById('btnReplayOpening');
        if (replayOpenBtn && replayOpenBtn.closest('.profile-box-card')) {
          const refCard = replayOpenBtn.closest('.profile-box-card');
          const card = document.createElement('div');
          card.className = 'profile-box-card';
          card.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:10px;';
          card.innerHTML = `
            <div>
              <div style="font-size:13px; font-weight:700;">첫 단어 만들기 안내</div>
              <div style="font-size:11px; color:var(--text-sub); margin-top:2px;">마스코트와 함께 1~4단계 단어 완성을 체험합니다.</div>
            </div>
            <button type="button" id="mvBtnReplayTutorial" onclick="window.startMadeVocaTutorial(true)" style="background:var(--primary-soft); color:var(--primary); border:1px solid #C5DDEC; padding:9px 14px; border-radius:10px; font-size:12px; font-weight:700; white-space:nowrap; cursor:pointer;">튜토리얼 시작</button>
          `;
          refCard.parentNode.insertBefore(card, refCard);
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. 단계별 타겟 DOM · 마스코트 표정 · 말풍선 대사 정의
  // --------------------------------------------------------------------------
  function clearPulseClasses() {
    ['btnS12', 'btnS3', 'btnS4'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('mv-tut-btn-pulse');
    });
  }

  function triggerBriefStepGlide() {
    const sp = document.getElementById('mvTutSpotlight');
    const cc = document.getElementById('mvTutCoachCard');
    if (sp) sp.classList.add('step-glide');
    if (cc) cc.classList.add('step-glide');
    setTimeout(() => {
      if (sp) sp.classList.remove('step-glide');
      if (cc) cc.classList.remove('step-glide');
    }, 240);
  }

  function getCurrentStepConfig() {
    const btn12 = document.getElementById('btnS12');
    const btn3 = document.getElementById('btnS3');
    const btn4 = document.getElementById('btnS4');

    switch (tutState.step) {
      case 1:
        return {
          stepNum: '1 / 6',
          selector: '#screen-list .btn-top-plus',
          pad: 7,
          radius: 16,
          expr: 'expr_wink',
          title: '반가워! 첫 단어를 만들어 볼까?',
          desc: '오른쪽 위 파란색 <strong>[＋] 버튼</strong>을 누르면 새 단어 학습이 시작돼. 지금 직접 눌러봐!',
          actionsHtml: ''
        };

      case 2: {
        const isAnalyzing = Boolean(btn12 && btn12.disabled);
        if (isAnalyzing) {
          return {
            stepNum: '2 / 6',
            selector: '#card12',
            pad: 6,
            radius: 20,
            expr: 'expr_calm',
            title: 'AI가 문맥 의미를 찾고 있어',
            desc: '문장 속에서 이 단어가 어떤 뜻으로 쓰였는지 정확히 분석 중이야. 잠시만 기다려 줘!',
            actionsHtml: ''
          };
        }
        return {
          stepNum: '2 / 6',
          selector: '#card12',
          pad: 6,
          radius: 20,
          expr: 'expr_happy',
          title: '1·2단계 · 단어와 문장 입력 (+10 XP)',
          desc: tutState.step12FilledHint
            ? '예시 단어와 문장이 쏙 들어갔어! 이제 파란색 <strong>[의미 찾기]</strong> 버튼을 눌러봐!'
            : '모르는 단어와 출처 문장을 적고 <strong>[의미 찾기]</strong>를 눌러봐! 아래 버튼으로 예시를 자동 입력해도 돼.',
          actionsHtml: `
            <button type="button" class="mv-tut-autofill-btn" onmousedown="event.preventDefault()" onclick="window.MadeVocaTutorial.fillStep12Sample()">
              <span>${tutState.step12FilledHint ? "예시 '포용' 다시 채우기" : "예시 '포용' 자동 채우기"}</span>
            </button>
          `
        };
      }

      case 3: {
        const isAnalyzing3 = Boolean(btn3 && btn3.disabled);
        return {
          stepNum: '3 / 6',
          selector: '#card3',
          pad: 6,
          radius: 20,
          expr: isAnalyzing3 ? 'expr_calm' : 'expr_default',
          title: isAnalyzing3 ? '유의어·반의어 탐색 중' : '동별 획득! 이제 3단계로 (+10 XP)',
          desc: isAnalyzing3
            ? '국어사전과 AI로 핵심 유의어·반의어를 짝짓고 있어!'
            : '문맥 뜻이 깔끔하게 정리됐지? 이번엔 아래 <strong>[유의어 · 반의어 보기]</strong> 버튼을 눌러 은별을 채워보자!',
          actionsHtml: ''
        };
      }

      case 4: {
        const isJudging = Boolean(btn4 && btn4.disabled);
        const hasRetryFeedback = Boolean(typeof curItem !== 'undefined' && curItem && curItem.star === 'SILVER' && curItem.aiFeedback);
        if (isJudging) {
          return {
            stepNum: '4 / 6',
            selector: '#card4',
            pad: 6,
            radius: 20,
            expr: 'expr_nervous',
            title: '두근두근... AI 선생님 심사 중!',
            desc: '단어의 문맥적 의미에 맞게 자연스러운 문장을 썼는지 꼼꼼히 확인하고 있어!',
            actionsHtml: ''
          };
        }
        return {
          stepNum: '4 / 6',
          selector: '#card4',
          pad: 6,
          radius: 20,
          expr: hasRetryFeedback ? 'expr_wink' : (tutState.step4FilledHint ? 'expr_happy' : 'expr_angry'),
          title: hasRetryFeedback ? '살짝만 다듬어 볼까?' : '4단계 · 마스터 금별 도전! (+20 XP)',
          desc: tutState.step4FilledHint
            ? '문장 준비 완료! 이제 아래 <strong>[문장 제출]</strong> 버튼을 눌러 마스터 금별을 받아보자!'
            : (hasRetryFeedback
              ? '수정 힌트를 참고해 고쳐보거나, <strong>[예시 문장 자동 채우기]</strong>로 바로 통과해 봐!'
              : '배운 단어를 넣어 나만의 문장을 만들고 <strong>[문장 제출]</strong>을 눌러봐!'),
          actionsHtml: `
            <button type="button" class="mv-tut-autofill-btn" onmousedown="event.preventDefault()" onclick="window.MadeVocaTutorial.fillStep4Sample()">
              <span>예시 문장 자동 채우기</span>
            </button>
          `
        };
      }

      case 5:
        return {
          stepNum: '5 / 6',
          selector: '#screen-builder .top-navbar button',
          pad: 6,
          radius: 13,
          expr: 'expr_love',
          title: '첫 마스터 금별 완성! (+40 XP)',
          desc: '최고야! 단어 1개를 마스터해서 벌써 <strong>40 XP</strong>가 쌓였어. 이제 왼쪽 위 <strong>[← 목록]</strong>을 눌러 단어장으로 나가보자!',
          actionsHtml: ''
        };

      case 6:
        return {
          stepNum: '6 / 6',
          selector: '#mvHeaderAvatarBtn',
          fallbackSelector: '#wordListContainer .word-item-card',
          pad: 7,
          radius: 16,
          expr: 'expr_happy',
          title: '완벽해! 모은 XP로 날 꾸며줘',
          desc: '공부해서 모은 XP(50 XP~)로 <strong>모자·의상·소품 소환</strong>을 돌리고, 테마 3종 도감을 완성해 <strong>전용 배경</strong>까지 해금해 봐!',
          actionsHtml: `
            <button type="button" class="mv-tut-ghost-btn" onclick="window.MadeVocaTutorial.finishAndOpen3D()">의상실 가기</button>
            <button type="button" class="mv-tut-primary-btn" onclick="window.MadeVocaTutorial.completeTutorial()">시작하기</button>
          `
        };

      default:
        return null;
    }
  }

  function resolveStepTargetEl(cfg) {
    if (!cfg) return null;
    let targetEl = document.querySelector(cfg.selector);
    if ((!targetEl || targetEl.offsetParent === null) && cfg.fallbackSelector) {
      targetEl = document.querySelector(cfg.fallbackSelector);
    }
    return targetEl;
  }

  // --------------------------------------------------------------------------
  // 3. 루트 상대 좌표계 기반 100% 무오차 측정 & 상단 텍스트 확장 자동 스크롤 보정
  // --------------------------------------------------------------------------
  function measureSceneGeometry(targetEl) {
    const rootEl = document.getElementById('mvTutorialRoot');
    if (!rootEl || !targetEl) return null;

    const zoomVal = parseFloat(document.documentElement.style.zoom || '1') || 1;
    const rootRect = rootEl.getBoundingClientRect();
    const scale = (rootEl.offsetWidth > 0 && rootRect.width > 0)
      ? (rootRect.width / rootEl.offsetWidth)
      : zoomVal;
    const rootW = rootEl.offsetWidth || Math.round((window.innerWidth || 390) / scale);
    const rootH = rootEl.offsetHeight || Math.round((window.innerHeight || 780) / scale);

    const rawRect = targetEl.getBoundingClientRect();

    // 모바일 가상 키보드·주소창 이동(visualViewport.offsetTop + height)까지 정확히 반영한 실제 가시 화면 범위
    let visTop = 0;
    let visBot = rootH;
    if (window.visualViewport && window.visualViewport.height > 150) {
      const vvTop = Math.round((window.visualViewport.offsetTop - rootRect.top) / scale);
      const vvBot = Math.round((window.visualViewport.offsetTop + window.visualViewport.height - rootRect.top) / scale);
      if (vvBot - vvTop >= 180) {
        visTop = Math.max(0, vvTop);
        visBot = Math.min(rootH, vvBot);
      }
    }

    return {
      scale,
      rootW,
      rootH,
      visTop,
      visBot,
      visH: Math.max(180, visBot - visTop),
      rawLeft: (rawRect.left - rootRect.left) / scale,
      rawTop: (rawRect.top - rootRect.top) / scale,
      rawW: rawRect.width / scale,
      rawH: rawRect.height / scale
    };
  }

  // 상단 요약글(#sum12, #sum3)이나 피드백이 길어져 타겟 카드가 밀려 내려갔을 때,
  // 타겟 카드 전체와 말풍선이 동시에 화면에 쾌적하게 들어오도록 스마트 스크롤 정렬!
  function ensureTargetComfortablyInView(smooth) {
    if (!tutState.active) return;
    const cfg = getCurrentStepConfig();
    const targetEl = resolveStepTargetEl(cfg);
    if (!cfg || !targetEl) return;

    const now = performance.now();
    if (now - tutState.lastAutoScrollAt < 220) return;

    if (tutState.step === 1 || tutState.step === 5 || tutState.step === 6) {
      if (window.scrollY > 10) {
        tutState.lastAutoScrollAt = now;
        window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
      }
      return;
    }

    const m = measureSceneGeometry(targetEl);
    if (!m) return;

    const pad = Number(cfg.pad) || 6;
    const hy = m.rawTop - pad;
    const hh = m.rawH + pad * 2;
    const coachEl = document.getElementById('mvTutCoachCard');
    const bubbleNeed = (coachEl && coachEl.offsetHeight ? coachEl.offsetHeight : 142) + 22;

    // 사용자가 직접 키보드를 띄워 타이핑 중일 때는 타겟 카드가 키보드에 가려질 때만 최소 스크롤
    if (isBuilderInputFocused()) {
      if (hy + hh > m.visBot - 10) {
        tutState.lastAutoScrollAt = now;
        const delta = (hy + hh) - (m.visBot - 16);
        window.scrollBy({ top: delta, behavior: 'smooth' });
      }
      return;
    }

    // Step 2(#card12): 페이지 상단 배치 -> 아래쪽에 말풍선 공간 확보
    if (tutState.step === 2) {
      if (hy < m.visTop + 56 || hy + hh > m.visBot - 20) {
        tutState.lastAutoScrollAt = now;
        const desiredTop = m.visTop + 68;
        window.scrollBy({ top: hy - desiredTop, behavior: smooth ? 'smooth' : 'auto' });
      }
      return;
    }

    // Step 3(#card3) & Step 4(#card4): 위에 요약 텍스트가 길어져 내려갔더라도
    // 타겟 카드 전체가 가시 영역 안에 들어오고 위쪽(또는 아래쪽)에 말풍선 공간(bubbleNeed)이 넉넉하도록 스크롤!
    const spaceAbove = hy - m.visTop;
    const spaceBelow = m.visBot - (hy + hh);
    const targetFullyInside = (hy >= m.visTop + 12) && (hy + hh <= m.visBot - 16);
    const hasBubbleRoom = (spaceAbove >= bubbleNeed) || (spaceBelow >= bubbleNeed);

    if (!targetFullyInside || !hasBubbleRoom) {
      tutState.lastAutoScrollAt = now;
      // 위쪽에 말풍선(bubbleNeed)을 띄우고 바로 아래에 타겟 카드를 안정적으로 배치
      const idealTop = m.visTop + Math.max(bubbleNeed + 8, Math.min(m.visH - hh - 28, Math.round(m.visH * 0.42)));
      const scrollDelta = hy - idealTop;
      if (Math.abs(scrollDelta) > 8) {
        window.scrollBy({ top: scrollDelta, behavior: smooth ? 'smooth' : 'auto' });
      }
    }
  }

  function renderCoachBubbleDom(cfg) {
    const card = document.getElementById('mvTutCoachCard');
    if (!card || !cfg) return;

    const renderSig = `${tutState.step}|${cfg.expr}|${cfg.title}|${cfg.desc}|${Boolean(cfg.actionsHtml)}`;
    if (card.dataset.renderSig === renderSig) return;
    card.dataset.renderSig = renderSig;

    card.innerHTML = `
      <div class="mv-tut-bubble-box">
        <div id="mvTutTailArrow" class="mv-tut-arrow top"></div>
        <div class="mv-tut-mascot-fig">
          <img src="${getExprImgUrl(cfg.expr)}" alt="모찌" style="width:100%;height:100%;object-fit:cover;object-position:center 18%;display:block;" onerror="this.style.display='none'"/>
        </div>
        <div class="mv-tut-content">
          <div class="mv-tut-meta-row">
            <span class="mv-tut-step-badge">가이드 ${cfg.stepNum}</span>
            <button type="button" class="mv-tut-skip-btn" onclick="window.MadeVocaTutorial.skipTutorial()">건너뛰기</button>
          </div>
          <div class="mv-tut-title">${cfg.title}</div>
          <div class="mv-tut-desc">${cfg.desc}</div>
          ${cfg.actionsHtml ? `<div class="mv-tut-action-row">${cfg.actionsHtml}</div>` : ''}
        </div>
      </div>
    `;
  }

  function updateSpotlightPosition(forceRecalc) {
    if (!tutState.active) return;
    const cfg = getCurrentStepConfig();
    if (!cfg) return;

    renderCoachBubbleDom(cfg);

    const targetEl = resolveStepTargetEl(cfg);
    if (!targetEl) return;

    const m = measureSceneGeometry(targetEl);
    if (!m) return;

    const pad = Number(cfg.pad) || 6;

    // 핵심 수정: vh 기준으로 높이를 절대 찌그러뜨리지 않고 타겟 요소의 100% 실제 외곽 크기를 그대로 감쌈!
    const hx = Math.max(4, Math.round(m.rawLeft) - pad);
    const hy = Math.round(m.rawTop) - pad;
    const hw = Math.min(m.rootW - hx - 4, Math.round(m.rawW) + pad * 2);
    const hh = Math.max(32, Math.round(m.rawH) + pad * 2);

    const kbTight = (isBuilderInputFocused() || m.visH < 480) && (m.visH - hh < 168);
    const rectKey = `${hx},${hy},${hw},${hh},${m.rootW},${m.rootH},${m.visTop},${m.visBot},${kbTight ? 1 : 0},${tutState.step}`;
    if (!forceRecalc && tutState.lastRectKey === rectKey) return;
    tutState.lastRectKey = rectKey;

    // 1) 스포트라이트 링 이동 (타겟 카드 100% 전체 영역 감싸기)
    const sp = document.getElementById('mvTutSpotlight');
    if (sp) {
      sp.style.left = hx + 'px';
      sp.style.top = hy + 'px';
      sp.style.width = hw + 'px';
      sp.style.height = hh + 'px';
      sp.style.borderRadius = (cfg.radius || 18) + 'px';
    }

    // 2) 4방향 터치 차단 실드 정렬 (타겟 구멍 내부는 입력칸·제출버튼 모두 터치 100% 통과!)
    const sTop = document.getElementById('mvTutShieldTop');
    const sBot = document.getElementById('mvTutShieldBot');
    const sLeft = document.getElementById('mvTutShieldLeft');
    const sRight = document.getElementById('mvTutShieldRight');

    const clampTopH = Math.max(0, hy);
    const botStart = Math.max(0, hy + hh);
    const middleTop = Math.max(0, hy);
    const middleH = Math.max(0, Math.min(m.rootH, hy + hh) - middleTop);

    if (sTop) { sTop.style.cssText = `left:0;top:0;width:${m.rootW}px;height:${clampTopH}px;`; }
    if (sBot) { sBot.style.cssText = `left:0;top:${botStart}px;width:${m.rootW}px;height:${Math.max(0, m.rootH - botStart)}px;`; }
    if (sLeft) { sLeft.style.cssText = `left:0;top:${middleTop}px;width:${Math.max(0, hx)}px;height:${middleH}px;`; }
    if (sRight) { sRight.style.cssText = `left:${hx + hw}px;top:${middleTop}px;width:${Math.max(0, m.rootW - (hx + hw))}px;height:${middleH}px;`; }

    // 3) 마스코트 말풍선 위치 (타겟 카드를 절대 덮지 않도록 위/아래 여유 공간 비교 후 정밀 배치)
    const coachCard = document.getElementById('mvTutCoachCard');
    const arrowEl = document.getElementById('mvTutTailArrow');
    if (!coachCard) return;

    coachCard.classList.toggle('compact-kb', kbTight);

    const cardW = Math.min(m.rootW - 24, 376);
    coachCard.style.width = cardW + 'px';
    const cardH = coachCard.offsetHeight || (kbTight ? 64 : 138);

    const targetCenterX = hx + hw / 2;
    const leftPos = Math.max(12, Math.min(m.rootW - cardW - 12, Math.round(targetCenterX - cardW / 2)));
    coachCard.style.left = leftPos + 'px';

    const spaceAbove = hy - m.visTop;
    const spaceBelow = m.visBot - (hy + hh);
    const placeBelow = (spaceBelow >= cardH + 20) || (spaceBelow > spaceAbove);

    let topPos;
    if (placeBelow) {
      // 타겟 바로 아래 배치 (절대 타겟 안쪽으로 침범하지 않음)
      topPos = hy + hh + 13;
      if (arrowEl) arrowEl.className = 'mv-tut-arrow top';
    } else {
      // 타겟 바로 위 배치 (절대 타겟 안쪽으로 침범하지 않음)
      topPos = Math.max(m.visTop + 6, hy - cardH - 13);
      if (topPos + cardH > hy - 6) {
        topPos = hy - cardH - 8;
      }
      if (arrowEl) arrowEl.className = 'mv-tut-arrow bottom';
    }
    coachCard.style.top = Math.round(topPos) + 'px';

    if (arrowEl) {
      const arrowX = Math.max(26, Math.min(cardW - 26, Math.round(targetCenterX - leftPos)));
      arrowEl.style.setProperty('--arrow-left', arrowX + 'px');
    }
  }

  // 튜토리얼이 켜져 있는 동안에만 작동하는 초경량 60fps 위치 동기화 루프
  function startRealtimeTrackingLoop() {
    if (tutState.rafId) cancelAnimationFrame(tutState.rafId);
    const tick = () => {
      if (!tutState.active) {
        tutState.rafId = null;
        return;
      }
      // 빌더 본문 높이가 동적으로 늘어났는지(요약문·피드백 렌더링 등) 즉시 감지하여 자동 스크롤 보정
      const bBody = document.querySelector('#screen-builder .builder-body');
      if (bBody && document.getElementById('screen-builder').classList.contains('active')) {
        const curH = bBody.scrollHeight;
        if (curH !== tutState.lastBuilderBodyH) {
          tutState.lastBuilderBodyH = curH;
          ensureTargetComfortablyInView(true);
        }
      }
      updateSpotlightPosition(false);
      tutState.rafId = requestAnimationFrame(tick);
    };
    tutState.rafId = requestAnimationFrame(tick);

    if (typeof ResizeObserver !== 'undefined' && !tutState.resizeObs) {
      tutState.resizeObs = new ResizeObserver(() => {
        if (!tutState.active) return;
        tutState.lastRectKey = '';
        updateSpotlightPosition(true);
      });
      ['#screen-builder .builder-body', '#card12', '#card3', '#card4'].forEach((sel) => {
        const el = document.querySelector(sel);
        if (el) tutState.resizeObs.observe(el);
      });
    }
  }

  // --------------------------------------------------------------------------
  // 4. 사용자 실제 조작 감지 및 단계 자동 전환 워처
  // --------------------------------------------------------------------------
  function evaluateStepTransitions() {
    if (!tutState.active || tutState.transitionLock) return;

    const isListActive = document.getElementById('screen-list') && document.getElementById('screen-list').classList.contains('active');
    const isBuilderActive = document.getElementById('screen-builder') && document.getElementById('screen-builder').classList.contains('active');
    const btn12 = document.getElementById('btnS12');
    const btn3 = document.getElementById('btnS3');
    const btn4 = document.getElementById('btnS4');
    const item = (typeof curItem !== 'undefined') ? curItem : null;

    // Step 1 -> Step 2: '+' 버튼을 눌러 #screen-builder 진입
    if (tutState.step === 1 && isBuilderActive) {
      tutState.step = 2;
      tutState.step12FilledHint = false;
      tutState.lastRectKey = '';
      triggerBriefStepGlide();
      playCoachSound('STEP');
      ensureTargetComfortablyInView(false);
      updateSpotlightPosition(true);
      return;
    }

    // Step 2~4 도중 수동으로 목록으로 나간 경우 안전 종료
    if (tutState.step >= 2 && tutState.step <= 4 && isListActive) {
      stopTutorialOverlay(false);
      if (typeof window.showToast === 'function') {
        window.showToast('이용방법 안내를 잠시 닫았어요. 상단 [?] 버튼으로 언제든 다시 볼 수 있습니다!');
      }
      if (typeof window.flushPendingLeagueCeremony === 'function') {
        window.flushPendingLeagueCeremony();
      }
      return;
    }

    // Step 2 -> Step 3: 1·2단계 의미 찾기 완료 (BRONZE 달성)
    if (tutState.step === 2 && isBuilderActive && item && item.star === 'BRONZE' && btn12 && !btn12.disabled) {
      tutState.transitionLock = true;
      clearPulseClasses();
      blurActiveBuilderInput();
      setTimeout(() => {
        tutState.step = 3;
        tutState.transitionLock = false;
        tutState.lastRectKey = '';
        triggerBriefStepGlide();
        ensureTargetComfortablyInView(true);
        updateSpotlightPosition(true);
      }, 360);
      return;
    }

    // Step 3 -> Step 4: 3단계 유의어·반의어 완료 (SILVER 달성)
    if (tutState.step === 3 && isBuilderActive && item && item.star === 'SILVER' && btn3 && !btn3.disabled) {
      tutState.transitionLock = true;
      clearPulseClasses();
      blurActiveBuilderInput();
      setTimeout(() => {
        blurActiveBuilderInput();
        tutState.step = 4;
        tutState.step4FilledHint = false;
        tutState.transitionLock = false;
        tutState.lastRectKey = '';
        triggerBriefStepGlide();
        ensureTargetComfortablyInView(true);
        updateSpotlightPosition(true);
      }, 360);
      return;
    }

    // Step 4 -> Step 5: 4단계 마스터 금별(GOLD) 달성!
    if (tutState.step === 4 && isBuilderActive && item && item.star === 'GOLD' && btn4 && !btn4.disabled) {
      tutState.transitionLock = true;
      clearPulseClasses();
      blurActiveBuilderInput();
      playCoachSound('FINISH');
      setTimeout(() => {
        tutState.step = 5;
        tutState.transitionLock = false;
        tutState.lastRectKey = '';
        triggerBriefStepGlide();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        updateSpotlightPosition(true);
      }, 720);
      return;
    }

    // Step 5 -> Step 6: '← 목록' 버튼을 눌러 #screen-list 복귀
    if (tutState.step === 5 && isListActive) {
      tutState.step = 6;
      tutState.lastRectKey = '';
      markTutorialCompleted(getMyUid());
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (typeof window.refreshAllAvatarWidgets === 'function') {
        try { window.refreshAllAvatarWidgets(); } catch (e) {}
      }
      triggerBriefStepGlide();
      playCoachSound('STEP');
      updateSpotlightPosition(true);
      setTimeout(() => {
        tutState.lastRectKey = '';
        updateSpotlightPosition(true);
      }, 150);
      return;
    }
  }

  // --------------------------------------------------------------------------
  // 5. 말풍선 내부 [예시 자동 채우기] 도우미
  // --------------------------------------------------------------------------
  function fillStep12Sample() {
    const inpW = document.getElementById('inpW');
    const inpSrc = document.getElementById('inpSrc');
    const btn12 = document.getElementById('btnS12');
    if (!inpW || !inpSrc) return;

    blurActiveBuilderInput();
    inpW.value = SAMPLE_DATA.word;
    inpSrc.value = SAMPLE_DATA.sourceSentence;
    inpW.dispatchEvent(new Event('input', { bubbles: true }));
    inpSrc.dispatchEvent(new Event('input', { bubbles: true }));

    tutState.step12FilledHint = true;
    tutState.lastRectKey = '';
    if (btn12) btn12.classList.add('mv-tut-btn-pulse');
    playCoachSound('FILL');
    ensureTargetComfortablyInView(true);
    updateSpotlightPosition(true);
  }

  function buildSmartStep4SampleSentence() {
    const item = (typeof curItem !== 'undefined' && curItem) ? curItem : null;
    const w = item && item.word ? String(item.word).trim() : SAMPLE_DATA.word;

    if (!w || w === SAMPLE_DATA.word) {
      return SAMPLE_DATA.mySentence;
    }
    const presets = {
      '관조': '시인은 계절이 조용히 저물어 가는 풍경을 차분한 시선으로 관조하며 시상을 떠올렸다.',
      '성찰': '일기를 쓰며 오늘 하루 나의 말과 행동을 차분하게 성찰하는 뜻깊은 시간을 가졌다.',
      '배양': '독서 토론 활동은 학생들의 비판적 사고력을 꾸준히 배양하는 데 큰 도움을 준다.',
      '통찰': '그 소설가는 평범한 일상 속에서도 인간 내면의 본질을 날카롭게 통찰하여 작품에 담아냈다.'
    };
    if (presets[w]) return presets[w];

    if (w.endsWith('하다')) {
      const stem = w.slice(0, -2);
      return `어려운 상황 속에서도 끝까지 서로를 진심으로 ${stem}하며 함께 문제를 해결해 나갔다.`;
    }
    if (w.endsWith('다') && w.length >= 2) {
      return `수업 시간에 배운 '${w}'의 문맥적 쓰임을 떠올리며 공책에 구체적인 예문을 정성껏 적었다.`;
    }
    return `독서 시간에 깊이 있는 ${w}의 가치를 깨닫고 친구들과 진지하게 생각을 나누었다.`;
  }

  function fillStep4Sample() {
    const inpMy = document.getElementById('inpMy');
    const btn4 = document.getElementById('btnS4');
    if (!inpMy) return;

    blurActiveBuilderInput();
    inpMy.value = buildSmartStep4SampleSentence();
    inpMy.dispatchEvent(new Event('input', { bubbles: true }));

    tutState.step4FilledHint = true;
    tutState.lastRectKey = '';
    if (btn4) btn4.classList.add('mv-tut-btn-pulse');
    playCoachSound('FILL');
    setTimeout(() => {
      ensureTargetComfortablyInView(true);
      updateSpotlightPosition(true);
    }, 60);
  }

  // --------------------------------------------------------------------------
  // 6. 튜토리얼 시작 · 건너뛰기 · 완료 · 주간리그 하이라이트 순서 연동
  // --------------------------------------------------------------------------
  function startMadeVocaTutorial(isManualReplay) {
    ensureTutorialEntryButtons();
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) return;

    // 만약 주간리그 Top 3 하이라이트나 3D 의상실이 열려 있었다면 즉시 닫고 튜토리얼 종료 후로 연기!
    if (typeof window.deferOpenLeagueCeremony === 'function') {
      window.deferOpenLeagueCeremony();
    }
    if (typeof window.isAvatarStudioOpen === 'function' && window.isAvatarStudioOpen()) {
      window.closeAvatarStudio();
    }
    if (typeof window.goToList === 'function') {
      window.goToList();
    }
    if (typeof window.switchMainTab === 'function') {
      window.switchMainTab('words', 0);
    }
    window.scrollTo(0, 0);

    clearPulseClasses();
    tutState.pendingAutoStart = false;
    tutState.active = true;
    tutState.step = 1;
    tutState.step12FilledHint = false;
    tutState.step4FilledHint = false;
    tutState.transitionLock = false;
    tutState.lastRectKey = '';
    tutState.lastBuilderBodyH = 0;

    document.body.classList.add('mv-tut-body-pad');
    const root = document.getElementById('mvTutorialRoot');
    if (root) root.classList.add('open');

    if (tutState.syncInterval) clearInterval(tutState.syncInterval);
    tutState.syncInterval = setInterval(evaluateStepTransitions, 120);
    startRealtimeTrackingLoop();

    playCoachSound('STEP');
    setTimeout(() => updateSpotlightPosition(true), 60);

    if (isManualReplay && typeof window.showToast === 'function') {
      window.showToast('마스코트와 함께 첫 단어 마스터 가이드를 시작합니다!');
    }
  }

  function stopTutorialOverlay(markDone) {
    tutState.active = false;
    tutState.pendingAutoStart = false;
    tutState.step = 0;
    tutState.transitionLock = false;
    clearPulseClasses();
    document.body.classList.remove('mv-tut-body-pad');

    if (tutState.syncInterval) {
      clearInterval(tutState.syncInterval);
      tutState.syncInterval = null;
    }
    if (tutState.rafId) {
      cancelAnimationFrame(tutState.rafId);
      tutState.rafId = null;
    }
    if (tutState.resizeObs) {
      tutState.resizeObs.disconnect();
      tutState.resizeObs = null;
    }
    const root = document.getElementById('mvTutorialRoot');
    if (root) root.classList.remove('open');

    if (markDone) {
      markTutorialCompleted(getMyUid());
    }
  }

  function skipTutorial() {
    stopTutorialOverlay(true);
    if (typeof window.showToast === 'function') {
      window.showToast('가이드를 건너뛰었어요. 상단 [?] 버튼이나 [내 정보]에서 언제든 다시 볼 수 있어요!');
    }
    // 일반 화면(#screen-list)에 있거나 복귀하는 즉시 보류 중이던 주간리그 Top 3 하이라이트가 이어서 실행됨
    if (typeof window.flushPendingLeagueCeremony === 'function') {
      window.flushPendingLeagueCeremony();
    }
  }

  function completeTutorial() {
    stopTutorialOverlay(true);
    playCoachSound('FINISH');
    if (typeof window.fireConfetti === 'function') window.fireConfetti(false);
    if (typeof window.showToast === 'function') {
      window.showToast('첫 단어 마스터 완료! 이제 메이드보카에서 어휘력을 키워보세요!');
    }
    // 튜토리얼이 완전히 끝나고 일반 화면으로 넘어왔으므로 보류 중이던 주간리그 1·2·3순위 영상 실행!
    if (typeof window.flushPendingLeagueCeremony === 'function') {
      window.flushPendingLeagueCeremony();
    }
  }

  function finishAndOpen3D() {
    stopTutorialOverlay(true);
    if (typeof window.openAvatarStudio === 'function') {
      window.openAvatarStudio('CLOSET');
    }
    // 3D 의상실이 닫히고 일반 화면으로 돌아올 때 주간리그 하이라이트가 실행되도록 큐 깨우기
    if (typeof window.flushPendingLeagueCeremony === 'function') {
      window.flushPendingLeagueCeremony();
    }
  }

  // 최초 가입/접속 학생: 오프닝 영상 직후 튜토리얼을 최우선 실행하고 주간리그 하이라이트는 뒤로 미룸!
  function scheduleFirstTimeAutoTutorial() {
    const uid = getMyUid();
    if (!uid || tutState.autoCheckDoneForUser === uid) return;
    tutState.autoCheckDoneForUser = uid;

    if (!shouldAutoRunTutorialNow()) {
      tutState.pendingAutoStart = false;
      return;
    }

    tutState.pendingAutoStart = true;
    if (tutState.autoLaunchTimer) clearInterval(tutState.autoLaunchTimer);
    let waited = 0;

    // checkAndPlayFirstOpening() 호출 직후 오프닝 영상이 열릴 시간을 260ms 보장한 뒤 감시 시작
    setTimeout(() => {
      tutState.autoLaunchTimer = setInterval(() => {
        waited += 300;
        if (waited > 60000) {
          tutState.pendingAutoStart = false;
          clearInterval(tutState.autoLaunchTimer);
          tutState.autoLaunchTimer = null;
          return;
        }
        const listScr = document.getElementById('screen-list');
        const openVid = document.getElementById('openingVideoOverlay');
        const profMd = document.getElementById('firstProfileModal');

        const ready = Boolean(listScr && listScr.classList.contains('active')) &&
          !(openVid && openVid.classList.contains('open')) &&
          !(profMd && profMd.classList.contains('open'));

        if (ready) {
          clearInterval(tutState.autoLaunchTimer);
          tutState.autoLaunchTimer = null;
          if (!tutState.active && shouldAutoRunTutorialNow()) {
            startMadeVocaTutorial(false);
          } else {
            tutState.pendingAutoStart = false;
          }
        }
      }, 300);
    }, 260);
  }

  function bindTutorialHooks() {
    ensureTutorialEntryButtons();

    const forceSync = () => {
      if (tutState.active) {
        tutState.lastRectKey = '';
        updateSpotlightPosition(true);
      }
    };
    window.addEventListener('resize', forceSync);
    window.addEventListener('scroll', forceSync, true);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', forceSync);
      window.visualViewport.addEventListener('scroll', forceSync);
    }

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__mvTutorialHooked) {
      const origSetup = window.setupUserView;
      const wrappedSetup = function () {
        // league.js보다 먼저 pendingAutoStart 플래그를 세워 주간리그 하이라이트가 튜토리얼보다 먼저 뜨지 못하게 선제 차단!
        tutState.autoCheckDoneForUser = '';
        tutState.pendingAutoStart = shouldAutoRunTutorialNow();
        const res = origSetup.apply(this, arguments);
        ensureTutorialEntryButtons();
        scheduleFirstTimeAutoTutorial();
        return res;
      };
      wrappedSetup.__mvTutorialHooked = true;
      window.setupUserView = wrappedSetup;
    }

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab.__mvTutorialTabHooked) {
      const origSwitch = window.switchMainTab;
      const wrappedSwitch = function () {
        const res = origSwitch.apply(this, arguments);
        ensureTutorialEntryButtons();
        return res;
      };
      wrappedSwitch.__mvTutorialTabHooked = true;
      window.switchMainTab = wrappedSwitch;
    }

    if (getMyUid()) {
      scheduleFirstTimeAutoTutorial();
    }
  }

  window.startMadeVocaTutorial = startMadeVocaTutorial;
  window.MadeVocaTutorial = {
    start: startMadeVocaTutorial,
    skipTutorial,
    completeTutorial,
    finishAndOpen3D,
    fillStep12Sample,
    fillStep4Sample,
    isActive: function () { return tutState.active; },
    isBlockingCeremony: function () {
      return Boolean(tutState.active || tutState.pendingAutoStart || shouldAutoRunTutorialNow());
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTutorialHooks);
  } else {
    bindTutorialHooks();
  }
})();
