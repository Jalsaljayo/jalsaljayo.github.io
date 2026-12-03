// ============================================================================
// 메이드보카 (MadeVoca) 일체형 코스튬(9조각 퍼즐) & 테마 배경 코어 엔진 (avatar-parts.js v5)
// - 복잡한 부위별 조합 폐지 -> [일체형 코스튬 10종] + [테마 배경 10종] (+ 무료 표정 11종)
// - 3×3 일러스트 퍼즐 조각(1~9번) 슬라이스 썸네일 & 퍼즐 진행 보드 렌더러 내장
// ============================================================================
(function () {
  'use strict';

  const ASSET_BASE = './assets/avatar/';
  const ASSET_VER = '?v=20261203_puz12';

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
    costume: { key: 'costume', name: '코스튬', icon: '👗', order: 1 },
    bg:      { key: 'bg',      name: '배경',   icon: '🌅', order: 2 },
    expr:    { key: 'expr',    name: '표정',   icon: '😊', order: 3 },
    piece:   { key: 'piece',   name: '코스튬 조각', icon: '🧩', order: 4 }
  };

  const AVATAR_THEMES = [
    { key: 'casual',  order: 1,  name: '현대 데일리룩',     rarity: 'COMMON',   desc: '산뜻한 캠퍼스 산책 코디',         costumeName: '캠퍼스 데일리 후드 세트', bgName: '햇살 가득 오후 창가' },
    { key: 'school',  order: 2,  name: '하이스쿨 교복',     rarity: 'COMMON',   desc: '방과후 교실의 단정한 설렘',       costumeName: '하이스쿨 단정 교복 세트', bgName: '방과후 노을빛 교실' },
    { key: 'camping', order: 3,  name: '캠프파이어 라이프', rarity: 'UNCOMMON', desc: '모닥불 옆 류트 선율과 별밤',       costumeName: '별밤 음유시인 판초 세트', bgName: '타오르는 모닥불 밤하늘' },
    { key: 'cafe',    order: 4,  name: '감성 북카페',       rarity: 'UNCOMMON', desc: '달콤한 디저트와 책 향기',         costumeName: '파티시에 바리스타 세트',   bgName: '아늑한 북카페 가렌드' },
    { key: 'knight',  order: 5,  name: '중세 왕국 기사단',   rarity: 'RARE',     desc: '맹세를 지키는 은빛 성채의 검',     costumeName: '은빛 성채 수호기사 세트', bgName: '왕국 성채의 푸른 깃발' },
    { key: 'seonbi',  order: 6,  name: '성균관 선비와 고전', rarity: 'RARE',     desc: '달빛 아래 시를 읊는 풍류 유생',   costumeName: '달빛 성균관 유생 세트',   bgName: '보름달과 매화 수묵화' },
    { key: 'wizard',  order: 7,  name: '별빛 마법학회',     rarity: 'ELITE',    desc: '고대 한글 룬을 깨우는 대마법사',   costumeName: '아스트랄 대마법사 세트',   bgName: '고대 한글 룬 마법진' },
    { key: 'cyber',   order: 8,  name: '네온 사이버펑크',   rarity: 'ELITE',    desc: '미래 도시의 홀로그램 러너',       costumeName: '네온 시티 러너 세트',     bgName: '디지털 매트릭스 오라' },
    { key: 'royal',   order: 9,  name: '태양의 황실 성기사', rarity: 'LEGEND',   desc: '천상의 날개와 황금 성검의 주인',   costumeName: '태양의 황실 성기사 세트', bgName: '찬란한 천상의 황금 날개' },
    { key: 'cosmic',  order: 10, name: '은하수 성좌의 신화', rarity: 'LEGEND',   desc: '밤하늘 별자리를 수놓는 신화 예복', costumeName: '은하수 성좌의 신화 세트', bgName: '신비한 우주 오로라 유성우' }
  ];

  const THEME_MAP = {};
  const COSTUMES = [];
  const BACKGROUNDS = [];
  const PIECES = [];
  const AVATAR_CATALOG = [];
  const CATALOG_MAP = {};

  AVATAR_THEMES.forEach((th) => {
    THEME_MAP[th.key] = th;

    const costumeEntry = {
      itemId: `${th.key}_costume`,
      themeKey: th.key,
      themeName: th.name,
      themeDesc: th.desc,
      themeOrder: th.order,
      slot: 'costume',
      slotName: '코스튬',
      rarity: th.rarity,
      itemName: th.costumeName,
      totalPieces: 9
    };
    COSTUMES.push(costumeEntry);
    AVATAR_CATALOG.push(costumeEntry);
    CATALOG_MAP[costumeEntry.itemId] = costumeEntry;

    const bgEntry = {
      itemId: `${th.key}_bg`,
      themeKey: th.key,
      themeName: th.name,
      themeDesc: th.desc,
      themeOrder: th.order,
      slot: 'bg',
      slotName: '배경',
      rarity: th.rarity,
      itemName: th.bgName
    };
    BACKGROUNDS.push(bgEntry);
    AVATAR_CATALOG.push(bgEntry);
    CATALOG_MAP[bgEntry.itemId] = bgEntry;

    for (let p = 1; p <= 9; p++) {
      const pieceEntry = {
        itemId: `${th.key}_piece_${p}`,
        themeKey: th.key,
        themeName: th.name,
        themeOrder: th.order,
        slot: 'piece',
        slotName: `조각 #${p}`,
        pieceNo: p,
        rarity: th.rarity,
        itemName: `${th.costumeName} 조각 #${p}`
      };
      PIECES.push(pieceEntry);
      AVATAR_CATALOG.push(pieceEntry);
      CATALOG_MAP[pieceEntry.itemId] = pieceEntry;
    }
  });

  // 일체형 코스튬에서 표정 변경 시 자연스럽게 얼굴만 바뀌도록 유지하는 내부 레이어 좌표
  const PART_LAYOUT = {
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
    if (document.getElementById('mvAvatarPartsV5Style')) return;

    const defsWrap = document.createElement('div');
    defsWrap.id = 'mvAvatarPartsV5Defs';
    defsWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsWrap.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id="mvStageRoundClipV5">
            <rect x="0" y="-185" width="600" height="845" rx="84" ry="84"/>
          </clipPath>
          <clipPath id="mvMascotHeadSeamlessClipV5">
            <path d="M 70,-180 H 530 V 324 C 530,353 438,366 300,366 C 162,366 70,353 70,324 Z"/>
          </clipPath>
          <clipPath id="mvOutfitFrontCollarClipV5">
            <path d="M 120,350 Q 300,376 480,350 L 500,520 L 100,520 Z"/>
          </clipPath>
          <clipPath id="mvOutfitHighFurCollarClipV5">
            <path d="M 120,340 Q 300,372 480,340 L 500,520 L 100,520 Z"/>
          </clipPath>
          <radialGradient id="mvDefaultStudioBgV5" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stop-color="#FFFDF9"/>
            <stop offset="68%" stop-color="#F5F1E8"/>
            <stop offset="100%" stop-color="#EAE3D5"/>
          </radialGradient>
        </defs>
      </svg>
    `;
    document.body.appendChild(defsWrap);

    const st = document.createElement('style');
    st.id = 'mvAvatarPartsV5Style';
    st.textContent = `
      @keyframes mvMascotBreathV5 {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-8px); }
      }
      @keyframes mvFloatPropV5 {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-13px) rotate(1.8deg); }
      }
      .mv-avatar-svg {
        display: block; user-select: none; -webkit-user-drag: none;
      }
      .mv-avatar-svg .mv-anim-bob {
        animation: mvMascotBreathV5 3.1s ease-in-out infinite;
        transform-origin: 300px 580px;
      }
      .mv-avatar-svg .mv-float-prop {
        animation: mvFloatPropV5 2.5s ease-in-out infinite;
        transform-origin: 480px 440px;
      }
      .mv-part-img-thumb {
        width: 100%; height: 100%; object-fit: contain; display: block;
        pointer-events: none; filter: drop-shadow(0 2px 5px rgba(15, 23, 42, 0.12));
      }
      .mv-part-img-thumb.bg-cover {
        object-fit: cover; border-radius: 10px; filter: none;
      }

      /* 3×3 일러스트 퍼즐 조각 타일 & 보드 스타일 */
      .mv-piece-tile-thumb {
        position: relative; border-radius: 10px; overflow: hidden;
        background-color: #F4F1EA;
        border: 1.5px solid rgba(59, 130, 166, 0.32);
        box-shadow: 0 3px 8px rgba(15, 23, 42, 0.10);
      }
      .mv-piece-num-chip {
        position: absolute; bottom: 2px; right: 2px;
        background: rgba(15, 23, 42, 0.78); color: #FDE68A;
        font-size: 8.5px; font-weight: 900; padding: 1px 4px;
        border-radius: 5px; line-height: 1.15;
      }

      .mv-puzzle-board-3x3 {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        grid-template-rows: repeat(3, 1fr);
        gap: 2.5px;
        background: #E2DDD2;
        padding: 3px;
        border-radius: 16px;
        overflow: hidden;
        position: relative;
        box-shadow: inset 0 1px 4px rgba(15, 23, 42, 0.10);
      }
      .mv-puzzle-board-3x3.completed {
        gap: 0px; padding: 0px;
        background: linear-gradient(180deg, #FFFDF7 0%, #F5F1E6 100%);
        border: 2px solid #FBBF24;
        box-shadow: 0 6px 18px rgba(245, 158, 11, 0.22);
      }
      .mv-puzzle-cell {
        position: relative; width: 100%; height: 100%;
        overflow: hidden; border-radius: 5px;
        background-color: #F8F6F0;
        background-repeat: no-repeat;
        background-size: 300% 300%;
        transition: filter 0.25s ease, opacity 0.25s ease;
      }
      .mv-puzzle-board-3x3.completed .mv-puzzle-cell {
        border-radius: 0;
      }
      .mv-puzzle-cell.missing {
        filter: grayscale(1) contrast(0.65) brightness(0.92);
        opacity: 0.28;
      }
      .mv-puzzle-cell-lock {
        position: absolute; inset: 0;
        display: flex; align-items: center; justify-content: center;
        font-size: 10px; font-weight: 900; color: #475569;
        background: rgba(15, 23, 42, 0.10);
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

  // 장착 데이터에서 현재 테마 키 추출 (신규 costume 키 및 구버전 outfit 키 모두 호환)
  function resolveEquippedThemeKey(eq) {
    if (!eq) return '';
    if (eq.costume && typeof eq.costume === 'string') {
      const k = eq.costume.replace(/_costume$/, '');
      if (THEME_MAP[k]) return k;
    }
    if (eq.outfit && typeof eq.outfit === 'string') {
      const k2 = eq.outfit.replace(/_outfit$/, '');
      if (THEME_MAP[k2]) return k2;
    }
    return '';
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
    const collarClip = p.highCollar ? 'mvOutfitHighFurCollarClipV5' : 'mvOutfitFrontCollarClipV5';
    return {
      bodySvg: renderPartImageLayer(outfitId),
      headSvg: `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotHeadSeamlessClipV5)"/>`,
      frontCollarSvg: renderPartImageLayer(outfitId, collarClip)
    };
  }

  // --------------------------------------------------------------------------
  // 1. 메인 캐릭터 렌더러: [일체형 코스튬 + 배경 + 표정]을 깔끔하게 합성!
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

    const themeKey = resolveEquippedThemeKey(eq);
    const bobCls = animate ? ' class="mv-anim-bob"' : '';

    let bgLayer = '';
    if (showBg) {
      if (eq.bg && CATALOG_MAP[eq.bg]) {
        bgLayer = `<image href="${getAssetUrl(eq.bg)}" x="0" y="-185" width="600" height="845" preserveAspectRatio="xMidYMid slice"/>`;
      } else {
        bgLayer = `<rect x="0" y="-185" width="600" height="845" fill="url(#mvDefaultStudioBgV5)"/>`;
      }
      bgLayer += `<ellipse cx="298" cy="632" rx="160" ry="25" fill="rgba(15,23,42,0.13)"/>`;
    }

    let figureSvg = '';
    if (!themeKey) {
      // 순수 기본 마스코트 (+ 선택한 표정)
      figureSvg = `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660"/>`;
    } else if (exprKey === 'expr_default') {
      // 기본 표정일 때는 사전 베이킹된 초선명 단일 일체형 코스튬 이미지(540×720)를 통째로 렌더링!
      figureSvg = `<image href="${getAssetUrl(themeKey + '_costume')}" x="-17.65" y="-186.18" width="635.29" height="847.35" preserveAspectRatio="none"/>`;
    } else {
      // 다른 감정 표정(활짝 웃음, 윙크, 하트눈 등) 선택 시에도 일체형 코스튬 풀세트 위에 해당 표정이 자연스럽게 반영됨!
      const sw = renderOutfitSandwichLayers(`${themeKey}_outfit`, exprKey);
      figureSvg = `
        ${sw.bodySvg}
        ${sw.headSvg}
        ${sw.frontCollarSvg}
        ${renderPartImageLayer(themeKey + '_face')}
        ${renderPartImageLayer(themeKey + '_hat')}
        ${renderPartImageLayer(themeKey + '_hand')}
      `;
    }

    return `<svg class="mv-avatar-svg" width="${size}" height="${h}" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg">
      <g clip-path="url(#mvStageRoundClipV5)">
        ${bgLayer}
        <g${bobCls}>
          ${figureSvg}
        </g>
      </g>
    </svg>`;
  }

  // --------------------------------------------------------------------------
  // 2. 3×3 코스튬 퍼즐 보드 렌더러 (모은 조각은 선명한 컬러, 미보유 조각은 잠금 실루엣)
  // --------------------------------------------------------------------------
  function renderCostumePuzzleBoard(themeKey, ownedPieceNumbers, widthPx) {
    injectAvatarStylesOnce();
    const w = Number(widthPx) || 120;
    const h = Math.round(w * (4 / 3));
    const ownedSet = new Set((ownedPieceNumbers || []).map(Number));
    const isComplete = (ownedSet.size >= 9);
    const imgUrl = getAssetUrl(`${themeKey}_costume`);

    let cellsHtml = '';
    for (let p = 1; p <= 9; p++) {
      const r = Math.floor((p - 1) / 3); // 0, 1, 2
      const c = (p - 1) % 3;             // 0, 1, 2
      const posX = c * 50;               // 0%, 50%, 100%
      const posY = r * 50;               // 0%, 50%, 100%
      const hasPiece = isComplete || ownedSet.has(p);

      cellsHtml += `
        <div class="mv-puzzle-cell ${hasPiece ? 'owned' : 'missing'}" style="background-image:url('${imgUrl}'); background-position:${posX}% ${posY}%;">
          ${hasPiece ? '' : `<div class="mv-puzzle-cell-lock">#${p}</div>`}
        </div>
      `;
    }

    return `<div class="mv-puzzle-board-3x3 ${isComplete ? 'completed' : ''}" style="width:${w}px; height:${h}px;">
      ${cellsHtml}
    </div>`;
  }

  // --------------------------------------------------------------------------
  // 3. 소환 결과 카드 · 옷장 · 도감용 썸네일 렌더러 (조각 #1~#9 / 완제품 코스튬 / 배경 / 표정 모두 지원)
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

    // (A) 코스튬 퍼즐 조각 (1~9번 해당 위치의 실제 1/9 일러스트 슬라이스 표시!)
    if (item.slot === 'piece') {
      const pNo = Number(item.pieceNo) || 1;
      const r = Math.floor((pNo - 1) / 3);
      const c = (pNo - 1) % 3;
      const tileW = Math.round(sz * 0.84);
      const tileH = Math.round(sz * 1.0);
      const imgUrl = getAssetUrl(`${item.themeKey}_costume`);
      return `
        <div class="mv-piece-tile-thumb" style="width:${tileW}px; height:${tileH}px; background-image:url('${imgUrl}'); background-size:300% 300%; background-position:${c * 50}% ${r * 50}%;">
          <span class="mv-piece-num-chip">🧩#${pNo}</span>
        </div>
      `;
    }

    // (B) 일체형 완제품 코스튬 또는 배경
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
    THEME_MAP,
    COSTUMES,
    BACKGROUNDS,
    PIECES,
    CATALOG: AVATAR_CATALOG,
    CATALOG_MAP,
    PART_LAYOUT,
    injectStyles: injectAvatarStylesOnce,
    getAssetUrl,
    resolveEquippedThemeKey,
    renderPartImageLayer,
    renderOutfitSandwichLayers,
    renderPuzzleBoard: renderCostumePuzzleBoard,
    getTarotBackUrl: function () { return getAssetUrl('tarot_back'); },
    getItem: function (id) { return CATALOG_MAP[id] || EXPR_MAP[id] || null; },
    renderAvatar: renderMadeVocaAvatar,
    renderPartThumb: renderAvatarPartThumb
  };
})();
