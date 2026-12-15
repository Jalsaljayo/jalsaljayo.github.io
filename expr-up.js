// ============================================================================
// 메이드보카 (MadeVoca) 오늘의 표현업 — 수능·평가원·EBS 5대 분야 1,000선 실전 엔진 (expr-up.js v96)
// - 5대 분야: 인문(200) · 예술(200) · 과학(200) · 기술(200) · 사회(200) = 총 1,000어휘 (100세트)
// - 1세트 = 10문제 / 하루 첫 1세트 무료 + 광고 시청으로 최대 하루 10세트(광고 9회) 도전 가능
// - 보상: 1문제 정답당 기본 +5 XP / 연속 정답 10개 달성마다(10·20·30연속...) 추가 +50 XP 보너스!
// ============================================================================
(function () {
  'use strict';

  const SET_SIZE = 10;
  const MAX_DAILY_SETS = 10;          // 하루 최대 10세트 (무료 1 + 광고 9)
  const FREE_DAILY_SETS = 1;          // 하루 기본 무료 1세트
  const XP_PER_CORRECT = 5;           // 1문제 정답 기본 +5 XP
  const STREAK_BONUS_UNIT = 10;       // 연속 10개당
  const XP_PER_STREAK_BONUS = 50;     // 추가 +50 XP

  const ADMOB_EXPR_UP_REWARD_ID = 'ca-app-pub-3940256099942544/5224354917';

  const CATEGORY_SPECS = [
    { key: 'HUMANITIES', label: '인문', groupTag: '표현업·인문', desc: '사유·논증·관점 지문의 문장을 읽어 내는 기본 단어·동사·형용사' },
    { key: 'ARTS',       label: '예술', groupTag: '표현업·예술', desc: '작품 감상·조형·표현 지문의 문장을 읽어 내는 기본 단어·동사·형용사' },
    { key: 'SCIENCE',    label: '과학', groupTag: '표현업·과학', desc: '자연 현상의 변화·반응·평형 문장을 읽어 내는 기본 단어·동사·형용사' },
    { key: 'TECH',       label: '기술', groupTag: '표현업·기술', desc: '장치의 작동·제어·오차·보완 문장을 읽어 내는 기본 단어·동사·형용사' },
    { key: 'SOCIETY',    label: '사회', groupTag: '표현업·사회', desc: '제도·시장·규범·이해관계 문장을 읽어 내는 기본 단어·동사·형용사' }
  ];

  const POS_LABEL_MAP = {
    V: '동사',
    A: '형용사',
    M: '수식·관형어',
    N: '명사'
  };

  const exprState = {
    selectedCat: 'HUMANITIES',
    activeSet: null,
    currentAnswered: false,
    adBusy: false,
    sqlRpcState: 'UNKNOWN'
  };

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getUid() {
    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      return String(myUser.userId).trim().toLowerCase();
    }
    return 'guest';
  }

  function getTodayKstDate() {
    if (typeof getNowKST === 'function') {
      return getNowKST().date;
    }
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function getMidnightCountdown() {
    if (typeof getKstMidnightCountdownStr === 'function') {
      return getKstMidnightCountdownStr();
    }
    return '자정 초기화';
  }

  function getCategoryPool(catKey) {
    const pools = window.MADEVOCA_EXPR_UP_POOLS || {};
    return Array.isArray(pools[catKey]) ? pools[catKey] : [];
  }

  function getCategorySpec(catKey) {
    return CATEGORY_SPECS.find((c) => c.key === catKey) || CATEGORY_SPECS[0];
  }

  function getProgressStorageKey(uid) {
    return `madevoca_exprup_prog_v96_${uid}`;
  }
  function getDailyStorageKey(uid, dateStr) {
    return `madevoca_exprup_daily_v96_${uid}_${dateStr}`;
  }
  function getPendingXpStorageKey(uid) {
    return `madevoca_exprup_pending_xp_v96_${uid}`;
  }

  function loadProgressState() {
    const uid = getUid();
    const def = {
      selectedCat: 'HUMANITIES',
      streak: 0,
      bestStreak: 0,
      catCursor: { HUMANITIES: 0, ARTS: 0, SCIENCE: 0, TECH: 0, SOCIETY: 0 },
      catCompletedSets: { HUMANITIES: 0, ARTS: 0, SCIENCE: 0, TECH: 0, SOCIETY: 0 }
    };
    try {
      const raw = localStorage.getItem(getProgressStorageKey(uid));
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          return {
            selectedCat: CATEGORY_SPECS.some((c) => c.key === p.selectedCat) ? p.selectedCat : 'HUMANITIES',
            streak: Math.max(0, Number(p.streak) || 0),
            bestStreak: Math.max(0, Number(p.bestStreak) || 0),
            catCursor: Object.assign({}, def.catCursor, p.catCursor || {}),
            catCompletedSets: Object.assign({}, def.catCompletedSets, p.catCompletedSets || {})
          };
        }
      }
    } catch (e) {}
    return def;
  }

  function saveProgressState(prog) {
    const uid = getUid();
    try {
      localStorage.setItem(getProgressStorageKey(uid), JSON.stringify(prog));
    } catch (e) {}
  }

  function loadDailyState() {
    const uid = getUid();
    const today = getTodayKstDate();
    const def = {
      date: today,
      setsStarted: 0,
      setsCompleted: 0,
      adsWatched: 0,
      earnedXpToday: 0,
      activeSet: null
    };
    try {
      const raw = localStorage.getItem(getDailyStorageKey(uid, today));
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.date === today) {
          const rawStarted = Math.max(0, Math.min(MAX_DAILY_SETS, Number(d.setsStarted) || 0));
          const rawCompleted = Math.max(0, Math.min(MAX_DAILY_SETS, Number(d.setsCompleted) || 0));
          const hasValidV97Set = Boolean(
            d.activeSet &&
            !d.activeSet.finished &&
            d.activeSet.setSchemaVer === 97 &&
            Array.isArray(d.activeSet.questions)
          );
          const hadLegacySet = Boolean(d.activeSet && !d.activeSet.finished && d.activeSet.setSchemaVer !== 97);
          const adjStarted = hadLegacySet ? Math.max(rawCompleted, rawStarted - 1) : rawStarted;
          return {
            date: today,
            setsStarted: adjStarted,
            setsCompleted: rawCompleted,
            adsWatched: Math.max(0, Math.min(MAX_DAILY_SETS - FREE_DAILY_SETS, Number(d.adsWatched) || 0)),
            earnedXpToday: Math.max(0, Number(d.earnedXpToday) || 0),
            activeSet: hasValidV97Set ? d.activeSet : null
          };
        }
      }
    } catch (e) {}
    return def;
  }

  function saveDailyState(dailyObj) {
    const uid = getUid();
    const today = getTodayKstDate();
    try {
      localStorage.setItem(getDailyStorageKey(uid, today), JSON.stringify(dailyObj));
    } catch (e) {}
  }

  function getUnpersistedExprUpXp() {
    const uid = getUid();
    if (!uid || uid === 'guest') return 0;
    try {
      return Math.max(0, Number(localStorage.getItem(getPendingXpStorageKey(uid))) || 0);
    } catch (e) {
      return 0;
    }
  }
  window.getUnpersistedExprUpXp = getUnpersistedExprUpXp;

  function setUnpersistedExprUpXp(val) {
    const uid = getUid();
    if (!uid || uid === 'guest') return;
    try {
      const clean = Math.max(0, Math.round(Number(val) || 0));
      if (clean === 0) localStorage.removeItem(getPendingXpStorageKey(uid));
      else localStorage.setItem(getPendingXpStorageKey(uid), String(clean));
    } catch (e) {}
  }

  async function persistExprUpEarnedXpToServer(addedXp, curStreak) {
    const uid = getUid();
    if (!uid || uid === 'guest' || addedXp <= 0) return;

    const prevPending = getUnpersistedExprUpXp();
    const totalToFlush = prevPending + addedXp;
    setUnpersistedExprUpXp(totalToFlush);

    if (typeof myUser !== 'undefined' && myUser) {
      myUser.weeklyXp = Math.max(0, (Number(myUser.weeklyXp) || 0) + addedXp);
    }
    if (typeof renderMyList === 'function') renderMyList();
    if (typeof window.refreshAllAvatarWidgets === 'function') window.refreshAllAvatarWidgets();

    if (typeof sb === 'undefined' || !sb) return;

    if (exprState.sqlRpcState !== 'FALLBACK') {
      try {
        const { data, error } = await sb.rpc('record_expr_up_xp', {
          p_xp: totalToFlush,
          p_streak: curStreak
        });
        if (!error && data && data.ok) {
          exprState.sqlRpcState = 'READY';
          setUnpersistedExprUpXp(0);
          if (typeof myUser !== 'undefined' && myUser && data.bonusXp != null) {
            myUser.bonusXp = Math.max(0, Number(data.bonusXp) || 0);
          }
          if (typeof window.notifyGlobalXpChanged === 'function') {
            window.notifyGlobalXpChanged('expr_up');
          } else if (typeof renderMyList === 'function') {
            renderMyList();
          }
          return;
        }
        if (error) {
          const msg = String(error.message || error.code || '');
          if (msg.includes('PGRST202') || msg.includes('record_expr_up_xp')) {
            exprState.sqlRpcState = 'FALLBACK';
          }
        }
      } catch (eRpc) {}
    }

    try {
      const baseServerBonus = Math.max(0, Number(myUser && myUser.bonusXp) || 0);
      const targetBonus = baseServerBonus + totalToFlush;
      const { data: upRow, error: upErr } = await sb
        .from('students')
        .update({ bonus_xp: targetBonus })
        .eq('user_id', uid)
        .select('bonus_xp')
        .maybeSingle();
      if (!upErr && upRow && Number(upRow.bonus_xp) >= targetBonus) {
        myUser.bonusXp = Number(upRow.bonus_xp);
        setUnpersistedExprUpXp(0);
        if (typeof window.notifyGlobalXpChanged === 'function') {
          window.notifyGlobalXpChanged('expr_up');
        }
      }
    } catch (eUp) {}
    if (typeof renderMyList === 'function') renderMyList();
  }

  async function tryFlushPendingXpOnBoot() {
    const pending = getUnpersistedExprUpXp();
    if (pending <= 0 || typeof sb === 'undefined' || !sb || getUid() === 'guest') return;
    try {
      const prog = loadProgressState();
      const { data, error } = await sb.rpc('record_expr_up_xp', {
        p_xp: pending,
        p_streak: prog.streak || 0
      });
      if (!error && data && data.ok) {
        exprState.sqlRpcState = 'READY';
        setUnpersistedExprUpXp(0);
        if (typeof myUser !== 'undefined' && myUser && data.bonusXp != null) {
          myUser.bonusXp = Math.max(0, Number(data.bonusXp) || 0);
        }
        if (typeof window.notifyGlobalXpChanged === 'function') {
          window.notifyGlobalXpChanged('expr_up');
        }
      }
    } catch (e) {}
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function buildTenQuestionSet(catKey) {
    const pool = getCategoryPool(catKey);
    if (pool.length < SET_SIZE) return null;

    const prog = loadProgressState();
    let cursor = Math.max(0, Number(prog.catCursor[catKey]) || 0);
    if (cursor >= pool.length) cursor = 0;

    const pickedItems = [];
    for (let i = 0; i < SET_SIZE; i++) {
      pickedItems.push(pool[(cursor + i) % pool.length]);
    }
    const setNo = Math.floor(cursor / SET_SIZE) + 1;
    prog.catCursor[catKey] = (cursor + SET_SIZE) % pool.length;
    saveProgressState(prog);

    const questions = pickedItems.map((item, qIdx) => {
      const surface = String(item.f || item.w || '').trim();
      const pos = String(item.p || 'N').trim();
      const hasSurfaceInSent = Boolean(item.s && surface && item.s.indexOf(surface) !== -1);
      const qType = (hasSurfaceInSent && qIdx % 2 === 0) ? 'CLOZE' : 'MEANING';

      // 동사는 동사끼리, 형용사는 형용사끼리, 수식어는 수식어끼리, 명사는 명사끼리 100% 동종 품사 오답 보기 구성!
      const samePosPool = pool.filter((cand) => cand.w !== item.w && cand.m !== item.m && String(cand.p || 'N').trim() === pos);
      const fallbackPool = pool.filter((cand) => cand.w !== item.w && cand.m !== item.m);
      const otherPool = shuffleArray(samePosPool.length >= 3 ? samePosPool : fallbackPool);
      const distractors = otherPool.slice(0, 3);

      let choices = [];
      if (qType === 'CLOZE') {
        choices = shuffleArray([
          { label: item.w, sub: item.m, isCorrect: true },
          ...distractors.map((d) => ({ label: d.w, sub: d.m, isCorrect: false }))
        ]);
      } else {
        choices = shuffleArray([
          { label: item.m, sub: item.w, isCorrect: true },
          ...distractors.map((d) => ({ label: d.m, sub: d.w, isCorrect: false }))
        ]);
      }

      return {
        qType,
        w: item.w,
        f: surface,
        p: pos,
        m: item.m,
        s: item.s,
        choices,
        pickedIdx: -1,
        isCorrect: false,
        earnedXp: 0,
        gotStreakBonus: false
      };
    });

    return {
      setSchemaVer: 97,
      date: getTodayKstDate(),
      catKey,
      setNo,
      totalSetsInCat: Math.max(1, Math.floor(pool.length / SET_SIZE)),
      questions,
      curIdx: 0,
      correctCnt: 0,
      earnedXp: 0,
      finished: false
    };
  }

  function injectExprUpDomOnce() {
    if (!document.getElementById('mvExprUpStyleV96')) {
      const st = document.createElement('style');
      st.id = 'mvExprUpStyleV96';
      st.textContent = `
        .mv-exprup-cat-bar {
          display: flex;
          gap: 6px;
          overflow-x: auto;
          scrollbar-width: none;
          padding: 2px 0 4px;
        }
        .mv-exprup-cat-bar::-webkit-scrollbar { display: none; }
        .mv-exprup-cat-chip {
          border: 1.5px solid var(--border, #E6E4DD);
          background: var(--bg-app, #FAF9F6);
          color: var(--text-sub, #475569);
          border-radius: 12px;
          padding: 7px 11px;
          font-size: 12.5px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: all 0.14s ease;
        }
        .mv-exprup-cat-chip.active {
          background: var(--primary-soft, #EEF5F9);
          border-color: var(--primary, #3B82A6);
          color: var(--primary-dark, #2C6786);
        }
        .mv-exprup-cat-chip.upcoming {
          opacity: 0.62;
        }
        .mv-exprup-cat-cnt {
          font-size: 10.5px;
          font-weight: 800;
          padding: 1.5px 5.5px;
          border-radius: 99px;
          background: rgba(25, 31, 40, 0.06);
          color: var(--text-sub, #64748B);
        }
        .mv-exprup-cat-chip.active .mv-exprup-cat-cnt {
          background: var(--primary, #3B82A6);
          color: #FFFFFF;
        }
        .mv-exprup-rule-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          background: var(--bg-app, #FAF9F6);
          border-radius: 12px;
          padding: 9px 12px;
          font-size: 11.5px;
          font-weight: 700;
          color: var(--text-sub, #475569);
          flex-wrap: wrap;
        }
        .mv-exprup-streak-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #FEF3C7;
          color: #B45309;
          padding: 3px 9px;
          border-radius: 99px;
          font-size: 11.5px;
          font-weight: 800;
          white-space: nowrap;
        }
        .mv-exprup-cta-btn.ad-unlock {
          background: var(--primary-dark, #2C6786) !important;
          color: #FFFFFF !important;
        }

        #screen-expr-up-play {
          background: var(--bg-app, #FAF9F6);
          min-height: 100dvh;
          padding-bottom: calc(32px + env(safe-area-inset-bottom, 0px));
        }
        .mv-eu-play-body {
          padding: 12px 18px 28px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .mv-eu-prog-card {
          background: var(--surface, #FFFFFF);
          border-radius: 16px;
          padding: 12px 14px;
          box-shadow: var(--shadow-card, 0 4px 18px rgba(25, 31, 40, 0.035));
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .mv-eu-prog-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
          font-weight: 800;
          color: var(--text-sub, #475569);
        }
        .mv-eu-prog-track {
          width: 100%;
          height: 7px;
          border-radius: 99px;
          background: var(--surface-muted, #F3F1EC);
          overflow: hidden;
        }
        .mv-eu-prog-fill {
          height: 100%;
          border-radius: 99px;
          background: var(--primary, #3B82A6);
          transition: width 0.24s ease;
        }
        .mv-eu-q-card {
          background: var(--surface, #FFFFFF);
          border-radius: 20px;
          padding: 18px 17px;
          box-shadow: var(--shadow-card, 0 4px 20px rgba(25, 31, 40, 0.04));
        }
        .mv-eu-passage-box {
          background: var(--bg-app, #FAF9F6);
          border: 1px solid var(--border, #E6E4DD);
          border-radius: 14px;
          padding: 14px 15px;
          margin: 10px 0 12px;
          font-size: 14.5px;
          font-weight: 650;
          color: var(--text-main, #1E293B);
          line-height: 1.65;
          word-break: keep-all;
        }
        .mv-eu-underlined-word {
          font-weight: 900;
          color: var(--primary-dark, #2C6786);
          text-decoration: underline;
          text-decoration-thickness: 2.2px;
          text-underline-offset: 4px;
          background: rgba(59, 130, 166, 0.10);
          padding: 1px 4px;
          border-radius: 5px;
        }
        .mv-eu-hint-line {
          font-size: 12.5px;
          font-weight: 700;
          color: var(--text-sub, #475569);
          margin-bottom: 13px;
          line-height: 1.48;
          word-break: keep-all;
        }
        .mv-eu-bonus-toast-box {
          margin-top: 10px;
          padding: 11px 13px;
          border-radius: 12px;
          background: linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%);
          color: #92400E;
          font-size: 13px;
          font-weight: 850;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .mv-eu-result-card {
          background: var(--surface, #FFFFFF);
          border-radius: 22px;
          padding: 26px 20px 22px;
          box-shadow: var(--shadow-card, 0 6px 24px rgba(25, 31, 40, 0.05));
          text-align: center;
        }
        .mv-eu-res-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          margin: 16px 0 18px;
        }
        .mv-eu-res-cell {
          background: var(--bg-app, #FAF9F6);
          border-radius: 14px;
          padding: 12px 6px;
        }
        .mv-eu-res-val {
          font-size: 16px;
          font-weight: 900;
          color: var(--primary-dark, #2C6786);
        }
        .mv-eu-res-lbl {
          font-size: 11px;
          font-weight: 700;
          color: var(--text-sub, #64748B);
          margin-top: 3px;
        }
      `;
      document.head.appendChild(st);
    }

    const card = document.getElementById('mvTodayExprUpCard');
    if (card && !card.dataset.v96Upgraded) {
      card.dataset.v96Upgraded = '1';
      card.innerHTML = `
        <div class="mv-exprup-info">
          <div class="mv-exprup-chip-row" style="justify-content:space-between; width:100%;">
            <div style="display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span class="mv-exprup-chip">독서 기초 어휘 · 서술어</span>
              <span class="mv-exprup-chip subtle" id="mvExprUpSetQuotaChip">1세트 10문제</span>
            </div>
            <span class="mv-exprup-streak-pill" id="mvExprUpStreakPill">🔥 연속 0개</span>
          </div>
          <div class="mv-exprup-title" style="margin-top:2px;">5대 분야 독서 기본 어휘 · 동사 · 형용사</div>
          <div class="mv-exprup-desc" id="mvExprUpSubDesc">기출·수능특강·수능완성 필수 어휘를 지문 문맥 속에서 정복하세요.</div>
        </div>

        <div id="mvExprUpCategoryBar" class="mv-exprup-cat-bar" role="tablist" aria-label="오늘의 표현업 분야 선택"></div>

        <div class="mv-exprup-rule-row">
          <span>정답 <strong>+5 XP</strong> · 연속 10개마다 <strong>+50 XP</strong></span>
          <span id="mvExprUpTodayEarnedTxt" style="color:var(--primary-dark, #2C6786);">오늘 +0 XP</span>
        </div>

        <button type="button" id="btnOpenTodayExprUp" class="mv-exprup-cta-btn" onclick="window.openTodayExpressionUp()">
          <span>오늘 표현업 풀기</span>
        </button>
      `;
    }

    const appContainer = document.querySelector('.app-container');
    if (appContainer && !document.getElementById('screen-expr-up-play')) {
      const sec = document.createElement('section');
      sec.id = 'screen-expr-up-play';
      sec.className = 'screen';
      sec.innerHTML = `
        <header class="top-navbar mv-quiz-play-navbar">
          <button type="button" class="mv-quiz-back-btn" onclick="window.closeExprUpPlayScreen()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
            <span>나가기</span>
          </button>
          <div id="mvEuNavTitle" class="mv-quiz-nav-title">오늘의 표현업 · 인문</div>
          <div id="mvEuNavStreakPill" class="mv-exprup-streak-pill">🔥 0연속</div>
        </header>

        <div class="mv-eu-play-body">
          <div class="mv-eu-prog-card" id="mvEuProgCard">
            <div class="mv-eu-prog-top">
              <span id="mvEuStepLabel">문제 1 / 10</span>
              <span id="mvEuSetMetaLabel">오늘 1 / 10세트 · 다음 +50 XP까지 10연속</span>
            </div>
            <div class="mv-eu-prog-track">
              <div id="mvEuProgFill" class="mv-eu-prog-fill" style="width:10%;"></div>
            </div>
          </div>

          <div id="mvEuQuestionCard" class="mv-eu-q-card">
            <div class="mv-quiz-badge-row" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span id="mvEuTypeBadge" class="quiz-type-badge">수능 문맥 어휘</span>
              <span id="mvEuCatSetBadge" class="mv-quiz-source-badge csat-word" style="display:inline-flex;">인문 · 1세트</span>
            </div>
            <div id="mvEuPromptTitle" style="font-size:17px; font-weight:850; color:var(--text-main); line-height:1.42; word-break:keep-all;"></div>
            <div id="mvEuPassageBox" class="mv-eu-passage-box"></div>
            <div id="mvEuHintLine" class="mv-eu-hint-line"></div>
            <div id="mvEuOptionsHost"></div>
            <div id="mvEuFeedbackHost" class="quiz-feedback-box" style="display:none;"></div>
            <button type="button" id="btnEuNextQuestion" class="action-btn btn-primary" style="display:none; margin-top:12px;" onclick="window.nextExprUpQuestion()">다음 문제</button>
          </div>

          <div id="mvEuResultCard" class="mv-eu-result-card" style="display:none;"></div>
        </div>
      `;
      appContainer.appendChild(sec);
    }
  }

  function syncExprUpDashboardCard() {
    injectExprUpDomOnce();
    const prog = loadProgressState();
    const daily = loadDailyState();

    if (!CATEGORY_SPECS.some((c) => c.key === exprState.selectedCat)) {
      exprState.selectedCat = prog.selectedCat || 'HUMANITIES';
    }
    const selPool = getCategoryPool(exprState.selectedCat);
    if (selPool.length < SET_SIZE && getCategoryPool('HUMANITIES').length >= SET_SIZE) {
      exprState.selectedCat = 'HUMANITIES';
    }

    const metaBadge = document.getElementById('mvExprUpMetaBadge');
    const quotaChip = document.getElementById('mvExprUpSetQuotaChip');
    const streakPill = document.getElementById('mvExprUpStreakPill');
    const descEl = document.getElementById('mvExprUpSubDesc');
    const todayXpEl = document.getElementById('mvExprUpTodayEarnedTxt');
    const catBar = document.getElementById('mvExprUpCategoryBar');
    const ctaBtn = document.getElementById('btnOpenTodayExprUp');

    const toNextBonus = STREAK_BONUS_UNIT - (prog.streak % STREAK_BONUS_UNIT);
    if (streakPill) {
      streakPill.innerText = `🔥 연속 ${prog.streak}개`;
      streakPill.title = `연속 ${toNextBonus}문제 더 맞히면 +50 XP 추가 보너스!`;
    }
    if (todayXpEl) {
      todayXpEl.innerText = `오늘 +${daily.earnedXpToday} XP`;
    }
    if (quotaChip) {
      quotaChip.innerText = `오늘 ${daily.setsCompleted} / ${MAX_DAILY_SETS}세트 완료`;
    }

    const activeSpec = getCategorySpec(exprState.selectedCat);
    if (descEl) {
      descEl.innerText = `${activeSpec.label} 분야: ${activeSpec.desc} (1세트 10문제)`;
    }

    if (catBar) {
      catBar.innerHTML = CATEGORY_SPECS.map((c) => {
        const pool = getCategoryPool(c.key);
        const ready = pool.length >= SET_SIZE;
        const totalSets = ready ? Math.floor(pool.length / SET_SIZE) : 20;
        const doneSets = Math.min(totalSets, Number(prog.catCompletedSets[c.key]) || 0);
        const isAct = (c.key === exprState.selectedCat);
        const cntTxt = ready ? `${doneSets}/${totalSets}세트` : '곧 오픈';
        return `
          <button type="button" role="tab" aria-selected="${isAct ? 'true' : 'false'}"
            class="mv-exprup-cat-chip ${isAct ? 'active' : ''} ${ready ? '' : 'upcoming'}"
            onclick="window.selectExprUpCategory('${c.key}')">
            <span>${esc(c.label)}</span>
            <span class="mv-exprup-cat-cnt">${esc(cntTxt)}</span>
          </button>
        `;
      }).join('');
    }

    if (!ctaBtn) return;
    ctaBtn.classList.remove('is-upcoming', 'ad-unlock');
    ctaBtn.removeAttribute('aria-disabled');

    if (daily.activeSet && !daily.activeSet.finished) {
      const aSpec = getCategorySpec(daily.activeSet.catKey);
      ctaBtn.disabled = false;
      ctaBtn.innerHTML = `<span>${esc(aSpec.label)} 세트 이어서 풀기 (${daily.activeSet.curIdx + 1}/${SET_SIZE})</span>`;
      if (metaBadge) metaBadge.innerText = `진행 중 · ${daily.setsStarted}/${MAX_DAILY_SETS}회`;
      return;
    }

    if (daily.setsStarted === 0) {
      ctaBtn.disabled = false;
      ctaBtn.innerHTML = `<span>${esc(activeSpec.label)} 표현업 풀기 (오늘 1회 무료)</span>`;
      if (metaBadge) metaBadge.innerText = '오늘 무료 1세트 가능';
    } else if (daily.setsStarted < MAX_DAILY_SETS) {
      const remainSets = MAX_DAILY_SETS - daily.setsStarted;
      ctaBtn.disabled = exprState.adBusy;
      ctaBtn.classList.add('ad-unlock');
      ctaBtn.innerHTML = `<span>${exprState.adBusy ? '광고 준비 중...' : `광고 보고 ${esc(activeSpec.label)} 다음 세트 풀기 (남은 ${remainSets}회)`}</span>`;
      if (metaBadge) metaBadge.innerText = `오늘 ${daily.setsCompleted}/${MAX_DAILY_SETS}세트 · 광고 충전 가능`;
    } else {
      ctaBtn.disabled = true;
      ctaBtn.classList.add('is-upcoming');
      ctaBtn.innerHTML = `<span>오늘 10세트 모두 완료 (${getMidnightCountdown()})</span>`;
      if (metaBadge) metaBadge.innerText = '오늘 10/10세트 완료 ✓';
    }
  }

  window.selectExprUpCategory = function (catKey) {
    const spec = getCategorySpec(catKey);
    const pool = getCategoryPool(spec.key);
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(10);

    if (pool.length < SET_SIZE) {
      if (typeof window.showToast === 'function') {
        window.showToast(`'${spec.label}' 분야 200문항은 다음 단계 패치로 곧 추가됩니다! 먼저 열린 분야부터 도전해 보세요.`);
      }
      return;
    }
    exprState.selectedCat = spec.key;
    const prog = loadProgressState();
    prog.selectedCat = spec.key;
    saveProgressState(prog);
    syncExprUpDashboardCard();
  };

  async function runRewardedAdForNextExprSet(onRewardSuccess) {
    if (exprState.adBusy) return;
    const isNative = (typeof isNativeCapacitorApp === 'function') && isNativeCapacitorApp();

    if (isNative && typeof showNativeAdMobRewardedAd === 'function') {
      exprState.adBusy = true;
      syncExprUpDashboardCard();
      try {
        await showNativeAdMobRewardedAd(ADMOB_EXPR_UP_REWARD_ID, onRewardSuccess);
      } finally {
        exprState.adBusy = false;
        syncExprUpDashboardCard();
      }
      return;
    }

    exprState.adBusy = true;
    syncExprUpDashboardCard();

    let fired = false;
    const daily = loadDailyState();
    const remainAds = Math.max(0, MAX_DAILY_SETS - daily.setsStarted);

    const openWebExprBonusSheet = () => {
      exprState.adBusy = false;
      syncExprUpDashboardCard();
      if (typeof window.openMvActionSheet === 'function') {
        window.openMvActionSheet({
          title: '오늘의 표현업 +1세트 오픈',
          desc: `다음 10문제 세트를 바로 시작할까요?\n(오늘 남은 추가 세트: ${remainAds} / ${MAX_DAILY_SETS - FREE_DAILY_SETS}회)`,
          confirmText: '다음 세트 시작하기',
          cancelText: '취소',
          onConfirm: async function () {
            await onRewardSuccess();
          }
        });
      } else {
        onRewardSuccess();
      }
    };

    const wd = setTimeout(() => {
      if (!fired) {
        fired = true;
        openWebExprBonusSheet();
      }
    }, 850);

    if (typeof window.adBreak === 'function') {
      try {
        window.adBreak({
          type: 'reward',
          name: 'refill_expr_up_set',
          beforeReward: function (showAdFn) {
            clearTimeout(wd);
            showAdFn();
          },
          adViewed: async function () {
            if (!fired) {
              fired = true;
              clearTimeout(wd);
              exprState.adBusy = false;
              await onRewardSuccess();
            }
          },
          adDismissed: function () {
            if (!fired) {
              fired = true;
              clearTimeout(wd);
              exprState.adBusy = false;
              syncExprUpDashboardCard();
              if (typeof showToast === 'function') showToast('광고를 끝까지 시청하면 다음 세트가 열립니다.');
            }
          },
          adBreakDone: function (placementInfo) {
            if (!fired && (!placementInfo || placementInfo.breakStatus !== 'viewed')) {
              fired = true;
              clearTimeout(wd);
              openWebExprBonusSheet();
            }
          }
        });
      } catch (e) {
        if (!fired) {
          fired = true;
          clearTimeout(wd);
          openWebExprBonusSheet();
        }
      }
    } else {
      fired = true;
      clearTimeout(wd);
      openWebExprBonusSheet();
    }
  }

  function startAndOpenNewExprSet(catKey, isAdSet) {
    const daily = loadDailyState();
    if (daily.setsStarted >= MAX_DAILY_SETS) {
      if (typeof showToast === 'function') {
        showToast(`오늘 최대 ${MAX_DAILY_SETS}세트를 모두 풀었어요. (${getMidnightCountdown()})`);
      }
      syncExprUpDashboardCard();
      return;
    }

    const newSet = buildTenQuestionSet(catKey);
    if (!newSet) {
      if (typeof showToast === 'function') {
        showToast('선택한 분야의 문제 데이터를 준비하고 있습니다.');
      }
      return;
    }

    daily.setsStarted += 1;
    if (isAdSet) daily.adsWatched += 1;
    newSet.dailyOrder = daily.setsStarted;
    daily.activeSet = newSet;
    saveDailyState(daily);

    exprState.activeSet = newSet;
    openExprUpScreenWithActiveSet();
  }

  function openExprUpScreenWithActiveSet() {
    injectExprUpDomOnce();
    const setObj = exprState.activeSet;
    if (!setObj) return;

    const spec = getCategorySpec(setObj.catKey);
    const navTitle = document.getElementById('mvEuNavTitle');
    if (navTitle) navTitle.innerText = `오늘의 표현업 · ${spec.label}`;

    if (typeof window.showScreen === 'function') {
      window.showScreen('screen-expr-up-play');
    }
    try {
      window.history.pushState({ mvScreen: 'screen-expr-up-play' }, '');
    } catch (e) {}

    if (setObj.finished) {
      renderExprUpSetSummary();
    } else {
      renderCurrentExprUpQuestion();
    }
    syncExprUpDashboardCard();
  }

  window.openTodayExpressionUp = function (forceCatKey) {
    injectExprUpDomOnce();
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(14);

    if (forceCatKey && getCategoryPool(forceCatKey).length >= SET_SIZE) {
      exprState.selectedCat = forceCatKey;
    } else if (getCategoryPool(exprState.selectedCat).length < SET_SIZE) {
      exprState.selectedCat = 'HUMANITIES';
    }

    const daily = loadDailyState();

    if (daily.activeSet && !daily.activeSet.finished) {
      exprState.activeSet = daily.activeSet;
      openExprUpScreenWithActiveSet();
      return;
    }

    if (daily.setsStarted >= MAX_DAILY_SETS) {
      if (typeof showToast === 'function') {
        showToast(`오늘 최대 ${MAX_DAILY_SETS}세트(100문제)를 모두 완료했어요!`);
      }
      syncExprUpDashboardCard();
      return;
    }

    const targetCat = exprState.selectedCat;
    if (daily.setsStarted < FREE_DAILY_SETS) {
      startAndOpenNewExprSet(targetCat, false);
    } else {
      runRewardedAdForNextExprSet(async function () {
        startAndOpenNewExprSet(targetCat, true);
      });
    }
  };

  window.closeExprUpPlayScreen = function () {
    if (typeof window.showScreen === 'function') {
      window.showScreen('screen-list');
    }
    if (typeof currentMainTabName !== 'undefined' && currentMainTabName !== 'quiz' && typeof window.switchMainTab === 'function') {
      window.switchMainTab('quiz', 2);
    }
    syncExprUpDashboardCard();
    if (typeof window.syncQuizEntryCardUI === 'function') {
      window.syncQuizEntryCardUI();
    }
  };

  function updatePlayHeaderStreakUI(prog) {
    const navStreak = document.getElementById('mvEuNavStreakPill');
    const setMeta = document.getElementById('mvEuSetMetaLabel');
    const setObj = exprState.activeSet;
    const toNext = STREAK_BONUS_UNIT - ((prog.streak || 0) % STREAK_BONUS_UNIT);

    if (navStreak) {
      navStreak.innerText = `🔥 ${prog.streak || 0}연속`;
    }
    if (setMeta && setObj) {
      setMeta.innerText = `오늘 ${setObj.dailyOrder || 1}/${MAX_DAILY_SETS}세트 · +50 XP까지 ${toNext}연속`;
    }
  }

  function renderCurrentExprUpQuestion() {
    const setObj = exprState.activeSet;
    if (!setObj || setObj.finished) {
      renderExprUpSetSummary();
      return;
    }

    const prog = loadProgressState();
    const spec = getCategorySpec(setObj.catKey);
    const qIdx = Math.max(0, Math.min(SET_SIZE - 1, Number(setObj.curIdx) || 0));
    const q = setObj.questions[qIdx];
    exprState.currentAnswered = false;

    const progCard = document.getElementById('mvEuProgCard');
    const qCard = document.getElementById('mvEuQuestionCard');
    const resCard = document.getElementById('mvEuResultCard');
    if (progCard) progCard.style.display = 'flex';
    if (qCard) qCard.style.display = 'block';
    if (resCard) resCard.style.display = 'none';

    const stepLbl = document.getElementById('mvEuStepLabel');
    const progFill = document.getElementById('mvEuProgFill');
    const typeBadge = document.getElementById('mvEuTypeBadge');
    const catSetBadge = document.getElementById('mvEuCatSetBadge');
    const promptTitle = document.getElementById('mvEuPromptTitle');
    const passageBox = document.getElementById('mvEuPassageBox');
    const hintLine = document.getElementById('mvEuHintLine');
    const optHost = document.getElementById('mvEuOptionsHost');
    const fbHost = document.getElementById('mvEuFeedbackHost');
    const nextBtn = document.getElementById('btnEuNextQuestion');

    if (stepLbl) stepLbl.innerText = `문제 ${qIdx + 1} / ${SET_SIZE}`;
    if (progFill) progFill.style.width = `${Math.round(((qIdx + 1) / SET_SIZE) * 100)}%`;
    updatePlayHeaderStreakUI(prog);

    if (catSetBadge) catSetBadge.innerText = `${spec.label} · ${setObj.setNo}세트`;
    if (fbHost) { fbHost.style.display = 'none'; fbHost.innerHTML = ''; }
    if (nextBtn) nextBtn.style.display = 'none';

    const surface = String(q.f || q.w || '').trim();
    const isConjugated = Boolean(surface && q.w && surface !== q.w);
    const posTag = POS_LABEL_MAP[q.p] ? ` · ${POS_LABEL_MAP[q.p]}` : '';

    if (q.qType === 'CLOZE') {
      if (typeBadge) {
        typeBadge.className = 'quiz-type-badge cloze';
        typeBadge.innerText = `문맥 빈칸 추론${posTag}`;
      }
      if (promptTitle) {
        promptTitle.innerText = isConjugated
          ? '다음 문장의 빈칸에 들어갈 말의 기본형으로 가장 적절한 것은?'
          : '다음 문장의 빈칸에 들어갈 가장 적절한 어휘는?';
      }
      const parts = String(q.s || '').split(surface);
      if (passageBox) {
        if (parts.length >= 2) {
          passageBox.innerHTML = `"${esc(parts[0])}<span class="quiz-blank-box">ㅤㅤㅤ</span>${esc(parts.slice(1).join(surface))}"`;
        } else {
          passageBox.innerHTML = `"<span class="quiz-blank-box">ㅤㅤㅤ</span> : ${esc(q.m)}"`;
        }
      }
      if (hintLine) hintLine.innerText = `문맥 의미 힌트: ${q.m}`;
    } else {
      if (typeBadge) {
        typeBadge.className = 'quiz-type-badge';
        typeBadge.innerText = `문맥적 의미 추론${posTag}`;
      }
      if (promptTitle) {
        promptTitle.innerText = isConjugated
          ? `밑줄 친 '${surface}'(기본형: ${q.w})의 문맥적 의미로 가장 적절한 것은?`
          : `밑줄 친 '${q.w}'의 문맥적 의미로 가장 적절한 것은?`;
      }
      const idxInSent = String(q.s || '').indexOf(surface);
      if (passageBox) {
        if (idxInSent !== -1) {
          const pre = q.s.slice(0, idxInSent);
          const post = q.s.slice(idxInSent + surface.length);
          passageBox.innerHTML = `"${esc(pre)}<span class="mv-eu-underlined-word">${esc(surface)}</span>${esc(post)}"`;
        } else {
          passageBox.innerHTML = `"<span class="mv-eu-underlined-word">${esc(q.w)}</span>"`;
        }
      }
      if (hintLine) hintLine.innerText = '문장의 앞뒤 맥락에 가장 잘 어울리는 뜻풀이를 고르세요.';
    }

    if (optHost) {
      optHost.innerHTML = q.choices.map((c, idx) => `
        <button type="button" class="quiz-option-btn mv-eu-opt-btn" data-euidx="${idx}" onclick="window.submitExprUpChoice(this, ${idx})">
          ${idx + 1}. ${esc(c.label)}
        </button>
      `).join('');
    }
  }

  window.submitExprUpChoice = async function (btnEl, choiceIdx) {
    if (exprState.currentAnswered) return;
    const setObj = exprState.activeSet;
    if (!setObj || setObj.finished) return;
    const q = setObj.questions[setObj.curIdx];
    if (!q || !q.choices[choiceIdx]) return;

    exprState.currentAnswered = true;
    const picked = q.choices[choiceIdx];
    const isCorrect = Boolean(picked.isCorrect);

    document.querySelectorAll('#mvEuOptionsHost .mv-eu-opt-btn').forEach((b, idx) => {
      b.disabled = true;
      if (q.choices[idx] && q.choices[idx].isCorrect) {
        b.classList.add('correct');
      }
    });
    if (!isCorrect && btnEl) {
      btnEl.classList.add('wrong');
    }

    const prog = loadProgressState();
    const daily = loadDailyState();

    let earnedNow = 0;
    let gotTenBonus = false;

    if (isCorrect) {
      prog.streak = (Number(prog.streak) || 0) + 1;
      prog.bestStreak = Math.max(Number(prog.bestStreak) || 0, prog.streak);
      earnedNow = XP_PER_CORRECT;
      if (prog.streak > 0 && prog.streak % STREAK_BONUS_UNIT === 0) {
        earnedNow += XP_PER_STREAK_BONUS;
        gotTenBonus = true;
      }
      setObj.correctCnt += 1;
      setObj.earnedXp += earnedNow;
      daily.earnedXpToday += earnedNow;

      if (gotTenBonus) {
        if (typeof playRewardSound === 'function') playRewardSound('GOLD');
        if (typeof fireConfetti === 'function') fireConfetti(true);
      } else {
        if (typeof playRewardSound === 'function') playRewardSound(prog.streak >= 3 ? 'COMBO' : 'QUIZ');
      }
    } else {
      prog.streak = 0;
      if (typeof playRewardSound === 'function') playRewardSound('WRONG');
    }

    q.pickedIdx = choiceIdx;
    q.isCorrect = isCorrect;
    q.earnedXp = earnedNow;
    q.gotStreakBonus = gotTenBonus;

    saveProgressState(prog);
    daily.activeSet = setObj;
    saveDailyState(daily);
    updatePlayHeaderStreakUI(prog);

    if (earnedNow > 0) {
      persistExprUpEarnedXpToServer(earnedNow, prog.streak);
    }

    const normW = String(q.w || '').replace(/\s+/g, '');
    const alreadyOwned = (typeof myWords !== 'undefined' && Array.isArray(myWords)) &&
      myWords.some((w) => String((w && w.word) || '').replace(/\s+/g, '') === normW);

    const fbHost = document.getElementById('mvEuFeedbackHost');
    if (fbHost) {
      const posBadgeTxt = POS_LABEL_MAP[q.p] ? `[${POS_LABEL_MAP[q.p]}] ` : '';
      const headLine = isCorrect
        ? (gotTenBonus
            ? `정답입니다! 기본 +${XP_PER_CORRECT} XP + ${prog.streak}연속 보너스 +${XP_PER_STREAK_BONUS} XP!`
            : `정답입니다! +${XP_PER_CORRECT} XP 획득 (🔥 ${prog.streak}연속)`)
        : (q.qType === 'CLOZE' ? `오답입니다 · 정답 어휘: ${q.w}` : `오답입니다 · '${q.w}'의 정확한 뜻을 확인해 보세요`);

      const bonusBanner = gotTenBonus
        ? `<div class="mv-eu-bonus-toast-box"><span>🎉 ${prog.streak}연속 정답 돌파!</span><span>+${XP_PER_STREAK_BONUS} XP 추가 지급!</span></div>`
        : '';

      fbHost.className = 'quiz-feedback-box ' + (isCorrect ? 'is-correct' : 'is-wrong');
      fbHost.style.display = 'block';
      fbHost.innerHTML = `
        <div class="qfb-head">${esc(headLine)}</div>
        <div class="qfb-body"><span style="color:var(--primary-dark, #2C6786); font-weight:800;">${esc(posBadgeTxt)}</span><strong>${esc(q.w)}</strong>: ${esc(q.m)}</div>
        <div style="font-size:12px; color:var(--text-sub); margin-top:5px; line-height:1.48;">예문: "${esc(q.s)}"</div>
        ${bonusBanner}
        <div class="mv-qfb-add-row">
          <button type="button" id="btnEuAddVocab" class="mv-btn-quiz-add-vocab ${alreadyOwned ? 'added' : ''}" ${alreadyOwned ? 'disabled' : ''} onclick="window.addExprUpWordToMyVocab()">
            ${alreadyOwned ? '내 단어장 보유 중 ✓' : '+ 내 단어장에 담기'}
          </button>
        </div>
      `;
    }

    const nextBtn = document.getElementById('btnEuNextQuestion');
    if (nextBtn) {
      nextBtn.style.display = 'block';
      const isLast = (setObj.curIdx >= SET_SIZE - 1);
      nextBtn.innerText = isLast ? '세트 결과 확인하기' : `다음 문제 (${setObj.curIdx + 2} / ${SET_SIZE})`;
    }
  };

  window.addExprUpWordToMyVocab = async function () {
    if (typeof myUser === 'undefined' || !myUser || !exprState.activeSet) return;
    const setObj = exprState.activeSet;
    const q = setObj.questions[setObj.curIdx];
    if (!q || !q.w) return;

    const normW = String(q.w).replace(/\s+/g, '');
    if (Array.isArray(myWords) && myWords.some((w) => String((w && w.word) || '').replace(/\s+/g, '') === normW)) {
      if (typeof showToast === 'function') showToast('이미 내 단어장에 등록된 어휘입니다.');
      return;
    }

    const btn = document.getElementById('btnEuAddVocab');
    if (btn) { btn.disabled = true; btn.innerText = '담는 중...'; }

    const spec = getCategorySpec(setObj.catKey);
    const grpName = spec.groupTag;
    const kst = (typeof getNowKST === 'function') ? getNowKST() : { full: new Date().toISOString() };
    const newId = `WCSV_EU_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;

    if (typeof myGroups !== 'undefined' && Array.isArray(myGroups) && !myGroups.includes(grpName)) {
      myGroups.push(grpName);
    }
    if (typeof wordGroupMap !== 'undefined' && wordGroupMap) {
      wordGroupMap[newId] = grpName;
    }
    if (typeof saveUserGroupsAndMap === 'function') {
      await saveUserGroupsAndMap();
    }

    const newWord = {
      id: newId,
      userId: myUser.userId,
      userName: myUser.name,
      word: q.w,
      meaning: q.m,
      sourceSentence: q.s,
      aiMeaning: q.m,
      synonyms: '',
      antonyms: '',
      mySentence: '',
      aiFeedback: '',
      star: 'BRONZE',
      isCsv: true,
      earnedXp: 0,
      groupName: grpName,
      updatedAt: kst.full
    };

    myWords.unshift(newWord);
    try {
      await sb.from('words').insert({
        id: newId,
        user_id: myUser.userId,
        user_name: myUser.name,
        word: q.w,
        meaning: q.m,
        source_sentence: q.s,
        ai_meaning: q.m,
        star: 'BRONZE',
        is_csv: true,
        earned_xp: 0,
        updated_at: kst.full
      });
    } catch (e) {}

    if (btn) {
      btn.classList.add('added');
      btn.innerText = '단어장 추가됨 ✓';
    }
    if (typeof renderMyList === 'function') renderMyList();
    if (typeof window.syncQuizEntryCardUI === 'function') window.syncQuizEntryCardUI();
    if (typeof showToast === 'function') {
      showToast(`'${q.w}' 어휘가 [${grpName}] 그룹에 담겼어요! (3·4단계 학습 시 XP 적립)`);
    }
  };

  window.nextExprUpQuestion = function () {
    const setObj = exprState.activeSet;
    if (!setObj) return;
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(10);

    if (setObj.curIdx < SET_SIZE - 1) {
      setObj.curIdx += 1;
      const daily = loadDailyState();
      daily.activeSet = setObj;
      saveDailyState(daily);
      renderCurrentExprUpQuestion();
      return;
    }

    setObj.finished = true;
    const daily = loadDailyState();
    daily.setsCompleted = Math.min(MAX_DAILY_SETS, Math.max(daily.setsCompleted + 1, setObj.dailyOrder || 1));
    daily.activeSet = null;
    saveDailyState(daily);

    const prog = loadProgressState();
    prog.catCompletedSets[setObj.catKey] = (Number(prog.catCompletedSets[setObj.catKey]) || 0) + 1;
    saveProgressState(prog);

    if (setObj.correctCnt >= 8 && typeof fireConfetti === 'function') {
      fireConfetti(setObj.correctCnt === SET_SIZE);
    }
    renderExprUpSetSummary();
    syncExprUpDashboardCard();
  };

  function renderExprUpSetSummary() {
    const setObj = exprState.activeSet;
    if (!setObj) return;
    const spec = getCategorySpec(setObj.catKey);
    const prog = loadProgressState();
    const daily = loadDailyState();

    const progCard = document.getElementById('mvEuProgCard');
    const qCard = document.getElementById('mvEuQuestionCard');
    const resCard = document.getElementById('mvEuResultCard');
    if (progCard) progCard.style.display = 'none';
    if (qCard) qCard.style.display = 'none';
    if (!resCard) return;

    resCard.style.display = 'block';
    const canPlayMore = (daily.setsStarted < MAX_DAILY_SETS);
    const remainSets = Math.max(0, MAX_DAILY_SETS - daily.setsStarted);
    const toNextBonus = STREAK_BONUS_UNIT - ((prog.streak || 0) % STREAK_BONUS_UNIT);

    const nextSpec = getCategorySpec(exprState.selectedCat || setObj.catKey);
    const summaryCatChips = canPlayMore
      ? `<div class="mv-exprup-cat-bar" style="justify-content:center; margin:0 0 12px;">` +
        CATEGORY_SPECS.map((c) => {
          const isSel = (c.key === nextSpec.key);
          return `<button type="button" class="mv-exprup-cat-chip ${isSel ? 'active' : ''}" onclick="window.selectNextSummaryExprCat('${c.key}')"><span>${esc(c.label)}</span></button>`;
        }).join('') +
        `</div>`
      : '';
    const nextCtaHtml = canPlayMore
      ? `${summaryCatChips}<button type="button" class="action-btn btn-primary" style="margin:0 0 8px;" onclick="window.startNextExprUpSetFromSummary()">광고 보고 ${esc(nextSpec.label)} 다음 세트 풀기 (남은 ${remainSets}회)</button>`
      : `<button type="button" class="action-btn" disabled style="margin:0 0 8px; background:var(--surface-muted); color:var(--text-muted);">오늘 최대 10세트 완료 (${getMidnightCountdown()})</button>`;

    resCard.innerHTML = `
      <div style="display:inline-block; background:var(--primary-soft, #EEF5F9); color:var(--primary-dark, #2C6786); font-size:12px; font-weight:800; padding:4px 12px; border-radius:99px; margin-bottom:8px;">
        ${esc(spec.label)} ${setObj.setNo}세트 완료 · 오늘 ${daily.setsCompleted}/${MAX_DAILY_SETS}회
      </div>
      <div style="font-size:21px; font-weight:900; color:var(--text-main); letter-spacing:-0.02em;">
        10문제 중 ${setObj.correctCnt}문제 정답!
      </div>
      <div style="font-size:12.5px; color:var(--text-sub); margin-top:5px;">
        연속 ${toNextBonus}문제 더 맞히면 <strong>+50 XP 보너스</strong>가 지급됩니다!
      </div>

      <div class="mv-eu-res-grid">
        <div class="mv-eu-res-cell">
          <div class="mv-eu-res-val">+${setObj.earnedXp} XP</div>
          <div class="mv-eu-res-lbl">이번 세트 획득</div>
        </div>
        <div class="mv-eu-res-cell">
          <div class="mv-eu-res-val">🔥 ${prog.streak}연속</div>
          <div class="mv-eu-res-lbl">현재 연속 정답</div>
        </div>
        <div class="mv-eu-res-cell">
          <div class="mv-eu-res-val">+${daily.earnedXpToday} XP</div>
          <div class="mv-eu-res-lbl">오늘 누적 획득</div>
        </div>
      </div>

      ${nextCtaHtml}
      <button type="button" class="action-btn" style="margin:0; background:var(--surface-muted, #F3F1EC); color:var(--text-main);" onclick="window.closeExprUpPlayScreen()">활동·기록으로 돌아가기</button>
    `;
  }

  window.selectNextSummaryExprCat = function (catKey) {
    if (typeof window.triggerHaptic === 'function') window.triggerHaptic(8);
    exprState.selectedCat = getCategorySpec(catKey).key;
    const prog = loadProgressState();
    prog.selectedCat = exprState.selectedCat;
    saveProgressState(prog);
    renderExprUpSetSummary();
    syncExprUpDashboardCard();
  };

  window.startNextExprUpSetFromSummary = function () {
    const catKey = exprState.selectedCat || ((exprState.activeSet && exprState.activeSet.catKey) ? exprState.activeSet.catKey : 'HUMANITIES');
    const daily = loadDailyState();
    if (daily.setsStarted >= MAX_DAILY_SETS) {
      renderExprUpSetSummary();
      return;
    }
    runRewardedAdForNextExprSet(async function () {
      startAndOpenNewExprSet(catKey, true);
    });
  };

  function installExprUpHooks() {
    injectExprUpDomOnce();
    const prog = loadProgressState();
    exprState.selectedCat = prog.selectedCat || 'HUMANITIES';
    syncExprUpDashboardCard();

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__mvExprUpHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        syncExprUpDashboardCard();
        setTimeout(tryFlushPendingXpOnBoot, 400);
        return r;
      };
      window.setupUserView.__mvExprUpHooked = true;
    }

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab.__mvExprUpHooked) {
      const origSwitch = window.switchMainTab;
      window.switchMainTab = function (tabName) {
        const r = origSwitch.apply(this, arguments);
        if (tabName === 'quiz') syncExprUpDashboardCard();
        return r;
      };
      window.switchMainTab.__mvExprUpHooked = true;
    }

    window.addEventListener('mv:kst-midnight-rollover', function () {
      syncExprUpDashboardCard();
    });

    window.addEventListener('popstate', function () {
      const scr = document.getElementById('screen-expr-up-play');
      if (scr && scr.classList.contains('active')) {
        window.closeExprUpPlayScreen();
      }
    });
  }

  window.MadeVocaExprUp = {
    open: window.openTodayExpressionUp,
    close: window.closeExprUpPlayScreen,
    syncCard: syncExprUpDashboardCard,
    isOpen: function () {
      const scr = document.getElementById('screen-expr-up-play');
      return Boolean(scr && scr.classList.contains('active'));
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installExprUpHooks);
  } else {
    installExprUpHooks();
  }
})();
