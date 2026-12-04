// ============================================================================
// 메이드보카 (MadeVoca) 일체형 스킨 & 2D 관절 종속 코어 엔진 (avatar-parts.js v7)
// - 발바닥(298,620) -> 몸통(298,530) -> 목·머리(298,362) & 오른손(412,468) 부모-자식 리깅
// - 손 소품 공중부양 도킹 보정 & 향후 신규 캐릭터·통짜 스킨(skinMode:'UNIFIED') 확장 지원
// ============================================================================
(function () {
  'use strict';

  const ASSET_BASE = './assets/avatar/';
  const ASSET_VER = '?v=20261204_mot16';

  const AVATAR_CHARACTERS = [
    {
      key: 'mochi',
      name: '모찌',
      defaultExpr: 'expr_default',
      joints: {
        foot:  { x: 298, y: 620 },
        torso: { x: 298, y: 530 },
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
    costume: { key: 'costume', name: '코스튬', icon: '', order: 1 },
    bg:      { key: 'bg',      name: '배경',   icon: '', order: 2 },
    expr:    { key: 'expr',    name: '표정',   icon: '', order: 3 },
    piece:   { key: 'piece',   name: '조각',   icon: '', order: 4 }
  };

  const AVATAR_THEMES = [
    { key: 'casual',  charKey: 'mochi', skinMode: 'RIGGED', order: 1,  name: '현대 데일리룩',     shortName: '데일리 후드',   bgShort: '오후 창가',   rarity: 'COMMON',   desc: '캠퍼스 산책 코디',     costumeName: '캠퍼스 데일리 후드 세트', bgName: '햇살 가득 오후 창가' },
    { key: 'school',  charKey: 'mochi', skinMode: 'RIGGED', order: 2,  name: '하이스쿨 교복',     shortName: '하이스쿨 교복', bgShort: '노을 교실',   rarity: 'COMMON',   desc: '방과후 교실의 설렘',   costumeName: '하이스쿨 단정 교복 세트', bgName: '방과후 노을빛 교실' },
    { key: 'camping', charKey: 'mochi', skinMode: 'RIGGED', order: 3,  name: '캠프파이어 라이프', shortName: '캠핑 판초',     bgShort: '모닥불 밤',   rarity: 'UNCOMMON', desc: '모닥불 옆 류트 선율',   costumeName: '별밤 음유시인 판초 세트', bgName: '타오르는 모닥불 밤하늘' },
    { key: 'cafe',    charKey: 'mochi', skinMode: 'RIGGED', order: 4,  name: '감성 북카페',       shortName: '북카페 앞치마', bgShort: '북카페',      rarity: 'UNCOMMON', desc: '디저트와 책 향기',     costumeName: '파티시에 바리스타 세트',   bgName: '아늑한 북카페 가렌드' },
    { key: 'knight',  charKey: 'mochi', skinMode: 'RIGGED', order: 5,  name: '중세 왕국 기사단',   shortName: '왕국 기사단',   bgShort: '왕국 성채',   rarity: 'RARE',     desc: '은빛 성채의 수호검',   costumeName: '은빛 성채 수호기사 세트', bgName: '왕국 성채의 푸른 깃발' },
    { key: 'seonbi',  charKey: 'mochi', skinMode: 'RIGGED', order: 6,  name: '성균관 선비와 고전', shortName: '성균관 선비',   bgShort: '달빛 매화',   rarity: 'RARE',     desc: '달빛 아래 풍류 유생',   costumeName: '달빛 성균관 유생 세트',   bgName: '보름달과 매화 수묵화' },
    { key: 'wizard',  charKey: 'mochi', skinMode: 'RIGGED', order: 7,  name: '별빛 마법학회',     shortName: '별빛 마법사',   bgShort: '룬 마법진',   rarity: 'ELITE',    desc: '한글 룬의 대마법사',   costumeName: '아스트랄 대마법사 세트',   bgName: '고대 한글 룬 마법진' },
    { key: 'cyber',   charKey: 'mochi', skinMode: 'RIGGED', order: 8,  name: '네온 사이버펑크',   shortName: '사이버 러너',   bgShort: '디지털 오라', rarity: 'ELITE',    desc: '홀로그램 시티 러너',   costumeName: '네온 시티 러너 세트',     bgName: '디지털 매트릭스 오라' },
    { key: 'royal',   charKey: 'mochi', skinMode: 'RIGGED', order: 9,  name: '태양의 황실 성기사', shortName: '황실 성기사',   bgShort: '황금 성전',   rarity: 'LEGEND',   desc: '황금 만년필 성검',     costumeName: '태양의 황실 성기사 세트', bgName: '찬란한 천상의 황금 날개' },
    { key: 'cosmic',  charKey: 'mochi', skinMode: 'RIGGED', order: 10, name: '은하수 성좌의 신화', shortName: '은하수 신화',   bgShort: '우주 오로라', rarity: 'LEGEND',   desc: '별자리를 수놓는 예복', costumeName: '은하수 성좌의 신화 세트', bgName: '신비한 우주 오로라 유성우' }
  ];

  const THEME_MAP = {};
  const COSTUMES = [];
  const BACKGROUNDS = [];
  const PIECES = [];
  const AVATAR_CATALOG = [];
  const CATALOG_MAP = {};

  function registerTheme(th) {
    if (!th || !th.key || THEME_MAP[th.key]) return;
    if (!th.charKey) th.charKey = 'mochi';
    if (!th.skinMode) th.skinMode = 'UNIFIED';
    if (!AVATAR_THEMES.includes(th)) AVATAR_THEMES.push(th);
    THEME_MAP[th.key] = th;

    const costumeEntry = {
      itemId: `${th.key}_costume`,
      themeKey: th.key,
      charKey: th.charKey,
      skinMode: th.skinMode,
      themeName: th.name,
      shortName: th.shortName || th.name,
      themeDesc: th.desc || '',
      themeOrder: th.order || AVATAR_THEMES.length,
      slot: 'costume',
      slotName: '코스튬',
      rarity: th.rarity || 'COMMON',
      itemName: th.costumeName || th.name,
      totalPieces: 9
    };
    COSTUMES.push(costumeEntry);
    AVATAR_CATALOG.push(costumeEntry);
    CATALOG_MAP[costumeEntry.itemId] = costumeEntry;

    if (th.bgName) {
      const bgEntry = {
        itemId: `${th.key}_bg`,
        themeKey: th.key,
        themeName: th.name,
        shortName: th.bgShort || th.bgName,
        themeDesc: th.desc || '',
        themeOrder: th.order || AVATAR_THEMES.length,
        slot: 'bg',
        slotName: '배경',
        rarity: th.rarity || 'COMMON',
        itemName: th.bgName
      };
      BACKGROUNDS.push(bgEntry);
      AVATAR_CATALOG.push(bgEntry);
      CATALOG_MAP[bgEntry.itemId] = bgEntry;
    }

    for (let p = 1; p <= 9; p++) {
      const sName = th.shortName || th.name;
      const pieceEntry = {
        itemId: `${th.key}_piece_${p}`,
        themeKey: th.key,
        themeName: th.name,
        shortName: `${sName} #${p}`,
        themeOrder: th.order || AVATAR_THEMES.length,
        slot: 'piece',
        slotName: `조각 ${p}`,
        pieceNo: p,
        rarity: th.rarity || 'COMMON',
        itemName: `${sName} 조각 ${p}`
      };
      PIECES.push(pieceEntry);
      AVATAR_CATALOG.push(pieceEntry);
      CATALOG_MAP[pieceEntry.itemId] = pieceEntry;
    }
  }

  AVATAR_THEMES.slice().forEach(registerTheme);

  const PART_LAYOUT = {
    casual_hat:   { x: 90,  y: -58,  w: 420, h: 273 },
    school_hat:   { x: 100, y: -74,  w: 400, h: 282 },
    camping_hat:  { x: 84,  y: -84,  w: 432, h: 295 },
    cafe_hat:     { x: 104, y: -136, w: 392, h: 337 },
    knight_hat:   { x: 168, y: -142, w: 264, h: 350, rot: -4 },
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

    casual_hand:  { x: 421, y: 402, w: 98,  h: 192, rot: -6 },
    school_hand:  { x: 415, y: 392, w: 128, h: 189, rot: 8 },
    camping_hand: { x: 424, y: 338, w: 116, h: 259, rot: 14 },
    cafe_hand:    { x: 386, y: 364, w: 80,  h: 232, rot: 6 },
    knight_hand:  { x: 418, y: 300, w: 94,  h: 282, rot: 10 },
    seonbi_hand:  { x: 420, y: 362, w: 114, h: 232, rot: -5 },
    wizard_hand:  { x: 393, y: 292, w: 110, h: 288, rot: 9 },
    cyber_hand:   { x: 417, y: 290, w: 56,  h: 300, rot: 12 },
    royal_hand:   { x: 420, y: 290, w: 110, h: 286, rot: 10 },
    cosmic_hand:  { x: 376, y: 292, w: 146, h: 284, rot: 10 }
  };

  function getAssetUrl(name) {
    return `${ASSET_BASE}${name}.webp${ASSET_VER}`;
  }

  function injectAvatarStylesOnce() {
    if (document.getElementById('mvAvatarPartsV7Style')) return;

    const defsWrap = document.createElement('div');
    defsWrap.id = 'mvAvatarPartsV7Defs';
    defsWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsWrap.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id="mvStageRoundClipV7">
            <rect x="0" y="-185" width="600" height="845" rx="84" ry="84"/>
          </clipPath>
          <clipPath id="mvMascotHeadSeamlessClipV7">
            <path d="M 70,-180 H 530 V 324 C 530,353 438,366 300,366 C 162,366 70,353 70,324 Z"/>
          </clipPath>
          <clipPath id="mvMascotTorsoOnlyClipV7">
            <path d="M 70,320 C 162,350 438,350 530,320 V 660 H 70 Z"/>
          </clipPath>
          <clipPath id="mvOutfitFrontCollarClipV7">
            <path d="M 120,350 Q 300,376 480,350 L 500,520 L 100,520 Z"/>
          </clipPath>
          <clipPath id="mvOutfitHighFurCollarClipV7">
            <path d="M 120,340 Q 300,372 480,340 L 500,520 L 100,520 Z"/>
          </clipPath>
          <radialGradient id="mvDefaultStudioBgV7" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="72%" stop-color="#FAF9F6"/>
            <stop offset="100%" stop-color="#F3F1EC"/>
          </radialGradient>
        </defs>
      </svg>
    `;
    document.body.appendChild(defsWrap);

    const st = document.createElement('style');
    st.id = 'mvAvatarPartsV7Style';
    st.textContent = `
      @keyframes mvFootBreathV7 {
        0%, 100% { transform: scale(1.008, 0.992); }
        50%      { transform: scale(0.992, 1.012); }
      }
      @keyframes mvHeadGentleNodV7 {
        0%, 100% { transform: rotate(-1.3deg); }
        50%      { transform: rotate(1.3deg); }
      }
      @keyframes mvHandFollowSwingV7 {
        0%, 100% { transform: rotate(-2.0deg); }
        50%      { transform: rotate(2.2deg); }
      }
      .mv-avatar-svg { display: block; user-select: none; -webkit-user-drag: none; }
      .mv-avatar-svg .mv-css-foot-breath {
        animation: mvFootBreathV7 3.2s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-avatar-svg .mv-css-head-nod {
        animation: mvHeadGentleNodV7 3.6s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-avatar-svg .mv-css-hand-swing {
        animation: mvHandFollowSwingV7 3.2s ease-in-out infinite;
        transform-origin: 0px 0px;
      }
      .mv-part-img-thumb {
        width: 100%; height: 100%; object-fit: contain; display: block;
        pointer-events: none;
      }
      .mv-part-img-thumb.bg-cover { object-fit: cover; border-radius: 11px; }

      .mv-piece-tile-thumb {
        position: relative; border-radius: 10px; overflow: hidden;
        background-color: #FAF9F6;
        box-shadow: inset 0 0 0 1px rgba(25, 31, 40, 0.08);
      }
      .mv-piece-num-chip {
        position: absolute; bottom: 3px; right: 3px;
        background: rgba(25, 31, 40, 0.68); color: #FFFFFF;
        font-size: 8px; font-weight: 800; padding: 1px 4px;
        border-radius: 4px; line-height: 1.15;
      }

      .mv-puzzle-board-3x3 {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        grid-template-rows: repeat(3, 1fr);
        gap: 2px; background: #EAE7DF; padding: 2px;
        border-radius: 13px; overflow: hidden; position: relative;
      }
      .mv-puzzle-board-3x3.completed { gap: 0; padding: 0; background: #FFFFFF; }
      .mv-puzzle-cell {
        position: relative; width: 100%; height: 100%;
        overflow: hidden; border-radius: 3.5px;
        background-color: #FAF9F6; background-repeat: no-repeat; background-size: 300% 300%;
      }
      .mv-puzzle-board-3x3.completed .mv-puzzle-cell { border-radius: 0; }
      .mv-puzzle-cell.missing {
        filter: grayscale(1) contrast(0.55) brightness(1.04);
        opacity: 0.22;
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
    return `<image href="${getAssetUrl(itemId)}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" preserveAspectRatio="xMidYMid meet"${rotAttr}${clipAttr}/>`;
  }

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
        bodySvg: `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotTorsoOnlyClipV7)"/>`,
        headSvg: `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotHeadSeamlessClipV7)"/>`,
        frontCollarSvg: ''
      };
    }
    const p = PART_LAYOUT[outfitId];
    const collarClip = p.highCollar ? 'mvOutfitHighFurCollarClipV7' : 'mvOutfitFrontCollarClipV7';
    return {
      bodySvg: renderPartImageLayer(outfitId),
      headSvg: `<image href="${getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660" clip-path="url(#mvMascotHeadSeamlessClipV7)"/>`,
      frontCollarSvg: renderPartImageLayer(outfitId, collarClip)
    };
  }

  function renderRiggedFigureSvg(themeKey, exprKey, opts) {
    injectAvatarStylesOnce();
    const o = opts || {};
    const useStudioIds = Boolean(o.studioIds);
    const cssAnim = Boolean(o.cssAnimate && !useStudioIds);

    const th = themeKey ? THEME_MAP[themeKey] : null;
    const charMeta = (th && CHARACTER_MAP[th.charKey]) ? CHARACTER_MAP[th.charKey] : CHARACTER_MAP.mochi;
    const jFoot = charMeta.joints.foot;
    const jTorso = charMeta.joints.torso;
    const jNeck = charMeta.joints.neck;
    const jHand = charMeta.joints.handR;

    const rootAttr = useStudioIds ? ' id="mvRigRoot"' : (cssAnim ? ' class="mv-css-foot-breath"' : '');
    const torsoAttr = useStudioIds ? ' id="mvRigTorso"' : '';
    const headAttr = useStudioIds ? ' id="mvRigHead"' : (cssAnim ? ' class="mv-css-head-nod"' : '');
    const handAttr = useStudioIds ? ' id="mvRigHand"' : (cssAnim ? ' class="mv-css-hand-swing"' : '');

    if (th && th.skinMode === 'UNIFIED') {
      const unifiedImg = `<image href="${getAssetUrl(themeKey + '_costume')}" x="-17.65" y="-186.18" width="635.29" height="847.35" preserveAspectRatio="none"/>`;
      return `
        <g transform="translate(${jFoot.x}, ${jFoot.y})">
          <g${rootAttr}>
            <g transform="translate(${-jFoot.x}, ${-jFoot.y})">
              <g transform="translate(${jTorso.x}, ${jTorso.y})">
                <g${torsoAttr}>
                  <g transform="translate(${-jTorso.x}, ${-jTorso.y})">
                    ${unifiedImg}
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>
      `;
    }

    const outfitId = th ? `${themeKey}_outfit` : '';
    const sw = renderOutfitSandwichLayers(outfitId, exprKey);
    const facePropSvg = th ? renderPartImageLayer(`${themeKey}_face`) : '';
    const hatPropSvg = th ? renderPartImageLayer(`${themeKey}_hat`) : '';
    const handPropSvg = th ? renderPartImageLayer(`${themeKey}_hand`) : '';

    return `
      <g transform="translate(${jFoot.x}, ${jFoot.y})">
        <g${rootAttr}>
          <g transform="translate(${-jFoot.x}, ${-jFoot.y})">
            <g transform="translate(${jTorso.x}, ${jTorso.y})">
              <g${torsoAttr}>
                <g transform="translate(${-jTorso.x}, ${-jTorso.y})">
                  ${sw.bodySvg}
                  <g transform="translate(${jNeck.x}, ${jNeck.y})">
                    <g${headAttr}>
                      <g transform="translate(${-jNeck.x}, ${-jNeck.y})">
                        ${sw.headSvg}
                        ${facePropSvg}
                        ${hatPropSvg}
                      </g>
                    </g>
                  </g>
                  ${sw.frontCollarSvg}
                  ${handPropSvg ? `
                  <g transform="translate(${jHand.x}, ${jHand.y})">
                    <g${handAttr}>
                      <g transform="translate(${-jHand.x}, ${-jHand.y})">
                        ${handPropSvg}
                      </g>
                    </g>
                  </g>` : ''}
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
    `;
  }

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

    let bgLayer = '';
    if (showBg) {
      if (eq.bg && CATALOG_MAP[eq.bg]) {
        bgLayer = `<image href="${getAssetUrl(eq.bg)}" x="0" y="-185" width="600" height="845" preserveAspectRatio="xMidYMid slice"/>`;
      } else {
        bgLayer = `<rect x="0" y="-185" width="600" height="845" fill="url(#mvDefaultStudioBgV7)"/>`;
      }
      bgLayer += `<ellipse cx="298" cy="626" rx="148" ry="20" fill="rgba(25,31,40,0.09)"/>`;
    }

    const riggedSvg = renderRiggedFigureSvg(themeKey, exprKey, { cssAnimate: animate, studioIds: false });

    return `<svg class="mv-avatar-svg" width="${size}" height="${h}" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg">
      <g clip-path="url(#mvStageRoundClipV7)">
        ${bgLayer}
        ${riggedSvg}
      </g>
    </svg>`;
  }

  function renderCostumePuzzleBoard(themeKey, ownedPieceNumbers, widthPx) {
    injectAvatarStylesOnce();
    const w = Number(widthPx) || 76;
    const h = Math.round(w * (4 / 3));
    const ownedSet = new Set((ownedPieceNumbers || []).map(Number));
    const isComplete = (ownedSet.size >= 9);
    const imgUrl = getAssetUrl(`${themeKey}_costume`);

    let cellsHtml = '';
    for (let p = 1; p <= 9; p++) {
      const r = Math.floor((p - 1) / 3);
      const c = (p - 1) % 3;
      const hasPiece = isComplete || ownedSet.has(p);
      cellsHtml += `<div class="mv-puzzle-cell ${hasPiece ? 'owned' : 'missing'}" style="background-image:url('${imgUrl}'); background-position:${c * 50}% ${r * 50}%;"></div>`;
    }

    return `<div class="mv-puzzle-board-3x3 ${isComplete ? 'completed' : ''}" style="width:${w}px; height:${h}px;">${cellsHtml}</div>`;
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

    if (item.slot === 'piece') {
      const pNo = Number(item.pieceNo) || 1;
      const r = Math.floor((pNo - 1) / 3);
      const c = (pNo - 1) % 3;
      const tileW = Math.round(sz * 0.82);
      const tileH = Math.round(sz * 1.0);
      const imgUrl = getAssetUrl(`${item.themeKey}_costume`);
      return `
        <div class="mv-piece-tile-thumb" style="width:${tileW}px; height:${tileH}px; background-image:url('${imgUrl}'); background-size:300% 300%; background-position:${c * 50}% ${r * 50}%;">
          <span class="mv-piece-num-chip">${pNo}</span>
        </div>
      `;
    }

    const isBg = (item.slot === 'bg');
    return `<div style="width:${sz}px;height:${sz}px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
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
    THEMES: AVATAR_THEMES,
    THEME_MAP,
    COSTUMES,
    BACKGROUNDS,
    PIECES,
    CATALOG: AVATAR_CATALOG,
    CATALOG_MAP,
    PART_LAYOUT,
    registerTheme,
    injectStyles: injectAvatarStylesOnce,
    getAssetUrl,
    resolveEquippedThemeKey,
    renderPartImageLayer,
    renderOutfitSandwichLayers,
    renderRiggedFigureSvg,
    renderPuzzleBoard: renderCostumePuzzleBoard,
    getTarotBackUrl: function () { return getAssetUrl('tarot_back'); },
    getItem: function (id) { return CATALOG_MAP[id] || EXPR_MAP[id] || null; },
    renderAvatar: renderMadeVocaAvatar,
    renderPartThumb: renderAvatarPartThumb
  };
})();
