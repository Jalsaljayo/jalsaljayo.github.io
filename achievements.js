// ============================================================================
// 메이드보카 (MadeVoca) 성취 배지(10종 × 리그 10등급) & 전체 화면 배지 전당 (achievements.js v40)
// - 활동·기록 탭: 장착한 [대표 성취 배지 1개] 쇼케이스 카드로 깔끔하게 노출
// - 카드 클릭 시: 전체 화면 [성취 배지 전당] 오픈 + 1~10단계(루키~마스터) 진화 로드맵 & 대표 배지 변경
// - 주간리그 연동: 내 이름 및 팀원 프로필 옆, Top 3 포디움에 대표 성취 배지 실시간 표시
// - 캐릭터 원화 확장: 기본 마스코트 코스튬 초상화 + 리그 10등급 프레임 자동 합성 (커스텀 WebP 교체 지원)
// ============================================================================
(function () {
  'use strict';

  const ASSET_VER = '?v=20261210_set62';
  const LEAGUE_EMBLEM_BASE = './assets/league/';

  // 추후 전용 캐릭터 배지 원화(assets/badges/ach_*.webp)를 업로드했을 때 enabled: true로 바꾸면 즉시 전환됩니다.
  const CUSTOM_BADGE_CONFIG = {
    enabled: true,
    basePath: './assets/badges/',
    mode: 'CHARACTER_10' // 'CHARACTER_10' (배지별 전용 원화 10종 + 리그 10등급 오라·엠블럼 합성) | 'TIER_100'
  };

  // 주간리그 10등급(루키 ~ 마스터)과 1:1 매칭되는 성취 배지 1~10단계 스타일
  const BADGE_TIER_META = [
    {
      tier: 0, name: '미달성', short: '잠금', asset: '',
      ring1: '#CBD5E1', ring2: '#94A3B8', bg1: '#F8FAFC', bg2: '#EDEBE4',
      text: '#64748B', pillBg: '#F1F5F9', glow: 'rgba(148, 163, 184, 0.14)'
    },
    {
      tier: 1, name: '루키', short: '루키', asset: 'badge_01_rookie',
      ring1: '#A3E635', ring2: '#4D7C0F', bg1: '#FFFFFF', bg2: '#ECFCCB',
      text: '#3F6212', pillBg: '#ECFCCB', glow: 'rgba(101, 163, 13, 0.25)'
    },
    {
      tier: 2, name: '브론즈 2', short: '브론즈2', asset: 'badge_02_bronze_2',
      ring1: '#FDBA74', ring2: '#9A3412', bg1: '#FFFFFF', bg2: '#FFEDD5',
      text: '#9A3412', pillBg: '#FFEDD5', glow: 'rgba(180, 83, 9, 0.24)'
    },
    {
      tier: 3, name: '브론즈 1', short: '브론즈1', asset: 'badge_03_bronze_1',
      ring1: '#FBBF24', ring2: '#B45309', bg1: '#FFFFFF', bg2: '#FEF3C7',
      text: '#92400E', pillBg: '#FEF3C7', glow: 'rgba(217, 119, 6, 0.30)'
    },
    {
      tier: 4, name: '실버 2', short: '실버2', asset: 'badge_04_silver_2',
      ring1: '#E2E8F0', ring2: '#475569', bg1: '#FFFFFF', bg2: '#F1F5F9',
      text: '#334155', pillBg: '#E2E8F0', glow: 'rgba(71, 85, 105, 0.24)'
    },
    {
      tier: 5, name: '실버 1', short: '실버1', asset: 'badge_05_silver_1',
      ring1: '#93C5FD', ring2: '#2563EB', bg1: '#FFFFFF', bg2: '#DBEAFE',
      text: '#1E40AF', pillBg: '#DBEAFE', glow: 'rgba(59, 130, 246, 0.30)'
    },
    {
      tier: 6, name: '골드 2', short: '골드2', asset: 'badge_06_gold_2',
      ring1: '#FDE047', ring2: '#CA8A04', bg1: '#FFFDF5', bg2: '#FEF08A',
      text: '#854D0E', pillBg: '#FEF9C3', glow: 'rgba(234, 179, 8, 0.36)'
    },
    {
      tier: 7, name: '골드 1', short: '골드1', asset: 'badge_07_gold_1',
      ring1: '#FACC15', ring2: '#B45309', bg1: '#FFFBEB', bg2: '#FDE68A',
      text: '#92400E', pillBg: '#FEF3C7', glow: 'rgba(245, 158, 11, 0.44)'
    },
    {
      tier: 8, name: '다이아몬드 2', short: '다이아2', asset: 'badge_08_diamond_2',
      ring1: '#7DD3FC', ring2: '#0284C7', bg1: '#F0F9FF', bg2: '#BAE6FD',
      text: '#0369A1', pillBg: '#E0F2FE', glow: 'rgba(56, 189, 248, 0.40)'
    },
    {
      tier: 9, name: '다이아몬드 1', short: '다이아1', asset: 'badge_09_diamond_1',
      ring1: '#818CF8', ring2: '#4338CA', bg1: '#EEF2FF', bg2: '#C7D2FE',
      text: '#3730A3', pillBg: '#E0E7FF', glow: 'rgba(99, 102, 241, 0.44)'
    },
    {
      tier: 10, name: '마스터', short: '마스터', asset: 'badge_10_master',
      ring1: '#E879F9', ring2: '#6D28D9', bg1: '#FAF5FF', bg2: '#E9D5FF',
      text: '#6B21A8', pillBg: '#F3E8FF', glow: 'rgba(168, 85, 247, 0.50)'
    }
  ];

  // 듀오링고 핵심 성취 모티프 + 수능 국어 특화 10종 × 10단계 명세 (11번 SQL과 100% 동일 기준)
  const ACHIEVEMENT_BADGES = [
    {
      id: 'vocab_scholar',
      name: '어휘 수집가',
      charTitle: '지식의 서적과 황금 깃펜',
      desc: '직접 학습하며 내 단어장에 등록한 고유 어휘 수',
      howTo: '새 단어를 등록하고 1·2단계 문맥 의미를 찾아보세요 (단순 CSV 등록 제외)',
      unit: '개',
      thresholds: [15, 30, 60, 100, 160, 240, 350, 500, 750, 1000],
      persona: { hat: 'school_hat', outfit: 'school_outfit', expr: 'expr_happy' }
    },
    {
      id: 'sentence_alchemist',
      name: '문장 연금술사',
      charTitle: '문장 연금술 플라스크',
      desc: '4단계 나만의 문장 작문까지 마스터(GOLD)한 고유 어휘 수',
      howTo: '단어 학습 4단계에서 나만의 예문을 작성해 AI 심사를 통과해 보세요',
      unit: '개',
      thresholds: [5, 15, 30, 50, 80, 120, 180, 260, 370, 500],
      persona: { hat: 'cafe_hat', outfit: 'cafe_outfit', expr: 'expr_love' }
    },
    {
      id: 'wildfire_streak',
      name: '불꽃 스트릭',
      charTitle: '타오르는 불꽃 캘린더',
      desc: '역대 최고 연속 학습 달성 일수 (중간에 끊겨도 최고 기록 영구 보존)',
      howTo: '매일 꾸준히 학습을 이어가고 방어권으로 연속 기록을 지켜보세요',
      unit: '일',
      thresholds: [3, 7, 14, 21, 30, 50, 75, 100, 150, 200],
      persona: { hat: 'camping_hat', outfit: 'camping_outfit', expr: 'expr_wink' }
    },
    {
      id: 'quest_champion',
      name: '퀘스트 챔피언',
      charTitle: '황금 트로피와 승리의 왕관',
      desc: '오늘의 목표(신규 4단계 단어 3개) 보너스를 수령한 누적 횟수',
      howTo: '하루에 신규 4단계(GOLD) 단어 3개를 완성하고 목표 보너스를 받으세요',
      unit: '회',
      thresholds: [1, 3, 7, 15, 25, 40, 60, 85, 115, 150],
      persona: { hat: 'royal_hat', outfit: 'royal_outfit', expr: 'expr_happy' }
    },
    {
      id: 'quiz_challenger',
      name: '스피드 퀴즈왕',
      charTitle: '번개 날개 스톱워치',
      desc: '실전 스피드 퀴즈에서 맞힌 누적 정답 횟수',
      howTo: '활동·기록 탭의 [실전 퀴즈]에서 문제를 풀고 정답을 맞혀 보세요',
      unit: '회',
      thresholds: [10, 30, 70, 130, 220, 350, 520, 750, 1050, 1500],
      persona: { hat: 'cyber_hat', outfit: 'cyber_outfit', expr: 'expr_wink' }
    },
    {
      id: 'sharpshooter',
      name: '백발백중 명사수',
      charTitle: '정중앙 명중 황금 과녁',
      desc: '실전 퀴즈 역대 최고 무오답 연속 정답 연승 (날짜가 바뀌어도 연승 유지)',
      howTo: '실전 퀴즈에서 오답 없이 연속으로 정답 행진을 이어가 보세요',
      unit: '연승',
      thresholds: [3, 5, 10, 15, 25, 35, 50, 70, 90, 120],
      persona: { hat: 'wizard_hat', outfit: 'wizard_outfit', expr: 'expr_angry' }
    },
    {
      id: 'mistake_crusher',
      name: '오답 격파왕',
      charTitle: '오답 분쇄 강철 해머',
      desc: '오답 노트 약점 어휘를 [오답 복습] 퀴즈로 완벽 졸업시킨 고유 어휘 수',
      howTo: '틀렸던 단어를 [오답 복습] 모드에서 다시 풀어 정답으로 격파하세요',
      unit: '개',
      thresholds: [1, 3, 7, 15, 25, 40, 60, 85, 120, 160],
      persona: { hat: 'knight_hat', outfit: 'knight_outfit', expr: 'expr_angry' }
    },
    {
      id: 'miracle_owl',
      name: '새벽별 & 올빼미',
      charTitle: '달빛 등불과 지혜의 올빼미',
      desc: '아침(05~09시) 또는 심야(21~02시) 집중 시간대에 학습한 누적 일수',
      howTo: '등교 전 아침(05~09시)이나 밤(21~02시)에 단어 학습 또는 퀴즈를 완료하세요',
      unit: '일',
      thresholds: [1, 3, 7, 14, 25, 40, 60, 85, 115, 150],
      persona: { hat: 'cosmic_hat', outfit: 'cosmic_outfit', expr: 'expr_calm' }
    },
    {
      id: 'classical_poet',
      name: '고전시가 풍류객',
      charTitle: '홍매화 부채와 풍류 서예붓',
      desc: '고전시가 AI 해독기 또는 [고전시가] 그룹으로 학습한 고유 어휘 수',
      howTo: '고전시가 탭에서 고어를 단어장에 담거나 [고전시가] 그룹으로 학습하세요',
      unit: '개',
      thresholds: [5, 12, 25, 45, 70, 100, 140, 190, 250, 320],
      persona: { hat: 'seonbi_hat', outfit: 'seonbi_outfit', expr: 'expr_calm' }
    },
    {
      id: 'atelier_collector',
      name: '의상실 컬렉터',
      charTitle: '황금 아틀리에 컬렉션',
      desc: '의상실에서 수집한 모자·의상·소품 파츠(30종) 및 해금 배경(10종) 총합',
      howTo: '가용 XP로 소환 티켓을 교환해 새로운 캐릭터 파츠와 배경을 모아보세요',
      unit: '종',
      thresholds: [2, 5, 9, 13, 18, 23, 28, 33, 37, 40],
      persona: { hat: 'casual_hat', outfit: 'casual_outfit', expr: 'expr_love' }
    }
  ];

  const BADGE_MAP = {};
  ACHIEVEMENT_BADGES.forEach((b) => { BADGE_MAP[b.id] = b; });

  // 기본 자동 대표 배지 우선순위 (11번 SQL refresh_student_rep_badge와 동일)
  const AUTO_REP_PRIORITY = [
    'sentence_alchemist', 'vocab_scholar', 'wildfire_streak', 'sharpshooter', 'quiz_challenger',
    'quest_champion', 'classical_poet', 'mistake_crusher', 'miracle_owl', 'atelier_collector'
  ];

  // 계단식 단계 달성 보상: 1단계(루키) +10 XP, 2단계(브론즈2) +20 XP, 3단계(브론즈1) +30 XP ... 10단계(마스터) +100 XP
  function getBadgeTierStepXp(tierNum) {
    const t = Math.max(0, Math.min(10, Number(tierNum) || 0));
    return t * 10;
  }

  // 특정 배지에서 tierNum 단계까지 달성 시 누적 획득 XP: 10 + 20 + ... + 10*t = 5*t*(t+1) (마스터 완주 시 배지당 총 550 XP)
  function getBadgeCumulativeXp(tierNum) {
    const t = Math.max(0, Math.min(10, Number(tierNum) || 0));
    return 5 * t * (t + 1);
  }

  // prevTier -> curTier 상승 시 지급되는 보상 XP (여러 단계 동시 상승 시 각 단계 보상 합산)
  function getBadgeDeltaXp(prevTier, curTier) {
    const p = Math.max(0, Math.min(10, Number(prevTier) || 0));
    const c = Math.max(0, Math.min(10, Number(curTier) || 0));
    if (c <= p) return 0;
    return getBadgeCumulativeXp(c) - getBadgeCumulativeXp(p);
  }

  const achState = {
    userId: '',
    serverSynced: false,
    claimsLoaded: false,
    sqlXpLedgerReady: false,
    claimBusy: false,
    celebOpenedAt: 0,
    localUnpersistedXp: 0,
    claimedTiers: {},
    inFlight: null,
    lastSyncAt: 0,
    repBadgeId: '',
    repBadgeTier: 0,
    metrics: {},
    tiers: {},
    knownTiersForToast: null,
    hallFilter: 'ALL', // 'ALL' | 'CLAIMABLE' | 'UNLOCKED' | 'LOCKED'
    detailBadgeId: '',
    equipBusy: false
  };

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

  function fmtNum(n) {
    const v = Math.max(0, Number(n) || 0);
    return v.toLocaleString('ko-KR');
  }

  function getTierMeta(tierNum) {
    const idx = Math.max(0, Math.min(10, Number(tierNum) || 0));
    return BADGE_TIER_META[idx];
  }

  function calcBadgeTier(badgeId, rawVal) {
    const meta = BADGE_MAP[badgeId];
    if (!meta) return 0;
    const val = Math.max(0, Number(rawVal) || 0);
    let t = 0;
    for (let i = 0; i < meta.thresholds.length; i++) {
      if (val >= meta.thresholds[i]) t = i + 1;
      else break;
    }
    return t;
  }

  function getLocalRepStorageKey() {
    const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? String(myUser.userId).toLowerCase().trim() : 'guest';
    return 'madevoca_rep_badge_v40_' + uid;
  }

  function getLocalClaimedTiersKey() {
    const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? String(myUser.userId).toLowerCase().trim() : 'guest';
    return 'madevoca_ach_claimed_tiers_v53_' + uid;
  }

  function loadLocalClaimedTiers() {
    try {
      const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? String(myUser.userId).toLowerCase().trim() : 'guest';
      const raw53 = localStorage.getItem('madevoca_ach_claimed_tiers_v53_' + uid);
      if (raw53) {
        const obj = JSON.parse(raw53);
        return (obj && typeof obj === 'object') ? obj : {};
      }
      // 이전 v52에서 이미 수령 완료된 배지가 있으면 그대로 보존
      const raw52 = localStorage.getItem('madevoca_ach_claimed_tiers_v52_' + uid);
      if (raw52) {
        const obj52 = JSON.parse(raw52);
        return (obj52 && typeof obj52 === 'object') ? obj52 : {};
      }
    } catch (e) {}
    return {};
  }

  function saveLocalClaimedTiers(mapObj) {
    try {
      localStorage.setItem(getLocalClaimedTiersKey(), JSON.stringify(mapObj || {}));
    } catch (e) {}
  }

  function recomputeLocalUnpersistedXp() {
    if (achState.sqlXpLedgerReady) {
      achState.localUnpersistedXp = 0;
      return;
    }
    let sumXp = 0;
    ACHIEVEMENT_BADGES.forEach((b) => {
      const ct = Math.max(0, Math.min(10, Number(achState.claimedTiers[b.id]) || 0));
      sumXp += getBadgeCumulativeXp(ct);
    });
    achState.localUnpersistedXp = sumXp;
  }

  function getClaimedTier(badgeId) {
    return Math.max(0, Math.min(10, Number(achState.claimedTiers[badgeId]) || 0));
  }

  // 자동 지급 0%! 오직 사용자가 배지 버튼을 눌러 수령(claim) 완료한 단계의 XP만 반영
  window.getUnpersistedAchievementXp = function () {
    if (achState.sqlXpLedgerReady) return 0;
    return Math.max(0, Number(achState.localUnpersistedXp) || 0);
  };

  // 서버에서 이미 수령 완료한 배지 단계 목록만 조회 (새 달성 배지에 대해 자동 XP 지급 절대 하지 않음!)
  async function fetchClaimedTiersFromServer() {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) return;
    const localMap = loadLocalClaimedTiers();
    if (Object.keys(achState.claimedTiers).length === 0 && Object.keys(localMap).length > 0) {
      achState.claimedTiers = { ...localMap };
      recomputeLocalUnpersistedXp();
    }

    if (typeof sb === 'undefined' || !sb) {
      achState.claimsLoaded = true;
      recomputeLocalUnpersistedXp();
      return;
    }

    try {
      // 빈 객체({}) 전달 시 신규 지급(0 XP) 없이 서버 DB의 현재 수령 현황(claimedMap)만 안전하게 반환
      const { data, error } = await sb.rpc('claim_achievement_progressive_xp', { p_tiers: {} });
      if (!error && data && data.ok) {
        achState.sqlXpLedgerReady = true;
        achState.claimsLoaded = true;
        achState.localUnpersistedXp = 0;
        if (data.claimedMap && typeof data.claimedMap === 'object') {
          achState.claimedTiers = { ...data.claimedMap };
          saveLocalClaimedTiers(achState.claimedTiers);
        }
        if (data.bonusXp != null && myUser) {
          myUser.bonusXp = Math.max(0, Number(data.bonusXp) || 0);
        }
        return;
      }
    } catch (e) {}

    // SQL 패치 전 환경 폴백: 로컬 수령 원장 사용 (자동 수령 없이 버튼 클릭 시에만 적립)
    achState.claimsLoaded = true;
    achState.claimedTiers = { ...localMap, ...achState.claimedTiers };
    recomputeLocalUnpersistedXp();
  }

  // 하단 네비게이션 바 [활동·기록] 아이콘 위 새 배지 보상 알림 점 동기화
  function syncNavQuizBadgeAlertDot() {
    const navBtn = document.getElementById('navBtnQuiz');
    if (!navBtn) return;
    navBtn.style.position = 'relative';
    let dot = document.getElementById('mvNavAchClaimDot');
    let hasClaimable = false;
    if (achState.claimsLoaded) {
      for (let i = 0; i < ACHIEVEMENT_BADGES.length; i++) {
        const bid = ACHIEVEMENT_BADGES[i].id;
        if ((achState.tiers[bid] || 0) > getClaimedTier(bid)) {
          hasClaimable = true;
          break;
        }
      }
    }
    if (hasClaimable) {
      if (!dot) {
        dot = document.createElement('span');
        dot.id = 'mvNavAchClaimDot';
        dot.className = 'mv-nav-ach-claim-dot';
        navBtn.appendChild(dot);
      }
      dot.style.display = 'block';
    } else if (dot) {
      dot.style.display = 'none';
    }
  }

  // 배지 획득 전용 축하 진동 (리듬감 있는 3박자 햅틱 액션)
  function triggerBadgeClaimVibration() {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate([40, 45, 75, 45, 135]);
        return;
      }
    } catch (e) {}
    if (typeof window.triggerHaptic === 'function') {
      window.triggerHaptic([40, 45, 110]);
    }
  }

  // 배지 획득 전용 팡파레 사운드
  function playBadgeClaimFanfare(tierNum) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        if (typeof window.playRewardSound === 'function') window.playRewardSound('GOLD');
        return;
      }
      const ctx = new AudioCtx();
      const notes = tierNum >= 6
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
        const t0 = ctx.currentTime + idx * 0.075;
        const dur = idx === notes.length - 1 ? 0.46 : 0.24;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.17, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur);
      });
    } catch (e) {
      if (typeof window.playRewardSound === 'function') window.playRewardSound('GOLD');
    }
  }

  function getLocalWrongClearStorageKey() {
    const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? String(myUser.userId).toLowerCase().trim() : 'guest';
    return 'madevoca_wrong_clear_v40_' + uid;
  }

  function getLocalWrongClearedCount() {
    try {
      const raw = localStorage.getItem(getLocalWrongClearStorageKey());
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.length : 0;
    } catch (e) {
      return 0;
    }
  }

  function recordLocalWrongClearedWord(wordStr) {
    const norm = String(wordStr || '').replace(/\s+/g, '').trim();
    if (!norm) return;
    try {
      const key = getLocalWrongClearStorageKey();
      const raw = localStorage.getItem(key);
      const set = new Set(raw ? JSON.parse(raw) : []);
      set.add(norm);
      localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-1000)));
    } catch (e) {}
  }

  // --------------------------------------------------------------------------
  // 1. 로컬 즉시 계산 + 서버 확정 통계 하이브리드 병합 (SQL 적용 전후 100% 무결 동작)
  // --------------------------------------------------------------------------
  function computeLocalFallbackMetrics() {
    const words = (typeof myWords !== 'undefined' && Array.isArray(myWords)) ? myWords : [];
    const grpMap = (typeof wordGroupMap !== 'undefined' && wordGroupMap && typeof wordGroupMap === 'object') ? wordGroupMap : {};
    const u = (typeof myUser !== 'undefined' && myUser) ? myUser : {};
    const qCache = (typeof dailyQuizCache !== 'undefined' && dailyQuizCache) ? dailyQuizCache : {};

    let directWordCnt = 0;
    let goldCnt = 0;
    let classicalCnt = 0;
    const habitDaysSet = new Set();

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (!w) continue;
      const isCsv = Boolean(w.isCsv) || String(w.id || '').startsWith('WCSV_');
      const eXp = Number(w.earnedXp) || 0;
      if (!isCsv || eXp > 0) directWordCnt += 1;
      if (w.star === 'GOLD') goldCnt += 1;
      if (String(w.aiMeaning || '').indexOf('[고전시가') === 0 || grpMap[w.id] === '고전시가' || w.groupName === '고전시가') {
        classicalCnt += 1;
      }
      if (!isCsv && w.updatedAt && /^\d{4}-\d{2}-\d{2}\s+(0[015678]|2[123]):/.test(String(w.updatedAt).trim())) {
        habitDaysSet.add(String(w.updatedAt).trim().slice(0, 10));
      }
    }

    const bestStreak = Math.max(1, Number(u.bestStreak) || 0, Number(u.streak) || 1);
    const localQuizCnt = (typeof quizSolveCount !== 'undefined') ? (Number(quizSolveCount) || 0) : 0;
    const quizCorr = Math.max(Number(u.quizCorrectTotal) || 0, localQuizCnt, Number(qCache.correctToday) || 0);
    const bestQuizStreak = Math.max(Number(u.bestQuizStreak) || 0, Number(qCache.maxCombo) || 0, Number(qCache.combo) || 0);
    const questCnt = Math.max(Number(u.questClaimedTotal) || 0, qCache.questClaimed ? 1 : 0);
    const wrongClear = Math.max(Number(u.wrongClearedCount) || 0, getLocalWrongClearedCount());
    const timeDays = Math.max(Number(u.timeHabitDays) || 0, habitDaysSet.size);
    const avatarCnt = (typeof window.getMyAvatarCollectionCount === 'function')
      ? Math.max(0, Number(window.getMyAvatarCollectionCount()) || 0)
      : 0;

    return {
      vocab_scholar: directWordCnt,
      sentence_alchemist: goldCnt,
      wildfire_streak: bestStreak,
      quest_champion: questCnt,
      quiz_challenger: quizCorr,
      sharpshooter: bestQuizStreak,
      mistake_crusher: wrongClear,
      miracle_owl: timeDays,
      classical_poet: classicalCnt,
      atelier_collector: avatarCnt
    };
  }

  function recomputeEffectiveState(serverPayload, allowUpgradeToast) {
    const localM = computeLocalFallbackMetrics();
    const srvM = (serverPayload && serverPayload.metrics && typeof serverPayload.metrics === 'object')
      ? serverPayload.metrics
      : {};

    const nextMetrics = {};
    const nextTiers = {};

    ACHIEVEMENT_BADGES.forEach((b) => {
      const mergedVal = Math.max(
        Number(localM[b.id]) || 0,
        Number(srvM[b.id]) || 0,
        achState.serverSynced ? (Number(achState.metrics[b.id]) || 0) : 0
      );
      nextMetrics[b.id] = mergedVal;
      nextTiers[b.id] = calcBadgeTier(b.id, mergedVal);
    });

    // 학습 중 새 배지 조건을 달성했을 때: 자동 XP 지급 대신 '배지 버튼을 눌러 획득하라'는 안내만 가볍게 표시!
    if (allowUpgradeToast && achState.knownTiersForToast) {
      let readyBadge = null;
      let readyTier = 0;
      ACHIEVEMENT_BADGES.forEach((b) => {
        const prevT = Number(achState.knownTiersForToast[b.id]) || 0;
        const curT = nextTiers[b.id];
        const claimedT = getClaimedTier(b.id);
        if (curT > prevT && curT > claimedT && curT >= readyTier) {
          readyBadge = b;
          readyTier = curT;
        }
      });
      if (readyBadge && readyTier >= 1) {
        const tm = getTierMeta(readyTier);
        if (typeof window.playRewardSound === 'function') window.playRewardSound('SILVER');
        if (typeof window.triggerHaptic === 'function') window.triggerHaptic(18);
        if (typeof window.showToast === 'function') {
          window.showToast(`✨ [${readyBadge.name}] ${readyTier}단계(${tm.name}) 조건 달성! 배지를 눌러 획득하세요!`);
        }
      }
    }

    achState.metrics = nextMetrics;
    achState.tiers = nextTiers;
    achState.knownTiersForToast = { ...nextTiers };

    // 대표 성취 배지: 실제 수령(claimedTier >= 1) 완료된 배지 기준으로 결정 (단, 기존 DB 저장 repBadge는 하위 호환 유지)
    const effectiveOwnedTier = (bid) => {
      if (!achState.claimsLoaded) return nextTiers[bid] || 0;
      return Math.min(nextTiers[bid] || 0, getClaimedTier(bid));
    };

    let chosenId = '';
    if (serverPayload && serverPayload.repBadgeId && effectiveOwnedTier(serverPayload.repBadgeId) >= 1) {
      chosenId = serverPayload.repBadgeId;
    } else if (achState.repBadgeId && effectiveOwnedTier(achState.repBadgeId) >= 1) {
      chosenId = achState.repBadgeId;
    } else {
      try {
        const savedLocal = localStorage.getItem(getLocalRepStorageKey()) || '';
        if (savedLocal && effectiveOwnedTier(savedLocal) >= 1) {
          chosenId = savedLocal;
        }
      } catch (e) {}
    }

    if (!chosenId) {
      let bestTier = 0;
      AUTO_REP_PRIORITY.forEach((bid) => {
        const t = effectiveOwnedTier(bid);
        if (t >= 1 && t > bestTier) {
          bestTier = t;
          chosenId = bid;
        }
      });
    }

    achState.repBadgeId = chosenId;
    achState.repBadgeTier = chosenId ? effectiveOwnedTier(chosenId) : 0;

    if (typeof myUser !== 'undefined' && myUser) {
      myUser.repBadge = (achState.repBadgeId && achState.repBadgeTier >= 1)
        ? { id: achState.repBadgeId, tier: achState.repBadgeTier }
        : null;
    }

    syncNavQuizBadgeAlertDot();
  }

  function getProgressSummary() {
    let unlockedBadges = 0;
    let totalStars = 0;
    let totalEarnedXp = 0;
    const claimableBadgeIds = [];
    let totalPendingXp = 0;

    ACHIEVEMENT_BADGES.forEach((b) => {
      const earnedT = achState.tiers[b.id] || 0;
      const claimedT = achState.claimsLoaded ? Math.min(earnedT, getClaimedTier(b.id)) : earnedT;
      if (claimedT >= 1) {
        unlockedBadges += 1;
        totalStars += claimedT;
        totalEarnedXp += getBadgeCumulativeXp(claimedT);
      }
      if (achState.claimsLoaded && earnedT > claimedT) {
        claimableBadgeIds.push(b.id);
        totalPendingXp += getBadgeDeltaXp(claimedT, earnedT);
      }
    });
    return {
      unlockedBadges,
      totalBadges: ACHIEVEMENT_BADGES.length,
      totalStars,
      maxStars: ACHIEVEMENT_BADGES.length * 10,
      totalEarnedXp,
      maxPossibleXp: ACHIEVEMENT_BADGES.length * getBadgeCumulativeXp(10),
      claimableBadgeIds,
      claimableCount: claimableBadgeIds.length,
      totalPendingXp
    };
  }

  function getBadgeStepInfo(badgeId) {
    const meta = BADGE_MAP[badgeId];
    if (!meta) return null;
    const val = Math.max(0, Number(achState.metrics[badgeId]) || 0);
    const earnedTier = Math.max(0, Math.min(10, Number(achState.tiers[badgeId]) || calcBadgeTier(badgeId, val)));
    const claimedTier = achState.claimsLoaded ? Math.min(earnedTier, getClaimedTier(badgeId)) : earnedTier;
    const isClaimable = Boolean(achState.claimsLoaded && earnedTier > claimedTier);
    const nextClaimTier = isClaimable ? (claimedTier + 1) : 0;
    const nextClaimXp = isClaimable ? getBadgeTierStepXp(nextClaimTier) : 0;
    const pendingXp = isClaimable ? getBadgeDeltaXp(claimedTier, earnedTier) : 0;

    const tier = claimedTier;
    const isMax = (claimedTier >= 10);
    const progBaseTier = earnedTier;
    const isEarnedMax = (progBaseTier >= 10);
    const prevTarget = progBaseTier <= 0 ? 0 : meta.thresholds[progBaseTier - 1];
    const nextTarget = isEarnedMax ? meta.thresholds[9] : meta.thresholds[progBaseTier];
    let pct = 100;
    if (!isEarnedMax) {
      const span = Math.max(1, nextTarget - prevTarget);
      pct = Math.max(0, Math.min(100, Math.round((Math.max(0, val - prevTarget) / span) * 100)));
    }
    return {
      meta,
      val,
      tier,
      claimedTier,
      earnedTier,
      isClaimable,
      nextClaimTier,
      nextClaimMeta: isClaimable ? getTierMeta(nextClaimTier) : null,
      nextClaimXp,
      pendingXp,
      tierMeta: getTierMeta(tier),
      isMax,
      isEarnedMax,
      prevTarget,
      nextTarget,
      remain: isEarnedMax ? 0 : Math.max(0, nextTarget - val),
      pct: isClaimable ? 100 : pct
    };
  }

  // 아직 1개도 달성하지 못한 신규 학생에게 가장 달성하기 가까운 입문 배지를 안내용으로 반환
  function getClosestStarterBadgeId() {
    let bestId = 'vocab_scholar';
    let bestPct = -1;
    ACHIEVEMENT_BADGES.forEach((b) => {
      const info = getBadgeStepInfo(b.id);
      if (info && info.pct > bestPct) {
        bestPct = info.pct;
        bestId = b.id;
      }
    });
    return bestId;
  }

  // --------------------------------------------------------------------------
  // 2. 캐릭터 × 주간리그 10등급 프레임 하이브리드 배지 메달 렌더러
  // --------------------------------------------------------------------------
  function getCustomBadgeImageUrl(badgeId, tier) {
    if (!CUSTOM_BADGE_CONFIG.enabled) return '';
    if (CUSTOM_BADGE_CONFIG.mode === 'TIER_100') {
      const padT = String(Math.max(1, tier || 1)).padStart(2, '0');
      return `${CUSTOM_BADGE_CONFIG.basePath}ach_${badgeId}_${padT}.webp${ASSET_VER}`;
    }
    return `${CUSTOM_BADGE_CONFIG.basePath}ach_${badgeId}.webp${ASSET_VER}`;
  }

  function renderMascotBustSvg(badgeMeta, sizePx) {
    const eng = window.MadeVocaAvatar;
    if (!eng || typeof eng.renderRiggedFigureSvg !== 'function') {
      return `<div style="font-size:${Math.round(sizePx * 0.42)}px;font-weight:900;color:#3B82A6;">★</div>`;
    }
    if (typeof eng.injectStyles === 'function') eng.injectStyles();
    const p = badgeMeta.persona || { expr: 'expr_happy' };
    const figSvg = eng.renderRiggedFigureSvg(
      { hat: p.hat, outfit: p.outfit, expr: p.expr || 'expr_happy' },
      p.expr || 'expr_happy',
      { cssAnimate: false, studioIds: false }
    );
    return `<svg class="mv-ach-bust-svg" width="${sizePx}" height="${sizePx}" viewBox="16 -132 568 568" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${figSvg}</svg>`;
  }

  let customBadgesPreloaded = false;
  function preloadCustomBadgesOnce() {
    if (customBadgesPreloaded || !CUSTOM_BADGE_CONFIG.enabled) return;
    customBadgesPreloaded = true;
    const run = function () {
      ACHIEVEMENT_BADGES.forEach(function (b) {
        const img = new Image();
        img.decoding = 'async';
        img.src = getCustomBadgeImageUrl(b.id, 1);
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 1800 });
    } else {
      setTimeout(run, 320);
    }
  }

  function renderBadgeMedalHtml(badgeId, tierNum, sizePx, opts) {
    preloadCustomBadgesOnce();
    const badgeMeta = BADGE_MAP[badgeId] || ACHIEVEMENT_BADGES[0];
    const tier = Math.max(0, Math.min(10, Number(tierNum) || 0));
    const tMeta = getTierMeta(tier);
    const sz = Math.max(18, Number(sizePx) || 64);
    const o = opts || {};
    const isLocked = (tier <= 0);
    const customUrl = getCustomBadgeImageUrl(badgeMeta.id, tier);
    const useCustomCrest = Boolean(customUrl);
    const ringPad = useCustomCrest ? 0 : (sz <= 26 ? 2 : (sz <= 44 ? 2.5 : (sz <= 72 ? 3.5 : 4.5)));
    const innerSz = Math.max(12, Math.round(sz - ringPad * 2));

    const portraitHtml = useCustomCrest
      ? `<img src="${customUrl}" alt="${esc(badgeMeta.name)}" class="mv-ach-custom-img" decoding="async" onerror="this.style.display='none'; var p=this.closest('.mv-ach-medal'); if(p) p.classList.remove('custom-crest'); if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><div class="mv-ach-fallback-bust" style="display:none;width:100%;height:100%;align-items:center;justify-content:center;">${renderMascotBustSvg(badgeMeta, innerSz)}</div>`
      : renderMascotBustSvg(badgeMeta, innerSz);

    let sealHtml = '';
    if (o.showSeal !== false) {
      const sealSz = sz <= 26 ? 11 : (sz <= 44 ? 16 : (sz <= 72 ? 25 : 32));
      if (!isLocked && tMeta.asset) {
        sealHtml = `<img src="${LEAGUE_EMBLEM_BASE}${tMeta.asset}.webp${ASSET_VER}" alt="${esc(tMeta.name)}" class="mv-ach-tier-seal" style="width:${sealSz}px;height:${sealSz}px;" decoding="async">`;
      } else if (isLocked && sz >= 44) {
        sealHtml = `<span class="mv-ach-lock-seal" style="width:${sealSz - 3}px;height:${sealSz - 3}px;"><svg width="${Math.round(sealSz * 0.50)}" height="${Math.round(sealSz * 0.50)}" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>`;
      }
    }

    const highClass = tier >= 10 ? 'tier-master' : (tier >= 8 ? 'tier-diamond' : (tier >= 6 ? 'tier-gold' : ''));
    const crestClass = useCustomCrest ? 'custom-crest' : '';
    return `
      <div class="mv-ach-medal ${crestClass} ${isLocked ? 'locked' : 'unlocked'} ${highClass}" style="width:${sz}px;height:${sz}px;padding:${ringPad}px;--ach-r1:${tMeta.ring1};--ach-r2:${tMeta.ring2};--ach-bg1:${tMeta.bg1};--ach-bg2:${tMeta.bg2};--ach-glow:${tMeta.glow};">
        <div class="mv-ach-medal-core">
          ${portraitHtml}
        </div>
        ${sealHtml}
      </div>
    `;
  }

  // 주간리그 랭킹 행 & Top 3 포디움 대표 배지 렌더러 (글씨 없이 배지만 프로필과 동일한 크기로 캐릭터 왼쪽에 배치)
  function renderLeagueInlineBadge(repBadge, opts) {
    if (!repBadge || typeof repBadge !== 'object') return '';
    const bid = String(repBadge.id || '').trim();
    const tier = Math.max(0, Math.min(10, Number(repBadge.tier) || 0));
    if (!bid || !BADGE_MAP[bid] || tier < 1) return '';

    const bMeta = BADGE_MAP[bid];
    const tMeta = getTierMeta(tier);
    const o = opts || {};
    const titleTip = `${esc(bMeta.name)} · ${tier}단계 (${esc(tMeta.name)})`;

    const clickAttr = o.allowParentClick
      ? ''
      : (o.isMe
        ? `onclick="event.stopPropagation(); window.openAchievementHall('${bid}');"`
        : `onclick="event.stopPropagation(); if(typeof showToast==='function') showToast('🏅 ${esc(bMeta.name)} · ${tier}단계 (${esc(tMeta.name)})');"`);

    if (o.podium) {
      const podSz = Math.max(36, Number(o.size) || 46);
      return `
        <div class="podium-rep-badge" ${clickAttr} title="${titleTip}">
          ${renderBadgeMedalHtml(bid, tier, podSz, { showSeal: true })}
        </div>
      `;
    }

    const rowSz = Math.max(32, Number(o.size) || 38);
    return `
      <div class="league-member-rep-badge" ${clickAttr} title="${titleTip}">
        ${renderBadgeMedalHtml(bid, tier, rowSz, { showSeal: true })}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 3. 스타일 & 전체 화면 [성취 배지 전당] + [10단계 상세 로드맵 시트] DOM 주입
  // --------------------------------------------------------------------------
  function injectAchievementStylesAndDomOnce() {
    if (document.getElementById('mvAchievementsV40Style')) return;

    const st = document.createElement('style');
    st.id = 'mvAchievementsV40Style';
    st.textContent = `
      /* 캐릭터 × 리그 10등급 메달 공통 */
      .mv-ach-medal {
        position: relative;
        border-radius: 50%;
        background: linear-gradient(145deg, var(--ach-r1, #CBD5E1) 0%, var(--ach-r2, #64748B) 100%);
        box-shadow: 0 4px 14px var(--ach-glow, rgba(15, 23, 42, 0.08));
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        user-select: none;
      }
      .mv-ach-medal.tier-gold {
        box-shadow: 0 5px 16px rgba(234, 179, 8, 0.34), inset 0 1px 2px rgba(255, 255, 255, 0.8);
      }
      .mv-ach-medal.tier-diamond {
        box-shadow: 0 5px 18px rgba(56, 189, 248, 0.38), inset 0 1px 2px rgba(255, 255, 255, 0.85);
      }
      @keyframes mvMasterMedalPulse {
        0%, 100% { box-shadow: 0 5px 18px rgba(168, 85, 247, 0.42); }
        50%      { box-shadow: 0 6px 24px rgba(168, 85, 247, 0.68); }
      }
      .mv-ach-medal.tier-master {
        animation: mvMasterMedalPulse 2.2s ease-in-out infinite;
      }
      .mv-ach-medal-core {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        background: radial-gradient(circle at 50% 34%, var(--ach-bg1, #FFFFFF) 0%, var(--ach-bg2, #F1F5F9) 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: inset 0 0 0 1.2px rgba(255, 255, 255, 0.82);
      }
      .mv-ach-medal.locked .mv-ach-medal-core {
        filter: grayscale(0.92) contrast(0.92);
        opacity: 0.62;
      }
      .mv-ach-bust-svg, .mv-ach-custom-img {
        width: 100%;
        height: 100%;
        display: block;
        object-fit: contain;
      }
      /* [v42] 전용 입체 엠블럼 원화(방패·부채·날개 시계·로코코 액자 등) 외곽선 무손실 렌더링 + 리그 등급 오라 */
      .mv-ach-medal.custom-crest {
        border-radius: 0 !important;
        background: transparent !important;
        box-shadow: none !important;
        animation: none !important;
        overflow: visible !important;
      }
      .mv-ach-medal.custom-crest.unlocked::before {
        content: "";
        position: absolute;
        inset: -8%;
        border-radius: 50%;
        background: radial-gradient(circle, var(--ach-bg2, rgba(59, 130, 166, 0.22)) 0%, transparent 70%);
        opacity: 0.78;
        z-index: 0;
        pointer-events: none;
      }
      .mv-ach-medal.custom-crest .mv-ach-medal-core {
        position: relative;
        z-index: 1;
        border-radius: 0 !important;
        overflow: visible !important;
        background: transparent !important;
        box-shadow: none !important;
      }
      .mv-ach-medal.custom-crest.unlocked .mv-ach-custom-img {
        filter: drop-shadow(0 4px 10px var(--ach-glow, rgba(15, 23, 42, 0.18)));
        transition: transform 0.18s ease, filter 0.18s ease;
      }
      .mv-ach-medal.custom-crest.tier-gold .mv-ach-custom-img {
        filter: drop-shadow(0 5px 14px rgba(234, 179, 8, 0.44));
      }
      .mv-ach-medal.custom-crest.tier-diamond .mv-ach-custom-img {
        filter: drop-shadow(0 5px 15px rgba(56, 189, 248, 0.48));
      }
      @keyframes mvMasterCrestPulse {
        0%, 100% { filter: drop-shadow(0 5px 14px rgba(168, 85, 247, 0.46)); }
        50%      { filter: drop-shadow(0 6px 22px rgba(168, 85, 247, 0.78)); }
      }
      .mv-ach-medal.custom-crest.tier-master .mv-ach-custom-img {
        animation: mvMasterCrestPulse 2.2s ease-in-out infinite;
      }
      .mv-ach-medal.custom-crest.locked .mv-ach-medal-core {
        filter: grayscale(0.93) contrast(0.94) brightness(0.97);
        opacity: 0.54;
      }
      .mv-ach-medal.custom-crest .mv-ach-tier-seal,
      .mv-ach-medal.custom-crest .mv-ach-lock-seal {
        z-index: 2;
        right: -2px;
        bottom: -2px;
      }
      .mv-ach-tier-seal {
        position: absolute;
        right: -3px;
        bottom: -3px;
        object-fit: contain;
        filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.25));
        pointer-events: none;
      }
      .mv-ach-lock-seal {
        position: absolute;
        right: -2px;
        bottom: -2px;
        border-radius: 50%;
        background: #FFFFFF;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.14);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* 활동·기록 탭: 단일 대표 성취 배지 쇼케이스 카드 */
      #badgeCollection.mv-rep-showcase-host {
        display: block !important;
        margin-bottom: 20px !important;
      }
      .mv-badge-open-hall-link {
        border: none;
        background: none;
        padding: 4px 2px;
        font-size: 12.5px;
        font-weight: 800;
        color: var(--primary, #3B82A6);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 3px;
      }
      .mv-rep-badge-card {
        width: 100%;
        border: none;
        text-align: left;
        background: var(--surface, #FFFFFF);
        border-radius: 20px;
        padding: 16px 16px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25, 31, 40, 0.04));
        display: flex;
        align-items: center;
        gap: 14px;
        cursor: pointer;
        transition: transform 0.14s ease, box-shadow 0.16s ease;
      }
      .mv-rep-badge-card:active {
        transform: scale(0.985);
      }
      .mv-rep-badge-info {
        flex: 1;
        min-width: 0;
      }
      .mv-rep-chip-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 4px;
      }
      .mv-rep-tag-primary {
        font-size: 10.5px;
        font-weight: 800;
        padding: 2px 7px;
        border-radius: 99px;
        background: var(--primary-soft, #EBF3F7);
        color: var(--primary-dark, #2C6786);
      }
      .mv-rep-tag-tier {
        font-size: 10.5px;
        font-weight: 800;
        padding: 2px 8px;
        border-radius: 99px;
      }
      .mv-rep-title-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .mv-rep-badge-name {
        font-size: 16px;
        font-weight: 800;
        color: var(--text-main, #191F28);
        letter-spacing: -0.02em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .mv-rep-chevron {
        font-size: 18px;
        font-weight: 800;
        color: var(--text-muted, #94A3B8);
        flex-shrink: 0;
      }
      .mv-rep-prog-meta {
        font-size: 11.5px;
        font-weight: 700;
        color: var(--text-sub, #64748B);
        margin-top: 3px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
      }
      .mv-rep-prog-bar {
        width: 100%;
        height: 6.5px;
        border-radius: 99px;
        background: var(--surface-muted, #F3F1EC);
        overflow: hidden;
        margin-top: 7px;
      }
      .mv-rep-prog-fill {
        height: 100%;
        border-radius: 99px;
        background: linear-gradient(90deg, var(--primary, #3B82A6) 0%, #38BDF8 100%);
        transition: width 0.35s ease;
      }

      /* 주간리그 랭킹 행 & 포디움 인라인 대표 배지 칩 */
      .mv-league-rep-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px 2px 3px;
        border-radius: 99px;
        background: var(--chip-bg, #EEF5F9);
        color: var(--chip-txt, #2C6786);
        font-size: 10.5px;
        font-weight: 800;
        line-height: 1.2;
        cursor: pointer;
        max-width: 155px;
        vertical-align: middle;
      }
      .mv-league-rep-chip-txt {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .mv-league-podium-ach {
        position: relative;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px 2px 3px;
        margin-bottom: 4px;
        border-radius: 99px;
        background: rgba(15, 23, 42, 0.62);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #F8FAFC;
        font-size: 9.5px;
        font-weight: 800;
        max-width: 112px;
      }
      .mv-league-podium-ach span {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* 전체 화면 [성취 배지 전당] 모달 */
      body.mv-ach-hall-open .app-container,
      body.mv-ach-hall-open #bottomTabBar,
      body.mv-ach-hall-open .bottom-tab-bar {
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      .mv-ach-hall-fullscreen {
        position: fixed;
        inset: 0;
        z-index: 640 !important;
        background: var(--bg-app, #FAF9F6);
        display: none;
        justify-content: center;
        align-items: stretch;
      }
      .mv-ach-hall-fullscreen.open {
        display: flex;
      }
      .mv-ach-hall-shell {
        width: 100%;
        max-width: 480px;
        height: 100vh;
        height: 100dvh;
        background: var(--bg-app, #FAF9F6);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .mv-ach-hall-topbar {
        padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 10px;
        background: var(--bg-app, #FAF9F6);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      }
      .mv-ach-back-btn {
        border: none;
        background: var(--surface, #FFFFFF);
        box-shadow: var(--shadow-card, 0 4px 16px rgba(25, 31, 40, 0.05));
        color: var(--text-main, #191F28);
        border-radius: 99px;
        padding: 7px 13px;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .mv-ach-star-total-pill {
        background: var(--surface, #FFFFFF);
        box-shadow: var(--shadow-card, 0 4px 16px rgba(25, 31, 40, 0.05));
        border-radius: 99px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 800;
        color: var(--primary-dark, #2C6786);
      }
      .mv-ach-hall-body {
        flex: 1;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        padding: 6px 16px calc(28px + env(safe-area-inset-bottom, 0px));
      }
      .mv-ach-hero-spotlight {
        background: var(--surface, #FFFFFF);
        border-radius: 22px;
        padding: 18px 16px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25, 31, 40, 0.04));
        display: flex;
        align-items: center;
        gap: 15px;
        margin-bottom: 14px;
      }
      .mv-ach-filter-bar {
        display: flex;
        gap: 6px;
        margin-bottom: 12px;
      }
      .mv-ach-filter-chip {
        border: none;
        border-radius: 99px;
        padding: 7px 13px;
        font-size: 12px;
        font-weight: 800;
        background: var(--surface-muted, #F3F1EC);
        color: var(--text-sub, #64748B);
        cursor: pointer;
      }
      .mv-ach-filter-chip.active {
        background: var(--text-main, #191F28);
        color: #FFFFFF;
      }
      .mv-ach-hall-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
      }
      .mv-ach-item-card {
        position: relative;
        background: var(--surface, #FFFFFF);
        border-radius: 18px;
        padding: 14px 12px 13px;
        box-shadow: var(--shadow-card, 0 4px 18px rgba(25, 31, 40, 0.035));
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        cursor: pointer;
        border: 1.8px solid transparent;
        transition: transform 0.13s ease, border-color 0.15s ease;
      }
      .mv-ach-item-card:active {
        transform: scale(0.975);
      }
      .mv-ach-item-card.is-rep {
        border-color: var(--primary, #3B82A6);
        background: linear-gradient(180deg, #F4F9FC 0%, #FFFFFF 55%);
      }
      .mv-ach-item-card.is-locked {
        background: #F6F5F0;
      }
      .mv-ach-card-top-tag {
        position: absolute;
        top: 9px;
        right: 9px;
        font-size: 9.5px;
        font-weight: 800;
        padding: 2px 6px;
        border-radius: 99px;
      }
      .mv-ach-card-top-tag.rep {
        background: var(--primary, #3B82A6);
        color: #FFFFFF;
      }
      .mv-ach-card-name {
        font-size: 13.5px;
        font-weight: 800;
        color: var(--text-main, #191F28);
        margin-top: 9px;
      }
      .mv-ach-card-tier-txt {
        font-size: 11px;
        font-weight: 800;
        margin-top: 2px;
      }
      .mv-ach-card-stat {
        font-size: 11px;
        font-weight: 700;
        color: var(--text-sub, #64748B);
        margin-top: 6px;
      }
      .mv-ach-card-bar {
        width: 100%;
        height: 5.5px;
        border-radius: 99px;
        background: rgba(25, 31, 40, 0.07);
        overflow: hidden;
        margin-top: 5px;
      }
      .mv-ach-card-bar-fill {
        height: 100%;
        border-radius: 99px;
        background: var(--primary, #3B82A6);
      }

      /* 10단계 상세 로드맵 바텀시트 */
      #mvAchievementDetailModal {
        z-index: 690 !important;
      }
      .mv-ach-ladder-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 250px;
        overflow-y: auto;
        margin: 12px 0 14px;
        padding-right: 2px;
      }
      .mv-ach-ladder-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 12px;
        border-radius: 12px;
        background: var(--surface-muted, #F3F1EC);
        font-size: 12px;
      }
      .mv-ach-ladder-row.done {
        background: #ECFDF5;
        color: #065F46;
      }
      .mv-ach-ladder-row.next {
        background: var(--primary-soft, #EBF3F7);
        box-shadow: inset 0 0 0 1.5px rgba(59, 130, 166, 0.45);
      }
      .mv-ach-ladder-row.claimable {
        background: linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%);
        color: #92400E;
        box-shadow: inset 0 0 0 1.6px #F59E0B;
        cursor: pointer;
        animation: mvClaimPulseGlow 1.8s ease-in-out infinite;
      }

      /* [v53] 수동 배지 획득 대기(Claimable) 하이라이트 & 하단 탭 알림 도트 */
      @keyframes mvClaimPulseGlow {
        0%, 100% { box-shadow: 0 4px 18px rgba(245, 158, 11, 0.18), inset 0 0 0 1.8px #F59E0B; }
        50%      { box-shadow: 0 6px 26px rgba(245, 158, 11, 0.38), inset 0 0 0 2.2px #D97706; }
      }
      @keyframes mvMedalFloatReady {
        0%, 100% { transform: translateY(0) scale(1); }
        50%      { transform: translateY(-4px) scale(1.04); }
      }
      .mv-nav-ach-claim-dot {
        position: absolute;
        top: 6px;
        right: calc(50% - 15px);
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #F59E0B;
        box-shadow: 0 0 0 2px #FFFFFF, 0 0 8px rgba(245, 158, 11, 0.7);
        pointer-events: none;
      }
      .mv-badge-open-hall-link.has-claim {
        background: #FEF3C7;
        color: #B45309;
        padding: 4px 10px;
        border-radius: 99px;
      }
      .mv-rep-badge-card.is-claimable {
        background: linear-gradient(135deg, #FFFDF7 0%, #FEF9E7 100%);
        animation: mvClaimPulseGlow 1.9s ease-in-out infinite;
      }
      .mv-rep-badge-card.is-claimable .mv-ach-medal,
      .mv-ach-item-card.is-claimable .mv-ach-medal {
        animation: mvMedalFloatReady 1.7s ease-in-out infinite;
      }
      .mv-rep-tag-claim {
        font-size: 10.5px;
        font-weight: 900;
        padding: 2.5px 8px;
        border-radius: 99px;
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
        color: #FFFFFF;
      }
      .mv-rep-claim-cta-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
        color: #FFFFFF;
        font-size: 12px;
        font-weight: 900;
        padding: 6px 12px;
        border-radius: 99px;
        box-shadow: 0 4px 12px rgba(217, 119, 6, 0.28);
        white-space: nowrap;
        flex-shrink: 0;
      }
      .mv-ach-filter-chip.claim-chip {
        background: #FEF3C7;
        color: #B45309;
      }
      .mv-ach-filter-chip.claim-chip.active {
        background: #D97706;
        color: #FFFFFF;
      }
      .mv-ach-item-card.is-claimable {
        background: linear-gradient(180deg, #FFFDF5 0%, #FFFBEB 100%);
        border-color: #F59E0B;
        animation: mvClaimPulseGlow 1.9s ease-in-out infinite;
      }
      .mv-ach-card-top-tag.claim {
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
        color: #FFFFFF;
      }
      .mv-ach-card-claim-btn {
        margin-top: 8px;
        width: 100%;
        border: none;
        border-radius: 11px;
        padding: 8px 8px;
        font-size: 11.5px;
        font-weight: 900;
        color: #FFFFFF;
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
        box-shadow: 0 4px 12px rgba(217, 119, 6, 0.28);
        cursor: pointer;
        transition: transform 0.12s ease;
      }
      .mv-ach-card-claim-btn:active {
        transform: scale(0.95);
      }
      .mv-btn-claim-detail-gold {
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%) !important;
        color: #FFFFFF !important;
        font-weight: 900 !important;
        box-shadow: 0 6px 18px rgba(217, 119, 6, 0.32) !important;
      }

      /* [v53] "새로운 배지 획득!" 풀스크린 3D 등장 축하 애니메이션 오버레이 */
      #mvAchClaimCelebOverlay {
        position: fixed;
        inset: 0;
        z-index: 760 !important;
        background: rgba(15, 23, 42, 0.78);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      #mvAchClaimCelebOverlay.open {
        display: flex;
        animation: mvCelebOverlayFade 0.22s ease-out;
      }
      @keyframes mvCelebOverlayFade {
        from { opacity: 0; }
        to   { opacity: 1; }
      }
      @keyframes mvCelebCardPop {
        0%   { opacity: 0; transform: scale(0.84) translateY(18px); }
        65%  { opacity: 1; transform: scale(1.03) translateY(-3px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      @keyframes mvCelebMedal3DPop {
        0%   { opacity: 0; transform: perspective(600px) scale(0.18) rotateY(-155deg); }
        58%  { opacity: 1; transform: perspective(600px) scale(1.18) rotateY(14deg); }
        80%  { transform: perspective(600px) scale(0.95) rotateY(-5deg); }
        100% { opacity: 1; transform: perspective(600px) scale(1) rotateY(0deg); }
      }
      @keyframes mvCelebRaysSpin {
        from { transform: translate(-50%, -50%) rotate(0deg); }
        to   { transform: translate(-50%, -50%) rotate(360deg); }
      }
      @keyframes mvCelebShockwave {
        0%   { transform: translate(-50%, -50%) scale(0.45); opacity: 0.95; }
        100% { transform: translate(-50%, -50%) scale(1.95); opacity: 0; }
      }
      @keyframes mvCelebSparkBurst {
        0%   { transform: translate(-50%, -50%) rotate(var(--ang)) translateY(0) scale(0.4); opacity: 0; }
        25%  { opacity: 1; }
        100% { transform: translate(-50%, -50%) rotate(var(--ang)) translateY(-96px) scale(1.1); opacity: 0; }
      }
      .mv-celeb-card {
        position: relative;
        width: 100%;
        max-width: 344px;
        background: linear-gradient(180deg, #1E293B 0%, #0F172A 100%);
        border: 1.5px solid rgba(253, 224, 71, 0.35);
        border-radius: 28px;
        padding: 28px 22px 22px;
        text-align: center;
        color: #FFFFFF;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 0 40px rgba(245, 158, 11, 0.22);
        overflow: hidden;
        animation: mvCelebCardPop 0.38s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mv-celeb-tier-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11.5px;
        font-weight: 900;
        padding: 4.5px 12px;
        border-radius: 99px;
        background: rgba(254, 243, 199, 0.16);
        border: 1px solid rgba(253, 224, 71, 0.45);
        color: #FDE047;
        margin-bottom: 10px;
      }
      .mv-celeb-headline {
        font-size: 24px;
        font-weight: 900;
        letter-spacing: -0.03em;
        background: linear-gradient(135deg, #FFFFFF 0%, #FEF08A 55%, #F59E0B 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        margin: 0 0 16px;
      }
      .mv-celeb-stage {
        position: relative;
        width: 168px;
        height: 168px;
        margin: 0 auto 14px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .mv-celeb-sunburst {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 220px;
        height: 220px;
        border-radius: 50%;
        background: conic-gradient(
          from 0deg,
          transparent 0deg 18deg,
          rgba(253, 224, 71, 0.20) 18deg 36deg,
          transparent 36deg 54deg,
          rgba(56, 189, 248, 0.16) 54deg 72deg,
          transparent 72deg 90deg,
          rgba(253, 224, 71, 0.20) 90deg 108deg,
          transparent 108deg 126deg,
          rgba(56, 189, 248, 0.16) 126deg 144deg,
          transparent 144deg 162deg,
          rgba(253, 224, 71, 0.20) 162deg 180deg,
          transparent 180deg 198deg,
          rgba(56, 189, 248, 0.16) 198deg 216deg,
          transparent 216deg 234deg,
          rgba(253, 224, 71, 0.20) 234deg 252deg,
          transparent 252deg 270deg,
          rgba(56, 189, 248, 0.16) 270deg 288deg,
          transparent 288deg 306deg,
          rgba(253, 224, 71, 0.20) 306deg 324deg,
          transparent 324deg 342deg,
          rgba(56, 189, 248, 0.16) 342deg 360deg
        );
        mask-image: radial-gradient(circle, rgba(0,0,0,1) 24%, rgba(0,0,0,0) 70%);
        -webkit-mask-image: radial-gradient(circle, rgba(0,0,0,1) 24%, rgba(0,0,0,0) 70%);
        animation: mvCelebRaysSpin 11s linear infinite;
        pointer-events: none;
      }
      .mv-celeb-shockwave {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 118px;
        height: 118px;
        border-radius: 50%;
        border: 3px solid #FDE047;
        pointer-events: none;
        animation: mvCelebShockwave 0.78s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .mv-celeb-spark {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 7px;
        height: 14px;
        border-radius: 99px;
        background: #FDE047;
        pointer-events: none;
        animation: mvCelebSparkBurst 0.82s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .mv-celeb-medal-wrap {
        position: relative;
        z-index: 2;
        animation: mvCelebMedal3DPop 0.68s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .mv-celeb-badge-name {
        font-size: 19px;
        font-weight: 900;
        color: #FFFFFF;
        margin-bottom: 3px;
      }
      .mv-celeb-badge-sub {
        font-size: 12.5px;
        font-weight: 600;
        color: #94A3B8;
        margin-bottom: 15px;
      }
      .mv-celeb-xp-box {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.24) 0%, rgba(217, 119, 6, 0.34) 100%);
        border: 1.5px solid #F59E0B;
        border-radius: 16px;
        padding: 10px 20px;
        margin-bottom: 18px;
        box-shadow: 0 6px 20px rgba(245, 158, 11, 0.24);
      }
      .mv-celeb-xp-val {
        font-size: 21px;
        font-weight: 900;
        color: #FDE047;
        letter-spacing: -0.02em;
      }
      .mv-celeb-xp-lbl {
        font-size: 12px;
        font-weight: 800;
        color: #FEF3C7;
      }
      .mv-celeb-btn-row {
        display: flex;
        gap: 8px;
      }
      .mv-celeb-btn {
        flex: 1;
        border: none;
        border-radius: 14px;
        padding: 13px 12px;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        transition: transform 0.12s ease;
      }
      .mv-celeb-btn:active {
        transform: scale(0.97);
      }
      .mv-celeb-btn.ghost {
        background: rgba(255, 255, 255, 0.11);
        color: #E2E8F0;
      }
      .mv-celeb-btn.primary {
        background: linear-gradient(135deg, #3B82A6 0%, #2C6786 100%);
        color: #FFFFFF;
        box-shadow: 0 6px 18px rgba(59, 130, 166, 0.35);
      }
      .mv-celeb-btn.gold {
        background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%);
        color: #FFFFFF;
        box-shadow: 0 6px 18px rgba(217, 119, 6, 0.38);
      }
    `;
    document.head.appendChild(st);

    // 전체 화면 [성취 배지 전당] 오버레이
    const hall = document.createElement('div');
    hall.id = 'mvAchievementHallModal';
    hall.className = 'mv-ach-hall-fullscreen';
    hall.innerHTML = `
      <div class="mv-ach-hall-shell">
        <div class="mv-ach-hall-topbar">
          <button type="button" class="mv-ach-back-btn" onclick="closeAchievementHall()">
            <span>←</span><span>성취 배지 전당</span>
          </button>
          <div class="mv-ach-star-total-pill" id="mvAchHallStarTotal">★ 0 / 100 단계</div>
        </div>
        <div class="mv-ach-hall-body">
          <div id="mvAchHallHeroHost"></div>
          <div class="mv-ach-filter-bar" style="overflow-x:auto;">
            <button type="button" class="mv-ach-filter-chip active" id="mvAchFilter_ALL" onclick="setAchievementHallFilter('ALL')">전체 10종</button>
            <button type="button" class="mv-ach-filter-chip claim-chip" id="mvAchFilter_CLAIMABLE" style="display:none;" onclick="setAchievementHallFilter('CLAIMABLE')">보상 대기</button>
            <button type="button" class="mv-ach-filter-chip" id="mvAchFilter_UNLOCKED" onclick="setAchievementHallFilter('UNLOCKED')">획득 배지</button>
            <button type="button" class="mv-ach-filter-chip" id="mvAchFilter_LOCKED" onclick="setAchievementHallFilter('LOCKED')">도전 중</button>
          </div>
          <div class="mv-ach-hall-grid" id="mvAchHallGridHost"></div>
        </div>
      </div>
    `;
    document.body.appendChild(hall);

    // 개별 배지 10단계 로드맵 & 대표 배지 등록 바텀시트
    const detailModal = document.createElement('div');
    detailModal.id = 'mvAchievementDetailModal';
    detailModal.className = 'modal-overlay';
    detailModal.onclick = function (e) {
      if (e.target === detailModal) detailModal.classList.remove('open');
    };
    detailModal.innerHTML = `
      <div class="bottom-sheet" id="mvAchDetailSheetBody"></div>
    `;
    document.body.appendChild(detailModal);

    // "새로운 배지 획득!" 3D 애니메이션 · 진동 축하 오버레이
    const celebOv = document.createElement('div');
    celebOv.id = 'mvAchClaimCelebOverlay';
    celebOv.onclick = function (e) {
      if (e.target === celebOv && (Date.now() - achState.celebOpenedAt > 480)) {
        window.closeAchievementClaimCeleb();
      }
    };
    document.body.appendChild(celebOv);
  }

  // --------------------------------------------------------------------------
  // 4. 활동·기록 탭 단일 대표 배지 카드 & 전체 화면 전당 렌더링
  // --------------------------------------------------------------------------
  function renderQuizTabRepresentativeCard() {
    injectAchievementStylesAndDomOnce();
    const host = document.getElementById('badgeCollection');
    if (!host) return;
    host.classList.add('mv-rep-showcase-host');

    const summary = getProgressSummary();
    const hasClaimable = (summary.claimableCount > 0);

    // 헤더 우측: 미수령 배지가 있으면 황금 알림 칩 표시
    const headerEl = host.previousElementSibling;
    if (headerEl) {
      headerEl.className = 'mv-badge-header';
      headerEl.removeAttribute('style');
      headerEl.innerHTML = `
        <span style="font-size:15px; font-weight:800; color:var(--text-main);">대표 성취 배지</span>
        <button type="button" id="mvBadgeCountMeta" class="mv-badge-open-hall-link ${hasClaimable ? 'has-claim' : ''}" onclick="openAchievementHall()">
          ${hasClaimable ? `🎁 새 배지 ${summary.claimableCount}개 · 전체 보기 ›` : `달성 ${summary.unlockedBadges}/${summary.totalBadges} · 전체 보기 ›`}
        </button>
      `;
    }

    // 1순위: 새로 달성하여 수령 대기 중인 배지가 있으면 카드 자체가 '배지 획득 버튼'으로 황금빛 변신!
    if (hasClaimable) {
      const priorityClaimId = (achState.repBadgeId && summary.claimableBadgeIds.includes(achState.repBadgeId))
        ? achState.repBadgeId
        : summary.claimableBadgeIds[0];
      const cInfo = getBadgeStepInfo(priorityClaimId);
      if (cInfo && cInfo.isClaimable) {
        const moreNote = summary.claimableCount > 1 ? ` 외 ${summary.claimableCount - 1}개 대기` : '';
        host.innerHTML = `
          <button type="button" class="mv-rep-badge-card is-claimable" onclick="claimAchievementBadge('${cInfo.meta.id}')">
            ${renderBadgeMedalHtml(cInfo.meta.id, cInfo.nextClaimTier, 68)}
            <div class="mv-rep-badge-info">
              <div class="mv-rep-chip-row">
                <span class="mv-rep-tag-claim">✨ 새로운 배지 달성!</span>
                <span class="mv-rep-tag-tier" style="background:${cInfo.nextClaimMeta.pillBg};color:${cInfo.nextClaimMeta.text};">
                  ${cInfo.nextClaimTier}단계 · ${esc(cInfo.nextClaimMeta.name)}
                </span>
              </div>
              <div class="mv-rep-title-row" style="margin-top:3px;">
                <span class="mv-rep-badge-name">${esc(cInfo.meta.name)}${esc(moreNote)}</span>
                <span class="mv-rep-claim-cta-pill">배지 획득 +${cInfo.nextClaimXp} XP</span>
              </div>
              <div class="mv-rep-prog-meta" style="margin-top:5px;">
                <span style="color:#B45309; font-weight:800;">배지를 누르면 진동·축하 연출과 함께 XP가 지급됩니다!</span>
              </div>
            </div>
          </button>
        `;
        return;
      }
    }

    const hasRep = Boolean(achState.repBadgeId && achState.repBadgeTier >= 1 && BADGE_MAP[achState.repBadgeId]);
    const targetId = hasRep ? achState.repBadgeId : getClosestStarterBadgeId();
    const info = getBadgeStepInfo(targetId);
    if (!info) return;

    if (hasRep) {
      const nextHint = info.isMax
        ? '10단계 마스터 최고 등급 달성! (+100 XP 획득)'
        : `다음 ${info.tier + 1}단계(${getTierMeta(info.tier + 1).name} · +${getBadgeTierStepXp(info.tier + 1)} XP)까지 ${fmtNum(info.remain)}${info.meta.unit}`;

      host.innerHTML = `
        <button type="button" class="mv-rep-badge-card" onclick="openAchievementHall()">
          ${renderBadgeMedalHtml(info.meta.id, info.tier, 68)}
          <div class="mv-rep-badge-info">
            <div class="mv-rep-chip-row">
              <span class="mv-rep-tag-primary">대표 장착 중</span>
              <span class="mv-rep-tag-tier" style="background:${info.tierMeta.pillBg};color:${info.tierMeta.text};">
                ${info.tier}단계 · ${esc(info.tierMeta.name)}
              </span>
            </div>
            <div class="mv-rep-title-row">
              <span class="mv-rep-badge-name">${esc(info.meta.name)}</span>
              <span class="mv-rep-chevron">›</span>
            </div>
            <div class="mv-rep-prog-meta">
              <span>${esc(nextHint)}</span>
              <strong>${fmtNum(info.val)} / ${fmtNum(info.nextTarget)}${esc(info.meta.unit)}</strong>
            </div>
            <div class="mv-rep-prog-bar">
              <div class="mv-rep-prog-fill" style="width:${info.pct}%;"></div>
            </div>
          </div>
        </button>
      `;
    } else {
      host.innerHTML = `
        <button type="button" class="mv-rep-badge-card" onclick="openAchievementHall()">
          ${renderBadgeMedalHtml(info.meta.id, 0, 64)}
          <div class="mv-rep-badge-info">
            <div class="mv-rep-chip-row">
              <span class="mv-rep-tag-primary">첫 대표 배지 도전</span>
            </div>
            <div class="mv-rep-title-row">
              <span class="mv-rep-badge-name">${esc(info.meta.name)}</span>
              <span class="mv-rep-chevron">›</span>
            </div>
            <div class="mv-rep-prog-meta">
              <span>1단계(루키 · +10 XP)까지 ${fmtNum(info.remain)}${esc(info.meta.unit)} 남음</span>
              <strong>${fmtNum(info.val)} / ${fmtNum(info.nextTarget)}${esc(info.meta.unit)}</strong>
            </div>
            <div class="mv-rep-prog-bar">
              <div class="mv-rep-prog-fill" style="width:${info.pct}%;"></div>
            </div>
          </div>
        </button>
      `;
    }
  }

  function renderAchievementHallView() {
    injectAchievementStylesAndDomOnce();
    const heroHost = document.getElementById('mvAchHallHeroHost');
    const gridHost = document.getElementById('mvAchHallGridHost');
    const starPill = document.getElementById('mvAchHallStarTotal');
    if (!heroHost || !gridHost) return;

    const summary = getProgressSummary();
    if (starPill) {
      starPill.innerText = `★ ${summary.totalStars}/${summary.maxStars} · +${fmtNum(summary.totalEarnedXp)} XP`;
    }

    const claimFilterBtn = document.getElementById('mvAchFilter_CLAIMABLE');
    if (claimFilterBtn) {
      if (summary.claimableCount > 0) {
        claimFilterBtn.style.display = 'inline-block';
        claimFilterBtn.innerText = `🎁 보상 대기 ${summary.claimableCount}`;
      } else {
        claimFilterBtn.style.display = 'none';
        if (achState.hallFilter === 'CLAIMABLE') achState.hallFilter = 'ALL';
      }
    }

    ['ALL', 'CLAIMABLE', 'UNLOCKED', 'LOCKED'].forEach((k) => {
      const btn = document.getElementById('mvAchFilter_' + k);
      if (btn) btn.classList.toggle('active', achState.hallFilter === k);
    });

    const hasRep = Boolean(achState.repBadgeId && achState.repBadgeTier >= 1 && BADGE_MAP[achState.repBadgeId]);
    if (summary.claimableCount > 0) {
      const firstCid = summary.claimableBadgeIds[0];
      const cInfo = getBadgeStepInfo(firstCid);
      heroHost.innerHTML = `
        <div class="mv-ach-hero-spotlight" onclick="claimAchievementBadge('${cInfo.meta.id}')" style="cursor:pointer; background:linear-gradient(135deg, #FFFDF5 0%, #FEF3C7 100%); box-shadow:inset 0 0 0 1.8px #F59E0B, 0 6px 22px rgba(245,158,11,0.18);">
          ${renderBadgeMedalHtml(cInfo.meta.id, cInfo.nextClaimTier, 80)}
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
              <span class="mv-rep-tag-claim">🎁 미수령 배지 ${summary.claimableCount}개</span>
              <span style="font-size:11px; font-weight:900; color:#B45309;">대기 보상 총 +${fmtNum(summary.totalPendingXp)} XP</span>
            </div>
            <div style="font-size:16.5px; font-weight:900; color:var(--text-main);">${esc(cInfo.meta.name)} · ${cInfo.nextClaimTier}단계(${esc(cInfo.nextClaimMeta.name)})</div>
            <div style="font-size:12px; font-weight:800; color:#B45309; margin-top:4px;">여기를 누르거나 아래 황금 배지 버튼을 눌러 +${cInfo.nextClaimXp} XP를 받으세요!</div>
          </div>
        </div>
      `;
    } else if (hasRep) {
      const repInfo = getBadgeStepInfo(achState.repBadgeId);
      const badgeEarnedXp = getBadgeCumulativeXp(repInfo.tier);
      const nextStepXp = getBadgeTierStepXp(repInfo.tier + 1);
      const nextLabel = repInfo.isMax
        ? '10단계 마스터 완성 (+100 XP · 누적 +550 XP ✓)'
        : `${fmtNum(repInfo.val)} / ${fmtNum(repInfo.nextTarget)}${repInfo.meta.unit} · 다음 달성 시 +${nextStepXp} XP`;
      heroHost.innerHTML = `
        <div class="mv-ach-hero-spotlight" onclick="openAchievementBadgeDetail('${repInfo.meta.id}')" style="cursor:pointer;">
          ${renderBadgeMedalHtml(repInfo.meta.id, repInfo.tier, 82)}
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
              <span class="mv-rep-tag-primary">대표 배지</span>
              <span class="mv-rep-tag-tier" style="background:${repInfo.tierMeta.pillBg};color:${repInfo.tierMeta.text};">
                ${repInfo.tier}단계 · 누적 +${fmtNum(badgeEarnedXp)} XP
              </span>
            </div>
            <div style="font-size:17px; font-weight:800; color:var(--text-main);">${esc(repInfo.meta.name)}</div>
            <div style="font-size:11.5px; font-weight:700; color:var(--primary-dark); margin-top:5px;">${esc(nextLabel)}</div>
            <div class="mv-rep-prog-bar" style="margin-top:6px;">
              <div class="mv-rep-prog-fill" style="width:${repInfo.pct}%;"></div>
            </div>
          </div>
        </div>
      `;
    } else {
      heroHost.innerHTML = `
        <div class="mv-ach-hero-spotlight">
          ${renderBadgeMedalHtml('vocab_scholar', 0, 74)}
          <div style="flex:1; min-width:0;">
            <div style="font-size:15.5px; font-weight:800; color:var(--text-main);">배지를 달성하고 눌러서 XP를 받으세요!</div>
            <div style="font-size:12px; color:var(--text-sub); line-height:1.45; margin-top:3px;">
              1단계 <strong>+10 XP</strong> → 2단계 <strong>+20 XP</strong> … 마스터 <strong>+100 XP</strong> 지급
            </div>
          </div>
        </div>
      `;
    }

    const filteredList = ACHIEVEMENT_BADGES.filter((b) => {
      const info = getBadgeStepInfo(b.id);
      if (achState.hallFilter === 'CLAIMABLE') return Boolean(info && info.isClaimable);
      if (achState.hallFilter === 'UNLOCKED') return Boolean(info && info.tier >= 1);
      if (achState.hallFilter === 'LOCKED') return Boolean(info && info.tier === 0 && !info.isClaimable);
      return true;
    });

    if (filteredList.length === 0) {
      gridHost.innerHTML = `
        <div style="grid-column:1 / -1; text-align:center; padding:36px 12px; color:var(--text-muted); font-size:13px; font-weight:700;">
          해당 조건의 성취 배지가 없습니다.
        </div>
      `;
      return;
    }

    gridHost.innerHTML = filteredList.map((b) => {
      const info = getBadgeStepInfo(b.id);
      const isRep = (hasRep && achState.repBadgeId === b.id);

      if (info.isClaimable) {
        return `
          <div class="mv-ach-item-card is-claimable" onclick="claimAchievementBadge('${b.id}')">
            <span class="mv-ach-card-top-tag claim">NEW</span>
            ${renderBadgeMedalHtml(b.id, info.nextClaimTier, 68)}
            <div class="mv-ach-card-name">${esc(b.name)}</div>
            <div class="mv-ach-card-tier-txt" style="color:#B45309;">${info.nextClaimTier}단계 · ${esc(info.nextClaimMeta.name)} 달성!</div>
            <button type="button" class="mv-ach-card-claim-btn" onclick="event.stopPropagation(); claimAchievementBadge('${b.id}')">
              🎁 배지 획득 +${info.nextClaimXp} XP
            </button>
          </div>
        `;
      }

      const isLocked = (info.tier <= 0);
      const topTag = isRep
        ? '<span class="mv-ach-card-top-tag rep">대표 ✓</span>'
        : (!isLocked ? `<span class="mv-ach-card-top-tag" style="background:${info.tierMeta.pillBg};color:${info.tierMeta.text};">${info.tier}/10</span>` : '');

      const tierLine = isLocked
        ? `<div class="mv-ach-card-tier-txt" style="color:var(--text-muted);">미달성 · 1단계 도전</div>`
        : `<div class="mv-ach-card-tier-txt" style="color:${info.tierMeta.text};">${info.tier}단계 · ${esc(info.tierMeta.name)}</div>`;

      return `
        <div class="mv-ach-item-card ${isRep ? 'is-rep' : ''} ${isLocked ? 'is-locked' : ''}" onclick="openAchievementBadgeDetail('${b.id}')">
          ${topTag}
          ${renderBadgeMedalHtml(b.id, info.tier, 66)}
          <div class="mv-ach-card-name">${esc(b.name)}</div>
          ${tierLine}
          <div class="mv-ach-card-stat">${ info.isMax ? `MAX (${fmtNum(info.val)}${esc(b.unit)})` : `${fmtNum(info.val)} / ${fmtNum(info.nextTarget)}${esc(b.unit)}` }</div>
          <div class="mv-ach-card-bar">
            <div class="mv-ach-card-bar-fill" style="width:${info.pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderBadgeDetailSheet(badgeId) {
    const sheet = document.getElementById('mvAchDetailSheetBody');
    const info = getBadgeStepInfo(badgeId);
    if (!sheet || !info) return;

    const isRep = (achState.repBadgeId === badgeId && info.tier >= 1);
    const closeSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    const ladderHtml = info.meta.thresholds.map((goal, idx) => {
      const stepNum = idx + 1;
      const stepXp = getBadgeTierStepXp(stepNum);
      const tm = getTierMeta(stepNum);
      const isClaimedDone = (info.claimedTier >= stepNum);
      const isReadyToClaim = (!isClaimedDone && info.earnedTier >= stepNum);
      const isNext = (!isClaimedDone && !isReadyToClaim && info.earnedTier + 1 === stepNum);
      const rowCls = isClaimedDone ? 'done' : (isReadyToClaim ? 'claimable' : (isNext ? 'next' : ''));
      const clickAttr = isReadyToClaim ? `onclick="claimAchievementBadge('${info.meta.id}')"` : '';
      const statusTxt = isClaimedDone
        ? `+${stepXp} XP 획득 ✓`
        : (isReadyToClaim
          ? `🎁 눌러서 +${stepXp} XP 받기`
          : (isNext ? `${fmtNum(info.val)}/${fmtNum(goal)}${info.meta.unit} · +${stepXp} XP` : `${fmtNum(goal)}${info.meta.unit} · +${stepXp} XP`));

      return `
        <div class="mv-ach-ladder-row ${rowCls}" ${clickAttr}>
          <div style="display:flex; align-items:center; gap:8px; font-weight:800;">
            <img src="${LEAGUE_EMBLEM_BASE}${tm.asset}.webp${ASSET_VER}" alt="${esc(tm.name)}" style="width:22px;height:22px;object-fit:contain;" decoding="async">
            <span>${stepNum}단계 · ${esc(tm.name)}</span>
          </div>
          <span style="font-weight:800; font-size:11.5px;">${esc(statusTxt)}</span>
        </div>
      `;
    }).join('');

    let ctaBtnHtml = '';
    if (info.isClaimable) {
      ctaBtnHtml = `
        <button type="button" class="action-btn mv-btn-claim-detail-gold" ${achState.claimBusy ? 'disabled' : ''} onclick="claimAchievementBadge('${info.meta.id}')">
          🏅 새로운 배지 획득하기 (+${info.nextClaimXp} XP)
        </button>
      `;
    } else if (info.tier < 1) {
      ctaBtnHtml = `
        <button type="button" class="action-btn" disabled style="background:var(--surface-muted); color:var(--text-muted); cursor:not-allowed;">
          1단계(${fmtNum(info.meta.thresholds[0])}${esc(info.meta.unit)}) 달성 시 배지 획득 가능
        </button>
      `;
    } else if (isRep) {
      ctaBtnHtml = `
        <button type="button" class="action-btn" disabled style="background:var(--primary-soft); color:var(--primary-dark); font-weight:800;">
          현재 대표 성취 배지로 등록되어 있습니다 ✓
        </button>
      `;
    } else {
      ctaBtnHtml = `
        <button type="button" id="mvBtnEquipRepBadge" class="action-btn btn-primary" ${achState.equipBusy ? 'disabled' : ''} onclick="equipRepresentativeBadge('${info.meta.id}')">
          대표 성취 배지로 등록하기
        </button>
      `;
    }

    const previewTier = info.isClaimable ? info.nextClaimTier : info.tier;
    sheet.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <div style="font-size:16.5px; font-weight:800; color:var(--text-main);">${esc(info.meta.name)}</div>
        <button type="button" class="mv-clean-close-btn" aria-label="닫기" onclick="document.getElementById('mvAchievementDetailModal').classList.remove('open')">${closeSvg}</button>
      </div>

      <div style="display:flex; align-items:center; gap:14px; background:var(--surface-muted, #F3F1EC); padding:13px 14px; border-radius:16px;">
        ${renderBadgeMedalHtml(info.meta.id, previewTier, 74)}
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="font-size:12px; font-weight:800; color:${info.isClaimable ? '#B45309' : (info.tier >= 1 ? info.tierMeta.text : 'var(--text-muted)')};">
              ${info.isClaimable
                ? `✨ ${info.nextClaimTier}단계(${esc(info.nextClaimMeta.name)}) 획득 대기!`
                : (info.tier >= 1 ? `${info.tier}단계 · ${esc(info.tierMeta.name)}` : `미달성 (${fmtNum(info.val)}${esc(info.meta.unit)})`)}
            </span>
            <span style="font-size:11px; font-weight:800; padding:2px 7px; border-radius:99px; background:var(--primary-soft, #EEF5F9); color:var(--primary-dark, #2C6786);">
              수령 누적 +${fmtNum(getBadgeCumulativeXp(info.claimedTier))} / 550 XP
            </span>
          </div>
          <div style="font-size:12px; color:var(--text-sub); line-height:1.45; margin-top:5px;">${esc(info.meta.howTo)}</div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800; color:var(--text-sub); margin-top:12px;">
        <span>단계별 달성 조건</span>
        <span style="color:var(--primary-dark);">1단계 +10 XP ~ 10단계 +100 XP</span>
      </div>
      <div class="mv-ach-ladder-list">${ladderHtml}</div>
      ${ctaBtnHtml}
    `;
  }

  // --------------------------------------------------------------------------
  // 5. 서버 RPC 연동 & 공개 컨트롤러 API
  // --------------------------------------------------------------------------
  function openAchievementClaimCeleb(badgeId, claimedTierNum, awardedXp) {
    injectAchievementStylesAndDomOnce();
    const ov = document.getElementById('mvAchClaimCelebOverlay');
    const bMeta = BADGE_MAP[badgeId];
    if (!ov || !bMeta) return;

    const tMeta = getTierMeta(claimedTierNum);
    const updatedInfo = getBadgeStepInfo(badgeId);
    const hasMoreNextTier = Boolean(updatedInfo && updatedInfo.isClaimable);
    const isAlreadyRep = (achState.repBadgeId === badgeId);

    const sparksHtml = [0, 45, 90, 135, 180, 225, 270, 315]
      .map((ang) => `<span class="mv-celeb-spark" style="--ang:${ang}deg;"></span>`)
      .join('');

    let actionBtnsHtml = '';
    if (hasMoreNextTier) {
      actionBtnsHtml = `
        <div class="mv-celeb-btn-row" style="flex-direction:column;">
          <button type="button" class="mv-celeb-btn gold" onclick="claimAchievementBadge('${bMeta.id}')">
            이어서 ${updatedInfo.nextClaimTier}단계(+${updatedInfo.nextClaimXp} XP) 획득하기 ✨
          </button>
          <button type="button" class="mv-celeb-btn ghost" style="padding:10px;" onclick="closeAchievementClaimCeleb()">
            확인
          </button>
        </div>
      `;
    } else if (!isAlreadyRep) {
      actionBtnsHtml = `
        <div class="mv-celeb-btn-row">
          <button type="button" class="mv-celeb-btn ghost" onclick="equipRepFromCeleb('${bMeta.id}')">
            대표 배지 장착
          </button>
          <button type="button" class="mv-celeb-btn primary" onclick="closeAchievementClaimCeleb()">
            확인
          </button>
        </div>
      `;
    } else {
      actionBtnsHtml = `
        <div style="font-size:11.5px; font-weight:700; color:#38BDF8; margin-bottom:10px;">나의 대표 성취 배지로 장착 중 ✓</div>
        <div class="mv-celeb-btn-row">
          <button type="button" class="mv-celeb-btn primary" onclick="closeAchievementClaimCeleb()">
            확인
          </button>
        </div>
      `;
    }

    achState.celebOpenedAt = Date.now();
    ov.innerHTML = `
      <div class="mv-celeb-card">
        <div class="mv-celeb-tier-pill">✨ ${claimedTierNum}단계 · ${esc(tMeta.name)} 달성</div>
        <h3 class="mv-celeb-headline">새로운 배지 획득!</h3>

        <div class="mv-celeb-stage">
          <div class="mv-celeb-sunburst"></div>
          <div class="mv-celeb-shockwave"></div>
          ${sparksHtml}
          <div class="mv-celeb-medal-wrap">
            ${renderBadgeMedalHtml(bMeta.id, claimedTierNum, 124)}
          </div>
        </div>

        <div class="mv-celeb-badge-name">${esc(bMeta.name)}</div>
        <div class="mv-celeb-badge-sub">${esc(bMeta.charTitle)}</div>

        <div class="mv-celeb-xp-box">
          <span class="mv-celeb-xp-val" id="mvCelebXpCounter">+0 XP</span>
          <span class="mv-celeb-xp-lbl">경험치 획득!</span>
        </div>

        ${actionBtnsHtml}
      </div>
    `;
    ov.classList.add('open');

    // 진동 + 팡파레 사운드 + 꽃가루 폭발 + 경험치 숫자 카운트업 액션 동시 발동!
    triggerBadgeClaimVibration();
    playBadgeClaimFanfare(claimedTierNum);
    if (typeof window.fireConfetti === 'function') {
      window.fireConfetti(true);
    }

    const counterEl = document.getElementById('mvCelebXpCounter');
    const targetXp = Math.max(0, Number(awardedXp) || getBadgeTierStepXp(claimedTierNum));
    if (counterEl) {
      const startTs = performance.now();
      const durMs = 460;
      const tick = (now) => {
        const p = Math.min(1, (now - startTs) / durMs);
        const eased = 1 - Math.pow(1 - p, 3);
        const curVal = Math.round(targetXp * eased);
        counterEl.innerText = `+${fmtNum(curVal)} XP`;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  window.closeAchievementClaimCeleb = function () {
    const ov = document.getElementById('mvAchClaimCelebOverlay');
    if (ov) ov.classList.remove('open');
  };

  window.equipRepFromCeleb = async function (badgeId) {
    window.closeAchievementClaimCeleb();
    if (typeof window.equipRepresentativeBadge === 'function') {
      await window.equipRepresentativeBadge(badgeId);
    }
  };

  // 사용자가 배지 버튼을 직접 눌렀을 때만 실행되는 수동 배지 획득 & XP 지급 엔진
  window.claimAchievementBadge = async function (badgeId) {
    if (achState.claimBusy || !BADGE_MAP[badgeId]) return false;
    recomputeEffectiveState(null, false);

    const info = getBadgeStepInfo(badgeId);
    if (!info || !info.isClaimable) {
      window.openAchievementBadgeDetail(badgeId);
      return false;
    }

    const targetClaimTier = info.nextClaimTier;
    const expectedStepXp = info.nextClaimXp;
    const hadNoRepBefore = !achState.repBadgeId;

    achState.claimBusy = true;

    // 1) 로컬 상태 즉시 업데이트 & 축하 액션 먼저 0ms 발동 (체감 반응속도 극대화!)
    achState.claimedTiers[badgeId] = targetClaimTier;
    saveLocalClaimedTiers(achState.claimedTiers);

    if (hadNoRepBefore || achState.repBadgeId === badgeId) {
      achState.repBadgeId = badgeId;
      achState.repBadgeTier = targetClaimTier;
      try { localStorage.setItem(getLocalRepStorageKey(), badgeId); } catch (e) {}
      if (typeof myUser !== 'undefined' && myUser) {
        myUser.repBadge = { id: badgeId, tier: targetClaimTier };
      }
    }

    if (!achState.sqlXpLedgerReady) {
      recomputeLocalUnpersistedXp();
    }

    recomputeEffectiveState(null, false);
    renderQuizTabRepresentativeCard();
    if (isAchievementHallOpen()) renderAchievementHallView();
    const detailMd = document.getElementById('mvAchievementDetailModal');
    if (detailMd && detailMd.classList.contains('open') && achState.detailBadgeId === badgeId) {
      renderBadgeDetailSheet(badgeId);
    }

    openAchievementClaimCeleb(badgeId, targetClaimTier, expectedStepXp);

    // 2) 수파베이스 서버 영구 원장에 해당 배지의 단계만 정산 요청 -> bonus_xp 반영
    try {
      if (typeof sb !== 'undefined' && sb) {
        const { data, error } = await sb.rpc('claim_achievement_progressive_xp', {
          p_tiers: { [badgeId]: targetClaimTier }
        });
        if (!error && data && data.ok) {
          achState.sqlXpLedgerReady = true;
          achState.localUnpersistedXp = 0;
          if (data.claimedMap && typeof data.claimedMap === 'object') {
            achState.claimedTiers = { ...data.claimedMap };
            saveLocalClaimedTiers(achState.claimedTiers);
          }
          if (data.bonusXp != null && typeof myUser !== 'undefined' && myUser) {
            myUser.bonusXp = Math.max(0, Number(data.bonusXp) || 0);
          } else if (typeof myUser !== 'undefined' && myUser) {
            const addXp = Math.max(0, Number(data.awardedXp) || expectedStepXp);
            myUser.bonusXp = Math.max(0, (Number(myUser.bonusXp) || 0) + addXp);
          }
        }
        if (hadNoRepBefore || achState.repBadgeId === badgeId) {
          sb.rpc('set_my_representative_badge', { p_badge_id: badgeId }).catch(() => {});
        }
      }
    } catch (e) {
      recomputeLocalUnpersistedXp();
    } finally {
      achState.claimBusy = false;
      recomputeEffectiveState(null, false);
      renderQuizTabRepresentativeCard();
      if (isAchievementHallOpen()) renderAchievementHallView();
      if (detailMd && detailMd.classList.contains('open') && achState.detailBadgeId === badgeId) {
        renderBadgeDetailSheet(badgeId);
      }
      if (typeof window.renderMyList === 'function') window.renderMyList();
      if (typeof window.refreshAllAvatarWidgets === 'function') window.refreshAllAvatarWidgets();
      if (typeof window.notifyGlobalXpChanged === 'function') {
        window.notifyGlobalXpChanged('achievement_claim');
      } else if (typeof window.syncAllXpLeagueAvatarSnapshot === 'function') {
        window.syncAllXpLeagueAvatarSnapshot(true);
      }
    }
    return true;
  };

  async function syncFromServer(forceNow) {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) {
      recomputeEffectiveState(null, false);
      renderQuizTabRepresentativeCard();
      return null;
    }

    const uid = String(myUser.userId).toLowerCase().trim();
    if (achState.userId !== uid) {
      achState.userId = uid;
      achState.serverSynced = false;
      achState.claimsLoaded = false;
      achState.sqlXpLedgerReady = false;
      achState.localUnpersistedXp = 0;
      achState.claimedTiers = loadLocalClaimedTiers();
      if (Object.keys(achState.claimedTiers).length > 0) {
        achState.claimsLoaded = true;
        recomputeLocalUnpersistedXp();
      }
      achState.knownTiersForToast = null;
      achState.metrics = {};
      achState.tiers = {};
    }

    const nowMs = Date.now();
    if (!forceNow && achState.serverSynced && achState.claimsLoaded && (nowMs - achState.lastSyncAt) < 4000) {
      recomputeEffectiveState(null, false);
      renderQuizTabRepresentativeCard();
      return achState;
    }

    if (achState.inFlight) return achState.inFlight;

    // 먼저 로컬 최신값으로 0ms 즉시 렌더링
    recomputeEffectiveState(null, false);
    renderQuizTabRepresentativeCard();

    if (typeof sb === 'undefined') {
      achState.claimsLoaded = true;
      recomputeEffectiveState(null, false);
      renderQuizTabRepresentativeCard();
      return achState;
    }

    achState.inFlight = (async () => {
      try {
        const [achRes] = await Promise.all([
          sb.rpc('get_my_achievements_state'),
          fetchClaimedTiersFromServer()
        ]);
        const data = achRes && achRes.data;
        const error = achRes && achRes.error;
        if (!error && data && data.ok) {
          const allowToast = achState.serverSynced;
          achState.serverSynced = true;
          achState.lastSyncAt = Date.now();
          recomputeEffectiveState(data, allowToast);
        } else {
          recomputeEffectiveState(null, false);
        }
        renderQuizTabRepresentativeCard();
        if (isAchievementHallOpen()) renderAchievementHallView();
      } catch (e) {
      } finally {
        achState.inFlight = null;
      }
      return achState;
    })();

    return achState.inFlight;
  }

  window.equipRepresentativeBadge = async function (badgeId) {
    if (achState.equipBusy || !BADGE_MAP[badgeId]) return;
    const info = getBadgeStepInfo(badgeId);
    if (info && info.isClaimable && info.claimedTier < 1) {
      await window.claimAchievementBadge(badgeId);
      return;
    }
    const curTier = info ? info.claimedTier : 0;
    if (curTier < 1) {
      if (typeof window.showToast === 'function') window.showToast('배지를 먼저 획득한 뒤 대표로 등록할 수 있어요.');
      return;
    }

    achState.equipBusy = true;
    achState.repBadgeId = badgeId;
    achState.repBadgeTier = curTier;
    try {
      localStorage.setItem(getLocalRepStorageKey(), badgeId);
    } catch (e) {}

    if (typeof myUser !== 'undefined' && myUser) {
      myUser.repBadge = { id: badgeId, tier: curTier };
    }

    renderQuizTabRepresentativeCard();
    renderAchievementHallView();
    renderBadgeDetailSheet(badgeId);

    try {
      if (typeof sb !== 'undefined') {
        const { data, error } = await sb.rpc('set_my_representative_badge', { p_badge_id: badgeId });
        if (!error && data && data.ok) {
          recomputeEffectiveState(data, false);
        }
      }
      if (typeof window.invalidateLeagueCache === 'function') {
        window.invalidateLeagueCache(true);
      }
      if (typeof window.showToast === 'function') {
        window.showToast(`🏅 [${BADGE_MAP[badgeId].name}] 배지를 대표 성취 배지로 등록했어요!`);
      }
      const detailMd = document.getElementById('mvAchievementDetailModal');
      if (detailMd) detailMd.classList.remove('open');
    } catch (e) {
      if (typeof window.showToast === 'function') {
        window.showToast(`🏅 [${BADGE_MAP[badgeId].name}] 배지를 대표 성취 배지로 설정했어요!`);
      }
    } finally {
      achState.equipBusy = false;
      renderQuizTabRepresentativeCard();
      if (isAchievementHallOpen()) renderAchievementHallView();
    }
  };

  function isAchievementHallOpen() {
    const el = document.getElementById('mvAchievementHallModal');
    return Boolean(el && el.classList.contains('open'));
  }

  window.isAchievementHallOpen = isAchievementHallOpen;

  window.openAchievementHall = function (focusBadgeId) {
    injectAchievementStylesAndDomOnce();
    recomputeEffectiveState(null, false);
    achState.hallFilter = 'ALL';
    document.body.classList.add('mv-ach-hall-open');
    const hall = document.getElementById('mvAchievementHallModal');
    if (hall) hall.classList.add('open');
    renderAchievementHallView();
    syncFromServer(true);

    if (typeof myUser !== 'undefined' && myUser) {
      try { history.pushState({ mvScreen: 'achievement-hall' }, ''); } catch (e) {}
    }

    if (focusBadgeId && BADGE_MAP[focusBadgeId]) {
      window.openAchievementBadgeDetail(focusBadgeId);
    }
  };

  window.closeAchievementHall = function () {
    const detailMd = document.getElementById('mvAchievementDetailModal');
    if (detailMd) detailMd.classList.remove('open');
    const hall = document.getElementById('mvAchievementHallModal');
    if (hall) hall.classList.remove('open');
    document.body.classList.remove('mv-ach-hall-open');
    renderQuizTabRepresentativeCard();
  };

  window.setAchievementHallFilter = function (filterMode) {
    achState.hallFilter = filterMode || 'ALL';
    renderAchievementHallView();
  };

  window.openAchievementBadgeDetail = function (badgeId) {
    if (!BADGE_MAP[badgeId]) return;
    injectAchievementStylesAndDomOnce();
    achState.detailBadgeId = badgeId;
    renderBadgeDetailSheet(badgeId);
    const md = document.getElementById('mvAchievementDetailModal');
    if (md) md.classList.add('open');
  };

  function handleBackNavigation() {
    const celebOv = document.getElementById('mvAchClaimCelebOverlay');
    if (celebOv && celebOv.classList.contains('open')) {
      window.closeAchievementClaimCeleb();
      return true;
    }
    const detailMd = document.getElementById('mvAchievementDetailModal');
    if (detailMd && detailMd.classList.contains('open')) {
      detailMd.classList.remove('open');
      return true;
    }
    if (isAchievementHallOpen()) {
      window.closeAchievementHall();
      return true;
    }
    return false;
  }

  function applyServerSnapshotHint(snap) {
    if (!snap || typeof snap !== 'object') return;
    if (typeof myUser !== 'undefined' && myUser) {
      if (snap.bestStreak != null) myUser.bestStreak = Math.max(1, Number(snap.bestStreak) || 1);
      if (snap.quizCorrectTotal != null) myUser.quizCorrectTotal = Math.max(0, Number(snap.quizCorrectTotal) || 0);
      if (snap.bestQuizStreak != null) myUser.bestQuizStreak = Math.max(0, Number(snap.bestQuizStreak) || 0);
      if (snap.repBadge && snap.repBadge.id) {
        achState.repBadgeId = snap.repBadge.id;
        achState.repBadgeTier = Number(snap.repBadge.tier) || 0;
      }
    }
    recomputeEffectiveState(null, achState.serverSynced);
    renderQuizTabRepresentativeCard();
    if (isAchievementHallOpen()) renderAchievementHallView();
  }

  function getMyRepBadge() {
    recomputeEffectiveState(null, false);
    if (achState.repBadgeId && achState.repBadgeTier >= 1) {
      return { id: achState.repBadgeId, tier: achState.repBadgeTier };
    }
    return null;
  }

  function getMyUnlockedBadges() {
    recomputeEffectiveState(null, false);
    const out = [];
    ACHIEVEMENT_BADGES.forEach((b) => {
      const info = getBadgeStepInfo(b.id);
      const t = info ? info.tier : 0;
      if (t >= 1) {
        out.push({ id: b.id, tier: t });
      }
    });
    return out;
  }

  // 기존 renderBadges() 전역 호출을 모두 단일 대표 성취 배지 렌더러로 대체 연결
  function installAchievementHooks() {
    injectAchievementStylesAndDomOnce();

    window.renderBadges = function () {
      recomputeEffectiveState(null, false);
      renderQuizTabRepresentativeCard();
      if (isAchievementHallOpen()) renderAchievementHallView();
    };
    window.renderBadges.__v40Achievements = true;

    if (!document.__mvAchEscHooked) {
      document.__mvAchEscHooked = true;
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && handleBackNavigation()) {
          e.stopPropagation();
        }
      }, true);
    }

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__v40AchHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        syncFromServer(true);
        return r;
      };
      window.setupUserView.__v40AchHooked = true;
    }

    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      syncFromServer(true);
    } else {
      renderQuizTabRepresentativeCard();
    }
  }

  window.MadeVocaAchievements = {
    BADGES: ACHIEVEMENT_BADGES,
    BADGE_MAP,
    TIER_META: BADGE_TIER_META,
    CUSTOM_BADGE_CONFIG,
    calcBadgeTier,
    getBadgeStepInfo,
    getMyRepBadge,
    getMyUnlockedBadges,
    renderBadgeMedalHtml,
    renderLeagueInlineBadge,
    syncFromServer,
    applyServerSnapshotHint,
    recordLocalWrongClearedWord,
    notifyProgressChanged: function () {
      return syncFromServer(true);
    },
    handleBackNavigation,
    isOpen: isAchievementHallOpen
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installAchievementHooks);
  } else {
    installAchievementHooks();
  }
})();
