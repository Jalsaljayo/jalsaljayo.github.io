// ============================================================================
// 메이드보카 (MadeVoca) 일체형 코스튬 & 배경 전용 2.5D 스튜디오 뷰어 (avatar-25d-studio.js v2)
// - [단일 베이킹 일체형 코스튬({theme}_costume.webp)] + [테마 배경] + [11종 감정 표정] 무결점 렌더링
// - 드래그 입체 패럴랙스 시차 + 모찌 젤리 바운스 + 부위별 스마트 프레이밍(코스튬/배경/표정)
// ============================================================================
(function () {
  'use strict';

  function inject25DStudioStyleOnce() {
    if (document.getElementById('mv25DStudioStyleV2')) return;
    const st = document.createElement('style');
    st.id = 'mv25DStudioStyleV2';
    st.textContent = `
      .mv-25d-root {
        position: relative; width: 100%; height: 100%;
        overflow: hidden; touch-action: none; user-select: none;
        perspective: 980px;
        display: flex; align-items: center; justify-content: center;
      }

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
          radial-gradient(circle at 50% 44%, rgba(255,253,248,0) 42%, rgba(244,239,228,0.44) 100%),
          linear-gradient(180deg, rgba(255,253,249,0.20) 0%, rgba(255,253,249,0) 24%, rgba(235,228,214,0.42) 100%);
      }

      .mv-25d-camera-rig {
        position: relative; z-index: 2;
        width: 310px; height: 410px;
        display: flex; align-items: center; justify-content: center;
        transform-style: preserve-3d;
        will-change: transform;
      }

      .mv-25d-tilt-card {
        position: relative; width: 100%; height: 100%;
        transform-style: preserve-3d;
        will-change: transform;
      }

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
        filter: drop-shadow(0 10px 20px rgba(25, 31, 40, 0.13));
      }
      .mv-25d-svg-plane.drop-acc {
        filter: drop-shadow(0 4px 8px rgba(25, 31, 40, 0.11));
      }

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

  const CAM_PRESETS_25D = {
    FULL: { scale: 1.03, panY: 6 },   // 일체형 코스튬 전신 뷰
    BG:   { scale: 0.92, panY: 14 },  // 배경 감상 와이드 뷰
    HEAD: { scale: 1.52, panY: 78 }   // 표정 선택 얼굴 클로즈업 뷰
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
          <div class="mv-25d-pedestal-wrap" id="mv25dPedestal">
            <div class="mv-25d-pedestal-oak"></div>
            <div class="mv-25d-pedestal-ceramic"></div>
            <div class="mv-25d-contact-shadow" id="mv25dShadow"></div>
          </div>

          <div class="mv-25d-mascot-bounce" id="mv25dBounceWrap">
            <svg class="mv-25d-svg-plane drop-soft" id="mv25dPlaneMain" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
            <svg class="mv-25d-svg-plane" id="mv25dPlaneHead" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
            <svg class="mv-25d-svg-plane drop-acc" id="mv25dPlaneFront" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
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
    const planeMain = root.querySelector('#mv25dPlaneMain');
    const planeHead = root.querySelector('#mv25dPlaneHead');
    const planeFront = root.querySelector('#mv25dPlaneFront');
    const glintEl = root.querySelector('#mv25dGlint');
    const fxCanvas = root.querySelector('#mv25dFxCanvas');
    const fctx = fxCanvas.getContext('2d');

    let disposed = false;
    let rafId = null;

    const ambientMotes = [];
    const burstSparks = [];
    for (let i = 0; i < 22; i++) {
      ambientMotes.push({
        xPct: Math.random(),
        yPct: Math.random(),
        r: 1.2 + Math.random() * 2.1,
        vy: -(0.12 + Math.random() * 0.24),
        vx: (Math.random() - 0.5) * 0.15,
        alpha: 0.22 + Math.random() * 0.42,
        color: i % 3 === 0 ? '#3B82A6' : '#F59E0B'
      });
    }

    const state = {
      equipped: { ...(initialEquipped || {}) },
      lookAtMe: true,
      hideClothes: false,
      isDragging: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      targetTiltX: 0,
      targetTiltY: 0,
      curTiltX: 0,
      curTiltY: 0,
      velTiltX: 0,
      velTiltY: 0,
      camTargetScale: CAM_PRESETS_25D.FULL.scale,
      camTargetPanY: CAM_PRESETS_25D.FULL.panY,
      userPinchScale: 0,
      camCurScale: 0.95,
      camCurPanY: CAM_PRESETS_25D.FULL.panY,
      pinchDist: 0,
      bounceStartAt: 0,
      happyTempUntil: 0
    };

    function resizeViewport() {
      if (disposed || !containerEl) return;
      const w = Math.max(240, containerEl.clientWidth || 360);
      const h = Math.max(240, containerEl.clientHeight || 400);
      fxCanvas.width = w;
      fxCanvas.height = h;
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
        const spd = 1.0 + Math.random() * 3.2;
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
          x: x + (Math.random() - 0.5) * 22,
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
    // 일체형 코스튬 + 배경 + 표정 렌더링
    // ------------------------------------------------------------------------
    function renderArtworkPlanes() {
      if (!eng) return;
      const eq = state.equipped || {};
      const showWearables = !state.hideClothes;

      let exprKey = (eq.expr && eng.EXPR_MAP[eq.expr]) ? eq.expr : 'expr_default';
      if (performance.now() < state.happyTempUntil) {
        exprKey = (exprKey === 'expr_happy') ? 'expr_love' : 'expr_happy';
      }

      const bgId = showWearables ? (eq.bg || '') : '';
      if (bgId && eng.CATALOG_MAP[bgId]) {
        bgPlane.style.backgroundImage = `url("${eng.getAssetUrl(bgId)}")`;
        bgPlane.classList.add('has-bg');
      } else {
        bgPlane.classList.remove('has-bg');
      }

      const themeKey = showWearables && typeof eng.resolveEquippedThemeKey === 'function'
        ? eng.resolveEquippedThemeKey(eq)
        : '';

      if (!themeKey) {
        // 순수 기본 마스코트 (+ 감정 표정)
        planeMain.innerHTML = `<image href="${eng.getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660"/>`;
        planeHead.innerHTML = '';
        planeFront.innerHTML = '';
      } else if (exprKey === 'expr_default') {
        // 단일 베이킹 일체형 코스튬 원본 출력 (무결점 원화 품질!)
        planeMain.innerHTML = `<image href="${eng.getAssetUrl(themeKey + '_costume')}" x="-17.65" y="-186.18" width="635.29" height="847.35" preserveAspectRatio="none"/>`;
        planeHead.innerHTML = '';
        planeFront.innerHTML = '';
      } else {
        // 일체형 코스튬 착용 상태에서 다른 표정(윙크/하트눈 등) 선택 시 매끄럽게 표정 결합!
        const sw = eng.renderOutfitSandwichLayers(`${themeKey}_outfit`, exprKey);
        planeMain.innerHTML = sw.bodySvg;
        planeHead.innerHTML = sw.headSvg + sw.frontCollarSvg;
        planeFront.innerHTML =
          eng.renderPartImageLayer(`${themeKey}_face`) +
          eng.renderPartImageLayer(`${themeKey}_hat`) +
          eng.renderPartImageLayer(`${themeKey}_hand`);
      }
    }

    // ------------------------------------------------------------------------
    // 포인터 인터랙션 (드래그 2.5D 시차 + 핀치 줌 + 터치 리액션)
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
      state.happyTempUntil = performance.now() + 1150;
      if (kind === 'SPIN') {
        state.velTiltX = 0.24;
      }
      renderArtworkPlanes();
      setTimeout(() => {
        if (!disposed && performance.now() >= state.happyTempUntil - 20) {
          renderArtworkPlanes();
        }
      }, 1180);
    }

    let prevNow = performance.now();
    function tick(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, (now - prevNow) / 1000);
      prevNow = now;
      const sec = now * 0.001;

      const stiffness = state.isDragging ? 26 : 15;
      const damping = state.isDragging ? 0.72 : 0.82;
      state.velTiltX = (state.velTiltX + (state.targetTiltX - state.curTiltX) * stiffness * dt) * damping;
      state.velTiltY = (state.velTiltY + (state.targetTiltY - state.curTiltY) * stiffness * dt) * damping;
      state.curTiltX += state.velTiltX;
      state.curTiltY += state.velTiltY;

      const idleX = state.isDragging ? 0 : Math.sin(sec * 1.35) * 0.04;
      const idleY = state.isDragging ? 0 : Math.cos(sec * 1.05) * 0.028;
      const tx = state.curTiltX + idleX;
      const ty = state.curTiltY + idleY;

      const fitRatio = Number(camRig.dataset.fitRatio) || 1;
      const desiredScale = Math.max(0.72, Math.min(2.15, (state.camTargetScale + state.userPinchScale) * fitRatio));
      state.camCurScale += (desiredScale - state.camCurScale) * Math.min(1, dt * 8.5);
      state.camCurPanY += (state.camTargetPanY - state.camCurPanY) * Math.min(1, dt * 8.5);

      camRig.style.transform = `translate3d(0px, ${state.camCurPanY.toFixed(2)}px, 0px) scale(${state.camCurScale.toFixed(4)})`;

      const rotYDeg = (tx * 16.5).toFixed(2);
      const rotXDeg = (-ty * 10.5).toFixed(2);
      tiltCard.style.transform = `rotateX(${rotXDeg}deg) rotateY(${rotYDeg}deg)`;

      bgPlane.style.transform = `translate3d(${(-tx * 18).toFixed(1)}px, ${(-ty * 12).toFixed(1)}px, 0px) scale(1.08)`;
      pedestal.style.transform = `translate3d(calc(-50% + ${(tx * 4).toFixed(1)}px), ${(ty * 3).toFixed(1)}px, 0px)`;
      shadowEl.style.transform = `translate3d(calc(-50% + ${(-tx * 8).toFixed(1)}px), 0px, 0px) scale(${(1 - Math.abs(tx) * 0.06).toFixed(3)})`;

      const gazeFactor = state.lookAtMe ? 0.6 : 1.0;
      planeMain.style.transform = `translate3d(${(tx * 10 * gazeFactor).toFixed(1)}px, ${(ty * 6 * gazeFactor).toFixed(1)}px, 14px)`;
      planeHead.style.transform = `translate3d(${(tx * 13 * gazeFactor).toFixed(1)}px, ${(ty * 8 * gazeFactor).toFixed(1)}px, 20px)`;
      planeFront.style.transform = `translate3d(${(tx * 18 * gazeFactor).toFixed(1)}px, ${(ty * 10 * gazeFactor).toFixed(1)}px, 28px)`;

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
