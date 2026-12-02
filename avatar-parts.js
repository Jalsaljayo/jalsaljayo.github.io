// ============================================================================
// 메이드보카 (MadeVoca) 고화질 원화 아바타 & 11종 표정 & 50종 파츠 엔진 (avatar-parts.js v4)
// - 3중 샌드위치 옷깃 마스킹([의상 뒷깃] -> [마스코트 얼굴·턱선] -> [의상 앞깃·넥타이·퍼 칼라])
// - 안경 코받침·모자 챙·선비 갓끈 픽셀 정밀 캘리브레이션 + 상단 여유 뷰박스(0 -185 600 845)
// ============================================================================
(function () {
  'use strict';

  const ASSET_BASE = './assets/avatar/';
  const ASSET_VER = '?v=20261202_hd7';

  const RARITY_META = {
    COMMON:   { key: 'COMMON',   name: '일반',   prob: '50%',   color: '#526071', bg: '#F1F5F9', border: '#CBD5E1', glow: 'rgba(100,116,139,0.25)', beam: '#94A3B8' },
    UNCOMMON: { key: 'UNCOMMON', name: '고급',   prob: '28%',   color: '#15803D', bg: '#DCFCE7', border: '#6EE7B7', glow: 'rgba(16,185,129,0.35)',  beam: '#34D399' },
    RARE:     { key: 'RARE',     name: '레어',   prob: '15%',   color: '#0369A1', bg: '#E0F2FE', border: '#60A5FA', glow: 'rgba(56,189,248,0.45)',  beam: '#38BDF8' },
    ELITE:    { key: 'ELITE',    name: '엘리트', prob: '5.5%',  color: '#7E22CE', bg: '#F3E8FF', border: '#C084FC', glow: 'rgba(168,85,247,0.55)',  beam: '#C084FC' },
    LEGEND:   { key: 'LEGEND',   name: '전설',   prob: '1.5%',  color: '#B45309', bg: '#FEF3C7', border: '#FBBF24', glow: 'rgba(251,191,36,0.72)',  beam: '#FDE047' }
  };

  const EXPRESSIONS = [
    { itemId: 'expr_default', name: '기본 미소',   emoji: '😊' },
    { itemId: 'expr_happy',   name: '활짝 웃음',   emoji: '😄' },
    { itemId: 'expr_wink',    name: '상큼 윙크',   emoji: '😉' },
    { itemId: 'expr_love',    name: '하트 뿅뿅',   emoji: '😍' },
    { itemId: 'expr_calm',    name: '평온 힐링',   emoji: '😌' },
    { itemId: 'expr_shock',   name: '깜짝 놀람',   emoji: '😮' },
    { itemId: 'expr_pout',    name: '새침 뾰로통', emoji: '😒' },
    { itemId: 'expr_angry',   name: '불꽃 집중',   emoji: '😠' },
    { itemId: 'expr_nervous', name: '덜덜 긴장',   emoji: '😰' },
    { itemId: 'expr_cry',     name: '폭풍 눈물',   emoji: '😭' },
    { itemId: 'expr_tired',   name: '다크서클',    emoji: '🫩' }
  ];

  const EXPR_MAP = {};
  EXPRESSIONS.forEach((e) => { EXPR_MAP[e.itemId] = e; });

  const SLOT_META = {
    expr:   { key: 'expr',   name: '표정',   icon: '😊', order: 0 },
    outfit: { key: 'outfit', name: '의상',   icon: '👗', order: 1 },
    hat:    { key: 'hat',    name: '모자',   icon: '🎩', order: 2 },
    face:   { key: 'face',   name: '얼굴',   icon: '👓', order: 3 },
    hand:   { key: 'hand',   name: '손소품', icon: '🪄', order: 4 },
    bg:     { key: 'bg',     name: '배경',   icon: '🌅', order: 5 }
  };

  const AVATAR_THEMES = [
    { key: 'casual',  order: 1,  name: '현대 데일리룩',     rarity: 'COMMON',   desc: '산뜻한 캠퍼스 산책 코디',         items: ['데일리 코튼 볼캡', '파스텔 후드집업', '블랙 뿔테 안경', '아이스 텀블러', '햇살 가득 오후 창가'] },
    { key: 'school',  order: 2,  name: '하이스쿨 교복',     rarity: 'COMMON',   desc: '방과후 교실의 단정한 설렘',       items: ['단정한 니트 베레모', '하이스쿨 동복 재킷', '모범생 동글이 안경', '만점 국어 단어장', '방과후 노을빛 교실'] },
    { key: 'camping', order: 3,  name: '캠프파이어 라이프', rarity: 'UNCOMMON', desc: '모닥불 옆 류트 선율과 별밤',       items: ['탐험가 사파리 모자', '포근한 여행자 판초', '모험가 반창고 볼터치', '음유시인 나무 류트', '타오르는 모닥불 밤하늘'] },
    { key: 'cafe',    order: 4,  name: '감성 북카페',       rarity: 'UNCOMMON', desc: '달콤한 디저트와 책 향기',         items: ['파티시에 크림 베레모', '바리스타 스트라이프 앞치마', '달콤 하트 블러셔', '딸기 쇼트케이크 포크', '아늑한 북카페 가렌드'] },
    { key: 'knight',  order: 5,  name: '중세 왕국 기사단',   rarity: 'RARE',     desc: '맹세를 지키는 은빛 성채의 검',     items: ['은빛 기사단 철투구', '왕국 기사 플레이트 갑주', '기사단장의 외알안경', '수호자의 실버 롱소드', '왕국 성채의 푸른 깃발'] },
    { key: 'seonbi',  order: 6,  name: '성균관 선비와 고전', rarity: 'RARE',     desc: '달빛 아래 시를 읊는 풍류 유생',   items: ['정갈한 선비 흑립(갓)', '쪽빛 성균관 유생 도포', '홍매화 꽃잎 볼장식', '고전시가 비단 족자', '보름달과 매화 수묵화'] },
    { key: 'wizard',  order: 7,  name: '별빛 마법학회',     rarity: 'ELITE',    desc: '고대 한글 룬을 깨우는 대마법사',   items: ['별장식 대마법사 고깔', '아스트랄 벨벳 로브', '신비한 황금 룬 모노클', '마력 보주 스태프', '고대 한글 룬 마법진'] },
    { key: 'cyber',   order: 8,  name: '네온 사이버펑크',   rarity: 'ELITE',    desc: '미래 도시의 홀로그램 러너',       items: ['홀로그램 네온 헤드셋', '사이버 테크웨어 재킷', '네온 스카우터 바이저', '플라즈마 에너지 블레이드', '디지털 매트릭스 오라'] },
    { key: 'royal',   order: 9,  name: '태양의 황실 성기사', rarity: 'LEGEND',   desc: '천상의 날개와 황금 성검의 주인',   items: ['루비 황금 대왕관', '크림슨 황제 벨벳 망토', '황금 월계수 눈가 장식', '전설의 황금 만년필 성검', '찬란한 천상의 황금 날개'] },
    { key: 'cosmic',  order: 10, name: '은하수 성좌의 신화', rarity: 'LEGEND',   desc: '밤하늘 별자리를 수놓는 신화 예복', items: ['초승달 성좌 티아라', '오로라 성운 드레스 코트', '스타더스트 별빛 안광', '은하수 깃펜 홀(Scepter)', '신비한 우주 오로라 유성우'] }
  ];

  const SLOTS_ORDER = ['hat', 'outfit', 'face', 'hand', 'bg'];
  const AVATAR_CATALOG = [];
  const CATALOG_MAP = {};

  AVATAR_THEMES.forEach((th) => {
    SLOTS_ORDER.forEach((slotKey, idx) => {
      const id = `${th.key}_${slotKey}`;
      const entry = {
        itemId: id,
        themeKey: th.key,
        themeName: th.name,
        themeDesc: th.desc,
        themeOrder: th.order,
        slot: slotKey,
        slotName: SLOT_META[slotKey].name,
        rarity: th.rarity,
        itemName: th.items[idx]
      };
      AVATAR_CATALOG.push(entry);
      CATALOG_MAP[id] = entry;
    });
  });

  // --------------------------------------------------------------------------
  // 600×660 마스코트 기준 전수 계측 피팅 좌표 (viewBox: "0 -185 600 845")
  // - 머리: x=116..483 (w=368, cx=300), 정수리 y=74, 눈썹 y=183, 눈 중심 y=241 (좌 235 / 우 354, 미간 295)
  // - 턱·목선 y=365..374, 발끝 y=620
  // --------------------------------------------------------------------------
  const PART_LAYOUT = {
    // [모자 10종 — 눈썹(y=183)과 눈망울을 가리지 않고 이마·정수리에 자연스럽게 안착]
    casual_hat:   { x: 72,  y: -58,  w: 420, h: 273 },
    school_hat:   { x: 100, y: -74,  w: 400, h: 282 },
    camping_hat:  { x: 84,  y: -84,  w: 432, h: 295 },
    cafe_hat:     { x: 104, y: -136, w: 392, h: 337 },
    knight_hat:   { x: 170, y: -142, w: 264, h: 350, rot: -4 },
    seonbi_hat:   { x: 42,  y: -34,  w: 516, h: 500 },
    wizard_hat:   { x: 82,  y: -178, w: 436, h: 387 },
    cyber_hat:    { x: 64,  y: 56,   w: 472, h: 318 },
    royal_hat:    { x: 162, y: -96,  w: 276, h: 234 },
    cosmic_hat:   { x: 108, y: -38,  w: 384, h: 290 },

    // [한벌 의상 10종 — 목선 y=365 & 발끝 y=640 완벽 일체형 핏]
    casual_outfit:  { x: 145, y: 326, w: 302, h: 316 },
    school_outfit:  { x: 150, y: 330, w: 292, h: 314 },
    camping_outfit: { x: 139, y: 326, w: 314, h: 315 },
    cafe_outfit:    { x: 155, y: 332, w: 282, h: 313 },
    knight_outfit:  { x: 149, y: 324, w: 296, h: 320 },
    seonbi_outfit:  { x: 146, y: 330, w: 300, h: 320 },
    wizard_outfit:  { x: 142, y: 326, w: 308, h: 318 },
    cyber_outfit:   { x: 153, y: 324, w: 286, h: 320 },
    royal_outfit:   { x: 146, y: 318, w: 300, h: 334, highCollar: true },
    cosmic_outfit:  { x: 148, y: 328, w: 296, h: 322 },

    // [얼굴 악세서리 10종 — 반측면 안경다리 원근 코받침(0.385W -> x=296) 정밀 정렬]
    casual_face:  { x: 172, y: 176, w: 328, h: 141 },
    school_face:  { x: 170, y: 177, w: 328, h: 139 },
    camping_face: { x: 240, y: 242, w: 118, h: 48 },
    cafe_face:    { x: 148, y: 202, w: 304, h: 170 },
    knight_face:  { x: 296, y: 176, w: 142, h: 218 },
    seonbi_face:  { x: 356, y: 130, w: 138, h: 107 },
    wizard_face:  { x: 302, y: 172, w: 126, h: 237 },
    cyber_face:   { x: 144, y: 162, w: 312, h: 168 },
    royal_face:   { x: 166, y: 52,  w: 268, h: 262 },
    cosmic_face:  { x: 144, y: 210, w: 312, h: 145 },

    // [손소품 10종 — 오른손 파지 위치 & 마법 무기 부유 모션]
    casual_hand:  { x: 432, y: 402, w: 98,  h: 192, rot: -6 },
    school_hand:  { x: 424, y: 392, w: 128, h: 189, rot: 8 },
    camping_hand: { x: 426, y: 338, w: 116, h: 259, rot: 14 },
    cafe_hand:    { x: 438, y: 364, w: 80,  h: 232, rot: 6 },
    knight_hand:  { x: 434, y: 300, w: 94,  h: 282, rot: 10 },
    seonbi_hand:  { x: 426, y: 362, w: 114, h: 232, rot: -5 },
    wizard_hand:  { x: 428, y: 292, w: 110, h: 288, rot: 9,  float: true },
    cyber_hand:   { x: 452, y: 290, w: 56,  h: 300, rot: 12 },
    royal_hand:   { x: 430, y: 290, w: 110, h: 286, rot: 10, float: true },
    cosmic_hand:  { x: 416, y: 292, w: 146, h: 284, rot: 10, float: true }
  };

  function getAssetUrl(name) {
    return `${ASSET_BASE}${name}.webp${ASSET_VER}`;
  }

  function injectAvatarStylesOnce() {
    if (document.getElementById('mvAvatarPartsV4Style')) return;

    const defsWrap = document.createElement('div');
    defsWrap.id = 'mvAvatarPartsV4Defs';
    defsWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsWrap.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id="mvStageRoundClipV4">
            <rect x="0" y="-185" width="600" height="845" rx="84" ry="84"/>
          </clipPath>
          <!-- [2층 마스크] 맨몸 팔·다리는 깔끔히 숨기고 얼굴 외곽선과 턱선만 남기는 실루엣 클립 -->
          <clipPath id="mvMascotHeadSeamlessClip">
            <path d="M 70,-180 H 530 V 324 C 530,353 438,366 300,366 C 162,366 70,353 70,324 Z"/>
          </clipPath>
          <!-- [3층 마스크] 턱 양옆 어깨깃·후드·망토 앞섶이 자연스럽게 턱선을 감싸는 샌드위치 앞깃 클립 -->
          <clipPath id="mvOutfitFrontCollarClip">
            <path d="M 120,350 Q 300,376 480,350 L 500,520 L 100,520 Z"/>
          </clipPath>
          <!-- 황제 어민 퍼 숄처럼 풍성한 하이칼라 전용 앞깃 클립 -->
          <clipPath id="mvOutfitHighFurCollarClip">
            <path d="M 120,340 Q 300,372 480,340 L 500,520 L 100,520 Z"/>
          </clipPath>
          <radialGradient id="mvDefaultStudioBgV4" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stop-color="#FFFDF9"/>
            <stop offset="68%" stop-color="#F5F1E8"/>
            <stop offset="100%" stop-color="#EAE3D5"/>
          </radialGradient>
        </defs>
      </svg>
    `;
    document.body.appendChild(defsWrap);

    const st = document.createElement('style');
    st.id = 'mvAvatarPartsV4Style';
    st.textContent = `
      @keyframes mvMascotBreathV4 {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-8px); }
      }
      @keyframes mvFloatPropV4 {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-13px) rotate(1.8deg); }
      }
      .mv-avatar-svg {
        display: block;
        user-select: none;
        -webkit-user-drag: none;
      }
      .mv-avatar-svg .mv-anim-bob {
        animation: mvMascotBreathV4 3.1s ease-in-out infinite;
        transform-origin: 300px 580px;
      }
      .mv-avatar-svg .mv-float-prop {
        animation: mvFloatPropV4 2.5s ease-in-out infinite;
        transform-origin: 480px 440px;
      }
      .mv-part-img-thumb {
        width: 100%; height: 100%;
        object-fit: contain;
        display: block;
        pointer-events: none;
        filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.10));
      }
      .mv-part-img-thumb.bg-cover {
        object-fit: cover;
        border-radius: 10px;
        filter: none;
      }
    `;
    document.head.appendChild(st);
  }

  function renderPartImageLayer(itemId, extraClipId) {
    if (!itemId || !PART_LAYOUT[itemId]) return '';
    const p = PART_LAYOUT[itemId];
    const cx = (p.x + p.w / 2).toFixed(1);
    const cy = (p.y + p.h / 2).toFixed(1);
    const rotAttr = p.rot ? ` transform="rotate(${p.rot} ${cx} ${cy})"` : '';
    const clipAttr = extraClipId ? ` clip-path="url(#${extraClipId})"` : '';
    const imgTag = `<image href="${getAssetUrl(itemId)}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" preserveAspectRatio="xMidYMid meet"${rotAttr}${clipAttr}/>`;
    if (p.float && !extraClipId) {
      return `<g class="mv-float-prop">${imgTag}</g>`;
    }
    return imgTag;
  }

  function renderOutfitSandwichLayers(outfitId, exprKey) {
    const hasOutfit = Boolean(outfitId && PART_LAYOUT[outfitId]);
    if (!hasOutfit) {
      return {
        bodySvg: `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660"/>`,
        headSvg: '',
        frontCollarSvg: ''
      };
    }
    const p = PART_LAYOUT[outfitId];
    const collarClip = p.highCollar ? 'mvOutfitHighFurCollarClip' : 'mvOutfitFrontCollarClip';
    return {
      bodySvg: renderPartImageLayer(outfitId),
      headSvg: `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotHeadSeamlessClip)"/>`,
      frontCollarSvg: renderPartImageLayer(outfitId, collarClip)
    };
  }

  // --------------------------------------------------------------------------
  // 메인 마스코트 2D 컴포지터 (활동·기록 배너, 주간리그 랭킹, Top 3 단상 공용)
  // --------------------------------------------------------------------------
  function renderMadeVocaAvatar(equippedObj, opts) {
    injectAvatarStylesOnce();
    const eq = equippedObj || {};
    const o = opts || {};
    const size = Number(o.size) || 140;
    const h = Math.round(size * 1.18);
    const showBg = (o.showBg !== false);
    const animate = (o.animate !== false);

    let exprKey = (eq.expr && EXPR_MAP[eq.expr]) ? eq.expr : 'expr_default';
    if (o.happy) {
      exprKey = (exprKey === 'expr_happy') ? 'expr_love' : 'expr_happy';
    }

    const bobCls = animate ? ' class="mv-anim-bob"' : '';
    let bgLayer = '';
    if (showBg) {
      if (eq.bg && CATALOG_MAP[eq.bg]) {
        bgLayer = `<image href="${getAssetUrl(eq.bg)}" x="0" y="-185" width="600" height="845" preserveAspectRatio="xMidYMid slice"/>`;
      } else {
        bgLayer = `<rect x="0" y="-185" width="600" height="845" fill="url(#mvDefaultStudioBgV4)"/>`;
      }
      bgLayer += `<ellipse cx="298" cy="632" rx="160" ry="25" fill="rgba(15,23,42,0.13)"/>`;
    }

    const sw = renderOutfitSandwichLayers(eq.outfit || '', exprKey);

    return `<svg class="mv-avatar-svg" width="${size}" height="${h}" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg">
      <g clip-path="url(#mvStageRoundClipV4)">
        ${bgLayer}
        <g${bobCls}>
          ${sw.bodySvg}
          ${sw.headSvg}
          ${sw.frontCollarSvg}
          ${renderPartImageLayer(eq.face || '')}
          ${renderPartImageLayer(eq.hat || '')}
          ${renderPartImageLayer(eq.hand || '')}
        </g>
      </g>
    </svg>`;
  }

  // --------------------------------------------------------------------------
  // 옷장 · 소환 카드 · 도감용 고해상도 파츠 썸네일 렌더러
  // --------------------------------------------------------------------------
  function renderAvatarPartThumb(itemId, sizePx) {
    injectAvatarStylesOnce();
    const sz = Number(sizePx) || 60;

    if (EXPR_MAP[itemId]) {
      return `<svg class="mv-avatar-svg" width="${sz}" height="${sz}" viewBox="95 55 410 350" xmlns="http://www.w3.org/2000/svg">
        <image href="${getAssetUrl(itemId)}" x="0" y="0" width="600" height="660"/>
      </svg>`;
    }

    const item = CATALOG_MAP[itemId];
    if (!item) return '';
    const isBg = (item.slot === 'bg');
    return `<div style="width:${sz}px;height:${sz}px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
      <img src="${getAssetUrl(itemId)}" alt="${item.itemName}" class="mv-part-img-thumb ${isBg ? 'bg-cover' : ''}" loading="lazy" decoding="async">
    </div>`;
  }

  window.MadeVocaAvatar = {
    ASSET_BASE,
    ASSET_VER,
    RARITY_META,
    EXPRESSIONS,
    EXPR_MAP,
    SLOT_META,
    THEMES: AVATAR_THEMES,
    CATALOG: AVATAR_CATALOG,
    CATALOG_MAP,
    PART_LAYOUT,
    injectStyles: injectAvatarStylesOnce,
    getAssetUrl,
    renderPartImageLayer,
    renderOutfitSandwichLayers,
    getTarotBackUrl: function () { return getAssetUrl('tarot_back'); },
    getItem: function (id) { return CATALOG_MAP[id] || EXPR_MAP[id] || null; },
    renderAvatar: renderMadeVocaAvatar,
    renderPartThumb: renderAvatarPartThumb
  };
})();
