import * as THREE from 'three';

type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

export interface CampusSportAthlete {
  group: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  kind: 'football' | 'basketball' | 'tennis' | 'cricket' | 'track' | 'guard' | 'spectator';
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  idleOnly?: boolean;
  facing?: number;
}

export interface OutsideGroundsResult {
  athletes: CampusSportAthlete[];
  gateLanternMat: THREE.MeshStandardMaterial;
}

function makeGateSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1280, 192);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e3a8a');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 192);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1264, 176);

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(48, 34, 14, 124);
    ctx.fillRect(1218, 34, 14, 124);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 50px system-ui, -apple-system, sans-serif';
    ctx.fillText('BOSSCODER SCHOOL OF TECHNOLOGY', 640, 76);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('MAIN CAMPUS GATE · EST. EXCELLENCE IN ENGINEERING & SPORTS', 640, 136);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFootballPitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Mowed alternating turf stripes
    const stripes = 12;
    const sh = 1024 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f7a3e' : '#398c48';
      ctx.fillRect(0, i * sh, 768, sh + 1);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 7;

    // Outer boundary
    const m = 36;
    const pw = 768 - m * 2;
    const ph = 1024 - m * 2;
    ctx.strokeRect(m, m, pw, ph);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(m, 512);
    ctx.lineTo(768 - m, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(384, 512, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(384, 512, 8, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes & goal boxes (top and bottom)
    ctx.strokeRect(384 - 165, m, 330, 138);
    ctx.strokeRect(384 - 84, m, 168, 56);
    ctx.strokeRect(384 - 165, 1024 - m - 138, 330, 138);
    ctx.strokeRect(384 - 84, 1024 - m - 56, 168, 56);

    // Penalty arcs
    ctx.beginPath();
    ctx.arc(384, m + 105, 68, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(384, 1024 - m - 105, 68, 1.22 * Math.PI, 1.78 * Math.PI);
    ctx.stroke();

    // Corner arcs
    for (const [cx, cy, sa, ea] of [
      [m, m, 0, Math.PI / 2],
      [768 - m, m, Math.PI / 2, Math.PI],
      [768 - m, 1024 - m, Math.PI, Math.PI * 1.5],
      [m, 1024 - m, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 24, sa, ea);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBasketballCourtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 896;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Terracotta outer apron + Pro Cobalt inner court
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(0, 0, 512, 896);

    const m = 34;
    const cw = 512 - m * 2;
    const ch = 896 - m * 2;
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(m, m, cw, ch);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(m, m, cw, ch);

    // Center line & center circle
    ctx.beginPath();
    ctx.moveTo(m, 448);
    ctx.lineTo(512 - m, 448);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(256, 448, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOSSCODER', 256, 448);

    // Painted Keys (top & bottom)
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(256 - 58, m, 116, 152);
    ctx.strokeRect(256 - 58, m, 116, 152);
    ctx.fillRect(256 - 58, 896 - m - 152, 116, 152);
    ctx.strokeRect(256 - 58, 896 - m - 152, 116, 152);

    // Free-throw circles
    ctx.beginPath();
    ctx.arc(256, m + 152, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 896 - m - 152, 54, 0, Math.PI * 2);
    ctx.stroke();

    // 3-Point Arcs
    ctx.beginPath();
    ctx.arc(256, m + 44, 174, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 896 - m - 44, 174, 1.12 * Math.PI, 1.88 * Math.PI);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTennisCourtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 896;
  const ctx = c.getContext('2d');
  if (ctx) {
    // US Open Green surround + Blue play box
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, 512, 896);

    const mx = 68;
    const my = 72;
    const cw = 512 - mx * 2;
    const ch = 896 - my * 2;

    ctx.fillStyle = '#0369a1';
    ctx.fillRect(mx, my, cw, ch);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(mx, my, cw, ch);

    // Singles sidelines
    const sx = mx + 44;
    const sw = cw - 88;
    ctx.beginPath();
    ctx.moveTo(sx, my);
    ctx.lineTo(sx, 896 - my);
    ctx.moveTo(sx + sw, my);
    ctx.lineTo(sx + sw, 896 - my);
    // Net line
    ctx.moveTo(mx, 448);
    ctx.lineTo(512 - mx, 448);
    // Service lines
    ctx.moveTo(sx, my + 165);
    ctx.lineTo(sx + sw, my + 165);
    ctx.moveTo(sx, 896 - my - 165);
    ctx.lineTo(sx + sw, 896 - my - 165);
    // Center service line
    ctx.moveTo(256, my + 165);
    ctx.lineTo(256, 896 - my - 165);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCricketPitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d6b484';
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 82, 42, 0.12)' : 'rgba(255, 248, 225, 0.12)';
      ctx.fillRect((i * 47) % 256, (i * 83) % 512, 4, 12);
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    // Popping & Bowling creases
    ctx.beginPath();
    ctx.moveTo(26, 62);
    ctx.lineTo(230, 62);
    ctx.moveTo(14, 92);
    ctx.lineTo(242, 92);
    ctx.moveTo(26, 450);
    ctx.lineTo(230, 450);
    ctx.moveTo(14, 420);
    ctx.lineTo(242, 420);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAthleteFigure(
  shirtHex: string,
  pantsHex: string,
  track: TrackFn
): Omit<CampusSportAthlete, 'kind' | 'cx' | 'cz' | 'rx' | 'rz' | 'speed' | 'phase' | 'idleOnly' | 'facing'> {
  const group = new THREE.Group();
  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#ecc8aa', roughness: 0.72 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.85 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.78 }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }));

  const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.56, 0.22)), shirtMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  group.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.32;
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 10, 8)), skinMat);
  head.position.y = 0.14;
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.158, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    hairMat
  );
  hair.position.y = 0.16;
  headGroup.add(hair);
  group.add(headGroup);

  const legGeo = track(new THREE.BoxGeometry(0.14, 0.58, 0.15));
  legGeo.translate(0, -0.29, 0);

  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.1, 0.7, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.1, 0.7, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const shoeGeo = track(new THREE.BoxGeometry(0.15, 0.09, 0.21));
  const ls = new THREE.Mesh(shoeGeo, shoeMat);
  ls.position.set(0, -0.58, 0.03);
  leftLeg.add(ls);
  const rs = new THREE.Mesh(shoeGeo, shoeMat);
  rs.position.set(0, -0.58, 0.03);
  rightLeg.add(rs);

  const armGeo = track(new THREE.BoxGeometry(0.1, 0.44, 0.11));
  armGeo.translate(0, -0.19, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.26, 1.22, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.26, 1.22, 0);
  group.add(rightArm);

  return { group, torso, headGroup, leftLeg, rightLeg, leftArm, rightArm };
}

export function buildCollegeOutsideGrounds(
  scene: THREE.Scene,
  track: TrackFn,
  maxAniso: number,
  stoneCurbMat: THREE.MeshStandardMaterial,
  walkwayMat: THREE.MeshStandardMaterial
): OutsideGroundsResult {
  const metalDark = track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.32 })
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.25 })
  );
  const cobaltMat = track(
    new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.25, roughness: 0.42 })
  );
  const limestoneMat = track(
    new THREE.MeshStandardMaterial({ color: '#d7dfe9', roughness: 0.72 })
  );
  const whitePaintMat = track(
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
  );
  const netMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.7,
    })
  );
  const woodBenchMat = track(
    new THREE.MeshStandardMaterial({ color: '#926038', roughness: 0.7 })
  );
  const gateLanternMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fbbf24',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );

  // ===========================================================================
  // 1. GRAND MAIN GATE BEFORE MAIN CAMPUS (z = 27.5) + APPROACH AVENUE (z = 34)
  // ===========================================================================
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 27.5);

  // Main Gate Granite Columns flanking driveway entrance (x = -4.6, +4.6)
  [-4.6, 4.6].forEach((gx) => {
    const colBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.75, 1.75)), stoneCurbMat);
    colBase.position.set(gx, 0.375, 0);
    colBase.castShadow = true;
    colBase.receiveShadow = true;
    gateGroup.add(colBase);

    const colShaft = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 4.75, 1.35)), limestoneMat);
    colShaft.position.set(gx, 3.125, 0);
    colShaft.castShadow = true;
    colShaft.receiveShadow = true;
    gateGroup.add(colShaft);

    const colAccent = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.35, 1.42)), cobaltMat);
    colAccent.position.set(gx, 5.15, 0);
    gateGroup.add(colAccent);

    const colCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.65, 0.28, 1.65)), stoneCurbMat);
    colCap.position.set(gx, 5.64, 0);
    gateGroup.add(colCap);

    const lantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 14, 12)), gateLanternMat);
    lantern.position.set(gx, 6.08, 0);
    gateGroup.add(lantern);
  });

  // Secondary pedestrian wicket pillars (x = -7.6, +7.6)
  [-7.6, 7.6].forEach((px) => {
    const pShaft = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 3.4, 0.9)), limestoneMat);
    pShaft.position.set(px, 1.7, 0);
    pShaft.castShadow = true;
    gateGroup.add(pShaft);
    const pCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.08, 0.22, 1.08)), stoneCurbMat);
    pCap.position.set(px, 3.5, 0);
    gateGroup.add(pCap);
    const pLight = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 10, 8)), gateLanternMat);
    pLight.position.set(px, 3.82, 0);
    gateGroup.add(pLight);
  });

  // Overhead Architectural Archway Bridge + Illuminated Bosscoder Main Gate Banner
  const bridgeBeam = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 0.55, 1.45)), metalDark);
  bridgeBeam.position.set(0, 5.38, 0);
  bridgeBeam.castShadow = true;
  gateGroup.add(bridgeBeam);

  const archCrown = new THREE.Mesh(track(new THREE.BoxGeometry(10.6, 0.22, 1.55)), cobaltMat);
  archCrown.position.set(0, 5.76, 0);
  gateGroup.add(archCrown);

  const gateSignTex = track(makeGateSignTexture());
  gateSignTex.anisotropy = maxAniso;
  const gateSignMat = track(new THREE.MeshStandardMaterial({ map: gateSignTex, roughness: 0.32 }));
  const gateSignFront = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 1.38, 0.16)), gateSignMat);
  gateSignFront.position.set(0, 6.52, 0.45);
  gateGroup.add(gateSignFront);

  const gateSignBack = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 1.38, 0.16)), gateSignMat);
  gateSignBack.position.set(0, 6.52, -0.45);
  gateSignBack.rotation.y = Math.PI;
  gateGroup.add(gateSignBack);

  // Open Double Wrought-Iron Entrance Gates swung wide inward (permitting smooth campus entry)
  const picketGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 2.35, 6));
  [-1, 1].forEach((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(side * 3.85, 0, 0);
    leaf.rotation.y = side * -0.95; // wide open toward courtyard

    const bottomRail = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.1, 0.08)), metalDark);
    bottomRail.position.set(-side * 1.7, 0.35, 0);
    leaf.add(bottomRail);

    const topRail = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.1, 0.08)), metalDark);
    topRail.position.set(-side * 1.7, 2.65, 0);
    leaf.add(topRail);

    for (let k = 0; k < 10; k++) {
      const px = -side * (0.28 + k * 0.32);
      const picket = new THREE.Mesh(picketGeo, metalDark);
      picket.position.set(px, 1.5, 0);
      leaf.add(picket);
    }

    const crest = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.55, 0.1)), cobaltMat);
    crest.position.set(-side * 1.7, 1.55, 0);
    crest.rotation.z = Math.PI / 4;
    leaf.add(crest);
    gateGroup.add(leaf);
  });

  // Security Gatehouse Cabin beside Main Gate (x = -9.6, z = 1.2 relative to gate)
  const booth = new THREE.Group();
  booth.position.set(-9.6, 0, 1.25);
  const boothBase = new THREE.Mesh(track(new THREE.BoxGeometry(3.1, 1.15, 2.6)), limestoneMat);
  boothBase.position.y = 0.575;
  boothBase.castShadow = true;
  booth.add(boothBase);
  const boothGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.85, 1.2, 2.35)),
    track(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.14, metalness: 0.35 }))
  );
  boothGlass.position.y = 1.75;
  booth.add(boothGlass);
  const boothRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.7, 0.24, 3.2)), metalDark);
  boothRoof.position.y = 2.48;
  boothRoof.castShadow = true;
  booth.add(boothRoof);
  const boothTrim = new THREE.Mesh(track(new THREE.BoxGeometry(3.74, 0.1, 3.24)), cobaltMat);
  boothTrim.position.y = 2.64;
  booth.add(boothTrim);
  gateGroup.add(booth);

  // Full Campus Perimeter Boundary Wall & Iron Railings (West & East of Main Gate)
  const fencePostGeo = track(new THREE.BoxGeometry(0.32, 2.35, 0.32));
  const buildFenceSegment = (startX: number, endX: number, zPos: number) => {
    const len = Math.abs(endX - startX);
    const midX = (startX + endX) * 0.5;
    const lowWall = new THREE.Mesh(track(new THREE.BoxGeometry(len, 0.95, 0.42)), limestoneMat);
    lowWall.position.set(midX, 0.475, zPos);
    lowWall.castShadow = true;
    lowWall.receiveShadow = true;
    scene.add(lowWall);

    const coping = new THREE.Mesh(track(new THREE.BoxGeometry(len + 0.1, 0.14, 0.5)), stoneCurbMat);
    coping.position.set(midX, 1.0, zPos);
    scene.add(coping);

    const railTop = new THREE.Mesh(track(new THREE.BoxGeometry(len, 0.08, 0.08)), metalDark);
    railTop.position.set(midX, 2.15, zPos);
    scene.add(railTop);

    const postCount = Math.floor(len / 4.2);
    for (let i = 0; i <= postCount; i++) {
      const px = Math.min(startX, endX) + i * (len / Math.max(1, postCount));
      const post = new THREE.Mesh(fencePostGeo, limestoneMat);
      post.position.set(px, 1.18, zPos);
      post.castShadow = true;
      scene.add(post);
    }
  };

  buildFenceSegment(-64, -7.8, 27.5);
  buildFenceSegment(7.8, 64, 27.5);

  // Side Perimeter Boundary Walls enclosing the full college sports compound
  [-64, 64].forEach((sx) => {
    const sideWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 2.1, 68)), limestoneMat);
    sideWall.position.set(sx, 1.05, -6.5);
    sideWall.receiveShadow = true;
    scene.add(sideWall);
  });

  // Main Gate Approach Boulevard & Crosswalk OUTSIDE the Gate (z = 34.0)
  const roadMat = track(new THREE.MeshStandardMaterial({ color: '#272f3d', roughness: 0.92 }));
  const outsideRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(150, 6.2)), roadMat);
  outsideRoad.rotation.x = -Math.PI / 2;
  outsideRoad.position.set(0, 0.012, 34.0);
  outsideRoad.receiveShadow = true;
  scene.add(outsideRoad);

  for (let dx = -60; dx <= 60; dx += 4.8) {
    const dash = new THREE.Mesh(track(new THREE.PlaneGeometry(2.4, 0.16)), whitePaintMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(dx, 0.018, 34.0);
    scene.add(dash);
  }
  for (let zx = -2.2; zx <= 2.2; zx += 0.72) {
    const zebra = new THREE.Mesh(track(new THREE.PlaneGeometry(0.34, 4.4)), whitePaintMat);
    zebra.rotation.x = -Math.PI / 2;
    zebra.position.set(zx, 0.02, 34.0);
    scene.add(zebra);
  }

  // Gateway Entrance Apron connecting road -> Main Gate -> Central Campus Walkway
  const gateApron = new THREE.Mesh(track(new THREE.PlaneGeometry(8.2, 8.5)), walkwayMat);
  gateApron.rotation.x = -Math.PI / 2;
  gateApron.position.set(0, 0.019, 29.8);
  gateApron.receiveShadow = true;
  scene.add(gateApron);

  // Campus Shuttle Bus & Visitor Cars parked along the Outside Boulevard before Gate
  const carGlassMat = track(new THREE.MeshStandardMaterial({ color: '#93c5fd', roughness: 0.15, metalness: 0.3 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 }));
  const headlightMat = track(new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.7 }));
  [
    { x: -16.5, z: 32.0, color: '#1d4ed8', w: 1.55, l: 3.5 },
    { x: 14.5, z: 32.0, color: '#e2e8f0', w: 1.55, l: 3.4 },
    { x: 24.5, z: 31.8, color: '#f59e0b', w: 2.1, l: 6.8 }, // Bosscoder Campus Shuttle Bus
  ].forEach((veh) => {
    const vg = new THREE.Group();
    vg.position.set(veh.x, 0.02, veh.z);
    vg.rotation.y = Math.PI / 2;
    const bMat = track(new THREE.MeshStandardMaterial({ color: veh.color, roughness: 0.32, metalness: 0.25 }));
    const isBus = veh.l > 5;
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(veh.w, isBus ? 1.75 : 0.56, veh.l)), bMat);
    body.position.y = isBus ? 1.15 : 0.48;
    body.castShadow = true;
    vg.add(body);
    const glass = new THREE.Mesh(
      track(new THREE.BoxGeometry(isBus ? veh.w + 0.04 : 1.3, isBus ? 0.68 : 0.46, isBus ? veh.l * 0.78 : 1.75)),
      carGlassMat
    );
    glass.position.set(0, isBus ? 1.52 : 0.96, isBus ? 0.2 : -0.15);
    vg.add(glass);
    [-veh.w * 0.34, veh.w * 0.34].forEach((hlx) => {
      const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.16, 0.08)), headlightMat);
      hl.position.set(hlx, 0.58, veh.l * 0.5 + 0.02);
      vg.add(hl);
    });
    for (const wx of [-veh.w * 0.48, veh.w * 0.48]) {
      for (const wz of [-veh.l * 0.32, veh.l * 0.32]) {
        const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12)), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.3, wz);
        vg.add(wheel);
      }
    }
    scene.add(vg);
  });

  scene.add(gateGroup);

  // Connecting Paved Campus Sports Pathways (linking East & West Sports Grounds to Courtyard)
  const eastSportsPath = new THREE.Mesh(track(new THREE.PlaneGeometry(38, 2.4)), walkwayMat);
  eastSportsPath.rotation.x = -Math.PI / 2;
  eastSportsPath.position.set(34, 0.017, 1.5);
  eastSportsPath.receiveShadow = true;
  scene.add(eastSportsPath);

  const westSportsPath = new THREE.Mesh(track(new THREE.PlaneGeometry(38, 2.4)), walkwayMat);
  westSportsPath.rotation.x = -Math.PI / 2;
  westSportsPath.position.set(-34, 0.017, -6.5);
  westSportsPath.receiveShadow = true;
  scene.add(westSportsPath);

  // Helper for Floodlight Masts around Sports Grounds
  const buildFloodlight = (fx: number, fz: number, lookX: number, lookZ: number) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.16, 8.2, 10)), steelMat);
    pole.position.y = 4.1;
    pole.castShadow = true;
    fg.add(pole);
    const rack = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.52, 0.25)), metalDark);
    rack.position.y = 8.25;
    fg.add(rack);
    const lampFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.36, 0.38)),
      track(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 1.5 }))
    );
    lampFace.position.set(0, 8.25, 0.14);
    fg.add(lampFace);
    fg.lookAt(lookX, 0, lookZ);
    scene.add(fg);
  };

  // ===========================================================================
  // 2. SPORTS GROUND A: FOOTBALL / SOCCER STADIUM PITCH (West-Front: x = -34, z = 10)
  // ===========================================================================
  const fbGroup = new THREE.Group();
  fbGroup.position.set(-34, 0, 10);

  const fbPad = new THREE.Mesh(track(new THREE.BoxGeometry(22.8, 0.06, 30.8)), stoneCurbMat);
  fbPad.position.y = 0.01;
  fbPad.receiveShadow = true;
  fbGroup.add(fbPad);

  const fbTex = track(makeFootballPitchTexture());
  fbTex.anisotropy = maxAniso;
  const fbPitch = new THREE.Mesh(
    track(new THREE.PlaneGeometry(21.6, 29.6)),
    track(new THREE.MeshStandardMaterial({ map: fbTex, roughness: 0.88 }))
  );
  fbPitch.rotation.x = -Math.PI / 2;
  fbPitch.position.y = 0.045;
  fbPitch.receiveShadow = true;
  fbGroup.add(fbPitch);

  // Two 3D Netted Goalposts at north & south ends (z = ±13.6)
  [-1, 1].forEach((dir) => {
    const goal = new THREE.Group();
    goal.position.set(0, 0.05, dir * 13.7);
    if (dir === -1) goal.rotation.y = Math.PI;
    const postGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 8));
    [-2.4, 2.4].forEach((gx) => {
      const post = new THREE.Mesh(postGeo, whitePaintMat);
      post.position.set(gx, 0.925, 0);
      post.castShadow = true;
      goal.add(post);
      const backBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 1.35)), whitePaintMat);
      backBar.position.set(gx, 1.82, 0.67);
      goal.add(backBar);
      const backLeg = new THREE.Mesh(postGeo, whitePaintMat);
      backLeg.position.set(gx, 0.925, 1.32);
      goal.add(backLeg);
    });
    const crossbar = new THREE.Mesh(track(new THREE.BoxGeometry(4.86, 0.1, 0.1)), whitePaintMat);
    crossbar.position.set(0, 1.85, 0);
    goal.add(crossbar);
    const backNet = new THREE.Mesh(track(new THREE.PlaneGeometry(4.8, 1.82)), netMat);
    backNet.position.set(0, 0.92, 1.32);
    goal.add(backNet);
    const topNet = new THREE.Mesh(track(new THREE.PlaneGeometry(4.8, 1.32)), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(0, 1.82, 0.66);
    goal.add(topNet);
    fbGroup.add(goal);
  });

  // 3-Tier Spectator Bleachers along West Touchline
  [0, 1, 2].forEach((tier) => {
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.36, 18)), stoneCurbMat);
    step.position.set(-12.2 - tier * 1.15, 0.18 + tier * 0.36, 0);
    step.castShadow = true;
    step.receiveShadow = true;
    fbGroup.add(step);
    const plank = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.08, 17.6)), cobaltMat);
    plank.position.set(-12.2 - tier * 1.15, 0.4 + tier * 0.36, 0);
    fbGroup.add(plank);
  });

  // 4 Corner Flags & Football on pitch
  for (const [cx, cz] of [
    [-9.8, -13.6],
    [9.8, -13.6],
    [-9.8, 13.6],
    [9.8, 13.6],
  ]) {
    const fp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6)), whitePaintMat);
    fp.position.set(cx, 0.55, cz);
    fbGroup.add(fp);
    const flag = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.38, 0.24)),
      track(new THREE.MeshStandardMaterial({ color: '#f59e0b', side: THREE.DoubleSide }))
    );
    flag.position.set(cx + 0.19, 0.98, cz);
    fbGroup.add(flag);
  }
  const soccerBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 12, 10)), whitePaintMat);
  soccerBall.position.set(0, 0.28, 0);
  soccerBall.castShadow = true;
  fbGroup.add(soccerBall);
  scene.add(fbGroup);

  buildFloodlight(-46, -5, -34, 10);
  buildFloodlight(-46, 24, -34, 10);

  // ===========================================================================
  // 3. SPORTS GROUND B: PRO BASKETBALL COURT (East-Front: x = 28, z = 12)
  // ===========================================================================
  const bbGroup = new THREE.Group();
  bbGroup.position.set(28, 0, 12);

  const bbPad = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 0.08, 22.8)), stoneCurbMat);
  bbPad.position.y = 0.02;
  bbPad.receiveShadow = true;
  bbGroup.add(bbPad);

  const bbTex = track(makeBasketballCourtTexture());
  bbTex.anisotropy = maxAniso;
  const bbSurface = new THREE.Mesh(
    track(new THREE.PlaneGeometry(14.4, 22.0)),
    track(new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.48 }))
  );
  bbSurface.rotation.x = -Math.PI / 2;
  bbSurface.position.y = 0.065;
  bbSurface.receiveShadow = true;
  bbGroup.add(bbSurface);

  // Cantilevered Basketball Hoop Standards (both baselines z = ±9.9)
  const rimMat = track(new THREE.MeshStandardMaterial({ color: '#ea580c', metalness: 0.45, roughness: 0.35 }));
  const boardGlassMat = track(
    new THREE.MeshStandardMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.7, roughness: 0.12 })
  );
  [-1, 1].forEach((dir) => {
    const hoop = new THREE.Group();
    hoop.position.set(0, 0.06, dir * 10.2);
    if (dir === 1) hoop.rotation.y = Math.PI;

    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 3.65, 10)), metalDark);
    pole.position.set(0, 1.825, -0.45);
    pole.castShadow = true;
    hoop.add(pole);

    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.14, 1.05)), metalDark);
    arm.position.set(0, 3.45, 0.08);
    hoop.add(arm);

    const board = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 1.08, 0.06)), boardGlassMat);
    board.position.set(0, 3.48, 0.6);
    hoop.add(board);

    const boardFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 1.15, 0.04)), whitePaintMat);
    boardFrame.position.set(0, 3.48, 0.56);
    hoop.add(boardFrame);

    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.26, 0.032, 8, 20)), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 3.12, 0.92);
    hoop.add(rim);

    const netCone = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.14, 0.42, 12, 1, true)),
      netMat
    );
    netCone.position.set(0, 2.9, 0.92);
    hoop.add(netCone);
    bbGroup.add(hoop);
  });

  // Basketball Team Benches
  [-8.3, 8.3].forEach((bx) => {
    const bench = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.48, 5.2)), woodBenchMat);
    bench.position.set(bx, 0.24, 0);
    bench.castShadow = true;
    bbGroup.add(bench);
  });
  scene.add(bbGroup);
  buildFloodlight(37, 23, 28, 12);

  // ===========================================================================
  // 4. SPORTS GROUND C: TWIN TENNIS COURTS (East-Rear: x = 32, z = -14)
  // ===========================================================================
  const tnGroup = new THREE.Group();
  tnGroup.position.set(32, 0, -14);

  const tnPad = new THREE.Mesh(track(new THREE.BoxGeometry(27.5, 0.08, 23.2)), stoneCurbMat);
  tnPad.position.y = 0.02;
  tnPad.receiveShadow = true;
  tnGroup.add(tnPad);

  const tnTex = track(makeTennisCourtTexture());
  tnTex.anisotropy = maxAniso;
  const tnSurfaceMat = track(new THREE.MeshStandardMaterial({ map: tnTex, roughness: 0.56 }));

  [-6.4, 6.4].forEach((courtOffsetX) => {
    const court = new THREE.Mesh(track(new THREE.PlaneGeometry(12.2, 21.8)), tnSurfaceMat);
    court.rotation.x = -Math.PI / 2;
    court.position.set(courtOffsetX, 0.065, 0);
    court.receiveShadow = true;
    tnGroup.add(court);

    // Center Tennis Net & Posts
    [-4.6, 4.6].forEach((px) => {
      const np = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8)), metalDark);
      np.position.set(courtOffsetX + px, 0.54, 0);
      tnGroup.add(np);
    });
    const meshNet = new THREE.Mesh(track(new THREE.PlaneGeometry(9.2, 0.88)), netMat);
    meshNet.position.set(courtOffsetX, 0.52, 0);
    tnGroup.add(meshNet);
    const tape = new THREE.Mesh(track(new THREE.BoxGeometry(9.25, 0.07, 0.05)), whitePaintMat);
    tape.position.set(courtOffsetX, 0.96, 0);
    tnGroup.add(tape);
  });

  // Umpire High Chair between the twin tennis courts
  const umpChair = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 1.85, 0.8)), steelMat);
  umpChair.position.set(0, 0.95, 0);
  umpChair.castShadow = true;
  tnGroup.add(umpChair);

  // Corner chain-link backstop posts
  for (const [fx, fz] of [
    [-13.4, -11.2],
    [13.4, -11.2],
    [-13.4, 11.2],
    [13.4, 11.2],
  ]) {
    const fp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.08, 3.2, 8)), metalDark);
    fp.position.set(fx, 1.6, fz);
    tnGroup.add(fp);
  }
  scene.add(tnGroup);
  buildFloodlight(46, -24, 32, -14);

  // ===========================================================================
  // 5. SPORTS GROUND D: CRICKET GROUND OVAL + PITCH + PRACTICE NETS (West-Rear: x = -34, z = -22)
  // ===========================================================================
  const crGroup = new THREE.Group();
  crGroup.position.set(-34, 0, -22);

  const crOutfield = new THREE.Mesh(
    track(new THREE.CircleGeometry(17.5, 48)),
    track(new THREE.MeshStandardMaterial({ color: '#2d7a3e', roughness: 0.9 }))
  );
  crOutfield.rotation.x = -Math.PI / 2;
  crOutfield.position.y = 0.025;
  crOutfield.receiveShadow = true;
  crGroup.add(crOutfield);

  const crBoundary = new THREE.Mesh(
    track(new THREE.RingGeometry(17.15, 17.45, 48)),
    whitePaintMat
  );
  crBoundary.rotation.x = -Math.PI / 2;
  crBoundary.position.y = 0.036;
  crGroup.add(crBoundary);

  const crPitchTex = track(makeCricketPitchTexture());
  crPitchTex.anisotropy = maxAniso;
  const crPitch = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.6, 12.2)),
    track(new THREE.MeshStandardMaterial({ map: crPitchTex, roughness: 0.85 }))
  );
  crPitch.rotation.x = -Math.PI / 2;
  crPitch.position.y = 0.044;
  crPitch.receiveShadow = true;
  crGroup.add(crPitch);

  // Twin Cricket Wicket Stump Sets
  const stumpMat = track(new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 }));
  [-4.9, 4.9].forEach((wz) => {
    [-0.14, 0, 0.14].forEach((wx) => {
      const stump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6)), stumpMat);
      stump.position.set(wx, 0.4, wz);
      crGroup.add(stump);
    });
    const bail = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.03, 0.03)), stumpMat);
    bail.position.set(0, 0.77, wz);
    crGroup.add(bail);
  });

  // Shaded Practice Batting Net Cage beside Cricket Oval
  const netCage = new THREE.Group();
  netCage.position.set(-20, 0, 1);
  const cageMat = track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }));
  const cageFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(5.5, 11)), cageMat);
  cageFloor.rotation.x = -Math.PI / 2;
  cageFloor.position.y = 0.035;
  netCage.add(cageFloor);
  [-2.6, 0, 2.6].forEach((cx) => {
    [-5.2, 0, 5.2].forEach((cz) => {
      const cp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6)), steelMat);
      cp.position.set(cx, 1.6, cz);
      netCage.add(cp);
    });
  });
  const cageTopNet = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, 10.4)), netMat);
  cageTopNet.rotation.x = Math.PI / 2;
  cageTopNet.position.y = 3.18;
  netCage.add(cageTopNet);
  crGroup.add(netCage);
  scene.add(crGroup);

  // ===========================================================================
  // 6. SPORTS GROUND E: SAND VOLLEYBALL COURT (East-Front Corner: x = 47, z = 12)
  // ===========================================================================
  const vbGroup = new THREE.Group();
  vbGroup.position.set(47, 0, 12);

  const vbFrame = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 0.14, 18.8)), woodBenchMat);
  vbFrame.position.y = 0.05;
  vbFrame.receiveShadow = true;
  vbGroup.add(vbFrame);

  const vbSand = new THREE.Mesh(
    track(new THREE.PlaneGeometry(10.6, 18.0)),
    track(new THREE.MeshStandardMaterial({ color: '#eab676', roughness: 0.96 }))
  );
  vbSand.rotation.x = -Math.PI / 2;
  vbSand.position.y = 0.125;
  vbSand.receiveShadow = true;
  vbGroup.add(vbSand);

  // Court tape lines
  const tapeH = track(new THREE.PlaneGeometry(8.2, 0.1));
  const tapeV = track(new THREE.PlaneGeometry(0.1, 15.6));
  [-7.8, 7.8].forEach((tz) => {
    const ln = new THREE.Mesh(tapeH, cobaltMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(0, 0.135, tz);
    vbGroup.add(ln);
  });
  [-4.1, 4.1].forEach((tx) => {
    const ln = new THREE.Mesh(tapeV, cobaltMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(tx, 0.135, 0);
    vbGroup.add(ln);
  });

  // High Volleyball Net & Poles
  [-4.6, 4.6].forEach((px) => {
    const vp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8)), steelMat);
    vp.position.set(px, 1.3, 0);
    vbGroup.add(vp);
  });
  const vbNet = new THREE.Mesh(track(new THREE.PlaneGeometry(9.2, 0.95)), netMat);
  vbNet.position.set(0, 1.92, 0);
  vbGroup.add(vbNet);
  const vbTop = new THREE.Mesh(track(new THREE.BoxGeometry(9.25, 0.08, 0.05)), whitePaintMat);
  vbTop.position.set(0, 2.38, 0);
  vbGroup.add(vbTop);
  scene.add(vbGroup);

  // ===========================================================================
  // 7. ANIMATED CAMPUS ATHLETES, GATE SECURITY & SPORTS SPECTATORS
  // ===========================================================================
  const athleteSpecs: Array<{
    kind: CampusSportAthlete['kind'];
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    shirt: string;
    pants: string;
    idleOnly?: boolean;
    facing?: number;
  }> = [
    { kind: 'football', cx: -34, cz: 7, rx: 5.5, rz: 4.5, speed: 0.72, phase: 0.2, shirt: '#dc2626', pants: '#0f172a' },
    { kind: 'football', cx: -33, cz: 14, rx: 4.8, rz: 4.0, speed: -0.68, phase: 2.1, shirt: '#2563eb', pants: '#0f172a' },
    { kind: 'football', cx: -36, cz: 2, rx: 3.6, rz: 3.2, speed: 0.8, phase: 4.0, shirt: '#dc2626', pants: '#1e293b' },
    { kind: 'basketball', cx: 28, cz: 10, rx: 3.6, rz: 4.6, speed: 0.85, phase: 0.6, shirt: '#f97316', pants: '#1e293b' },
    { kind: 'basketball', cx: 28, cz: 14, rx: 3.2, rz: 4.0, speed: -0.78, phase: 3.1, shirt: '#0ea5e9', pants: '#1e293b' },
    { kind: 'tennis', cx: 25.6, cz: -14, rx: 2.2, rz: 4.5, speed: 0.9, phase: 1.0, shirt: '#ffffff', pants: '#1e3a8a' },
    { kind: 'cricket', cx: -34, cz: -22, rx: 8.5, rz: 8.5, speed: 0.45, phase: 0.8, shirt: '#f8fafc', pants: '#f1f5f9' },
    { kind: 'cricket', cx: -34, cz: -22, rx: 11.2, rz: 10.5, speed: -0.38, phase: 2.8, shirt: '#f8fafc', pants: '#e2e8f0' },
    // Campus Main Gate Security Officer standing inside gatehouse entrance
    { kind: 'guard', cx: -6.1, cz: 25.4, rx: 0, rz: 0, speed: 0, phase: 0.4, shirt: '#1e3a8a', pants: '#0f172a', idleOnly: true, facing: 0.48 },
    // Spectators watching Football & Basketball courts
    { kind: 'spectator', cx: -21.2, cz: 8.8, rx: 0, rz: 0, speed: 0, phase: 1.3, shirt: '#0284c7', pants: '#1e293b', idleOnly: true, facing: -Math.PI / 2 },
    { kind: 'spectator', cx: -21.2, cz: 10.1, rx: 0, rz: 0, speed: 0, phase: 2.7, shirt: '#f59e0b', pants: '#334155', idleOnly: true, facing: -Math.PI / 2 - 0.18 },
    { kind: 'spectator', cx: 19.3, cz: 12.2, rx: 0, rz: 0, speed: 0, phase: 3.9, shirt: '#10b981', pants: '#1e293b', idleOnly: true, facing: Math.PI / 2 },
  ];

  const athletes: CampusSportAthlete[] = athleteSpecs.map((spec) => {
    const fig = makeAthleteFigure(spec.shirt, spec.pants, track);
    fig.group.position.set(spec.cx, 0, spec.cz);
    if (typeof spec.facing === 'number') {
      fig.group.rotation.y = spec.facing;
    }
    scene.add(fig.group);
    return { ...fig, ...spec };
  });

  return { athletes, gateLanternMat };
}
