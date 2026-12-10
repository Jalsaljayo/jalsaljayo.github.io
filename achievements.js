// ============================================================================
// 메이드보카 (MadeVoca) 성취 배지(10종 × 리그 10등급) & 전체 화면 배지 전당 (achievements.js v40)
// - 활동·기록 탭: 장착한 [대표 성취 배지 1개] 쇼케이스 카드로 깔끔하게 노출
// - 카드 클릭 시: 전체 화면 [성취 배지 전당] 오픈 + 1~10단계(루키~마스터) 진화 로드맵 & 대표 배지 변경
// - 주간리그 연동: 내 이름 및 팀원 프로필 옆, Top 3 포디움에 대표 성취 배지 실시간 표시
// - 캐릭터 원화 확장: 기본 마스코트 코스튬 초상화 + 리그 10등급 프레임 자동 합성 (커스텀 WebP 교체 지원)
// ============================================================================
(function () {
  'use strict';

  const ASSET_VER = '?v=20261210_set50';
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
    sqlXpLedgerReady: false,
    xpSettleInFlight: false,
    localUnpersistedXp: 0,
    claimedTiers: {},
    inFlight: null,
    lastSyncAt: 0,
    repBadgeId: '',
    repBadgeTier: 0,
    metrics: {},
    tiers: {},
    knownTiersForToast: null,
    hallFilter: 'ALL', // 'ALL' | 'UNLOCKED' | 'LOCKED'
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
    return 'madevoca_ach_claimed_tiers_v52_' + uid;
  }

  function loadLocalClaimedTiers() {
    try {
      const raw = localStorage.getItem(getLocalClaimedTiersKey());
      const obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) {
      return {};
    }
  }

  function saveLocalClaimedTiers(mapObj) {
    try {
      localStorage.setItem(getLocalClaimedTiersKey(), JSON.stringify(mapObj || {}));
    } catch (e) {}
  }

  // SQL 실행 전에도 계단식 배지 XP(10 -> 20 -> 30 ... -> 100 XP)가 즉시 합산되고, SQL 실행 후에는 서버 bonus_xp로 영구 정산되어 이중 합산 0%!
  window.getUnpersistedAchievementXp = function () {
    if (achState.sqlXpLedgerReady) return 0;
    return Math.max(0, Number(achState.localUnpersistedXp) || 0);
  };

  async function settleAchievementTierXpRewards(nextTiers) {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId) return 0;
    const localClaims = loadLocalClaimedTiers();
    let hasUnclaimed = false;

    const cleanTiersPayload = {};
    ACHIEVEMENT_BADGES.forEach((b) => {
      const t = Math.max(0, Math.min(10, Number(nextTiers[b.id]) || 0));
      cleanTiersPayload[b.id] = t;
      const prevClaimed = Math.max(
        Number(achState.claimedTiers[b.id]) || 0,
        achState.sqlXpLedgerReady ? 0 : (Number(localClaims[b.id]) || 0)
      );
      if (t > prevClaimed) hasUnclaimed = true;
    });

    // 1) 수파베이스 영구 원장 RPC 우선 정산 (claim_achievement_progressive_xp)
    if (typeof sb !== 'undefined' && sb && (hasUnclaimed || !achState.sqlXpLedgerReady) && !achState.xpSettleInFlight) {
      achState.xpSettleInFlight = true;
      try {
        const { data, error } = await sb.rpc('claim_achievement_progressive_xp', { p_tiers: cleanTiersPayload });
        if (!error && data && data.ok) {
          achState.sqlXpLedgerReady = true;
          achState.localUnpersistedXp = 0;
          if (data.claimedMap && typeof data.claimedMap === 'object') {
            achState.claimedTiers = { ...data.claimedMap };
            saveLocalClaimedTiers(achState.claimedTiers);
          } else {
            achState.claimedTiers = { ...cleanTiersPayload };
            saveLocalClaimedTiers(achState.claimedTiers);
          }
          const awarded = Math.max(0, Number(data.awardedXp) || 0);
          if (data.bonusXp != null && myUser) {
            myUser.bonusXp = Math.max(0, Number(data.bonusXp) || 0);
          } else if (awarded > 0 && myUser) {
            myUser.bonusXp = Math.max(0, (Number(myUser.bonusXp) || 0) + awarded);
          }
          if (awarded > 0) {
            if (typeof window.renderMyList === 'function') window.renderMyList();
            if (typeof window.refreshAllAvatarWidgets === 'function') window.refreshAllAvatarWidgets();
            if (typeof window.syncAllXpLeagueAvatarSnapshot === 'function') {
              window.syncAllXpLeagueAvatarSnapshot(true);
            }
          }
          return awarded;
        }
      } catch (e) {
      } finally {
        achState.xpSettleInFlight = false;
      }
    }

    // 2) SQL 패치 전 로컬 즉시 폴백 (1단계 +10, 2단계 +20, 3단계 +30 ... 10단계 +100 XP 계단식 정산)
    if (!achState.sqlXpLedgerReady) {
      let localAwardedXp = 0;
      const mergedLocal = { ...localClaims };
      ACHIEVEMENT_BADGES.forEach((b) => {
        const curT = cleanTiersPayload[b.id] || 0;
        const prevT = Math.max(0, Number(mergedLocal[b.id]) || 0);
        if (curT > prevT) {
          localAwardedXp += getBadgeDeltaXp(prevT, curT);
          mergedLocal[b.id] = curT;
        }
      });
      achState.claimedTiers = mergedLocal;
      saveLocalClaimedTiers(mergedLocal);

      let sumLocalXp = 0;
      Object.keys(mergedLocal).forEach((k) => {
        sumLocalXp += getBadgeCumulativeXp(mergedLocal[k]);
      });
      achState.localUnpersistedXp = sumLocalXp;

      if (localAwardedXp > 0) {
        if (typeof window.renderMyList === 'function') window.renderMyList();
        if (typeof window.refreshAllAvatarWidgets === 'function') window.refreshAllAvatarWidgets();
      }
      return localAwardedXp;
    }
    return 0;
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

    // 학습 중 배지 달성 및 단계 업그레이드 감지 시 계단식 XP(10 -> 20 -> 30 ... -> 100 XP) 보상 & 축하 알림 발동
    if (allowUpgradeToast && achState.knownTiersForToast) {
      let upgradedBadge = null;
      let upgradedTier = 0;
      let gainedXpTotal = 0;
      ACHIEVEMENT_BADGES.forEach((b) => {
        const prevT = Number(achState.knownTiersForToast[b.id]) || 0;
        const curT = nextTiers[b.id];
        if (curT > prevT) {
          gainedXpTotal += getBadgeDeltaXp(prevT, curT);
          if (curT >= upgradedTier) {
            upgradedBadge = b;
            upgradedTier = curT;
          }
        }
      });
      if (upgradedBadge && upgradedTier >= 1) {
        const tm = getTierMeta(upgradedTier);
        if (typeof window.playRewardSound === 'function') window.playRewardSound('GOLD');
        if (typeof window.fireConfetti === 'function') window.fireConfetti(upgradedTier >= 6);
        if (typeof window.showToast === 'function') {
          window.showToast(`🏅 [${upgradedBadge.name}] ${upgradedTier}단계(${tm.name}) 달성! (+${fmtNum(gainedXpTotal)} XP)`);
        }
      }
    }

    achState.metrics = nextMetrics;
    achState.tiers = nextTiers;
    achState.knownTiersForToast = { ...nextTiers };
    settleAchievementTierXpRewards(nextTiers);

    // 대표 성취 배지 결정: 서버 저장값 > 로컬 저장값 > 달성 최고 등급 자동 선택
    let chosenId = '';
    if (serverPayload && serverPayload.repBadgeId && (nextTiers[serverPayload.repBadgeId] || 0) >= 1) {
      chosenId = serverPayload.repBadgeId;
    } else if (achState.repBadgeId && (nextTiers[achState.repBadgeId] || 0) >= 1) {
      chosenId = achState.repBadgeId;
    } else {
      try {
        const savedLocal = localStorage.getItem(getLocalRepStorageKey()) || '';
        if (savedLocal && (nextTiers[savedLocal] || 0) >= 1) {
          chosenId = savedLocal;
        }
      } catch (e) {}
    }

    if (!chosenId) {
      let bestTier = 0;
      AUTO_REP_PRIORITY.forEach((bid) => {
        const t = nextTiers[bid] || 0;
        if (t >= 1 && t > bestTier) {
          bestTier = t;
          chosenId = bid;
        }
      });
    }

    achState.repBadgeId = chosenId;
    achState.repBadgeTier = chosenId ? (nextTiers[chosenId] || 0) : 0;

    if (typeof myUser !== 'undefined' && myUser) {
      myUser.repBadge = (achState.repBadgeId && achState.repBadgeTier >= 1)
        ? { id: achState.repBadgeId, tier: achState.repBadgeTier }
        : null;
    }
  }

  function getProgressSummary() {
    let unlockedBadges = 0;
    let totalStars = 0;
    let totalEarnedXp = 0;
    ACHIEVEMENT_BADGES.forEach((b) => {
      const t = achState.tiers[b.id] || 0;
      if (t >= 1) {
        unlockedBadges += 1;
        totalStars += t;
        totalEarnedXp += getBadgeCumulativeXp(t);
      }
    });
    return {
      unlockedBadges,
      totalBadges: ACHIEVEMENT_BADGES.length,
      totalStars,
      maxStars: ACHIEVEMENT_BADGES.length * 10,
      totalEarnedXp,
      maxPossibleXp: ACHIEVEMENT_BADGES.length * getBadgeCumulativeXp(10)
    };
  }

  function getBadgeStepInfo(badgeId) {
    const meta = BADGE_MAP[badgeId];
    if (!meta) return null;
    const val = Math.max(0, Number(achState.metrics[badgeId]) || 0);
    const tier = Math.max(0, Math.min(10, Number(achState.tiers[badgeId]) || calcBadgeTier(badgeId, val)));
    const isMax = (tier >= 10);
    const prevTarget = tier <= 0 ? 0 : meta.thresholds[tier - 1];
    const nextTarget = isMax ? meta.thresholds[9] : meta.thresholds[tier];
    let pct = 100;
    if (!isMax) {
      const span = Math.max(1, nextTarget - prevTarget);
      pct = Math.max(0, Math.min(100, Math.round((Math.max(0, val - prevTarget) / span) * 100)));
    }
    return {
      meta,
      val,
      tier,
      tierMeta: getTierMeta(tier),
      isMax,
      prevTarget,
      nextTarget,
      remain: isMax ? 0 : Math.max(0, nextTarget - val),
      pct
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

  // 주간리그 랭킹 행 & Top 3 포디움 인라인 대표 배지 렌더러
  function renderLeagueInlineBadge(repBadge, opts) {
    if (!repBadge || typeof repBadge !== 'object') return '';
    const bid = String(repBadge.id || '').trim();
    const tier = Math.max(0, Math.min(10, Number(repBadge.tier) || 0));
    if (!bid || !BADGE_MAP[bid] || tier < 1) return '';

    const bMeta = BADGE_MAP[bid];
    const tMeta = getTierMeta(tier);
    const o = opts || {};

    if (o.podium) {
      return `
        <div class="mv-league-podium-ach" title="${esc(bMeta.name)} · ${tier}단계(${esc(tMeta.name)})">
          ${renderBadgeMedalHtml(bid, tier, 20, { showSeal: false })}
          <span>${esc(bMeta.name)}</span>
        </div>
      `;
    }

    const clickAttr = o.isMe
      ? `onclick="event.stopPropagation(); window.openAchievementHall('${bid}');"`
      : `onclick="event.stopPropagation(); if(typeof showToast==='function') showToast('${esc(bMeta.name)} · ${tier}단계 (${esc(tMeta.name)}) 대표 배지');"`;

    return `
      <span class="mv-league-rep-chip" style="--chip-bg:${tMeta.pillBg};--chip-txt:${tMeta.text};" ${clickAttr} title="${esc(bMeta.name)} · ${tier}단계 (${esc(tMeta.name)})">
        ${renderBadgeMedalHtml(bid, tier, 20, { showSeal: false })}
        <span class="mv-league-rep-chip-txt">${esc(bMeta.name)} · ${esc(tMeta.short)}</span>
      </span>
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
          <div class="mv-ach-filter-bar">
            <button type="button" class="mv-ach-filter-chip active" id="mvAchFilter_ALL" onclick="setAchievementHallFilter('ALL')">전체 10종</button>
            <button type="button" class="mv-ach-filter-chip" id="mvAchFilter_UNLOCKED" onclick="setAchievementHallFilter('UNLOCKED')">달성 배지</button>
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

    // 헤더 우측 메타를 '달성 N/10 · 전체 보기 ›' 버튼으로 업그레이드
    const headerEl = host.previousElementSibling;
    if (headerEl) {
      headerEl.className = 'mv-badge-header';
      headerEl.removeAttribute('style');
      headerEl.innerHTML = `
        <span style="font-size:15px; font-weight:800; color:var(--text-main);">대표 성취 배지</span>
        <button type="button" id="mvBadgeCountMeta" class="mv-badge-open-hall-link" onclick="openAchievementHall()">
          달성 ${summary.unlockedBadges}/${summary.totalBadges} · 전체 보기 ›
        </button>
      `;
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

    ['ALL', 'UNLOCKED', 'LOCKED'].forEach((k) => {
      const btn = document.getElementById('mvAchFilter_' + k);
      if (btn) btn.classList.toggle('active', achState.hallFilter === k);
    });

    const hasRep = Boolean(achState.repBadgeId && achState.repBadgeTier >= 1 && BADGE_MAP[achState.repBadgeId]);
    if (hasRep) {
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
            <div style="font-size:15.5px; font-weight:800; color:var(--text-main);">단계가 오를수록 커지는 XP 보너스!</div>
            <div style="font-size:12px; color:var(--text-sub); line-height:1.45; margin-top:3px;">
              1단계 <strong>+10 XP</strong> → 2단계 <strong>+20 XP</strong> … 마스터 <strong>+100 XP</strong> 지급
            </div>
          </div>
        </div>
      `;
    }

    const filteredList = ACHIEVEMENT_BADGES.filter((b) => {
      const t = achState.tiers[b.id] || 0;
      if (achState.hallFilter === 'UNLOCKED') return t >= 1;
      if (achState.hallFilter === 'LOCKED') return t === 0;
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
      const isDone = (info.tier >= stepNum);
      const isNext = (info.tier + 1 === stepNum);
      const rowCls = isDone ? 'done' : (isNext ? 'next' : '');
      const statusTxt = isDone
        ? `+${stepXp} XP 획득 ✓`
        : (isNext ? `${fmtNum(info.val)}/${fmtNum(goal)}${info.meta.unit} · +${stepXp} XP` : `${fmtNum(goal)}${info.meta.unit} · +${stepXp} XP`);

      return `
        <div class="mv-ach-ladder-row ${rowCls}">
          <div style="display:flex; align-items:center; gap:8px; font-weight:800;">
            <img src="${LEAGUE_EMBLEM_BASE}${tm.asset}.webp${ASSET_VER}" alt="${esc(tm.name)}" style="width:22px;height:22px;object-fit:contain;" decoding="async">
            <span>${stepNum}단계 · ${esc(tm.name)}</span>
          </div>
          <span style="font-weight:800; font-size:11.5px;">${esc(statusTxt)}</span>
        </div>
      `;
    }).join('');

    let ctaBtnHtml = '';
    if (info.tier < 1) {
      ctaBtnHtml = `
        <button type="button" class="action-btn" disabled style="background:var(--surface-muted); color:var(--text-muted); cursor:not-allowed;">
          1단계(${fmtNum(info.meta.thresholds[0])}${esc(info.meta.unit)}) 달성 시 대표 배지 장착 가능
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

    sheet.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <div style="font-size:16.5px; font-weight:800; color:var(--text-main);">${esc(info.meta.name)}</div>
        <button type="button" class="mv-clean-close-btn" aria-label="닫기" onclick="document.getElementById('mvAchievementDetailModal').classList.remove('open')">${closeSvg}</button>
      </div>

      <div style="display:flex; align-items:center; gap:14px; background:var(--surface-muted, #F3F1EC); padding:13px 14px; border-radius:16px;">
        ${renderBadgeMedalHtml(info.meta.id, info.tier, 74)}
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="font-size:12px; font-weight:800; color:${info.tier >= 1 ? info.tierMeta.text : 'var(--text-muted)'};">
              ${info.tier >= 1 ? `${info.tier}단계 · ${esc(info.tierMeta.name)}` : `미달성 (${fmtNum(info.val)}${esc(info.meta.unit)})`}
            </span>
            <span style="font-size:11px; font-weight:800; padding:2px 7px; border-radius:99px; background:var(--primary-soft, #EEF5F9); color:var(--primary-dark, #2C6786);">
              누적 +${fmtNum(getBadgeCumulativeXp(info.tier))} / 550 XP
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
      achState.sqlXpLedgerReady = false;
      achState.localUnpersistedXp = 0;
      achState.claimedTiers = {};
      achState.knownTiersForToast = null;
      achState.metrics = {};
      achState.tiers = {};
    }

    const nowMs = Date.now();
    if (!forceNow && achState.serverSynced && (nowMs - achState.lastSyncAt) < 4000) {
      recomputeEffectiveState(null, false);
      renderQuizTabRepresentativeCard();
      return achState;
    }

    if (achState.inFlight) return achState.inFlight;

    // 먼저 로컬 최신값으로 0ms 즉시 렌더링
    recomputeEffectiveState(null, false);
    renderQuizTabRepresentativeCard();

    if (typeof sb === 'undefined') return achState;

    achState.inFlight = (async () => {
      try {
        const { data, error } = await sb.rpc('get_my_achievements_state');
        if (!error && data && data.ok) {
          const allowToast = achState.serverSynced;
          achState.serverSynced = true;
          achState.lastSyncAt = Date.now();
          recomputeEffectiveState(data, allowToast);
          renderQuizTabRepresentativeCard();
          if (isAchievementHallOpen()) renderAchievementHallView();
        }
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
    const curTier = achState.tiers[badgeId] || 0;
    if (curTier < 1) {
      if (typeof window.showToast === 'function') window.showToast('1단계(루키) 이상 달성한 배지만 대표로 등록할 수 있어요.');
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
