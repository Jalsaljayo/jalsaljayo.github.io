// ============================================================================
// 메이드보카 (MadeVoca) 3파츠 자유 조합 & 인형탈·사이드소품 코어 (avatar-parts.js v18)
// - 소환 30종: 10대 테마 × [모자(hat) · 의상(outfit) · 소품(hand)] 자유 코디 조합
// - 의상 4모드 지원:
//     1) OVER_NECK   : 후드·망토·교복 등 옷깃 잘림 0% 전면 감싸기 (신규 표준)
//     2) ONESIE_FACE : 토끼 인형탈·동물잠옷 등 모자+의상 일체형 (얼굴 구멍 11종 표정 연동 + 목 회전 잠금)
//     3) FULL_SKIN   : 풀페이스 탈·타 체형 완제품 변신 스킨
//     4) SANDWICH    : 구버전 단품 의상 하위 호환 (깊은 U자 클립 적용)
// - 소품 2모드 지원:
//     1) grounded: true  -> 단상 바닥(우측/좌측) 세우기형 오브제 (착지 진동 리액션 연동)
//     2) grounded: false -> 구버전 손 파츠 하위 호환
// ============================================================================
(function () {
  'use strict';

  const ASSET_BASE = './assets/avatar/';
  const ASSET_VER = '?v=20261210_set49';

  const AVATAR_CHARACTERS = [
    {
      key: 'mochi',
      name: '모찌',
      defaultExpr: 'expr_default',
      joints: {
        foot:  { x: 298, y: 620 },
        torso: { x: 298, y: 608 },
        neck:  { x: 298, y: 362 },
        handR: { x: 412, y: 468 }
      }
    }
  ];

  const CHARACTER_MAP = {};
  AVATAR_CHARACTERS.forEach((c) => { CHARACTER_MAP[c.key] = c; });

  const RARITY_META = {
    COMMON:   { key: 'COMMON',   name: '일반',   prob: '50%',   color: '#6B7684', bg: '#F3F1EC', border: '#E5E1D8', glow: 'rgba(107,118,132,0.18)', beam: '#94A3B8' },
    UNCOMMON: { key: 'UNCOMMON', name: '고급',   prob: '28%',   color: '#2C6786', bg: '#EEF5F9', border: '#C5DDEC', glow: 'rgba(59,130,166,0.24)',  beam: '#3B82A6' },
    RARE:     { key: 'RARE',     name: '레어',   prob: '15%',   color: '#0369A1', bg: '#E0F2FE', border: '#7DD3FC', glow: 'rgba(56,189,248,0.32)',  beam: '#38BDF8' },
    ELITE:    { key: 'ELITE',    name: '엘리트', prob: '5.5%',  color: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE', glow: 'rgba(139,92,246,0.38)',  beam: '#A78BFA' },
    LEGEND:   { key: 'LEGEND',   name: '전설',   prob: '1.5%',  color: '#B45309', bg: '#FEF9C3', border: '#FDE28A', glow: 'rgba(245,158,11,0.45)',  beam: '#FDE047' }
  };

  const EXPRESSIONS = [
    { itemId: 'expr_default', name: '기본 미소', shortName: '기본', emoji: '' },
    { itemId: 'expr_happy',   name: '활짝 웃음', shortName: '웃음', emoji: '' },
    { itemId: 'expr_wink',    name: '상큼 윙크', shortName: '윙크', emoji: '' },
    { itemId: 'expr_love',    name: '하트 눈빛', shortName: '하트', emoji: '' },
    { itemId: 'expr_calm',    name: '평온 힐링', shortName: '평온', emoji: '' },
    { itemId: 'expr_shock',   name: '깜짝 놀람', shortName: '놀람', emoji: '' },
    { itemId: 'expr_pout',    name: '새침 표정', shortName: '새침', emoji: '' },
    { itemId: 'expr_angry',   name: '불꽃 집중', shortName: '집중', emoji: '' },
    { itemId: 'expr_nervous', name: '덜덜 긴장', shortName: '긴장', emoji: '' },
    { itemId: 'expr_cry',     name: '폭풍 눈물', shortName: '눈물', emoji: '' },
    { itemId: 'expr_tired',   name: '피곤 모드', shortName: '피곤', emoji: '' }
  ];

  const EXPR_MAP = {};
  EXPRESSIONS.forEach((e) => { EXPR_MAP[e.itemId] = e; });

  const SLOT_META = {
    hat:    { key: 'hat',    name: '모자', order: 1 },
    outfit: { key: 'outfit', name: '의상', order: 2 },
    hand:   { key: 'hand',   name: '소품', order: 3 },
    bg:     { key: 'bg',     name: '배경', order: 4 },
    expr:   { key: 'expr',   name: '표정', order: 5 }
  };

  const SUMMON_SLOTS = ['hat', 'outfit', 'hand'];

  const AVATAR_THEMES = [
    {
      key: 'casual', charKey: 'mochi', order: 1, rarity: 'COMMON',
      name: '현대 데일리룩', shortName: '데일리룩',
      hatName: '데일리 코튼 볼캡', hatShort: '코튼 볼캡',
      outfitName: '파스텔 후드집업', outfitShort: '파스텔 후드',
      handName: '아이스 커피잔', handShort: '아이스 커피',
      bgName: '햇살 가득 오후 창가', bgShort: '오후 창가'
    },
    {
      key: 'school', charKey: 'mochi', order: 2, rarity: 'COMMON',
      name: '하이스쿨 교복', shortName: '하이스쿨',
      hatName: '단정한 니트 베레모', hatShort: '니트 베레모',
      outfitName: '하이스쿨 동복 재킷', outfitShort: '교복 재킷',
      handName: '만점 국어 단어장', handShort: '국어 단어장',
      bgName: '방과후 노을빛 교실', bgShort: '노을 교실'
    },
    {
      key: 'camping', charKey: 'mochi', order: 3, rarity: 'UNCOMMON',
      name: '캠프파이어 라이프', shortName: '캠프파이어',
      hatName: '탐험가 사파리 모자', hatShort: '사파리 모자',
      outfitName: '포근한 여행자 판초', outfitShort: '캠핑 판초',
      handName: '미니 모닥불 화로', handShort: '모닥불 화로',
      bgName: '타오르는 모닥불 밤하늘', bgShort: '모닥불 밤'
    },
    {
      key: 'cafe', charKey: 'mochi', order: 4, rarity: 'UNCOMMON',
      name: '감성 북카페', shortName: '북카페',
      hatName: '파티시에 크림 베레모', hatShort: '크림 베레모',
      outfitName: '바리스타 앞치마', outfitShort: '앞치마',
      handName: '딸기 케이크 스탠드', handShort: '케이크 세트',
      bgName: '아늑한 북카페 가렌드', bgShort: '북카페'
    },
    {
      key: 'knight', charKey: 'mochi', order: 5, rarity: 'RARE',
      name: '중세 왕국 기사단', shortName: '왕국 기사단',
      hatName: '은빛 기사단 철투구', hatShort: '기사 철투구',
      outfitName: '왕국 기사 플레이트 갑주', outfitShort: '기사 갑주',
      handName: '바위 제단 수호검', handShort: '수호의 성검',
      bgName: '왕국 성채의 푸른 깃발', bgShort: '왕국 성채'
    },
    {
      key: 'seonbi', charKey: 'mochi', order: 6, rarity: 'RARE',
      name: '성균관 선비와 고전', shortName: '성균관 선비',
      hatName: '정갈한 선비 흑립(갓)', hatShort: '선비 갓',
      outfitName: '쪽빛 성균관 유생 도포', outfitShort: '유생 도포',
      handName: '백자 필통과 고전 족자', handShort: '필통과 족자',
      bgName: '보름달과 매화 수묵화', bgShort: '달빛 매화'
    },
    {
      key: 'wizard', charKey: 'mochi', order: 7, rarity: 'ELITE',
      name: '별빛 마법학회', shortName: '별빛 마법사',
      hatName: '별장식 대마법사 고깔', hatShort: '마법사 고깔',
      outfitName: '아스트랄 벨벳 로브', outfitShort: '벨벳 로브',
      handName: '마력 수정구슬 제단', handShort: '수정구슬',
      bgName: '고대 한글 룬 마법진', bgShort: '룬 마법진'
    },
    {
      key: 'cyber', charKey: 'mochi', order: 8, rarity: 'ELITE',
      name: '네온 사이버펑크', shortName: '사이버 러너',
      hatName: '홀로그램 네온 헤드셋', hatShort: '네온 헤드셋',
      outfitName: '사이버 테크웨어 재킷', outfitShort: '테크웨어',
      handName: '네온 에너지 블레이드 독', handShort: '에너지 블레이드',
      bgName: '디지털 매트릭스 오라', bgShort: '디지털 오라'
    },
    {
      key: 'royal', charKey: 'mochi', order: 9, rarity: 'LEGEND',
      name: '태양의 황실 성기사', shortName: '황실 성기사',
      hatName: '루비 황금 대왕관', hatShort: '황금 대왕관',
      outfitName: '크림슨 황제 벨벳 망토', outfitShort: '황제 망토',
      handName: '황금 만년필 성검 단상', handShort: '만년필 성검',
      bgName: '찬란한 천상의 황금 날개', bgShort: '황금 성전'
    },
    {
      key: 'cosmic', charKey: 'mochi', order: 10, rarity: 'LEGEND',
      name: '은하수 성좌의 신화', shortName: '은하수 신화',
      hatName: '초승달 성좌 티아라', hatShort: '성좌 티아라',
      outfitName: '오로라 성운 드레스 코트', outfitShort: '성운 코트',
      handName: '은하수 초승달 천구의', handShort: '초승달 천구의',
      bgName: '신비한 우주 오로라 유성우', bgShort: '우주 오로라'
    }
  ];

  const THEME_MAP = {};
  const HATS = [];
  const OUTFITS = [];
  const HANDS = [];
  const PARTS = [];
  const BACKGROUNDS = [];
  const AVATAR_CATALOG = [];
  const CATALOG_MAP = {};

  function registerTheme(th) {
    if (!th || !th.key || THEME_MAP[th.key]) return;
    if (!th.charKey) th.charKey = 'mochi';
    if (!AVATAR_THEMES.includes(th)) AVATAR_THEMES.push(th);
    THEME_MAP[th.key] = th;

    const partDefs = [
      { slot: 'hat',    slotName: '모자', full: th.hatName || `${th.shortName || th.name} 모자`,    short: th.hatShort || '모자',   arr: HATS },
      { slot: 'outfit', slotName: '의상', full: th.outfitName || `${th.shortName || th.name} 의상`, short: th.outfitShort || '의상', arr: OUTFITS },
      { slot: 'hand',   slotName: '소품', full: th.handName || `${th.shortName || th.name} 소품`,   short: th.handShort || '소품',   arr: HANDS }
    ];

    partDefs.forEach((pd) => {
      const entry = {
        itemId: `${th.key}_${pd.slot}`,
        themeKey: th.key,
        charKey: th.charKey,
        themeName: th.name,
        themeShort: th.shortName || th.name,
        themeOrder: th.order || AVATAR_THEMES.length,
        slot: pd.slot,
        slotName: pd.slotName,
        rarity: th.rarity || 'COMMON',
        itemName: pd.full,
        shortName: pd.short
      };
      pd.arr.push(entry);
      PARTS.push(entry);
      AVATAR_CATALOG.push(entry);
      CATALOG_MAP[entry.itemId] = entry;
    });

    if (th.bgName) {
      const bgEntry = {
        itemId: `${th.key}_bg`,
        themeKey: th.key,
        charKey: th.charKey,
        themeName: th.name,
        themeShort: th.shortName || th.name,
        themeOrder: th.order || AVATAR_THEMES.length,
        slot: 'bg',
        slotName: '배경',
        rarity: th.rarity || 'COMMON',
        itemName: th.bgName,
        shortName: th.bgShort || th.bgName,
        isCodexReward: true
      };
      BACKGROUNDS.push(bgEntry);
      AVATAR_CATALOG.push(bgEntry);
      CATALOG_MAP[bgEntry.itemId] = bgEntry;
    }
  }

  AVATAR_THEMES.slice().forEach(registerTheme);

  const PART_LAYOUT = {
    casual_hat:   { x: 94.2, y: -55.5, w: 367.8, h: 219.5 },
    school_hat:   { x: 118.0, y: -49.0, w: 386.0, h: 228.2 },
    camping_hat:  { x: 78.0, y: -56.0, w: 446.0, h: 257.9 },
    cafe_hat:     { x: 96.0,  y: -52.0,  w: 404.0, h: 220.4 },
    knight_hat:   { x: 109.0, y: -124.0, w: 382.0, h: 298.1 },
    seonbi_hat:   { x: 42.0,  y: -72.0,  w: 514.0, h: 241.4 },
    wizard_hat:   { x: 35.6,  y: -129.2, w: 528.0, h: 370.7 },
    cyber_hat:    { x: 32.2,  y: -25.6,  w: 536.0, h: 337.9 },
    royal_hat:    { x: 117.5, y: -109.9, w: 362.0, h: 282.5 },
    cosmic_hat:   { x: 58.5,  y: -81.0,  w: 480.0, h: 271.3 },

    casual_outfit:  { x: 142.1, y: 334.6, w: 308.0, h: 290.8, layer: 'OVER_NECK' },
    school_outfit:  { x: 144.8, y: 353.0, w: 302.5, h: 271.0, layer: 'OVER_NECK' },
    camping_outfit: { x: 142.5, y: 345.0, w: 310.0, h: 279.5, layer: 'OVER_NECK' },
    cafe_outfit:    { x: 144.0, y: 351.0,  w: 304.0, h: 273.0, layer: 'OVER_NECK' },
    knight_outfit:  { x: 111.0, y: 335.0,  w: 380.0, h: 290.0, layer: 'OVER_NECK' },
    seonbi_outfit:  { x: 131.5, y: 346.5,  w: 336.0, h: 278.5, layer: 'OVER_NECK' },
    wizard_outfit:  { x: 129.5, y: 321.3,  w: 338.4, h: 303.9, layer: 'OVER_NECK' },
    cyber_outfit:   { x: 133.6, y: 318.0,  w: 331.6, h: 306.3, layer: 'OVER_NECK' },
    royal_outfit:   { x: 47.7,  y: 316.4,  w: 506.0, h: 308.0, layer: 'OVER_NECK' },
    cosmic_outfit:  { x: 76.0,  y: 323.5,  w: 446.0, h: 301.5, layer: 'OVER_NECK' },

    casual_hand:  { x: 446.4, y: 449.0, w: 99.1, h: 172.0, grounded: true },
    school_hand:  { x: 432.0, y: 493.7, w: 144.0, h: 128.3, grounded: true },
    camping_hand: { x: 428.0, y: 456.0, w: 148.0, h: 166.0, grounded: true },
    cafe_hand:    { x: 428.0, y: 492.0,  w: 150.8, h: 129.8, grounded: true },
    knight_hand:  { x: 444.0, y: 432.0,  w: 111.1, h: 190.0, grounded: true },
    seonbi_hand:  { x: 444.0, y: 432.0,  w: 110.7, h: 190.0, grounded: true },
    wizard_hand:  { x: 428.0, y: 486.5,  w: 148.8, h: 135.5, grounded: true },
    cyber_hand:   { x: 446.0, y: 432.0,  w: 107.8, h: 190.0, grounded: true },
    royal_hand:   { x: 453.4, y: 432.0,  w: 93.3,  h: 190.0, grounded: true },
    cosmic_hand:  { x: 432.2, y: 432.0,  w: 135.5, h: 190.0, grounded: true }
  };

  function isOnesieOutfit(outfitId) {
    if (!outfitId || !PART_LAYOUT[outfitId]) return false;
    const L = PART_LAYOUT[outfitId].layer;
    return L === 'ONESIE_FACE' || L === 'FULL_SKIN';
  }

  function getAssetUrl(name) {
    return `${ASSET_BASE}${name}.webp${ASSET_VER}`;
  }

  function injectAvatarStylesOnce() {
    if (document.getElementById('mvAvatarPartsV12Style')) return;

    const defsWrap = document.createElement('div');
    defsWrap.id = 'mvAvatarPartsV12Defs';
    defsWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsWrap.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id="mvStageRoundClipV12">
            <rect x="0" y="-185" width="600" height="845" rx="84" ry="84"/>
          </clipPath>
          <clipPath id="mvMascotHeadSeamlessClipV12">
            <path d="M 70,-180 H 530 V 324 C 530,353 438,366 300,366 C 162,366 70,353 70,324 Z"/>
          </clipPath>
          <clipPath id="mvMascotUpperWithBibClipV12">
            <path d="M 50,-180 H 550 V 374 L 386,375 L 364,418 Q 298,434 232,418 L 208,367 L 50,365 Z"/>
          </clipPath>
          <clipPath id="mvMascotInnerFaceDefaultV12">
            <ellipse cx="298" cy="242" rx="160" ry="120"/>
          </clipPath>
          <clipPath id="mvMascotTorsoOnlyClipV12">
            <path d="M 70,320 C 162,350 438,350 530,320 V 660 H 70 Z"/>
          </clipPath>
          <!-- 양옆 후드·옷깃을 자르지 않는 깊은 U자형 앞깃 클립 (구버전 의상 하위 호환용) -->
          <clipPath id="mvOutfitFrontCollarClipV12">
            <path d="M 50,295 L 220,295 Q 300,395 380,295 L 550,295 L 550,660 L 50,660 Z"/>
          </clipPath>
          <clipPath id="mvOutfitHighFurCollarClipV12">
            <path d="M 50,285 L 225,285 Q 300,375 375,285 L 550,285 L 550,660 L 50,660 Z"/>
          </clipPath>
          <radialGradient id="mvDefaultStudioBgV12" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="72%" stop-color="#FAF9F6"/>
            <stop offset="100%" stop-color="#F3F1EC"/>
          </radialGradient>
        </defs>
      </svg>
    `;
    document.body.appendChild(defsWrap);

    const st = document.createElement('style');
    st.id = 'mvAvatarPartsV12Style';
    st.textContent = `
      @keyframes mvFootBreathV9 {
        0%, 100% { transform: scale(1.008, 0.992); }
        50%      { transform: scale(0.992, 1.012); }
      }
      @keyframes mvUnifiedBodySwayV12 {
        0%, 100% { transform: rotate(-0.85deg); }
        50%      { transform: rotate(0.85deg); }
      }
      @keyframes mvHandFollowSwingV9 {
        0%, 100% { transform: rotate(-2.0deg); }
        50%      { transform: rotate(2.2deg); }
      }
      @keyframes mvFloorPropIdleV9 {
        0%, 100% { transform: scale(1.005, 0.995); }
        50%      { transform: scale(0.995, 1.008); }
      }
      .mv-avatar-svg { display: block; user-select: none; -webkit-user-drag: none; overflow: hidden; }
      .mv-avatar-svg.is-fullbody { border-radius: 20px; }
      .mv-header-avatar-btn .mv-avatar-svg,
      .mv-mascot-stage-figure .mv-avatar-svg,
      .league-member-avatar .mv-avatar-svg,
      .podium-avatar .mv-avatar-svg {
        width: 100% !important;
        height: 100% !important;
        display: block;
      }
      .mv-avatar-svg .mv-css-foot-breath {
        animation: mvFootBreathV9 3.2s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-avatar-svg .mv-css-torso-sway {
        animation: mvUnifiedBodySwayV12 3.6s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-avatar-svg .mv-css-hand-swing {
        animation: mvHandFollowSwingV9 3.2s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-avatar-svg .mv-css-floor-prop {
        animation: mvFloorPropIdleV9 3.2s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-part-img-thumb {
        width: 100%; height: 100%; object-fit: contain; display: block;
        pointer-events: none;
      }
      .mv-part-img-thumb.bg-cover { object-fit: cover; border-radius: 11px; }
    `;
    document.head.appendChild(st);
  }

  function normalizeEquippedParts(raw) {
    if (!raw) return {};
    if (typeof raw === 'string') {
      const tk = raw.replace(/_costume$/, '');
      if (THEME_MAP[tk]) {
        return { hat: `${tk}_hat`, outfit: `${tk}_outfit`, hand: `${tk}_hand` };
      }
      return {};
    }
    if (typeof raw !== 'object') return {};

    const out = {};
    if (raw.expr && EXPR_MAP[raw.expr]) out.expr = raw.expr;
    if (raw.bg && CATALOG_MAP[raw.bg] && CATALOG_MAP[raw.bg].slot === 'bg') out.bg = raw.bg;

    if (raw.hat && PART_LAYOUT[raw.hat]) out.hat = raw.hat;
    if (raw.outfit && PART_LAYOUT[raw.outfit]) out.outfit = raw.outfit;
    if (raw.hand && PART_LAYOUT[raw.hand]) out.hand = raw.hand;

    if (raw.costume && typeof raw.costume === 'string') {
      const tk = raw.costume.replace(/_costume$/, '');
      if (THEME_MAP[tk]) {
        if (!out.hat) out.hat = `${tk}_hat`;
        if (!out.outfit) out.outfit = `${tk}_outfit`;
        if (!out.hand) out.hand = `${tk}_hand`;
      }
    }

    // 인형탈·풀스킨 착용 시 모자 겹침 자동 방지
    if (out.outfit && isOnesieOutfit(out.outfit)) {
      delete out.hat;
    }
    return out;
  }

  function renderPartImageLayer(itemId, extraClipId) {
    if (!itemId || !PART_LAYOUT[itemId]) return '';
    const p = PART_LAYOUT[itemId];
    const cx = (p.x + p.w / 2).toFixed(1);
    const cy = (p.y + p.h / 2).toFixed(1);
    const rotAttr = p.rot ? ` transform="rotate(${p.rot} ${cx} ${cy})"` : '';
    const clipAttr = extraClipId ? ` clip-path="url(#${extraClipId})"` : '';
    return `<image href="${getAssetUrl(itemId)}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" preserveAspectRatio="xMidYMid meet"${rotAttr}${clipAttr}/>`;
  }

  // 의상 4모드 + 바닥 세우기형 소품 통합 관절 렌더러
  function renderRiggedFigureSvg(equippedOrTheme, exprKey, opts) {
    injectAvatarStylesOnce();
    const o = opts || {};
    const useStudioIds = Boolean(o.studioIds);
    const cssAnim = Boolean(o.cssAnimate && !useStudioIds);

    const norm = normalizeEquippedParts(equippedOrTheme);
    const resolvedExpr = (exprKey && EXPR_MAP[exprKey]) ? exprKey : (norm.expr || 'expr_default');

    const charMeta = CHARACTER_MAP.mochi;
    const jFoot = charMeta.joints.foot;
    const jTorso = charMeta.joints.torso;
    const jNeck = charMeta.joints.neck;
    const jHand = charMeta.joints.handR;

    const outfitId = norm.outfit || '';
    const outfitCfg = outfitId ? PART_LAYOUT[outfitId] : null;
    const layerMode = (outfitCfg && outfitCfg.layer) ? outfitCfg.layer : (outfitCfg ? 'SANDWICH' : 'NONE');
    const lockNeck = (layerMode === 'ONESIE_FACE' || layerMode === 'FULL_SKIN');

    // 2등신 모찌 일체형 리깅: 목 절단 회전을 원천 제거하고 전신이 한 덩어리 모찌처럼 탄성 호흡·스웨이!
    const rootAttr = useStudioIds ? ' id="mvRigRoot"' : (cssAnim ? ' class="mv-css-foot-breath"' : '');
    const torsoAttr = useStudioIds ? ' id="mvRigTorso"' : (cssAnim ? ' class="mv-css-torso-sway"' : '');
    const headAttr = useStudioIds ? ' id="mvRigHead" data-lock-rot="1"' : '';

    // 소품: 바닥 세우기형(grounded:true) vs 구버전 손 부착형 분기
    const handId = norm.hand || '';
    const handCfg = handId ? PART_LAYOUT[handId] : null;
    const isGroundedProp = Boolean(handCfg && handCfg.grounded);

    let attachedHandSvg = '';
    let groundedPropSvg = '';

    if (handId && handCfg) {
      if (isGroundedProp) {
        const px = Number((handCfg.x + handCfg.w / 2).toFixed(1));
        const py = Number((handCfg.y + handCfg.h).toFixed(1));
        const propAttr = useStudioIds ? ' id="mvRigFloorProp"' : (cssAnim ? ' class="mv-css-floor-prop"' : '');
        groundedPropSvg = `
          <ellipse cx="${px}" cy="${(py + 3).toFixed(1)}" rx="${Math.round(handCfg.w * 0.38)}" ry="9" fill="rgba(25,31,40,0.09)"/>
          <g transform="translate(${px}, ${py})">
            <g${propAttr}>
              <g transform="translate(${-px}, ${-py})">
                ${renderPartImageLayer(handId)}
              </g>
            </g>
          </g>
        `;
      } else {
        const handAttr = useStudioIds ? ' id="mvRigHand"' : (cssAnim ? ' class="mv-css-hand-swing"' : '');
        attachedHandSvg = `
          <g transform="translate(${jHand.x}, ${jHand.y})">
            <g${handAttr}>
              <g transform="translate(${-jHand.x}, ${-jHand.y})">
                ${renderPartImageLayer(handId)}
              </g>
            </g>
          </g>
        `;
      }
    }

    const hatPropSvg = (!lockNeck && norm.hat) ? renderPartImageLayer(norm.hat) : '';
    let torsoChildrenSvg = '';

    if (layerMode === 'NONE') {
      // 기본 모찌(의상 미착용): 클립 분할 없는 통짜 1장 렌더링 -> 점프·드래그 시에도 머리·몸통 분리 0%!
      torsoChildrenSvg = `
        <g${headAttr}>
          <image href="${getAssetUrl(resolvedExpr)}" x="0" y="0" width="600" height="660"/>
          ${hatPropSvg}
        </g>
        ${attachedHandSvg}
      `;
    } else if (layerMode === 'OVER_NECK') {
      // 신규 표준 의상: 머리+브이넥 피부를 단일 클립 1장으로 통합하고 의상과 일체화 -> 분리·옷깃 미끄러짐 0%!
      torsoChildrenSvg = `
        <g${headAttr}>
          <path d="M 208,346 H 386 L 364,418 Q 298,434 232,418 Z" fill="#FDEED6"/>
          <image href="${getAssetUrl(resolvedExpr)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotUpperWithBibClipV12)"/>
          ${hatPropSvg}
          ${renderPartImageLayer(outfitId)}
        </g>
        ${attachedHandSvg}
      `;
    } else if (layerMode === 'ONESIE_FACE') {
      // 토끼 인형탈 · 동물잠옷 일체형: 바깥 대머리 외곽선을 숨기고 얼굴 구멍 안쪽 표정만 표시 + 통짜 인형탈 전면 배치!
      let customClipDefs = '';
      let faceClipRef = 'mvMascotInnerFaceDefaultV12';
      if (outfitCfg.fcx && outfitCfg.fcy && outfitCfg.frx && outfitCfg.fry) {
        faceClipRef = `mvOnesieClip_${outfitId}`;
        customClipDefs = `<defs><clipPath id="${faceClipRef}"><ellipse cx="${outfitCfg.fcx}" cy="${outfitCfg.fcy}" rx="${outfitCfg.frx}" ry="${outfitCfg.fry}"/></clipPath></defs>`;
      }
      const innerFaceSvg = `<image href="${getAssetUrl(resolvedExpr)}" x="0" y="0" width="600" height="660" clip-path="url(#${faceClipRef})"/>`;
      torsoChildrenSvg = `
        ${customClipDefs}
        <g${headAttr}>
          ${innerFaceSvg}
          ${renderPartImageLayer(outfitId)}
        </g>
        ${attachedHandSvg}
      `;
    } else if (layerMode === 'FULL_SKIN') {
      // 풀페이스 완전 변신 스킨
      torsoChildrenSvg = `
        ${renderPartImageLayer(outfitId)}
        ${attachedHandSvg}
      `;
    } else {
      // 구버전 단품 의상 하위 호환 (깊은 U자 클립)
      const collarClip = (outfitCfg && outfitCfg.highCollar) ? 'mvOutfitHighFurCollarClipV12' : 'mvOutfitFrontCollarClipV12';
      const headSvg = `<image href="${getAssetUrl(resolvedExpr)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotHeadSeamlessClipV12)"/>`;
      torsoChildrenSvg = `
        ${renderPartImageLayer(outfitId)}
        <g${headAttr}>
          ${headSvg}
          ${hatPropSvg}
        </g>
        ${renderPartImageLayer(outfitId, collarClip)}
        ${attachedHandSvg}
      `;
    }

    return `
      <g transform="translate(${jFoot.x}, ${jFoot.y})">
        <g${rootAttr}>
          <g transform="translate(${-jFoot.x}, ${-jFoot.y})">
            <g transform="translate(${jTorso.x}, ${jTorso.y})">
              <g${torsoAttr}>
                <g transform="translate(${-jTorso.x}, ${-jTorso.y})">
                  ${torsoChildrenSvg}
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
      ${groundedPropSvg}
    `;
  }

  function renderMadeVocaAvatar(equippedObj, opts) {
    injectAvatarStylesOnce();
    const norm = normalizeEquippedParts(equippedObj);
    const o = opts || {};
    const size = Number(o.size) || 140;
    const showBg = (o.showBg !== false);
    const animate = (o.animate !== false);
    const fullBody = Boolean(o.fullBody);

    let exprKey = norm.expr || 'expr_default';
    if (o.happy) {
      exprKey = (exprKey === 'expr_happy') ? 'expr_love' : 'expr_happy';
    }

    // 프로필 네모칸용 살짝 확대(상반신~3/4 포트레이트) vs 전체 전신(fullBody) 뷰박스 산출
    let vx = 20;
    let vy = -28;
    let vw = 560;
    let vh = 596;

    if (fullBody) {
      vx = 0;
      vy = -170;
      vw = 600;
      vh = 830;
    } else {
      const hatTop = (norm.hat && PART_LAYOUT[norm.hat]) ? Number(PART_LAYOUT[norm.hat].y) : 74;
      const outfitTop = (norm.outfit && PART_LAYOUT[norm.outfit]) ? Number(PART_LAYOUT[norm.outfit].y) : 340;
      const topY = Math.min(74, hatTop, outfitTop);

      if (topY < -85) {
        // 마법사 고깔·기사 투구·황금 대왕관 등 높은 모자도 끝이 잘리지 않으면서 살짝 확대
        vx = 20;
        vy = -146;
        vw = 560;
        vh = 640;
      } else if (topY <= 20) {
        // 일반·중간 높이 모자 및 인형탈 착용 시 살짝 확대
        vx = 20;
        vy = -96;
        vw = 560;
        vh = 608;
      }
    }

    const h = Math.round(size * (vh / vw));

    // 어떤 비율의 네모칸에서도 좌우·상하 양옆 잘림이 발생하지 않도록 풀블리드 배경 렌더링
    const bgW = Math.ceil(Math.max(vw, vh * 1.35) + 48);
    const bgH = Math.ceil(Math.max(vh, vw / 0.72) + 48);
    const bgX = Math.floor(vx + vw / 2 - bgW / 2);
    const bgY = Math.floor(vy + vh / 2 - bgH / 2);

    let bgLayer = '';
    if (showBg) {
      bgLayer = `<rect x="${bgX}" y="${bgY}" width="${bgW}" height="${bgH}" fill="url(#mvDefaultStudioBgV12)"/>`;
      if (norm.bg && CATALOG_MAP[norm.bg]) {
        bgLayer += `<image href="${getAssetUrl(norm.bg)}" x="${bgX}" y="${bgY}" width="${bgW}" height="${bgH}" preserveAspectRatio="xMidYMid slice"/>`;
      }
      if (fullBody) {
        bgLayer += `<ellipse cx="298" cy="626" rx="148" ry="20" fill="rgba(25,31,40,0.09)"/>`;
      }
    }

    const riggedSvg = renderRiggedFigureSvg(norm, exprKey, { cssAnimate: animate, studioIds: false });
    const cls = fullBody ? 'mv-avatar-svg is-fullbody' : 'mv-avatar-svg is-portrait';

    return `<svg class="${cls}" width="${size}" height="${h}" viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      ${bgLayer}
      ${riggedSvg}
    </svg>`;
  }

  function renderAvatarPartThumb(itemId, sizePx) {
    injectAvatarStylesOnce();
    const sz = Number(sizePx) || 56;

    if (EXPR_MAP[itemId]) {
      return `<svg class="mv-avatar-svg" width="${sz}" height="${sz}" viewBox="95 55 410 350" xmlns="http://www.w3.org/2000/svg">
        <image href="${getAssetUrl(itemId)}" x="0" y="0" width="600" height="660"/>
      </svg>`;
    }

    const item = CATALOG_MAP[itemId];
    if (!item) return '';

    const isBg = (item.slot === 'bg');
    const padPx = isBg ? 0 : Math.max(2, Math.round(sz * 0.05));
    return `<div style="width:${sz}px;height:${sz}px;padding:${padPx}px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
      <img src="${getAssetUrl(itemId)}" alt="${item.shortName || item.itemName}" class="mv-part-img-thumb ${isBg ? 'bg-cover' : ''}" loading="lazy" decoding="async">
    </div>`;
  }

  window.MadeVocaAvatar = {
    ASSET_BASE,
    ASSET_VER,
    CHARACTERS: AVATAR_CHARACTERS,
    CHARACTER_MAP,
    RARITY_META,
    EXPRESSIONS,
    EXPR_MAP,
    SLOT_META,
    SUMMON_SLOTS,
    THEMES: AVATAR_THEMES,
    THEME_MAP,
    HATS,
    OUTFITS,
    HANDS,
    PARTS,
    BACKGROUNDS,
    CATALOG: AVATAR_CATALOG,
    CATALOG_MAP,
    PART_LAYOUT,
    isOnesieOutfit,
    registerTheme,
    normalizeEquippedParts,
    injectStyles: injectAvatarStylesOnce,
    getAssetUrl,
    renderPartImageLayer,
    renderRiggedFigureSvg,
    getTarotBackUrl: function () { return getAssetUrl('tarot_back'); },
    getItem: function (id) { return CATALOG_MAP[id] || EXPR_MAP[id] || null; },
    renderAvatar: renderMadeVocaAvatar,
    renderPartThumb: renderAvatarPartThumb
  };
})();
