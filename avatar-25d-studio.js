// ============================================================================
// 메이드보카 (MadeVoca) 60fps 3파츠 · 인형탈 · 바닥소품 스튜디오 엔진 (avatar-25d-studio.js v7)
// - 모자(HAT) · 의상(OUTFIT) · 소품(HAND) · 배경(BG) · 표정(HEAD) 카메라 포커스 지원
// - 인형탈(ONESIE_FACE) 착용 시 목 회전 자동 잠금(얼굴 구멍 어긋남 0%)
// - 바닥 세우기형 소품(#mvRigFloorProp) 단상 착지 진동(통! 들썩임) 물리 연동
// ============================================================================
(function () {
  'use strict';

  function inject25DStudioStyleOnce() {
    if (document.getElementById('mv25DStudioStyleV6')) return;
    const st = document.createElement('style');
    st.id = 'mv25DStudioStyleV6';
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
        will-change: transform, opacity;
        pointer-events: none; z-index: 0;
      }
      .mv-25d-bg-plane.has-bg { opacity: 1; }

      .mv-25d-bg-vignette {
        position: absolute; inset: 0; pointer-events: none; z-index: 1;
        background:
          radial-gradient(circle at 50% 44%, rgba(250,249,246,0) 46%, rgba(243,241,236,0.48) 100%),
          linear-gradient(180deg, rgba(250,249,246,0.18) 0%, rgba(250,249,246,0) 26%, rgba(243,241,236,0.45) 100%);
      }

      .mv-25d-camera-rig {
        position: relative; z-index: 2;
        width: 300px; height: 396px;
        display: flex; align-items: center; justify-content: center;
        transform-style: preserve-3d;
        will-change: transform;
      }

      .mv-25d-tilt-card {
        position: relative; width: 100%; height: 100%;
        transform-style: preserve-3d;
        will-change: transform;
      }

      /* 우측/좌측 바닥 소품까지 여유 있게 받쳐주는 와이드 세라믹 단상 */
      .mv-25d-pedestal-wrap {
        position: absolute; left: 50%; bottom: 17px;
        width: 252px; height: 50px;
        transform: translateX(-50%);
        pointer-events: none;
        will-change: transform;
      }
      .mv-25d-pedestal-base {
        position: absolute; left: 0; right: 0; bottom: 0; height: 38px;
        border-radius: 50%;
        background: linear-gradient(180deg, #FFFFFF 0%, #EFECE6 100%);
        box-shadow: 0 10px 24px rgba(25, 31, 40, 0.08), inset 0 -2px 0 rgba(25, 31, 40, 0.05);
      }
      .mv-25d-pedestal-ceramic {
        position: absolute; left: 8px; right: 8px; bottom: 7px; height: 34px;
        border-radius: 50%;
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1.6px rgba(59, 130, 166, 0.35);
      }
      .mv-25d-contact-shadow {
        position: absolute; left: 50%; bottom: 17px;
        width: 132px; height: 18px; border-radius: 50%;
        transform: translateX(-50%);
        background: radial-gradient(ellipse at center, rgba(25, 31, 40, 0.17) 0%, rgba(25, 31, 40, 0.05) 58%, transparent 100%);
        will-change: transform, opacity;
      }

      .mv-25d-svg-stage {
        position: absolute; left: 50%; top: 47%;
        width: 276px; height: 388px;
        margin-left: -138px; margin-top: -194px;
        overflow: visible; pointer-events: none;
        filter: drop-shadow(0 8px 18px rgba(25, 31, 40, 0.09));
        will-change: transform;
      }

      .mv-25d-fx-canvas {
        position: absolute; inset: 0; width: 100%; height: 100%;
        pointer-events: none; z-index: 4;
      }
    `;
    document.head.appendChild(st);
  }

  const CAM_PRESETS_25D = {
    FULL:   { scale: 1.02, panY: 6 },
    OUTFIT: { scale: 1.02, panY: 6 },
    HAND:   { scale: 0.99, panY: 8 },
    HAT:    { scale: 1.22, panY: 44 },
    HEAD:   { scale: 1.42, panY: 68 },
    BG:     { scale: 0.92, panY: 14 }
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
            <div class="mv-25d-pedestal-base"></div>
            <div class="mv-25d-pedestal-ceramic"></div>
            <div class="mv-25d-contact-shadow" id="mv25dShadow"></div>
          </div>

          <svg class="mv-25d-svg-stage" id="mv25dUnifiedStage" viewBox="0 -185 600 845" xmlns="http://www.w3.org/2000/svg"></svg>
        </div>
      </div>

      <canvas class="mv-25d-fx-canvas" id="mv25dFxCanvas"></canvas>
    `;
    containerEl.appendChild(root);

    const bgPlane = root.querySelector('#mv25dBgPlane');
    const camRig = root.querySelector('#mv25dCameraRig');
    const tiltCard = root.querySelector('#mv25dTiltCard');
    const pedestal = root.querySelector('#mv25dPedestal');
    const shadowEl = root.querySelector('#mv25dShadow');
    const svgStage = root.querySelector('#mv25dUnifiedStage');
    const fxCanvas = root.querySelector('#mv25dFxCanvas');
    const fctx = fxCanvas.getContext('2d');

    let rigRootEl = null;
    let rigTorsoEl = null;
    let rigHeadEl = null;
    let rigHandEl = null;
    let rigFloorPropEl = null;

    let disposed = false;
    let rafId = null;
    const burstSparks = [];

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
      camCurScale: 0.96,
      camCurPanY: CAM_PRESETS_25D.FULL.panY,
      pinchDist: 0,
      bounceStartAt: 0,
      happyTempUntil: 0
    };

    function resizeViewport() {
      if (disposed || !containerEl) return;
      const w = Math.max(240, containerEl.clientWidth || 360);
      const h = Math.max(220, containerEl.clientHeight || 360);
      fxCanvas.width = w;
      fxCanvas.height = h;
      const fitRatio = Math.min(1.04, Math.max(0.74, h / 410));
      camRig.dataset.fitRatio = String(fitRatio);
    }
    resizeViewport();
    const resizeObs = (typeof ResizeObserver !== 'undefined')
      ? new ResizeObserver(() => resizeViewport())
      : null;
    if (resizeObs) resizeObs.observe(containerEl);

    function spawnSparkles(x, y, count) {
      const cols = ['#3B82A6', '#FDE28A', '#7DD3FC'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 2.6;
        burstSparks.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.9,
          size: 3 + Math.random() * 3.8,
          alpha: 0.92,
          rot: Math.random() * Math.PI,
          color: cols[i % cols.length]
        });
      }
    }

    function renderRiggedCharacter() {
      if (!eng) return;
      const normEq = typeof eng.normalizeEquippedParts === 'function'
        ? eng.normalizeEquippedParts(state.equipped)
        : (state.equipped || {});
      const showWearables = !state.hideClothes;

      let exprKey = (normEq.expr && eng.EXPR_MAP[normEq.expr]) ? normEq.expr : 'expr_default';
      if (performance.now() < state.happyTempUntil) {
        exprKey = (exprKey === 'expr_happy') ? 'expr_love' : 'expr_happy';
      }

      const bgId = showWearables ? (normEq.bg || '') : '';
      if (bgId && eng.CATALOG_MAP[bgId]) {
        bgPlane.style.backgroundImage = `url("${eng.getAssetUrl(bgId)}")`;
        bgPlane.classList.add('has-bg');
      } else {
        bgPlane.classList.remove('has-bg');
      }

      const rigInput = showWearables ? normEq : {};
      if (typeof eng.renderRiggedFigureSvg === 'function') {
        svgStage.innerHTML = eng.renderRiggedFigureSvg(rigInput, exprKey, { studioIds: true });
      } else {
        svgStage.innerHTML = `<image href="${eng.getAssetUrl(exprKey)}" x="0" y="0" width="600" height="660"/>`;
      }

      rigRootEl = svgStage.querySelector('#mvRigRoot');
      rigTorsoEl = svgStage.querySelector('#mvRigTorso');
      rigHeadEl = svgStage.querySelector('#mvRigHead');
      rigHandEl = svgStage.querySelector('#mvRigHand');
      rigFloorPropEl = svgStage.querySelector('#mvRigFloorProp');
    }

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
          state.userPinchScale = Math.max(-0.26, Math.min(0.60, state.userPinchScale + delta));
        }
        state.pinchDist = d;
        return;
      }

      if (state.isDragging && activePts.size === 1) {
        const dxTotal = (e.clientX - state.startX) / Math.max(120, rect.width * 0.42);
        const dyTotal = (e.clientY - state.startY) / Math.max(120, rect.height * 0.42);
        state.targetTiltX = Math.max(-1.0, Math.min(1.0, dxTotal));
        state.targetTiltY = Math.max(-0.75, Math.min(0.75, dyTotal));

        const stepMove = Math.hypot(e.clientX - state.lastX, e.clientY - state.lastY);
        state.lastX = e.clientX;
        state.lastY = e.clientY;

        if (stepMove > 6) {
          spawnSparkles(e.clientX - rect.left, e.clientY - rect.top, 1);
        }
      }
    });

    const finishPointer = (e) => {
      if (activePts.has(e.pointerId)) activePts.delete(e.pointerId);
      if (activePts.size === 0) {
        state.isDragging = false;
        state.targetTiltX = 0;
        state.targetTiltY = 0;

        if (downRecord) {
          const moved = Math.hypot(e.clientX - downRecord.x, e.clientY - downRecord.y);
          const elapsed = performance.now() - downRecord.t;
          if (moved < 9 && elapsed < 300) {
            const rect = root.getBoundingClientRect();
            triggerReaction('HAPPY');
            spawnSparkles(e.clientX - rect.left, e.clientY - rect.top, 9);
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
      state.userPinchScale = Math.max(-0.26, Math.min(0.60, state.userPinchScale - e.deltaY * 0.0012));
    }, { passive: false });

    function updateEquipped(nextEquipped, opts) {
      const o = opts || {};
      state.equipped = { ...(nextEquipped || {}) };
      renderRiggedCharacter();
      if (o.celebrate) {
        triggerReaction('EQUIP');
        const w = fxCanvas.width || 320;
        const h = fxCanvas.height || 320;
        spawnSparkles(w * 0.5, h * 0.46, 10);
      }
    }

    function setCameraFocus(mode) {
      const key = String(mode || 'FULL').toUpperCase();
      const preset = CAM_PRESETS_25D[key] || CAM_PRESETS_25D.FULL;
      state.camTargetScale = preset.scale;
      state.camTargetPanY = preset.panY;
      state.userPinchScale = 0;
    }

    function triggerReaction(kind) {
      state.bounceStartAt = performance.now();
      state.happyTempUntil = performance.now() + 1050;
      if (kind === 'SPIN') state.velTiltX = 0.20;
      renderRiggedCharacter();
      setTimeout(() => {
        if (!disposed && performance.now() >= state.happyTempUntil - 20) {
          renderRiggedCharacter();
        }
      }, 1080);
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

      const idleX = state.isDragging ? 0 : Math.sin(sec * 1.25) * 0.03;
      const idleY = state.isDragging ? 0 : Math.cos(sec * 0.95) * 0.02;
      const tx = state.curTiltX + idleX;
      const ty = state.curTiltY + idleY;

      const fitRatio = Number(camRig.dataset.fitRatio) || 1;
      const desiredScale = Math.max(0.72, Math.min(2.1, (state.camTargetScale + state.userPinchScale) * fitRatio));
      state.camCurScale += (desiredScale - state.camCurScale) * Math.min(1, dt * 8.5);
      state.camCurPanY += (state.camTargetPanY - state.camCurPanY) * Math.min(1, dt * 8.5);

      camRig.style.transform = `translate3d(0px, ${state.camCurPanY.toFixed(2)}px, 0px) scale(${state.camCurScale.toFixed(4)})`;

      const rotYDeg = (tx * 13.5).toFixed(2);
      const rotXDeg = (-ty * 8.5).toFixed(2);
      tiltCard.style.transform = `rotateX(${rotXDeg}deg) rotateY(${rotYDeg}deg)`;

      bgPlane.style.transform = `translate3d(${(-tx * 16).toFixed(1)}px, ${(-ty * 10).toFixed(1)}px, 0px) scale(1.08)`;
      pedestal.style.transform = `translate3d(calc(-50% + ${(tx * 3.5).toFixed(1)}px), ${(ty * 2.2).toFixed(1)}px, 0px)`;
      svgStage.style.transform = `translate3d(${(tx * 7.5).toFixed(1)}px, ${(ty * 4.5).toFixed(1)}px, 18px)`;

      // 1) 발바닥(298,620) 탄성 호흡 & 점프 물리 + 바닥 소품 착지 진동 리액션
      const breathWave = Math.sin(sec * 2.15);
      const breathSX = 1 - breathWave * 0.011;
      const breathSY = 1 + breathWave * 0.013;

      let jumpY = 0;
      let jellySX = 1;
      let jellySY = 1;
      let cheerNodDeg = 0;
      let cheerWaveDeg = 0;

      let propY = 0;
      let propSX = 1 - breathWave * 0.004;
      let propSY = 1 + breathWave * 0.005;

      const elapsed = (now - state.bounceStartAt) / 1000;
      if (state.bounceStartAt > 0 && elapsed >= 0 && elapsed < 0.78) {
        if (elapsed < 0.09) {
          const p = elapsed / 0.09;
          jellySX = 1 + 0.065 * p;
          jellySY = 1 - 0.065 * p;
        } else if (elapsed < 0.38) {
          const p = (elapsed - 0.09) / 0.29;
          const arc = Math.sin(p * Math.PI);
          jumpY = -arc * 28;
          jellySX = 1 - arc * 0.045;
          jellySY = 1 + arc * 0.055;
          cheerNodDeg = -arc * 4.5;
          cheerWaveDeg = arc * 13.0;
        } else if (elapsed < 0.68) {
          const p = (elapsed - 0.38) / 0.30;
          const damp = Math.sin(p * Math.PI * 2.2) * Math.exp(-p * 4.2);
          jellySX = 1 + damp * 0.06;
          jellySY = 1 - damp * 0.06;
          cheerNodDeg = damp * 3.0;
          cheerWaveDeg = damp * 5.0;
        }

        // 마스코트가 세라믹 단상에 착지하는 순간(0.36s~) 옆에 놓인 바닥 소품도 진동으로 통! 들썩임
        if (elapsed >= 0.36 && elapsed < 0.76) {
          const pHop = (elapsed - 0.36) / 0.40;
          const hopWave = Math.sin(pHop * Math.PI * 2.0) * Math.exp(-pHop * 3.8);
          propY = -Math.max(0, hopWave) * 10.0;
          propSX *= (1 - hopWave * 0.035);
          propSY *= (1 + hopWave * 0.042);
        }
      }

      const finalSX = (breathSX * jellySX).toFixed(4);
      const finalSY = (breathSY * jellySY).toFixed(4);

      if (rigRootEl) {
        rigRootEl.setAttribute('transform', `translate(0, ${jumpY.toFixed(2)}) scale(${finalSX}, ${finalSY})`);
      }

      // 2) 몸통(298,530) 진자 스웨이
      const torsoSwayDeg = Math.sin(sec * 1.1) * 0.85 + tx * 2.8;
      if (rigTorsoEl) {
        rigTorsoEl.setAttribute('transform', `rotate(${torsoSwayDeg.toFixed(2)})`);
      }

      // 3) 목·머리(298,362) 고개 까딱임 (인형탈은 회전 잠금, 후드·하이넥 OVER_NECK은 턱선 미끄러짐 방지를 위해 0.32배 소프트 연동)
      const gazeTilt = state.lookAtMe ? (tx * 3.8) : 0;
      const headRotDeg = Math.sin(sec * 1.65 + 0.4) * 1.55 + gazeTilt + cheerNodDeg;
      if (rigHeadEl) {
        if (rigHeadEl.getAttribute('data-lock-rot') === '1') {
          rigHeadEl.removeAttribute('transform');
        } else if (rigHeadEl.getAttribute('data-collar-hug') === '1') {
          rigHeadEl.setAttribute('transform', `rotate(${(headRotDeg * 0.32).toFixed(2)})`);
        } else {
          rigHeadEl.setAttribute('transform', `rotate(${headRotDeg.toFixed(2)})`);
        }
      }

      // 4-A) 구버전 손 부착형 소품 스윙
      const handRotDeg = Math.sin(sec * 2.15 - 0.65) * 2.5 + cheerWaveDeg - tx * 2.2;
      if (rigHandEl) {
        rigHandEl.setAttribute('transform', `rotate(${handRotDeg.toFixed(2)})`);
      }

      // 4-B) 신규 바닥 세우기형 사이드 소품 착지 진동 & 미세 호흡
      if (rigFloorPropEl) {
        rigFloorPropEl.setAttribute('transform', `translate(0, ${propY.toFixed(2)}) scale(${propSX.toFixed(4)}, ${propSY.toFixed(4)})`);
      }

      // 5) 바닥 그림자 점프·탄성 연동
      const jumpRatio = Math.min(1, Math.abs(jumpY) / 28);
      const shadowScale = ((1 - jumpRatio * 0.26) * Number(finalSX) * (1 - Math.abs(tx) * 0.04)).toFixed(3);
      const shadowAlpha = (1 - jumpRatio * 0.42).toFixed(2);
      shadowEl.style.transform = `translate3d(calc(-50% + ${(-tx * 6).toFixed(1)}px), 0px, 0px) scale(${shadowScale})`;
      shadowEl.style.opacity = shadowAlpha;

      fctx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      for (let j = burstSparks.length - 1; j >= 0; j--) {
        const sp = burstSparks[j];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.04;
        sp.alpha -= 0.032;
        sp.rot += 0.06;
        if (sp.alpha <= 0) {
          burstSparks.splice(j, 1);
          continue;
        }
        fctx.save();
        fctx.globalAlpha = sp.alpha;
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
        fctx.restore();
      }
      fctx.globalAlpha = 1;
    }

    renderRiggedCharacter();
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
        renderRiggedCharacter();
        return state.hideClothes;
      },
      getHideClothes: function () { return state.hideClothes; },
      resetRotation: function () {
        state.targetTiltX = 0;
        state.targetTiltY = 0;
        state.velTiltX = 0.12;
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
