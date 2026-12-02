// ============================================================================
// 메이드보카 (MadeVoca) 캐릭터 마스코트 & 10테마 50종 파츠 그래픽 엔진 (avatar-parts.js)
// - 공식 크림색 마스코트 베이스 + 6단 레이어드 SVG 조립 + 도감용 부위별 아이콘 렌더러
// ============================================================================
(function () {
  'use strict';

  const RARITY_META = {
    COMMON:   { key: 'COMMON',   name: '일반',   prob: '50%',   color: '#64748B', bg: '#F1F5F9', border: '#CBD5E1', glow: 'rgba(100,116,139,0.18)' },
    UNCOMMON: { key: 'UNCOMMON', name: '고급',   prob: '28%',   color: '#15803D', bg: '#DCFCE7', border: '#86EFAC', glow: 'rgba(22,163,74,0.24)' },
    RARE:     { key: 'RARE',     name: '레어',   prob: '15%',   color: '#0369A1', bg: '#E0F2FE', border: '#7DD3FC', glow: 'rgba(2,132,199,0.28)' },
    ELITE:    { key: 'ELITE',    name: '엘리트', prob: '5.5%',  color: '#7E22CE', bg: '#F3E8FF', border: '#D8B4FE', glow: 'rgba(147,51,234,0.34)' },
    LEGEND:   { key: 'LEGEND',   name: '전설',   prob: '1.5%',  color: '#B45309', bg: '#FEF3C7', border: '#FCD34D', glow: 'rgba(245,158,11,0.45)' }
  };

  const SLOT_META = {
    hat:    { key: 'hat',    name: '모자',   order: 1, viewBox: '36 6 128 96' },
    outfit: { key: 'outfit', name: '의상',   order: 2, viewBox: '36 112 128 98' },
    face:   { key: 'face',   name: '얼굴',   order: 3, viewBox: '44 52 112 78' },
    hand:   { key: 'hand',   name: '손소품', order: 4, viewBox: '104 92 92 108' },
    bg:     { key: 'bg',     name: '배경',   order: 5, viewBox: '0 0 200 220' }
  };

  const AVATAR_THEMES = [
    { key: 'casual',  order: 1,  name: '현대 데일리룩',     rarity: 'COMMON',   items: ['데일리 코튼 볼캡', '파스텔 후드집업', '블랙 뿔테 안경', '아이스 텀블러', '햇살 가득 오후 창가'] },
    { key: 'school',  order: 2,  name: '하이스쿨 교복',     rarity: 'COMMON',   items: ['단정한 니트 베레모', '하이스쿨 동복 재킷', '모범생 동글이 안경', '만점 국어 단어장', '방과후 노을빛 교실'] },
    { key: 'camping', order: 3,  name: '캠프파이어 라이프', rarity: 'UNCOMMON', items: ['탐험가 사파리 모자', '포근한 여행자 판초', '모험가 반창고 볼터치', '음유시인 나무 류트', '타오르는 모닥불 밤하늘'] },
    { key: 'cafe',    order: 4,  name: '감성 북카페',       rarity: 'UNCOMMON', items: ['파티시에 크림 베레모', '바리스타 스트라이프 앞치마', '달콤 하트 블러셔', '딸기 쇼트케이크 포크', '아늑한 북카페 가렌드'] },
    { key: 'knight',  order: 5,  name: '중세 왕국 기사단',   rarity: 'RARE',     items: ['은빛 기사단 철투구', '왕국 기사 플레이트 갑주', '기사단장의 외알안경', '수호자의 실버 롱소드', '왕국 성채의 푸른 깃발'] },
    { key: 'seonbi',  order: 6,  name: '성균관 선비와 고전', rarity: 'RARE',     items: ['정갈한 선비 흑립(갓)', '쪽빛 성균관 유생 도포', '홍매화 꽃잎 볼장식', '고전시가 비단 족자', '보름달과 매화 수묵화'] },
    { key: 'wizard',  order: 7,  name: '별빛 마법학회',     rarity: 'ELITE',    items: ['별장식 대마법사 고깔', '아스트랄 벨벳 로브', '신비한 황금 룬 모노클', '마력 보주 스태프', '고대 한글 룬 마법진'] },
    { key: 'cyber',   order: 8,  name: '네온 사이버펑크',   rarity: 'ELITE',    items: ['홀로그램 네온 헤드셋', '사이버 테크웨어 재킷', '네온 스카우터 바이저', '플라즈마 에너지 블레이드', '디지털 매트릭스 오라'] },
    { key: 'royal',   order: 9,  name: '태양의 황실 성기사', rarity: 'LEGEND',   items: ['루비 황금 대왕관', '크림슨 황제 벨벳 망토', '황금 월계수 눈가 장식', '전설의 황금 만년필 성검', '찬란한 천상의 황금 날개'] },
    { key: 'cosmic',  order: 10, name: '은하수 성좌의 신화', rarity: 'LEGEND',   items: ['초승달 성좌 티아라', '오로라 성운 드레스 코트', '스타더스트 별빛 안광', '은하수 깃펜 홀(Scepter)', '신비한 우주 오로라 유성우'] }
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

  function injectMascotAnimStyleOnce() {
    if (document.getElementById('mvAvatarPartsStyle')) return;
    const st = document.createElement('style');
    st.id = 'mvAvatarPartsStyle';
    st.textContent = `
      @keyframes mvMascotBob {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-3.2px); }
      }
      @keyframes mvMascotBlink {
        0%, 92%, 100% { transform: scaleY(1); }
        95% { transform: scaleY(0.12); }
      }
      @keyframes mvAuraSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .mv-avatar-svg .mv-anim-bob {
        animation: mvMascotBob 2.8s ease-in-out infinite;
        transform-origin: 100px 150px;
      }
      .mv-avatar-svg .mv-anim-blink {
        animation: mvMascotBlink 4.4s infinite;
        transform-origin: 100px 95px;
      }
      .mv-avatar-svg .mv-anim-spin {
        animation: mvAuraSpin 18s linear infinite;
        transform-origin: 100px 132px;
      }
    `;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // [1층] 배경 파츠 (10종)
  // --------------------------------------------------------------------------
  function svgBg(id) {
    switch (id) {
      case 'casual_bg':
        return `<rect width="200" height="220" rx="26" fill="#F0F7FF"/>
          <rect x="22" y="20" width="64" height="76" rx="8" fill="#E0F2FE" stroke="#BAE6FD" stroke-width="3"/>
          <line x1="54" y1="20" x2="54" y2="96" stroke="#BAE6FD" stroke-width="2.5"/>
          <line x1="22" y1="58" x2="86" y2="58" stroke="#BAE6FD" stroke-width="2.5"/>
          <polygon points="36,96 156,220 196,220 84,96" fill="rgba(254,249,195,0.45)"/>
          <ellipse cx="100" cy="198" rx="58" ry="12" fill="rgba(59,130,166,0.10)"/>`;
      case 'school_bg':
        return `<defs><linearGradient id="bgSch" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFEDD5"/><stop offset="100%" stop-color="#FED7AA"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#bgSch)"/>
          <rect x="20" y="22" width="160" height="74" rx="8" fill="#14532D" stroke="#9A3412" stroke-width="4"/>
          <text x="34" y="48" font-size="11" font-weight="800" fill="rgba(255,255,255,0.65)">훈민정음 · 어휘</text>
          <line x1="34" y1="60" x2="112" y2="60" stroke="rgba(255,255,255,0.35)" stroke-width="2" stroke-dasharray="4 3"/>
          <ellipse cx="100" cy="198" rx="58" ry="12" fill="rgba(154,52,18,0.12)"/>`;
      case 'camping_bg':
        return `<defs><linearGradient id="bgCamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="72%" stop-color="#1E293B"/><stop offset="100%" stop-color="#14532D"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#bgCamp)"/>
          <circle cx="38" cy="34" r="1.8" fill="#FEF08A"/><circle cx="158" cy="28" r="2.2" fill="#FEF08A"/><circle cx="132" cy="52" r="1.4" fill="#E0F2FE"/>
          <polygon points="12,176 42,118 72,176" fill="#064E3B"/><polygon points="134,176 164,114 194,176" fill="#064E3B"/>
          <g transform="translate(154,186)"><line x1="-14" y1="8" x2="14" y2="2" stroke="#78350F" stroke-width="4" stroke-linecap="round"/><line x1="-14" y1="2" x2="14" y2="8" stroke="#92400E" stroke-width="4" stroke-linecap="round"/><path d="M0,-18 C9,-8 10,4 0,6 C-10,4 -9,-8 0,-18Z" fill="#F97316"/><path d="M0,-10 C5,-4 5,3 0,5 C-5,3 -5,-4 0,-10Z" fill="#FEF08A"/></g>`;
      case 'cafe_bg':
        return `<rect width="200" height="220" rx="26" fill="#FFF8F1"/>
          <path d="M10,22 Q100,48 190,22" fill="none" stroke="#D97706" stroke-width="2"/>
          <polygon points="34,28 46,31 38,44" fill="#FCA5A5"/><polygon points="74,34 86,35 80,48" fill="#FCD34D"/>
          <polygon points="116,35 128,34 122,48" fill="#93C5FD"/><polygon points="154,31 166,28 162,44" fill="#F9A8D4"/>
          <rect x="20" y="64" width="46" height="8" rx="3" fill="#D6BFA9"/>
          <rect x="26" y="48" width="8" height="16" rx="2" fill="#60A5FA"/><rect x="36" y="45" width="9" height="19" rx="2" fill="#F87171"/>
          <ellipse cx="100" cy="198" rx="58" ry="12" fill="rgba(180,83,9,0.10)"/>`;
      case 'knight_bg':
        return `<defs><linearGradient id="bgKni" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#DBEAFE"/><stop offset="100%" stop-color="#EFF6FF"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#bgKni)"/>
          <path d="M18,0 H50 V72 L34,86 L18,72 Z" fill="#1D4ED8" stroke="#FACC15" stroke-width="2"/>
          <path d="M150,0 H182 V72 L166,86 L150,72 Z" fill="#1D4ED8" stroke="#FACC15" stroke-width="2"/>
          <circle cx="34" cy="44" r="7" fill="#FDE047"/><circle cx="166" cy="44" r="7" fill="#FDE047"/>
          <ellipse cx="100" cy="198" rx="60" ry="12" fill="rgba(29,78,216,0.12)"/>`;
      case 'seonbi_bg':
        return `<rect width="200" height="220" rx="26" fill="#F7F4EB"/>
          <circle cx="148" cy="52" r="28" fill="#FEF3C7" stroke="#FDE68A" stroke-width="2"/>
          <path d="M0,74 Q48,58 84,82" fill="none" stroke="#57534E" stroke-width="3.2" stroke-linecap="round"/>
          <circle cx="42" cy="66" r="5" fill="#FB7185"/><circle cx="64" cy="70" r="4.5" fill="#FDA4AF"/><circle cx="84" cy="82" r="4" fill="#FB7185"/>
          <ellipse cx="100" cy="198" rx="58" ry="11" fill="rgba(87,83,78,0.12)"/>`;
      case 'wizard_bg':
        return `<defs><radialGradient id="bgWiz" cx="50%" cy="55%" r="60%"><stop offset="0%" stop-color="#3B0764"/><stop offset="100%" stop-color="#1E1B4B"/></radialGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#bgWiz)"/>
          <g class="mv-anim-spin" opacity="0.55">
            <circle cx="100" cy="132" r="72" fill="none" stroke="#C084FC" stroke-width="1.8" stroke-dasharray="6 4"/>
            <polygon points="100,64 158,166 42,166" fill="none" stroke="#E879F9" stroke-width="1.4"/>
            <polygon points="100,200 158,98 42,98" fill="none" stroke="#38BDF8" stroke-width="1.4"/>
          </g>
          <text x="26" y="42" font-size="12" font-weight="800" fill="#DDD6FE" opacity="0.7">ㄱ ㄴ ㄷ ☆</text>`;
      case 'cyber_bg':
        return `<rect width="200" height="220" rx="26" fill="#090D16"/>
          <g stroke="rgba(34,211,238,0.22)" stroke-width="1">
            <line x1="0" y1="168" x2="200" y2="168"/><line x1="0" y1="188" x2="200" y2="188"/><line x1="0" y1="208" x2="200" y2="208"/>
            <line x1="100" y1="150" x2="20" y2="220"/><line x1="100" y1="150" x2="100" y2="220"/><line x1="100" y1="150" x2="180" y2="220"/>
          </g>
          <circle cx="100" cy="116" r="68" fill="none" stroke="#EC4899" stroke-width="2" stroke-dasharray="18 8" opacity="0.65"/>
          <circle cx="100" cy="116" r="58" fill="none" stroke="#22D3EE" stroke-width="1.5" opacity="0.55"/>`;
      case 'royal_bg':
        return `<defs><radialGradient id="bgRoy" cx="50%" cy="42%" r="65%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="60%" stop-color="#FEF3C7"/><stop offset="100%" stop-color="#FDE68A"/></radialGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#bgRoy)"/>
          <circle cx="100" cy="108" r="66" fill="none" stroke="#F59E0B" stroke-width="2.2" opacity="0.45"/>
          <path d="M46,136 C14,118 8,78 34,64 C28,88 38,104 54,114 Z" fill="#FFFFFF" stroke="#F59E0B" stroke-width="2"/>
          <path d="M154,136 C186,118 192,78 166,64 C172,88 162,104 146,114 Z" fill="#FFFFFF" stroke="#F59E0B" stroke-width="2"/>
          <ellipse cx="100" cy="198" rx="60" ry="12" fill="rgba(180,83,9,0.16)"/>`;
      case 'cosmic_bg':
        return `<defs><linearGradient id="bgCos" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="50%" stop-color="#311042"/><stop offset="100%" stop-color="#0C4A6E"/></linearGradient></defs>
          <rect width="200" height="220" rx="26" fill="url(#bgCos)"/>
          <path d="M10,58 Q72,22 132,52 T192,38" fill="none" stroke="#38BDF8" stroke-width="8" stroke-linecap="round" opacity="0.28"/>
          <path d="M18,72 Q84,38 148,66 T194,54" fill="none" stroke="#F472B6" stroke-width="6" stroke-linecap="round" opacity="0.28"/>
          <line x1="158" y1="20" x2="126" y2="46" stroke="#FEF08A" stroke-width="2" stroke-linecap="round"/>
          <circle cx="42" cy="36" r="2" fill="#FFFFFF"/><circle cx="172" cy="84" r="2.2" fill="#FDE047"/><circle cx="28" cy="112" r="1.6" fill="#BAE6FD"/>`;
      default:
        return `<rect width="200" height="220" rx="26" fill="#F5F3EE"/>
          <ellipse cx="100" cy="198" rx="54" ry="11" fill="rgba(25,31,40,0.06)"/>`;
    }
  }

  // --------------------------------------------------------------------------
  // [2층] 뒷망토 레이어 (의상에 망토가 포함된 경우 몸체 뒤에 렌더링)
  // --------------------------------------------------------------------------
  function svgBackCape(outfitId) {
    if (outfitId === 'royal_outfit') {
      return `<path d="M56,126 C34,148 32,184 42,198 L158,198 C168,184 166,148 144,126 Z" fill="#B91C1C" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>`;
    }
    if (outfitId === 'wizard_outfit') {
      return `<path d="M58,128 C38,150 38,184 46,196 L154,196 C162,184 162,150 142,128 Z" fill="#4C1D95" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>`;
    }
    if (outfitId === 'knight_outfit') {
      return `<path d="M60,130 L46,194 L154,194 L140,130 Z" fill="#1D4ED8" stroke="#1E293B" stroke-width="2.8" stroke-linejoin="round"/>`;
    }
    if (outfitId === 'cosmic_outfit') {
      return `<path d="M56,128 C36,152 36,186 46,198 L154,198 C164,186 164,152 144,128 Z" fill="#1E1B4B" stroke="#38BDF8" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
    return '';
  }

  // --------------------------------------------------------------------------
  // [3층] 메이드보카 공식 크림 마스코트 베이스 소체 (#FAEDDA, 볼터치 #FBB4B6)
  // --------------------------------------------------------------------------
  function svgMascotBase(animate) {
    const blinkCls = animate ? ' class="mv-anim-blink"' : '';
    return `
      <!-- 왼팔 · 오른팔 기본 소체 -->
      <ellipse cx="52" cy="154" rx="13" ry="9.5" transform="rotate(-24 52 154)" fill="#FAEDDA" stroke="#1E293B" stroke-width="3.2"/>
      <ellipse cx="148" cy="154" rx="13" ry="9.5" transform="rotate(24 148 154)" fill="#FAEDDA" stroke="#1E293B" stroke-width="3.2"/>
      <!-- 통통한 다리 -->
      <ellipse cx="83" cy="193" rx="12" ry="8.5" fill="#FAEDDA" stroke="#1E293B" stroke-width="3.2"/>
      <ellipse cx="117" cy="193" rx="12" ry="8.5" fill="#FAEDDA" stroke="#1E293B" stroke-width="3.2"/>
      <!-- 몸통 -->
      <path d="M64,126 C52,148 55,184 74,190 L126,190 C145,184 148,148 136,126 Z" fill="#FAEDDA" stroke="#1E293B" stroke-width="3.3" stroke-linejoin="round"/>
      <!-- 은은한 배 패치 포인트 -->
      <ellipse cx="100" cy="162" rx="22" ry="19" fill="#FFFDF9" stroke="#CFE2EE" stroke-width="1.8"/>
      <!-- 동글동글 모찌 얼굴 -->
      <ellipse cx="100" cy="92" rx="52" ry="45" fill="#FAEDDA" stroke="#1E293B" stroke-width="3.4"/>
      <!-- 볼터치 -->
      <ellipse cx="64" cy="103" rx="11" ry="6.5" fill="#FBB4B6" opacity="0.88"/>
      <ellipse cx="136" cy="103" rx="11" ry="6.5" fill="#FBB4B6" opacity="0.88"/>
      <!-- 얇고 귀여운 눈썹 -->
      <path d="M73,77 Q80,73 86,76" fill="none" stroke="#3B82A6" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M114,76 Q120,73 127,77" fill="none" stroke="#3B82A6" stroke-width="2.4" stroke-linecap="round"/>
      <!-- 반짝이는 눈 -->
      <g${blinkCls}>
        <circle cx="80" cy="92" r="6.8" fill="#18181B"/>
        <circle cx="77.8" cy="89.5" r="2.5" fill="#FFFFFF"/>
        <circle cx="82.2" cy="94.2" r="1.2" fill="#FFFFFF"/>
        <circle cx="120" cy="92" r="6.8" fill="#18181B"/>
        <circle cx="117.8" cy="89.5" r="2.5" fill="#FFFFFF"/>
        <circle cx="122.2" cy="94.2" r="1.2" fill="#FFFFFF"/>
      </g>
      <!-- 귀여운 입매 -->
      <path d="M93,102 Q96.5,106.5 100,102 Q103.5,106.5 107,102" fill="none" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  }

  // --------------------------------------------------------------------------
  // [4층] 한벌 의상 파츠 (10종) — 마스코트 몸통 곡선에 100% 맞춤 재단
  // --------------------------------------------------------------------------
  function svgOutfit(id) {
    switch (id) {
      case 'casual_outfit':
        return `<path d="M62,132 C52,152 55,184 72,190 L128,190 C145,184 148,152 138,132 Q100,142 62,132 Z" fill="#7DD3FC" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
          <line x1="100" y1="137" x2="100" y2="190" stroke="#FFFFFF" stroke-width="3"/>
          <path d="M74,168 H126 L122,184 H78 Z" fill="#38BDF8" stroke="#1E293B" stroke-width="2"/>
          <line x1="91" y1="138" x2="91" y2="154" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="109" y1="138" x2="109" y2="154" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>`;
      case 'school_outfit':
        return `<path d="M62,132 C52,152 55,184 72,190 L128,190 C145,184 148,152 138,132 Z" fill="#1E293B" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="84,133 116,133 100,162" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>
          <polygon points="97,136 103,136 104,158 100,164 96,158" fill="#DC2626"/>
          <rect x="114" y="154" width="12" height="11" rx="2" fill="#334155" stroke="#FACC15" stroke-width="1.5"/>`;
      case 'camping_outfit':
        return `<path d="M56,131 C48,152 52,174 62,182 L100,191 L138,182 C148,174 152,152 144,131 Q100,142 56,131 Z" fill="#D97706" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
          <polyline points="60,168 74,176 88,168 100,177 112,168 126,176 140,168" fill="none" stroke="#FEF3C7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="100" cy="142" r="6" fill="#16A34A" stroke="#1E293B" stroke-width="2"/>`;
      case 'cafe_outfit':
        return `<path d="M62,132 C52,152 55,184 72,190 L128,190 C145,184 148,152 138,132 Z" fill="#FFFBEB" stroke="#1E293B" stroke-width="3"/>
          <path d="M74,136 H126 L130,189 H70 Z" fill="#78350F" stroke="#1E293B" stroke-width="2.6" stroke-linejoin="round"/>
          <line x1="88" y1="136" x2="86" y2="189" stroke="#FDE68A" stroke-width="2" opacity="0.7"/>
          <line x1="112" y1="136" x2="114" y2="189" stroke="#FDE68A" stroke-width="2" opacity="0.7"/>
          <path d="M92,136 L100,141 L108,136" fill="none" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>`;
      case 'knight_outfit':
        return `<path d="M62,132 C52,152 55,184 72,190 L128,190 C145,184 148,152 138,132 Z" fill="#CBD5E1" stroke="#1E293B" stroke-width="3"/>
          <ellipse cx="60" cy="138" rx="14" ry="9" fill="#E2E8F0" stroke="#1E293B" stroke-width="2.6"/>
          <ellipse cx="140" cy="138" rx="14" ry="9" fill="#E2E8F0" stroke="#1E293B" stroke-width="2.6"/>
          <polygon points="100,144 114,156 100,176 86,156" fill="#2563EB" stroke="#FACC15" stroke-width="2"/>`;
      case 'seonbi_outfit':
        return `<path d="M60,132 C48,154 52,185 70,190 L130,190 C148,185 152,154 140,132 Z" fill="#DBEAFE" stroke="#1E293B" stroke-width="3"/>
          <line x1="82" y1="133" x2="116" y2="162" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
          <line x1="82" y1="133" x2="116" y2="162" stroke="#1E3A8A" stroke-width="2"/>
          <path d="M108,152 C120,152 124,166 116,178" fill="none" stroke="#1D4ED8" stroke-width="4" stroke-linecap="round"/>`;
      case 'wizard_outfit':
        return `<path d="M60,132 C50,154 53,185 72,190 L128,190 C147,185 150,154 140,132 Z" fill="#6D28D9" stroke="#1E293B" stroke-width="3"/>
          <path d="M72,133 L100,152 L128,133" fill="#4C1D95" stroke="#FACC15" stroke-width="2.4" stroke-linejoin="round"/>
          <circle cx="100" cy="152" r="5" fill="#38BDF8" stroke="#FEF08A" stroke-width="1.8"/>
          <text x="80" y="180" font-size="11" fill="#FDE047">★</text><text x="110" y="180" font-size="11" fill="#FDE047">★</text>`;
      case 'cyber_outfit':
        return `<path d="M60,130 C50,152 53,184 72,190 L128,190 C147,184 150,152 140,130 L126,124 L74,124 Z" fill="#18181B" stroke="#22D3EE" stroke-width="2.6" stroke-linejoin="round"/>
          <polyline points="74,142 90,156 90,186" fill="none" stroke="#22D3EE" stroke-width="2.4"/>
          <polyline points="126,142 110,156 110,186" fill="none" stroke="#EC4899" stroke-width="2.4"/>
          <circle cx="100" cy="156" r="6" fill="#22D3EE"/>`;
      case 'royal_outfit':
        return `<path d="M60,132 C50,154 54,185 72,190 L128,190 C146,185 150,154 140,132 Z" fill="#FEF9C3" stroke="#1E293B" stroke-width="3"/>
          <path d="M56,130 Q100,148 144,130 C140,144 124,149 100,149 C76,149 60,144 56,130 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.6"/>
          <circle cx="100" cy="142" r="6.5" fill="#DC2626" stroke="#F59E0B" stroke-width="2.4"/>
          <line x1="100" y1="149" x2="100" y2="190" stroke="#F59E0B" stroke-width="3"/>`;
      case 'cosmic_outfit':
        return `<defs><linearGradient id="outCos" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="55%" stop-color="#6D28D9"/><stop offset="100%" stop-color="#0284C7"/></linearGradient></defs>
          <path d="M60,132 C50,154 53,185 72,190 L128,190 C147,185 150,154 140,132 Z" fill="url(#outCos)" stroke="#1E293B" stroke-width="3"/>
          <path d="M74,134 Q100,150 126,134" fill="none" stroke="#FDE047" stroke-width="2.6"/>
          <circle cx="86" cy="164" r="2.2" fill="#FEF08A"/><circle cx="104" cy="174" r="2.6" fill="#BAE6FD"/><circle cx="118" cy="156" r="2" fill="#F472B6"/>
          <line x1="86" y1="164" x2="104" y2="174" stroke="rgba(255,255,255,0.5)" stroke-width="1.2"/><line x1="104" y1="174" x2="118" y2="156" stroke="rgba(255,255,255,0.5)" stroke-width="1.2"/>`;
      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // [5층-A] 얼굴 장식 파츠 (10종)
  // --------------------------------------------------------------------------
  function svgFace(id) {
    switch (id) {
      case 'casual_face':
        return `<rect x="64" y="82" width="28" height="20" rx="6" fill="rgba(255,255,255,0.2)" stroke="#1E293B" stroke-width="3.4"/>
          <rect x="108" y="82" width="28" height="20" rx="6" fill="rgba(255,255,255,0.2)" stroke="#1E293B" stroke-width="3.4"/>
          <line x1="92" y1="91" x2="108" y2="91" stroke="#1E293B" stroke-width="3.2"/>`;
      case 'school_face':
        return `<circle cx="79" cy="92" r="13" fill="rgba(255,255,255,0.18)" stroke="#B45309" stroke-width="2.6"/>
          <circle cx="121" cy="92" r="13" fill="rgba(255,255,255,0.18)" stroke="#B45309" stroke-width="2.6"/>
          <path d="M92,92 Q100,88 108,92" fill="none" stroke="#B45309" stroke-width="2.4"/>`;
      case 'camping_face':
        return `<rect x="91" y="93" width="18" height="7" rx="3" transform="rotate(-8 100 96)" fill="#FDBA74" stroke="#9A3412" stroke-width="1.6"/>
          <line x1="60" y1="101" x2="64" y2="106" stroke="#F43F5E" stroke-width="1.8"/><line x1="136" y1="101" x2="140" y2="106" stroke="#F43F5E" stroke-width="1.8"/>`;
      case 'cafe_face':
        return `<path d="M62,102 C62,99 66,99 66,102 C66,99 70,99 70,102 C70,106 66,109 66,109 C66,109 62,106 62,102 Z" fill="#FB7185"/>
          <path d="M130,102 C130,99 134,99 134,102 C134,99 138,99 138,102 C138,106 134,109 134,109 C134,109 130,106 130,102 Z" fill="#FB7185"/>`;
      case 'knight_face':
        return `<circle cx="120" cy="92" r="13" fill="rgba(186,230,253,0.28)" stroke="#64748B" stroke-width="2.8"/>
          <path d="M132,96 Q138,112 130,124" fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="3 2"/>`;
      case 'seonbi_face':
        return `<g transform="translate(136,102)"><circle cx="0" cy="-4" r="3" fill="#F43F5E"/><circle cx="4" cy="-1" r="3" fill="#F43F5E"/><circle cx="2" cy="3" r="3" fill="#F43F5E"/><circle cx="-2" cy="3" r="3" fill="#F43F5E"/><circle cx="-4" cy="-1" r="3" fill="#F43F5E"/><circle cx="0" cy="0" r="1.6" fill="#FEF08A"/></g>`;
      case 'wizard_face':
        return `<circle cx="120" cy="92" r="13.5" fill="rgba(192,132,252,0.22)" stroke="#F59E0B" stroke-width="2.6"/>
          <text x="58" y="106" font-size="11" font-weight="900" fill="#A855F7">✦</text>`;
      case 'cyber_face':
        return `<path d="M62,83 H138 L132,101 H68 Z" fill="rgba(34,211,238,0.45)" stroke="#22D3EE" stroke-width="2.6" stroke-linejoin="round"/>
          <line x1="74" y1="88" x2="96" y2="88" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>`;
      case 'royal_face':
        return `<path d="M56,92 Q52,78 64,70" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
          <path d="M144,92 Q148,78 136,70" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
          <polygon points="100,72 103,78 100,84 97,78" fill="#EF4444" stroke="#FDE047" stroke-width="1.2"/>`;
      case 'cosmic_face':
        return `<text x="74" y="96" font-size="11" fill="#FDE047">✦</text><text x="114" y="96" font-size="11" fill="#38BDF8">✦</text>
          <text x="56" y="92" font-size="10" fill="#F472B6">⋆</text><text x="138" y="92" font-size="10" fill="#FDE047">⋆</text>`;
      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // [5층-B] 모자 · 머리장식 파츠 (10종)
  // --------------------------------------------------------------------------
  function svgHat(id) {
    switch (id) {
      case 'casual_hat':
        return `<path d="M56,60 C58,32 142,32 144,60 Z" fill="#3B82A6" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
          <path d="M96,56 C122,52 152,56 158,64 C136,68 108,64 88,60 Z" fill="#2C6786" stroke="#1E293B" stroke-width="2.8"/>
          <circle cx="100" cy="36" r="4" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>`;
      case 'school_hat':
        return `<ellipse cx="102" cy="48" rx="44" ry="16" transform="rotate(-8 102 48)" fill="#BE123C" stroke="#1E293B" stroke-width="3"/>
          <line x1="100" y1="28" x2="104" y2="34" stroke="#1E293B" stroke-width="3.2" stroke-linecap="round"/>`;
      case 'camping_hat':
        return `<ellipse cx="100" cy="56" rx="58" ry="11" fill="#D97706" stroke="#1E293B" stroke-width="3"/>
          <path d="M68,54 C70,30 130,30 132,54 Z" fill="#F59E0B" stroke="#1E293B" stroke-width="3"/>
          <rect x="69" y="47" width="62" height="6" fill="#15803D"/>`;
      case 'cafe_hat':
        return `<ellipse cx="100" cy="46" rx="45" ry="17" fill="#FFFBEB" stroke="#78350F" stroke-width="3"/>
          <circle cx="100" cy="28" r="6" fill="#EF4444" stroke="#78350F" stroke-width="2.2"/>`;
      case 'knight_hat':
        return `<path d="M98,18 C116,10 134,18 136,34 C120,32 108,28 98,32 Z" fill="#2563EB" stroke="#1E293B" stroke-width="2.5"/>
          <path d="M60,60 C60,30 140,30 140,60 Z" fill="#E2E8F0" stroke="#1E293B" stroke-width="3"/>
          <rect x="66" y="50" width="68" height="11" rx="4" fill="#94A3B8" stroke="#1E293B" stroke-width="2.4"/>`;
      case 'seonbi_hat':
        return `<ellipse cx="100" cy="54" rx="64" ry="11" fill="rgba(24,24,27,0.88)" stroke="#09090B" stroke-width="2.8"/>
          <path d="M78,52 L82,24 H118 L122,52 Z" fill="#18181B" stroke="#09090B" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M74,58 Q100,82 126,58" fill="none" stroke="#10B981" stroke-width="2.4" stroke-dasharray="4 2"/>`;
      case 'wizard_hat':
        return `<ellipse cx="100" cy="56" rx="60" ry="11" fill="#5B21B6" stroke="#1E293B" stroke-width="3"/>
          <path d="M66,54 L96,12 L118,20 L108,28 L134,54 Z" fill="#6D28D9" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
          <path d="M68,48 Q100,54 132,48" fill="none" stroke="#FACC15" stroke-width="4"/>
          <text x="92" y="42" font-size="12" fill="#FEF08A">★</text>`;
      case 'cyber_hat':
        return `<path d="M48,88 C48,38 152,38 152,88" fill="none" stroke="#18181B" stroke-width="8" stroke-linecap="round"/>
          <path d="M52,84 C52,42 148,42 148,84" fill="none" stroke="#22D3EE" stroke-width="3" stroke-linecap="round"/>
          <rect x="40" y="74" width="14" height="24" rx="6" fill="#18181B" stroke="#EC4899" stroke-width="2.6"/>
          <rect x="146" y="74" width="14" height="24" rx="6" fill="#18181B" stroke="#22D3EE" stroke-width="2.6"/>`;
      case 'royal_hat':
        return `<polygon points="64,54 60,26 80,38 100,16 120,38 140,26 136,54" fill="#FACC15" stroke="#78350F" stroke-width="3" stroke-linejoin="round"/>
          <rect x="64" y="48" width="72" height="9" rx="3" fill="#F59E0B" stroke="#78350F" stroke-width="2.4"/>
          <circle cx="100" cy="38" r="5" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.4"/>
          <circle cx="78" cy="43" r="3.2" fill="#2563EB"/><circle cx="122" cy="43" r="3.2" fill="#2563EB"/>`;
      case 'cosmic_hat':
        return `<path d="M66,54 Q100,32 134,54" fill="none" stroke="#BAE6FD" stroke-width="4" stroke-linecap="round"/>
          <path d="M104,16 A12,12 0 1,0 114,34 A9,9 0 1,1 104,16 Z" fill="#FEF08A" stroke="#0284C7" stroke-width="1.8"/>
          <circle cx="76" cy="42" r="3" fill="#F472B6"/><circle cx="124" cy="42" r="3" fill="#38BDF8"/>`;
      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // [6층] 손 소품 파츠 (10종 — 오른손 기준 x=145..175 영역)
  // --------------------------------------------------------------------------
  function svgHand(id) {
    switch (id) {
      case 'casual_hand':
        return `<g transform="translate(154,148)">
          <line x1="2" y1="-22" x2="6" y2="-6" stroke="#0284C7" stroke-width="3" stroke-linecap="round"/>
          <polygon points="-10,-6 10,-6 8,18 -8,18" fill="#E0F2FE" stroke="#1E293B" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="-12" y="-10" width="24" height="5" rx="2" fill="#38BDF8" stroke="#1E293B" stroke-width="2"/>
        </g>`;
      case 'school_hand':
        return `<g transform="translate(155,150) rotate(8)">
          <rect x="-13" y="-16" width="26" height="32" rx="4" fill="#3B82A6" stroke="#1E293B" stroke-width="2.5"/>
          <rect x="-8" y="-10" width="16" height="9" rx="2" fill="#FFFFFF"/>
          <text x="0" y="10" text-anchor="middle" font-size="9" font-weight="900" fill="#FEF08A">국어</text>
        </g>`;
      case 'camping_hand':
        return `<g transform="translate(156,146) rotate(18)">
          <rect x="-3" y="-32" width="6" height="26" rx="2" fill="#78350F" stroke="#1E293B" stroke-width="2"/>
          <ellipse cx="0" cy="6" rx="14" ry="17" fill="#D97706" stroke="#1E293B" stroke-width="2.6"/>
          <circle cx="0" cy="4" r="5" fill="#451A03"/>
        </g>`;
      case 'cafe_hand':
        return `<g transform="translate(156,148)">
          <line x1="0" y1="22" x2="0" y2="-4" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
          <polygon points="-12,-2 12,-2 12,-14 -8,-18" fill="#FEF3C7" stroke="#78350F" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="2" cy="-18" r="5" fill="#EF4444" stroke="#78350F" stroke-width="1.8"/>
        </g>`;
      case 'knight_hand':
        return `<g transform="translate(158,144) rotate(12)">
          <polygon points="0,-46 6,-10 -6,-10" fill="#F1F5F9" stroke="#1E293B" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="-13" y="-10" width="26" height="5" rx="2" fill="#FACC15" stroke="#1E293B" stroke-width="2"/>
          <rect x="-3" y="-5" width="6" height="14" rx="2" fill="#1D4ED8" stroke="#1E293B" stroke-width="2"/>
        </g>`;
      case 'seonbi_hand':
        return `<g transform="translate(156,148) rotate(-8)">
          <rect x="-11" y="-18" width="22" height="34" fill="#FEFCE8" stroke="#78350F" stroke-width="2.2"/>
          <rect x="-14" y="-21" width="28" height="5" rx="2" fill="#92400E"/><rect x="-14" y="15" width="28" height="5" rx="2" fill="#92400E"/>
          <text x="0" y="3" text-anchor="middle" font-size="10" font-weight="900" fill="#1E293B">詩</text>
        </g>`;
      case 'wizard_hand':
        return `<g transform="translate(158,144) rotate(10)">
          <line x1="0" y1="-22" x2="0" y2="36" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
          <circle cx="0" cy="-28" r="10" fill="#38BDF8" stroke="#FACC15" stroke-width="2.6"/>
          <circle cx="-3" cy="-31" r="3" fill="#FFFFFF"/>
        </g>`;
      case 'cyber_hand':
        return `<g transform="translate(158,144) rotate(14)">
          <polygon points="0,-46 5,-8 -5,-8" fill="#22D3EE" stroke="#EC4899" stroke-width="2.2"/>
          <rect x="-5" y="-8" width="10" height="16" rx="3" fill="#18181B" stroke="#22D3EE" stroke-width="2"/>
        </g>`;
      case 'royal_hand':
        return `<g transform="translate(158,142) rotate(10)">
          <polygon points="0,-48 8,-14 0,-8 -8,-14" fill="#FEF08A" stroke="#92400E" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="0" y1="-48" x2="0" y2="-24" stroke="#92400E" stroke-width="2"/>
          <circle cx="0" cy="-22" r="2.4" fill="#DC2626"/>
          <rect x="-12" y="-10" width="24" height="5" rx="2" fill="#F59E0B" stroke="#78350F" stroke-width="2"/>
          <rect x="-3.5" y="-5" width="7" height="16" rx="2" fill="#B91C1C" stroke="#78350F" stroke-width="2"/>
        </g>`;
      case 'cosmic_hand':
        return `<g transform="translate(158,144) rotate(10)">
          <line x1="0" y1="-18" x2="0" y2="36" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>
          <path d="M0,-46 C12,-34 10,-16 0,-12 C-8,-16 -6,-32 0,-46 Z" fill="#F472B6" stroke="#FEF08A" stroke-width="2"/>
          <circle cx="0" cy="-14" r="5" fill="#FEF08A"/>
        </g>`;
      default:
        return '';
    }
  }

  // --------------------------------------------------------------------------
  // 메인 캐릭터 합성 렌더러 & 도감·옷장용 개별 파츠 썸네일 렌더러
  // --------------------------------------------------------------------------
  function renderMadeVocaAvatar(equippedObj, opts) {
    injectMascotAnimStyleOnce();
    const eq = equippedObj || {};
    const o = opts || {};
    const size = Number(o.size) || 140;
    const h = Math.round(size * 1.1);
    const showBg = (o.showBg !== false);
    const animate = (o.animate !== false);
    const bobCls = animate ? ' class="mv-anim-bob"' : '';

    return `<svg class="mv-avatar-svg" width="${size}" height="${h}" viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">
      ${showBg ? svgBg(eq.bg || '') : ''}
      <g${bobCls}>
        ${svgBackCape(eq.outfit || '')}
        ${svgMascotBase(animate)}
        ${svgOutfit(eq.outfit || '')}
        ${svgFace(eq.face || '')}
        ${svgHat(eq.hat || '')}
        ${svgHand(eq.hand || '')}
      </g>
    </svg>`;
  }

  function renderAvatarPartThumb(itemId, sizePx) {
    const item = CATALOG_MAP[itemId];
    const sz = Number(sizePx) || 64;
    if (!item) return '';
    const vb = SLOT_META[item.slot] ? SLOT_META[item.slot].viewBox : '0 0 200 220';

    if (item.slot === 'bg') {
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">${svgBg(itemId)}</svg>`;
    }
    const ghostBase = `<g opacity="0.26">${svgMascotBase(false)}</g>`;
    let partLayer = '';
    if (item.slot === 'hat') partLayer = svgHat(itemId);
    else if (item.slot === 'outfit') partLayer = svgBackCape(itemId) + svgOutfit(itemId);
    else if (item.slot === 'face') partLayer = svgFace(itemId);
    else if (item.slot === 'hand') partLayer = svgHand(itemId);

    return `<svg width="${sz}" height="${sz}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">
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
