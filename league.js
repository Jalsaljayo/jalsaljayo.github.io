// ============================================================================
// 메이드보카 (MadeVoca) 주간 리그 & 10등급 엠블럼 & Top 3 하이라이트 모듈 (league.js)
// - A안 '밀리의 서재 × 토스 × 듀오링고' 웜 미니멀 디자인 적용본
// ============================================================================
(function () {
  'use strict';

  const LEAGUE_TIERS = [
    { id: 0, name: '루키',         short: '루키',    group: 'ROOKIE',  count: 1, accent: '#4D7C0F', bg: '#F4FCE3' },
    { id: 1, name: '브론즈 2',     short: '브론즈2', group: 'BRONZE',  count: 1, accent: '#B45309', bg: '#FFFBEB' },
    { id: 2, name: '브론즈 1',     short: '브론즈1', group: 'BRONZE',  count: 2, accent: '#9A3412', bg: '#FFF7ED' },
    { id: 3, name: '실버 2',       short: '실버2',   group: 'SILVER',  count: 1, accent: '#475569', bg: '#F8FAFC' },
    { id: 4, name: '실버 1',       short: '실버1',   group: 'SILVER',  count: 2, accent: '#334155', bg: '#F1F5F9' },
    { id: 5, name: '골드 2',       short: '골드2',   group: 'GOLD',    count: 1, accent: '#B45309', bg: '#FEFCE8' },
    { id: 6, name: '골드 1',       short: '골드1',   group: 'GOLD',    count: 2, accent: '#A16207', bg: '#FEF9C3' },
    { id: 7, name: '다이아몬드 2', short: '다이아2', group: 'DIAMOND', count: 1, accent: '#0369A1', bg: '#F0F9FF' },
    { id: 8, name: '다이아몬드 1', short: '다이아1', group: 'DIAMOND', count: 2, accent: '#0284C7', bg: '#E0F2FE' },
    { id: 9, name: '마스터',       short: '마스터',  group: 'MASTER',  count: 1, accent: '#6D28D9', bg: '#F5F3FF' }
  ];

  let leagueCache = null;
  let countdownTimerId = null;
  let remainSecondsSnapshot = 0;
  let snapshotTimestampMs = 0;
  let ceremonyTimers = [];
  let activeCeremonyTeamId = null;
  let activeCeremonyIsPreview = false;
  let checkedAutoCeremonyUser = '';

  function safeEsc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTierMeta(tierIdx) {
    const idx = Math.max(0, Math.min(9, Number(tierIdx) || 0));
    return LEAGUE_TIERS[idx];
  }

  // -------------------------------------------------------------------------
  // 1. 공통 SVG 그라디언트 & 웜 미니멀 리그 스타일 및 모달 DOM 1회 주입
  // -------------------------------------------------------------------------
  function injectLeagueAssetsOnce() {
    if (document.getElementById('madevocaLeagueStyle')) return;

    const svgDefs = document.createElement('div');
    svgDefs.id = 'madevocaLeagueSvgDefs';
    svgDefs.style.cssText = 'position:absolute; width:0; height:0; overflow:hidden; pointer-events:none;';
    svgDefs.innerHTML = `
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <linearGradient id="mvLgRookieRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#A16207"/>
            <stop offset="50%" stop-color="#CA8A04"/>
            <stop offset="100%" stop-color="#713F12"/>
          </linearGradient>
          <linearGradient id="mvLgRookieLeaf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#A3E635"/>
            <stop offset="100%" stop-color="#4D7C0F"/>
          </linearGradient>
          <linearGradient id="mvLgBronze" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FDBA74"/>
            <stop offset="48%" stop-color="#CD7F32"/>
            <stop offset="100%" stop-color="#7C2D12"/>
          </linearGradient>
          <linearGradient id="mvLgSilver" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="48%" stop-color="#CBD5E1"/>
            <stop offset="100%" stop-color="#475569"/>
          </linearGradient>
          <linearGradient id="mvLgGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="45%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#B45309"/>
          </linearGradient>
          <linearGradient id="mvLgDiamond" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#E0F2FE"/>
            <stop offset="45%" stop-color="#38BDF8"/>
            <stop offset="100%" stop-color="#0369A1"/>
          </linearGradient>
          <linearGradient id="mvLgMasterShield" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#67E8F9"/>
            <stop offset="50%" stop-color="#8B5CF6"/>
            <stop offset="100%" stop-color="#EC4899"/>
          </linearGradient>
        </defs>
      </svg>
    `;
    document.body.appendChild(svgDefs);

    const styleEl = document.createElement('style');
    styleEl.id = 'madevocaLeagueStyle';
    styleEl.textContent = `
      .mv-league-top-bar {
        display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 12px;
      }
      .mv-league-top-btn {
        border: none; background: var(--surface);
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
        color: var(--text-sub); font-size: 12px; font-weight: 700;
        padding: 6px 12px; border-radius: 99px; cursor: pointer;
        display: inline-flex; align-items: center; gap: 4px;
      }
      .mv-league-top-btn:active {
        background: var(--primary-soft); color: var(--primary);
      }

      /* 무테두리 슬림 히어로 카드 */
      .league-hero-card {
        background: var(--surface); border: none;
        border-radius: 22px; padding: 20px 18px 16px; margin-bottom: 14px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
      }
      .league-hero-top {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
      }
      .league-tier-title {
        font-size: 20px; font-weight: 800; color: var(--text-main); letter-spacing: -0.03em;
        display: flex; align-items: center; gap: 7px; flex-wrap: wrap;
      }
      .league-team-pill {
        display: inline-block; font-size: 11px; font-weight: 700;
        padding: 3px 9px; border-radius: 99px;
        background: rgba(25, 31, 40, 0.055); color: var(--text-sub); border: none;
      }
      .league-hero-meta-row {
        margin-top: 14px; padding-top: 12px;
        border-top: 1px solid rgba(25, 31, 40, 0.05);
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
      }
      .league-timer-inline {
        font-size: 12px; font-weight: 700; color: var(--text-sub);
        display: inline-flex; align-items: center; gap: 5px;
      }
      .btn-ceremony-pill {
        padding: 8px 13px; border-radius: 99px; border: none;
        background: var(--primary-soft); color: var(--primary-dark);
        font-size: 12px; font-weight: 800; cursor: pointer;
        display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
        transition: transform 0.12s ease, opacity 0.15s ease;
      }
      .btn-ceremony-pill:active { transform: scale(0.96); opacity: 0.88; }

      /* 심플 승강 구분선 */
      .league-zone-divider {
        margin: 12px 4px; font-size: 11.5px; font-weight: 800;
        display: flex; align-items: center; gap: 10px;
      }
      .league-zone-divider::before,
      .league-zone-divider::after {
        content: ""; flex: 1; height: 1px; background: rgba(25, 31, 40, 0.08);
      }
      .league-zone-divider span {
        padding: 4px 11px; border-radius: 99px; white-space: nowrap;
      }
      .league-zone-divider.promote span {
        background: #ECFDF5; color: #059669;
      }
      .league-zone-divider.stay span {
        background: #F1F5F9; color: #475569;
      }
      .league-zone-divider.demote span {
        background: #FEF2F2; color: #DC2626;
      }

      /* 무테두리 팀원 랭킹 카드 */
      .league-member-card {
        background: var(--surface); border: none;
        border-radius: 16px; padding: 13px 15px; margin-bottom: 8px;
        box-shadow: var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .league-member-card.me {
        background: var(--primary-soft);
        box-shadow: inset 0 0 0 1.6px rgba(59, 130, 166, 0.42), var(--shadow-card, 0 4px 20px rgba(25,31,40,0.035));
      }
      .league-member-card.demote-risk:not(.me) {
        background: #FFFBFB;
      }
      .league-rank-badge {
        width: 28px; height: 28px; border-radius: 9px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center;
        font-size: 13px; font-weight: 800; color: var(--text-sub);
        background: var(--surface-muted, #F3F1EC); border: none;
      }
      .league-rank-badge.r1 { background: #FEF08A; color: #854D0E; }
      .league-rank-badge.r2 { background: #E2E8F0; color: #334155; }
      .league-rank-badge.r3 { background: #FFEDD5; color: #9A3412; }

      /* 10등급 안내 사다리 리스트 */
      .tier-ladder-row {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 10px 13px; border-radius: 14px; border: none;
        background: var(--surface-muted, #F3F1EC); margin-bottom: 7px;
      }
      .tier-ladder-row.current {
        background: var(--primary-soft);
        box-shadow: inset 0 0 0 1.5px rgba(59, 130, 166, 0.4);
      }

      /* 주간 등급업 & 팀 Top 3 스포트라이트 하이라이트 전체 화면 애니메이션 */
      .ceremony-overlay {
        position: fixed; inset: 0; z-index: 600;
        background: radial-gradient(circle at 50% 18%, #1E293B 0%, #090D16 78%);
        display: none; align-items: center; justify-content: center;
        padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(20px + var(--safe-bottom));
        color: #F8FAFC; overflow-y: auto;
      }
      .ceremony-overlay.open { display: flex; animation: fadeIn 0.28s ease-out; }
      .ceremony-stage-box {
        width: 100%; max-width: 420px; background: rgba(15, 23, 42, 0.90);
        border: 1px solid rgba(250, 204, 21, 0.35); border-radius: 26px;
        padding: 22px 18px 20px; position: relative; overflow: hidden;
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.65); text-align: center;
      }
      .ceremony-ribbon {
        display: inline-block; background: rgba(245, 158, 11, 0.18);
        border: 1px solid rgba(250, 204, 21, 0.4);
        color: #FDE68A; font-size: 11px; font-weight: 800;
        padding: 4px 12px; border-radius: 99px;
      }
      .podium-arena {
        position: relative; height: 224px; margin: 16px 0 14px;
        display: grid; grid-template-columns: 1fr 1.12fr 1fr; align-items: end; gap: 8px;
        padding: 0 6px;
      }
      .podium-col {
        position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
        opacity: 0; transform: translateY(36px) scale(0.92);
        transition: opacity 0.55s cubic-bezier(0.22, 1, 0.36, 1), transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .podium-col.reveal { opacity: 1; transform: translateY(0) scale(1); }
      .podium-spotlight {
        position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
        width: 120%; height: 220px; pointer-events: none; z-index: 0;
        background: linear-gradient(180deg, rgba(253, 224, 71, 0.22) 0%, rgba(253, 224, 71, 0.02) 85%, transparent 100%);
        clip-path: polygon(32% 0%, 68% 0%, 100% 100%, 0% 100%);
      }
      .podium-col.p2 .podium-spotlight {
        background: linear-gradient(180deg, rgba(226, 232, 240, 0.20) 0%, rgba(226, 232, 240, 0.02) 85%, transparent 100%);
      }
      .podium-col.p3 .podium-spotlight {
        background: linear-gradient(180deg, rgba(253, 186, 116, 0.18) 0%, rgba(253, 186, 116, 0.02) 85%, transparent 100%);
      }
      .league-member-avatar {
        width: 38px; height: 40px; border-radius: 12px; flex-shrink: 0;
        background: var(--surface-muted, #F3F1EC);
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .podium-avatar {
        position: relative; z-index: 2; width: 58px; height: 64px; border-radius: 18px;
        display: flex; align-items: center; justify-content: center;
        font-size: 18px; font-weight: 900; margin-bottom: 6px; overflow: hidden;
        box-shadow: 0 8px 18px rgba(0,0,0,0.45);
      }
      .podium-col.p1 .podium-avatar {
        width: 68px; height: 74px; font-size: 21px;
        background: linear-gradient(135deg, #FEF08A, #F59E0B); color: #78350F; border: 2.5px solid #FFFFFF;
      }
      .podium-col.p2 .podium-avatar {
        background: linear-gradient(135deg, #F8FAFC, #94A3B8); color: #1E293B; border: 2px solid #E2E8F0;
      }
      .podium-col.p3 .podium-avatar {
        background: linear-gradient(135deg, #FFEDD5, #CD7F32); color: #431407; border: 2px solid #FDBA74;
      }
      .podium-crown {
        font-size: 20px; line-height: 1; margin-bottom: 2px; z-index: 2;
        animation: crownFloat 1.6s ease-in-out infinite alternate;
      }
      @keyframes crownFloat { from { transform: translateY(0); } to { transform: translateY(-4px); } }
      .podium-user-name {
        position: relative; z-index: 2; font-size: 13px; font-weight: 800; color: #FFFFFF;
        max-width: 105px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .podium-user-xp {
        position: relative; z-index: 2; font-size: 11px; font-weight: 700; color: #FDE68A; margin: 2px 0 6px;
      }
      .podium-pillar {
        position: relative; z-index: 2; width: 100%; border-radius: 12px 12px 6px 6px;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        font-weight: 900; color: #FFFFFF;
      }
      .podium-col.p1 .podium-pillar {
        height: 94px; background: linear-gradient(180deg, #F59E0B 0%, #92400E 100%); font-size: 18px;
      }
      .podium-col.p2 .podium-pillar {
        height: 72px; background: linear-gradient(180deg, #94A3B8 0%, #334155 100%); font-size: 15px;
      }
      .podium-col.p3 .podium-pillar {
        height: 56px; background: linear-gradient(180deg, #CD7F32 0%, #7C2D12 100%); font-size: 14px;
      }
      .ceremony-my-result {
        background: rgba(30, 41, 59, 0.88); border-radius: 18px;
        padding: 14px; margin-bottom: 14px;
        opacity: 0; transform: translateY(14px);
        transition: opacity 0.45s ease, transform 0.45s ease;
      }
      .ceremony-my-result.reveal { opacity: 1; transform: translateY(0); }
    `;
    document.head.appendChild(styleEl);

    // 10등급 안내 바텀시트 모달
    const guideModal = document.createElement('div');
    guideModal.className = 'modal-overlay';
    guideModal.id = 'leagueTierGuideModal';
    guideModal.onclick = function (e) { if (e.target === guideModal) closeLeagueTierGuide(); };
    guideModal.innerHTML = `
      <div class="bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <div style="font-size:17px; font-weight:800;">주간 리그 10등급 안내</div>
          <button type="button" onclick="closeLeagueTierGuide()" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>
        <div style="font-size:12.5px; color:var(--text-sub); background:var(--surface-muted, #F3F1EC); border-radius:14px; padding:12px 14px; margin-bottom:12px; line-height:1.6;">
          • 매주 월요일 00:00 · 같은 등급 <strong>20명 랜덤 팀</strong> 매칭<br>
          • <strong>상위 12명 승급 ▲</strong> · <strong>5명 유지 ━</strong> · <strong>3명 하락 ▼</strong> (루키 하락 없음)
        </div>
        <div id="leagueTierLadderBody" style="max-height:52dvh; overflow-y:auto;"></div>
        <button type="button" class="action-btn btn-primary" style="margin-top:10px;" onclick="closeLeagueTierGuide()">확인</button>
      </div>
    `;
    document.body.appendChild(guideModal);

    // 주간 Top 3 스포트라이트 하이라이트 오버레이
    const cerOverlay = document.createElement('div');
    cerOverlay.className = 'ceremony-overlay';
    cerOverlay.id = 'weeklyCeremonyOverlay';
    cerOverlay.innerHTML = `
      <div class="ceremony-stage-box">
        <div class="ceremony-ribbon" id="cerRibbonText">주간 하이라이트</div>
        <div id="cerTitleText" style="font-size:20px; font-weight:900; margin-top:8px; letter-spacing:-0.4px;">우리 팀 TOP 3</div>
        <div id="cerSubText" style="font-size:12px; color:#94A3B8; margin-top:3px;">이번 주 가장 빛난 주인공입니다</div>

        <div class="podium-arena">
          <div class="podium-col p2" id="cerPodium2">
            <div class="podium-spotlight"></div>
            <div class="podium-avatar" id="cerAvatar2">2</div>
            <div class="podium-user-name" id="cerName2">-</div>
            <div class="podium-user-xp" id="cerXp2">0 XP</div>
            <div class="podium-pillar">2등</div>
          </div>

          <div class="podium-col p1" id="cerPodium1">
            <div class="podium-spotlight"></div>
            <div class="podium-crown">👑</div>
            <div class="podium-avatar" id="cerAvatar1">1</div>
            <div class="podium-user-name" id="cerName1">-</div>
            <div class="podium-user-xp" id="cerXp1">0 XP</div>
            <div class="podium-pillar">1등</div>
          </div>

          <div class="podium-col p3" id="cerPodium3">
            <div class="podium-spotlight"></div>
            <div class="podium-avatar" id="cerAvatar3">3</div>
            <div class="podium-user-name" id="cerName3">-</div>
            <div class="podium-user-xp" id="cerXp3">0 XP</div>
            <div class="podium-pillar">3등</div>
          </div>
        </div>

        <div class="ceremony-my-result" id="cerMyResultBox"></div>

        <button type="button" id="btnCloseCeremony" class="action-btn" style="background:linear-gradient(90deg,#F59E0B,#D97706); color:#0F172A; font-weight:900; font-size:14.5px;" onclick="finishWeeklyCeremonyModal()">
          이번 주 리그 시작하기
        </button>
      </div>
    `;
    document.body.appendChild(cerOverlay);
  }

  // -------------------------------------------------------------------------
  // 2. 10종 등급 커스텀 벡터 로고 생성기
  // -------------------------------------------------------------------------
  function buildSingleHexShieldSvg(gradId, strokeCol, numText, textCol, cx) {
    return `
      <g transform="translate(${cx - 20}, 4)">
        <polygon points="20,2 36,10 36,28 20,38 4,28 4,10" fill="url(#${gradId})" stroke="${strokeCol}" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="20,6 32,12.5 32,25.5 20,33.5 8,25.5 8,12.5" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.2"/>
        <text x="20" y="25.5" text-anchor="middle" font-size="15" font-weight="900" fill="${textCol}" style="font-family:'Pretendard',sans-serif;">${numText}</text>
      </g>
    `;
  }

  function buildSingleDiamondGemSvg(cx) {
    return `
      <g transform="translate(${cx - 20}, 5)">
        <polygon points="20,2 36,16 20,36 4,16" fill="url(#mvLgDiamond)" stroke="#0284C7" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="20,2 28,16 20,36 12,16" fill="rgba(255,255,255,0.34)"/>
        <line x1="4" y1="16" x2="36" y2="16" stroke="rgba(255,255,255,0.75)" stroke-width="1.3"/>
      </g>
    `;
  }

  function getLeagueTierLogoSvg(tierIdx, heightPx) {
    const h = Number(heightPx) || 38;
    const meta = getTierMeta(tierIdx);

    if (meta.id === 0) {
      const w = Math.round(h * 1.05);
      return `
        <svg width="${w}" height="${h}" viewBox="0 0 46 44" class="star-svg" aria-label="루키">
          <circle cx="23" cy="22" r="18.5" fill="#FEFCE8" stroke="url(#mvLgRookieRim)" stroke-width="3.4"/>
          <path d="M23 31V18" stroke="#3F6212" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M23 23C16 23 13 17 14 13C19 13 23 16.5 23 23Z" fill="url(#mvLgRookieLeaf)" stroke="#3F6212" stroke-width="1.4" stroke-linejoin="round"/>
          <path d="M23 20C29.5 20 32.5 14.5 31.5 11C26.5 11 23 14.5 23 20Z" fill="url(#mvLgRookieLeaf)" stroke="#3F6212" stroke-width="1.4" stroke-linejoin="round"/>
        </svg>
      `;
    }

    if (meta.id >= 1 && meta.id <= 6) {
      const gradMap = { BRONZE: 'mvLgBronze', SILVER: 'mvLgSilver', GOLD: 'mvLgGold' };
      const strokeMap = { BRONZE: '#7C2D12', SILVER: '#475569', GOLD: '#92400E' };
      const textMap = { BRONZE: '#FFF7ED', SILVER: '#0F172A', GOLD: '#451A03' };
      const gId = gradMap[meta.group];
      const stCol = strokeMap[meta.group];
      const txCol = textMap[meta.group];

      if (meta.count === 1) {
        const w = Math.round(h * 1.05);
        return `<svg width="${w}" height="${h}" viewBox="0 0 46 44" class="star-svg" aria-label="${meta.name}">${buildSingleHexShieldSvg(gId, stCol, '1', txCol, 23)}</svg>`;
      } else {
        const w = Math.round(h * 1.62);
        return `<svg width="${w}" height="${h}" viewBox="0 0 72 44" class="star-svg" aria-label="${meta.name}">${buildSingleHexShieldSvg(gId, stCol, '2', txCol, 21)}${buildSingleHexShieldSvg(gId, stCol, '2', txCol, 51)}</svg>`;
      }
    }

    if (meta.id === 7 || meta.id === 8) {
      if (meta.count === 1) {
        const w = Math.round(h * 1.08);
        return `<svg width="${w}" height="${h}" viewBox="0 0 46 44" class="star-svg" aria-label="${meta.name}">${buildSingleDiamondGemSvg(23)}</svg>`;
      } else {
        const w = Math.round(h * 1.62);
        return `<svg width="${w}" height="${h}" viewBox="0 0 72 44" class="star-svg" aria-label="${meta.name}">${buildSingleDiamondGemSvg(21)}${buildSingleDiamondGemSvg(51)}</svg>`;
      }
    }

    const w = Math.round(h * 1.18);
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 52 46" class="star-svg" aria-label="마스터">
        <path d="M15 12L19 5L26 10L33 5L37 12Z" fill="url(#mvLgGold)" stroke="#92400E" stroke-width="1.5" stroke-linejoin="round"/>
        <polygon points="26,11 43,18 39,35 26,44 13,35 9,18" fill="url(#mvLgGold)" stroke="#78350F" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="26,15 38,20.5 35,33 26,39.5 17,33 14,20.5" fill="url(#mvLgMasterShield)" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round"/>
        <polygon points="26,19 31,26 26,34 21,26" fill="rgba(255,255,255,0.68)"/>
      </svg>
    `;
  }

  window.getLeagueTierLogoSvg = getLeagueTierLogoSvg;

  // -------------------------------------------------------------------------
  // 3. 실시간 주간 카운트다운 포매터
  // -------------------------------------------------------------------------
  function formatRemainingTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const days = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return days > 0 ? `${days}일 ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
  }

  function startLeagueCountdown(initialSeconds) {
    remainSecondsSnapshot = Math.max(0, Number(initialSeconds) || 0);
    snapshotTimestampMs = Date.now();
    if (countdownTimerId) clearInterval(countdownTimerId);

    const tick = function () {
      const el = document.getElementById('leagueCountdownText');
      if (!el) return;
      const elapsed = Math.floor((Date.now() - snapshotTimestampMs) / 1000);
      const curLeft = Math.max(0, remainSecondsSnapshot - elapsed);
      el.innerText = formatRemainingTime(curLeft);
    };
    tick();
    countdownTimerId = setInterval(tick, 1000);
  }

  // -------------------------------------------------------------------------
  // 4. 10등급 안내 모달 열기 / 닫기
  // -------------------------------------------------------------------------
  window.openLeagueTierGuide = function () {
    injectLeagueAssetsOnce();
    const myTier = leagueCache ? (Number(leagueCache.myTier) || 0) : 0;
    const bodyEl = document.getElementById('leagueTierLadderBody');
    if (bodyEl) {
      const reversed = [...LEAGUE_TIERS].reverse();
      bodyEl.innerHTML = reversed.map(t => {
        const isCur = (t.id === myTier);
        const subRule = t.id === 0
          ? '상위 12명 승급 · 하락 없음'
          : (t.id === 9 ? '최고 등급 · 하위 3명 강등' : '12명 승급 · 5명 유지 · 3명 하락');
        return `
          <div class="tier-ladder-row ${isCur ? 'current' : ''}">
            <div style="display:flex; align-items:center; gap:10px;">
              <div style="min-width:52px; display:flex; justify-content:center;">${getLeagueTierLogoSvg(t.id, 30)}</div>
              <div>
                <div style="font-size:14px; font-weight:800; color:var(--text-main);">
                  ${safeEsc(t.name)}
                  ${isCur ? '<span style="font-size:11px; color:var(--primary); margin-left:5px;">내 등급</span>' : ''}
                </div>
                <div style="font-size:11.5px; color:var(--text-sub); margin-top:1px;">${subRule}</div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
    const modal = document.getElementById('leagueTierGuideModal');
    if (modal) modal.classList.add('open');
  };

  window.closeLeagueTierGuide = function () {
    const modal = document.getElementById('leagueTierGuideModal');
    if (modal) modal.classList.remove('open');
  };

  // -------------------------------------------------------------------------
  // 5. 매주 팀 상위 3·2·1등 스포트라이트 애니메이션 하이라이트 재생기
  // -------------------------------------------------------------------------
  function playCeremonyChord(step) {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const map = {
        3: [440, 554.37],
        2: [523.25, 659.25],
        1: [523.25, 659.25, 783.99, 1046.5]
      };
      const freqs = map[step] || [523.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.16, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.34);
      });
    } catch (e) {}
  }

  function clearCeremonyTimers() {
    ceremonyTimers.forEach(t => clearTimeout(t));
    ceremonyTimers = [];
  }

  window.openWeeklyCeremonyModal = function (ceremonyObj, isPreview) {
    injectLeagueAssetsOnce();
    if (!ceremonyObj) return;
    clearCeremonyTimers();

    activeCeremonyIsPreview = Boolean(isPreview);
    activeCeremonyTeamId = ceremonyObj.teamId || null;

    const oldMeta = getTierMeta(ceremonyObj.oldTier);
    const newMeta = getTierMeta(ceremonyObj.newTier);
    const podium = Array.isArray(ceremonyObj.podium) ? ceremonyObj.podium : [];

    const p1 = podium.find(p => Number(p.rank) === 1) || podium[0] || { userName: '대기 중', weeklyXp: 0 };
    const p2 = podium.find(p => Number(p.rank) === 2) || podium[1] || { userName: '-', weeklyXp: 0 };
    const p3 = podium.find(p => Number(p.rank) === 3) || podium[2] || { userName: '-', weeklyXp: 0 };

    document.getElementById('cerRibbonText').innerText = isPreview
      ? `${oldMeta.name} · ${ceremonyObj.teamNo || 1}팀 중간 현황`
      : `${ceremonyObj.weekStart || '지난주'} · ${oldMeta.name} ${ceremonyObj.teamNo || 1}팀 정산`;

    document.getElementById('cerTitleText').innerText = isPreview
      ? '우리 팀 실시간 TOP 3'
      : '주간 리그 TOP 3 발표';

    document.getElementById('cerSubText').innerText = isPreview
      ? '월요일 00:00 정산 시 팀원 전원에게 공유됩니다'
      : '한 주 동안 함께 달린 팀원들에게 공유된 결과입니다';

    const setSlot = (num, data) => {
      const nameStr = String(data.userName || '-');
      const avEl = document.getElementById('cerAvatar' + num);
      if (avEl) {
        if (nameStr !== '-' && window.MadeVocaAvatar && typeof window.MadeVocaAvatar.renderAvatar === 'function') {
          const eqData = (data.isMe && typeof window.getMyEquippedAvatar === 'function')
            ? window.getMyEquippedAvatar()
            : (data.avatar || {});
          avEl.innerHTML = window.MadeVocaAvatar.renderAvatar(eqData, {
            size: num === 1 ? 64 : 54,
            animate: true,
            showBg: true
          });
        } else {
          avEl.innerText = nameStr && nameStr !== '-' ? nameStr.slice(0, 1) : String(num);
        }
      }
      document.getElementById('cerName' + num).innerText = nameStr !== '-' ? nameStr : '대기 중';
      document.getElementById('cerXp' + num).innerText = `${Number(data.weeklyXp) || 0} XP`;
      document.getElementById('cerPodium' + num).classList.remove('reveal');
    };
    setSlot(1, p1);
    setSlot(2, p2);
    setSlot(3, p3);

    const resBox = document.getElementById('cerMyResultBox');
    resBox.classList.remove('reveal');
    let outcomeHeadline = '';
    if (isPreview) {
      outcomeHeadline = `현재 <strong>${ceremonyObj.myFinalRank || '-'}위 (${ceremonyObj.myWeeklyXp || 0} XP)</strong> · ${
        ceremonyObj.outcome === 'PROMOTE' ? `<span style="color:#4ADE80;">${newMeta.name} 승급권 ▲</span>` :
        ceremonyObj.outcome === 'DEMOTE' ? `<span style="color:#F87171;">${newMeta.name} 하락 주의 ▼</span>` :
        `<span style="color:#E2E8F0;">${oldMeta.name} 유지권 ━</span>`
      }`;
    } else if (ceremonyObj.outcome === 'PROMOTE' && newMeta.id > oldMeta.id) {
      outcomeHeadline = `최종 <strong>${ceremonyObj.myFinalRank}위</strong> · <strong style="color:#FDE047;">${newMeta.name} 승급 ▲</strong>`;
    } else if (ceremonyObj.outcome === 'DEMOTE' && newMeta.id < oldMeta.id) {
      outcomeHeadline = `최종 <strong>${ceremonyObj.myFinalRank}위</strong> · 이번 주 <strong>${newMeta.name}</strong> 재도전`;
    } else {
      outcomeHeadline = `최종 <strong>${ceremonyObj.myFinalRank}위</strong> · <strong>${newMeta.name}</strong> 등급 유지`;
    }

    resBox.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:center; gap:14px; margin-bottom:8px;">
        <div style="text-align:center;">
          ${getLeagueTierLogoSvg(oldMeta.id, 34)}
          <div style="font-size:10.5px; color:#94A3B8; margin-top:2px;">${safeEsc(oldMeta.name)}</div>
        </div>
        <div style="font-size:15px; font-weight:900; color:#FACC15;">➔</div>
        <div style="text-align:center;">
          ${getLeagueTierLogoSvg(newMeta.id, 40)}
          <div style="font-size:11px; font-weight:800; color:#FDE047; margin-top:2px;">${safeEsc(newMeta.name)}</div>
        </div>
      </div>
      <div style="font-size:13px; line-height:1.45; color:#F8FAFC;">${outcomeHeadline}</div>
    `;

    document.getElementById('btnCloseCeremony').innerText = isPreview ? '닫기' : '이번 주 리그 시작하기';

    const overlay = document.getElementById('weeklyCeremonyOverlay');
    overlay.classList.add('open');

    ceremonyTimers.push(setTimeout(() => {
      document.getElementById('cerPodium3').classList.add('reveal');
      playCeremonyChord(3);
    }, 380));

    ceremonyTimers.push(setTimeout(() => {
      document.getElementById('cerPodium2').classList.add('reveal');
      playCeremonyChord(2);
    }, 1350));

    ceremonyTimers.push(setTimeout(() => {
      document.getElementById('cerPodium1').classList.add('reveal');
      playCeremonyChord(1);
      if (typeof window.fireConfetti === 'function') window.fireConfetti(true);
    }, 2400));

    ceremonyTimers.push(setTimeout(() => {
      resBox.classList.add('reveal');
    }, 3200));
  };

  window.finishWeeklyCeremonyModal = async function () {
    clearCeremonyTimers();
    const overlay = document.getElementById('weeklyCeremonyOverlay');
    if (overlay) overlay.classList.remove('open');

    if (!activeCeremonyIsPreview && activeCeremonyTeamId && typeof sb !== 'undefined') {
      if (leagueCache && leagueCache.lastCeremony) {
        leagueCache.lastCeremony.seen = true;
      }
      try {
        await sb.rpc('ack_weekly_league_ceremony', { p_team_id: Number(activeCeremonyTeamId) });
      } catch (e) {}
    }
  };

  window.replayLastOrPreviewCeremony = function () {
    if (!leagueCache) return;
    if (leagueCache.lastCeremony && Array.isArray(leagueCache.lastCeremony.podium) && leagueCache.lastCeremony.podium.length > 0) {
      window.openWeeklyCeremonyModal(leagueCache.lastCeremony, false);
      return;
    }
    const members = Array.isArray(leagueCache.members) ? leagueCache.members : [];
    const me = members.find(m => m.isMe) || { rank: 1, weeklyXp: 0, zone: 'PROMOTE' };
    const myTier = Number(leagueCache.myTier) || 0;
    const nextTier = me.zone === 'PROMOTE' ? Math.min(9, myTier + 1) : (me.zone === 'DEMOTE' ? Math.max(0, myTier - 1) : myTier);

    window.openWeeklyCeremonyModal({
      teamId: leagueCache.teamId,
      teamNo: leagueCache.teamNo || 1,
      oldTier: myTier,
      newTier: nextTier,
      myFinalRank: me.rank || 1,
      myWeeklyXp: me.weeklyXp || 0,
      outcome: me.zone || 'STAY',
      podium: members.slice(0, 3)
    }, true);
  };

  // -------------------------------------------------------------------------
  // 6. 주간 리그 탭 미니멀 헤더 & 20인 팀 보드 렌더링
  // -------------------------------------------------------------------------
  function upgradeRankTabHeader() {
    const rankPane = document.getElementById('tab-rank');
    if (!rankPane || rankPane.dataset.weeklyUpgraded === '1') return;
    rankPane.dataset.weeklyUpgraded = '1';

    const headerRow = rankPane.firstElementChild;
    if (headerRow) {
      headerRow.className = 'mv-league-top-bar';
      headerRow.removeAttribute('style');
      headerRow.innerHTML = `
        <span style="font-size:16px; font-weight:800; letter-spacing:-0.3px;">주간 리그</span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="mv-league-top-btn" onclick="openLeagueTierGuide()">등급 안내</button>
          <button type="button" class="mv-league-top-btn" onclick="loadRanking()" title="새로고침">↻</button>
        </div>
      `;
    }
    const navRankBtn = document.getElementById('navBtnRank');
    if (navRankBtn) {
      const lbl = navRankBtn.querySelector('span:last-child');
      if (lbl) lbl.innerText = '주간리그';
    }
  }

  function renderWeeklyLeagueBoard(data) {
    const box = document.getElementById('rankingContainer');
    if (!box) return;

    const myTier = Number(data.myTier) || 0;
    const tierMeta = getTierMeta(myTier);
    const members = Array.isArray(data.members) ? data.members : [];
    const meRow = members.find(m => m.isMe);
    const myRank = meRow ? Number(meRow.rank) : '-';
    const myWeeklyXp = meRow ? Number(meRow.weeklyXp) : 0;
    const hasLastCeremony = Boolean(data.lastCeremony && Array.isArray(data.lastCeremony.podium) && data.lastCeremony.podium.length > 0);

    let zoneStatusBadge = '';
    if (meRow) {
      if (meRow.zone === 'PROMOTE') {
        zoneStatusBadge = myTier >= 9
          ? '<span style="color:#6D28D9; font-weight:800;">마스터 수성</span>'
          : `<span style="color:#059669; font-weight:800;">▲ ${getTierMeta(myTier + 1).name} 승급권</span>`;
      } else if (meRow.zone === 'DEMOTE') {
        zoneStatusBadge = `<span style="color:#DC2626; font-weight:800;">▼ 하락 주의</span>`;
      } else {
        zoneStatusBadge = `<span style="color:var(--text-sub); font-weight:700;">━ 유지권</span>`;
      }
    }

    let listHtml = '';
    members.forEach((m) => {
      const r = Number(m.rank) || 1;
      const isMe = Boolean(m.isMe);
      const isDemote = (m.zone === 'DEMOTE');
      const schoolTag = m.schoolInfo ? ` · ${safeEsc(m.schoolInfo)}` : '';
      const rClass = r === 1 ? 'r1' : (r === 2 ? 'r2' : (r === 3 ? 'r3' : ''));

      const rowAvatarEq = (isMe && typeof window.getMyEquippedAvatar === 'function')
        ? window.getMyEquippedAvatar()
        : (m.avatar || {});
      const rowAvatarHtml = (window.MadeVocaAvatar && typeof window.MadeVocaAvatar.renderAvatar === 'function')
        ? `<div class="league-member-avatar">${window.MadeVocaAvatar.renderAvatar(rowAvatarEq, { size: 36, animate: false, showBg: true })}</div>`
        : '';

      listHtml += `
        <div class="league-member-card ${isMe ? 'me' : ''} ${isDemote ? 'demote-risk' : ''}">
          <div style="display:flex; align-items:center; gap:10px; min-width:0;">
            <div class="league-rank-badge ${rClass}">${r}</div>
            ${rowAvatarHtml}
            <div style="min-width:0;">
              <div style="font-size:14.5px; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${safeEsc(m.userName || '익명')}<span style="font-size:11.5px; color:var(--text-muted); font-weight:600;">${schoolTag}</span>
                ${isMe ? '<span style="color:var(--primary); font-size:11.5px; font-weight:800;"> · 나</span>' : ''}
              </div>
              <div style="font-size:11.5px; color:var(--text-muted); font-weight:600; margin-top:2px; display:flex; align-items:center; gap:5px;">
                <span>연속 ${Number(m.streak) || 1}일</span>
                <span>·</span>
                <span>★ ${Number(m.weeklyGold) || 0}</span>
              </div>
            </div>
          </div>
          <div style="font-size:15px; font-weight:800; color:var(--primary-dark); flex-shrink:0;">
            ${Number(m.weeklyXp) || 0} XP
          </div>
        </div>
      `;

      if (r === 12) {
        listHtml += `
          <div class="league-zone-divider promote">
            <span>▲ 상위 12명 승급선</span>
          </div>
        `;
      } else if (r === 17) {
        if (myTier <= 0) {
          listHtml += `
            <div class="league-zone-divider stay">
              <span>루키 보호 (하락 없음)</span>
            </div>
          `;
        } else {
          listHtml += `
            <div class="league-zone-divider demote">
              <span>▼ 하위 3명 하락선</span>
            </div>
          `;
        }
      }
    });

    if (members.length > 0 && members.length < 12) {
      listHtml += `
        <div class="league-zone-divider promote">
          <span>▲ 12위 이내 승급 (${members.length}/20명 합류 중)</span>
        </div>
      `;
    }

    box.innerHTML = `
      <div class="league-hero-card" style="background:linear-gradient(180deg, ${tierMeta.bg} 0%, #FFFFFF 64%);">
        <div class="league-hero-top">
          <div>
            <div class="league-tier-title">
              <span>${safeEsc(tierMeta.name)}</span>
              <span class="league-team-pill">${Number(data.teamNo) || 1}팀 · ${members.length}/20</span>
            </div>
            <div style="font-size:13px; color:var(--text-sub); margin-top:6px; font-weight:600;">
              <strong style="color:var(--text-main); font-weight:800;">${myRank}위 (${myWeeklyXp} XP)</strong> · ${zoneStatusBadge}
            </div>
          </div>
          <div onclick="openLeagueTierGuide()" style="cursor:pointer; flex-shrink:0;" title="10등급 안내">
            ${getLeagueTierLogoSvg(myTier, 54)}
          </div>
        </div>

        <div class="league-hero-meta-row">
          <div class="league-timer-inline">
            <span>정산까지</span>
            <strong id="leagueCountdownText" style="color:var(--text-main);">계산 중...</strong>
          </div>
          <button type="button" class="btn-ceremony-pill" onclick="replayLastOrPreviewCeremony()">
            <span>${hasLastCeremony ? '지난주 Top 3 ›' : 'Top 3 보기 ›'}</span>
          </button>
        </div>
      </div>

      ${listHtml || '<div style="text-align:center; padding:40px 0; color:var(--text-muted); font-size:13px;">팀원을 배정하고 있어요...</div>'}
    `;

    startLeagueCountdown(data.secondsLeft);
  }

  window.loadRanking = async function () {
    injectLeagueAssetsOnce();
    upgradeRankTabHeader();
    const box = document.getElementById('rankingContainer');
    if (box) {
      box.innerHTML = '<div style="text-align:center; padding:42px 0; color:var(--text-muted); font-size:13px;">주간 리그 순위를 불러오는 중...</div>';
    }

    try {
      const { data, error } = await sb.rpc('get_my_weekly_league_dashboard');
      if (error) throw error;
      leagueCache = data;
      renderWeeklyLeagueBoard(data);

      if (data && data.lastCeremony && data.lastCeremony.seen === false) {
        queueAutoWeeklyCeremony(data.lastCeremony);
      }
    } catch (err) {
      if (box) {
        box.innerHTML = `
          <div style="text-align:center; padding:28px 16px; background:var(--surface); border-radius:18px; box-shadow:var(--shadow-card); color:#DC2626; font-size:13px; line-height:1.6;">
            <strong>주간 리그 서버 패치 대기 중</strong><br>
            수파베이스 SQL Editor에서 통합 패치 SQL을 실행해 주세요.<br>
            <span style="font-size:11px; color:var(--text-muted);">(${safeEsc(err.message || err)})</span>
          </div>
        `;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 주간 리그 Top 3 하이라이트 자동 재생 우선순위 큐
  // (오프닝 영상 -> 첫 단어 튜토리얼 완주 -> 일반 메인 화면(#screen-list) 복귀 후 실행 보장!)
  // -------------------------------------------------------------------------
  let pendingAutoCeremony = null;
  let pendingCeremonyTimer = null;
  let ceremonyReadyStreak = 0;

  function canPlayAutoCeremonyNow() {
    if (!pendingAutoCeremony || pendingAutoCeremony.seen === true) return false;

    const cerOv = document.getElementById('weeklyCeremonyOverlay');
    if (cerOv && cerOv.classList.contains('open')) return false;

    const openOv = document.getElementById('openingVideoOverlay');
    if (openOv && openOv.classList.contains('open')) return false;

    const profMd = document.getElementById('firstProfileModal');
    if (profMd && profMd.classList.contains('open')) return false;

    // 튜토리얼 모듈 로드 전이거나, 튜토리얼 대기/진행 중이면 무조건 보류!
    if (!window.MadeVocaTutorial) return false;
    if (typeof window.MadeVocaTutorial.isBlockingCeremony === 'function' && window.MadeVocaTutorial.isBlockingCeremony()) {
      return false;
    }

    // 3D 의상실이나 소환 무대가 열려 있을 때도 닫히고 일반 화면으로 나올 때까지 대기
    if (typeof window.isAvatarStudioOpen === 'function' && window.isAvatarStudioOpen()) return false;
    if (window.MadeVocaGacha && typeof window.MadeVocaGacha.isOpen === 'function' && window.MadeVocaGacha.isOpen()) return false;

    // 반드시 단어 학습(#screen-builder)이 아닌 일반 메인 화면(#screen-list)일 때만 재생
    const listScr = document.getElementById('screen-list');
    if (!listScr || !listScr.classList.contains('active')) return false;

    return true;
  }

  function queueAutoWeeklyCeremony(ceremonyObj) {
    if (!ceremonyObj || ceremonyObj.seen === true) return;
    pendingAutoCeremony = ceremonyObj;
    ceremonyReadyStreak = 0;

    if (pendingCeremonyTimer) return;
    pendingCeremonyTimer = setInterval(() => {
      if (!pendingAutoCeremony || pendingAutoCeremony.seen === true) {
        clearInterval(pendingCeremonyTimer);
        pendingCeremonyTimer = null;
        return;
      }
      if (canPlayAutoCeremonyNow()) {
        ceremonyReadyStreak += 1;
        // 연속 2회(약 0.6초) 일반 메인 화면에서 안정 상태가 확인되면 부드럽게 재생
        if (ceremonyReadyStreak >= 2) {
          const targetCer = pendingAutoCeremony;
          pendingAutoCeremony = null;
          clearInterval(pendingCeremonyTimer);
          pendingCeremonyTimer = null;
          window.openWeeklyCeremonyModal(targetCer, false);
        }
      } else {
        ceremonyReadyStreak = 0;
      }
    }, 320);
  }

  // 만약 튜토리얼 수동 시작 시 하이라이트 창이 떠 있었다면 닫고 튜토리얼 종료 후로 연기
  window.deferOpenLeagueCeremony = function () {
    clearCeremonyTimers();
    const cerOv = document.getElementById('weeklyCeremonyOverlay');
    if (cerOv && cerOv.classList.contains('open')) {
      cerOv.classList.remove('open');
      if (!activeCeremonyIsPreview && leagueCache && leagueCache.lastCeremony && !leagueCache.lastCeremony.seen) {
        queueAutoWeeklyCeremony(leagueCache.lastCeremony);
      }
    }
  };

  window.flushPendingLeagueCeremony = function () {
    if (pendingAutoCeremony && pendingAutoCeremony.seen === false) {
      queueAutoWeeklyCeremony(pendingAutoCeremony);
    } else if (leagueCache && leagueCache.lastCeremony && leagueCache.lastCeremony.seen === false) {
      queueAutoWeeklyCeremony(leagueCache.lastCeremony);
    }
  };

  function hookPostLoginCeremonyCheck() {
    if (typeof window.setupUserView === 'function' && !window.setupUserView.__leagueWrapped) {
      const origSetup = window.setupUserView;
      const wrapped = function () {
        const res = origSetup.apply(this, arguments);
        injectLeagueAssetsOnce();
        upgradeRankTabHeader();

        const uid = (typeof myUser !== 'undefined' && myUser && myUser.userId) ? myUser.userId : '';
        if (uid && checkedAutoCeremonyUser !== uid && typeof sb !== 'undefined') {
          checkedAutoCeremonyUser = uid;
          setTimeout(() => {
            sb.rpc('get_my_weekly_league_dashboard').then(({ data, error }) => {
              if (!error && data) {
                leagueCache = data;
                if (data.lastCeremony && data.lastCeremony.seen === false) {
                  queueAutoWeeklyCeremony(data.lastCeremony);
                }
              }
            }).catch(() => {});
          }, 500);
        }
        return res;
      };
      wrapped.__leagueWrapped = true;
      window.setupUserView = wrapped;
    }
  }

  function hookNativeBackAndEscape() {
    if (typeof window.getCapPlugin === 'function' && !window.getCapPlugin.__leagueBackWrapped) {
      const origGetCap = window.getCapPlugin;
      const wrappedGetCap = function (pluginName) {
        const plugin = origGetCap.apply(this, arguments);
        if (pluginName === 'App' && plugin && typeof plugin.addListener === 'function' && !plugin.__ceremonyBackHooked) {
          const origAddListener = plugin.addListener.bind(plugin);
          plugin.addListener = function (eventName, cb) {
            if (eventName === 'backButton' && typeof cb === 'function') {
              return origAddListener(eventName, function (ev) {
                const cerOv = document.getElementById('weeklyCeremonyOverlay');
                if (cerOv && cerOv.classList.contains('open')) {
                  window.finishWeeklyCeremonyModal();
                  return;
                }
                const openOv = document.getElementById('openingVideoOverlay');
                if (openOv && openOv.classList.contains('open') && typeof window.finishOpeningVideo === 'function') {
                  window.finishOpeningVideo();
                  return;
                }
                return cb(ev);
              });
            }
            return origAddListener(eventName, cb);
          };
          plugin.__ceremonyBackHooked = true;
        }
        return plugin;
      };
      wrappedGetCap.__leagueBackWrapped = true;
      window.getCapPlugin = wrappedGetCap;
    }

    if (!document.__leagueEscBound) {
      document.__leagueEscBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        const cerOv = document.getElementById('weeklyCeremonyOverlay');
        if (cerOv && cerOv.classList.contains('open')) {
          window.finishWeeklyCeremonyModal();
          return;
        }
        const guideMd = document.getElementById('leagueTierGuideModal');
        if (guideMd && guideMd.classList.contains('open')) {
          window.closeLeagueTierGuide();
        }
      });
    }
  }

  hookNativeBackAndEscape();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      injectLeagueAssetsOnce();
      upgradeRankTabHeader();
      hookPostLoginCeremonyCheck();
      hookNativeBackAndEscape();
    });
  } else {
    injectLeagueAssetsOnce();
    upgradeRankTabHeader();
    hookPostLoginCeremonyCheck();
  }
})();


// ============================================================================
// [v30 QA 패치 · BUG-06 주간리그 실시간 TOP 3 즉시 표시 및 배경 불투명화]
// ============================================================================
(function () {
  'use strict';
  const st = document.createElement('style');
  st.textContent = `
    .ceremony-overlay {
      z-index: 680 !important;
      background: #0B1120 !important;
    }
    .ceremony-stage-box {
      background: #131C31 !important;
      border: 1.5px solid rgba(250, 204, 21, 0.45) !important;
    }
    .ceremony-top-close {
      position: absolute; top: 14px; right: 14px;
      width: 34px; height: 34px; border-radius: 50%;
      border: 1px solid rgba(255,255,255,0.18);
      background: rgba(255,255,255,0.10); color: #F8FAFC;
      display: inline-flex; align-items: center; justify-content: center;
      cursor: pointer; z-index: 5;
    }
  `;
  document.head.appendChild(st);

  if (typeof window.openWeeklyCeremonyModal === 'function' && !window.openWeeklyCeremonyModal.__qaTop3Fixed) {
    const origOpen = window.openWeeklyCeremonyModal;
    window.openWeeklyCeremonyModal = function (ceremonyObj, isPreview) {
      if (ceremonyObj && (!Array.isArray(ceremonyObj.podium) || ceremonyObj.podium.length === 0)) {
        ceremonyObj.podium = [{
          rank: 1,
          userName: (typeof myUser !== 'undefined' && myUser && myUser.name) ? myUser.name : '나',
          weeklyXp: ceremonyObj.myWeeklyXp || 0,
          isMe: true
        }];
      }
      const res = origOpen.apply(this, arguments);
      const overlay = document.getElementById('weeklyCeremonyOverlay');
      const stageBox = overlay ? overlay.querySelector('.ceremony-stage-box') : null;
      if (overlay && !overlay.dataset.qaBgClose) {
        overlay.dataset.qaBgClose = '1';
        overlay.addEventListener('click', function (e) {
          if (e.target === overlay && typeof window.finishWeeklyCeremonyModal === 'function') {
            window.finishWeeklyCeremonyModal();
          }
        });
      }
      if (stageBox && !stageBox.querySelector('.ceremony-top-close')) {
        const xBtn = document.createElement('button');
        xBtn.type = 'button';
        xBtn.className = 'ceremony-top-close';
        xBtn.setAttribute('aria-label', '닫기');
        xBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        xBtn.onclick = function () {
          if (typeof window.finishWeeklyCeremonyModal === 'function') window.finishWeeklyCeremonyModal();
        };
        stageBox.appendChild(xBtn);
      }
      if (isPreview) {
        ['cerPodium1', 'cerPodium2', 'cerPodium3', 'cerMyResultBox'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.classList.add('reveal');
        });
      }
      return res;
    };
    window.openWeeklyCeremonyModal.__qaTop3Fixed = true;
  }
})();
