// ============================================================================
// 메이드보카 (MadeVoca) 풀스크린 2.5D 원화 인터랙티브 스튜디오 엔진 (avatar-25d-studio.js)
// - 직접 제작한 초고화질 2D 원화(.webp) 100% 보존 + 다층 Z-Depth 홀로그램 패럴랙스(Parallax)
// - 부위별 스마트 카메라 자동 줌인(전신 1.0x / 의상 1.15x / 얼굴·모자 클로즈업 1.56x) + 핀치 줌
// - 트릭컬·블루아카 스타일 쫀득한 모찌 스쿼시&스트레치 탄성 바운스 & 60fps 스파클 파티클
// ============================================================================
(function () {
  'use strict';

  function inject25DStudioStyleOnce() {
    if (document.getElementById('mv25DStudioStyle')) return;
    const st = document.createElement('style');
    st.id = 'mv25DStudioStyle';
    st.textContent = `
      .mv-25d-root {
        position: relative; width: 100%; height: 100%;
        overflow: hidden; touch-action: none; user-select: none;
        perspective: 980px;
        display: flex; align-items: center; justify-content: center;
      }

      /* 배경 갤러리 레이어 (테마 배경 장착 시 부드러운 액자·공간 시차 연출) */
      .mv-25d-bg-plane {
        position: absolute; inset: -7%;
        background-size: cover; background-position: center 58%;
        opacity: 0; transition: opacity 0.35s ease, background-image 0.25s ease;
        filter: saturate(1.04);
        will-change: transform, opacity;
        pointer-events: none; z-index: 0;
      }
      .mv-25d-bg-plane.has-bg { opacity: 1; }
      .mv-25d-bg-vignette {
        position: absolute; inset: 0; pointer-events: none; z-index: 1;
        background:
          radial-gradient(circle at 50% 44%, rgba(255,253,248,0) 42%, rgba(244,239,228,0.46) 100%),
          linear-gradient(180deg, rgba(255,253,249,0.22) 0%, rgba(255,253,249,0) 24%, rgba(235,228,214,0.45) 100%);
      }

      /* 스마트 카메라 줌 & 팬 컨테이너 */
      .mv-25d-camera-rig {
        position: relative; z-index: 2;
        width: 310px; height: 410px;
        display: flex; align-items: center; justify-content: center;
        transform-style: preserve-3d;
        will-change: transform;
      }

      /* 2.5D 틸트 카드 스테이지 */
      .mv-25d-tilt-card {
        position: relative; width: 100%; height: 100%;
        transform-style: preserve-3d;
        will-change: transform;
      }

      /* 햇살 서재 원목·세라믹 입체 피팅 단상 */
      .mv-25d-pedestal-wrap {
        position: absolute; left: 50%; bottom: 18px;
        width: 228px; height: 54px;
        transform: translateX(-50%);
        pointer-events: none;
        will-change: transform;
      }
      .mv-25d-pedestal-oak {
        position: absolute; left: 0; right: 0; bottom: 0; height: 42px;
        border-radius: 50%;
        background: linear-gradient(180deg, #D5BC96 0%, #B49367 58%, #87673E 100%);
        border: 1.8px solid #FDE68A;
        box-shadow: 0 12px 26px rgba(68, 44, 18, 0.22);
      }
      .mv-25d-pedestal-ceramic {
        position: absolute; left: 9px; right: 9px; bottom: 9px; height: 38px;
        border-radius: 50%;
        background: radial-gradient(circle at 50% 38%, #FFFFFF 0%, #FAF6EE 72%, #EAE2D3 100%);
        box-shadow: inset 0 0 0 2.4px #3B82A6, 0 2px 6px rgba(25, 31, 40, 0.08);
      }
      .mv-25d-contact-shadow {
        position: absolute; left: 50%; bottom: 20px;
        width: 142px; height: 22px; border-radius: 50%;
        transform: translateX(-50%);
        background: radial-gradient(ellipse at center, rgba(25, 31, 40, 0.24) 0%, rgba(25, 31, 40, 0.08) 58%, transparent 100%);
        will-change: transform;
      }

      /* 다층 원화 SVG 레이어 공통 (동일 뷰박스 0 -185 600 845 로 1픽셀 오차 없이 겹침) */
      .mv-25d-mascot-bounce {
        position: absolute; inset: 0;
        transform-origin: 50% 84%;
        will-change: transform;
      }
      .mv-25d-svg-plane {
        position: absolute; left: 50%; top: 47%;
        width: 284px; height: 400px;
        margin-left: -142px; margin-top: -200px;
        overflow: visible; pointer-events: none;
        will-change: transform;
      }
      .mv-25d-svg-plane.drop-soft {
        filter: drop-shadow(0 10px 18px rgba(25, 31, 40, 0.11));
      }
      .mv-25d-svg-plane.drop-acc {
        filter: drop-shadow(0 4px 8px rgba(25, 31, 40, 0.12));
      }

      /* 기울기에 반응하는 은은한 홀로그램 광택 빔 */
      .mv-25d-holo-glint {
        position: absolute; inset: 0; z-index: 3; pointer-events: none;
        background: radial-gradient(circle at var(--glint-x, 50%) var(--glint-y, 35%), rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 54%);
        mix-blend-mode: soft-light;
        opacity: 0; transition: opacity 0.25s ease;
      }
      .mv-25d-root.tilting .mv-25d-holo-glint { opacity: 1; }

      .mv-25d-fx-canvas {
        position: absolute; inset: 0; width: 100%; height: 100%;
        pointer-events: none; z-index: 4;
      }
    `;
    document.head.appendChild(st);
  }

  // 부위별 카메라 줌·프레이밍 프리셋 (전신 / 의상 / 얼굴·모자 클로즈업)
  const CAM_PRESETS_25D = {
    FULL:   { scale: 1.00, panY: 8 },
    OUTFIT: { scale: 1.15, panY: -12 },
    HEAD:   { scale: 1.56, panY: 82 }
  };

  async function mountStudioScene(containerEl, initialEquipped) {
    if (!containerEl) return null;
    inject25DStudioStyleOnce();
    const eng = window.MadeVocaAvatar;
    if (eng && typeof eng.injectStyles === 'function') eng.injectStyles();

    containerEl.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'mv-25d-root';
    root.innerHTML = `
      <div class="mv-25d-bg-plane" id="mv25dBgPlane"></div>
      <div class="mv-25d-bg-vignette"></div>

      <div class="mv-25d-camera-rig" id="mv25dCameraRig">
        <div class="mv-25d-tilt-card" id="mv25dTiltCard">
          <!-- 단상 레이어 (Z-Depth 1) -->
          <div class="mv-25d-pedestal-wrap" id="mv25dPedestal">
            <div class="mv-25d-pedestal-oak"></div>
            <div class="mv-25d-pedestal-ceramic"></div>
            <div class="mv-25d-contact-shadow" id="mv25dShadow"></div>
          </div>

          <!-- 마스코트 숨쉬기 + 모찌 바운스 컨테이너 -->
          <div class="mv-25d-mascot-bounce" id="mv25dBounceWrap">
            <!-- Plane A: 의상 본체 / 맨몸 베이스 -->
            <svg class="mv-25d-svg-plane drop-soft" id="mv25dPlaneBody" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
            <!-- Plane B: 마스코트 얼굴 & 11종 표정 + 샌드위치 앞깃 -->
            <svg class="mv-25d-svg-plane" id="mv25dPlaneHead" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
            <!-- Plane C: 얼굴 악세서리 & 모자 (전면 입체 시차) -->
            <svg class="mv-25d-svg-plane drop-acc" id="mv25dPlaneHeadgear" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
            <!-- Plane D: 손소품 / 마법 무기 (최전면 부유 시차) -->
            <svg class="mv-25d-svg-plane drop-acc" id="mv25dPlaneHand" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
          </div>
        </div>
      </div>

      <div class="mv-25d-holo-glint" id="mv25dGlint"></div>
      <canvas class="mv-25d-fx-canvas" id="mv25dFxCanvas"></canvas>
    `;
    containerEl.appendChild(root);

    const bgPlane = root.querySelector('#mv25dBgPlane');
    const camRig = root.querySelector('#mv25dCameraRig');
    const tiltCard = root.querySelector('#mv25dTiltCard');
    const pedestal = root.querySelector('#mv25dPedestal');
    const shadowEl = root.querySelector('#mv25dShadow');
    const bounceWrap = root.querySelector('#mv25dBounceWrap');
    const planeBody = root.querySelector('#mv25dPlaneBody');
    const planeHead = root.querySelector('#mv25dPlaneHead');
    const planeHeadgear = root.querySelector('#mv25dPlaneHeadgear');
    const planeHand = root.querySelector('#mv25dPlaneHand');
    const glintEl = root.querySelector('#mv25dGlint');
    const fxCanvas = root.querySelector('#mv25dFxCanvas');
    const fctx = fxCanvas.getContext('2d');

    let disposed = false;
    let rafId = null;

    // 햇살 먼지 입자 + 터치 스파클/음표 파티클
    const ambientMotes = [];
    const burstSparks = [];
    for (let i = 0; i < 24; i++) {
      ambientMotes.push({
        xPct: Math.random(),
        yPct: Math.random(),
        r: 1.2 + Math.random() * 2.2,
        vy: -(0.12 + Math.random() * 0.25),
        vx: (Math.random() - 0.5) * 0.16,
        alpha: 0.22 + Math.random() * 0.45,
        color: i % 3 === 0 ? '#3B82A6' : '#F59E0B'
      });
    }

    // 스프링 물리 상태 (기울기 tiltX/Y + 카메라 scale/panY + 모찌 젤리 바운스)
    const state = {
      equipped: { ...(initialEquipped || {}) },
      lookAtMe: true,
      hideClothes: false,
      isDragging: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      targetTiltX: 0, // 좌우 정규화 기울기 (-1.2 .. +1.2)
      targetTiltY: 0, // 상하 정규화 기울기 (-1.0 .. +1.0)
      curTiltX: 0,
      curTiltY: 0,
      velTiltX: 0,
      velTiltY: 0,
      camTargetScale: CAM_PRESETS_25D.FULL.scale,
      camTargetPanY: CAM_PRESETS_25D.FULL.panY,
      userPinchScale: 0,
      camCurScale: 0.94,
      camCurPanY: CAM_PRESETS_25D.FULL.panY,
      pinchDist: 0,
      bounceStartAt: 0,
      bounceKind: 'EQUIP',
      happyTempUntil: 0
    };

    function resizeViewport() {
      if (disposed || !containerEl) return;
      const w = Math.max(240, containerEl.clientWidth || 360);
      const h = Math.max(240, containerEl.clientHeight || 400);
      fxCanvas.width = w;
      fxCanvas.height = h;
      // 화면 높이에 맞춰 기본 피규어 스케일 자동 보정
      const fitRatio = Math.min(1.06, Math.max(0.76, h / 425));
      camRig.dataset.fitRatio = String(fitRatio);
    }
    resizeViewport();
    const resizeObs = (typeof ResizeObserver !== 'undefined')
      ? new ResizeObserver(() => resizeViewport())
      : null;
    if (resizeObs) resizeObs.observe(containerEl);

    function spawnSparkles(x, y, count, withEmote) {
      const cols = ['#3B82A6', '#F59E0B', '#38BDF8', '#FBBF24', '#FB7185'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.0 + Math.random() * 3.4;
        burstSparks.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 16,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.1,
          size: 3.5 + Math.random() * 4.5,
          alpha: 1,
          rot: Math.random() * Math.PI,
          color: cols[i % cols.length],
          glyph: null
        });
      }
      if (withEmote) {
        const glyphs = ['♪', '♡', '✦'];
        burstSparks.push({
          x: x + (Math.random() - 0.5) * 24,
          y: y - 18,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -1.6,
          size: 16,
          alpha: 1,
          rot: 0,
          color: '#F43F5E',
          glyph: glyphs[Math.floor(Math.random() * glyphs.length)]
        });
      }
    }

    // ------------------------------------------------------------------------
    // 고화질 원화 레이어 렌더링
    // ------------------------------------------------------------------------
    function renderArtworkPlanes() {
      if (!eng) return;
      const eq = state.equipped || {};
      const showWearables = !state.hideClothes;

      let exprKey = (eq.expr && eng.EXPR_MAP[eq.expr]) ? eq.expr : 'expr_default';
      if (performance.now() < state.happyTempUntil) {
        exprKey = (exprKey === 'expr_happy') ? 'expr_love' : 'expr_happy';
      }

      const outfitId = showWearables ? (eq.outfit || '') : '';
      const hatId = showWearables ? (eq.hat || '') : '';
      const faceId = showWearables ? (eq.face || '') : '';
      const handId = showWearables ? (eq.hand || '') : '';
      const bgId = showWearables ? (eq.bg || '') : '';

      // 1) 배경 갤러리 월
      if (bgId && eng.CATALOG_MAP[bgId]) {
        bgPlane.style.backgroundImage = `url("${eng.getAssetUrl(bgId)}")`;
        bgPlane.classList.add('has-bg');
      } else {
        bgPlane.classList.remove('has-bg');
      }

      // 2) 3중 샌드위치 의상 & 얼굴 레이어 분리 배치
      const sw = eng.renderOutfitSandwichLayers(outfitId, exprKey);
      planeBody.innerHTML = sw.bodySvg;
      planeHead.innerHTML = sw.headSvg + sw.frontCollarSvg;

      // 3) 전면 얼굴장식 + 모자 레이어
      planeHeadgear.innerHTML =
        eng.renderPartImageLayer(faceId) +
        eng.renderPartImageLayer(hatId);

      // 4) 최전면 손소품 레이어
      planeHand.innerHTML = eng.renderPartImageLayer(handId);
    }

    // ------------------------------------------------------------------------
    // 터치 드래그 2.5D 패럴랙스 & 두 손가락 핀치 줌 인터랙션
    // ------------------------------------------------------------------------
    const activePts = new Map();
    let downRecord = null;

    root.addEventListener('pointerdown', (e) => {
      activePts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (root.setPointerCapture) {
        try { root.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (activePts.size === 1) {
        state.isDragging = true;
        state.startX = e.clientX;
        state.startY = e.clientY;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        root.classList.add('tilting');
        downRecord = { x: e.clientX, y: e.clientY, t: performance.now() };
      } else if (activePts.size === 2) {
        const pts = Array.from(activePts.values());
        state.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    });

    root.addEventListener('pointermove', (e) => {
      if (!activePts.has(e.pointerId)) return;
      activePts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const rect = root.getBoundingClientRect();

      if (activePts.size === 2) {
        const pts = Array.from(activePts.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (state.pinchDist > 12) {
          const delta = (d - state.pinchDist) * 0.0045;
          state.userPinchScale = Math.max(-0.28, Math.min(0.65, state.userPinchScale + delta));
        }
        state.pinchDist = d;
        return;
      }

      if (state.isDragging && activePts.size === 1) {
        const dxTotal = (e.clientX - state.startX) / Math.max(120, rect.width * 0.42);
        const dyTotal = (e.clientY - state.startY) / Math.max(120, rect.height * 0.42);
        state.targetTiltX = Math.max(-1.15, Math.min(1.15, dxTotal));
        state.targetTiltY = Math.max(-0.85, Math.min(0.85, dyTotal));

        const stepMove = Math.hypot(e.clientX - state.lastX, e.clientY - state.lastY);
        state.lastX = e.clientX;
        state.lastY = e.clientY;

        glintEl.style.setProperty('--glint-x', `${Math.round(((e.clientX - rect.left) / rect.width) * 100)}%`);
        glintEl.style.setProperty('--glint-y', `${Math.round(((e.clientY - rect.top) / rect.height) * 100)}%`);

        if (stepMove > 3.5) {
          spawnSparkles(e.clientX - rect.left, e.clientY - rect.top, 1, false);
        }
      }
    });

    const finishPointer = (e) => {
      if (activePts.has(e.pointerId)) activePts.delete(e.pointerId);
      if (activePts.size === 0) {
        state.isDragging = false;
        // 손을 떼면 쫀득한 스프링 탄성으로 정면 복귀!
        state.targetTiltX = 0;
        state.targetTiltY = 0;
        root.classList.remove('tilting');

        if (downRecord) {
          const moved = Math.hypot(e.clientX - downRecord.x, e.clientY - downRecord.y);
          const elapsed = performance.now() - downRecord.t;
          if (moved < 9 && elapsed < 300) {
            const rect = root.getBoundingClientRect();
            triggerReaction('HAPPY');
            spawnSparkles(e.clientX - rect.left, e.clientY - rect.top, 11, true);
            if (typeof window.triggerHaptic === 'function') window.triggerHaptic(12);
          }
          downRecord = null;
        }
      }
    };
    root.addEventListener('pointerup', finishPointer);
    root.addEventListener('pointercancel', finishPointer);

    root.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.userPinchScale = Math.max(-0.28, Math.min(0.65, state.userPinchScale - e.deltaY * 0.0012));
    }, { passive: false });

    // ------------------------------------------------------------------------
    // 외부 제어 인터페이스 (기존 3D 스튜디오 API 100% 호환)
    // ------------------------------------------------------------------------
    function updateEquipped(nextEquipped, opts) {
      const o = opts || {};
      state.equipped = { ...(nextEquipped || {}) };
      renderArtworkPlanes();
      if (o.celebrate) {
        triggerReaction('EQUIP');
        const w = fxCanvas.width || 340;
        const h = fxCanvas.height || 360;
        spawnSparkles(w * 0.5, h * 0.46, 14, true);
      }
    }

    function setCameraFocus(mode) {
      const preset = CAM_PRESETS_25D[mode] || CAM_PRESETS_25D.FULL;
      state.camTargetScale = preset.scale;
      state.camTargetPanY = preset.panY;
      state.userPinchScale = 0;
    }

    function triggerReaction(kind) {
      state.bounceStartAt = performance.now();
      state.bounceKind = kind || 'EQUIP';
      state.happyTempUntil = performance.now() + 1150;
      if (kind === 'SPIN') {
        // 랜덤 코디 시 경쾌한 좌우 카드 플립 스웨이를 줌!
        state.velTiltX = 0.26;
      }
      renderArtworkPlanes();
      setTimeout(() => {
        if (!disposed && performance.now() >= state.happyTempUntil - 20) {
          renderArtworkPlanes();
        }
      }, 1180);
    }

    // ------------------------------------------------------------------------
    // 60fps 스프링 패럴랙스 · 모찌 바운스 · 파티클 렌더 루프
    // ------------------------------------------------------------------------
    let prevNow = performance.now();
    function tick(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, (now - prevNow) / 1000);
      prevNow = now;
      const sec = now * 0.001;

      // 1) 2.5D 기울기 감쇠 스프링 물리 (쫀득한 잔진동 복귀감)
      const stiffness = state.isDragging ? 26 : 15;
      const damping = state.isDragging ? 0.72 : 0.82;
      state.velTiltX = (state.velTiltX + (state.targetTiltX - state.curTiltX) * stiffness * dt) * damping;
      state.velTiltY = (state.velTiltY + (state.targetTiltY - state.curTiltY) * stiffness * dt) * damping;
      state.curTiltX += state.velTiltX;
      state.curTiltY += state.velTiltY;

      // 평소 가만히 있을 때도 살아 숨 쉬는 미세한 아이들 스웨이
      const idleX = state.isDragging ? 0 : Math.sin(sec * 1.35) * 0.045;
      const idleY = state.isDragging ? 0 : Math.cos(sec * 1.05) * 0.03;
      const tx = state.curTiltX + idleX;
      const ty = state.curTiltY + idleY;

      // 2) 스마트 카메라 줌 & 팬 부드러운 보간
      const fitRatio = Number(camRig.dataset.fitRatio) || 1;
      const desiredScale = Math.max(0.72, Math.min(2.15, (state.camTargetScale + state.userPinchScale) * fitRatio));
      state.camCurScale += (desiredScale - state.camCurScale) * Math.min(1, dt * 8.5);
      state.camCurPanY += (state.camTargetPanY - state.camCurPanY) * Math.min(1, dt * 8.5);

      camRig.style.transform = `translate3d(0px, ${state.camCurPanY.toFixed(2)}px, 0px) scale(${state.camCurScale.toFixed(4)})`;

      // 3) 카드 전체 3D 회전각 + 다층 Z-Depth 시차 오프셋 적용
      const rotYDeg = (tx * 17.5).toFixed(2);
      const rotXDeg = (-ty * 11.0).toFixed(2);
      tiltCard.style.transform = `rotateX(${rotXDeg}deg) rotateY(${rotYDeg}deg)`;

      // 배경은 반대 방향으로 깊게 패럴랙스 이동
      bgPlane.style.transform = `translate3d(${(-tx * 18).toFixed(1)}px, ${(-ty * 12).toFixed(1)}px, 0px) scale(1.08)`;
      pedestal.style.transform = `translate3d(calc(-50% + ${(tx * 4).toFixed(1)}px), ${(ty * 3).toFixed(1)}px, 0px)`;
      shadowEl.style.transform = `translate3d(calc(-50% + ${(-tx * 8).toFixed(1)}px), 0px, 0px) scale(${(1 - Math.abs(tx) * 0.06).toFixed(3)})`;

      // 나를 보기(시선 추적) ON 일 때 얼굴·눈 레이어가 정면 시선을 유지하도록 미세 보정
      const gazeFactor = state.lookAtMe ? 0.55 : 1.0;
      planeBody.style.transform = `translate3d(${(tx * 6).toFixed(1)}px, ${(ty * 4).toFixed(1)}px, 8px)`;
      planeHead.style.transform = `translate3d(${(tx * 11 * gazeFactor).toFixed(1)}px, ${(ty * 7 * gazeFactor).toFixed(1)}px, 16px)`;
      planeHeadgear.style.transform = `translate3d(${(tx * 16 * gazeFactor).toFixed(1)}px, ${(ty * 10 * gazeFactor).toFixed(1)}px, 26px)`;
      planeHand.style.transform = `translate3d(${(tx * 24).toFixed(1)}px, ${(ty * 13).toFixed(1)}px, 38px)`;

      // 4) 모찌 스쿼시 & 스트레치 탄성 바운스 + 평소 숨쉬기 모션
      const breathY = Math.sin(sec * 2.3) * -4.2;
      const breathSX = 1 - Math.sin(sec * 2.3) * 0.009;
      const breathSY = 1 + Math.sin(sec * 2.3) * 0.012;

      let jellySX = 1;
      let jellySY = 1;
      let jumpY = 0;
      const elapsedBounce = (now - state.bounceStartAt) / 1000;
      if (state.bounceStartAt > 0 && elapsedBounce >= 0 && elapsedBounce < 0.62) {
        const p = elapsedBounce / 0.62;
        const wave = Math.sin(p * Math.PI * 2.5) * Math.exp(-p * 3.8);
        jellySX = 1 + wave * 0.085;
        jellySY = 1 - wave * 0.085;
        jumpY = -Math.sin(p * Math.PI) * 16;
      }

      bounceWrap.style.transform = `translate3d(0px, ${(breathY + jumpY).toFixed(2)}px, 0px) scale(${(breathSX * jellySX).toFixed(4)}, ${(breathSY * jellySY).toFixed(4)})`;

      // 5) 햇살 먼지 & 터치 스파클 캔버스 렌더링
      const cw = fxCanvas.width;
      const ch = fxCanvas.height;
      fctx.clearRect(0, 0, cw, ch);

      for (let i = 0; i < ambientMotes.length; i++) {
        const m = ambientMotes[i];
        m.yPct += m.vy / ch;
        m.xPct += m.vx / cw;
        if (m.yPct < -0.04) { m.yPct = 1.04; m.xPct = Math.random(); }
        if (m.xPct < -0.04) m.xPct = 1.04;
        if (m.xPct > 1.04) m.xPct = -0.04;

        fctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(sec * 2 + i));
        fctx.fillStyle = m.color;
        fctx.beginPath();
        fctx.arc(m.xPct * cw - tx * 10, m.yPct * ch - ty * 6, m.r, 0, Math.PI * 2);
        fctx.fill();
      }

      for (let j = burstSparks.length - 1; j >= 0; j--) {
        const sp = burstSparks[j];
        sp.x += sp.vx;
        sp.y += sp.vy;
        if (!sp.glyph) sp.vy += 0.05;
        sp.alpha -= sp.glyph ? 0.020 : 0.028;
        sp.rot += 0.07;
        if (sp.alpha <= 0) {
          burstSparks.splice(j, 1);
          continue;
        }
        fctx.save();
        fctx.globalAlpha = sp.alpha;
        if (sp.glyph) {
          fctx.font = `900 ${sp.size}px Pretendard, sans-serif`;
          fctx.fillStyle = sp.color;
          fctx.textAlign = 'center';
          fctx.fillText(sp.glyph, sp.x, sp.y);
        } else {
          fctx.translate(sp.x, sp.y);
          fctx.rotate(sp.rot);
          fctx.fillStyle = sp.color;
          const r = sp.size;
          fctx.beginPath();
          fctx.moveTo(0, -r);
          fctx.quadraticCurveTo(0, 0, r, 0);
          fctx.quadraticCurveTo(0, 0, 0, r);
          fctx.quadraticCurveTo(0, 0, -r, 0);
          fctx.quadraticCurveTo(0, 0, 0, -r);
          fctx.fill();
        }
        fctx.restore();
      }
      fctx.globalAlpha = 1;
    }

    renderArtworkPlanes();
    rafId = requestAnimationFrame(tick);

    return {
      updateEquipped,
      setCameraFocus,
      triggerReaction,
      setLookAtMe: function (flag) {
        state.lookAtMe = Boolean(flag);
        return state.lookAtMe;
      },
      getLookAtMe: function () { return state.lookAtMe; },
      setHideClothes: function (flag) {
        state.hideClothes = Boolean(flag);
        renderArtworkPlanes();
        return state.hideClothes;
      },
      getHideClothes: function () { return state.hideClothes; },
      resetRotation: function () {
        state.targetTiltX = 0;
        state.targetTiltY = 0;
        state.velTiltX = 0.14;
        state.userPinchScale = 0;
      },
      resize: resizeViewport,
      dispose: function () {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (resizeObs) resizeObs.disconnect();
        containerEl.innerHTML = '';
      }
    };
  }

  window.MadeVoca25DStudio = {
    mountStudioScene
  };
})();
