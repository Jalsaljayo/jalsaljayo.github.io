// ============================================================================
// 메이드보카 (MadeVoca) 마스코트 & 10테마 50종 파츠 HD 일러스트 엔진 (avatar-parts.js v2)
// - 마비노기 모바일 감성 동화풍 셀셰이딩 · 다중 그라디언트 · 실시간 파츠 모션 리마스터
// - 공식 크림 모찌 마스코트 + 터치 해피 표정 + 6단 정밀 레이어드 조립
// ============================================================================
(function () {
  'use strict';

  const RARITY_META = {
    COMMON:   { key: 'COMMON',   name: '일반',   prob: '50%',   color: '#526071', bg: '#F1F5F9', border: '#CBD5E1', glow: 'rgba(100,116,139,0.25)', beam: '#94A3B8' },
    UNCOMMON: { key: 'UNCOMMON', name: '고급',   prob: '28%',   color: '#15803D', bg: '#DCFCE7', border: '#6EE7B7', glow: 'rgba(16,185,129,0.35)',  beam: '#34D399' },
    RARE:     { key: 'RARE',     name: '레어',   prob: '15%',   color: '#0369A1', bg: '#E0F2FE', border: '#60A5FA', glow: 'rgba(56,189,248,0.45)',  beam: '#38BDF8' },
    ELITE:    { key: 'ELITE',    name: '엘리트', prob: '5.5%',  color: '#7E22CE', bg: '#F3E8FF', border: '#C084FC', glow: 'rgba(168,85,247,0.55)',  beam: '#C084FC' },
    LEGEND:   { key: 'LEGEND',   name: '전설',   prob: '1.5%',  color: '#B45309', bg: '#FEF3C7', border: '#FBBF24', glow: 'rgba(251,191,36,0.72)',  beam: '#FDE047' }
  };

  const SLOT_META = {
    hat:    { key: 'hat',    name: '모자',   icon: '🎩', order: 1, viewBox: '30 2 140 96' },
    outfit: { key: 'outfit', name: '의상',   icon: '👗', order: 2, viewBox: '32 110 136 102' },
    face:   { key: 'face',   name: '얼굴',   icon: '👓', order: 3, viewBox: '42 52 116 78' },
    hand:   { key: 'hand',   name: '손소품', icon: '🪄', order: 4, viewBox: '104 86 94 116' },
    bg:     { key: 'bg',     name: '배경',   icon: '🌅', order: 5, viewBox: '0 0 200 220' }
  };

  const AVATAR_THEMES = [
    { key: 'casual',  order: 1,  name: '현대 데일리룩',     rarity: 'COMMON',   desc: '산뜻한 캠퍼스 산책 코디',       items: ['데일리 코튼 볼캡', '파스텔 후드집업', '블랙 뿔테 안경', '아이스 텀블러', '햇살 가득 오후 창가'] },
    { key: 'school',  order: 2,  name: '하이스쿨 교복',     rarity: 'COMMON',   desc: '방과후 교실의 단정한 설렘',     items: ['단정한 니트 베레모', '하이스쿨 동복 재킷', '모범생 동글이 안경', '만점 국어 단어장', '방과후 노을빛 교실'] },
    { key: 'camping', order: 3,  name: '캠프파이어 라이프', rarity: 'UNCOMMON', desc: '모닥불 옆 류트 선율과 별밤',     items: ['탐험가 사파리 모자', '포근한 여행자 판초', '모험가 반창고 볼터치', '음유시인 나무 류트', '타오르는 모닥불 밤하늘'] },
    { key: 'cafe',    order: 4,  name: '감성 북카페',       rarity: 'UNCOMMON', desc: '달콤한 디저트와 책 향기',       items: ['파티시에 크림 베레모', '바리스타 스트라이프 앞치마', '달콤 하트 블러셔', '딸기 쇼트케이크 포크', '아늑한 북카페 가렌드'] },
    { key: 'knight',  order: 5,  name: '중세 왕국 기사단',   rarity: 'RARE',     desc: '맹세를 지키는 은빛 성채의 검',   items: ['은빛 기사단 철투구', '왕국 기사 플레이트 갑주', '기사단장의 외알안경', '수호자의 실버 롱소드', '왕국 성채의 푸른 깃발'] },
    { key: 'seonbi',  order: 6,  name: '성균관 선비와 고전', rarity: 'RARE',     desc: '달빛 아래 시를 읊는 풍류 유생', items: ['정갈한 선비 흑립(갓)', '쪽빛 성균관 유생 도포', '홍매화 꽃잎 볼장식', '고전시가 비단 족자', '보름달과 매화 수묵화'] },
    { key: 'wizard',  order: 7,  name: '별빛 마법학회',     rarity: 'ELITE',    desc: '고대 한글 룬을 깨우는 대마법사', items: ['별장식 대마법사 고깔', '아스트랄 벨벳 로브', '신비한 황금 룬 모노클', '마력 보주 스태프', '고대 한글 룬 마법진'] },
    { key: 'cyber',   order: 8,  name: '네온 사이버펑크',   rarity: 'ELITE',    desc: '미래 도시의 홀로그램 러너',     items: ['홀로그램 네온 헤드셋', '사이버 테크웨어 재킷', '네온 스카우터 바이저', '플라즈마 에너지 블레이드', '디지털 매트릭스 오라'] },
    { key: 'royal',   order: 9,  name: '태양의 황실 성기사', rarity: 'LEGEND',   desc: '천상의 날개와 황금 성검의 주인', items: ['루비 황금 대왕관', '크림슨 황제 벨벳 망토', '황금 월계수 눈가 장식', '전설의 황금 만년필 성검', '찬란한 천상의 황금 날개'] },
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
  // 글로벌 HD 셰이더 그라디언트 & 실시간 애니메이션 주입 (1회)
  // --------------------------------------------------------------------------
  function injectAvatarDefsAndStylesOnce() {
    if (document.getElementById('mvAvatarPartsHdDefs')) return;

    const defsWrap = document.createElement('div');
    defsWrap.id = 'mvAvatarPartsHdDefs';
    defsWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    defsWrap.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <!-- 마스코트 모찌 피부 입체 셀셰이딩 -->
          <radialGradient id="mvSkinHead" cx="44%" cy="32%" r="68%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="48%" stop-color="#FBF0E2"/>
            <stop offset="84%" stop-color="#F5E2CA"/>
            <stop offset="100%" stop-color="#EBD0B3"/>
          </radialGradient>
          <radialGradient id="mvSkinBody" cx="48%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#FFFDF9"/>
            <stop offset="55%" stop-color="#FAECDA"/>
            <stop offset="100%" stop-color="#EAD2B7"/>
          </radialGradient>
          <radialGradient id="mvCheekBlush" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FF94A2" stop-opacity="0.82"/>
            <stop offset="60%" stop-color="#FBB2B8" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#FBB2B8" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="mvBellyPatch" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F0F8FF"/>
            <stop offset="100%" stop-color="#D8ECF8"/>
          </linearGradient>
          <linearGradient id="mvEyeIris" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0F172A"/>
            <stop offset="65%" stop-color="#1E293B"/>
            <stop offset="100%" stop-color="#475569"/>
          </linearGradient>

          <!-- 금속 · 보석 · 원단 전용 고급 셰이더 -->
          <linearGradient id="mvGoldLux" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFFBEB"/>
            <stop offset="32%" stop-color="#FDE047"/>
            <stop offset="68%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#92400E"/>
          </linearGradient>
          <linearGradient id="mvSilverLux" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="42%" stop-color="#E2E8F0"/>
            <stop offset="78%" stop-color="#94A3B8"/>
            <stop offset="100%" stop-color="#475569"/>
          </linearGradient>
          <linearGradient id="mvRubyGem" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FDA4AF"/>
            <stop offset="35%" stop-color="#EF4444"/>
            <stop offset="100%" stop-color="#881337"/>
          </linearGradient>
          <linearGradient id="mvSapphireGem" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#BAE6FD"/>
            <stop offset="40%" stop-color="#0284C7"/>
            <stop offset="100%" stop-color="#1E3A8A"/>
          </linearGradient>
          <linearGradient id="mvAstralVelvet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#7E22CE"/>
            <stop offset="55%" stop-color="#4C1D95"/>
            <stop offset="100%" stop-color="#1E1B4B"/>
          </linearGradient>
          <linearGradient id="mvCosmicCoat" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1E1B4B"/>
            <stop offset="45%" stop-color="#5B21B6"/>
            <stop offset="80%" stop-color="#0369A1"/>
            <stop offset="100%" stop-color="#0F766E"/>
          </linearGradient>
          <linearGradient id="mvRoyalCrimson" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#DC2626"/>
            <stop offset="65%" stop-color="#991B1B"/>
            <stop offset="100%" stop-color="#450A0A"/>
          </linearGradient>

          <!-- 부드러운 소프트 드롭 섀도우 -->
          <filter id="mvSoftDrop" x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#1E293B" flood-opacity="0.16"/>
          </filter>
          <filter id="mvGlowGold" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
      </svg>
    `;
    document.body.appendChild(defsWrap);

    const st = document.createElement('style');
    st.id = 'mvAvatarPartsStyle';
    st.textContent = `
      @keyframes mvMascotBreath {
        0%, 100% { transform: translateY(0px) scale(1, 1); }
        50% { transform: translateY(-3.5px) scale(0.992, 1.008); }
      }
      @keyframes mvMascotBlink {
        0%, 91%, 100% { transform: scaleY(1); }
        95% { transform: scaleY(0.08); }
      }
      @keyframes mvAuraSpinSlow {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes mvAuraSpinRev {
        from { transform: rotate(360deg); }
        to { transform: rotate(0deg); }
      }
      @keyframes mvFlameDance {
        0%, 100% { transform: scale(1, 1) rotate(-2deg); }
        50% { transform: scale(0.94, 1.12) rotate(3deg); }
      }
      @keyframes mvFloatProp {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-4px) rotate(2deg); }
      }
      @keyframes mvWingLeft {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(-6deg); }
      }
      @keyframes mvWingRight {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(6deg); }
      }
      @keyframes mvTwinkle {
        0%, 100% { opacity: 0.35; transform: scale(0.85); }
        50% { opacity: 1; transform: scale(1.18); }
      }
      @keyframes mvNoteRise {
        0% { opacity: 0; transform: translateY(4px) scale(0.8); }
        40% { opacity: 1; }
        100% { opacity: 0; transform: translateY(-14px) scale(1.08); }
      }
      .mv-avatar-svg .mv-anim-bob {
        animation: mvMascotBreath 3s ease-in-out infinite;
        transform-origin: 100px 185px;
      }
      .mv-avatar-svg .mv-anim-blink {
        animation: mvMascotBlink 4.6s infinite;
        transform-origin: 100px 92px;
      }
      .mv-avatar-svg .mv-spin-cw {
        animation: mvAuraSpinSlow 20s linear infinite;
        transform-origin: 100px 128px;
      }
      .mv-avatar-svg .mv-spin-ccw {
        animation: mvAuraSpinRev 15s linear infinite;
        transform-origin: 100px 128px;
      }
      .mv-avatar-svg .mv-flame {
        animation: mvFlameDance 0.9s ease-in-out infinite;
        transform-origin: 156px 190px;
      }
      .mv-avatar-svg .mv-float-prop {
        animation: mvFloatProp 2.4s ease-in-out infinite;
        transform-origin: 156px 145px;
      }
      .mv-avatar-svg .mv-wing-l {
        animation: mvWingLeft 2.6s ease-in-out infinite;
        transform-origin: 78px 135px;
      }
      .mv-avatar-svg .mv-wing-r {
        animation: mvWingRight 2.6s ease-in-out infinite;
        transform-origin: 122px 135px;
      }
      .mv-avatar-svg .mv-twinkle {
        animation: mvTwinkle 2s ease-in-out infinite;
        transform-box: fill-box;
        transform-origin: center;
      }
      .mv-avatar-svg .mv-note-float {
        animation: mvNoteRise 2.5s ease-out infinite;
      }
    `;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // [1층] HD 배경 · 무대 아트워크 (10종 + 기본 아틀리에 무대)
  // --------------------------------------------------------------------------
  function svgBg(id) {
    switch (id) {
      case 'casual_bg':
        return `<defs><linearGradient id="hdBgCas" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="65%" stop-color="#F8FAFC"/><stop offset="100%" stop-color="#EDE9FE"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgCas)"/>
          <rect x="18" y="18" width="68" height="84" rx="10" fill="#BAE6FD" stroke="#FFFFFF" stroke-width="4"/>
          <circle cx="40" cy="44" r="10" fill="#FEF08A" opacity="0.9"/>
          <path d="M24,78 Q42,66 56,76 T82,74 L82,98 L22,98 Z" fill="#86EFAC" opacity="0.8"/>
          <line x1="52" y1="18" x2="52" y2="102" stroke="#FFFFFF" stroke-width="3.5"/>
          <line x1="18" y1="60" x2="86" y2="60" stroke="#FFFFFF" stroke-width="3.5"/>
          <polygon points="26,102 152,220 200,220 84,102" fill="rgba(254,249,195,0.52)"/>
          <circle cx="128" cy="142" r="2.2" fill="#FDE047" class="mv-twinkle"/>
          <circle cx="148" cy="168" r="1.8" fill="#FFFFFF" class="mv-twinkle"/>
          <ellipse cx="100" cy="197" rx="58" ry="12" fill="rgba(59,130,166,0.12)"/>`;

      case 'school_bg':
        return `<defs><linearGradient id="hdBgSch" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FED7AA"/><stop offset="60%" stop-color="#FFEDD5"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgSch)"/>
          <rect x="18" y="20" width="164" height="78" rx="9" fill="#134E4A" stroke="#9A3412" stroke-width="4.5"/>
          <rect x="24" y="93" width="152" height="5" rx="2" fill="#78350F"/>
          <rect x="42" y="90" width="12" height="3" rx="1" fill="#FFFFFF"/><rect x="58" y="90" width="10" height="3" rx="1" fill="#FDA4AF"/>
          <text x="32" y="47" font-size="11" font-weight="800" fill="rgba(255,255,255,0.78)">오늘의 시어 · 별 헤는 밤</text>
          <path d="M32,60 H122 M32,72 H92" stroke="rgba(255,255,255,0.38)" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 4"/>
          <circle cx="158" cy="44" r="3" fill="#FBCFE8" class="mv-twinkle"/><circle cx="170" cy="64" r="2.4" fill="#FBCFE8"/>
          <ellipse cx="100" cy="197" rx="58" ry="12" fill="rgba(154,52,18,0.14)"/>`;

      case 'camping_bg':
        return `<defs><linearGradient id="hdBgCmp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#090D16"/><stop offset="58%" stop-color="#1E293B"/><stop offset="100%" stop-color="#064E3B"/></linearGradient>
          <radialGradient id="hdFireGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FB923C" stop-opacity="0.55"/><stop offset="100%" stop-color="#FB923C" stop-opacity="0"/></radialGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgCmp)"/>
          <circle cx="32" cy="30" r="2" fill="#FEF08A" class="mv-twinkle"/><circle cx="76" cy="22" r="1.4" fill="#FFFFFF"/>
          <circle cx="154" cy="26" r="2.2" fill="#FDE047" class="mv-twinkle"/><circle cx="174" cy="48" r="1.5" fill="#BAE6FD"/>
          <path d="M142,20 A11,11 0 1,0 152,36 A9,9 0 1,1 142,20 Z" fill="#FEF08A"/>
          <polygon points="8,176 38,112 68,176" fill="#065F46"/><polygon points="28,176 54,126 80,176" fill="#047857"/>
          <polygon points="132,176 164,108 196,176" fill="#065F46"/>
          <path d="M0,174 Q100,166 200,174 L200,220 L0,220 Z" fill="#064E3B"/>
          <circle cx="156" cy="186" r="34" fill="url(#hdFireGlow)"/>
          <g transform="translate(156,190)">
            <line x1="-15" y1="6" x2="15" y2="0" stroke="#78350F" stroke-width="5" stroke-linecap="round"/>
            <line x1="-14" y1="0" x2="14" y2="6" stroke="#92400E" stroke-width="5" stroke-linecap="round"/>
          </g>
          <g class="mv-flame">
            <path d="M156,164 C168,174 168,188 156,191 C144,188 144,174 156,164 Z" fill="#F97316"/>
            <path d="M156,171 C163,178 163,187 156,190 C149,187 149,178 156,171 Z" fill="#FACC15"/>
            <circle cx="151" cy="158" r="1.8" fill="#FDE047" class="mv-twinkle"/>
          </g>
          <ellipse cx="100" cy="197" rx="54" ry="11" fill="rgba(0,0,0,0.32)"/>`;

      case 'cafe_bg':
        return `<defs><linearGradient id="hdBgCafe" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="100%" stop-color="#FDE68A" stop-opacity="0.35"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="#FDF8F2"/>
          <rect width="200" height="220" rx="26" fill="url(#hdBgCafe)"/>
          <path d="M8,20 Q100,50 192,20" fill="none" stroke="#92400E" stroke-width="2"/>
          <polygon points="30,26 44,30 35,44" fill="#FDA4AF"/><polygon points="68,33 82,35 74,49" fill="#FCD34D"/>
          <polygon points="118,35 132,33 126,49" fill="#93C5FD"/><polygon points="156,30 170,26 165,44" fill="#F9A8D4"/>
          <circle cx="52" cy="32" r="4" fill="#FEF08A" class="mv-twinkle"/><circle cx="100" cy="37" r="4.5" fill="#FEF08A" class="mv-twinkle"/><circle cx="148" cy="32" r="4" fill="#FEF08A" class="mv-twinkle"/>
          <rect x="18" y="68" width="52" height="7" rx="3.5" fill="#B45309"/>
          <rect x="24" y="50" width="9" height="18" rx="2" fill="#60A5FA"/><rect x="35" y="46" width="10" height="22" rx="2" fill="#F87171"/><rect x="47" y="52" width="9" height="16" rx="2" fill="#34D399"/>
          <ellipse cx="100" cy="197" rx="58" ry="12" fill="rgba(146,64,14,0.10)"/>`;

      case 'knight_bg':
        return `<defs><linearGradient id="hdBgKni" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#CBD5E1"/><stop offset="55%" stop-color="#EFF6FF"/><stop offset="100%" stop-color="#DBEAFE"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgKni)"/>
          <rect x="10" y="0" width="14" height="220" fill="#E2E8F0"/><rect x="176" y="0" width="14" height="220" fill="#E2E8F0"/>
          <path d="M26,0 H58 V76 L42,92 L26,76 Z" fill="url(#mvSapphireGem)" stroke="url(#mvGoldLux)" stroke-width="2.5"/>
          <path d="M142,0 H174 V76 L158,92 L142,76 Z" fill="url(#mvSapphireGem)" stroke="url(#mvGoldLux)" stroke-width="2.5"/>
          <polygon points="42,34 46,44 56,44 48,50 51,60 42,54 33,60 36,50 28,44 38,44" fill="url(#mvGoldLux)"/>
          <polygon points="158,34 162,44 172,44 164,50 167,60 158,54 149,60 152,50 144,44 154,44" fill="url(#mvGoldLux)"/>
          <ellipse cx="100" cy="197" rx="60" ry="12" fill="rgba(30,58,138,0.14)"/>`;

      case 'seonbi_bg':
        return `<defs><linearGradient id="hdBgSnb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F5F0E1"/><stop offset="100%" stop-color="#EAE2CC"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgSnb)"/>
          <circle cx="146" cy="54" r="32" fill="#FFFBEB" opacity="0.95"/>
          <circle cx="146" cy="54" r="36" fill="none" stroke="#FDE68A" stroke-width="2" opacity="0.6"/>
          <path d="M24,180 Q60,136 92,180 Z" fill="#D6D3D1" opacity="0.55"/>
          <path d="M98,180 Q144,124 196,180 Z" fill="#A8A29E" opacity="0.45"/>
          <path d="M0,68 Q46,48 88,78" fill="none" stroke="#44403C" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M48,59 Q64,42 82,46" fill="none" stroke="#44403C" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="38" cy="60" r="5.5" fill="#FB7185"/><circle cx="66" cy="66" r="5" fill="#F43F5E"/><circle cx="78" cy="46" r="4.5" fill="#FDA4AF"/>
          <circle cx="112" cy="92" r="2.8" fill="#FB7185" class="mv-twinkle"/>
          <ellipse cx="100" cy="197" rx="58" ry="11" fill="rgba(68,64,60,0.14)"/>`;

      case 'wizard_bg':
        return `<defs><radialGradient id="hdBgWiz" cx="50%" cy="52%" r="65%"><stop offset="0%" stop-color="#4C1D95"/><stop offset="65%" stop-color="#1E1B4B"/><stop offset="100%" stop-color="#0F172A"/></radialGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgWiz)"/>
          <g class="mv-spin-cw" opacity="0.65">
            <circle cx="100" cy="128" r="76" fill="none" stroke="#C084FC" stroke-width="2" stroke-dasharray="8 5"/>
            <circle cx="100" cy="128" r="66" fill="none" stroke="#38BDF8" stroke-width="1.2"/>
            <polygon points="100,54 164,165 36,165" fill="none" stroke="#F472B6" stroke-width="1.6"/>
            <polygon points="100,202 164,91 36,91" fill="none" stroke="#FDE047" stroke-width="1.6"/>
          </g>
          <g class="mv-spin-ccw" opacity="0.45">
            <rect x="56" y="84" width="88" height="88" fill="none" stroke="#A78BFA" stroke-width="1.4"/>
          </g>
          <text x="22" y="36" font-size="11" font-weight="900" fill="#E9D5FF" opacity="0.85">훈 · 민 · 정 · 음</text>
          <circle cx="34" cy="122" r="3" fill="#38BDF8" class="mv-twinkle"/><circle cx="168" cy="96" r="3" fill="#FDE047" class="mv-twinkle"/>`;

      case 'cyber_bg':
        return `<defs><linearGradient id="hdBgCyb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#090D16"/><stop offset="65%" stop-color="#111827"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgCyb)"/>
          <g stroke="rgba(34,211,238,0.28)" stroke-width="1.2">
            <line x1="0" y1="162" x2="200" y2="162"/><line x1="0" y1="180" x2="200" y2="180"/><line x1="0" y1="200" x2="200" y2="200"/>
            <line x1="100" y1="145" x2="10" y2="220"/><line x1="100" y1="145" x2="65" y2="220"/><line x1="100" y1="145" x2="135" y2="220"/><line x1="100" y1="145" x2="190" y2="220"/>
          </g>
          <g class="mv-spin-cw">
            <circle cx="100" cy="118" r="70" fill="none" stroke="#EC4899" stroke-width="2.4" stroke-dasharray="24 10" opacity="0.75"/>
          </g>
          <g class="mv-spin-ccw">
            <circle cx="100" cy="118" r="58" fill="none" stroke="#22D3EE" stroke-width="2" stroke-dasharray="14 8" opacity="0.7"/>
          </g>`;

      case 'royal_bg':
        return `<defs><radialGradient id="hdBgRoy" cx="50%" cy="40%" r="68%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="48%" stop-color="#FEF3C7"/><stop offset="100%" stop-color="#FDE68A"/></radialGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgRoy)"/>
          <polygon points="100,108 30,0 72,0" fill="rgba(255,255,255,0.55)"/><polygon points="100,108 128,0 170,0" fill="rgba(255,255,255,0.55)"/>
          <g class="mv-spin-cw" opacity="0.55">
            <circle cx="100" cy="108" r="70" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 4"/>
          </g>
          <!-- 천상의 6익 날개 (좌·우 날갯짓 모션) -->
          <g class="mv-wing-l">
            <path d="M74,132 C30,118 8,82 22,52 C30,74 48,88 74,98 Z" fill="#FFFFFF" stroke="url(#mvGoldLux)" stroke-width="2.4"/>
            <path d="M72,144 C34,138 14,112 24,88 C34,104 50,114 74,120 Z" fill="#FFFBEB" stroke="url(#mvGoldLux)" stroke-width="2"/>
          </g>
          <g class="mv-wing-r">
            <path d="M126,132 C170,118 192,82 178,52 C170,74 152,88 126,98 Z" fill="#FFFFFF" stroke="url(#mvGoldLux)" stroke-width="2.4"/>
            <path d="M128,144 C166,138 186,112 176,88 C166,104 150,114 126,120 Z" fill="#FFFBEB" stroke="url(#mvGoldLux)" stroke-width="2"/>
          </g>
          <circle cx="34" cy="42" r="3" fill="#F59E0B" class="mv-twinkle"/><circle cx="166" cy="42" r="3" fill="#F59E0B" class="mv-twinkle"/>
          <ellipse cx="100" cy="197" rx="60" ry="12" fill="rgba(180,83,9,0.18)"/>`;

      case 'cosmic_bg':
        return `<defs><linearGradient id="hdBgCos" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#090D16"/><stop offset="45%" stop-color="#2E1065"/><stop offset="100%" stop-color="#083344"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgCos)"/>
          <path d="M6,62 Q68,18 134,54 T196,34" fill="none" stroke="#38BDF8" stroke-width="12" stroke-linecap="round" opacity="0.26"/>
          <path d="M12,78 Q82,34 148,68 T196,52" fill="none" stroke="#F472B6" stroke-width="9" stroke-linecap="round" opacity="0.28"/>
          <path d="M18,92 Q90,52 158,82" fill="none" stroke="#34D399" stroke-width="6" stroke-linecap="round" opacity="0.22"/>
          <line x1="168" y1="18" x2="128" y2="48" stroke="#FEF08A" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="128" cy="48" r="2.8" fill="#FFFFFF" class="mv-twinkle"/>
          <circle cx="36" cy="32" r="2.2" fill="#FDE047" class="mv-twinkle"/><circle cx="174" cy="96" r="2.4" fill="#BAE6FD" class="mv-twinkle"/><circle cx="26" cy="128" r="2" fill="#F472B6" class="mv-twinkle"/>
          <ellipse cx="100" cy="197" rx="58" ry="11" fill="rgba(56,189,248,0.18)"/>`;

      default:
        return `<defs><radialGradient id="hdBgDef" cx="50%" cy="38%" r="70%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#F2EFE9"/></radialGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#hdBgDef)"/>
          <ellipse cx="100" cy="197" rx="54" ry="11" fill="rgba(25,31,40,0.07)"/>`;
    }
  }

  // --------------------------------------------------------------------------
  // [2층] 뒷망토 레이어 (풍성한 주름과 안감 배색)
  // --------------------------------------------------------------------------
  function svgBackCape(outfitId) {
    if (outfitId === 'royal_outfit') {
      return `<g filter="url(#mvSoftDrop)">
        <path d="M54,124 C28,148 26,186 38,200 L162,200 C174,186 172,148 146,124 Z" fill="url(#mvRoyalCrimson)" stroke="#291515" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M44,196 L156,196" stroke="url(#mvGoldLux)" stroke-width="3.5" stroke-linecap="round"/>
      </g>`;
    }
    if (outfitId === 'wizard_outfit') {
      return `<g filter="url(#mvSoftDrop)">
        <path d="M56,126 C34,150 32,186 44,198 L156,198 C168,186 166,150 144,126 Z" fill="url(#mvAstralVelvet)" stroke="#1E1B4B" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="52" cy="184" r="2" fill="#FDE047"/><circle cx="148" cy="184" r="2" fill="#FDE047"/>
      </g>`;
    }
    if (outfitId === 'knight_outfit') {
      return `<path d="M58,128 C42,152 40,184 46,196 L154,196 C160,184 158,152 142,128 Z" fill="url(#mvSapphireGem)" stroke="#1E293B" stroke-width="2.6" stroke-linejoin="round"/>`;
    }
    if (outfitId === 'cosmic_outfit') {
      return `<path d="M54,126 C32,152 32,188 44,200 L156,200 C168,188 168,152 146,126 Z" fill="url(#mvCosmicCoat)" stroke="#38BDF8" stroke-width="2.4" stroke-linejoin="round"/>`;
    }
    return '';
  }

  // --------------------------------------------------------------------------
  // [3층] 메이드보카 공식 마스코트 HD 셀셰이딩 본체 (원작 눈·볼·배 패치 완벽 고증)
  // --------------------------------------------------------------------------
  function svgMascotBase(animate, happyMode) {
    const blinkCls = (animate && !happyMode) ? ' class="mv-anim-blink"' : '';
    const eyesSvg = happyMode
      ? `<!-- 터치 리액션: 행복한 반달 웃음눈 -->
         <path d="M70,92 Q80,81 90,92" fill="none" stroke="#1E293B" stroke-width="3.6" stroke-linecap="round"/>
         <path d="M110,92 Q120,81 130,92" fill="none" stroke="#1E293B" stroke-width="3.6" stroke-linecap="round"/>`
      : `<!-- 초롱초롱 듀얼 하이라이트 눈망울 -->
         <g${blinkCls}>
           <ellipse cx="79" cy="92" rx="7.6" ry="8.4" fill="url(#mvEyeIris)"/>
           <ellipse cx="76.5" cy="88.8" rx="3.1" ry="3.4" fill="#FFFFFF"/>
           <circle cx="81.8" cy="95.2" r="1.5" fill="#FFFFFF"/>
           <path d="M75,98 Q79,100 83,98" fill="none" stroke="#60A5FA" stroke-width="1.3" opacity="0.65" stroke-linecap="round"/>

           <ellipse cx="121" cy="92" rx="7.6" ry="8.4" fill="url(#mvEyeIris)"/>
           <ellipse cx="118.5" cy="88.8" rx="3.1" ry="3.4" fill="#FFFFFF"/>
           <circle cx="123.8" cy="95.2" r="1.5" fill="#FFFFFF"/>
           <path d="M117,98 Q121,100 125,98" fill="none" stroke="#60A5FA" stroke-width="1.3" opacity="0.65" stroke-linecap="round"/>
         </g>`;

    const mouthSvg = happyMode
      ? `<path d="M92,101 Q100,113 108,101 Z" fill="#FB7185" stroke="#1E293B" stroke-width="2.4" stroke-linejoin="round"/>`
      : `<circle cx="100" cy="97.5" r="1.1" fill="#334155" opacity="0.6"/>
         <path d="M92.5,102.5 Q96.2,107.2 100,102.8 Q103.8,107.2 107.5,102.5" fill="none" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;

    return `
      <g filter="url(#mvSoftDrop)">
        <!-- 통통한 솜방망이 양팔 -->
        <ellipse cx="51" cy="153" rx="14" ry="9.8" transform="rotate(-24 51 153)" fill="url(#mvSkinBody)" stroke="#273244" stroke-width="2.9"/>
        <ellipse cx="149" cy="153" rx="14" ry="9.8" transform="rotate(24 149 153)" fill="url(#mvSkinBody)" stroke="#273244" stroke-width="2.9"/>
        <!-- 앙증맞은 두 발 -->
        <ellipse cx="83" cy="193" rx="12.5" ry="8.5" fill="url(#mvSkinBody)" stroke="#273244" stroke-width="2.9"/>
        <ellipse cx="117" cy="193" rx="12.5" ry="8.5" fill="url(#mvSkinBody)" stroke="#273244" stroke-width="2.9"/>
        <!-- 모찌 몸통 -->
        <path d="M64,125 C51,148 54,184 73,190 L127,190 C146,184 149,148 136,125 Z" fill="url(#mvSkinBody)" stroke="#273244" stroke-width="3" stroke-linejoin="round"/>
        <!-- 시그니처 파스텔 스카이블루 펭귄 배 패치 -->
        <ellipse cx="100" cy="162" rx="23" ry="20" fill="url(#mvBellyPatch)" stroke="#B8D8EB" stroke-width="1.8"/>
        <!-- 턱 아래 부드러운 앰비언트 그림자 -->
        <ellipse cx="100" cy="136" rx="34" ry="7" fill="rgba(146,102,68,0.13)"/>
        <!-- 동글동글 모찌 얼굴 -->
        <ellipse cx="100" cy="91" rx="54" ry="46" fill="url(#mvSkinHead)" stroke="#273244" stroke-width="3.1"/>
        <!-- 정수리 소프트 하이라이트 -->
        <path d="M74,55 Q100,47 126,55" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity="0.75"/>
      </g>
      <!-- 수채화 에어브러시 볼터치 -->
      <ellipse cx="62" cy="103" rx="15" ry="10" fill="url(#mvCheekBlush)"/>
      <ellipse cx="138" cy="103" rx="15" ry="10" fill="url(#mvCheekBlush)"/>
      <line x1="58" y1="102" x2="61" y2="105" stroke="#F43F5E" stroke-width="1.4" opacity="0.45" stroke-linecap="round"/>
      <line x1="139" y1="102" x2="142" y2="105" stroke="#F43F5E" stroke-width="1.4" opacity="0.45" stroke-linecap="round"/>
      <!-- 메이드보카 시그니처 청록 눈썹 -->
      <path d="M71,75 Q79,70 87,74" fill="none" stroke="#3B82A6" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M113,74 Q121,70 129,75" fill="none" stroke="#3B82A6" stroke-width="2.6" stroke-linecap="round"/>
      ${eyesSvg}
      ${mouthSvg}
    `;
  }

  // --------------------------------------------------------------------------
  // [4층] HD 한벌 의상 파츠 (10종 — 입체 칼라·주름·금장 장식)
  // --------------------------------------------------------------------------
  function svgOutfit(id) {
    switch (id) {
      case 'casual_outfit':
        return `<defs><linearGradient id="hdOutCas" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#93C5FD"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient></defs>
          <path d="M61,131 C50,152 53,184 72,190 L128,190 C147,184 150,152 139,131 Q100,142 61,131 Z" fill="url(#hdOutCas)" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M68,131 Q100,146 132,131" fill="none" stroke="#E0F2FE" stroke-width="5" stroke-linecap="round"/>
          <line x1="100" y1="138" x2="100" y2="190" stroke="#FFFFFF" stroke-width="3.2"/>
          <path d="M73,167 H127 L123,185 H77 Z" fill="#0284C7" fill-opacity="0.35" stroke="#FFFFFF" stroke-width="1.6"/>
          <line x1="90" y1="139" x2="89" y2="156" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><circle cx="89" cy="157" r="2.2" fill="#FEF08A"/>
          <line x1="110" y1="139" x2="111" y2="156" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><circle cx="111" cy="157" r="2.2" fill="#FEF08A"/>`;

      case 'school_outfit':
        return `<defs><linearGradient id="hdOutSch" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
          <path d="M61,131 C50,152 53,184 72,190 L128,190 C147,184 150,152 139,131 Z" fill="url(#hdOutSch)" stroke="#0F172A" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="82,132 118,132 100,166" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>
          <polygon points="82,132 94,158 74,152" fill="#475569" stroke="#0F172A" stroke-width="1.8"/>
          <polygon points="118,132 106,158 126,152" fill="#475569" stroke="#0F172A" stroke-width="1.8"/>
          <polygon points="96.5,135 103.5,135 105,158 100,165 95,158" fill="url(#mvRubyGem)"/>
          <line x1="96" y1="146" x2="104" y2="149" stroke="#FDE047" stroke-width="1.6"/>
          <rect x="113" y="156" width="14" height="11" rx="2.5" fill="#1E293B" stroke="url(#mvGoldLux)" stroke-width="1.6"/>
          <circle cx="100" cy="175" r="2.5" fill="url(#mvGoldLux)"/><circle cx="100" cy="184" r="2.5" fill="url(#mvGoldLux)"/>`;

      case 'camping_outfit':
        return `<defs><linearGradient id="hdOutCmp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient></defs>
          <path d="M54,130 C45,152 50,176 62,184 L100,192 L138,184 C150,176 155,152 146,130 Q100,143 54,130 Z" fill="url(#hdOutCmp)" stroke="#273244" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M66,131 Q100,146 134,131" fill="none" stroke="#FEF3C7" stroke-width="5.5" stroke-linecap="round"/>
          <polyline points="58,167 72,176 86,167 100,177 114,167 128,176 142,167" fill="none" stroke="#FFFBEB" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="94" y="145" width="12" height="5" rx="2.5" fill="#78350F"/><rect x="94" y="155" width="12" height="5" rx="2.5" fill="#78350F"/>
          <circle cx="100" cy="138" r="5.5" fill="#10B981" stroke="#064E3B" stroke-width="2"/>`;

      case 'cafe_outfit':
        return `<path d="M61,131 C50,152 53,184 72,190 L128,190 C147,184 150,152 139,131 Z" fill="#FFFBEB" stroke="#273244" stroke-width="2.8"/>
          <path d="M72,136 H128 L132,189 H68 Z" fill="#6D4C41" stroke="#3E2723" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="84" y1="136" x2="82" y2="189" stroke="#FDE68A" stroke-width="1.8" opacity="0.65"/>
          <line x1="100" y1="136" x2="100" y2="189" stroke="#FDE68A" stroke-width="1.8" opacity="0.65"/>
          <line x1="116" y1="136" x2="118" y2="189" stroke="#FDE68A" stroke-width="1.8" opacity="0.65"/>
          <path d="M90,136 C93,131 98,133 100,137 C102,133 107,131 110,136 C107,141 102,140 100,137 C98,140 93,141 90,136 Z" fill="#F43F5E" stroke="#881337" stroke-width="1.5"/>
          <rect x="85" y="164" width="30" height="15" rx="4" fill="#4E342E" stroke="#FDE68A" stroke-width="1.2"/>`;

      case 'knight_outfit':
        return `<path d="M61,131 C50,152 53,184 72,190 L128,190 C147,184 150,152 139,131 Z" fill="url(#mvSilverLux)" stroke="#1E293B" stroke-width="2.8"/>
          <ellipse cx="58" cy="138" rx="15" ry="9.5" fill="url(#mvSilverLux)" stroke="#1E293B" stroke-width="2.5"/>
          <ellipse cx="142" cy="138" rx="15" ry="9.5" fill="url(#mvSilverLux)" stroke="#1E293B" stroke-width="2.5"/>
          <rect x="65" y="172" width="70" height="7" rx="3" fill="#78350F" stroke="url(#mvGoldLux)" stroke-width="1.6"/>
          <polygon points="100,141 115,154 100,175 85,154" fill="url(#mvSapphireGem)" stroke="url(#mvGoldLux)" stroke-width="2.2"/>
          <line x1="100" y1="145" x2="100" y2="171" stroke="#BAE6FD" stroke-width="1.6"/>`;

      case 'seonbi_outfit':
        return `<defs><linearGradient id="hdOutSnb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EFF6FF"/><stop offset="60%" stop-color="#BFDBFE"/><stop offset="100%" stop-color="#93C5FD"/></linearGradient></defs>
          <path d="M58,131 C46,154 50,185 70,190 L130,190 C150,185 154,154 142,131 Z" fill="url(#hdOutSnb)" stroke="#1E293B" stroke-width="2.8"/>
          <line x1="80" y1="132" x2="118" y2="162" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>
          <line x1="118" y1="132" x2="98" y2="147" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>
          <line x1="80" y1="132" x2="118" y2="162" stroke="#1E3A8A" stroke-width="1.8"/>
          <rect x="64" y="156" width="72" height="5.5" rx="2.5" fill="#1D4ED8"/>
          <path d="M106,158 C118,158 124,170 118,184" fill="none" stroke="#1D4ED8" stroke-width="4" stroke-linecap="round"/>
          <path d="M106,158 C112,166 110,176 104,185" fill="none" stroke="#2563EB" stroke-width="3.5" stroke-linecap="round"/>`;

      case 'wizard_outfit':
        return `<path d="M59,131 C48,154 52,185 72,190 L128,190 C148,185 152,154 141,131 Z" fill="url(#mvAstralVelvet)" stroke="#1E1B4B" stroke-width="2.8"/>
          <path d="M90,134 L100,189 L110,134 Z" fill="#312E81"/>
          <path d="M70,132 L100,154 L130,132" fill="#581C87" stroke="url(#mvGoldLux)" stroke-width="2.6" stroke-linejoin="round"/>
          <circle cx="100" cy="152" r="6" fill="url(#mvSapphireGem)" stroke="url(#mvGoldLux)" stroke-width="2"/>
          <text x="76" y="180" font-size="11" fill="#FDE047">✦</text><text x="114" y="180" font-size="11" fill="#FDE047">✦</text>`;

      case 'cyber_outfit':
        return `<path d="M59,129 C48,152 52,184 72,190 L128,190 C148,184 152,152 141,129 L128,122 L72,122 Z" fill="#111827" stroke="#22D3EE" stroke-width="2.6" stroke-linejoin="round"/>
          <polyline points="72,140 88,155 88,187" fill="none" stroke="#22D3EE" stroke-width="2.4"/>
          <polyline points="128,140 112,155 112,187" fill="none" stroke="#EC4899" stroke-width="2.4"/>
          <circle cx="100" cy="156" r="7.5" fill="#083344" stroke="#22D3EE" stroke-width="2.2"/>
          <circle cx="100" cy="156" r="3.5" fill="#67E8F9" class="mv-twinkle"/>`;

      case 'royal_outfit':
        return `<path d="M59,131 C49,154 53,185 72,190 L128,190 C147,185 151,154 141,131 Z" fill="#FFFBEB" stroke="#78350F" stroke-width="2.8"/>
          <polygon points="88,144 112,144 116,189 84,189" fill="url(#mvRoyalCrimson)" stroke="url(#mvGoldLux)" stroke-width="2"/>
          <!-- 황제 어민(흰 담비 털) 숄 칼라 -->
          <path d="M54,129 Q100,150 146,129 C142,146 124,151 100,151 C76,151 58,146 54,129 Z" fill="#FFFFFF" stroke="url(#mvGoldLux)" stroke-width="2.4"/>
          <circle cx="72" cy="141" r="1.6" fill="#1E293B"/><circle cx="128" cy="141" r="1.6" fill="#1E293B"/>
          <circle cx="100" cy="143" r="7" fill="url(#mvRubyGem)" stroke="url(#mvGoldLux)" stroke-width="2.4"/>`;

      case 'cosmic_outfit':
        return `<path d="M59,131 C48,154 52,185 72,190 L128,190 C148,185 152,154 141,131 Z" fill="url(#mvCosmicCoat)" stroke="#38BDF8" stroke-width="2.6"/>
          <path d="M70,133 Q100,152 130,133" fill="none" stroke="url(#mvGoldLux)" stroke-width="3"/>
          <circle cx="84" cy="162" r="2.5" fill="#FEF08A" class="mv-twinkle"/>
          <circle cx="102" cy="174" r="2.8" fill="#BAE6FD" class="mv-twinkle"/>
          <circle cx="118" cy="156" r="2.4" fill="#F472B6" class="mv-twinkle"/>
          <polyline points="84,162 102,174 118,156" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.3" stroke-dasharray="3 2"/>`;

      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // [5층-A] HD 얼굴 장식 파츠 (10종 — 렌즈 반사광 & 보석 광택)
  // --------------------------------------------------------------------------
  function svgFace(id) {
    switch (id) {
      case 'casual_face':
        return `<g>
          <rect x="62" y="81" width="31" height="21" rx="6.5" fill="rgba(255,255,255,0.18)" stroke="#18181B" stroke-width="3.4"/>
          <rect x="107" y="81" width="31" height="21" rx="6.5" fill="rgba(255,255,255,0.18)" stroke="#18181B" stroke-width="3.4"/>
          <line x1="67" y1="85" x2="73" y2="97" stroke="#FFFFFF" stroke-width="2" opacity="0.65" stroke-linecap="round"/>
          <line x1="112" y1="85" x2="118" y2="97" stroke="#FFFFFF" stroke-width="2" opacity="0.65" stroke-linecap="round"/>
          <line x1="93" y1="90" x2="107" y2="90" stroke="#18181B" stroke-width="3.2"/>
        </g>`;

      case 'school_face':
        return `<g>
          <circle cx="78" cy="92" r="14" fill="rgba(255,255,255,0.16)" stroke="url(#mvGoldLux)" stroke-width="2.8"/>
          <circle cx="122" cy="92" r="14" fill="rgba(255,255,255,0.16)" stroke="url(#mvGoldLux)" stroke-width="2.8"/>
          <line x1="71" y1="84" x2="76" y2="95" stroke="#FFFFFF" stroke-width="1.8" opacity="0.7" stroke-linecap="round"/>
          <path d="M92,92 Q100,87 108,92" fill="none" stroke="url(#mvGoldLux)" stroke-width="2.5"/>
        </g>`;

      case 'camping_face':
        return `<g>
          <rect x="90" y="92" width="20" height="7.5" rx="3.5" transform="rotate(-7 100 96)" fill="#FED7AA" stroke="#9A3412" stroke-width="1.6"/>
          <line x1="97" y1="93" x2="97" y2="98" stroke="#EA580C" stroke-width="1.2" opacity="0.6"/>
          <line x1="103" y1="93" x2="103" y2="98" stroke="#EA580C" stroke-width="1.2" opacity="0.6"/>
        </g>`;

      case 'cafe_face':
        return `<g>
          <path d="M58,103 C58,99 63,99 63,103 C63,99 68,99 68,103 C68,108 63,111 63,111 C63,111 58,108 58,103 Z" fill="#FB7185" stroke="#FFFFFF" stroke-width="1"/>
          <path d="M132,103 C132,99 137,99 137,103 C137,99 142,99 142,103 C142,108 137,111 137,111 C137,111 132,108 132,103 Z" fill="#FB7185" stroke="#FFFFFF" stroke-width="1"/>
        </g>`;

      case 'knight_face':
        return `<g>
          <circle cx="121" cy="92" r="14" fill="rgba(186,230,253,0.28)" stroke="url(#mvSilverLux)" stroke-width="3"/>
          <line x1="115" y1="84" x2="120" y2="96" stroke="#FFFFFF" stroke-width="2" opacity="0.75" stroke-linecap="round"/>
          <path d="M134,96 Q140,114 130,126" fill="none" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="3 2"/>
        </g>`;

      case 'seonbi_face':
        return `<g transform="translate(137,103)">
          <circle cx="0" cy="-4.5" r="3.4" fill="#FB7185"/><circle cx="4.3" cy="-1.4" r="3.4" fill="#F43F5E"/>
          <circle cx="2.6" cy="3.6" r="3.4" fill="#FB7185"/><circle cx="-2.6" cy="3.6" r="3.4" fill="#F43F5E"/><circle cx="-4.3" cy="-1.4" r="3.4" fill="#FB7185"/>
          <circle cx="0" cy="0" r="1.8" fill="#FEF08A"/>
        </g>`;

      case 'wizard_face':
        return `<g>
          <circle cx="121" cy="92" r="14.5" fill="rgba(192,132,252,0.22)" stroke="url(#mvGoldLux)" stroke-width="2.8"/>
          <path d="M134,97 Q140,114 132,126" fill="none" stroke="#FBBF24" stroke-width="1.8" stroke-dasharray="3 2"/>
          <text x="55" y="107" font-size="12" font-weight="900" fill="#A855F7" class="mv-twinkle">✦</text>
        </g>`;

      case 'cyber_face':
        return `<g>
          <path d="M60,82 H140 L133,102 H67 Z" fill="rgba(34,211,238,0.42)" stroke="#22D3EE" stroke-width="2.6" stroke-linejoin="round"/>
          <line x1="72" y1="88" x2="98" y2="88" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="122" cy="92" r="5" fill="none" stroke="#EC4899" stroke-width="1.6"/>
        </g>`;

      case 'royal_face':
        return `<g>
          <path d="M54,94 Q49,78 63,68" fill="none" stroke="url(#mvGoldLux)" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M146,94 Q151,78 137,68" fill="none" stroke="url(#mvGoldLux)" stroke-width="3.4" stroke-linecap="round"/>
          <polygon points="100,70 104,77 100,84 96,77" fill="url(#mvRubyGem)" stroke="url(#mvGoldLux)" stroke-width="1.5"/>
        </g>`;

      case 'cosmic_face':
        return `<g>
          <text x="73" y="96" font-size="12" fill="#FEF08A" class="mv-twinkle">✦</text>
          <text x="115" y="96" font-size="12" fill="#7DD3FC" class="mv-twinkle">✦</text>
          <text x="54" y="93" font-size="11" fill="#F472B6" class="mv-twinkle">⋆</text>
          <text x="139" y="93" font-size="11" fill="#FDE047" class="mv-twinkle">⋆</text>
        </g>`;

      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // [5층-B] HD 모자 · 머리장식 파츠 (10종 — 입체 볼륨·깃털·보석 세공)
  // --------------------------------------------------------------------------
  function svgHat(id) {
    switch (id) {
      case 'casual_hat':
        return `<defs><linearGradient id="hdHatCas" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#2563EB"/></linearGradient></defs>
          <g filter="url(#mvSoftDrop)">
            <path d="M54,60 C56,28 144,28 146,60 Z" fill="url(#hdHatCas)" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/>
            <path d="M92,55 C120,50 154,55 160,64 C136,69 106,64 84,59 Z" fill="#1D4ED8" stroke="#1E293B" stroke-width="2.6"/>
            <circle cx="100" cy="33" r="4.5" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>
            <text x="89" y="51" font-size="11" font-weight="900" fill="#FFFFFF">M</text>
          </g>`;

      case 'school_hat':
        return `<defs><radialGradient id="hdHatSch" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#9F1239"/></radialGradient></defs>
          <g filter="url(#mvSoftDrop)">
            <ellipse cx="102" cy="46" rx="46" ry="17" transform="rotate(-7 102 46)" fill="url(#hdHatSch)" stroke="#1E293B" stroke-width="2.8"/>
            <path d="M64,53 Q100,60 138,50" fill="none" stroke="#4C0519" stroke-width="3.5" stroke-linecap="round"/>
            <line x1="100" y1="26" x2="104" y2="33" stroke="#1E293B" stroke-width="3.4" stroke-linecap="round"/>
            <circle cx="122" cy="46" r="3" fill="url(#mvGoldLux)"/>
          </g>`;

      case 'camping_hat':
        return `<defs><linearGradient id="hdHatCmp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#B45309"/></linearGradient></defs>
          <g filter="url(#mvSoftDrop)">
            <ellipse cx="100" cy="56" rx="60" ry="12" fill="#D97706" stroke="#273244" stroke-width="2.8"/>
            <path d="M66,54 C68,26 132,26 134,54 Z" fill="url(#hdHatCmp)" stroke="#273244" stroke-width="2.8"/>
            <rect x="67" y="46" width="66" height="6.5" rx="2" fill="#15803D"/>
            <path d="M126,46 C134,34 144,32 146,38 C140,44 132,48 126,46 Z" fill="#EF4444" stroke="#7F1D1D" stroke-width="1.4"/>
          </g>`;

      case 'cafe_hat':
        return `<g filter="url(#mvSoftDrop)">
          <ellipse cx="100" cy="45" rx="47" ry="18" fill="#FFFBEB" stroke="#6D4C41" stroke-width="2.8"/>
          <path d="M74,38 Q100,32 126,38" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
          <circle cx="100" cy="26" r="6.5" fill="url(#mvRubyGem)" stroke="#4E342E" stroke-width="2"/>
          <path d="M100,20 Q106,15 110,19" fill="none" stroke="#16A34A" stroke-width="2.4" stroke-linecap="round"/>
        </g>`;

      case 'knight_hat':
        return `<g filter="url(#mvSoftDrop)">
          <path d="M98,14 C120,4 142,14 142,34 C124,30 110,26 98,30 Z" fill="url(#mvSapphireGem)" stroke="#1E293B" stroke-width="2.4"/>
          <path d="M58,59 C58,26 142,26 142,59 Z" fill="url(#mvSilverLux)" stroke="#1E293B" stroke-width="2.8"/>
          <rect x="64" y="47" width="72" height="12" rx="4" fill="#94A3B8" stroke="#1E293B" stroke-width="2.4"/>
          <line x1="76" y1="53" x2="124" y2="53" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round"/>
          <polygon points="100,28 105,46 95,46" fill="url(#mvGoldLux)"/>
        </g>`;

      case 'seonbi_hat':
        return `<g filter="url(#mvSoftDrop)">
          <ellipse cx="100" cy="53" rx="66" ry="11.5" fill="rgba(24,24,27,0.86)" stroke="#09090B" stroke-width="2.8"/>
          <ellipse cx="100" cy="53" rx="48" ry="7.5" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
          <path d="M77,51 L81,21 H119 L123,51 Z" fill="rgba(24,24,27,0.92)" stroke="#09090B" stroke-width="2.8" stroke-linejoin="round"/>
          <!-- 호박·비취 갓끈(영자) -->
          <path d="M73,57 Q100,84 127,57" fill="none" stroke="#F59E0B" stroke-width="2.6" stroke-dasharray="4 2.5"/>
          <circle cx="100" cy="70" r="3.2" fill="#10B981" stroke="#064E3B" stroke-width="1.2"/>
        </g>`;

      case 'wizard_hat':
        return `<g filter="url(#mvSoftDrop)">
          <ellipse cx="100" cy="55" rx="62" ry="11.5" fill="url(#mvAstralVelvet)" stroke="#1E1B4B" stroke-width="2.8"/>
          <path d="M64,53 L95,9 L122,18 L110,28 L136,53 Z" fill="url(#mvAstralVelvet)" stroke="#1E1B4B" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M67,47 Q100,54 133,47" fill="none" stroke="url(#mvGoldLux)" stroke-width="4.5"/>
          <rect x="94" y="44" width="12" height="9" rx="2" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="1.5"/>
          <circle cx="122" cy="18" r="3.5" fill="#FDE047" class="mv-twinkle"/>
          <text x="86" y="39" font-size="11" fill="#FEF08A">★</text>
        </g>`;

      case 'cyber_hat':
        return `<g filter="url(#mvSoftDrop)">
          <path d="M46,88 C46,35 154,35 154,88" fill="none" stroke="#18181B" stroke-width="8.5" stroke-linecap="round"/>
          <path d="M50,84 C50,39 150,39 150,84" fill="none" stroke="#22D3EE" stroke-width="3" stroke-linecap="round"/>
          <polygon points="56,48 44,26 68,40" fill="#EC4899" stroke="#18181B" stroke-width="2"/>
          <polygon points="144,48 156,26 132,40" fill="#22D3EE" stroke="#18181B" stroke-width="2"/>
          <rect x="38" y="73" width="15" height="25" rx="6.5" fill="#18181B" stroke="#EC4899" stroke-width="2.6"/>
          <rect x="147" y="73" width="15" height="25" rx="6.5" fill="#18181B" stroke="#22D3EE" stroke-width="2.6"/>
        </g>`;

      case 'royal_hat':
        return `<g filter="url(#mvSoftDrop)">
          <path d="M68,52 C68,30 132,30 132,52 Z" fill="url(#mvRoyalCrimson)"/>
          <polygon points="62,54 58,24 80,38 100,13 120,38 142,24 138,54" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="2.8" stroke-linejoin="round"/>
          <rect x="62" y="48" width="76" height="9" rx="3.5" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="2.2"/>
          <circle cx="100" cy="37" r="5.5" fill="url(#mvRubyGem)" stroke="#FFFFFF" stroke-width="1.5"/>
          <circle cx="77" cy="43" r="3.5" fill="url(#mvSapphireGem)"/><circle cx="123" cy="43" r="3.5" fill="url(#mvSapphireGem)"/>
          <circle cx="100" cy="13" r="3" fill="#FFFBEB" class="mv-twinkle"/>
        </g>`;

      case 'cosmic_hat':
        return `<g filter="url(#mvGlowGold)">
          <path d="M64,54 Q100,30 136,54" fill="none" stroke="#BAE6FD" stroke-width="4" stroke-linecap="round"/>
          <path d="M72,56 Q100,38 128,56" fill="none" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
          <path d="M104,13 A13,13 0 1,0 116,33 A10,10 0 1,1 104,13 Z" fill="url(#mvGoldLux)" stroke="#FFFFFF" stroke-width="1.5"/>
          <circle cx="76" cy="42" r="3.5" fill="#F472B6"/><circle cx="124" cy="42" r="3.5" fill="#38BDF8"/>
          <circle cx="100" cy="37" r="4" fill="#FEF08A" class="mv-twinkle"/>
        </g>`;

      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // [6층] HD 손 소품 파츠 (10종 — 마비노기 악기·성검·마법봉 플로팅 연출)
  // --------------------------------------------------------------------------
  function svgHand(id) {
    switch (id) {
      case 'casual_hand':
        return `<g transform="translate(154,148)" filter="url(#mvSoftDrop)">
          <line x1="2" y1="-23" x2="6" y2="-7" stroke="#0284C7" stroke-width="3.2" stroke-linecap="round"/>
          <polygon points="-10,-7 10,-7 8,18 -8,18" fill="rgba(224,242,254,0.9)" stroke="#1E293B" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="-7" y="1" width="14" height="14" rx="2" fill="#38BDF8" opacity="0.55"/>
          <rect x="-12" y="-11" width="24" height="5" rx="2.5" fill="#0284C7" stroke="#1E293B" stroke-width="2"/>
        </g>`;

      case 'school_hand':
        return `<g transform="translate(155,150) rotate(8)" filter="url(#mvSoftDrop)">
          <rect x="-14" y="-17" width="28" height="34" rx="4.5" fill="#2C6786" stroke="#1E293B" stroke-width="2.5"/>
          <line x1="-9" y1="-17" x2="-9" y2="17" stroke="#1E293B" stroke-width="2"/>
          <rect x="-6" y="-11" width="16" height="9" rx="2" fill="#FFFFFF"/>
          <text x="2" y="10" text-anchor="middle" font-size="9" font-weight="900" fill="#FDE047">어휘</text>
        </g>`;

      case 'camping_hand':
        return `<g>
          <g transform="translate(156,146) rotate(18)" filter="url(#mvSoftDrop)">
            <rect x="-3.5" y="-34" width="7" height="28" rx="2" fill="#78350F" stroke="#1E293B" stroke-width="2.2"/>
            <ellipse cx="0" cy="6" rx="14.5" ry="17.5" fill="#D97706" stroke="#1E293B" stroke-width="2.6"/>
            <circle cx="0" cy="4" r="5.5" fill="#451A03" stroke="#FDE68A" stroke-width="1.2"/>
            <line x1="-1.5" y1="-30" x2="-1.5" y2="16" stroke="#FEF3C7" stroke-width="0.9"/>
            <line x1="1.5" y1="-30" x2="1.5" y2="16" stroke="#FEF3C7" stroke-width="0.9"/>
          </g>
          <text x="168" y="114" font-size="13" font-weight="900" fill="#F59E0B" class="mv-note-float">♪</text>
        </g>`;

      case 'cafe_hand':
        return `<g transform="translate(156,148)" filter="url(#mvSoftDrop)">
          <line x1="0" y1="22" x2="0" y2="-4" stroke="url(#mvSilverLux)" stroke-width="3.2" stroke-linecap="round"/>
          <polygon points="-13,-2 13,-2 13,-14 -9,-19" fill="#FFFBEB" stroke="#6D4C41" stroke-width="2.2" stroke-linejoin="round"/>
          <line x1="-11" y1="-7" x2="12" y2="-7" stroke="#FDA4AF" stroke-width="3"/>
          <circle cx="2" cy="-19" r="5.5" fill="url(#mvRubyGem)" stroke="#4E342E" stroke-width="1.8"/>
        </g>`;

      case 'knight_hand':
        return `<g transform="translate(158,144) rotate(12)" filter="url(#mvSoftDrop)">
          <polygon points="0,-50 6.5,-10 -6.5,-10" fill="url(#mvSilverLux)" stroke="#1E293B" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="0" y1="-46" x2="0" y2="-12" stroke="#FFFFFF" stroke-width="1.8"/>
          <path d="M-15,-10 L0,-6 L15,-10 L13,-5 L-13,-5 Z" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="1.8"/>
          <rect x="-3.5" y="-5" width="7" height="14" rx="2" fill="#1D4ED8" stroke="#1E293B" stroke-width="2"/>
          <circle cx="0" cy="11" r="4" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="1.5"/>
        </g>`;

      case 'seonbi_hand':
        return `<g transform="translate(156,148) rotate(-8)" filter="url(#mvSoftDrop)">
          <rect x="-12" y="-19" width="24" height="36" fill="#FFFBEB" stroke="#78350F" stroke-width="2.2"/>
          <rect x="-15" y="-22" width="30" height="5.5" rx="2.5" fill="#92400E"/>
          <rect x="-15" y="16" width="30" height="5.5" rx="2.5" fill="#92400E"/>
          <text x="0" y="4" text-anchor="middle" font-size="11" font-weight="900" fill="#1E293B">詩</text>
        </g>`;

      case 'wizard_hand':
        return `<g class="mv-float-prop" filter="url(#mvSoftDrop)">
          <g transform="translate(158,144) rotate(10)">
            <line x1="0" y1="-20" x2="0" y2="38" stroke="#581C87" stroke-width="5" stroke-linecap="round"/>
            <path d="M-10,-18 C-12,-34 12,-34 10,-18" fill="none" stroke="url(#mvGoldLux)" stroke-width="3" stroke-linecap="round"/>
            <circle cx="0" cy="-29" r="10.5" fill="url(#mvSapphireGem)" stroke="#BAE6FD" stroke-width="2"/>
            <circle cx="-3.5" cy="-32.5" r="3.2" fill="#FFFFFF"/>
          </g>
        </g>`;

      case 'cyber_hand':
        return `<g transform="translate(158,144) rotate(14)" filter="url(#mvGlowGold)">
          <polygon points="0,-50 6,-8 -6,-8" fill="#22D3EE" stroke="#EC4899" stroke-width="2.2" stroke-linejoin="round"/>
          <line x1="0" y1="-44" x2="0" y2="-10" stroke="#FFFFFF" stroke-width="2"/>
          <rect x="-6" y="-8" width="12" height="17" rx="3" fill="#18181B" stroke="#22D3EE" stroke-width="2"/>
        </g>`;

      case 'royal_hand':
        return `<g class="mv-float-prop" filter="url(#mvSoftDrop)">
          <g transform="translate(158,142) rotate(10)">
            <polygon points="0,-52 9,-14 0,-8 -9,-14" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="2.4" stroke-linejoin="round"/>
            <line x1="0" y1="-52" x2="0" y2="-24" stroke="#78350F" stroke-width="2"/>
            <circle cx="0" cy="-22" r="2.8" fill="url(#mvRubyGem)"/>
            <path d="M-15,-11 L0,-6 L15,-11 L13,-5 L-13,-5 Z" fill="url(#mvGoldLux)" stroke="#78350F" stroke-width="1.8"/>
            <rect x="-4" y="-5" width="8" height="16" rx="2.5" fill="url(#mvRoyalCrimson)" stroke="#78350F" stroke-width="1.8"/>
          </g>
        </g>`;

      case 'cosmic_hand':
        return `<g class="mv-float-prop" filter="url(#mvGlowGold)">
          <g transform="translate(158,144) rotate(10)">
            <line x1="0" y1="-16" x2="0" y2="38" stroke="#38BDF8" stroke-width="4.2" stroke-linecap="round"/>
            <path d="M0,-50 C14,-36 12,-16 0,-12 C-10,-16 -8,-34 0,-50 Z" fill="#F472B6" stroke="#FEF08A" stroke-width="2"/>
            <circle cx="0" cy="-14" r="5.5" fill="url(#mvGoldLux)"/>
          </g>
        </g>`;

      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // 메인 캐릭터 합성 렌더러 & 도감·옷장용 개별 파츠 클로즈업 썸네일 렌더러
  // --------------------------------------------------------------------------
  function renderMadeVocaAvatar(equippedObj, opts) {
    injectAvatarDefsAndStylesOnce();
    const eq = equippedObj || {};
    const o = opts || {};
    const size = Number(o.size) || 140;
    const h = Math.round(size * 1.1);
    const showBg = (o.showBg !== false);
    const animate = (o.animate !== false);
    const happy = Boolean(o.happy);
    const bobCls = animate ? ' class="mv-anim-bob"' : '';

    return `<svg class="mv-avatar-svg" width="${size}" height="${h}" viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">
      ${showBg ? svgBg(eq.bg || '') : ''}
      <g${bobCls}>
        ${svgBackCape(eq.outfit || '')}
        ${svgMascotBase(animate, happy)}
        ${svgOutfit(eq.outfit || '')}
        ${svgFace(eq.face || '')}
        ${svgHat(eq.hat || '')}
        ${svgHand(eq.hand || '')}
      </g>
    </svg>`;
  }

  function renderAvatarPartThumb(itemId, sizePx) {
    injectAvatarDefsAndStylesOnce();
    const item = CATALOG_MAP[itemId];
    const sz = Number(sizePx) || 64;
    if (!item) return '';
    const vb = SLOT_META[item.slot] ? SLOT_META[item.slot].viewBox : '0 0 200 220';

    if (item.slot === 'bg') {
      return `<svg class="mv-avatar-svg" width="${sz}" height="${sz}" viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">${svgBg(itemId)}</svg>`;
    }
    const ghostBase = `<g opacity="0.22">${svgMascotBase(false, false)}</g>`;
    let partLayer = '';
    if (item.slot === 'hat') partLayer = svgHat(itemId);
    else if (item.slot === 'outfit') partLayer = svgBackCape(itemId) + svgOutfit(itemId);
    else if (item.slot === 'face') partLayer = svgFace(itemId);
    else if (item.slot === 'hand') partLayer = svgHand(itemId);

    return `<svg class="mv-avatar-svg" width="${sz}" height="${sz}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">
      ${ghostBase}
      ${partLayer}
    </svg>`;
  }

  window.MadeVocaAvatar = {
    RARITY_META,
    SLOT_META,
    THEMES: AVATAR_THEMES,
    CATALOG: AVATAR_CATALOG,
    CATALOG_MAP,
    getItem: function (id) { return CATALOG_MAP[id] || null; },
    renderAvatar: renderMadeVocaAvatar,
    renderPartThumb: renderAvatarPartThumb
  };
})();
