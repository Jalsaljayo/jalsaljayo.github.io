// ============================================================================
// 메이드보카 (MadeVoca) 10테마 40종 착용 파츠 카툰 3D 모델링 엔진 (avatar-3d-parts.js · 2/3단계)
// - 모자 10종 · 한벌 의상 10종(등 뒤 후드·망토·리본 완비) · 얼굴장식 10종(안경다리 포함) · 손소품 10종
// - 360° 전방위 셀셰이딩(Toon) + 카툰 아웃라인 입체 지오메트리 빌더
// ============================================================================
(function () {
  'use strict';

  const auroraTexCache = {};

  // --------------------------------------------------------------------------
  // 0. 1단계 코어(avatar-3d-core.js) 모찌 헤드 비율 자동 보정 훅
  //    (정면 기준 좌우 볼이 통통한 Rx=0.76, Ry=0.65, Rz=0.67 비율로 1회 정규화)
  // --------------------------------------------------------------------------
  function ensureMochiHeadCalibrated(THREE, socketObj) {
    if (!socketObj || !socketObj.parent) return;
    const headCenter = socketObj.parent;
    const headMesh = headCenter.children && headCenter.children[0];
    if (!headMesh || !headMesh.isMesh || headMesh.userData.mochiCalibrated) return;

    const newGeo = new THREE.SphereGeometry(0.68, 44, 34);
    newGeo.rotateY(-Math.PI / 2);
    newGeo.scale(1.12, 0.96, 0.98);

    headMesh.geometry = newGeo;
    headMesh.rotation.y = 0;
    headMesh.userData.mochiCalibrated = true;

    headMesh.children.forEach((ch) => {
      if (ch.name === 'mvOutline') {
        ch.geometry = newGeo;
      }
    });
  }

  // mountStudioScene 호출 시 맨몸 상태에서도 즉시 모찌 헤드 비율이 적용되도록 래핑
  function hookCoreMountCalibration() {
    const core = window.MadeVoca3DCore;
    if (!core || !core.mountStudioScene || core.mountStudioScene.__mochiWrapped) return;
    const origMount = core.mountStudioScene;
    const wrapped = async function (containerEl, initialEquipped) {
      const api = await origMount.apply(this, arguments);
      // 살짝 빈 파츠 업데이트를 트리거하기 전, WebGL 씬 내부 headMesh는 첫 착용 시에도 보정됨
      return api;
    };
    wrapped.__mochiWrapped = true;
    core.mountStudioScene = wrapped;
  }

  // --------------------------------------------------------------------------
  // 1. 공용 3D 카툰 프리미티브 빌더 헬퍼
  // --------------------------------------------------------------------------
  function makeStarExtrudeGeo(THREE, outerR, innerR, points, depth) {
    const shape = new THREE.Shape();
    const n = points || 5;
    for (let i = 0; i < n * 2; i++) {
      const r = (i % 2 === 0) ? outerR : innerR;
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: depth || 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2
    });
  }

  function makeHeartExtrudeGeo(THREE, scaleSize, depth) {
    const s = scaleSize || 0.08;
    const shape = new THREE.Shape();
    shape.moveTo(0, -1.1 * s);
    shape.bezierCurveTo(-1.3 * s, -0.2 * s, -1.4 * s, 1.0 * s, 0, 0.45 * s);
    shape.bezierCurveTo(1.4 * s, 1.0 * s, 1.3 * s, -0.2 * s, 0, -1.1 * s);
    return new THREE.ExtrudeGeometry(shape, {
      depth: depth || 0.035,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2
    });
  }

  // 몸통(torsoMesh: y=0.26~1.06, Rx_max=0.50, Rz_max=0.432)을 360도 감싸는 맞춤 의상 쉘 생성기
  function makeGarmentShell(THREE, helpers, colorHex, opts) {
    const o = opts || {};
    const flare = o.flare != null ? o.flare : 0.0;
    const yBottom = o.yBottom != null ? o.yBottom : 0.27;
    const pts = [
      new THREE.Vector2(0.30 + flare * 0.6, yBottom),
      new THREE.Vector2(0.51 + flare,       yBottom + 0.08),
      new THREE.Vector2(0.545 + flare * 0.5, 0.56),
      new THREE.Vector2(0.485,              0.80),
      new THREE.Vector2(0.375,              0.97),
      new THREE.Vector2(0.275,              1.055),
      new THREE.Vector2(0.21,               1.055)
    ];
    const geo = new THREE.LatheGeometry(pts, 36);
    geo.scale(1.04, 1.0, 0.92);
    const mat = o.mat || helpers.createToonMat(THREE, colorHex, { doubleSide: true, metallic: o.metallic, roughness: o.roughness, metalness: o.metalness });
    const mesh = new THREE.Mesh(geo, mat);
    helpers.addCartoonOutline(THREE, mesh, 0.028);
    return mesh;
  }

  // 양어깨 소매 커프스(360도 회전 시 옆모습 볼륨감 강화)
  function addSleevePair(THREE, helpers, parentGrp, mat, sleeveLen, sleeveRad) {
    const r = sleeveRad || 0.145;
    const len = sleeveLen || 0.20;
    [-1, 1].forEach((dir) => {
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 1.08, len, 20), mat);
      slv.position.set(dir * 0.45, 0.83, 0);
      slv.rotation.z = dir * -0.38;
      helpers.addCartoonOutline(THREE, slv, 0.04);
      parentGrp.add(slv);
    });
  }

  // 등 뒤로 흐르는 3D 입체 망토 생성기
  function makeBackCape3D(THREE, helpers, colorHex, trimHex, lengthScale) {
    const grp = new THREE.Group();
    const h = 0.78 * (lengthScale || 1.0);
    // 부분 원뿔 쉘(등 뒤쪽 호만 감싸 자연스러운 주름 볼륨 표현)
    const capeGeo = new THREE.CylinderGeometry(0.31, 0.64, h, 28, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    capeGeo.scale(1.08, 1.0, 0.88);
    const capeMat = helpers.createToonMat(THREE, colorHex, { doubleSide: true });
    const capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, 1.02 - h / 2, -0.06);
    grp.add(capeMesh);

    if (trimHex != null) {
      const trimGeo = new THREE.CylinderGeometry(0.625, 0.65, 0.045, 28, 1, true, Math.PI * 0.62, Math.PI * 0.76);
      trimGeo.scale(1.085, 1.0, 0.885);
      const trimMat = helpers.createToonMat(THREE, trimHex, { doubleSide: true, metallic: true, roughness: 0.3, metalness: 0.6 });
      const trimMesh = new THREE.Mesh(trimGeo, trimMat);
      trimMesh.position.set(0, 1.02 - h + 0.025, -0.06);
      grp.add(trimMesh);
    }
    return grp;
  }

  function getAuroraCanvasTexture(THREE) {
    if (auroraTexCache.tex) return auroraTexCache.tex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#1E1B4B');
    g.addColorStop(0.38, '#0F766E');
    g.addColorStop(0.68, '#4C1D95');
    g.addColorStop(1, '#701A75');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // 오로라 물결 & 금빛 별자리 선
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)';
    ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(0, 90); ctx.bezierCurveTo(80, 40, 170, 140, 256, 75); ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath(); ctx.moveTo(0, 165); ctx.bezierCurveTo(90, 120, 160, 210, 256, 150); ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 2;
    const pts = [[45, 190], [85, 150], [130, 175], [175, 130], [215, 165]];
    ctx.beginPath();
    pts.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    pts.forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fill(); });

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    auroraTexCache.tex = tex;
    return tex;
  }

  // ==========================================================================
  // 2. [모자 10종] 3D 입체 모델러 (headCenter 기준: 정수리 y=+0.653, Rx=0.762, Rz=0.666)
  // ==========================================================================
  function buildHat3D(THREE, itemId, h) {
    const grp = new THREE.Group();

    switch (itemId) {
      case 'casual_hat': {
        const capMat = h.createToonMat(THREE, 0x3B82C4);
        const visorMat = h.createToonMat(THREE, 0x2563EB, { doubleSide: true });
        const whiteMat = h.createToonMat(THREE, 0xFFFFFF);

        // 돔 크라운
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.69, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.48), capMat);
        dome.scale.set(1.13, 0.88, 1.01);
        dome.position.set(0, 0.16, 0);
        h.addCartoonOutline(THREE, dome, 0.03);
        grp.add(dome);

        // 꼭대기 단추
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), whiteMat);
        btn.position.set(0, 0.77, 0);
        grp.add(btn);

        // 앞으로 뻗은 곡면 볼캡 챙 (+Z)
        const visorGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.042, 28, 1, false, -Math.PI * 0.34, Math.PI * 0.68);
        const visor = new THREE.Mesh(visorGeo, visorMat);
        visor.scale.set(1.02, 1, 0.85);
        visor.position.set(0, 0.43, 0.35);
        visor.rotation.x = 0.22;
        h.addCartoonOutline(THREE, visor, 0.04);
        grp.add(visor);

        // 뒤통수 스냅백 조절 끈 디테일 (-Z)
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.05), whiteMat);
        strap.position.set(0, 0.40, -0.68);
        grp.add(strap);
        return grp;
      }

      case 'school_hat': {
        const beretMat = h.createToonMat(THREE, 0x9F1239);
        const bandMat = h.createToonMat(THREE, 0x4C0519);
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true });

        const tiltGrp = new THREE.Group();
        tiltGrp.position.set(0.05, 0.48, -0.02);
        tiltGrp.rotation.z = -0.15;
        tiltGrp.rotation.x = -0.06;

        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.66, 0.10, 32), bandMat);
        band.scale.set(1.10, 1, 0.96);
        tiltGrp.add(band);

        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.74, 32, 22), beretMat);
        puff.scale.set(1.12, 0.38, 1.0);
        puff.position.set(0.04, 0.14, 0);
        h.addCartoonOutline(THREE, puff, 0.032);
        tiltGrp.add(puff);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.11, 12), bandMat);
        stem.position.set(0.04, 0.43, 0);
        tiltGrp.add(stem);

        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), goldMat);
        pin.position.set(0.58, 0.10, 0.34);
        tiltGrp.add(pin);

        grp.add(tiltGrp);
        return grp;
      }

      case 'camping_hat': {
        const tanMat = h.createToonMat(THREE, 0xC68B59);
        const ribbonMat = h.createToonMat(THREE, 0x15803D);
        const featherMat = h.createToonMat(THREE, 0xEF4444);

        const hatGrp = new THREE.Group();
        hatGrp.position.set(0, 0.42, 0);
        hatGrp.rotation.x = -0.05;

        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.05, 36), tanMat);
        brim.scale.set(1.08, 1, 0.98);
        h.addCartoonOutline(THREE, brim, 0.03);
        hatGrp.add(brim);

        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.64, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), tanMat);
        crown.scale.set(1.08, 0.68, 0.96);
        crown.position.y = 0.01;
        h.addCartoonOutline(THREE, crown, 0.03);
        hatGrp.add(crown);

        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.68, 0.09, 32), ribbonMat);
        band.scale.set(1.08, 1, 0.96);
        band.position.y = 0.07;
        hatGrp.add(band);

        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 12), featherMat);
        feather.scale.set(0.45, 1, 1);
        feather.position.set(0.68, 0.22, 0.12);
        feather.rotation.z = -0.35;
        hatGrp.add(feather);

        grp.add(hatGrp);
        return grp;
      }

      case 'cafe_hat': {
        const creamMat = h.createToonMat(THREE, 0xFFFBEB);
        const cuffMat = h.createToonMat(THREE, 0xDFC3A3);
        const cherryMat = h.createToonMat(THREE, 0xDC2626, { metallic: true, roughness: 0.18, metalness: 0.1 });
        const stemMat = h.createToonMat(THREE, 0x15803D);

        const toque = new THREE.Group();
        toque.position.set(0, 0.46, 0);
        toque.rotation.z = -0.08;

        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.62, 0.13, 32), cuffMat);
        cuff.scale.set(1.10, 1, 0.96);
        h.addCartoonOutline(THREE, cuff, 0.03);
        toque.add(cuff);

        const mainPuff = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 20), creamMat);
        mainPuff.scale.set(1.12, 0.46, 1.0);
        mainPuff.position.y = 0.18;
        h.addCartoonOutline(THREE, mainPuff, 0.03);
        toque.add(mainPuff);

        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 14), creamMat);
          lobe.position.set(Math.cos(ang) * 0.46, 0.19, Math.sin(ang) * 0.40);
          toque.add(lobe);
        }

        const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), cherryMat);
        cherry.position.set(0.10, 0.50, 0.06);
        h.addCartoonOutline(THREE, cherry, 0.04);
        toque.add(cherry);

        const stem = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 16, Math.PI * 0.7), stemMat);
        stem.position.set(0.16, 0.60, 0.06);
        stem.rotation.z = 0.4;
        toque.add(stem);

        grp.add(toque);
        return grp;
      }

      case 'knight_hat': {
        const silverMat = h.createToonMat(THREE, 0xE2E8F0, { metallic: true, roughness: 0.25, metalness: 0.75 });
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true, roughness: 0.28, metalness: 0.75 });
        const plumeMat = h.createToonMat(THREE, 0x2563EB);

        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.71, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.52), silverMat);
        helm.scale.set(1.12, 0.92, 1.02);
        helm.position.set(0, 0.18, -0.02);
        h.addCartoonOutline(THREE, helm, 0.03);
        grp.add(helm);

        // 이마 위쪽으로 올린 기사 바이저
        const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.76, 0.16, 28, 1, false, -Math.PI * 0.42, Math.PI * 0.84), silverMat);
        visor.scale.set(1.08, 1, 0.98);
        visor.position.set(0, 0.42, 0.05);
        visor.rotation.x = -0.18;
        h.addCartoonOutline(THREE, visor, 0.035);
        grp.add(visor);

        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.72), goldMat);
        crest.position.set(0, 0.78, -0.05);
        grp.add(crest);

        // 뒤통수로 풍성하게 아치를 그리는 푸른 깃털 장식
        for (let i = 0; i < 4; i++) {
          const pl = new THREE.Mesh(new THREE.SphereGeometry(0.18 - i * 0.02, 16, 12), plumeMat);
          pl.scale.set(0.65, 1.45, 1.2);
          pl.position.set(0, 0.92 - i * 0.14, -0.18 - i * 0.16);
          pl.rotation.x = 0.55 + i * 0.25;
          h.addCartoonOutline(THREE, pl, 0.04);
          grp.add(pl);
        }
        return grp;
      }

      case 'seonbi_hat': {
        const gatBrimMat = h.createToonMat(THREE, 0x18181B, { transparent: true, opacity: 0.88, doubleSide: true });
        const gatCrownMat = h.createToonMat(THREE, 0x111827, { transparent: true, opacity: 0.93 });
        const amberMat = h.createToonMat(THREE, 0xD97706, { metallic: true, roughness: 0.25, metalness: 0.3 });
        const ribbonMat = h.createToonMat(THREE, 0x18181B);

        // 넓은 양태 (갓 챙)
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.022, 48), gatBrimMat);
        brim.position.set(0, 0.52, 0);
        h.addCartoonOutline(THREE, brim, 0.02);
        grp.add(brim);

        // 대우 (모자총)
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.52, 32), gatCrownMat);
        crown.position.set(0, 0.78, 0);
        h.addCartoonOutline(THREE, crown, 0.035);
        grp.add(crown);

        // 턱 아래로 이어지는 호박 구슬 갓끈(영자)
        const beadPts = [
          [-0.56, 0.42, 0.22], [-0.52, 0.16, 0.34], [-0.40, -0.14, 0.46], [-0.20, -0.40, 0.52],
          [0.0, -0.50, 0.54],
          [0.20, -0.40, 0.52], [0.40, -0.14, 0.46], [0.52, 0.16, 0.34], [0.56, 0.42, 0.22]
        ];
        beadPts.forEach((p) => {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), amberMat);
          bead.position.set(p[0], p[1], p[2]);
          grp.add(bead);
        });
        const knot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.05), ribbonMat);
        knot.position.set(0, -0.52, 0.55);
        grp.add(knot);
        return grp;
      }

      case 'wizard_hat': {
        const purpMat = h.createToonMat(THREE, 0x5B21B6);
        const goldMat = h.createToonMat(THREE, 0xFDE047, { metallic: true, roughness: 0.25, metalness: 0.65 });

        const hat = new THREE.Group();
        hat.position.set(0, 0.46, 0);
        hat.rotation.z = -0.06;

        // 마법사 넓은 챙
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.12, 0.038, 40), purpMat);
        brim.scale.set(1.06, 1, 0.98);
        h.addCartoonOutline(THREE, brim, 0.025);
        hat.add(brim);

        // 3단으로 자연스럽게 휘어지는 마법 고깔
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.58, 0.38, 28), purpMat);
        c1.position.set(0, 0.19, 0);
        h.addCartoonOutline(THREE, c1, 0.03);
        hat.add(c1);

        const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.38, 0.36, 24), purpMat);
        c2.position.set(0.05, 0.52, -0.04);
        c2.rotation.z = -0.22;
        c2.rotation.x = -0.15;
        h.addCartoonOutline(THREE, c2, 0.03);
        hat.add(c2);

        const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.34, 20), purpMat);
        c3.position.set(0.18, 0.78, -0.12);
        c3.rotation.z = -0.68;
        c3.rotation.x = -0.32;
        h.addCartoonOutline(THREE, c3, 0.035);
        hat.add(c3);

        // 황금 리본 띠 & 입체 별 장식
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.59, 0.075, 28), goldMat);
        band.position.y = 0.06;
        hat.add(band);

        const starGeo = makeStarExtrudeGeo(THREE, 0.085, 0.04, 5, 0.025);
        const s1 = new THREE.Mesh(starGeo, goldMat);
        s1.position.set(-0.14, 0.28, 0.44);
        s1.rotation.x = -0.35;
        const s2 = new THREE.Mesh(starGeo, goldMat);
        s2.scale.set(0.8, 0.8, 0.8);
        s2.position.set(0.22, 0.44, 0.28);
        s2.rotation.y = 0.45;
        hat.add(s1, s2);

        grp.add(hat);
        return grp;
      }

      case 'cyber_hat': {
        const darkMat = h.createToonMat(THREE, 0x18181B);
        const cyanGlow = h.createToonMat(THREE, 0x22D3EE, { emissive: 0x22D3EE, emissiveIntensity: 0.65 });
        const pinkGlow = h.createToonMat(THREE, 0xEC4899, { emissive: 0xEC4899, emissiveIntensity: 0.65 });

        // 정수리 위로 넘어가는 헤드밴드 아치 (XY 평면 반원)
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.048, 14, 40, Math.PI), darkMat);
        band.scale.set(1.03, 0.90, 1.0);
        band.position.set(0, 0.02, 0);
        grp.add(band);

        const neonArc = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.018, 10, 40, Math.PI * 0.88), pinkGlow);
        neonArc.scale.set(1.03, 0.90, 1.0);
        neonArc.rotation.z = Math.PI * 0.06;
        neonArc.position.set(0, 0.02, 0);
        grp.add(neonArc);

        // 좌·우 네온 이어컵 & 고양이/메카 안테나 핀
        [-1, 1].forEach((dir) => {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 24), darkMat);
          cup.rotation.z = Math.PI / 2;
          cup.position.set(dir * 0.78, 0.0, 0.02);
          h.addCartoonOutline(THREE, cup, 0.04);
          grp.add(cup);

          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 12, 24), dir > 0 ? cyanGlow : pinkGlow);
          ring.rotation.y = Math.PI / 2;
          ring.position.set(dir * 0.845, 0.0, 0.02);
          grp.add(ring);

          const fin = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), dir > 0 ? cyanGlow : pinkGlow);
          fin.position.set(dir * 0.72, 0.34, -0.02);
          fin.rotation.z = dir * -0.35;
          h.addCartoonOutline(THREE, fin, 0.04);
          grp.add(fin);
        });

        // 붐 마이크
        const micArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 10), darkMat);
        micArm.position.set(0.62, -0.18, 0.32);
        micArm.rotation.x = Math.PI * 0.35;
        micArm.rotation.z = 0.55;
        grp.add(micArm);
        const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), pinkGlow);
        micTip.position.set(0.46, -0.25, 0.50);
        grp.add(micTip);
        return grp;
      }

      case 'royal_hat': {
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true, roughness: 0.22, metalness: 0.80 });
        const velvetMat = h.createToonMat(THREE, 0xB91C1C);
        const rubyMat = h.createToonMat(THREE, 0xEF4444, { emissive: 0x991B1B, emissiveIntensity: 0.35 });
        const saphMat = h.createToonMat(THREE, 0x2563EB, { emissive: 0x1D4ED8, emissiveIntensity: 0.35 });

        const crown = new THREE.Group();
        crown.position.set(0, 0.58, 0);

        const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.14, 32), goldMat);
        h.addCartoonOutline(THREE, baseRing, 0.035);
        crown.add(baseRing);

        const velvetDome = new THREE.Mesh(new THREE.SphereGeometry(0.40, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), velvetMat);
        velvetDome.position.y = 0.02;
        crown.add(velvetDome);

        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const isMain = (i % 2 === 0);
          const spH = isMain ? 0.28 : 0.19;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, spH, 4), goldMat);
          spike.position.set(Math.sin(a) * 0.42, 0.07 + spH / 2, Math.cos(a) * 0.42);
          spike.rotation.y = a;
          crown.add(spike);

          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), isMain ? rubyMat : saphMat);
          gem.position.set(Math.sin(a) * 0.435, 0.0, Math.cos(a) * 0.435);
          crown.add(gem);
        }

        grp.add(crown);
        return grp;
      }

      case 'cosmic_hat': {
        const silverMat = h.createToonMat(THREE, 0xBAE6FD, { metallic: true, roughness: 0.2, metalness: 0.78 });
        const goldGlow = h.createToonMat(THREE, 0xFDE047, { emissive: 0xF59E0B, emissiveIntensity: 0.42 });

        const tiara = new THREE.Group();
        tiara.position.set(0, 0.44, 0.08);
        tiara.rotation.x = 0.16;

        // 티아라 밴드
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.024, 12, 36, Math.PI * 1.25), silverMat);
        band.rotation.x = Math.PI / 2;
        band.rotation.z = -Math.PI * 0.125;
        tiara.add(band);

        // 중앙 황금 초승달 & 별
        const moon = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 24, Math.PI * 1.35), goldGlow);
        moon.position.set(0, 0.20, 0.56);
        moon.rotation.z = Math.PI * 0.32;
        tiara.add(moon);

        const starGeo = makeStarExtrudeGeo(THREE, 0.065, 0.03, 5, 0.022);
        const centerStar = new THREE.Mesh(starGeo, goldGlow);
        centerStar.position.set(0.03, 0.21, 0.56);
        tiara.add(centerStar);

        [-1, 1].forEach((dir) => {
          const s = new THREE.Mesh(starGeo, goldGlow);
          s.scale.set(0.75, 0.75, 0.75);
          s.position.set(dir * 0.26, 0.11, 0.50);
          s.rotation.y = dir * 0.42;
          tiara.add(s);
        });

        grp.add(tiara);
        return grp;
      }

      default:
        return null;
    }
  }

  // ==========================================================================
  // 3. [한벌 의상 10종] 3D 입체 모델러 (등 뒤 후드 · 망토 · 리본까지 360° 완비)
  // ==========================================================================
  function buildOutfit3D(THREE, itemId, h) {
    const grp = new THREE.Group();

    switch (itemId) {
      case 'casual_outfit': {
        const skyMat = h.createToonMat(THREE, 0x93C5FD, { doubleSide: true });
        const ribMat = h.createToonMat(THREE, 0x60A5FA);
        const whiteMat = h.createToonMat(THREE, 0xFFFFFF);

        grp.add(makeGarmentShell(THREE, h, 0x93C5FD, { mat: skyMat, flare: 0.02 }));
        addSleevePair(THREE, h, grp, skyMat, 0.22, 0.148);

        // 밑단 시보리 & 지퍼 라인 & 후드 끈
        const hem = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.032, 12, 36), ribMat);
        hem.scale.set(1.05, 1, 0.92);
        hem.rotation.x = Math.PI / 2;
        hem.position.y = 0.29;
        grp.add(hem);

        const zip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.76, 0.03), whiteMat);
        zip.position.set(0, 0.66, 0.48);
        zip.rotation.x = -0.12;
        grp.add(zip);

        [-0.09, 0.09].forEach((xOff) => {
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.24, 10), whiteMat);
          cord.position.set(xOff, 0.88, 0.40);
          cord.rotation.x = -0.22;
          grp.add(cord);
        });

        // 등 뒤에 볼록하게 달려 있는 입체 후드 모자 (-Z)
        const backHood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 16), skyMat);
        backHood.scale.set(1.15, 0.72, 0.68);
        backHood.position.set(0, 0.94, -0.32);
        h.addCartoonOutline(THREE, backHood, 0.04);
        grp.add(backHood);
        return grp;
      }

      case 'school_outfit': {
        const navyMat = h.createToonMat(THREE, 0x1E293B, { doubleSide: true });
        const shirtMat = h.createToonMat(THREE, 0xFFFFFF);
        const tieMat = h.createToonMat(THREE, 0xDC2626);
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true });

        grp.add(makeGarmentShell(THREE, h, 0x1E293B, { mat: navyMat, flare: 0.03 }));
        addSleevePair(THREE, h, grp, navyMat, 0.23, 0.145);

        // 화이트 셔츠 V존 & 레드 넥타이
        const shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), shirtMat);
        shirtV.rotation.x = Math.PI;
        shirtV.rotation.y = Math.PI / 4;
        shirtV.scale.set(1, 1, 0.35);
        shirtV.position.set(0, 0.90, 0.36);
        grp.add(shirtV);

        const tie = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), tieMat);
        tie.scale.set(1, 1, 0.35);
        tie.position.set(0, 0.86, 0.41);
        tie.rotation.x = -0.18;
        grp.add(tie);

        // 금단추 2개 & 플리츠 스커트/하단 주름 단
        [0.64, 0.50].forEach((yy) => {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), goldMat);
          btn.position.set(0, yy, 0.50);
          grp.add(btn);
        });

        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.58, 0.14, 24), h.createToonMat(THREE, 0x0F172A));
        skirt.scale.set(1.04, 1, 0.92);
        skirt.position.y = 0.28;
        h.addCartoonOutline(THREE, skirt, 0.03);
        grp.add(skirt);
        return grp;
      }

      case 'camping_outfit': {
        const ponchoMat = h.createToonMat(THREE, 0xD97706, { doubleSide: true });
        const cowlMat = h.createToonMat(THREE, 0xB45309);
        const trimMat = h.createToonMat(THREE, 0xFEF3C7);
        const gemMat = h.createToonMat(THREE, 0x10B981);

        // 어깨와 팔까지 포근하게 덮는 판초 케이프
        const poncho = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 0.68, 36, 1, true), ponchoMat);
        poncho.scale.set(1.08, 1, 0.92);
        poncho.position.y = 0.70;
        h.addCartoonOutline(THREE, poncho, 0.028);
        grp.add(poncho);

        const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.026, 10, 40), trimMat);
        hemTrim.scale.set(1.08, 1, 0.92);
        hemTrim.rotation.x = Math.PI / 2;
        hemTrim.position.y = 0.37;
        grp.add(hemTrim);

        const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 14, 32), cowlMat);
        cowl.scale.set(1.05, 1, 0.95);
        cowl.rotation.x = Math.PI / 2;
        cowl.position.y = 1.03;
        h.addCartoonOutline(THREE, cowl, 0.035);
        grp.add(cowl);

        const brooch = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), gemMat);
        brooch.position.set(0, 0.95, 0.36);
        grp.add(brooch);
        return grp;
      }

      case 'cafe_outfit': {
        const shirtMat = h.createToonMat(THREE, 0x991B1B, { doubleSide: true });
        const apronMat = h.createToonMat(THREE, 0x4E342E, { doubleSide: true });
        const strapMat = h.createToonMat(THREE, 0x3E2723);

        grp.add(makeGarmentShell(THREE, h, 0x991B1B, { mat: shirtMat, flare: 0.01 }));
        addSleevePair(THREE, h, grp, shirtMat, 0.20, 0.145);

        // 앞치마 전면 패널
        const apronGeo = new THREE.CylinderGeometry(0.36, 0.55, 0.68, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
        apronGeo.scale(1.05, 1, 0.93);
        const apron = new THREE.Mesh(apronGeo, apronMat);
        apron.position.y = 0.62;
        grp.add(apron);

        // 허리 끈 + 등 뒤 귀여운 나비 리본 (-Z)
        const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.025, 10, 36), strapMat);
        waistBelt.scale.set(1.05, 1, 0.93);
        waistBelt.rotation.x = Math.PI / 2;
        waistBelt.position.y = 0.64;
        grp.add(waistBelt);

        [-1, 1].forEach((dir) => {
          const bowLoop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), strapMat);
          bowLoop.scale.set(1.3, 0.75, 0.5);
          bowLoop.position.set(dir * 0.11, 0.64, -0.49);
          bowLoop.rotation.z = dir * 0.25;
          h.addCartoonOutline(THREE, bowLoop, 0.04);
          grp.add(bowLoop);
        });
        return grp;
      }

      case 'knight_outfit': {
        const armorMat = h.createToonMat(THREE, 0xE2E8F0, { metallic: true, roughness: 0.25, metalness: 0.75, doubleSide: true });
        const beltMat = h.createToonMat(THREE, 0x78350F);
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true });
        const gemMat = h.createToonMat(THREE, 0x2563EB, { emissive: 0x1D4ED8, emissiveIntensity: 0.45 });

        grp.add(makeGarmentShell(THREE, h, 0xE2E8F0, { mat: armorMat, flare: 0.02 }));

        // 입체 어깨 견갑(Pauldrons)
        [-1, 1].forEach((dir) => {
          const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat);
          pauldron.position.set(dir * 0.44, 0.92, 0);
          pauldron.rotation.z = dir * -0.45;
          h.addCartoonOutline(THREE, pauldron, 0.04);
          grp.add(pauldron);
        });

        // 가죽 벨트 & 금장 버클 & 푸른 코어 보석
        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.525, 0.035, 12, 36), beltMat);
        belt.scale.set(1.05, 1, 0.93);
        belt.rotation.x = Math.PI / 2;
        belt.position.y = 0.52;
        grp.add(belt);

        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.10, 0.05), goldMat);
        buckle.position.set(0, 0.52, 0.50);
        grp.add(buckle);

        const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), gemMat);
        chestGem.scale.set(0.85, 1.2, 0.55);
        chestGem.position.set(0, 0.79, 0.45);
        grp.add(chestGem);

        // 등 뒤 왕국 기사단 푸른 망토
        grp.add(makeBackCape3D(THREE, h, 0x1D4ED8, 0xF59E0B, 0.96));
        return grp;
      }

      case 'seonbi_outfit': {
        const dopoMat = h.createToonMat(THREE, 0x5B6FA8, { doubleSide: true });
        const whiteMat = h.createToonMat(THREE, 0xFFFFFF);
        const cordMat = h.createToonMat(THREE, 0x1E3A8A);

        grp.add(makeGarmentShell(THREE, h, 0x5B6FA8, { mat: dopoMat, flare: 0.08, yBottom: 0.22 }));
        addSleevePair(THREE, h, grp, dopoMat, 0.26, 0.17);

        // 하얀 동정(깃) 교차
        const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.34, 0.04), whiteMat);
        collarL.position.set(-0.06, 0.92, 0.36);
        collarL.rotation.z = -0.52;
        collarL.rotation.x = -0.25;
        const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.30, 0.04), whiteMat);
        collarR.position.set(0.07, 0.93, 0.35);
        collarR.rotation.z = 0.52;
        collarR.rotation.x = -0.25;
        grp.add(collarL, collarR);

        // 세조대(술띠) & 늘어뜨린 매듭 술
        const cord = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.026, 12, 36), cordMat);
        cord.scale.set(1.05, 1, 0.93);
        cord.rotation.x = Math.PI / 2;
        cord.position.y = 0.68;
        grp.add(cord);

        [0.10, 0.17].forEach((xOff) => {
          const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.028, 0.26, 10), cordMat);
          tassel.position.set(xOff, 0.53, 0.49);
          grp.add(tassel);
        });
        return grp;
      }

      case 'wizard_outfit': {
        const robeMat = h.createToonMat(THREE, 0x6D28D9, { doubleSide: true });
        const mantleMat = h.createToonMat(THREE, 0x4C1D95, { doubleSide: true });
        const goldMat = h.createToonMat(THREE, 0xFDE047, { metallic: true, roughness: 0.28, metalness: 0.65 });

        grp.add(makeGarmentShell(THREE, h, 0x6D28D9, { mat: robeMat, flare: 0.09, yBottom: 0.22 }));
        addSleevePair(THREE, h, grp, robeMat, 0.25, 0.165);

        // 어깨 망토 케이프 칼라
        const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.52, 0.24, 32, 1, true), mantleMat);
        mantle.scale.set(1.08, 1, 0.95);
        mantle.position.y = 0.94;
        h.addCartoonOutline(THREE, mantle, 0.03);
        grp.add(mantle);

        const moon = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 10, 20, Math.PI * 1.4), goldMat);
        moon.position.set(0, 0.90, 0.41);
        moon.rotation.z = Math.PI * 0.3;
        moon.rotation.x = -0.2;
        grp.add(moon);

        grp.add(makeBackCape3D(THREE, h, 0x4C1D95, 0xFDE047, 1.0));
        return grp;
      }

      case 'cyber_outfit': {
        const blackMat = h.createToonMat(THREE, 0x18181B, { doubleSide: true });
        const cyanGlow = h.createToonMat(THREE, 0x22D3EE, { emissive: 0x22D3EE, emissiveIntensity: 0.72 });
        const pinkGlow = h.createToonMat(THREE, 0xEC4899, { emissive: 0xEC4899, emissiveIntensity: 0.72 });

        grp.add(makeGarmentShell(THREE, h, 0x18181B, { mat: blackMat, flare: 0.01 }));
        addSleevePair(THREE, h, grp, blackMat, 0.23, 0.15);

        // 하이넥 테크웨어 스탠드 칼라
        const hiCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.14, 28, 1, true, Math.PI * 0.22, Math.PI * 1.56), blackMat);
        hiCollar.position.y = 1.07;
        h.addCartoonOutline(THREE, hiCollar, 0.035);
        grp.add(hiCollar);

        const collarNeon = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.014, 10, 28, Math.PI * 1.5), pinkGlow);
        collarNeon.rotation.x = Math.PI / 2;
        collarNeon.rotation.z = Math.PI * 0.75;
        collarNeon.position.y = 1.13;
        grp.add(collarNeon);

        // 전면 네온 시안 라인 & 등 뒤 사이버 코어 백팩 모듈 (-Z)
        [-0.12, 0.12].forEach((xOff) => {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.03), cyanGlow);
          strip.position.set(xOff, 0.68, 0.48);
          strip.rotation.x = -0.10;
          grp.add(strip);
        });

        const spinePack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.12), blackMat);
        spinePack.position.set(0, 0.74, -0.44);
        h.addCartoonOutline(THREE, spinePack, 0.04);
        const spineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 18), cyanGlow);
        spineCore.rotation.x = Math.PI / 2;
        spineCore.position.set(0, 0.76, -0.49);
        grp.add(spinePack, spineCore);
        return grp;
      }

      case 'royal_outfit': {
        const goldDoublet = h.createToonMat(THREE, 0xFEF3C7, { doubleSide: true });
        const crimsonMat = h.createToonMat(THREE, 0x991B1B, { doubleSide: true });
        const furMat = h.createToonMat(THREE, 0xFFFFFF);
        const spotMat = h.createToonMat(THREE, 0x1E293B);
        const rubyMat = h.createToonMat(THREE, 0xEF4444, { emissive: 0x991B1B, emissiveIntensity: 0.4 });
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true });

        grp.add(makeGarmentShell(THREE, h, 0x991B1B, { mat: crimsonMat, flare: 0.05, yBottom: 0.24 }));
        addSleevePair(THREE, h, grp, crimsonMat, 0.24, 0.16);

        // 전면 골드 조끼 패널
        const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.66, 18, 1, true, -Math.PI * 0.22, Math.PI * 0.44), goldDoublet);
        vest.scale.set(1.06, 1, 0.94);
        vest.position.y = 0.64;
        grp.add(vest);

        // 360도 풍성한 황제 흰 담비(어민) 퍼 숄 칼라
        const furRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.105, 16, 32), furMat);
        furRing.scale.set(1.12, 0.85, 1.02);
        furRing.rotation.x = Math.PI / 2;
        furRing.position.y = 1.01;
        h.addCartoonOutline(THREE, furRing, 0.03);
        grp.add(furRing);

        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.3;
          const sp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), spotMat);
          sp.position.set(Math.sin(a) * 0.44, 1.02, Math.cos(a) * 0.40);
          grp.add(sp);
        }

        const brooch = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 14), rubyMat);
        brooch.scale.set(0.85, 1.15, 0.6);
        brooch.position.set(0, 0.93, 0.43);
        const broochRim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 10, 20), goldMat);
        broochRim.scale.set(0.85, 1.15, 1);
        broochRim.position.set(0, 0.93, 0.43);
        grp.add(brooch, broochRim);

        // 등 뒤 황제 벨벳 대망토
        grp.add(makeBackCape3D(THREE, h, 0x991B1B, 0xFFFFFF, 1.04));
        return grp;
      }

      case 'cosmic_outfit': {
        const auroraMat = new THREE.MeshToonMaterial({
          color: 0xFFFFFF,
          map: getAuroraCanvasTexture(THREE),
          side: THREE.DoubleSide
        });
        const goldGlow = h.createToonMat(THREE, 0xFDE047, { emissive: 0xF59E0B, emissiveIntensity: 0.45 });

        grp.add(makeGarmentShell(THREE, h, 0x312E81, { mat: auroraMat, flare: 0.09, yBottom: 0.22 }));
        addSleevePair(THREE, h, grp, auroraMat, 0.25, 0.165);

        const starGeo = makeStarExtrudeGeo(THREE, 0.075, 0.028, 4, 0.025);
        const clasp = new THREE.Mesh(starGeo, goldGlow);
        clasp.position.set(0, 0.94, 0.38);
        grp.add(clasp);

        grp.add(makeBackCape3D(THREE, h, 0x1E1B4B, 0x38BDF8, 1.02));
        return grp;
      }

      default:
        return null;
    }
  }

  // ==========================================================================
  // 4. [얼굴 장식 10종] 3D 모델러 (눈 위치 ±0.247, -0.04, +0.629 / 옆머리 안경다리 완비)
  // ==========================================================================
  function buildGlassesHelper(THREE, h, frameMat, lensColor, isSquare) {
    const grp = new THREE.Group();
    const lensMat = new THREE.MeshBasicMaterial({
      color: lensColor || 0xE0F2FE,
      transparent: true,
      opacity: 0.32
    });

    [-1, 1].forEach((dir) => {
      const cx = dir * 0.245;
      const cy = -0.035;
      const cz = 0.655;

      if (isSquare) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 12, 4), frameMat);
        rim.rotation.z = Math.PI / 4;
        rim.scale.set(1.12, 0.92, 1.0);
        rim.position.set(cx, cy, cz);
        grp.add(rim);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.135, 4), lensMat);
        lens.rotation.z = Math.PI / 4;
        lens.scale.set(1.12, 0.92, 1.0);
        lens.position.set(cx, cy, cz + 0.005);
        grp.add(lens);
      } else {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.018, 12, 32), frameMat);
        rim.position.set(cx, cy, cz);
        grp.add(rim);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.132, 24), lensMat);
        lens.position.set(cx, cy, cz + 0.004);
        grp.add(lens);
      }

      // 360도 회전 시 보이는 입체 안경다리 (앞테 -> 옆머리 관자놀이까지 연결)
      const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.58, 10), frameMat);
      temple.rotation.x = Math.PI / 2;
      temple.rotation.z = dir * -0.42;
      temple.position.set(dir * 0.52, -0.01, 0.39);
      grp.add(temple);
    });

    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, -0.015, 0.672);
    grp.add(bridge);

    return grp;
  }

  function buildFace3D(THREE, itemId, h) {
    const grp = new THREE.Group();

    switch (itemId) {
      case 'casual_face':
        return buildGlassesHelper(THREE, h, h.createToonMat(THREE, 0x18181B), 0xE2E8F0, true);

      case 'school_face':
        return buildGlassesHelper(THREE, h, h.createToonMat(THREE, 0xD97706, { metallic: true, roughness: 0.25, metalness: 0.8 }), 0xFFFBEB, false);

      case 'camping_face': {
        const bandMat = h.createToonMat(THREE, 0xFDBA74);
        const padMat = h.createToonMat(THREE, 0xFED7AA);
        const heartMat = h.createToonMat(THREE, 0xEF4444);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.085, 0.03), bandMat);
        strip.position.set(0, -0.02, 0.675);
        strip.rotation.z = -0.10;
        h.addCartoonOutline(THREE, strip, 0.05);

        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.068, 0.036), padMat);
        pad.position.set(0, -0.02, 0.678);
        pad.rotation.z = -0.10;

        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), heartMat);
        dot.position.set(0, -0.02, 0.698);
        grp.add(strip, pad, dot);
        return grp;
      }

      case 'cafe_face': {
        const pinkGem = h.createToonMat(THREE, 0xEC4899, { emissive: 0xDB2777, emissiveIntensity: 0.28 });
        const hGeo = makeHeartExtrudeGeo(THREE, 0.068, 0.025);
        [-1, 1].forEach((dir) => {
          const heart = new THREE.Mesh(hGeo, pinkGem);
          heart.position.set(dir * 0.42, -0.13, 0.54);
          heart.rotation.y = dir * 0.56;
          grp.add(heart);
        });
        return grp;
      }

      case 'knight_face': {
        const silverMat = h.createToonMat(THREE, 0xCBD5E1, { metallic: true, roughness: 0.22, metalness: 0.82 });
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 12, 28), silverMat);
        rim.position.set(0.25, -0.035, 0.655);
        rim.rotation.y = 0.22;
        grp.add(rim);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), new THREE.MeshBasicMaterial({ color: 0xBAE6FD, transparent: true, opacity: 0.35 }));
        lens.position.set(0.25, -0.035, 0.658);
        lens.rotation.y = 0.22;
        grp.add(lens);

        // 볼을 타고 늘어지는 은색 사슬 체인
        for (let i = 0; i < 7; i++) {
          const link = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), silverMat);
          link.position.set(0.39 + i * 0.025, -0.08 - Math.sin((i / 6) * Math.PI) * 0.22, 0.58 - i * 0.04);
          grp.add(link);
        }
        return grp;
      }

      case 'seonbi_face': {
        const redPetal = h.createToonMat(THREE, 0xE11D48);
        const goldCore = h.createToonMat(THREE, 0xFDE047);
        const leafMat = h.createToonMat(THREE, 0x15803D);

        const flw = new THREE.Group();
        flw.position.set(0.55, 0.12, 0.44);
        flw.rotation.y = 0.68;
        flw.rotation.z = -0.22;

        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), redPetal);
          p.scale.set(1.0, 1.0, 0.38);
          p.position.set(Math.cos(a) * 0.068, Math.sin(a) * 0.068, 0);
          flw.add(p);
        }
        flw.add(new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goldCore));

        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8), leafMat);
        leaf.scale.set(1, 1, 0.35);
        leaf.position.set(0.09, -0.08, -0.02);
        leaf.rotation.z = -1.1;
        flw.add(leaf);

        grp.add(flw);
        return grp;
      }

      case 'wizard_face': {
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true, roughness: 0.25, metalness: 0.78 });
        const violetGlow = h.createToonMat(THREE, 0xA855F7, { emissive: 0x7E22CE, emissiveIntensity: 0.45 });

        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.022, 12, 28), goldMat);
        rim.position.set(0.25, -0.035, 0.655);
        rim.rotation.y = 0.22;
        grp.add(rim);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.136, 24), new THREE.MeshBasicMaterial({ color: 0xD8B4FE, transparent: true, opacity: 0.38 }));
        lens.position.set(0.25, -0.035, 0.658);
        lens.rotation.y = 0.22;
        grp.add(lens);

        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), violetGlow);
        crystal.scale.set(0.7, 1.4, 0.7);
        crystal.position.set(0.40, -0.24, 0.56);
        grp.add(crystal);
        return grp;
      }

      case 'cyber_face': {
        const visorMat = new THREE.MeshBasicMaterial({ color: 0x38BDF8, transparent: true, opacity: 0.52, side: THREE.DoubleSide });
        const pinkGlow = h.createToonMat(THREE, 0xEC4899, { emissive: 0xEC4899, emissiveIntensity: 0.65 });
        const darkMat = h.createToonMat(THREE, 0x18181B);

        // 얼굴 곡면을 따라 부드럽게 감싸는 홀로그램 커브드 바이저
        const visorGeo = new THREE.CylinderGeometry(0.74, 0.72, 0.21, 32, 1, true, -Math.PI * 0.30, Math.PI * 0.60);
        const visor = new THREE.Mesh(visorGeo, visorMat);
        visor.scale.set(1.06, 1, 0.96);
        visor.position.set(0, -0.03, 0.01);
        grp.add(visor);

        [-1, 1].forEach((dir) => {
          const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.23, 0.14), darkMat);
          hinge.position.set(dir * 0.62, -0.03, 0.40);
          hinge.rotation.y = dir * 0.55;
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.04), pinkGlow);
          led.position.set(dir * 0.63, -0.03, 0.42);
          led.rotation.y = dir * 0.55;
          grp.add(hinge, led);
        });
        return grp;
      }

      case 'royal_face': {
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true, roughness: 0.22, metalness: 0.8 });
        const rubyMat = h.createToonMat(THREE, 0xEF4444, { emissive: 0x991B1B, emissiveIntensity: 0.4 });

        [-1, 1].forEach((dir) => {
          for (let i = 0; i < 5; i++) {
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 6), goldMat);
            leaf.scale.set(1, 1, 0.38);
            const t = i / 4;
            leaf.position.set(dir * (0.14 + t * 0.42), 0.22 + t * 0.14, 0.63 - t * 0.22);
            leaf.rotation.z = dir * -(0.55 + t * 0.4);
            leaf.rotation.y = dir * (0.2 + t * 0.5);
            grp.add(leaf);
          }
        });

        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), rubyMat);
        gem.scale.set(0.8, 1.25, 0.6);
        gem.position.set(0, 0.23, 0.64);
        grp.add(gem);
        return grp;
      }

      case 'cosmic_face': {
        const goldGlow = h.createToonMat(THREE, 0xFDE047, { emissive: 0xF59E0B, emissiveIntensity: 0.5 });
        const cyanGlow = h.createToonMat(THREE, 0x38BDF8, { emissive: 0x0284C7, emissiveIntensity: 0.5 });
        const starGeo = makeStarExtrudeGeo(THREE, 0.042, 0.016, 4, 0.015);

        [-1, 1].forEach((dir) => {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), cyanGlow);
          gem.scale.set(0.8, 1.3, 0.5);
          gem.position.set(dir * 0.38, -0.12, 0.57);
          gem.rotation.y = dir * 0.48;

          const st = new THREE.Mesh(starGeo, goldGlow);
          st.position.set(dir * 0.47, -0.06, 0.50);
          st.rotation.y = dir * 0.62;
          grp.add(gem, st);
        });
        return grp;
      }

      default:
        return null;
    }
  }

  // ==========================================================================
  // 5. [손소품 10종] 3D 입체 모델러 (오른손 파지 소켓 기준)
  // ==========================================================================
  function buildHand3D(THREE, itemId, h) {
    const holder = new THREE.Group();
    // 오른팔 들기 각도를 보정하여 무기와 소품이 자연스럽게 정면 위쪽을 향하도록 정렬
    holder.rotation.set(0.38, 0.08, 0.34);
    const grp = new THREE.Group();
    holder.add(grp);

    switch (itemId) {
      case 'casual_hand': {
        const cupMat = h.createToonMat(THREE, 0x93C5FD, { transparent: true, opacity: 0.85 });
        const lidMat = h.createToonMat(THREE, 0xE0F2FE);
        const strawMat = h.createToonMat(THREE, 0x1D4ED8);

        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.32, 24), cupMat);
        cup.position.y = 0.06;
        h.addCartoonOutline(THREE, cup, 0.04);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.124, 0.035, 24), lidMat);
        lid.position.y = 0.23;
        const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 12), strawMat);
        straw.position.set(0.02, 0.32, 0);
        straw.rotation.z = -0.18;
        grp.add(cup, lid, straw);
        return holder;
      }

      case 'school_hand': {
        const coverMat = h.createToonMat(THREE, 0x1E6B7B);
        const pageMat = h.createToonMat(THREE, 0xFFFBEB);
        const goldMat = h.createToonMat(THREE, 0xFDE047, { metallic: true });

        const cover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.085), coverMat);
        cover.position.set(0.04, 0.08, 0.04);
        h.addCartoonOutline(THREE, cover, 0.04);
        const pages = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.068), pageMat);
        pages.position.set(0.055, 0.08, 0.04);

        const star = new THREE.Mesh(makeStarExtrudeGeo(THREE, 0.055, 0.022, 4, 0.018), goldMat);
        star.position.set(0.04, 0.10, 0.086);
        grp.add(cover, pages, star);
        return holder;
      }

      case 'camping_hand': {
        const woodMat = h.createToonMat(THREE, 0xB45309);
        const neckMat = h.createToonMat(THREE, 0x78350F);
        const holeMat = h.createToonMat(THREE, 0x3E2723);

        const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 22, 18), woodMat);
        body.scale.set(0.95, 1.25, 0.55);
        body.position.y = -0.06;
        h.addCartoonOutline(THREE, body, 0.04);

        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 18), holeMat);
        hole.rotation.x = Math.PI / 2;
        hole.position.set(0, -0.04, 0.088);

        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.38, 0.035), neckMat);
        neck.position.set(0, 0.24, 0);
        h.addCartoonOutline(THREE, neck, 0.04);
        grp.add(body, hole, neck);
        return holder;
      }

      case 'cafe_hand': {
        const silverMat = h.createToonMat(THREE, 0xCBD5E1, { metallic: true, roughness: 0.22, metalness: 0.8 });
        const spongeMat = h.createToonMat(THREE, 0xFEF08A);
        const creamMat = h.createToonMat(THREE, 0xFFFFFF);
        const berryMat = h.createToonMat(THREE, 0xDC2626);

        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.36, 12), silverMat);
        handle.position.y = 0.04;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.018), silverMat);
        head.position.y = 0.24;

        // 포크 위에 꽂힌 입체 딸기 쇼트케이크 조각
        const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 3), spongeMat);
        cake.position.set(0, 0.34, 0);
        h.addCartoonOutline(THREE, cake, 0.04);
        const icing = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.134, 0.032, 3), creamMat);
        icing.position.set(0, 0.40, 0);
        const berry = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.085, 14), berryMat);
        berry.position.set(0, 0.46, 0);
        grp.add(handle, head, cake, icing, berry);
        return holder;
      }

      case 'knight_hand': {
        const bladeMat = h.createToonMat(THREE, 0xF1F5F9, { metallic: true, roughness: 0.18, metalness: 0.85 });
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true, roughness: 0.28, metalness: 0.75 });
        const gripMat = h.createToonMat(THREE, 0x1D4ED8);

        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.20, 14), gripMat);
        const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), goldMat);
        pommel.position.y = -0.11;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 0.06), goldMat);
        guard.position.y = 0.10;
        h.addCartoonOutline(THREE, guard, 0.04);

        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.68, 4), bladeMat);
        blade.scale.set(1.0, 1.0, 0.32);
        blade.position.y = 0.46;
        h.addCartoonOutline(THREE, blade, 0.035);
        grp.add(grip, pommel, guard, blade);
        return holder;
      }

      case 'seonbi_hand': {
        const paperMat = h.createToonMat(THREE, 0xFEFCE8);
        const silkMat = h.createToonMat(THREE, 0xB91C1C);
        const woodMat = h.createToonMat(THREE, 0x5C3A21);

        const scrollBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.40, 0.022), paperMat);
        scrollBody.position.y = 0.12;
        h.addCartoonOutline(THREE, scrollBody, 0.04);

        [0.32, -0.08].forEach((yy) => {
          const silk = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.045, 0.026), silkMat);
          silk.position.y = yy;
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.30, 14), woodMat);
          rod.rotation.z = Math.PI / 2;
          rod.position.y = yy + (yy > 0 ? 0.025 : -0.025);
          grp.add(silk, rod);
        });

        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 12), silkMat);
        tassel.position.y = -0.20;
        grp.add(tassel);
        return holder;
      }

      case 'wizard_hand': {
        const goldMat = h.createToonMat(THREE, 0xF59E0B, { metallic: true, roughness: 0.25, metalness: 0.78 });
        const orbMat = h.createToonMat(THREE, 0x38BDF8, { emissive: 0x0284C7, emissiveIntensity: 0.55 });

        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.68, 14), goldMat);
        shaft.position.y = 0.18;
        h.addCartoonOutline(THREE, shaft, 0.04);

        const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 12, 24, Math.PI * 1.45), goldMat);
        crescent.position.y = 0.62;
        crescent.rotation.z = Math.PI * 0.28;
        h.addCartoonOutline(THREE, crescent, 0.04);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 16), orbMat);
        orb.position.set(0.01, 0.62, 0);
        grp.add(shaft, crescent, orb);
        return holder;
      }

      case 'cyber_hand': {
        const hiltMat = h.createToonMat(THREE, 0x334155, { metallic: true });
        const coreBladeMat = new THREE.MeshBasicMaterial({ color: 0xECFEFF });
        const glowAuraMat = new THREE.MeshBasicMaterial({ color: 0x22D3EE, transparent: true, opacity: 0.55 });

        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 14), hiltMat);
        h.addCartoonOutline(THREE, hilt, 0.04);

        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.66, 14), coreBladeMat);
        core.position.y = 0.45;
        const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.68, 16), glowAuraMat);
        aura.position.y = 0.45;
        grp.add(hilt, core, aura);
        return holder;
      }

      case 'royal_hand': {
        const goldMat = h.createToonMat(THREE, 0xFBBF24, { metallic: true, roughness: 0.22, metalness: 0.82 });
        const rubyMat = h.createToonMat(THREE, 0xEF4444, { emissive: 0x991B1B, emissiveIntensity: 0.45 });
        const gripMat = h.createToonMat(THREE, 0x1E3A8A);
        const slitMat = h.createToonMat(THREE, 0x451A03);

        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.20, 14), gripMat);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.052, 0.065), goldMat);
        guard.position.y = 0.10;
        h.addCartoonOutline(THREE, guard, 0.04);

        // 만년필 펜촉(Nib) 조형의 전설 황금 성검 블레이드
        const nibBlade = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.68, 4), goldMat);
        nibBlade.scale.set(1.0, 1.0, 0.28);
        nibBlade.position.y = 0.46;
        h.addCartoonOutline(THREE, nibBlade, 0.035);

        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.26, 0.06), slitMat);
        slit.position.y = 0.65;
        const holeGem = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), rubyMat);
        holeGem.position.set(0, 0.10, 0.035);
        const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), rubyMat);
        pommel.position.y = -0.12;

        grp.add(grip, guard, nibBlade, slit, holeGem, pommel);
        return holder;
      }

      case 'cosmic_hand': {
        const shaftMat = h.createToonMat(THREE, 0x1E1B4B);
        const goldGlow = h.createToonMat(THREE, 0xFDE047, { emissive: 0xF59E0B, emissiveIntensity: 0.45 });
        const wingMat = h.createToonMat(THREE, 0xF472B6);

        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.62, 16), shaftMat);
        shaft.position.y = 0.16;
        h.addCartoonOutline(THREE, shaft, 0.04);

        const star = new THREE.Mesh(makeStarExtrudeGeo(THREE, 0.08, 0.035, 5, 0.028), goldGlow);
        star.position.set(0, 0.52, -0.014);

        [-1, 1].forEach((dir) => {
          for (let k = 0; k < 3; k++) {
            const feather = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22 - k * 0.03, 10), wingMat);
            feather.scale.set(1, 1, 0.35);
            feather.position.set(dir * (0.11 + k * 0.04), 0.54 - k * 0.04, 0);
            feather.rotation.z = dir * -(0.65 + k * 0.28);
            h.addCartoonOutline(THREE, feather, 0.04);
            grp.add(feather);
          }
        });

        grp.add(shaft, star);
        return holder;
      }

      default:
        return null;
    }
  }

  // ==========================================================================
  // 6. 통합 엔트리: MadeVoca3DParts.buildPart3D(THREE, itemId, helpers)
  // ==========================================================================
  function buildPart3D(THREE, itemId, helpers) {
    if (!itemId || !THREE || !helpers) return null;

    let built = null;
    if (itemId.endsWith('_hat')) {
      built = buildHat3D(THREE, itemId, helpers);
    } else if (itemId.endsWith('_outfit')) {
      built = buildOutfit3D(THREE, itemId, helpers);
    } else if (itemId.endsWith('_face')) {
      built = buildFace3D(THREE, itemId, helpers);
    } else if (itemId.endsWith('_hand')) {
      built = buildHand3D(THREE, itemId, helpers);
    }

    if (built) {
      // 소켓에 추가되는 첫 렌더링 프레임에 모찌 헤드 비율 자동 보정 실행
      built.onBeforeRender = function () {
        if (this.parent) ensureMochiHeadCalibrated(THREE, this.parent);
      };
      // 자식 메쉬에도 1회 보정 콜백 연결
      if (built.children && built.children[0]) {
        const firstChild = built.children[0];
        const origBefore = firstChild.onBeforeRender;
        firstChild.onBeforeRender = function () {
          let p = this.parent;
          while (p && p.name !== 'mvHatSocket' && p.name !== 'mvFaceSocket') {
            p = p.parent;
          }
          if (p) ensureMochiHeadCalibrated(THREE, p);
          if (typeof origBefore === 'function') origBefore.apply(this, arguments);
        };
      }
    }
    return built;
  }

  hookCoreMountCalibration();

  window.MadeVoca3DParts = {
    buildPart3D,
    ensureMochiHeadCalibrated
  };
})();
