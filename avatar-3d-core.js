// ============================================================================
// 메이드보카 (MadeVoca) 실시간 카툰 3D 스튜디오 코어 엔진 (avatar-3d-core.js · 1/3단계)
// - Three.js 기반 셀셰이딩(Toon) + 외곽선(Inverted Hull Outline) 카툰 3D 렌더러
// - 메이드보카 시그니처 '햇살 서재 아틀리에' 웜 미니멀 3D 회전 단상 & 곡면 갤러리 배경
// - 360° 관성 드래그 회전 · 부위별 스마트 카메라 자동 줌 · '나를 보기' 시선 추적 · 11종 표정 UV 매핑
// ============================================================================
(function () {
  'use strict';

  const THREE_CDN_PRIMARY = 'https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js';
  const THREE_CDN_FALLBACK = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

  let threeLoadPromise = null;
  let sharedToonGradient = null;
  const faceTextureCache = {};
  const bgTextureCache = {};

  // --------------------------------------------------------------------------
  // 1. Three.js 안전 동적 로더 (웹 · 안드로이드 WebView 겸용)
  // --------------------------------------------------------------------------
  function ensureThreeLoaded() {
    if (window.THREE && window.THREE.WebGLRenderer) {
      return Promise.resolve(window.THREE);
    }
    if (threeLoadPromise) return threeLoadPromise;

    threeLoadPromise = new Promise((resolve, reject) => {
      const s1 = document.createElement('script');
      s1.src = THREE_CDN_PRIMARY;
      s1.crossOrigin = 'anonymous';
      s1.onload = () => resolve(window.THREE);
      s1.onerror = () => {
        const s2 = document.createElement('script');
        s2.src = THREE_CDN_FALLBACK;
        s2.crossOrigin = 'anonymous';
        s2.onload = () => resolve(window.THREE);
        s2.onerror = () => {
          threeLoadPromise = null;
          reject(new Error('THREE_LOAD_FAILED'));
        };
        document.head.appendChild(s2);
      };
      document.head.appendChild(s1);
    });
    return threeLoadPromise;
  }

  // --------------------------------------------------------------------------
  // 2. 카툰 셀셰이딩(Toon Ramp) & 외곽선(Outline) 머티리얼 팩토리
  // --------------------------------------------------------------------------
  function getToonGradientMap(THREE) {
    if (sharedToonGradient) return sharedToonGradient;
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    // 부드러운 4단계 동화풍 웜 셀셰이딩 램프
    const shades = ['#B8B2A8', '#DCD7CE', '#F4F1EC', '#FFFFFF'];
    shades.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i, 0, 1, 1);
    });
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    sharedToonGradient = tex;
    return tex;
  }

  function createToonMat(THREE, colorHex, opts) {
    const o = opts || {};
    if (o.metallic) {
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: o.roughness != null ? o.roughness : 0.28,
        metalness: o.metalness != null ? o.metalness : 0.65,
        emissive: o.emissive || 0x000000,
        emissiveIntensity: o.emissiveIntensity || 0,
        transparent: Boolean(o.transparent),
        opacity: o.opacity != null ? o.opacity : 1,
        side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide
      });
    }
    return new THREE.MeshToonMaterial({
      color: colorHex,
      gradientMap: getToonGradientMap(THREE),
      emissive: o.emissive || 0x000000,
      emissiveIntensity: o.emissiveIntensity || 0,
      transparent: Boolean(o.transparent),
      opacity: o.opacity != null ? o.opacity : 1,
      side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function addCartoonOutline(THREE, mesh, thickness, outlineColor) {
    if (!mesh || !mesh.geometry) return mesh;
    const outMat = new THREE.MeshBasicMaterial({
      color: outlineColor || 0x232B38,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.92
    });
    const outMesh = new THREE.Mesh(mesh.geometry, outMat);
    const s = 1 + (thickness != null ? thickness : 0.036);
    outMesh.scale.set(s, s, s);
    outMesh.name = 'mvOutline';
    mesh.add(outMesh);
    return mesh;
  }

  // r128/r147 모두 호환되는 둥근 캡슐 생성 헬퍼
  function buildCapsuleGroup(THREE, radius, length, mat, withOutline) {
    if (typeof THREE.CapsuleGeometry === 'function') {
      const geo = new THREE.CapsuleGeometry(radius, length, 12, 20);
      const m = new THREE.Mesh(geo, mat);
      if (withOutline) addCartoonOutline(THREE, m, 0.045);
      return m;
    }
    const grp = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 20), mat);
    const topS = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), mat);
    topS.position.y = length / 2;
    const botS = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), mat);
    botS.position.y = -length / 2;
    if (withOutline) {
      addCartoonOutline(THREE, cyl, 0.045);
      addCartoonOutline(THREE, topS, 0.045);
      addCartoonOutline(THREE, botS, 0.045);
    }
    grp.add(cyl, topS, botS);
    return grp;
  }

  // --------------------------------------------------------------------------
  // 3. 11종 감정 표정 -> 3D 모찌 헤드 구면(Equirectangular UV) 투영 텍스처 빌더
  //    (업로드한 expr_*.webp의 실제 눈·볼터치·입매를 3D 구체 정면에 경계선 없이 합성)
  // --------------------------------------------------------------------------
  function drawFallbackVectorFace(ctx, W, H, exprKey) {
    const cx = W * 0.5;
    const cy = H * 0.52;
    // 발그레한 볼터치
    ctx.save();
    ctx.fillStyle = 'rgba(251, 172, 180, 0.78)';
    ctx.beginPath(); ctx.ellipse(cx - 88, cy + 22, 26, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 88, cy + 22, 26, 16, 0, 0, Math.PI * 2); ctx.fill();

    // 눈썹
    ctx.strokeStyle = '#232B38';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - 54, cy - 22, 20, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 54, cy - 22, 20, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();

    if (exprKey === 'expr_happy' || exprKey === 'expr_calm') {
      ctx.beginPath(); ctx.arc(cx - 54, cy + 4, 17, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 54, cy + 4, 17, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else {
      ctx.fillStyle = '#141821';
      ctx.beginPath(); ctx.arc(cx - 54, cy + 2, 18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 54, cy + 2, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(cx - 60, cy - 4, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 48, cy - 4, 6.5, 0, Math.PI * 2); ctx.fill();
    }

    // 귀여운 코 점 & w 입매
    ctx.fillStyle = '#141821';
    ctx.beginPath(); ctx.arc(cx, cy + 12, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 24);
    ctx.quadraticCurveTo(cx - 8, cy + 36, cx, cy + 25);
    ctx.quadraticCurveTo(cx + 8, cy + 36, cx + 16, cy + 24);
    ctx.stroke();
    ctx.restore();
  }

  function getOrBuildHeadFaceTexture(THREE, exprId, onAsyncReady) {
    const key = exprId || 'expr_default';
    if (faceTextureCache[key]) return faceTextureCache[key];

    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const SKIN_HEX = '#FEEDD6';
    ctx.fillStyle = SKIN_HEX;
    ctx.fillRect(0, 0, W, H);

    // 정수리 은은한 하이라이트
    const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.32);
    topGrad.addColorStop(0, 'rgba(255,255,255,0.55)');
    topGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, H * 0.32);

    // 초기 벡터 표정 즉시 렌더 (이미지 로드 전 깜빡임 방지)
    drawFallbackVectorFace(ctx, W, H, key);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    faceTextureCache[key] = tex;

    // 실제 업로드된 고화질 표정 웹피(assets/avatar/expr_*.webp)의 이목구비 영역을 3D 구체 정면에 경계 없이 페더링 합성
    const eng = window.MadeVocaAvatar;
    const ver = (eng && eng.ASSET_VER) ? eng.ASSET_VER : '';
    const base = (eng && eng.ASSET_BASE) ? eng.ASSET_BASE : './assets/avatar/';
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      ctx.fillStyle = SKIN_HEX;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, W, H * 0.32);

      // 오프스크린에서 얼굴 내부 타원(외곽 검은 테두리 안쪽: x=142..458, y=126..348)만 소프트 마스킹 추출
      const off = document.createElement('canvas');
      off.width = 320;
      off.height = 230;
      const octx = off.getContext('2d');
      octx.drawImage(img, 148, 162, 304, 196, 0, 0, 320, 230);

      // 타원 가장자리 소프트 알파 페더링
      octx.globalCompositeOperation = 'destination-in';
      const maskGrad = octx.createRadialGradient(160, 115, 78, 160, 115, 152);
      maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(0.76, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = maskGrad;
      octx.fillRect(0, 0, 320, 230);

      // SphereGeometry 정면(+Z가 u=0.5 또는 회전 오프셋 후 정면) 중심(W*0.5, H*0.52)에 매핑
      const dstW = 286;
      const dstH = 228;
      ctx.drawImage(off, (W - dstW) / 2, H * 0.52 - dstH * 0.48, dstW, dstH);

      tex.needsUpdate = true;
      if (typeof onAsyncReady === 'function') onAsyncReady();
    };
    img.src = `${base}${key}.webp${ver}`;

    return tex;
  }

  // --------------------------------------------------------------------------
  // 4. 3D 마스코트 본체 빌더 (모찌 머리 · 배 패치 몸통 · 관절 팔다리 · 파츠 소켓)
  // --------------------------------------------------------------------------
  function buildMascot3DRig(THREE, requestRender) {
    const root = new THREE.Group();
    root.name = 'mvMascotRoot';

    const breathGroup = new THREE.Group();
    breathGroup.name = 'mvBreathGroup';
    root.add(breathGroup);

    const skinMat = createToonMat(THREE, 0xFEEDD6);
    const bellyMat = createToonMat(THREE, 0xEEF6FB);

    // (1) 통통한 두 다리 (y = 0.08 ~ 0.38)
    const legsGroup = new THREE.Group();
    const leftLeg = buildCapsuleGroup(THREE, 0.145, 0.18, skinMat, true);
    leftLeg.position.set(-0.21, 0.22, 0);
    const rightLeg = buildCapsuleGroup(THREE, 0.145, 0.18, skinMat, true);
    rightLeg.position.set(0.21, 0.22, 0);
    legsGroup.add(leftLeg, rightLeg);
    breathGroup.add(legsGroup);

    // (2) 서양배형 모찌 몸통 (LatheGeometry: y = 0.26 ~ 1.06)
    const lathePts = [
      new THREE.Vector2(0.001, 0.25),
      new THREE.Vector2(0.26,  0.27),
      new THREE.Vector2(0.44,  0.38),
      new THREE.Vector2(0.48,  0.56),
      new THREE.Vector2(0.43,  0.78),
      new THREE.Vector2(0.33,  0.96),
      new THREE.Vector2(0.24,  1.06),
      new THREE.Vector2(0.001, 1.08)
    ];
    const torsoGeo = new THREE.LatheGeometry(lathePts, 32);
    torsoGeo.scale(1.04, 1.0, 0.90);
    const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
    addCartoonOutline(THREE, torsoMesh, 0.032);
    breathGroup.add(torsoMesh);

    // 시그니처 파스텔 하늘색 배 패치 (기본 맨몸일 때 노출)
    const bellyGeo = new THREE.SphereGeometry(0.25, 24, 18);
    bellyGeo.scale(0.95, 1.08, 0.32);
    const bellyMesh = new THREE.Mesh(bellyGeo, bellyMat);
    bellyMesh.position.set(0, 0.58, 0.37);
    breathGroup.add(bellyMesh);

    // (3) 양팔 피벗 (어깨 관절 회전 및 손소품 장착 소켓)
    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(-0.40, 0.90, 0);
    leftShoulder.rotation.z = 0.36;
    const leftArm = buildCapsuleGroup(THREE, 0.115, 0.28, skinMat, true);
    leftArm.position.set(0, -0.18, 0);
    leftShoulder.add(leftArm);
    breathGroup.add(leftShoulder);

    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(0.40, 0.90, 0);
    rightShoulder.rotation.z = -0.36;
    const rightArm = buildCapsuleGroup(THREE, 0.115, 0.28, skinMat, true);
    rightArm.position.set(0, -0.18, 0);
    rightShoulder.add(rightArm);

    const handSocket = new THREE.Group();
    handSocket.name = 'mvHandSocket';
    handSocket.position.set(0.02, -0.34, 0.10);
    rightShoulder.add(handSocket);
    breathGroup.add(rightShoulder);

    // (4) 의상 장착 소켓 (몸통 기준)
    const outfitSocket = new THREE.Group();
    outfitSocket.name = 'mvOutfitSocket';
    breathGroup.add(outfitSocket);

    // (5) 목 피벗 & 3D 모찌 헤드 (시선 추적 및 깜빡임 담당, 중심 y = 1.56)
    const headPivot = new THREE.Group();
    headPivot.name = 'mvHeadPivot';
    headPivot.position.set(0, 1.04, 0);
    breathGroup.add(headPivot);

    const headCenter = new THREE.Group();
    headCenter.position.set(0, 0.52, 0);
    headPivot.add(headCenter);

    const headGeo = new THREE.SphereGeometry(0.68, 44, 34);
    headGeo.rotateY(-Math.PI / 2);
    headGeo.scale(1.12, 0.96, 0.98);
    const initFaceTex = getOrBuildHeadFaceTexture(THREE, 'expr_default', requestRender);
    const headMat = new THREE.MeshToonMaterial({
      color: 0xFFFFFF,
      map: initFaceTex,
      gradientMap: getToonGradientMap(THREE)
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.rotation.y = 0;
    headMesh.userData.mochiCalibrated = true;
    addCartoonOutline(THREE, headMesh, 0.028);
    headCenter.add(headMesh);

    const hatSocket = new THREE.Group();
    hatSocket.name = 'mvHatSocket';
    headCenter.add(hatSocket);

    const faceSocket = new THREE.Group();
    faceSocket.name = 'mvFaceSocket';
    headCenter.add(faceSocket);

    return {
      root,
      breathGroup,
      torsoMesh,
      bellyMesh,
      legsGroup,
      leftShoulder,
      leftArm,
      rightShoulder,
      rightArm,
      headPivot,
      headCenter,
      headMesh,
      headMat,
      sockets: {
        hat: hatSocket,
        outfit: outfitSocket,
        face: faceSocket,
        hand: handSocket
      }
    };
  }

  // --------------------------------------------------------------------------
  // 5. 메이드보카 시그니처 '햇살 서재 아틀리에' 3D 회전 단상 & 곡면 갤러리 월
  // --------------------------------------------------------------------------
  function buildWarmBookStudioStage(THREE) {
    const stageGroup = new THREE.Group();

    // (A) 상단 아이보리 세라믹 디스크
    const topMat = createToonMat(THREE, 0xFDFBF7, { metallic: true, roughness: 0.35, metalness: 0.05 });
    const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.26, 0.11, 48), topMat);
    topDisc.position.y = -0.055;
    stageGroup.add(topDisc);

    // (B) 메이드보카 시그니처 청록색(#3B82A6) 인레이 링
    const tealRingMat = createToonMat(THREE, 0x3B82A6, {
      metallic: true, roughness: 0.25, metalness: 0.35,
      emissive: 0x3B82A6, emissiveIntensity: 0.18
    });
    const tealRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.022, 16, 64), tealRingMat);
    tealRing.rotation.x = Math.PI / 2;
    tealRing.position.y = 0.005;
    stageGroup.add(tealRing);

    // (C) 하단 따뜻한 내추럴 오크 우드 베이스 + 브러시드 황동 테두리
    const oakMat = createToonMat(THREE, 0xC8A97E, { metallic: true, roughness: 0.55, metalness: 0.08 });
    const oakBase = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.36, 0.16, 48), oakMat);
    oakBase.position.y = -0.18;
    stageGroup.add(oakBase);

    const brassMat = createToonMat(THREE, 0xEAB308, { metallic: true, roughness: 0.28, metalness: 0.72 });
    const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.018, 14, 64), brassMat);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = -0.11;
    stageGroup.add(brassTrim);

    // (D) 캐릭터 발밑 부드러운 컨택트 그림자
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 128; shCanvas.height = 128;
    const sctx = shCanvas.getContext('2d');
    const sgrad = sctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    sgrad.addColorStop(0, 'rgba(25, 31, 40, 0.26)');
    sgrad.addColorStop(0.65, 'rgba(25, 31, 40, 0.10)');
    sgrad.addColorStop(1, 'rgba(25, 31, 40, 0)');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 128, 128);
    const shTex = new THREE.CanvasTexture(shCanvas);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.012;
    stageGroup.add(shadowPlane);

    // (E) 테마 배경 장착 시 뒤쪽에 펼쳐지는 아치형 3D 곡면 갤러리 월
    const wallGeo = new THREE.CylinderGeometry(4.2, 4.2, 4.5, 40, 1, true, Math.PI * 0.70, Math.PI * 0.60);
    // 안쪽 면을 바라보도록 X축 반전
    wallGeo.scale(-1, 1, 1);
    const wallMat = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    const backdropWall = new THREE.Mesh(wallGeo, wallMat);
    backdropWall.position.set(0, 1.65, 0.35);
    stageGroup.add(backdropWall);

    // (F) 공간감을 살리는 은은한 햇살 먼지 입자 (웜 골드 & 청록 포인트)
    const pCount = 36;
    const posArr = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.1 + Math.random() * 1.6;
      posArr[i * 3] = Math.cos(ang) * rad;
      posArr[i * 3 + 1] = 0.2 + Math.random() * 2.6;
      posArr[i * 3 + 2] = Math.sin(ang) * rad - 0.3;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xD99B26,
      size: 0.048,
      transparent: true,
      opacity: 0.48
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    stageGroup.add(dustPoints);

    return { stageGroup, tealRing, shadowPlane, backdropWall, wallMat, dustPoints };
  }

  function clearGroupChildren(grp) {
    if (!grp) return;
    while (grp.children.length > 0) {
      const ch = grp.children[0];
      grp.remove(ch);
    }
  }

  // --------------------------------------------------------------------------
  // 6. 풀스크린 스튜디오 컨트롤러 인스턴스 생성기 (mountStudioScene)
  // --------------------------------------------------------------------------
  async function mountStudioScene(containerEl, initialEquipped) {
    const THREE = await ensureThreeLoaded();
    if (!containerEl) return null;

    containerEl.innerHTML = '';

    // 3D WebGL 캔버스 + 2D 손끝 스파클 궤적 오버레이 캔버스
    const webglWrap = document.createElement('div');
    webglWrap.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;';
    containerEl.appendChild(webglWrap);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';
    webglWrap.appendChild(renderer.domElement);

    const trailCanvas = document.createElement('canvas');
    trailCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
    webglWrap.appendChild(trailCanvas);
    const tctx = trailCanvas.getContext('2d');
    const sparkles2D = [];

    const scene = new THREE.Scene();

    // 카메라 프리셋 (FULL 전신 / HEAD 얼굴·모자 클로즈업 / OUTFIT 의상 포커스)
    const CAM_PRESETS = {
      FULL:   { posY: 1.32, posZ: 4.35, lookY: 1.12 },
      OUTFIT: { posY: 1.18, posZ: 3.85, lookY: 0.98 },
      HEAD:   { posY: 1.66, posZ: 2.68, lookY: 1.56 }
    };

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    const camCur = { ...CAM_PRESETS.FULL };
    const camTarget = { ...CAM_PRESETS.FULL };
    let userZoomOffset = 0;

    // 메이드보카 햇살 서재 조명 세팅 (따뜻한 주광 + 시그니처 청록 림라이트)
    const hemiLight = new THREE.HemisphereLight(0xFFFDF8, 0xE6DEC8, 0.88);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xFFF8EB, 0.62);
    keyLight.position.set(2.6, 4.4, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7CC4E8, 0.34);
    rimLight.position.set(-3.0, 2.5, -2.8);
    scene.add(rimLight);

    const stage = buildWarmBookStudioStage(THREE);
    scene.add(stage.stageGroup);

    // 턴테이블 회전 그룹 (단상 상판과 마스코트가 함께 회전!)
    const turntable = new THREE.Group();
    scene.add(turntable);

    let disposed = false;
    let rafHandle = null;
    const rig = buildMascot3DRig(THREE, () => {});
    turntable.add(rig.root);

    // 상태 변수
    const state = {
      rotY: 0,
      velY: 0,
      isDragging: false,
      lastX: 0,
      lastY: 0,
      pinchDist: 0,
      lookAtMe: true,
      hideClothes: false,
      equipped: { ...(initialEquipped || {}) },
      celebrateTime: 0,
      happyTempUntil: 0,
      blinkTimer: 0
    };

    function spawnTouchSparkles(x, y, count) {
      const palette = ['#3B82A6', '#F59E0B', '#60A5FA', '#FBBF24'];
      for (let i = 0; i < count; i++) {
        sparkles2D.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(0.6 + Math.random() * 1.8),
          size: 3 + Math.random() * 4.5,
          alpha: 0.95,
          rot: Math.random() * Math.PI,
          color: palette[i % palette.length]
        });
      }
    }

    function resizeViewport() {
      if (disposed || !containerEl) return;
      const w = Math.max(240, containerEl.clientWidth || 360);
      const h = Math.max(240, containerEl.clientHeight || 420);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      trailCanvas.width = w;
      trailCanvas.height = h;
    }
    resizeViewport();
    const resizeObs = (typeof ResizeObserver !== 'undefined')
      ? new ResizeObserver(() => resizeViewport())
      : null;
    if (resizeObs) resizeObs.observe(containerEl);

    // 포인터(터치 1손가락 360° 드래그 / 탭 리액션 / 2손가락 핀치 줌)
    const activePts = new Map();
    let downPos = null;

    webglWrap.addEventListener('pointerdown', (e) => {
      activePts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (webglWrap.setPointerCapture) {
        try { webglWrap.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (activePts.size === 1) {
        state.isDragging = true;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        state.velY = 0;
        downPos = { x: e.clientX, y: e.clientY, t: performance.now() };
      } else if (activePts.size === 2) {
        const pts = Array.from(activePts.values());
        state.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    });

    webglWrap.addEventListener('pointermove', (e) => {
      if (!activePts.has(e.pointerId)) return;
      activePts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const rect = webglWrap.getBoundingClientRect();

      if (activePts.size === 2) {
        const pts = Array.from(activePts.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (state.pinchDist > 10) {
          const delta = (state.pinchDist - d) * 0.008;
          userZoomOffset = Math.max(-0.9, Math.min(1.1, userZoomOffset + delta));
        }
        state.pinchDist = d;
        return;
      }

      if (state.isDragging && activePts.size === 1) {
        const dx = e.clientX - state.lastX;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        const rotDelta = dx * 0.0125;
        state.rotY += rotDelta;
        state.velY = rotDelta;
        if (Math.abs(dx) > 1.5) {
          spawnTouchSparkles(e.clientX - rect.left, e.clientY - rect.top, 2);
        }
      }
    });

    const endPointer = (e) => {
      if (activePts.has(e.pointerId)) activePts.delete(e.pointerId);
      if (activePts.size === 0) {
        state.isDragging = false;
        if (downPos) {
          const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
          const dt = performance.now() - downPos.t;
          if (moved < 8 && dt < 280) {
            triggerReaction('HAPPY');
            const rect = webglWrap.getBoundingClientRect();
            spawnTouchSparkles(e.clientX - rect.left, e.clientY - rect.top, 10);
          }
          downPos = null;
        }
      }
    };
    webglWrap.addEventListener('pointerup', endPointer);
    webglWrap.addEventListener('pointercancel', endPointer);

    webglWrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      userZoomOffset = Math.max(-0.9, Math.min(1.1, userZoomOffset + e.deltaY * 0.0018));
    }, { passive: false });

    // ------------------------------------------------------------------------
    // 파츠 · 표정 · 배경 3D 동기화 (Step 2 `MadeVoca3DParts` 모듈과 자동 결합!)
    // ------------------------------------------------------------------------
    function applyEquippedTo3D(nextEquipped, opts) {
      const o = opts || {};
      state.equipped = { ...(nextEquipped || {}) };
      const eq = state.equipped;

      // 1) 표정 업데이트
      const exprKey = (performance.now() < state.happyTempUntil)
        ? (eq.expr === 'expr_happy' ? 'expr_love' : 'expr_happy')
        : (eq.expr || 'expr_default');
      rig.headMat.map = getOrBuildHeadFaceTexture(THREE, exprKey, () => {});
      rig.headMat.needsUpdate = true;

      // 2) 착용 파츠(모자·의상·얼굴·손소품) 장착
      clearGroupChildren(rig.sockets.hat);
      clearGroupChildren(rig.sockets.outfit);
      clearGroupChildren(rig.sockets.face);
      clearGroupChildren(rig.sockets.hand);

      const partsLib = window.MadeVoca3DParts;
      const showWearables = !state.hideClothes;

      let hasOutfit = false;
      let hasHand = false;

      if (showWearables && partsLib && typeof partsLib.buildPart3D === 'function') {
        if (eq.hat) {
          const mHat = partsLib.buildPart3D(THREE, eq.hat, { createToonMat, addCartoonOutline });
          if (mHat) rig.sockets.hat.add(mHat);
        }
        if (eq.outfit) {
          const mOut = partsLib.buildPart3D(THREE, eq.outfit, { createToonMat, addCartoonOutline });
          if (mOut) {
            rig.sockets.outfit.add(mOut);
            hasOutfit = true;
          }
        }
        if (eq.face) {
          const mFace = partsLib.buildPart3D(THREE, eq.face, { createToonMat, addCartoonOutline });
          if (mFace) rig.sockets.face.add(mFace);
        }
        if (eq.hand) {
          const mHand = partsLib.buildPart3D(THREE, eq.hand, { createToonMat, addCartoonOutline });
          if (mHand) {
            rig.sockets.hand.add(mHand);
            hasHand = true;
          }
        }
      }

      // 의상 착용 시 배 패치 숨김 및 소매 간섭 최적화
      rig.bellyMesh.visible = !hasOutfit;
      // 손소품 착용 시 오른팔을 자연스럽게 앞으로 살짝 들어 소품을 쥐는 자세로 전환!
      rig.rightShoulder.rotation.x = hasHand ? -0.48 : 0;
      rig.rightShoulder.rotation.z = hasHand ? -0.46 : -0.36;

      // 3) 테마 배경 곡면 갤러리 월 업데이트
      const bgId = showWearables ? (eq.bg || '') : '';
      if (bgId) {
        if (!bgTextureCache[bgId]) {
          const eng = window.MadeVocaAvatar;
          const ver = (eng && eng.ASSET_VER) ? eng.ASSET_VER : '';
          const base = (eng && eng.ASSET_BASE) ? eng.ASSET_BASE : './assets/avatar/';
          const loader = new THREE.TextureLoader();
          loader.setCrossOrigin('anonymous');
          bgTextureCache[bgId] = loader.load(`${base}${bgId}.webp${ver}`, (t) => {
            if ('encoding' in t && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
          });
        }
        stage.wallMat.map = bgTextureCache[bgId];
        stage.wallMat.opacity = 0.94;
        stage.wallMat.needsUpdate = true;
      } else {
        stage.wallMat.map = null;
        stage.wallMat.opacity = 0;
        stage.wallMat.needsUpdate = true;
      }

      if (o.celebrate) {
        triggerReaction('EQUIP');
      }
    }

    function setCameraFocus(mode) {
      const preset = CAM_PRESETS[mode] || CAM_PRESETS.FULL;
      camTarget.posY = preset.posY;
      camTarget.posZ = preset.posZ;
      camTarget.lookY = preset.lookY;
      userZoomOffset = 0;
    }

    function triggerReaction(type) {
      state.celebrateTime = performance.now();
      state.happyTempUntil = performance.now() + 1150;
      const tempExpr = (state.equipped.expr === 'expr_happy') ? 'expr_love' : 'expr_happy';
      rig.headMat.map = getOrBuildHeadFaceTexture(THREE, tempExpr, () => {});
      rig.headMat.needsUpdate = true;
      if (type === 'SPIN') {
        state.velY = 0.22;
      }
      setTimeout(() => {
        if (disposed) return;
        if (performance.now() >= state.happyTempUntil - 20) {
          const restoreExpr = state.equipped.expr || 'expr_default';
          rig.headMat.map = getOrBuildHeadFaceTexture(THREE, restoreExpr, () => {});
          rig.headMat.needsUpdate = true;
        }
      }, 1180);
    }

    // ------------------------------------------------------------------------
    // 60fps 메인 애니메이션 루프
    // ------------------------------------------------------------------------
    let prevT = performance.now();
    function animate(now) {
      if (disposed) return;
      rafHandle = requestAnimationFrame(animate);

      const dt = Math.min(0.05, (now - prevT) / 1000);
      prevT = now;

      // 1) 관성 회전 감쇠
      if (!state.isDragging) {
        state.rotY += state.velY;
        state.velY *= 0.92;
        if (Math.abs(state.velY) < 0.0002) state.velY = 0;
      }
      turntable.rotation.y = state.rotY;
      stage.tealRing.rotation.z = -state.rotY;

      // 2) 숨쉬기 & 착용 축하 점프 모션
      const sec = now * 0.001;
      let jumpY = 0;
      const sinceCel = (now - state.celebrateTime) / 1000;
      if (sinceCel >= 0 && sinceCel < 0.52) {
        jumpY = Math.sin((sinceCel / 0.52) * Math.PI) * 0.16;
      }
      rig.breathGroup.position.y = jumpY + Math.sin(sec * 2.3) * 0.022;
      const breathScale = 1 + Math.sin(sec * 2.3) * 0.012;
      rig.breathGroup.scale.set(1 / Math.sqrt(breathScale), breathScale, 1 / Math.sqrt(breathScale));

      // 3) '나를 보기' 시선 추적 (몸이 옆을 향할 때 고개가 카메라 쪽으로 최대 ±32° 부드럽게 따라옴)
      let targetHeadYaw = 0;
      if (state.lookAtMe) {
        let normRot = ((state.rotY % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        if (Math.abs(normRot) < Math.PI * 0.62) {
          targetHeadYaw = Math.max(-0.56, Math.min(0.56, -normRot * 0.62));
        }
      }
      rig.headPivot.rotation.y += (targetHeadYaw - rig.headPivot.rotation.y) * Math.min(1, dt * 8);
      rig.headPivot.rotation.z = Math.sin(sec * 1.4) * 0.025;

      // 4) 햇살 먼지 파티클 부유
      stage.dustPoints.rotation.y = sec * 0.06;

      // 5) 스마트 카메라 부드러운 보간 (Auto-Framing Lerp)
      const desiredZ = Math.max(2.0, Math.min(5.6, camTarget.posZ + userZoomOffset));
      camCur.posY += (camTarget.posY - camCur.posY) * Math.min(1, dt * 7.5);
      camCur.posZ += (desiredZ - camCur.posZ) * Math.min(1, dt * 7.5);
      camCur.lookY += (camTarget.lookY - camCur.lookY) * Math.min(1, dt * 7.5);

      camera.position.set(0, camCur.posY, camCur.posZ);
      camera.lookAt(0, camCur.lookY, 0);

      renderer.render(scene, camera);

      // 6) 2D 드래그 스파클 궤적 렌더링
      if (sparkles2D.length > 0) {
        tctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
        for (let i = sparkles2D.length - 1; i >= 0; i--) {
          const sp = sparkles2D[i];
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.alpha -= 0.032;
          sp.rot += 0.08;
          if (sp.alpha <= 0) {
            sparkles2D.splice(i, 1);
            continue;
          }
          tctx.save();
          tctx.translate(sp.x, sp.y);
          tctx.rotate(sp.rot);
          tctx.globalAlpha = sp.alpha;
          tctx.fillStyle = sp.color;
          const r = sp.size;
          tctx.beginPath();
          tctx.moveTo(0, -r);
          tctx.quadraticCurveTo(0, 0, r, 0);
          tctx.quadraticCurveTo(0, 0, 0, r);
          tctx.quadraticCurveTo(0, 0, -r, 0);
          tctx.quadraticCurveTo(0, 0, 0, -r);
          tctx.fill();
          tctx.restore();
        }
      } else {
        tctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
      }
    }

    applyEquippedTo3D(initialEquipped, { celebrate: false });
    rafHandle = requestAnimationFrame(animate);

    return {
      updateEquipped: applyEquippedTo3D,
      setCameraFocus,
      triggerReaction,
      setLookAtMe: function (flag) {
        state.lookAtMe = Boolean(flag);
        return state.lookAtMe;
      },
      getLookAtMe: function () { return state.lookAtMe; },
      setHideClothes: function (flag) {
        state.hideClothes = Boolean(flag);
        applyEquippedTo3D(state.equipped, { celebrate: false });
        return state.hideClothes;
      },
      getHideClothes: function () { return state.hideClothes; },
      resetRotation: function () {
        state.rotY = 0;
        state.velY = 0;
        userZoomOffset = 0;
      },
      resize: resizeViewport,
      dispose: function () {
        disposed = true;
        if (rafHandle) cancelAnimationFrame(rafHandle);
        if (resizeObs) resizeObs.disconnect();
        try {
          renderer.dispose();
          if (renderer.forceContextLoss) renderer.forceContextLoss();
        } catch (e) {}
        containerEl.innerHTML = '';
      }
    };
  }

  window.MadeVoca3DCore = {
    ensureThreeLoaded,
    createToonMat,
    addCartoonOutline,
    buildCapsuleGroup,
    mountStudioScene
  };
})();
