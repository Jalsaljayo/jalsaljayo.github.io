// ============================================================================
// 메이드보카 (MadeVoca) 인터랙티브 스포트라이트 코치마크 튜토리얼 모듈 (tutorial.js)
// - 타겟 외 영역 30% 암전(rgba(0,0,0,0.32)) + 오작동 터치 차단 + 타겟 영역 실터치 통과
// - 고화질 마스코트(표정 변화) 말풍선 가이드 + [✨ 예시 자동 채우기] 원터치 도우미
// - 첫 단어 추가(+) -> 1·2단계 의미(+10 XP) -> 3단계 유·반의어(+10 XP) -> 4단계 마스터 금별(+20 XP) 완주!
// ============================================================================
(function () {
  'use strict';

  const TUTORIAL_STORAGE_PREFIX = 'madevoca_tutorial_done_v1_';
  const ASSET_EXPR_BASE = './assets/avatar/';
  const ASSET_EXPR_VER = '?v=20261202_hd7';

  const SAMPLE_DATA = {
    word: '포용',
    sourceSentence: '진정한 리더는 나와 생각이 다른 사람의 의견까지 너그럽게 포용할 줄 알아야 한다.',
    mySentence: '우리 반 친구들은 전학 온 학생의 낯선 실수까지 따뜻하게 포용하며 먼저 손을 내밀었다.'
  };

  const tutState = {
    active: false,
    step: 0, // 1..6
    autoCheckDoneForUser: '',
    autoLaunchTimer: null,
    syncInterval: null,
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

  function getExprImgUrl(exprKey) {
    const key = exprKey || 'expr_default';
    return `${ASSET_EXPR_BASE}${key}.webp${ASSET_EXPR_VER}`;
  }

  // 모바일/태블릿 CSS zoom 배율 환경에서도 1픽셀 오차 없는 좌표 변환 비율 계산
  function getBcrScale() {
    const docEl = document.documentElement;
    if (!docEl || !docEl.offsetWidth) return 1;
    const ratio = docEl.getBoundingClientRect().width / docEl.offsetWidth;
    return (ratio && isFinite(ratio) && ratio > 0.1) ? ratio : 1;
  }

  function getViewportSizeCss() {
    const scale = getBcrScale();
    const docEl = document.documentElement;
    const vw = docEl && docEl.clientWidth ? docEl.clientWidth : Math.round((window.innerWidth || 390) / scale);
    let vh = docEl && docEl.clientHeight ? docEl.clientHeight : Math.round((window.innerHeight || 780) / scale);
    if (window.visualViewport && window.visualViewport.height) {
      const vvh = Math.round(window.visualViewport.height / scale);
      if (vvh > 220 && vvh < vh) vh = vvh;
    }
    return { vw, vh, scale };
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
        pointer-events: none; display: none;
      }
      #mvTutorialRoot.open { display: block; }

      /* 타겟 바깥쪽 클릭 방지 4분할 투명 실드 */
      .mv-tut-shield {
        position: fixed; z-index: 820;
        background: transparent;
        pointer-events: auto;
      }

      /* 30% 검은색 반투명 암전(rgba(0,0,0,0.32)) + 둥근 타겟 스포트라이트 링 */
      #mvTutSpotlight {
        position: fixed; z-index: 821;
        pointer-events: none;
        border-radius: 18px;
        box-shadow:
          0 0 0 9999px rgba(0, 0, 0, 0.32),
          0 0 0 3px #3B82A6,
          0 0 22px rgba(59, 130, 166, 0.45);
        transition:
          left 0.26s cubic-bezier(0.22, 1, 0.36, 1),
          top 0.26s cubic-bezier(0.22, 1, 0.36, 1),
          width 0.26s cubic-bezier(0.22, 1, 0.36, 1),
          height 0.26s cubic-bezier(0.22, 1, 0.36, 1),
          border-radius 0.22s ease;
      }
      @keyframes mvTutRingPulse {
        0%, 100% { transform: scale(1); opacity: 0.95; }
        50% { transform: scale(1.03); opacity: 0.45; }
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
        position: fixed; z-index: 825;
        width: calc(100vw - 24px); max-width: 376px;
        pointer-events: auto;
        transition: top 0.26s cubic-bezier(0.22, 1, 0.36, 1), left 0.26s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes mvTutCoachPop {
        from { opacity: 0; transform: translateY(8px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .mv-tut-bubble-box {
        position: relative;
        background: #FFFFFF;
        border: 2px solid #3B82A6;
        border-radius: 22px;
        padding: 13px 14px 13px 12px;
        box-shadow: 0 14px 36px rgba(15, 23, 42, 0.22);
        display: flex; align-items: center; gap: 11px;
        animation: mvTutCoachPop 0.24s ease-out;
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
        width: 66px; height: 72px; border-radius: 16px;
        background: radial-gradient(circle at 50% 35%, #FFFDF9 0%, #F3EFE6 100%);
        border: 1px solid rgba(59, 130, 166, 0.16);
        flex-shrink: 0; overflow: hidden;
        display: flex; align-items: center; justify-content: center;
        animation: mvTutMascotBob 2.4s ease-in-out infinite;
      }
      .mv-tut-mascot-fig svg {
        width: 64px; height: 64px; display: block;
      }

      .mv-tut-content {
        flex: 1; min-width: 0;
      }
      .mv-tut-meta-row {
        display: flex; justify-content: space-between; align-items: center;
        gap: 6px; margin-bottom: 4px;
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
        line-height: 1.45; margin-top: 3px; word-break: keep-all;
      }
      .mv-tut-action-row {
        display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px;
      }
      .mv-tut-autofill-btn {
        border: none; border-radius: 10px; padding: 7.5px 11px;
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

    // 암전된 바깥 영역을 누르면 스포트라이트 링이 반짝이며 눌러야 할 위치를 알려줌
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

  // 상단 네비게이션 '?' 버튼 및 [내 정보] 탭 '이용방법 안내 다시보기' 메뉴 설치
  function ensureTutorialEntryButtons() {
    injectTutorialDomOnce();

    // 1) 메인 상단 네비바 '?' 버튼 (소리 아이콘 왼쪽)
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

    // 2) [내 정보] 탭 설정 리스트 맨 위에 '이용방법 안내 다시보기' 추가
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
            title: 'AI가 문맥 의미를 찾고 있어 ✨',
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
            ? '예시 단어와 문장이 쏙 들어갔어! 이제 바로 위 파란색 <strong>[의미 찾기]</strong> 버튼을 눌러봐!'
            : '모르는 단어와 출처 문장을 적고 <strong>[의미 찾기]</strong>를 눌러봐! 아래 말풍선 버튼으로 예시를 자동 입력해도 돼.',
          actionsHtml: `
            <button type="button" class="mv-tut-autofill-btn" onmousedown="event.preventDefault()" onclick="window.MadeVocaTutorial.fillStep12Sample()">
              <span>✨</span><span>${tutState.step12FilledHint ? "예시 '포용' 다시 채우기" : "예시 '포용' 자동 채우기"}</span>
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
          title: isAnalyzing3 ? '유의어·반의어 탐색 중 ✨' : '동별 획득! 이제 3단계로 (+10 XP)',
          desc: isAnalyzing3
            ? '국어사전과 AI로 핵심 유의어·반의어를 짝짓고 있어!'
            : '문맥 뜻이 깔끔하게 정리됐지? 이번엔 <strong>[유의어 · 반의어 보기]</strong> 버튼을 눌러 은별을 채워보자!',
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
            ? '문장 준비 완료! 이제 바로 위 <strong>[문장 제출]</strong> 버튼을 눌러 마스터 금별을 받아보자!'
            : (hasRetryFeedback
              ? '위 수정 힌트를 참고해 고쳐보거나, 아래 <strong>[✨ 예시 문장 자동 채우기]</strong>로 바로 통과해 봐!'
              : '배운 단어를 넣어 나만의 문장을 만들고 <strong>[문장 제출]</strong>을 눌러봐!'),
          actionsHtml: `
            <button type="button" class="mv-tut-autofill-btn" onmousedown="event.preventDefault()" onclick="window.MadeVocaTutorial.fillStep4Sample()">
              <span>✨</span><span>예시 문장 자동 채우기</span>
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
          title: '🎉 첫 마스터 금별 완성! (+40 XP)',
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
          title: '완벽해! 모은 XP로 날 꾸며줘 ✨',
          desc: '공부해서 모은 XP(50 XP~)로 <strong>별빛 의상 소환</strong>을 돌리고 <strong>360° 3D 의상실</strong>에서 날 멋지게 입혀줄 수 있어!',
          actionsHtml: `
            <button type="button" class="mv-tut-ghost-btn" onclick="window.MadeVocaTutorial.finishAndOpen3D()">👗 3D 의상실 보기</button>
            <button type="button" class="mv-tut-primary-btn" onclick="window.MadeVocaTutorial.completeTutorial()">시작하기 🚀</button>
          `
        };

      default:
        return null;
    }
  }

  // --------------------------------------------------------------------------
  // 3. 스포트라이트 컷아웃 & 말풍선 실시간 위치 정밀 계산
  // --------------------------------------------------------------------------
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
          <svg viewBox="95 55 410 360" xmlns="http://www.w3.org/2000/svg">
            <image href="${getExprImgUrl(cfg.expr)}" x="0" y="0" width="600" height="660"/>
          </svg>
        </div>
        <div class="mv-tut-content">
          <div class="mv-tut-meta-row">
            <span class="mv-tut-step-badge">가이드 ${cfg.stepNum}</span>
            <button type="button" class="mv-tut-skip-btn" onclick="window.MadeVocaTutorial.skipTutorial()">건너뛰기 ✕</button>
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

    let targetEl = document.querySelector(cfg.selector);
    if ((!targetEl || targetEl.offsetParent === null) && cfg.fallbackSelector) {
      targetEl = document.querySelector(cfg.fallbackSelector);
    }
    if (!targetEl) return;

    const { vw, vh, scale } = getViewportSizeCss();
    const rawRect = targetEl.getBoundingClientRect();
    const pad = Number(cfg.pad) || 6;

    const hx = Math.max(4, Math.round(rawRect.left / scale) - pad);
    const hy = Math.max(4, Math.round(rawRect.top / scale) - pad);
    const hw = Math.min(vw - hx - 4, Math.round(rawRect.width / scale) + pad * 2);
    const hh = Math.max(28, Math.min(vh - hy - 4, Math.round(rawRect.height / scale) + pad * 2));

    const rectKey = `${hx},${hy},${hw},${hh},${vw},${vh},${tutState.step}`;
    if (!forceRecalc && tutState.lastRectKey === rectKey) return;
    tutState.lastRectKey = rectKey;

    // 1) 스포트라이트 링 이동
    const sp = document.getElementById('mvTutSpotlight');
    if (sp) {
      sp.style.left = hx + 'px';
      sp.style.top = hy + 'px';
      sp.style.width = hw + 'px';
      sp.style.height = hh + 'px';
      sp.style.borderRadius = (cfg.radius || 18) + 'px';
    }

    // 2) 4방향 터치 차단 실드 정렬 (타겟 구멍 내부는 터치 100% 통과!)
    const sTop = document.getElementById('mvTutShieldTop');
    const sBot = document.getElementById('mvTutShieldBot');
    const sLeft = document.getElementById('mvTutShieldLeft');
    const sRight = document.getElementById('mvTutShieldRight');
    const fullH = Math.max(vh, document.documentElement.clientHeight || vh);

    if (sTop) { sTop.style.cssText = `left:0;top:0;width:${vw}px;height:${Math.max(0, hy)}px;`; }
    if (sBot) { sBot.style.cssText = `left:0;top:${hy + hh}px;width:${vw}px;height:${Math.max(0, fullH - (hy + hh))}px;`; }
    if (sLeft) { sLeft.style.cssText = `left:0;top:${hy}px;width:${Math.max(0, hx)}px;height:${hh}px;`; }
    if (sRight) { sRight.style.cssText = `left:${hx + hw}px;top:${hy}px;width:${Math.max(0, vw - (hx + hw))}px;height:${hh}px;`; }

    // 3) 마스코트 말풍선 위치 (타겟 위/아래 여유 공간 자동 비교 + 꼬리 화살표 X좌표 정렬)
    const coachCard = document.getElementById('mvTutCoachCard');
    const arrowEl = document.getElementById('mvTutTailArrow');
    if (!coachCard) return;

    const cardW = Math.min(vw - 24, 376);
    coachCard.style.width = cardW + 'px';
    const cardH = coachCard.offsetHeight || 132;

    const targetCenterX = hx + hw / 2;
    const leftPos = Math.max(12, Math.min(vw - cardW - 12, Math.round(targetCenterX - cardW / 2)));
    coachCard.style.left = leftPos + 'px';

    const spaceBelow = vh - (hy + hh);
    const spaceAbove = hy;
    let placeBelow = (spaceBelow >= cardH + 22) || (spaceBelow >= spaceAbove);

    let topPos;
    if (placeBelow) {
      topPos = Math.min(vh - cardH - 10, hy + hh + 14);
      if (arrowEl) arrowEl.className = 'mv-tut-arrow top';
    } else {
      topPos = Math.max(10, hy - cardH - 14);
      if (arrowEl) arrowEl.className = 'mv-tut-arrow bottom';
    }
    coachCard.style.top = Math.max(8, topPos) + 'px';

    if (arrowEl) {
      const arrowX = Math.max(26, Math.min(cardW - 26, Math.round(targetCenterX - leftPos)));
      arrowEl.style.setProperty('--arrow-left', arrowX + 'px');
    }
  }

  function scrollTargetSmoothly(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {}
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

    // Step 1 -> Step 2: 사용자가 '+' 버튼을 눌러 #screen-builder 로 진입했을 때
    if (tutState.step === 1 && isBuilderActive) {
      tutState.step = 2;
      tutState.step12FilledHint = false;
      tutState.lastRectKey = '';
      playCoachSound('STEP');
      setTimeout(() => updateSpotlightPosition(true), 120);
      return;
    }

    // Step 2~4 도중 사용자가 수동으로 목록으로 빠져나간 경우 안전 종료
    if (tutState.step >= 2 && tutState.step <= 4 && isListActive) {
      stopTutorialOverlay(false);
      if (typeof window.showToast === 'function') {
        window.showToast('이용방법 안내를 잠시 닫았어요. 상단 [?] 버튼으로 언제든 다시 볼 수 있습니다!');
      }
      return;
    }

    // Step 2 -> Step 3: 1·2단계 의미 찾기 완료 (BRONZE 달성 & 버튼 로딩 종료)
    if (tutState.step === 2 && isBuilderActive && item && item.star === 'BRONZE' && btn12 && !btn12.disabled) {
      tutState.transitionLock = true;
      clearPulseClasses();
      setTimeout(() => {
        tutState.step = 3;
        tutState.transitionLock = false;
        tutState.lastRectKey = '';
        scrollTargetSmoothly('#card3');
        setTimeout(() => updateSpotlightPosition(true), 240);
      }, 420);
      return;
    }

    // Step 3 -> Step 4: 3단계 유의어·반의어 확인 완료 (SILVER 달성 & 버튼 로딩 종료)
    if (tutState.step === 3 && isBuilderActive && item && item.star === 'SILVER' && btn3 && !btn3.disabled) {
      tutState.transitionLock = true;
      clearPulseClasses();
      setTimeout(() => {
        tutState.step = 4;
        tutState.step4FilledHint = false;
        tutState.transitionLock = false;
        tutState.lastRectKey = '';
        scrollTargetSmoothly('#card4');
        setTimeout(() => updateSpotlightPosition(true), 240);
      }, 420);
      return;
    }

    // Step 4 -> Step 5: 4단계 나만의 문장 통과! 마스터 금별(GOLD) 달성!
    if (tutState.step === 4 && isBuilderActive && item && item.star === 'GOLD' && btn4 && !btn4.disabled) {
      tutState.transitionLock = true;
      clearPulseClasses();
      playCoachSound('FINISH');
      setTimeout(() => {
        tutState.step = 5;
        tutState.transitionLock = false;
        tutState.lastRectKey = '';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => updateSpotlightPosition(true), 260);
      }, 750);
      return;
    }

    // Step 5 -> Step 6: '← 목록' 버튼을 눌러 #screen-list 로 복귀했을 때
    if (tutState.step === 5 && isListActive) {
      tutState.step = 6;
      tutState.lastRectKey = '';
      markTutorialCompleted(getMyUid());
      playCoachSound('STEP');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => updateSpotlightPosition(true), 180);
      return;
    }

    updateSpotlightPosition(false);
  }

  // --------------------------------------------------------------------------
  // 5. 말풍선 내부 [✨ 예시 자동 채우기] 도우미 (직접 타이핑한 단어도 맞춤형 문장 지원!)
  // --------------------------------------------------------------------------
  function fillStep12Sample() {
    const inpW = document.getElementById('inpW');
    const inpSrc = document.getElementById('inpSrc');
    const btn12 = document.getElementById('btnS12');
    if (!inpW || !inpSrc) return;

    inpW.value = SAMPLE_DATA.word;
    inpSrc.value = SAMPLE_DATA.sourceSentence;
    inpW.dispatchEvent(new Event('input', { bubbles: true }));
    inpSrc.dispatchEvent(new Event('input', { bubbles: true }));

    tutState.step12FilledHint = true;
    tutState.lastRectKey = '';
    if (btn12) btn12.classList.add('mv-tut-btn-pulse');
    playCoachSound('FILL');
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

    inpMy.value = buildSmartStep4SampleSentence();
    inpMy.dispatchEvent(new Event('input', { bubbles: true }));

    tutState.step4FilledHint = true;
    tutState.lastRectKey = '';
    if (btn4) btn4.classList.add('mv-tut-btn-pulse');
    playCoachSound('FILL');
    updateSpotlightPosition(true);
  }

  // --------------------------------------------------------------------------
  // 6. 튜토리얼 시작 · 건너뛰기 · 완료 · 최초 로그인 자동 감지
  // --------------------------------------------------------------------------
  function startMadeVocaTutorial(isManualReplay) {
    ensureTutorialEntryButtons();
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) return;

    // 열려 있는 다른 모달이 있으면 닫고 내 단어장 메인 탭으로 정렬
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
    tutState.active = true;
    tutState.step = 1;
    tutState.step12FilledHint = false;
    tutState.step4FilledHint = false;
    tutState.transitionLock = false;
    tutState.lastRectKey = '';

    const root = document.getElementById('mvTutorialRoot');
    if (root) root.classList.add('open');

    if (tutState.syncInterval) clearInterval(tutState.syncInterval);
    tutState.syncInterval = setInterval(evaluateStepTransitions, 140);

    playCoachSound('STEP');
    setTimeout(() => updateSpotlightPosition(true), 80);

    if (isManualReplay && typeof window.showToast === 'function') {
      window.showToast('✨ 마스코트와 함께 첫 단어 마스터 가이드를 시작합니다!');
    }
  }

  function stopTutorialOverlay(markDone) {
    tutState.active = false;
    tutState.step = 0;
    tutState.transitionLock = false;
    clearPulseClasses();

    if (tutState.syncInterval) {
      clearInterval(tutState.syncInterval);
      tutState.syncInterval = null;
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
  }

  function completeTutorial() {
    stopTutorialOverlay(true);
    playCoachSound('FINISH');
    if (typeof window.fireConfetti === 'function') window.fireConfetti(false);
    if (typeof window.showToast === 'function') {
      window.showToast('🎉 환영합니다! 이제 메이드보카에서 어휘력을 키워보세요!');
    }
  }

  function finishAndOpen3D() {
    stopTutorialOverlay(true);
    if (typeof window.openAvatarStudio === 'function') {
      window.openAvatarStudio('CLOSET');
    }
  }

  // 최초 가입/접속 학생(직접 만든 단어가 0개이고 튜토리얼 미완료 시) 오프닝 영상 종료 직후 자동 실행!
  function scheduleFirstTimeAutoTutorial() {
    const uid = getMyUid();
    if (!uid || tutState.autoCheckDoneForUser === uid) return;
    tutState.autoCheckDoneForUser = uid;

    if (hasCompletedTutorial(uid)) return;
    const nonCsvWords = (typeof myWords !== 'undefined' && Array.isArray(myWords))
      ? myWords.filter((w) => !w.isCsv)
      : [];
    if (nonCsvWords.length > 0) return;

    if (tutState.autoLaunchTimer) clearInterval(tutState.autoLaunchTimer);
    let waited = 0;
    tutState.autoLaunchTimer = setInterval(() => {
      waited += 400;
      if (waited > 60000) {
        clearInterval(tutState.autoLaunchTimer);
        tutState.autoLaunchTimer = null;
        return;
      }
      const listScr = document.getElementById('screen-list');
      const openVid = document.getElementById('openingVideoOverlay');
      const profMd = document.getElementById('firstProfileModal');
      const cerOv = document.getElementById('weeklyCeremonyOverlay');

      const ready = Boolean(listScr && listScr.classList.contains('active')) &&
        !(openVid && openVid.classList.contains('open')) &&
        !(profMd && profMd.classList.contains('open')) &&
        !(cerOv && cerOv.classList.contains('open'));

      if (ready) {
        clearInterval(tutState.autoLaunchTimer);
        tutState.autoLaunchTimer = null;
        setTimeout(() => {
          if (!tutState.active && !hasCompletedTutorial(getMyUid())) {
            startMadeVocaTutorial(false);
          }
        }, 420);
      }
    }, 400);
  }

  function bindTutorialHooks() {
    ensureTutorialEntryButtons();

    window.addEventListener('resize', () => { if (tutState.active) updateSpotlightPosition(true); });
    window.addEventListener('scroll', () => { if (tutState.active) updateSpotlightPosition(true); }, true);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        if (tutState.active) updateSpotlightPosition(true);
      });
    }

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__mvTutorialHooked) {
      const origSetup = window.setupUserView;
      const wrappedSetup = function () {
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

    // 이미 로그인된 상태라면 즉시 점검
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
    isActive: function () { return tutState.active; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTutorialHooks);
  } else {
    bindTutorialHooks();
  }
})();
