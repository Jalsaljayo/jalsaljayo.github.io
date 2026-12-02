// ============================================================================
// 메이드보카 (MadeVoca) 실사 일러스트 아바타 & 11종 표정 & 50종 파츠 엔진 (avatar-parts.js v3)
// - 직접 제작한 고해상도 일러스트(.webp) 62종 픽셀 정밀 레이어링 엔진
// - 기본 표정 + 10종 감정 표정 상시 무료 선택 지원 & 의상 착용 시 목선 자동 클리핑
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
  // 600×660 마스코트 기준 픽셀 정밀 피팅 좌표 테이블 (viewBox: "0 -90 600 740")
  // - 마스코트 머리: x=116..484 (w=368, cx=300), top_y=74, 눈 중심 y=241 (좌 235 / 우 354), 목선 y=374, 발끝 y=620
  // --------------------------------------------------------------------------
  const PART_LAYOUT = {
    // [모자 10종]
    casual_hat:   { x: 68,  y: -16, w: 424, h: 276 },
    school_hat:   { x: 102, y: -22, w: 396, h: 279 },
    camping_hat:  { x: 82,  y: -20, w: 428, h: 292 },
    cafe_hat:     { x: 106, y: -64, w: 388, h: 334 },
    knight_hat:   { x: 174, y: -88, w: 256, h: 340 },
    seonbi_hat:   { x: 82,  y: -64, w: 436, h: 458 },
    wizard_hat:   { x: 86,  y: -86, w: 420, h: 373 },
    cyber_hat:    { x: 76,  y: 26,  w: 448, h: 388 },
    royal_hat:    { x: 158, y: -66, w: 284, h: 241 },
    cosmic_hat:   { x: 126, y: -48, w: 348, h: 263 },

    // [한벌 의상 10종 — 마스코트 목선 y=374 & 발끝 y=626 기준 맞춤]
    casual_outfit:  { x: 148, y: 334, w: 296, h: 308 },
    school_outfit:  { x: 153, y: 338, w: 286, h: 306 },
    camping_outfit: { x: 143, y: 334, w: 306, h: 307 },
    cafe_outfit:    { x: 158, y: 340, w: 276, h: 305 },
    knight_outfit:  { x: 152, y: 332, w: 290, h: 314 },
    seonbi_outfit:  { x: 149, y: 338, w: 294, h: 314 },
    wizard_outfit:  { x: 145, y: 334, w: 302, h: 312 },
    cyber_outfit:   { x: 156, y: 330, w: 280, h: 314 },
    royal_outfit:   { x: 150, y: 326, w: 294, h: 330 },
    cosmic_outfit:  { x: 151, y: 336, w: 290, h: 317 },

    // [얼굴 악세서리 10종 — 안경 다리 원근 중심 보정 포함]
    casual_face:  { x: 170, y: 179, w: 296, h: 127 },
    school_face:  { x: 168, y: 180, w: 296, h: 125 },
    camping_face: { x: 242, y: 244, w: 116, h: 47 },
    cafe_face:    { x: 150, y: 204, w: 300, h: 168 },
    knight_face:  { x: 302, y: 180, w: 138, h: 212 },
    seonbi_face:  { x: 358, y: 136, w: 136, h: 106 },
    wizard_face:  { x: 306, y: 175, w: 124, h: 233 },
    cyber_face:   { x: 146, y: 162, w: 308, h: 166 },
    royal_face:   { x: 168, y: 54,  w: 264, h: 258 },
    cosmic_face:  { x: 145, y: 212, w: 310, h: 144 },

    // [손소품 10종 — 오른손 파지 위치 x=435..575, y=320..585]
    casual_hand:  { x: 432, y: 405, w: 96,  h: 189, rot: -6 },
    school_hand:  { x: 426, y: 396, w: 126, h: 186, rot: 8 },
    camping_hand: { x: 428, y: 342, w: 114, h: 255, rot: 14 },
    cafe_hand:    { x: 440, y: 368, w: 78,  h: 228, rot: 6 },
    knight_hand:  { x: 436, y: 304, w: 92,  h: 277, rot: 10 },
    seonbi_hand:  { x: 428, y: 366, w: 112, h: 228, rot: -5 },
    wizard_hand:  { x: 430, y: 298, w: 108, h: 283, rot: 9,  float: true },
    cyber_hand:   { x: 454, y: 294, w: 54,  h: 296, rot: 12 },
    royal_hand:   { x: 432, y: 296, w: 108, h: 281, rot: 10, float: true },
    cosmic_hand:  { x: 418, y: 298, w: 144, h: 279, rot: 10, float: true }
  };

  function getAssetUrl(name) {
    return `${ASSET_BASE}${name}.webp${ASSET_VER}`;
  }

  function injectAvatarStylesOnce() {
    if (document.getElementById('mvAvatarPartsV3Style')) return;

    const defsWrap = document.createElement('div');
    defsWrap.id = 'mvAvatarPartsV3Defs';
    defsWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsWrap.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id="mvStageRoundClip">
            <rect x="0" y="-90" width="600" height="740" rx="76" ry="76"/>
          </clipPath>
          <!-- 의상 착용 시 기본 맨몸 팔·다리를 깔끔하게 가리고 둥근 얼굴·턱선만 남기는 정밀 마스크 -->
          <clipPath id="mvMascotHeadClip">
            <ellipse cx="300" cy="221" rx="190" ry="154"/>
          </clipPath>
          <radialGradient id="mvDefaultStudioBg" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stop-color="#FFFDF9"/>
            <stop offset="68%" stop-color="#F5F1E8"/>
            <stop offset="100%" stop-color="#EAE3D5"/>
          </radialGradient>
        </defs>
      </svg>
    `;
    document.body.appendChild(defsWrap);

    const st = document.createElement('style');
    st.id = 'mvAvatarPartsV3Style';
    st.textContent = `
      @keyframes mvMascotBreathV3 {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-8px); }
      }
      @keyframes mvFloatPropV3 {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-12px); }
      }
      .mv-avatar-svg {
        display: block;
        user-select: none;
        -webkit-user-drag: none;
      }
      .mv-avatar-svg .mv-anim-bob {
        animation: mvMascotBreathV3 3.1s ease-in-out infinite;
        transform-origin: 300px 560px;
      }
      .mv-avatar-svg .mv-float-prop {
        animation: mvFloatPropV3 2.4s ease-in-out infinite;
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

  function renderPartImageLayer(itemId) {
    if (!itemId || !PART_LAYOUT[itemId]) return '';
    const p = PART_LAYOUT[itemId];
    const cx = (p.x + p.w / 2).toFixed(1);
    const cy = (p.y + p.h / 2).toFixed(1);
    const rotAttr = p.rot ? ` transform="rotate(${p.rot} ${cx} ${cy})"` : '';
    const imgTag = `<image href="${getAssetUrl(itemId)}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" preserveAspectRatio="xMidYMid meet"${rotAttr}/>`;
    if (p.float) {
      return `<g class="mv-float-prop">${imgTag}</g>`;
    }
    return imgTag;
  }

  // --------------------------------------------------------------------------
  // 메인 마스코트 합성 렌더러 (어디서나 호출 호환: 활동·기록, 의상실, 주간리그, Top 3 단상)
  // --------------------------------------------------------------------------
  function renderMadeVocaAvatar(equippedObj, opts) {
    injectAvatarStylesOnce();
    const eq = equippedObj || {};
    const o = opts || {};
    const size = Number(o.size) || 140;
    const h = Math.round(size * 1.16);
    const showBg = (o.showBg !== false);
    const animate = (o.animate !== false);

    // 터치 리액션(o.happy) 시 하트눈/활짝웃음 표정 우선 표시, 평소에는 장착 표정(eq.expr) 표시
    let exprKey = (eq.expr && EXPR_MAP[eq.expr]) ? eq.expr : 'expr_default';
    if (o.happy) {
      exprKey = (exprKey === 'expr_happy') ? 'expr_love' : 'expr_happy';
    }

    const hasOutfit = Boolean(eq.outfit && PART_LAYOUT[eq.outfit]);
    const bobCls = animate ? ' class="mv-anim-bob"' : '';

    let bgLayer = '';
    if (showBg) {
      if (eq.bg && CATALOG_MAP[eq.bg]) {
        bgLayer = `<image href="${getAssetUrl(eq.bg)}" x="0" y="-90" width="600" height="740" preserveAspectRatio="xMidYMid slice"/>`;
      } else {
        bgLayer = `<rect x="0" y="-90" width="600" height="740" fill="url(#mvDefaultStudioBg)"/>`;
      }
      bgLayer += `<ellipse cx="298" cy="624" rx="162" ry="26" fill="rgba(15,23,42,0.13)"/>`;
    }

    // 의상 착용 시: [1. 의상 전체] -> [2. 둥근 얼굴·턱 클리핑된 마스코트 헤드] 순서로 얹어 목선이 옷깃 안으로 완벽히 쏙 들어감!
    const bodyAndHeadLayers = hasOutfit
      ? `${renderPartImageLayer(eq.outfit)}
         <image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotHeadClip)"/>`
      : `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660"/>`;

    return `<svg class="mv-avatar-svg" width="${size}" height="${h}" viewBox="0 -90 600 740" xmlns="http://www.w3.org/2000/svg">
      <g clip-path="url(#mvStageRoundClip)">
        ${bgLayer}
        <g${bobCls}>
          ${bodyAndHeadLayers}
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
      // 표정 아이콘은 얼굴 부분만 큼직하게 클로즈업해서 보여줌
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
    getTarotBackUrl: function () { return getAssetUrl('tarot_back'); },
    getItem: function (id) { return CATALOG_MAP[id] || EXPR_MAP[id] || null; },
    renderAvatar: renderMadeVocaAvatar,
    renderPartThumb: renderAvatarPartThumb
  };
})();
