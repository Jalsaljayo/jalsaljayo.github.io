// ============================================================================
// 메이드보카 (MadeVoca) 일일 첫 로그인 랜덤 캐릭터 웰컴 & 학습 시작 모듈 (daily-welcome.js v84 · Step 1)
// - 하루 첫 로그인/접속 시 바탕색(#FAF9F6) 빈 화면에 [똑끼 · 안개 · 조랭이] 중 1명 랜덤 등장
// - 터치할 때마다 1문장씩 순차 진행:
//   [1] 인사말 -> [2] 요일 말 -> [3] 시간대 말 -> [4] 응원문구 -> [5] "오늘은 뭐부터 시작할까?"
// - 5번째 문구 도달 시 하단 3버튼([단어 작성하기] · [고전시가 해석하기] · [오늘 표현업 풀기]) 노출 및 즉시 이동
// ============================================================================
(function () {
  'use strict';

  const ASSET_VER = '?v=20261213_set82';
  const DAILY_SEEN_PREFIX = 'madevoca_daily_welcome_v84_';

  const CHARACTER_META = {
    ttokki: {
      id: 'ttokki',
      name: '똑끼',
      img: './assets/welcome/char_ttokki.webp' + ASSET_VER,
      pillBg: '#FCE7F3',
      pillText: '#BE185D',
      accentBorder: 'rgba(236, 72, 153, 0.22)'
    },
    angae: {
      id: 'angae',
      name: '안개',
      img: './assets/welcome/char_angae.webp' + ASSET_VER,
      pillBg: '#E2E8F0',
      pillText: '#334155',
      accentBorder: 'rgba(100, 116, 139, 0.24)'
    },
    joraengi: {
      id: 'joraengi',
      name: '조랭이',
      img: './assets/welcome/char_joraengi.webp' + ASSET_VER,
      pillBg: '#FEF3C7',
      pillText: '#B45309',
      accentBorder: 'rgba(245, 158, 11, 0.26)'
    }
  };

  const CHARACTER_KEYS = ['ttokki', 'angae', 'joraengi'];

  // [1단계 기본 대사 DB 구조] -> 2단계(요일별 210개) · 3~4단계(시간대별 응원 360개)에서 그대로 확장 탑재됩니다.
  const WELCOME_DIALOGUE_DB = {
    // 1. 똑끼: 똑똑함 · 노력 · 열정의 응원
    ttokki: {
      greetings: [
        '안녕! 오늘도 네가 로그인하길 귀 쫑긋 세우고 기다렸어!',
        '반가워! 오늘도 어휘력 한 뼘 더 키우러 왔구나!',
        '왔구나! 매일 스스로 앱을 여는 그 습관이 진짜 실력이야!'
      ],
      weekdays: {
        0: ['일요일에도 쉬지 않고 찾아오다니, 다음 주 스타트부터 이미 앞서가고 있어!'],
        1: ['한 주를 여는 월요일이야! 첫 단추를 똑 부러지게 끼워 볼까?'],
        2: ['화요일은 집중력 끌어올리기 딱 좋은 날이지! 어제보다 한 걸음 더 가보자!'],
        3: ['벌써 수요일, 한 주의 반환점이야! 여기서 쌓은 단어가 끝까지 힘을 줄 거야!'],
        4: ['목요일엔 조금 피곤할 수 있지만, 이 고비를 넘기면 실력이 훌쩍 단단해져!'],
        5: ['드디어 금요일이야! 오늘 목표까지 깔끔하게 채우면 주말이 두 배로 뿌듯할 거야!'],
        6: ['토요일에도 공부하러 온 성실함이라니, 네 노력은 절대 배신하지 않아!']
      },
      timeComments: {
        DAWN: ['모두가 잠든 고요한 새벽에 깨어 있다니, 집중력이 가장 맑게 빛나는 시간이야.'],
        MORNING: ['상쾌한 아침 공기처럼 두뇌 회전이 가장 빠르게 깨어나는 골든타임이야!'],
        LATE_MORNING: ['오전부터 점심으로 넘어가는 이 시간, 틈새 집중력이 하루의 밀도를 바꿔 놓거든!'],
        AFTERNOON: ['나른해지기 쉬운 오후지만, 지금 외우는 단어 하나가 잠든 집중력을 확 깨워 줄 거야!'],
        EVENING: ['하루 일과를 마치고 맞이한 저녁 시간, 차분하게 어휘를 내 것으로 만들기 딱 좋아!'],
        LATE_NIGHT: ['하루를 마무리하는 늦은 저녁까지 놓치지 않다니, 이 열정이 정말 대단해!']
      },
      cheers: {
        DAWN: ['남들보다 일찍 켠 오늘의 불빛이 시험장에서 가장 든든한 무기가 될 거야!'],
        MORNING: ['아침에 새긴 어휘 하나는 하루 종일 머릿속에서 또렷하게 살아 움직여. 힘차게 가보자!'],
        LATE_MORNING: ['작은 자투리 시간도 허투루 쓰지 않는 네 태도가 결국 가장 큰 차이를 만들어!'],
        AFTERNOON: ['지금 쌓는 한 단어 한 문장이 네 국어 독해력을 빈틈없이 채워 주고 있어!'],
        EVENING: ['오늘 하루도 정말 수고 많았어. 지금 더하는 10분이 내일의 자신감을 완성해 줄 거야!'],
        LATE_NIGHT: ['잠들기 전에 눈도장 찍은 단어가 장기 기억으로 가장 깊게 남는대. 끝까지 파이팅!']
      },
      closingQuestion: '오늘은 뭐부터 시작할까?'
    },

    // 2. 안개: 시니컬 · 무심한 듯 챙겨주는 츤데레 응원
    angae: {
      greetings: [
        '…왔네. 딱히 널 기다린 건 아니고, 그냥 화면 앞에 앉아 있었어.',
        '어, 로그인했네. 오늘은 안 오나 살짝 생각하던 참… 아니, 아무것도 아냐.',
        '왔어? 귀찮았을 텐데 앱 켠 것만으로도 일단 절반은 인정해 줄게.'
      ],
      weekdays: {
        0: ['일요일인데 공부하러 왔다고? …뭐, 나쁘지 않네. 내일 남들 허둥댈 때 넌 여유롭겠어.'],
        1: ['월요일부터 표정이 왜 그래. 어차피 시작된 한 주, 단어 몇 개 치워 버리고 속 편해지자.'],
        2: ['화요일이라 벌써 지친 건 아니지? 딱 오늘 몫만 깔끔하게 해치우고 쉬어.'],
        3: ['수요일이네. 어정쩡하게 멈추면 지금까지 한 게 아깝잖아. 잠깐만 집중해.'],
        4: ['목요일쯤 되면 다들 슬슬 대충 하거든. 이럴 때 한두 개 더 보는 애가 결국 이기더라.'],
        5: ['금요일이라고 마음부터 들뜨진 말자고. 오늘 할 거 딱 끝내 놓고 놀아야 개운하지.'],
        6: ['토요일에 여기서 마주치네. …칭찬해 달라는 눈빛은 넣어 둬. 그래도 기특하긴 하네.']
      },
      timeComments: {
        DAWN: ['이 새벽에 안 자고 뭐 해… 무리하진 말고, 맑은 정신일 때 짧고 굵게 보고 자.'],
        MORNING: ['아침부터 부지런하네. 덜 깬 눈 비비고 들어온 거 다 보이니까 천천히 워밍업부터 해.'],
        LATE_MORNING: ['점심 생각 슬슬 날 시간인데 여기부터 들렀네. 밥 먹기 전에 가볍게 머릿속 정리하기엔 괜찮지.'],
        AFTERNOON: ['오후라 슬슬 졸릴 시간인데, 멍하니 있는 것보단 손 움직여서 한 문제 푸는 게 훨씬 나아.'],
        EVENING: ['저녁 시간이네. 오늘 하루 정신없었을 텐데, 그래도 잊지 않고 들어온 건 봐줄 만해.'],
        LATE_NIGHT: ['이 늦은 저녁에 들어오다니… 고집 하나는 알아줘야겠네. 길게 끌지 말고 핵심만 딱 챙겨.']
      },
      cheers: {
        DAWN: ['새벽까지 애쓰는 거 내가 다 봤으니까, 너무 조급해하지 마. 넌 이미 충분히 잘 가고 있어.'],
        MORNING: ['거창하게 다 외우려 하지 마. 오늘 딱 세 단어만 제대로 건져도 성공한 아침이니까.'],
        LATE_MORNING: ['남들 눈치 볼 거 없어. 네 속도로 묵묵히 채워 놓으면 결국 점수는 따라오게 돼 있어.'],
        AFTERNOON: ['귀찮아도 지금 한 줄 읽어 둔 게 나중에 지문 막힐 때 너 구해 줄 거야. 내 말이 맞나 봐봐.'],
        EVENING: ['완벽하게 못 했다고 한숨 쉬지 마. 매일 이렇게 다시 켜는 애가 제일 무서운 법이거든.'],
        LATE_NIGHT: ['오늘 목표만 딱 채우고 얼른 쉬어. 내일 컨디션까지 챙기는 것도 실력이니까… 알겠지?']
      },
      closingQuestion: '오늘은 뭐부터 시작할까?'
    },

    // 3. 조랭이: 헐랭방구 · 살짝 허당식의 귀여운 응원
    joraengi: {
      greetings: [
        '헉 왔어?! 방금까지 떡국 꿈 꾸다가 네 발소리 듣고 호다닥 일어났어!',
        '우와 안녕! 나 방금 멋있는 포즈 연습하고 있었는데 타이밍 살짝 놓쳤네 헤헤.',
        '반가워! 기다리다가 볼살이 2밀리 정도 더 말랑해진 것 같아!'
      ],
      weekdays: {
        0: ['일요일이다! 난 일요일이 제일 좋더라… 근데 내일이 월요일이라는 건 방금 깨달았어!'],
        1: ['월요일이네! 원래 월요일은 숨만 쉬어도 경험치 줘야 하는 거 아닐까? 우린 단어까지 보니까 완전 영웅이야!'],
        2: ['화요일은 이름부터 화이팅의 화요일 맞지? …아니라고? 그래도 그냥 그런 걸로 하자!'],
        3: ['수요일이다! 일주일의 딱 한가운데라 앞뒤로 굴러도 똑같네! 나처럼 동글동글하게 굴러가 보자!'],
        4: ['목요일엔 목이 마르니까 물 한 모금 마시고 시작하자! …방금 개그 좀 괜찮았지? 헤헤.'],
        5: ['금요일이야!! 신나서 점프하다가 머리 부딪힐 뻔했어! 얼른 공부하고 홀가분하게 쉬자!'],
        6: ['토요일에도 나 보러 와 준 거야?! 감동받아서 말랑말랑해질 뻔했잖아… 아 원래 말랑하지!']
      },
      timeComments: {
        DAWN: ['우와 지금 새벽 맞지?! 아직 해님도 이불 속에 있는데 우리 둘만 비밀 작전 하는 기분이야!'],
        MORNING: ['좋은 아침! 난 세수하다가 얼굴이 동그래서 코가 어디 있는지 잠깐 헷갈렸어!'],
        LATE_MORNING: ['점심시간이 다가오고 있어! 배에서 꼬르륵 소리 나면 내가 낸 소리라고 둘러대 줄게!'],
        AFTERNOON: ['오후 햇살이 포근해서 나도 모르게 꾸벅 졸다가 내 볼에 튕겨서 깼어! 같이 정신 차리자!'],
        EVENING: ['저녁이다! 오늘 하루 동안 머리 쓰느라 고생했으니까 나랑 말랑하게 복습 놀이 하자!'],
        LATE_NIGHT: ['이렇게 늦은 저녁에도 공부하러 오다니… 혹시 너 숨겨진 천재 아니야?! 난 졸려서 눈이 반만 떠져 헤헤.']
      },
      cheers: {
        DAWN: ['새벽 공기가 살짝 서늘하니까 어깨 펴고! 내가 옆에서 말랑하게 응원 박수 쳐 줄게, 짝짝!'],
        MORNING: ['모르는 단어 나와도 쫄지 마! 나도 어제 외운 거 까먹었지만 다시 보면 두 배로 반갑더라고!'],
        LATE_MORNING: ['어려운 지문 만나면 나처럼 동글동글하게 마음 편히 먹어 봐! 생각보다 술술 풀릴걸?'],
        AFTERNOON: ['틀려도 괜찮아! 원래 넘어지면서 구르다 보면 나처럼 반질반질 예쁜 조랭이떡이 되는 거야!'],
        EVENING: ['조금 느려도 아무 상관 없어! 지금 나랑 마주 보고 앉은 것만으로도 오늘 점수 100점이야!'],
        LATE_NIGHT: ['오늘 딱 기분 좋게 마무리하고 푹 자자! 꿈속에서 어려운 단어 나오면 내가 대신 먹어 치워 줄게!']
      },
      closingQuestion: '오늘은 뭐부터 시작할까?'
    }
  };

  const welcomeState = {
    isOpen: false,
    isClosing: false,
    userId: '',
    dateStr: '',
    charKey: 'ttokki',
    lines: [],
    stepIdx: 0,
    typingTimer: null,
    isTyping: false,
    currentFullLine: '',
    typedIndex: 0,
    bootWaitTimer: null
  };

  function getUid() {
    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      return String(myUser.userId).trim().toLowerCase();
    }
    return '';
  }

  function getKstClockInfo() {
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const dateStr = kst.toISOString().slice(0, 10);
    const hour = kst.getUTCHours();
    const dayIdx = kst.getUTCDay();
    let slotKey = 'AFTERNOON';
    let slotLabel = '오후';

    if (hour >= 0 && hour < 6) {
      slotKey = 'DAWN';
      slotLabel = '새벽';
    } else if (hour >= 6 && hour < 9) {
      slotKey = 'MORNING';
      slotLabel = '아침';
    } else if (hour >= 9 && hour < 13) {
      slotKey = 'LATE_MORNING';
      slotLabel = '아침부터 점심';
    } else if (hour >= 13 && hour < 18) {
      slotKey = 'AFTERNOON';
      slotLabel = '오후';
    } else if (hour >= 18 && hour < 21) {
      slotKey = 'EVENING';
      slotLabel = '저녁';
    } else {
      slotKey = 'LATE_NIGHT';
      slotLabel = '늦은저녁';
    }

    const dayLabels = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    return {
      dateStr,
      hour,
      dayIdx,
      dayLabel: dayLabels[dayIdx] || '오늘',
      slotKey,
      slotLabel
    };
  }

  function getDailySeenKey(uid, dateStr) {
    return DAILY_SEEN_PREFIX + String(uid || 'guest').toLowerCase().trim() + '_' + dateStr;
  }

  function hasSeenDailyWelcomeToday(uid, dateStr) {
    if (!uid) return false;
    try {
      return localStorage.getItem(getDailySeenKey(uid, dateStr)) === '1';
    } catch (e) {
      return false;
    }
  }

  function markDailyWelcomeSeenToday(uid, dateStr) {
    if (!uid) return;
    try {
      localStorage.setItem(getDailySeenKey(uid, dateStr), '1');
    } catch (e) {}
  }

  function pickRandomItem(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return '';
    if (arr.length === 1) return arr[0];
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        const buf = new Uint32Array(1);
        window.crypto.getRandomValues(buf);
        return arr[buf[0] % arr.length];
      }
    } catch (e) {}
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function playPopFeedback() {
    if (typeof window.triggerHaptic === 'function') {
      window.triggerHaptic(16);
    }
    if (window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function') {
      window.MadeVocaSfx.play('COACH_POP');
    }
  }

  function injectWelcomeDomOnce() {
    if (document.getElementById('mvDailyWelcomeOverlay')) return;

    const st = document.createElement('style');
    st.id = 'mvDailyWelcomeStyleV84';
    st.textContent = `
      html.mv-daily-welcome-booting #screen-list,
      html.mv-daily-welcome-booting #screen-login {
        visibility: hidden !important;
      }
      #mvDailyWelcomeOverlay {
        position: fixed;
        inset: 0;
        z-index: 810;
        background: var(--bg-app, #FAF9F6);
        display: none;
        align-items: center;
        justify-content: center;
        padding: calc(16px + env(safe-area-inset-top, 0px)) 22px calc(22px + env(safe-area-inset-bottom, 0px));
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
        opacity: 1;
        transition: opacity 0.24s ease;
      }
      #mvDailyWelcomeOverlay.open {
        display: flex;
      }
      #mvDailyWelcomeOverlay.closing {
        opacity: 0;
        pointer-events: none;
      }
      .mv-dw-shell {
        width: 100%;
        max-width: 400px;
        min-height: min(640px, 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .mv-dw-topbar {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 2px 4px;
      }
      .mv-dw-time-chip {
        font-size: 12px;
        font-weight: 700;
        color: var(--text-muted, #8B95A1);
        letter-spacing: -0.01em;
      }
      .mv-dw-dots {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .mv-dw-dot {
        width: 6px;
        height: 6px;
        border-radius: 99px;
        background: rgba(25, 31, 40, 0.14);
        transition: width 0.2s ease, background 0.2s ease;
      }
      .mv-dw-dot.active {
        width: 16px;
        background: var(--primary, #3B82A6);
      }
      .mv-dw-dot.done {
        background: rgba(59, 130, 166, 0.45);
      }
      .mv-dw-stage-center {
        flex: 1;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 14px;
        cursor: pointer;
      }
      .mv-dw-char-wrap {
        position: relative;
        width: 196px;
        height: 248px;
        display: flex;
        align-items: flex-end;
        justify-content: center;
      }
      .mv-dw-char-shadow {
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        width: 116px;
        height: 16px;
        border-radius: 50%;
        background: radial-gradient(ellipse at center, rgba(25, 31, 40, 0.11) 0%, rgba(25, 31, 40, 0) 74%);
        pointer-events: none;
      }
      @keyframes mvDwIdleFloat {
        0%, 100% { transform: translateY(0px); }
        50%      { transform: translateY(-4px); }
      }
      @keyframes mvDwTapHop {
        0%   { transform: translateY(0) scale(1, 1); }
        30%  { transform: translateY(-10px) scale(0.97, 1.04); }
        68%  { transform: translateY(1px) scale(1.02, 0.98); }
        100% { transform: translateY(0) scale(1, 1); }
      }
      .mv-dw-char-img {
        position: relative;
        z-index: 1;
        width: 188px;
        height: 244px;
        object-fit: contain;
        display: block;
        pointer-events: none;
        animation: mvDwIdleFloat 3.1s ease-in-out infinite;
      }
      .mv-dw-char-img.hop {
        animation: mvDwTapHop 0.32s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-dw-speech-card {
        position: relative;
        width: 100%;
        background: var(--surface, #FFFFFF);
        border-radius: 24px;
        padding: 18px 20px 16px;
        box-shadow: 0 8px 28px rgba(25, 31, 40, 0.055);
        border: 1.5px solid rgba(25, 31, 40, 0.04);
        min-height: 118px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        transition: transform 0.12s ease, border-color 0.2s ease;
      }
      .mv-dw-speech-card::before {
        content: "";
        position: absolute;
        top: -7px;
        left: 50%;
        width: 13px;
        height: 13px;
        background: var(--surface, #FFFFFF);
        border-left: 1.5px solid rgba(25, 31, 40, 0.05);
        border-top: 1.5px solid rgba(25, 31, 40, 0.05);
        transform: translateX(-50%) rotate(45deg);
      }
      .mv-dw-speech-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .mv-dw-name-pill {
        display: inline-flex;
        align-items: center;
        padding: 3.5px 10.5px;
        border-radius: 99px;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: -0.01em;
      }
      .mv-dw-step-tag {
        font-size: 11px;
        font-weight: 700;
        color: var(--text-muted, #8B95A1);
      }
      .mv-dw-text {
        font-size: 16px;
        font-weight: 700;
        color: var(--text-main, #191F28);
        line-height: 1.55;
        letter-spacing: -0.02em;
        word-break: keep-all;
        min-height: 48px;
      }
      @keyframes mvDwHintBlink {
        0%, 100% { opacity: 0.92; transform: translateY(0); }
        50%      { opacity: 0.42; transform: translateY(2px); }
      }
      .mv-dw-tap-hint {
        font-size: 11.5px;
        font-weight: 700;
        color: var(--primary, #3B82A6);
        text-align: right;
        animation: mvDwHintBlink 1.5s ease-in-out infinite;
      }
      .mv-dw-tap-hint.hidden {
        visibility: hidden;
        animation: none;
      }
      .mv-dw-actions {
        width: 100%;
        min-height: 164px;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        gap: 8px;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transform: translateY(12px);
        transition: opacity 0.24s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.24s ease;
      }
      .mv-dw-actions.show {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0);
      }
      .mv-dw-choice-btn {
        width: 100%;
        border: none;
        border-radius: 16px;
        padding: 14.5px 16px;
        font-size: 14.5px;
        font-weight: 800;
        letter-spacing: -0.01em;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        transition: transform 0.12s ease, box-shadow 0.15s ease, background 0.15s ease;
      }
      .mv-dw-choice-btn:active {
        transform: scale(0.98);
      }
      .mv-dw-choice-left {
        display: inline-flex;
        align-items: center;
        gap: 9px;
      }
      .mv-dw-choice-btn.primary {
        background: var(--primary, #3B82A6);
        color: #FFFFFF;
        box-shadow: 0 6px 18px rgba(59, 130, 166, 0.24);
      }
      .mv-dw-choice-btn.surface {
        background: var(--surface, #FFFFFF);
        color: var(--text-main, #191F28);
        box-shadow: 0 4px 16px rgba(25, 31, 40, 0.045);
      }
      .mv-dw-choice-btn.accent {
        background: var(--primary-soft, #EEF5F9);
        color: var(--primary-dark, #2C6786);
      }
      .mv-dw-choice-arrow {
        font-size: 15px;
        font-weight: 800;
        opacity: 0.75;
      }
    `;
    document.head.appendChild(st);

    const ov = document.createElement('div');
    ov.id = 'mvDailyWelcomeOverlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', '오늘의 첫 인사');
    ov.innerHTML = `
      <div class="mv-dw-shell">
        <div class="mv-dw-topbar">
          <span id="mvDwTimeChip" class="mv-dw-time-chip"></span>
          <div id="mvDwProgressDots" class="mv-dw-dots"></div>
        </div>

        <div id="mvDwTapStage" class="mv-dw-stage-center">
          <div class="mv-dw-char-wrap">
            <div class="mv-dw-char-shadow"></div>
            <img id="mvDwCharImg" class="mv-dw-char-img" src="./assets/welcome/char_ttokki.webp${ASSET_VER}" alt="메이드보카 캐릭터" width="188" height="244" decoding="sync" />
          </div>

          <div id="mvDwSpeechCard" class="mv-dw-speech-card">
            <div class="mv-dw-speech-head">
              <span id="mvDwNamePill" class="mv-dw-name-pill">똑끼</span>
              <span id="mvDwStepTag" class="mv-dw-step-tag">1 / 5</span>
            </div>
            <div id="mvDwDialogueText" class="mv-dw-text"></div>
            <div id="mvDwTapHint" class="mv-dw-tap-hint">터치하여 다음 ▾</div>
          </div>
        </div>

        <div id="mvDwActionZone" class="mv-dw-actions">
          <button type="button" class="mv-dw-choice-btn primary" data-dw-route="WORDS">
            <span class="mv-dw-choice-left">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              <span>단어 작성하기</span>
            </span>
            <span class="mv-dw-choice-arrow">›</span>
          </button>

          <button type="button" class="mv-dw-choice-btn surface" data-dw-route="POEM">
            <span class="mv-dw-choice-left">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
              <span>고전시가 해석하기</span>
            </span>
            <span class="mv-dw-choice-arrow">›</span>
          </button>

          <button type="button" class="mv-dw-choice-btn accent" data-dw-route="EXPR_UP">
            <span class="mv-dw-choice-left">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M3 12h18"/><path d="m18.36 5.64-12.72 12.72"/><path d="m5.64 5.64 12.72 12.72"/></svg>
              <span>오늘 표현업 풀기</span>
            </span>
            <span class="mv-dw-choice-arrow">›</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    // 화면 빈 공간 또는 캐릭터/말풍선 터치 시 다음 문장으로 진행
    ov.addEventListener('click', function (ev) {
      const routeBtn = ev.target.closest('[data-dw-route]');
      if (routeBtn) {
        ev.stopPropagation();
        selectWelcomeDestination(routeBtn.getAttribute('data-dw-route'));
        return;
      }
      if (!welcomeState.isOpen || welcomeState.isClosing) return;
      onTapAdvanceDialogue();
    });
  }

  function clearTypingTimer() {
    if (welcomeState.typingTimer) {
      clearInterval(welcomeState.typingTimer);
      welcomeState.typingTimer = null;
    }
    welcomeState.isTyping = false;
  }

  function triggerCharacterHop() {
    const imgEl = document.getElementById('mvDwCharImg');
    if (!imgEl) return;
    imgEl.classList.remove('hop');
    void imgEl.offsetWidth;
    imgEl.classList.add('hop');
  }

  function updateProgressDotsUI() {
    const dotsBox = document.getElementById('mvDwProgressDots');
    const stepTag = document.getElementById('mvDwStepTag');
    const total = welcomeState.lines.length || 5;
    const cur = welcomeState.stepIdx;

    if (stepTag) {
      stepTag.textContent = `${Math.min(total, cur + 1)} / ${total}`;
    }
    if (dotsBox) {
      let html = '';
      for (let i = 0; i < total; i++) {
        const cls = i === cur ? 'mv-dw-dot active' : (i < cur ? 'mv-dw-dot done' : 'mv-dw-dot');
        html += `<span class="${cls}"></span>`;
      }
      dotsBox.innerHTML = html;
    }
  }

  function revealButtonsIfFinalStep() {
    const isFinal = (welcomeState.stepIdx >= welcomeState.lines.length - 1);
    const actZone = document.getElementById('mvDwActionZone');
    const tapHint = document.getElementById('mvDwTapHint');
    const stageEl = document.getElementById('mvDwTapStage');

    if (tapHint) tapHint.classList.toggle('hidden', isFinal);
    if (actZone) actZone.classList.toggle('show', isFinal);
    if (stageEl) stageEl.style.cursor = isFinal ? 'default' : 'pointer';
  }

  function renderCurrentDialogueStep(withHop) {
    clearTypingTimer();
    const txtEl = document.getElementById('mvDwDialogueText');
    const tapHint = document.getElementById('mvDwTapHint');
    const actZone = document.getElementById('mvDwActionZone');
    if (!txtEl) return;

    if (withHop) {
      triggerCharacterHop();
      playPopFeedback();
    }

    updateProgressDotsUI();
    const isFinal = (welcomeState.stepIdx >= welcomeState.lines.length - 1);
    if (!isFinal && actZone) actZone.classList.remove('show');
    if (tapHint) tapHint.classList.toggle('hidden', isFinal);

    const fullLine = String(welcomeState.lines[welcomeState.stepIdx] || '');
    welcomeState.currentFullLine = fullLine;
    welcomeState.typedIndex = 0;
    welcomeState.isTyping = true;
    txtEl.textContent = '';

    welcomeState.typingTimer = setInterval(function () {
      welcomeState.typedIndex += 1;
      txtEl.textContent = fullLine.slice(0, welcomeState.typedIndex);
      if (welcomeState.typedIndex >= fullLine.length) {
        clearTypingTimer();
        revealButtonsIfFinalStep();
      }
    }, 20);
  }

  function completeCurrentLineInstantly() {
    clearTypingTimer();
    const txtEl = document.getElementById('mvDwDialogueText');
    if (txtEl) txtEl.textContent = welcomeState.currentFullLine;
    revealButtonsIfFinalStep();
  }

  function onTapAdvanceDialogue() {
    if (!welcomeState.isOpen || welcomeState.isClosing) return;

    // 타이핑 중 터치하면 현재 문장을 즉시 완성해 주고, 완성된 상태에서 터치하면 다음 문장으로 전환
    if (welcomeState.isTyping) {
      completeCurrentLineInstantly();
      return;
    }

    if (welcomeState.stepIdx < welcomeState.lines.length - 1) {
      welcomeState.stepIdx += 1;
      renderCurrentDialogueStep(true);
    }
  }

  function buildFiveDialogueLines(charKey, clock) {
    const db = WELCOME_DIALOGUE_DB[charKey] || WELCOME_DIALOGUE_DB.ttokki;
    const line1Greeting = pickRandomItem(db.greetings);
    const weekdayPool = (db.weekdays && db.weekdays[clock.dayIdx]) || db.weekdays[0];
    const line2Weekday = pickRandomItem(weekdayPool);
    const timePool = (db.timeComments && db.timeComments[clock.slotKey]) || db.timeComments.AFTERNOON;
    const line3Time = pickRandomItem(timePool);
    const cheerPool = (db.cheers && db.cheers[clock.slotKey]) || db.cheers.AFTERNOON;
    const line4Cheer = pickRandomItem(cheerPool);
    const line5Question = db.closingQuestion || '오늘은 뭐부터 시작할까?';

    return [line1Greeting, line2Weekday, line3Time, line4Cheer, line5Question];
  }

  function openDailyWelcomeScreen(opts) {
    const options = opts || {};
    injectWelcomeDomOnce();

    const uid = getUid() || 'guest';
    const clock = getKstClockInfo();
    const pickedKey = (options.forceCharKey && CHARACTER_META[options.forceCharKey])
      ? options.forceCharKey
      : pickRandomItem(CHARACTER_KEYS);
    const meta = CHARACTER_META[pickedKey] || CHARACTER_META.ttokki;

    welcomeState.isOpen = true;
    welcomeState.isClosing = false;
    welcomeState.userId = uid;
    welcomeState.dateStr = clock.dateStr;
    welcomeState.charKey = pickedKey;
    welcomeState.lines = buildFiveDialogueLines(pickedKey, clock);
    welcomeState.stepIdx = 0;

    // 1회 노출 즉시 오늘 시청 기록도 함께 저장해 두어 도중 새로고침 루프 방지 (수동 다시보기는 언제든 실행 가능)
    if (!options.isManualReplay && uid !== 'guest') {
      markDailyWelcomeSeenToday(uid, clock.dateStr);
    }

    const timeChip = document.getElementById('mvDwTimeChip');
    const charImg = document.getElementById('mvDwCharImg');
    const namePill = document.getElementById('mvDwNamePill');
    const speechCard = document.getElementById('mvDwSpeechCard');
    const actZone = document.getElementById('mvDwActionZone');
    const ov = document.getElementById('mvDailyWelcomeOverlay');

    if (timeChip) timeChip.textContent = `${clock.dayLabel} · ${clock.slotLabel}`;
    if (charImg) {
      charImg.src = meta.img;
      charImg.alt = meta.name;
    }
    if (namePill) {
      namePill.textContent = meta.name;
      namePill.style.background = meta.pillBg;
      namePill.style.color = meta.pillText;
    }
    if (speechCard) {
      speechCard.style.borderColor = meta.accentBorder;
    }
    if (actZone) actZone.classList.remove('show');

    if (ov) {
      ov.classList.remove('closing');
      ov.classList.add('open');
    }
    document.documentElement.classList.remove('mv-daily-welcome-booting');

    renderCurrentDialogueStep(false);
  }

  function closeWelcomeAndRun(afterCloseFn) {
    if (!welcomeState.isOpen || welcomeState.isClosing) return;
    welcomeState.isClosing = true;
    clearTypingTimer();

    if (welcomeState.userId && welcomeState.userId !== 'guest') {
      markDailyWelcomeSeenToday(welcomeState.userId, welcomeState.dateStr || getKstClockInfo().dateStr);
    }

    const ov = document.getElementById('mvDailyWelcomeOverlay');
    if (ov) ov.classList.add('closing');
    document.documentElement.classList.remove('mv-daily-welcome-booting');

    if (typeof afterCloseFn === 'function') {
      afterCloseFn();
    }

    setTimeout(function () {
      if (ov) ov.classList.remove('open', 'closing');
      welcomeState.isOpen = false;
      welcomeState.isClosing = false;
    }, 230);
  }

  function selectWelcomeDestination(routeKey) {
    playPopFeedback();
    closeWelcomeAndRun(function () {
      if (routeKey === 'WORDS') {
        if (typeof window.showScreen === 'function') window.showScreen('screen-list');
        if (typeof window.switchMainTab === 'function') window.switchMainTab('words', 0);
        if (typeof window.openBuilder === 'function') {
          window.openBuilder(null);
        }
      } else if (routeKey === 'POEM') {
        if (typeof window.showScreen === 'function') window.showScreen('screen-list');
        if (typeof window.switchMainTab === 'function') {
          window.switchMainTab('poem', 1);
        }
      } else if (routeKey === 'EXPR_UP') {
        if (typeof window.showScreen === 'function') window.showScreen('screen-list');
        if (typeof window.switchMainTab === 'function') {
          Promise.resolve(window.switchMainTab('quiz', 2)).finally(function () {
            focusTodayExprUpSection();
          });
        } else {
          focusTodayExprUpSection();
        }
      }
    });
  }

  function focusTodayExprUpSection() {
    setTimeout(function () {
      const card = document.getElementById('mvTodayExprUpCard') || document.getElementById('mvTodayExprUpSection');
      if (!card) return;
      try {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (e) {
        card.scrollIntoView();
      }
      card.classList.remove('mv-exprup-focus-pulse');
      void card.offsetWidth;
      card.classList.add('mv-exprup-focus-pulse');
      setTimeout(function () {
        card.classList.remove('mv-exprup-focus-pulse');
      }, 1500);
    }, 120);
  }

  function tryScheduleTodayFirstWelcome() {
    const uid = getUid();
    if (!uid) {
      document.documentElement.classList.remove('mv-daily-welcome-booting');
      return;
    }
    if (welcomeState.isOpen) {
      document.documentElement.classList.remove('mv-daily-welcome-booting');
      return;
    }
    const clock = getKstClockInfo();
    if (hasSeenDailyWelcomeToday(uid, clock.dateStr)) {
      document.documentElement.classList.remove('mv-daily-welcome-booting');
      return;
    }

    if (welcomeState.bootWaitTimer) clearInterval(welcomeState.bootWaitTimer);

    // checkAndPlayFirstOpening()이 먼저 오프닝 영상을 열 수 있도록 45ms 뒤에 확인
    setTimeout(function () {
      if (welcomeState.isOpen) return;
      const openVid = document.getElementById('openingVideoOverlay');
      const profMd = document.getElementById('firstProfileModal');

      const isBlockedNow = () => Boolean(
        (openVid && openVid.classList.contains('open')) ||
        (profMd && profMd.classList.contains('open'))
      );

      if (!isBlockedNow()) {
        openDailyWelcomeScreen({ isManualReplay: false });
        return;
      }

      // 최초 가입 오프닝 영상 또는 프로필 동의 모달이 열려 있다면 닫히는 즉시 웰컴 화면 오픈
      document.documentElement.classList.remove('mv-daily-welcome-booting');
      let waited = 0;
      welcomeState.bootWaitTimer = setInterval(function () {
        waited += 220;
        if (waited > 65000) {
          clearInterval(welcomeState.bootWaitTimer);
          welcomeState.bootWaitTimer = null;
          return;
        }
        if (!isBlockedNow()) {
          clearInterval(welcomeState.bootWaitTimer);
          welcomeState.bootWaitTimer = null;
          const uidNow = getUid();
          const clkNow = getKstClockInfo();
          if (uidNow && !welcomeState.isOpen && !hasSeenDailyWelcomeToday(uidNow, clkNow.dateStr)) {
            openDailyWelcomeScreen({ isManualReplay: false });
          }
        }
      }, 220);
    }, 45);
  }

  function ensureProfileReplayRow() {
    const profPane = document.getElementById('tab-profile');
    if (!profPane || document.getElementById('mvBtnReplayDailyWelcome')) return;
    const settingsGrp = profPane.querySelector('.mv-settings-group');
    if (!settingsGrp) return;

    const row = document.createElement('button');
    row.type = 'button';
    row.id = 'mvBtnReplayDailyWelcome';
    row.className = 'mv-setting-row';
    row.onclick = function () {
      openDailyWelcomeScreen({ isManualReplay: true });
    };
    row.innerHTML = `
      <span>오늘의 첫 인사 다시보기</span>
      <span class="mv-setting-chevron">똑끼 · 안개 · 조랭이 ›</span>
    `;
    settingsGrp.insertBefore(row, settingsGrp.firstElementChild);
  }

  // 활동·기록 탭 대표 성취 배지 아래 '오늘의 표현업' 클릭 핸들러 (추후 본 기능 생성 시 바로 연결)
  window.openTodayExpressionUp = function () {
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(18);
    if (window.MadeVocaSfx && typeof window.MadeVocaSfx.play === 'function') {
      window.MadeVocaSfx.play('COACH_POP');
    }
    if (typeof window.showToast === 'function') {
      window.showToast('오늘의 표현업 학습 콘텐츠가 곧 이곳에서 오픈됩니다!');
    }
  };

  function handleBackNavigation() {
    if (!welcomeState.isOpen || welcomeState.isClosing) return false;
    if (welcomeState.isTyping) {
      completeCurrentLineInstantly();
      return true;
    }
    if (welcomeState.stepIdx < welcomeState.lines.length - 1) {
      welcomeState.stepIdx = welcomeState.lines.length - 1;
      renderCurrentDialogueStep(true);
      return true;
    }
    closeWelcomeAndRun(function () {
      if (typeof window.showScreen === 'function') window.showScreen('screen-list');
    });
    return true;
  }

  function installDailyWelcomeHooks() {
    injectWelcomeDomOnce();
    ensureProfileReplayRow();

    // 부팅 안전 타이머: 비로그인 상태 등 어떤 경우에도 2.2초 후에는 부팅 커튼 자동 해제
    setTimeout(function () {
      document.documentElement.classList.remove('mv-daily-welcome-booting');
    }, 2200);

    // 0ms prehydrate로 이미 myUser가 복원되어 있다면 즉시 체크
    if (getUid()) {
      tryScheduleTodayFirstWelcome();
    }

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__mvDailyWelcomeHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        ensureProfileReplayRow();
        tryScheduleTodayFirstWelcome();
        return r;
      };
      window.setupUserView.__mvDailyWelcomeHooked = true;
    }

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab.__mvDailyWelcomeTabHooked) {
      const origSwitch = window.switchMainTab;
      window.switchMainTab = function () {
        const r = origSwitch.apply(this, arguments);
        ensureProfileReplayRow();
        return r;
      };
      window.switchMainTab.__mvDailyWelcomeTabHooked = true;
    }

    document.addEventListener('keydown', function (ev) {
      if (!welcomeState.isOpen || welcomeState.isClosing) return;
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        handleBackNavigation();
      } else if (ev.key === ' ' || ev.key === 'Enter') {
        if (welcomeState.stepIdx < welcomeState.lines.length - 1) {
          ev.preventDefault();
          onTapAdvanceDialogue();
        }
      }
    }, true);
  }

  window.MadeVocaDailyWelcome = {
    openManualReplay: function (forceCharKey) {
      openDailyWelcomeScreen({ isManualReplay: true, forceCharKey: forceCharKey || '' });
    },
    handleBackNavigation,
    isOpen: function () {
      return Boolean(welcomeState.isOpen);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installDailyWelcomeHooks);
  } else {
    installDailyWelcomeHooks();
  }
})();
