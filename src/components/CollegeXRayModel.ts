import * as THREE from 'three';

export type XRayViewMode = 'xray' | 'ghosted' | 'dollhouse' | 'cutout';

export interface CollegeFloorSpec {
  id: string;
  code: string;
  name: string;
  description: string;
  accent: string;
  rooms: string[];
  underConstruction?: boolean;
}

export const COLLEGE_FLOORS: CollegeFloorSpec[] = [
  {
    id: 'b1',
    code: 'B1',
    name: 'Basement',
    description: 'Parking area with driveway ramp and an indoor Table Tennis court',
    accent: '#38bdf8',
    rooms: ['Parking Area & Entry Ramp', 'Vehicle & Scooter Bays', 'Table Tennis Court (2 Tables)'],
  },
  {
    id: 'gf',
    code: 'GF',
    name: 'Ground Floor',
    description: '5 furnished classrooms and the main reception lobby area',
    accent: '#4a66c4',
    rooms: ['Main Reception & Visitor Lounge', '5 Classrooms (G-01 to G-05)'],
  },
  {
    id: 'f1',
    code: '1F',
    name: '1st Floor',
    description: '4 classrooms alongside 3 dedicated Physics, Chemistry, and Computer labs',
    accent: '#10b981',
    rooms: ['4 Classrooms (101–104)', 'Chemistry Wet Lab', 'Physics & Optics Lab', 'Computer Lab'],
  },
  {
    id: 'f2',
    code: '2F',
    name: '2nd Floor',
    description: 'Faculty staff room with conference zone and a big multi-aisle library',
    accent: '#a855f7',
    rooms: ['Faculty Staff Room & Lockers', 'Big Library (6 Book Aisles & Study Hall)'],
  },
  {
    id: 'f3',
    code: '3F',
    name: '3rd Floor',
    description: 'Grand seminar hall featuring a raised stage, wide screen, and tiered seating',
    accent: '#f59e0b',
    rooms: ['Raised Presentation Stage & Screen', '5-Tier Auditorium Seminar Seating'],
  },
  {
    id: 'f4',
    code: '4F',
    name: '4th Floor',
    description: 'Currently under construction with concrete framing, scaffolding, and brick pallets',
    accent: '#f97316',
    rooms: ['Under Construction', 'Scaffolding & Exposed Rebar', 'Brick Pallets & Safety Cones'],
    underConstruction: true,
  },
  {
    id: 'f5',
    code: '5F',
    name: '5th Floor',
    description: 'Currently under construction with structural steelwork, formwork, and tower crane',
    accent: '#fb923c',
    rooms: ['Under Construction', 'Steel Formwork & Safety Barriers', 'Active Jib Crane & Work Lights'],
    underConstruction: true,
  },
  {
    id: 'f6',
    code: '6F',
    name: '6th Floor',
    description: 'Final floor housing a big student dining mess and a full-service canteen',
    accent: '#ec4899',
    rooms: ['Big Dining Mess (8 Table Rows)', 'Canteen Counter & Kitchen', 'Coolers & Café Terrace'],
  },
];

export const FLOOR_HEIGHT = 2.4;
export const BLDG_W = 16.4;
export const BLDG_D = 10.0;
const _worldPos = new THREE.Vector3();

interface ManagedMaterialRecord {
  material: THREE.MeshStandardMaterial;
  role: 'slab' | 'frontWall' | 'backWall' | 'partition' | 'interior' | 'roof' | 'glass';
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  baseOpacity: number;
  baseTransparent: boolean;
  floorIndex: number;
}

interface FloorRuntime {
  spec: CollegeFloorSpec;
  index: number;
  baseY: number;
  group: THREE.Group;
  edgeLines: THREE.LineSegments[];
  edgeMaterials: THREE.LineBasicMaterial[];
}

export interface CollegeXRayRig {
  root: THREE.Group;
  floors: FloorRuntime[];
  hitMeshes: THREE.Mesh[];
  clipPlaneY: THREE.Plane;
  clipPlaneX: THREE.Plane;
  setVisualMode: (mode: XRayViewMode, highlightedFloorIndex: number | null) => void;
  update: (
    dt: number,
    elapsed: number,
    explodeAmount: number,
    cutRatio: number,
    mode: XRayViewMode,
    cornerCut: boolean
  ) => void;
}

function makeFloorPlaqueTexture(code: string, floorName: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 124, canvas.height);

    ctx.fillStyle = '#090d16';
    ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, 62, canvas.height / 2 + 2);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.font = '800 36px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(floorName.toUpperCase(), 146, canvas.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeZoneBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(title, canvas.width / 2, canvas.height * 0.38);
    ctx.fillStyle = accentHex;
    ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, canvas.width / 2, canvas.height * 0.72);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSeminarScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 488, 232);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('BOSSCODER SCHOOL OF TECHNOLOGY', 34, 62);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('SYSTEM ARCHITECTURE SEMINAR', 34, 114);

    // Mini chart bars inside screen
    [130, 175, 115, 200, 160].forEach((h, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#818cf8';
      ctx.fillRect(36 + i * 52, 224 - h * 0.4, 34, h * 0.4);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCollegeXRayRig(
  track: <T extends { dispose: () => void }>(item: T) => T,
  maxAnisotropy = 4
): CollegeXRayRig {
  const root = new THREE.Group();
  const clipPlaneY = new THREE.Plane(new THREE.Vector3(0, -1, 0), 999);
  const clipPlaneX = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 999);
  const clipPlanes = [clipPlaneY, clipPlaneX];

  const managedMats: ManagedMaterialRecord[] = [];
  const floors: FloorRuntime[] = [];
  const hitMeshes: THREE.Mesh[] = [];

  const registerMat = (
    opts: THREE.MeshStandardMaterialParameters,
    role: ManagedMaterialRecord['role'],
    floorIndex: number,
    clippable = true
  ): THREE.MeshStandardMaterial => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        ...opts,
        clippingPlanes: clippable ? clipPlanes : [],
        clipShadows: clippable,
        side:
          role === 'frontWall' || role === 'backWall' || role === 'roof'
            ? THREE.DoubleSide
            : (opts.side ?? THREE.FrontSide),
      })
    );
    managedMats.push({
      material: mat,
      role,
      baseColor: mat.color.clone(),
      baseEmissive: mat.emissive.clone(),
      baseEmissiveIntensity: mat.emissiveIntensity,
      baseOpacity: opts.opacity ?? 1,
      baseTransparent: Boolean(opts.transparent),
      floorIndex,
    });
    return mat;
  };

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = false
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    if (castShadow) mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addEdgeWire = (
    targetMesh: THREE.Mesh,
    floorRuntime: FloorRuntime,
    colorHex: string,
    opacity = 0.75
  ) => {
    const edges = track(new THREE.EdgesGeometry(targetMesh.geometry, 20));
    const lineMat = track(
      new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
      })
    );
    const lines = new THREE.LineSegments(edges, lineMat);
    lines.position.copy(targetMesh.position);
    lines.rotation.copy(targetMesh.rotation);
    floorRuntime.group.add(lines);
    floorRuntime.edgeLines.push(lines);
    floorRuntime.edgeMaterials.push(lineMat);
  };

  const populateClassroom = (
    parent: THREE.Object3D,
    cx: number,
    cz: number,
    floorIdx: number,
    boardOnNorth = true
  ) => {
    const deskWood = registerMat({ color: '#c89b6e', roughness: 0.7 }, 'interior', floorIdx);
    const steelLeg = registerMat({ color: '#475569', metalness: 0.5, roughness: 0.45 }, 'interior', floorIdx);
    const chairBlue = registerMat({ color: '#4a66c4', roughness: 0.62 }, 'interior', floorIdx);
    const boardMat = registerMat({ color: '#14532d', roughness: 0.55 }, 'interior', floorIdx);
    const frameMat = registerMat({ color: '#d4a373', roughness: 0.65 }, 'interior', floorIdx);

    const wallOffset = boardOnNorth ? -1.48 : 1.48;
    // Chalkboard + wood frame
    addBox(parent, 1.92, 0.84, 0.05, cx, 1.38, cz + wallOffset, frameMat);
    addBox(parent, 1.78, 0.72, 0.06, cx, 1.38, cz + wallOffset, boardMat);

    // Teacher podium + chair
    const podiumZ = cz + (boardOnNorth ? -0.98 : 0.98);
    addBox(parent, 0.92, 0.06, 0.48, cx - 0.55, 0.62, podiumZ, deskWood);
    addBox(parent, 0.84, 0.58, 0.4, cx - 0.55, 0.31, podiumZ, steelLeg);

    // 2 rows x 3 cols student desks & chairs
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const dx = cx - 0.82 + col * 0.82;
        const dz = cz + (boardOnNorth ? -0.14 + row * 0.88 : 0.14 - row * 0.88);
        addBox(parent, 0.56, 0.06, 0.36, dx, 0.46, dz, deskWood);
        addBox(parent, 0.48, 0.42, 0.05, dx, 0.24, dz - 0.12, steelLeg);
        addBox(parent, 0.48, 0.42, 0.05, dx, 0.24, dz + 0.12, steelLeg);
        const seatZ = dz + (boardOnNorth ? 0.3 : -0.3);
        addBox(parent, 0.32, 0.06, 0.28, dx, 0.3, seatZ, chairBlue);
        addBox(parent, 0.32, 0.28, 0.05, dx, 0.44, seatZ + (boardOnNorth ? 0.12 : -0.12), chairBlue);
      }
    }
  };

  const craneJibPivot = new THREE.Group();
  let hasCrane = false;
  const beaconMeshes: THREE.Mesh[] = [];

  COLLEGE_FLOORS.forEach((spec, idx) => {
    const fg = new THREE.Group();
    const baseY = idx * FLOOR_HEIGHT;
    fg.position.y = baseY;
    root.add(fg);

    const floorRuntime: FloorRuntime = {
      spec,
      index: idx,
      baseY,
      group: fg,
      edgeLines: [],
      edgeMaterials: [],
    };
    floors.push(floorRuntime);

    // Structural Floor Slab
    const slabColor = idx === 0 ? '#1e293b' : spec.underConstruction ? '#64748b' : '#dbe3ec';
    const slabMat = registerMat({ color: slabColor, roughness: 0.82 }, 'slab', idx);
    const slab = addBox(fg, BLDG_W, 0.16, BLDG_D, 0, 0.08, 0, slabMat);
    addEdgeWire(slab, floorRuntime, spec.accent, 0.85);

    // Raycast Hit Box per floor
    const hitMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(BLDG_W + 0.35, FLOOR_HEIGHT, BLDG_D + 0.35)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitMesh.position.set(0, FLOOR_HEIGHT * 0.5, 0);
    hitMesh.userData.floorIndex = idx;
    fg.add(hitMesh);
    hitMeshes.push(hitMesh);

    // Structural Columns
    const colMat = registerMat(
      { color: spec.underConstruction ? '#64748b' : '#cbd5e1', roughness: 0.72, metalness: 0.18 },
      'interior',
      idx
    );
    const pillarH = FLOOR_HEIGHT - 0.16;
    for (const px of [-BLDG_W / 2 + 0.26, -2.6, 2.6, BLDG_W / 2 - 0.26]) {
      for (const pz of [-BLDG_D / 2 + 0.26, BLDG_D / 2 - 0.26]) {
        addBox(fg, 0.32, pillarH, 0.32, px, 0.16 + pillarH / 2, pz, colMat);
      }
    }

    // Shared Vertical Lift & Stair Core at rear-left junction (except Seminar stage overlap)
    if (idx !== 4) {
      const shaftGlass = registerMat(
        { color: '#60a5fa', transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0.2 },
        'interior',
        idx
      );
      const stairConcrete = registerMat({ color: '#94a3b8', roughness: 0.85 }, 'interior', idx);
      addBox(fg, 1.35, pillarH, 1.25, -7.2, 0.16 + pillarH / 2, -4.0, shaftGlass);
      // Slanted stair run beside lift
      const stairRun = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.16, 2.4)), stairConcrete);
      stairRun.position.set(-6.05, FLOOR_HEIGHT * 0.52, -3.7);
      stairRun.rotation.x = 0.55;
      fg.add(stairRun);
    }

    // Clean Floor Name Plaque on Front-Left Exterior Edge (ONLY floor name + level code)
    const plaqueTex = track(makeFloorPlaqueTexture(spec.code, spec.name, spec.accent));
    plaqueTex.anisotropy = maxAnisotropy;
    const plaqueMat = track(
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.35,
        clippingPlanes: [],
      })
    );
    const plaque = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 0.56, 0.08)), plaqueMat);
    plaque.position.set(-BLDG_W / 2 - 0.12, FLOOR_HEIGHT * 0.52, BLDG_D / 2 - 1.65);
    plaque.rotation.y = -Math.PI / 2;
    fg.add(plaque);

    // Exterior Envelope Walls
    if (!spec.underConstruction) {
      const extFrontMat = registerMat(
        {
          color: idx === 0 ? '#334155' : '#d8e0ea',
          roughness: 0.58,
          metalness: 0.08,
          transparent: true,
          opacity: 1,
        },
        'frontWall',
        idx
      );
      const extBackMat = registerMat(
        {
          color: idx === 0 ? '#1e293b' : '#c6d1de',
          roughness: 0.72,
          transparent: true,
          opacity: 1,
        },
        'backWall',
        idx
      );
      const extGlassMat = registerMat(
        {
          color: '#7dd3fc',
          roughness: 0.14,
          metalness: 0.25,
          transparent: true,
          opacity: 0.42,
        },
        'glass',
        idx
      );

      const backWall = addBox(
        fg,
        BLDG_W,
        pillarH,
        0.16,
        0,
        0.16 + pillarH / 2,
        -BLDG_D / 2 + 0.08,
        extBackMat
      );
      addEdgeWire(backWall, floorRuntime, '#94a3b8', 0.3);

      const leftWall = addBox(
        fg,
        0.16,
        pillarH,
        BLDG_D,
        -BLDG_W / 2 + 0.08,
        0.16 + pillarH / 2,
        0,
        extBackMat
      );
      addEdgeWire(leftWall, floorRuntime, '#94a3b8', 0.3);

      const frontWall = addBox(
        fg,
        BLDG_W,
        pillarH * 0.38,
        0.14,
        0,
        0.16 + pillarH * 0.19,
        BLDG_D / 2 - 0.07,
        extFrontMat
      );
      const frontGlass = addBox(
        fg,
        BLDG_W - 0.6,
        pillarH * 0.6,
        0.08,
        0,
        0.16 + pillarH * 0.68,
        BLDG_D / 2 - 0.07,
        extGlassMat
      );
      const rightWall = addBox(
        fg,
        0.14,
        pillarH * 0.38,
        BLDG_D,
        BLDG_W / 2 - 0.07,
        0.16 + pillarH * 0.19,
        0,
        extFrontMat
      );
      const rightGlass = addBox(
        fg,
        0.08,
        pillarH * 0.6,
        BLDG_D - 0.6,
        BLDG_W / 2 - 0.07,
        0.16 + pillarH * 0.68,
        0,
        extGlassMat
      );

      addEdgeWire(frontWall, floorRuntime, spec.accent, 0.45);
      addEdgeWire(frontGlass, floorRuntime, spec.accent, 0.45);
      addEdgeWire(rightWall, floorRuntime, spec.accent, 0.45);
      addEdgeWire(rightGlass, floorRuntime, spec.accent, 0.45);
    }

    const partMat = registerMat({ color: '#e5ebf2', roughness: 0.68 }, 'partition', idx);

    // =========================================================================
    // FLOOR INTERIORS
    // =========================================================================
    if (idx === 0) {
      // BASEMENT: Parking Area + Table Tennis Court
      const paintWhite = registerMat({ color: '#f8fafc', roughness: 0.65 }, 'interior', idx);
      const asphaltMat = registerMat({ color: '#1e293b', roughness: 0.9 }, 'interior', idx);
      const ttFloorMat = registerMat({ color: '#1d4ed8', roughness: 0.68 }, 'interior', idx);
      const ttGreenMat = registerMat({ color: '#15803d', roughness: 0.44 }, 'interior', idx);
      const wheelMat = registerMat({ color: '#0f172a', roughness: 0.85 }, 'interior', idx);
      const glassCarMat = registerMat({ color: '#bae6fd', roughness: 0.18, metalness: 0.25 }, 'interior', idx);
      const headlightMat = registerMat({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 0.8 }, 'interior', idx);
      const rampMat = registerMat({ color: '#475569', roughness: 0.85 }, 'interior', idx);
      const safetyYellow = registerMat({ color: '#eab308', roughness: 0.45 }, 'interior', idx);
      const paddleRed = registerMat({ color: '#ef4444', roughness: 0.5 }, 'interior', idx);

      addBox(fg, 9.2, 0.04, BLDG_D - 0.5, -3.2, 0.18, 0, asphaltMat);
      for (let b = 0; b < 5; b++) {
        addBox(fg, 0.07, 0.02, 2.8, -6.9 + b * 1.75, 0.21, -2.55, paintWhite);
        addBox(fg, 0.85, 0.07, 0.12, -6.05 + b * 1.75, 0.22, -3.7, safetyYellow);
      }

      const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.14, 3.8)), rampMat);
      ramp.position.set(-6.5, 0.58, 2.25);
      ramp.rotation.x = 0.24;
      fg.add(ramp);

      [-3.5, 0.2].forEach((cx) => {
        addBox(fg, 0.44, 0.55, 0.44, cx, 0.68, 0.25, safetyYellow);
      });

      const carColors = ['#3b82f6', '#ef4444', '#f8fafc', '#10b981'];
      [
        [-6.05, -2.55, 0],
        [-4.3, -2.55, 0],
        [-2.55, -2.55, 0],
        [-2.45, 2.45, Math.PI],
      ].forEach(([cx, cz, rotY], ci) => {
        const carGroup = new THREE.Group();
        carGroup.position.set(cx, 0.2, cz);
        carGroup.rotation.y = rotY;
        const bodyMat = registerMat({ color: carColors[ci], roughness: 0.3, metalness: 0.4 }, 'interior', idx);
        addBox(carGroup, 1.18, 0.4, 2.24, 0, 0.32, 0, bodyMat, true);
        addBox(carGroup, 0.96, 0.34, 1.12, 0, 0.67, -0.08, glassCarMat);
        addBox(carGroup, 0.22, 0.1, 0.06, -0.38, 0.34, 1.12, headlightMat);
        addBox(carGroup, 0.22, 0.1, 0.06, 0.38, 0.34, 1.12, headlightMat);
        for (const wx of [-0.57, 0.57]) {
          for (const wz of [-0.68, 0.68]) {
            const wMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12)), wheelMat);
            wMesh.rotation.z = Math.PI / 2;
            wMesh.position.set(wx, 0.18, wz);
            carGroup.add(wMesh);
          }
        }
        fg.add(carGroup);
      });

      // Divider curb
      addBox(fg, 0.22, 1.65, BLDG_D - 1.6, 1.45, 0.98, 0, partMat);

      // Table Tennis Sports Court
      addBox(fg, 6.0, 0.04, BLDG_D - 0.8, 4.75, 0.18, 0, ttFloorMat);
      addBox(fg, 5.5, 0.02, 0.06, 4.75, 0.21, -3.9, paintWhite);
      addBox(fg, 5.5, 0.02, 0.06, 4.75, 0.21, 3.9, paintWhite);
      addBox(fg, 0.06, 0.02, 7.8, 2.0, 0.21, 0, paintWhite);
      addBox(fg, 0.06, 0.02, 7.8, 7.5, 0.21, 0, paintWhite);

      [-2.05, 2.05].forEach((tz) => {
        const tt = new THREE.Group();
        tt.position.set(4.75, 0.2, tz);
        addBox(tt, 2.65, 0.07, 1.48, 0, 0.74, 0, ttGreenMat, true);
        addBox(tt, 2.65, 0.015, 0.03, 0, 0.785, 0, paintWhite);
        addBox(tt, 0.03, 0.015, 1.48, 0, 0.785, 0, paintWhite);
        addBox(tt, 0.04, 0.19, 1.56, 0, 0.86, 0, paintWhite);
        addBox(tt, 0.2, 0.03, 0.14, -0.95, 0.79, 0.25, paddleRed);
        addBox(tt, 0.2, 0.03, 0.14, 0.95, 0.79, -0.25, wheelMat);
        for (const lx of [-0.98, 0.98]) {
          for (const lz of [-0.58, 0.58]) {
            addBox(tt, 0.06, 0.72, 0.06, lx, 0.36, lz, wheelMat);
          }
        }
        fg.add(tt);
      });

      // Illuminated "TABLE TENNIS · CLICK TO PLAY" court plaque & clickable hit zone
      const ttSignTex = track(
        makeZoneBannerTexture('TABLE TENNIS COURT', 'CLICK COURT TO PLAY', '#0f172a', '#38bdf8')
      );
      ttSignTex.anisotropy = maxAnisotropy;
      const ttSign = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.6, 0.54, 0.06)),
        track(new THREE.MeshStandardMaterial({ map: ttSignTex, roughness: 0.35, clippingPlanes: clipPlanes }))
      );
      ttSign.position.set(4.75, 1.68, -4.35);
      fg.add(ttSign);

      const ttHit = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.8, FLOOR_HEIGHT - 0.1, BLDG_D - 0.8)),
        track(new THREE.MeshBasicMaterial({ visible: false }))
      );
      ttHit.position.set(4.75, FLOOR_HEIGHT * 0.5, 0);
      ttHit.userData.floorIndex = idx;
      ttHit.userData.isBasementTT = true;
      fg.add(ttHit);
      hitMeshes.push(ttHit);
    } else if (idx === 1) {
      // GROUND FLOOR: Reception Area + 5 Classrooms
      const woodMat = registerMat({ color: '#b47d4e', roughness: 0.62 }, 'interior', idx);
      const sofaMat = registerMat({ color: '#4a66c4', roughness: 0.78 }, 'interior', idx);
      const carpetMat = registerMat({ color: '#cbd5e1', roughness: 0.88 }, 'interior', idx);
      const plantMat = registerMat({ color: '#15803d', roughness: 0.75 }, 'interior', idx);

      addBox(fg, 4.9, 0.03, 4.2, -5.45, 0.175, 2.5, carpetMat);
      addBox(fg, 2.55, 0.94, 0.56, -5.25, 0.63, 1.55, woodMat, true);
      addBox(fg, 0.56, 0.94, 1.55, -6.25, 0.63, 2.15, woodMat, true);
      addBox(fg, 1.9, 0.46, 0.66, -4.65, 0.39, 3.75, sofaMat);
      addBox(fg, 0.9, 0.3, 0.55, -6.55, 0.31, 3.65, woodMat);
      addBox(fg, 0.35, 0.72, 0.35, -3.55, 0.52, 1.65, plantMat);

      // Bosscoder reception banner behind desk
      const recTex = track(
        makeZoneBannerTexture('BOSSCODER', 'RECEPTION DESK', '#1e293b', '#849eee')
      );
      recTex.anisotropy = maxAnisotropy;
      const recBoard = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.1, 0.62, 0.06)),
        track(new THREE.MeshStandardMaterial({ map: recTex, roughness: 0.35, clippingPlanes: clipPlanes }))
      );
      recBoard.position.set(-5.25, 1.4, 0.6);
      fg.add(recBoard);

      // Partition hallway with door gaps
      addBox(fg, 12.6, 1.32, 0.12, 1.6, 0.82, -0.35, partMat);
      addBox(fg, 10.0, 1.32, 0.12, 2.9, 0.82, 0.45, partMat);
      [-2.75, 2.45].forEach((px) => addBox(fg, 0.12, 1.32, 4.2, px, 0.82, -2.55, partMat));
      [-2.75, 2.6].forEach((px) => addBox(fg, 0.12, 1.32, 4.2, px, 0.82, 2.65, partMat));

      // 5 Classrooms
      [
        [-5.25, -2.6, true],
        [-0.15, -2.6, true],
        [5.1, -2.6, true],
        [-0.05, 2.65, false],
        [5.2, 2.65, false],
      ].forEach(([cx, cz, north]) =>
        populateClassroom(fg, cx as number, cz as number, idx, north as boolean)
      );
    } else if (idx === 2) {
      // 1st FLOOR: 4 Classrooms + 3 Labs
      addBox(fg, 0.14, 1.42, BLDG_D - 0.8, 1.25, 0.87, 0, partMat);
      addBox(fg, 9.0, 1.32, 0.12, -3.35, 0.82, -0.32, partMat);
      addBox(fg, 9.0, 1.32, 0.12, -3.35, 0.82, 0.45, partMat);
      addBox(fg, 0.12, 1.32, 4.2, -3.35, 0.82, -2.6, partMat);
      addBox(fg, 0.12, 1.32, 4.2, -3.35, 0.82, 2.65, partMat);

      populateClassroom(fg, -5.55, -2.6, idx, true);
      populateClassroom(fg, -1.05, -2.6, idx, true);
      populateClassroom(fg, -5.55, 2.65, idx, false);
      populateClassroom(fg, -1.05, 2.65, idx, false);

      const labBenchDark = registerMat({ color: '#1e293b', roughness: 0.42 }, 'interior', idx);
      const glassCyan = registerMat({ color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.45, roughness: 0.2 }, 'interior', idx);
      const amberBottle = registerMat({ color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.35, roughness: 0.2 }, 'interior', idx);
      const monitorScreen = registerMat({ color: '#60a5fa', emissive: '#3b82f6', emissiveIntensity: 0.7, roughness: 0.2 }, 'interior', idx);
      const labDeskMat = registerMat({ color: '#cbd5e1', roughness: 0.58 }, 'interior', idx);
      const serverMat = registerMat({ color: '#0f172a', roughness: 0.4, metalness: 0.5 }, 'interior', idx);

      addBox(fg, 6.4, 1.32, 0.12, 4.6, 0.82, -1.55, partMat);
      addBox(fg, 6.4, 1.32, 0.12, 4.6, 0.82, 1.55, partMat);

      // Lab 1: Chemistry Wet Lab
      addBox(fg, 4.8, 0.72, 0.88, 4.5, 0.52, -3.1, labBenchDark, true);
      for (let b = 0; b < 5; b++) {
        const bottle = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 8)),
          b % 2 === 0 ? glassCyan : amberBottle
        );
        bottle.position.set(2.85 + b * 0.8, 1.01, -3.1);
        fg.add(bottle);
      }

      // Lab 2: Physics & Optics Lab
      addBox(fg, 4.8, 0.72, 0.88, 4.5, 0.52, 0.0, labDeskMat, true);
      addBox(fg, 0.55, 0.34, 0.42, 3.2, 1.04, 0.0, labBenchDark);
      addBox(fg, 0.75, 0.28, 0.36, 5.4, 1.01, 0.0, amberBottle);

      // Lab 3: Computer Lab + mini Server Rack
      addBox(fg, 4.8, 0.68, 0.72, 4.4, 0.5, 3.1, labDeskMat, true);
      for (let m = 0; m < 5; m++) {
        addBox(fg, 0.48, 0.34, 0.05, 2.6 + m * 0.9, 1.03, 3.1, monitorScreen);
      }
      addBox(fg, 0.55, 1.55, 0.55, 7.35, 0.93, 3.1, serverMat);
    } else if (idx === 3) {
      // 2nd FLOOR: Staff Room + Big Library
      const staffFloor = registerMat({ color: '#d6d3d1', roughness: 0.78 }, 'interior', idx);
      const libCarpet = registerMat({ color: '#7c2d12', roughness: 0.9 }, 'interior', idx);
      const oakMat = registerMat({ color: '#925c35', roughness: 0.62 }, 'interior', idx);
      const confMat = registerMat({ color: '#78350f', roughness: 0.45 }, 'interior', idx);
      const chairMat = registerMat({ color: '#334155', roughness: 0.68 }, 'interior', idx);
      const lampGlow = registerMat({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 0.9, roughness: 0.2 }, 'interior', idx);

      addBox(fg, 5.7, 0.03, BLDG_D - 0.8, -4.95, 0.175, 0, staffFloor);
      addBox(fg, 0.14, 1.42, BLDG_D - 0.8, -1.95, 0.87, 0, partMat);
      addBox(fg, 2.9, 0.68, 1.35, -4.85, 0.5, -1.85, confMat, true);
      for (let c = 0; c < 4; c++) {
        addBox(fg, 0.34, 0.52, 0.34, -5.9 + c * 0.7, 0.42, -2.75, chairMat);
        addBox(fg, 0.34, 0.52, 0.34, -5.9 + c * 0.7, 0.42, -0.95, chairMat);
      }
      addBox(fg, 3.3, 0.68, 0.72, -4.9, 0.5, 2.0, oakMat);
      addBox(fg, 0.52, 1.58, 3.6, -7.45, 0.95, 0.45, chairMat);

      // Big Library
      addBox(fg, 9.5, 0.03, BLDG_D - 0.8, 3.1, 0.175, 0, libCarpet);
      const bookColors = ['#ef4444', '#3b82f6', '#eab308', '#10b981', '#a855f7'];
      for (let row = 0; row < 6; row++) {
        const bx = -0.75 + row * 1.52;
        addBox(fg, 0.4, 1.72, 4.4, bx, 1.02, -1.7, oakMat, true);
        for (let tier = 0; tier < 3; tier++) {
          const bMat = registerMat(
            { color: bookColors[(row + tier) % bookColors.length], roughness: 0.75 },
            'interior',
            idx
          );
          addBox(fg, 0.44, 0.24, 4.0, bx, 0.48 + tier * 0.5, -1.7, bMat);
        }
      }
      [-0.4, 2.9, 6.2].forEach((tx) => {
        addBox(fg, 2.1, 0.65, 1.05, tx, 0.48, 2.55, oakMat, true);
        addBox(fg, 0.24, 0.26, 0.24, tx, 0.95, 2.55, lampGlow);
      });
    } else if (idx === 4) {
      // 3rd FLOOR: Seminar Hall
      const stageWood = registerMat({ color: '#854d0e', roughness: 0.52 }, 'interior', idx);
      const seatRed = registerMat({ color: '#be123c', roughness: 0.74 }, 'interior', idx);
      const acousticWood = registerMat({ color: '#78350f', roughness: 0.7 }, 'interior', idx);
      const tierSlabMat = registerMat({ color: '#475569', roughness: 0.78 }, 'interior', idx);

      addBox(fg, 3.4, 0.44, BLDG_D - 1.0, -6.1, 0.38, 0, stageWood, true);
      const screenTex = track(makeSeminarScreenTexture());
      screenTex.anisotropy = maxAnisotropy;
      const screenMat = track(
        new THREE.MeshStandardMaterial({
          map: screenTex,
          emissive: '#38bdf8',
          emissiveIntensity: 0.2,
          roughness: 0.25,
          clippingPlanes: clipPlanes,
        })
      );
      const screen = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.52, 5.6)), screenMat);
      screen.position.set(-7.62, 1.38, 0);
      fg.add(screen);

      addBox(fg, 0.58, 0.96, 0.72, -4.9, 1.06, 0.85, acousticWood);

      for (let tier = 0; tier < 5; tier++) {
        const tx = -2.1 + tier * 2.02;
        const th = 0.18 + tier * 0.19;
        addBox(fg, 1.72, th, BLDG_D - 1.2, tx, 0.16 + th / 2, 0, tierSlabMat);
        for (let s = 0; s < 6; s++) {
          if (s === 3) continue; // Center walkway aisle
          const sz = -3.45 + s * 1.38;
          addBox(fg, 0.58, 0.5, 0.74, tx, 0.16 + th + 0.25, sz, seatRed, true);
        }
      }
    } else if (idx === 5 || idx === 6) {
      // 4th & 5th FLOORS: Under Construction
      const brickMat = registerMat({ color: '#b45309', roughness: 0.88 }, 'interior', idx);
      const scaffoldMat = registerMat({ color: '#94a3b8', metalness: 0.65, roughness: 0.35 }, 'interior', idx);
      const coneMat = registerMat({ color: '#ea580c', emissive: '#c2410c', emissiveIntensity: 0.28, roughness: 0.45 }, 'interior', idx);
      const hazardMat = registerMat({ color: '#facc15', roughness: 0.45 }, 'interior', idx);
      const rebarMat = registerMat({ color: '#475569', metalness: 0.72, roughness: 0.38 }, 'interior', idx);
      const cementMat = registerMat({ color: '#a8a29e', roughness: 0.9 }, 'interior', idx);

      addBox(fg, 4.8, 0.98, 0.22, -4.2, 0.65, -2.2, brickMat);
      addBox(fg, 0.22, 1.08, 3.9, 1.9, 0.7, -2.0, brickMat);
      if (idx === 5) {
        addBox(fg, 3.9, 0.88, 0.22, 4.4, 0.6, 1.9, brickMat);
      }

      for (const rx of [-BLDG_W / 2 + 0.26, -2.6, 2.6, BLDG_W / 2 - 0.26]) {
        for (const rz of [-BLDG_D / 2 + 0.26, BLDG_D / 2 - 0.26]) {
          addBox(fg, 0.08, 0.65, 0.08, rx - 0.08, FLOOR_HEIGHT - 0.04, rz, rebarMat);
          addBox(fg, 0.08, 0.65, 0.08, rx + 0.08, FLOOR_HEIGHT - 0.04, rz, rebarMat);
        }
      }

      [-6.5, -2.2, 2.2, 6.5].forEach((sx) => {
        addBox(fg, 0.1, 2.05, 0.1, sx, 1.18, BLDG_D / 2 - 0.24, scaffoldMat);
        addBox(fg, 0.1, 2.05, 0.1, sx, 1.18, -BLDG_D / 2 + 0.24, scaffoldMat);
      });
      addBox(fg, 15.2, 0.09, 0.45, 0, 1.38, BLDG_D / 2 - 0.24, hazardMat);

      addBox(fg, 1.65, 0.74, 1.25, -5.2, 0.53, 1.85, brickMat, true);
      addBox(fg, 1.45, 0.66, 1.15, 0.5, 0.49, 2.25, cementMat, true);
      addBox(fg, 1.45, 0.58, 1.15, 4.9, 0.45, -2.45, cementMat, true);

      [
        [-2.8, 3.2],
        [-0.4, 3.4],
        [3.2, 3.2],
        [6.3, 2.8],
        [-1.4, -0.5],
      ].forEach(([cx, cz]) => {
        const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.18, 0.52, 10)), coneMat);
        cone.position.set(cx, 0.42, cz);
        fg.add(cone);
      });

      const beaconMat = track(
        new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          emissive: '#f59e0b',
          emissiveIntensity: 1.4,
          roughness: 0.2,
          clippingPlanes: clipPlanes,
        })
      );
      const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), beaconMat);
      beacon.position.set(BLDG_W / 2 - 0.5, FLOOR_HEIGHT - 0.15, BLDG_D / 2 - 0.5);
      fg.add(beacon);
      beaconMeshes.push(beacon);

      if (idx === 6 && !hasCrane) {
        hasCrane = true;
        const craneYellow = registerMat({ color: '#eab308', roughness: 0.42, metalness: 0.25 }, 'interior', idx);
        addBox(fg, 0.46, 2.5, 0.46, 5.9, 1.4, -2.6, craneYellow, true);
        craneJibPivot.position.set(5.9, 2.55, -2.6);
        addBox(craneJibPivot, 5.6, 0.26, 0.28, -1.9, 0, 0, craneYellow, true);
        addBox(craneJibPivot, 0.68, 0.58, 0.58, 0.95, -0.1, 0, cementMat);
        fg.add(craneJibPivot);
      }
    } else if (idx === 7) {
      // 6th FLOOR: Big Mess & Canteen
      const messTile = registerMat({ color: '#fef3c7', roughness: 0.62 }, 'interior', idx);
      const tableTop = registerMat({ color: '#d97706', roughness: 0.52 }, 'interior', idx);
      const benchSeat = registerMat({ color: '#0284c7', roughness: 0.62 }, 'interior', idx);
      const steelCounter = registerMat({ color: '#cbd5e1', metalness: 0.72, roughness: 0.26 }, 'interior', idx);
      const coolerGlass = registerMat({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.35, roughness: 0.15 }, 'interior', idx);
      const foodWarmGlow = registerMat({ color: '#fdba74', emissive: '#f97316', emissiveIntensity: 0.48, roughness: 0.25 }, 'interior', idx);

      addBox(fg, 10.1, 0.03, BLDG_D - 0.8, -2.85, 0.175, 0, messTile);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          const tx = -6.4 + col * 2.42;
          const tz = row === 0 ? -2.25 : 2.15;
          addBox(fg, 1.72, 0.56, 0.76, tx, 0.44, tz, tableTop, true);
          addBox(fg, 1.6, 0.32, 0.26, tx, 0.32, tz - 0.64, benchSeat);
          addBox(fg, 1.6, 0.32, 0.26, tx, 0.32, tz + 0.64, benchSeat);
        }
      }

      // Canteen Wing
      addBox(fg, 0.12, 1.35, 5.2, 2.55, 0.83, -1.65, partMat);
      addBox(fg, 4.6, 0.9, 0.78, 5.2, 0.61, -1.35, steelCounter, true);
      addBox(fg, 3.4, 0.42, 0.52, 5.2, 1.27, -1.35, foodWarmGlow);
      addBox(fg, 4.6, 0.94, 0.86, 5.2, 0.63, -3.85, steelCounter);
      addBox(fg, 0.65, 1.68, 1.45, 7.4, 0.99, -2.55, coolerGlass);

      [3.8, 6.4].forEach((cx) => {
        const cafeTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 16)), tableTop);
        cafeTop.position.set(cx, 0.82, 2.35);
        fg.add(cafeTop);
        const cafeStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.22, 0.66, 10)), steelCounter);
        cafeStem.position.set(cx, 0.49, 2.35);
        fg.add(cafeStem);
      });

      // Rooftop Slab + Bosscoder Parapet Sign + Solar Array + Water Tank
      const roofMat = registerMat(
        { color: '#475569', roughness: 0.72, transparent: true, opacity: 1 },
        'roof',
        idx
      );
      const solarMat = registerMat(
        { color: '#1e3a8a', metalness: 0.45, roughness: 0.25, transparent: true, opacity: 1 },
        'roof',
        idx
      );
      const roofSlab = addBox(fg, BLDG_W + 0.35, 0.24, BLDG_D + 0.35, 0, FLOOR_HEIGHT + 0.06, 0, roofMat);
      addEdgeWire(roofSlab, floorRuntime, spec.accent, 0.85);

      const roofSignTex = track(
        makeZoneBannerTexture('BOSSCODER SCHOOL OF TECHNOLOGY', 'MAIN ACADEMIC BLOCK', '#0f172a', '#ffd27a')
      );
      roofSignTex.anisotropy = maxAnisotropy;
      const roofSignMat = track(
        new THREE.MeshStandardMaterial({
          map: roofSignTex,
          roughness: 0.35,
          transparent: true,
          opacity: 1,
          clippingPlanes: clipPlanes,
        })
      );
      managedMats.push({
        material: roofSignMat,
        role: 'roof',
        baseColor: roofSignMat.color.clone(),
        baseEmissive: roofSignMat.emissive.clone(),
        baseEmissiveIntensity: 0,
        baseOpacity: 1,
        baseTransparent: true,
        floorIndex: idx,
      });
      const roofSign = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 1.05, 0.18)), roofSignMat);
      roofSign.position.set(0, FLOOR_HEIGHT + 0.72, BLDG_D / 2 - 0.15);
      fg.add(roofSign);

      for (let sp = 0; sp < 4; sp++) {
        const panel = addBox(fg, 2.45, 0.08, 2.8, -4.9 + sp * 3.15, FLOOR_HEIGHT + 0.36, -1.8, solarMat);
        panel.rotation.x = 0.18;
      }
      addBox(fg, 2.0, 0.95, 1.8, 5.5, FLOOR_HEIGHT + 0.64, 2.2, roofMat);
    }
  });

  const setVisualMode = (mode: XRayViewMode, highlightedFloorIndex: number | null) => {
    managedMats.forEach((rec) => {
      const m = rec.material;
      const isTargetFloor = highlightedFloorIndex === null || highlightedFloorIndex === rec.floorIndex;
      const floorAccent = COLLEGE_FLOORS[rec.floorIndex]?.accent ?? '#38bdf8';

      if (mode === 'xray') {
        m.wireframe = false;
        if (rec.role === 'frontWall' || rec.role === 'backWall' || rec.role === 'roof') {
          m.transparent = true;
          m.opacity = isTargetFloor ? 0.08 : 0.03;
          m.depthWrite = false;
          m.color.set('#38bdf8');
          m.emissive.set('#0284c7');
          m.emissiveIntensity = 0.25;
        } else if (rec.role === 'glass') {
          m.transparent = true;
          m.opacity = 0.06;
          m.depthWrite = false;
          m.color.set('#7dd3fc');
        } else if (rec.role === 'slab') {
          m.transparent = true;
          m.opacity = isTargetFloor ? 0.38 : 0.14;
          m.depthWrite = false;
          m.color.set('#0f172a');
          m.emissive.set(floorAccent);
          m.emissiveIntensity = isTargetFloor ? 0.32 : 0.08;
        } else if (rec.role === 'partition') {
          m.transparent = true;
          m.opacity = isTargetFloor ? 0.22 : 0.08;
          m.depthWrite = false;
          m.color.set('#38bdf8');
          m.emissive.set(floorAccent);
          m.emissiveIntensity = 0.16;
        } else {
          m.transparent = !isTargetFloor;
          m.opacity = isTargetFloor ? 0.96 : 0.22;
          m.depthWrite = isTargetFloor;
          m.color.copy(rec.baseColor);
          m.emissive.copy(rec.baseColor);
          m.emissiveIntensity = isTargetFloor ? 0.42 : 0.1;
        }
      } else if (mode === 'ghosted') {
        m.wireframe = false;
        if (rec.role === 'frontWall' || rec.role === 'backWall' || rec.role === 'roof') {
          m.transparent = true;
          m.opacity = isTargetFloor ? 0.18 : 0.07;
          m.depthWrite = false;
          m.color.set('#cbd5e1');
          m.emissive.set('#475569');
          m.emissiveIntensity = 0.08;
        } else if (rec.role === 'glass') {
          m.transparent = true;
          m.opacity = 0.12;
          m.depthWrite = false;
          m.color.set('#e0f2fe');
        } else if (rec.role === 'partition') {
          m.transparent = true;
          m.opacity = isTargetFloor ? 0.28 : 0.12;
          m.depthWrite = false;
          m.color.copy(rec.baseColor);
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        } else {
          m.transparent = !isTargetFloor;
          m.opacity = isTargetFloor ? 1.0 : 0.28;
          m.depthWrite = isTargetFloor;
          m.color.copy(rec.baseColor);
          m.emissive.copy(rec.baseEmissive);
          m.emissiveIntensity = rec.baseEmissiveIntensity;
        }
      } else if (mode === 'dollhouse') {
        m.wireframe = false;
        if (rec.role === 'frontWall' || rec.role === 'glass' || rec.role === 'roof') {
          m.transparent = true;
          m.opacity = 0.0;
          m.depthWrite = false;
        } else {
          m.transparent = !isTargetFloor;
          m.opacity = isTargetFloor ? 1.0 : 0.25;
          m.depthWrite = isTargetFloor;
          m.color.copy(rec.baseColor);
          m.emissive.copy(rec.baseEmissive);
          m.emissiveIntensity = rec.baseEmissiveIntensity;
        }
      } else {
        m.wireframe = false;
        if (rec.role === 'roof') {
          m.transparent = true;
          m.opacity = 0.94;
          m.depthWrite = true;
        } else {
          m.transparent = rec.baseTransparent || !isTargetFloor;
          m.opacity = isTargetFloor ? rec.baseOpacity : 0.25;
          m.depthWrite = isTargetFloor && !rec.baseTransparent;
        }
        m.color.copy(rec.baseColor);
        m.emissive.copy(rec.baseEmissive);
        m.emissiveIntensity = rec.baseEmissiveIntensity;
      }
      m.needsUpdate = true;
    });

    floors.forEach((fl) => {
      const isTarget = highlightedFloorIndex === null || highlightedFloorIndex === fl.index;
      fl.edgeLines.forEach((ls, eIdx) => {
        const lMat = fl.edgeMaterials[eIdx];
        if (mode === 'xray') {
          ls.visible = true;
          lMat.color.set(fl.spec.accent);
          lMat.opacity = isTarget ? 0.85 : 0.25;
        } else if (mode === 'ghosted') {
          ls.visible = true;
          lMat.color.set('#e2e8f0');
          lMat.opacity = isTarget ? 0.45 : 0.14;
        } else if (mode === 'dollhouse') {
          ls.visible = eIdx === 0;
          lMat.color.set(fl.spec.accent);
          lMat.opacity = 0.45;
        } else {
          ls.visible = eIdx === 0;
          lMat.color.set('#f59e0b');
          lMat.opacity = 0.55;
        }
      });
    });
  };

  let currentExplode = 0;
  let currentCutY = COLLEGE_FLOORS.length * FLOOR_HEIGHT + 2;
  let currentCutX = BLDG_W + 2;

  const update = (
    dt: number,
    elapsed: number,
    explodeAmount: number,
    cutRatio: number,
    mode: XRayViewMode,
    cornerCut: boolean
  ) => {
    currentExplode = THREE.MathUtils.damp(currentExplode, explodeAmount, 7, dt);
    const totalNominalHeight =
      COLLEGE_FLOORS.length * FLOOR_HEIGHT + currentExplode * 1.45 * (COLLEGE_FLOORS.length - 1);

    floors.forEach((fl) => {
      fl.group.position.y = fl.baseY + fl.index * currentExplode * 1.45;
    });

    if (hasCrane) {
      craneJibPivot.rotation.y = Math.sin(elapsed * 0.45) * 0.38;
    }

    beaconMeshes.forEach((b, bi) => {
      const mat = b.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.8 + 0.9 * (0.5 + 0.5 * Math.sin(elapsed * 4.5 + bi * 2.0));
    });

    const targetCutY = mode === 'cutout' ? 0.45 + cutRatio * (totalNominalHeight + 0.4) : 999;
    const targetCutX = mode === 'cutout' && cornerCut ? 1.2 : 999;
    currentCutY = THREE.MathUtils.damp(currentCutY, targetCutY, 9, dt);
    currentCutX = THREE.MathUtils.damp(currentCutX, targetCutX, 9, dt);

    root.getWorldPosition(_worldPos);
    clipPlaneY.constant = _worldPos.y + currentCutY * root.scale.y;
    clipPlaneX.constant = _worldPos.x + currentCutX * root.scale.x;
  };

  setVisualMode('xray', null);

  return {
    root,
    floors,
    hitMeshes,
    clipPlaneY,
    clipPlaneX,
    setVisualMode,
    update,
  };
}
