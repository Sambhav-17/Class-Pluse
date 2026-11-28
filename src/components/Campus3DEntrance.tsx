import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Eye,
  Footprints,
  Gamepad2,
  Layers,
  LayoutDashboard,
  MapPin,
  RotateCcw,
  Scissors,
  Scan,
  ShieldAlert,
} from 'lucide-react';
import type { NavSection } from '../context/ClassPulseContext';
import { BasementTableTennisGame } from './BasementTableTennisGame';
import { buildCollegeOutsideGrounds } from './CampusOutsideGrounds';
import {
  buildCollegeXRayRig,
  COLLEGE_FLOORS,
  FLOOR_HEIGHT,
  type XRayViewMode,
} from './CollegeXRayModel';

export interface CorridorDoorSpec {
  id: string;
  label: string;
  sub: string;
  side: -1 | 1 | 0;
  z: number;
  color: string;
  section: NavSection;
}

export const CORRIDOR_DOORS: CorridorDoorSpec[] = [
  {
    id: 'teacher',
    label: "Teacher's Lounge",
    sub: 'Dashboard · Staff',
    side: -1,
    z: -5.6,
    color: '#c98a54',
    section: 'dashboard',
  },
  {
    id: 'student',
    label: 'Student Classroom',
    sub: 'Class 10A · Live Pulse',
    side: 1,
    z: -5.6,
    color: '#4a66c4',
    section: 'pulse',
  },
  {
    id: 'doubt',
    label: 'Doubt Solving Lab',
    sub: 'Ask anything · Heatmap',
    side: -1,
    z: -11.2,
    color: '#4fa38a',
    section: 'doubts',
  },
  {
    id: 'library',
    label: 'Library & Notes',
    sub: 'Lectures · Guides',
    side: 1,
    z: -11.2,
    color: '#b46ab8',
    section: 'library',
  },
  {
    id: 'exam',
    label: 'Assignments & Exam',
    sub: 'Worksheets · Grades',
    side: -1,
    z: -16.8,
    color: '#b85a5a',
    section: 'assignments',
  },
  {
    id: 'meeting',
    label: 'Meeting Room',
    sub: 'Live classes · PTM',
    side: 1,
    z: -16.8,
    color: '#c9a54a',
    section: 'meetings',
  },
  {
    id: 'arcade',
    label: 'Learning Arcade',
    sub: 'Daily Quiz · Trace',
    side: 0,
    z: -21.6,
    color: '#7c5cff',
    section: 'arcade',
  },
];

type CampusPhase =
  | 'exterior'
  | 'entering_grounds'
  | 'roam'
  | 'entering'
  | 'corridor'
  | 'door'
  | 'xray';
type ExteriorViewId = 'gate' | 'overview' | 'football_cricket' | 'basketball_tennis';

const ROAM_BOUNDS = {
  minX: -61.5,
  maxX: 61.5,
  minZ: -37.0,
  maxZ: 25.8, // Strictly inside the Main Gate line (z = 27.5)
};

const _vec3 = new THREE.Vector3();
const _lookVec = new THREE.Vector3();
const _daySkyColor = new THREE.Color('#cfdce8');
const _xraySkyColor = new THREE.Color('#0c1322');

function createSignTexture(
  title: string,
  subtitle: string | null,
  bgHex: string,
  textHex: string,
  accentHex: string,
  width = 512,
  height = 128
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, width - 12, height - 12);

    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (subtitle) {
      ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(title, width / 2, height * 0.37, width - 40);
      ctx.fillStyle = accentHex;
      ctx.font = '600 21px "DM Sans", system-ui, sans-serif';
      ctx.fillText(subtitle, width / 2, height * 0.72, width - 40);
    } else {
      ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(title, width / 2, height / 2, width - 56);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4e7a48';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle mowed campus turf bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 2400; i++) {
      const x = (i * 73) % 256;
      const y = (i * 139 + Math.floor(i / 256) * 29) % 256;
      ctx.fillStyle = i % 3 === 0 ? '#5f8f53' : i % 3 === 1 ? '#3e6639' : '#6ca15c';
      ctx.fillRect(x, y, 2, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  return tex;
}

function createPaverTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cbd3de';
    ctx.fillRect(0, 0, 256, 256);
    const cols = 4;
    const rows = 8;
    const w = 256 / cols;
    const h = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (w * 0.5);
      for (let col = -1; col <= cols; col++) {
        const shade = 204 + ((r * 7 + col * 11) % 16);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
        ctx.fillRect(col * w + offset + 2, r * h + 2, w - 4, h - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createTerrazzoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e4e9f0';
    ctx.fillRect(0, 0, 256, 256);
    const chips = ['#94a3b8', '#64748b', '#38bdf8', '#1d4ed8', '#cbd5e1'];
    for (let i = 0; i < 420; i++) {
      const x = (i * 53 + 17) % 252;
      const y = (i * 97 + 29) % 252;
      ctx.fillStyle = chips[i % chips.length];
      ctx.fillRect(x, y, 2 + (i % 3), 2 + ((i + 1) % 3));
    }
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 14);
  return tex;
}

function createFacadePanelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#dde3ec';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 2; col++) {
        const v = 218 + ((r * 5 + col * 7) % 10);
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 11})`;
        ctx.fillRect(col * 128 + 2, r * 64 + 2, 124, 60);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 148;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 148);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 148);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 114, 256, 10);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('BOSSCODER', 128, 56);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 16px "DM Sans", system-ui, sans-serif';
    ctx.fillText('SCHOOL OF TECH', 128, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDomeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#2c68b8');
    g.addColorStop(0.42, '#78b5e8');
    g.addColorStop(0.68, '#d4e7f7');
    g.addColorStop(1, '#eef4fa');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

function createProceduralWalker(
  shirtHex: string,
  pantsHex: string,
  hasBackpack: boolean,
  track: TrackFn
): {
  group: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const group = new THREE.Group();

  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#e5b894', roughness: 0.7 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.75 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.85 }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: '#242936', roughness: 0.6 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: '#2a221d', roughness: 0.9 }));

  // Torso
  const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.56, 0.24)), shirtMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  group.add(torso);

  // Head + Hair cap grouped at neck pivot for subtle natural head-turning & nods
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.32;
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), skinMat);
  head.position.y = 0.16;
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    hairMat
  );
  hair.position.y = 0.18;
  headGroup.add(hair);
  group.add(headGroup);

  // Legs (pivoted near hip)
  const legGeo = track(new THREE.BoxGeometry(0.15, 0.62, 0.16));
  legGeo.translate(0, -0.31, 0);

  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.1, 0.72, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.1, 0.72, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Shoes attached to legs
  const shoeGeo = track(new THREE.BoxGeometry(0.16, 0.1, 0.22));
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.62, 0.03);
  leftLeg.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.62, 0.03);
  rightLeg.add(rightShoe);

  // Arms
  const armGeo = track(new THREE.BoxGeometry(0.11, 0.46, 0.12));
  armGeo.translate(0, -0.2, 0);

  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.28, 1.24, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.28, 1.24, 0);
  group.add(rightArm);

  if (hasBackpack) {
    const packMat = track(new THREE.MeshStandardMaterial({ color: '#3b4a6b', roughness: 0.7 }));
    const pack = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.38, 0.14)), packMat);
    pack.position.set(0, 1.04, -0.18);
    pack.castShadow = true;
    group.add(pack);
  }

  return { group, torso, headGroup, leftLeg, rightLeg, leftArm, rightArm };
}

export function Campus3DEntrance({
  onEnterSection,
  onSkipToDashboard,
  initialPhase = 'exterior',
}: {
  onEnterSection: (section: NavSection) => void;
  onSkipToDashboard: () => void;
  initialPhase?: 'exterior' | 'corridor' | 'xray';
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<CampusPhase>(initialPhase);
  const [hoveredDoor, setHoveredDoor] = useState<CorridorDoorSpec | null>(null);
  const [hoveredPedestal, setHoveredPedestal] = useState(false);
  const [selectedDoor, setSelectedDoor] = useState<CorridorDoorSpec | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [corridorZState, setCorridorZState] = useState(-1.4);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // 3D College X-Ray Inspector Controls State
  const [xrayMode, setXrayMode] = useState<XRayViewMode>('xray');
  const [explodeAmt, setExplodeAmt] = useState(0);
  const [cutRatio, setCutRatio] = useState(0.72);
  const [cornerCut, setCornerCut] = useState(false);
  const [selectedFloorIdx, setSelectedFloorIdx] = useState<number | null>(null);
  const [showTTGame, setShowTTGame] = useState(false);
  const [hoveredBasementTT, setHoveredBasementTT] = useState(false);
  const [exteriorView, setExteriorView] = useState<ExteriorViewId>('gate');
  const [gateBoundaryNotice, setGateBoundaryNotice] = useState(false);

  const phaseRef = useRef<CampusPhase>(initialPhase);
  const exteriorViewRef = useRef<ExteriorViewId>('gate');
  const corridorZRef = useRef(-1.4);
  const yawRef = useRef(0);
  const roamPosRef = useRef({ x: 0, z: 23.0 });
  const roamYawRef = useRef(0);
  const roamPitchRef = useRef(0.02);
  const gateNoticeTimerRef = useRef<number | null>(null);
  const selectedDoorRef = useRef<CorridorDoorSpec | null>(null);
  const pointerNdcRef = useRef({ x: 0, y: 0 });
  const enterCallbackRef = useRef(onEnterSection);
  enterCallbackRef.current = onEnterSection;
  exteriorViewRef.current = exteriorView;

  const xrayModeRef = useRef<XRayViewMode>('xray');
  const explodeRef = useRef(0);
  const cutRatioRef = useRef(0.72);
  const cornerCutRef = useRef(false);
  const selectedFloorRef = useRef<number | null>(null);
  const showTTGameRef = useRef(false);
  const xrayVisualDirtyRef = useRef(true);
  const xrayCameraPresetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  xrayModeRef.current = xrayMode;
  explodeRef.current = explodeAmt;
  cutRatioRef.current = cutRatio;
  cornerCutRef.current = cornerCut;
  selectedFloorRef.current = selectedFloorIdx;
  showTTGameRef.current = showTTGame;

  const setPhaseBoth = (p: CampusPhase) => {
    phaseRef.current = p;
    setPhase(p);
    if (p === 'xray') {
      setHoveredDoor(null);
      setHoveredPedestal(false);
      setHoveredBasementTT(false);
      xrayCameraPresetRef.current = {
        pos: new THREE.Vector3(19, 15.5, -69),
        target: new THREE.Vector3(0, 8.4, -90),
      };
    } else {
      setHoveredBasementTT(false);
    }
  };

  useEffect(() => {
    xrayVisualDirtyRef.current = true;
  }, [xrayMode, selectedFloorIdx]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = _daySkyColor.clone();
    const sceneFog = new THREE.Fog('#cfdce8', 68, 210);
    scene.fog = sceneFog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      260
    );
    camera.position.set(0, 6.8, 43.0);

    // Track disposable textures/geometries/materials
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Sky Dome for atmospheric horizon gradient outdoors
    const skyTex = track(createSkyDomeTexture());
    const skyDome = new THREE.Mesh(
      track(new THREE.SphereGeometry(190, 24, 16)),
      track(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }))
    );
    scene.add(skyDome);

    // Lighting rig: crisp daylight sun + soft atmospheric bounce
    const hemi = new THREE.HemisphereLight('#f2f7ff', '#4f6d46', 0.88);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight('#fff6e5', 2.25);
    sunLight.position.set(34, 46, 36);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -66;
      sunLight.shadow.camera.right = 66;
      sunLight.shadow.camera.top = 66;
      sunLight.shadow.camera.bottom = -66;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    // 1. Realistic Textured Campus Grounds, Stone Plazas, Curbs & Perimeter Roadway
    const grassTex = track(createGrassTexture());
    grassTex.anisotropy = maxAniso;
    const lawn = new THREE.Mesh(
      track(new THREE.PlaneGeometry(320, 320)),
      track(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 }))
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.receiveShadow = true;
    scene.add(lawn);

    const plazaTex = track(createPaverTexture(5, 5));
    plazaTex.anisotropy = maxAniso;
    const walkwayTex = track(createPaverTexture(2, 11));
    walkwayTex.anisotropy = maxAniso;
    const crossWalkTex = track(createPaverTexture(16, 1.5));
    crossWalkTex.anisotropy = maxAniso;

    const stoneCurbMat = track(new THREE.MeshStandardMaterial({ color: '#9aa5b5', roughness: 0.78 }));
    const plazaMat = track(new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.82 }));
    const walkwayMat = track(new THREE.MeshStandardMaterial({ map: walkwayTex, roughness: 0.82 }));
    const crossWalkMat = track(new THREE.MeshStandardMaterial({ map: crossWalkTex, roughness: 0.82 }));

    const plaza = new THREE.Mesh(track(new THREE.CircleGeometry(7.3, 48)), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.015, 12);
    plaza.receiveShadow = true;
    scene.add(plaza);

    const plazaRingCurb = new THREE.Mesh(
      track(new THREE.RingGeometry(7.25, 7.62, 48)),
      stoneCurbMat
    );
    plazaRingCurb.rotation.x = -Math.PI / 2;
    plazaRingCurb.position.set(0, 0.022, 12);
    scene.add(plazaRingCurb);

    const mainWalkway = new THREE.Mesh(track(new THREE.PlaneGeometry(4.2, 25)), walkwayMat);
    mainWalkway.rotation.x = -Math.PI / 2;
    mainWalkway.position.set(0, 0.02, 15.25);
    mainWalkway.receiveShadow = true;
    scene.add(mainWalkway);

    // Walkway side granite curbs
    [-2.22, 2.22].forEach((cx) => {
      const curb = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.1, 24)), stoneCurbMat);
      curb.position.set(cx, 0.05, 15.5);
      curb.receiveShadow = true;
      scene.add(curb);
    });

    const crossWalkway = new THREE.Mesh(track(new THREE.PlaneGeometry(48, 3.0)), crossWalkMat);
    crossWalkway.rotation.x = -Math.PI / 2;
    crossWalkway.position.set(0, 0.018, 12);
    crossWalkway.receiveShadow = true;
    scene.add(crossWalkway);

    const porchPad = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, 4.8)), plazaMat);
    porchPad.rotation.x = -Math.PI / 2;
    porchPad.position.set(0, 0.022, 3.0);
    porchPad.receiveShadow = true;
    scene.add(porchPad);

    // Grand Main Campus Gatehouse + Perimeter Wall + Outside Boulevard + 5 Distinct Sports Grounds
    const outsideGrounds = buildCollegeOutsideGrounds(
      scene,
      track,
      maxAniso,
      stoneCurbMat,
      walkwayMat
    );
    const lanternGlowMat = outsideGrounds.gateLanternMat;

    // 2. Multi-Tier Granite Courtyard Fountain (z = 12)
    const fountainStoneMat = track(new THREE.MeshStandardMaterial({ color: '#b8c3d0', roughness: 0.65 }));
    const fountainGroup = new THREE.Group();
    fountainGroup.position.set(0, 0, 12);
    const outerRim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.65, 2.85, 0.58, 40)),
      fountainStoneMat
    );
    outerRim.position.y = 0.29;
    outerRim.castShadow = true;
    outerRim.receiveShadow = true;
    fountainGroup.add(outerRim);

    const waterDisk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.38, 2.38, 0.08, 40)),
      track(
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          roughness: 0.1,
          metalness: 0.35,
          transparent: true,
          opacity: 0.86,
        })
      )
    );
    waterDisk.position.y = 0.58;
    fountainGroup.add(waterDisk);

    const lowerPedestal = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.26, 0.42, 0.9, 18)),
      fountainStoneMat
    );
    lowerPedestal.position.y = 0.95;
    fountainGroup.add(lowerPedestal);

    const upperBowl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.02, 0.38, 0.28, 24)),
      fountainStoneMat
    );
    upperBowl.position.y = 1.42;
    upperBowl.castShadow = true;
    fountainGroup.add(upperBowl);

    const spireFinial = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.12, 0.22, 0.65, 14)),
      fountainStoneMat
    );
    spireFinial.position.y = 1.82;
    fountainGroup.add(spireFinial);

    const DROP_COUNT = 180;
    const dropPos = new Float32Array(DROP_COUNT * 3);
    const dropVel = new Float32Array(DROP_COUNT * 3);
    const dropAge = new Float32Array(DROP_COUNT);
    for (let i = 0; i < DROP_COUNT; i++) {
      const ang = Math.random() * Math.PI * 2;
      dropVel[i * 3] = Math.cos(ang) * (0.45 + Math.random() * 0.55);
      dropVel[i * 3 + 1] = 2.6 + Math.random() * 1.15;
      dropVel[i * 3 + 2] = Math.sin(ang) * (0.45 + Math.random() * 0.55);
      dropAge[i] = Math.random() * 1.2;
    }
    const dropGeo = track(new THREE.BufferGeometry());
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    const dropPoints = new THREE.Points(
      dropGeo,
      track(
        new THREE.PointsMaterial({
          color: '#e0f2fe',
          size: 0.09,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        })
      )
    );
    fountainGroup.add(dropPoints);
    scene.add(fountainGroup);

    // 3. Executive Timber & Wrought-Iron Courtyard Benches + Warm Campus Streetlamps
    const teakMat = track(new THREE.MeshStandardMaterial({ color: '#8b5a34', roughness: 0.72 }));
    const ironMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.68, roughness: 0.35 }));
    const benchCoords: Array<[number, number, number]> = [
      [-6.3, 15.9, 0.55],
      [6.3, 15.9, -0.55],
      [-9.5, 9.2, 1.2],
      [9.5, 9.2, -1.2],
    ];
    benchCoords.forEach(([bx, bz, rotY]) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(bx, 0, bz);
      bGroup.rotation.y = rotY;
      const seat = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.08, 0.54)), teakMat);
      seat.position.y = 0.45;
      seat.castShadow = true;
      bGroup.add(seat);
      const back = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.44, 0.07)), teakMat);
      back.position.set(0, 0.74, -0.23);
      back.castShadow = true;
      bGroup.add(back);
      [-0.86, 0.86].forEach((lx) => {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.45, 0.5)), ironMat);
        leg.position.set(lx, 0.225, 0);
        bGroup.add(leg);
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.06, 0.48)), ironMat);
        arm.position.set(lx, 0.62, 0);
        bGroup.add(arm);
      });
      scene.add(bGroup);
    });

    // Warm Campus Streetlamps along main walkway & plaza
    [
      [-3.1, 18.8],
      [3.1, 18.8],
      [-8.5, 13.6],
      [8.5, 13.6],
      [-5.2, 5.2],
      [5.2, 5.2],
    ].forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0, lz);
      const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.2, 0.45, 10)), ironMat);
      base.position.y = 0.225;
      lg.add(base);
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.09, 3.8, 10)), ironMat);
      post.position.y = 2.1;
      post.castShadow = true;
      lg.add(post);
      const head = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.16, 0.38, 12)), lanternGlowMat);
      head.position.y = 4.12;
      lg.add(head);
      const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.16, 12)), ironMat);
      cap.position.y = 4.38;
      lg.add(cap);
      scene.add(lg);
    });

    // Manicured Hedges & Limestone Planter Boxes flanking entrance & walkways
    const hedgeMat = track(new THREE.MeshStandardMaterial({ color: '#3b6e3c', roughness: 0.88 }));
    [
      [-6.8, 1.4, 5.4, 0.85],
      [6.8, 1.4, 5.4, 0.85],
      [-3.2, 7.6, 0.9, 3.4],
      [3.2, 7.6, 0.9, 3.4],
    ].forEach(([hx, hz, hw, hd]) => {
      const planter = new THREE.Mesh(track(new THREE.BoxGeometry(hw + 0.25, 0.36, hd + 0.25)), stoneCurbMat);
      planter.position.set(hx, 0.18, hz);
      planter.receiveShadow = true;
      scene.add(planter);
      const hedge = new THREE.Mesh(track(new THREE.BoxGeometry(hw, 0.56, hd)), hedgeMat);
      hedge.position.set(hx, 0.56, hz);
      hedge.castShadow = true;
      scene.add(hedge);
    });

    // 4. Flagpole with Waving Bosscoder School of Technology Emblem Flag
    const pole = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.06, 0.09, 7.2, 12)),
      track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.22 }))
    );
    pole.position.set(-8.6, 3.6, 7);
    pole.castShadow = true;
    scene.add(pole);

    const flagTex = track(createFlagTexture());
    flagTex.anisotropy = maxAniso;
    const flagGeo = track(new THREE.PlaneGeometry(2.1, 1.2, 16, 6));
    const flagBaseZ = Float32Array.from(flagGeo.attributes.position.array);
    const flagMesh = new THREE.Mesh(
      flagGeo,
      track(new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.6 }))
    );
    flagMesh.position.set(-7.52, 6.45, 7);
    scene.add(flagMesh);

    // 5. Realistic Multi-Cluster Campus Trees (framed neatly along courtyards & sports perimeter)
    const treeGroups: THREE.Group[] = [];
    const treePositions: Array<[number, number, number]> = [
      [-17.2, 6, 1.15],
      [-17.2, 19, 1.1],
      [-16.5, -6, 1.25],
      [-16.5, -18, 1.2],
      [17.2, 6, 1.1],
      [17.2, 19, 1.15],
      [16.5, -6, 1.2],
      [16.5, -18, 1.25],
      [-12.5, 24.5, 1.05],
      [12.5, 24.5, 1.05],
      [-55.5, 16, 1.4],
      [-55.5, -2, 1.35],
      [56.5, 18, 1.35],
      [56.5, -8, 1.4],
      [-28, 38.5, 1.2],
      [28, 38.5, 1.2],
    ];
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.92 }));
    const leafMatA = track(new THREE.MeshStandardMaterial({ color: '#3f7042', roughness: 0.84 }));
    const leafMatB = track(new THREE.MeshStandardMaterial({ color: '#4f8548', roughness: 0.84 }));
    const leafMatC = track(new THREE.MeshStandardMaterial({ color: '#619853', roughness: 0.84 }));

    treePositions.forEach(([tx, tz, sc], idx) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, tz);
      tg.scale.setScalar(sc);
      const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.3, 2.5, 8)), trunkMat);
      trunk.position.y = 1.25;
      trunk.castShadow = true;
      tg.add(trunk);

      const branch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.13, 1.2, 6)), trunkMat);
      branch.position.set(0.32, 2.35, 0);
      branch.rotation.z = -0.58;
      tg.add(branch);

      const crowns = [
        [0, 3.15, 0, 1.35, idx % 2 === 0 ? leafMatA : leafMatB],
        [-0.7, 2.85, 0.35, 0.92, leafMatB],
        [0.72, 3.0, -0.3, 0.95, leafMatC],
        [0.18, 3.95, 0.15, 0.88, leafMatC],
      ] as const;
      crowns.forEach(([cx, cy, cz, cr, cMat]) => {
        const crown = new THREE.Mesh(track(new THREE.DodecahedronGeometry(cr, 1)), cMat);
        crown.position.set(cx, cy, cz);
        crown.castShadow = true;
        tg.add(crown);
      });
      scene.add(tg);
      treeGroups.push(tg);
    });

    // 6. Soft Sky Clouds
    const cloudMat = track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.88 })
    );
    const cloudGroups: THREE.Group[] = [];
    for (let i = 0; i < 7; i++) {
      const cg = new THREE.Group();
      cg.position.set(-65 + i * 21, 25 + (i % 3) * 4, -36 - (i % 4) * 10);
      cg.scale.setScalar(1.8 + (i % 3) * 0.55);
      [
        [0, 0, 0, 1.6],
        [1.5, -0.2, 0.3, 1.2],
        [-1.5, -0.3, 0, 1.1],
        [0.6, 0.6, -0.3, 1.1],
      ].forEach(([cx, cy, cz, cr]) => {
        const puff = new THREE.Mesh(track(new THREE.SphereGeometry(cr, 10, 8)), cloudMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      });
      scene.add(cg);
      cloudGroups.push(cg);
    }

    // 7. Roaming Students, Faculty & Conversing Groups Inside Campus Grounds
    type WalkerSpec =
      | {
          type: 'circle';
          radius: number;
          speed: number;
          phase: number;
          shirt: string;
          pants: string;
          pack: boolean;
          pauseOffset: number;
          pausePeriod: number;
        }
      | {
          type: 'cross';
          zBase: number;
          speed: number;
          offset: number;
          dir: 1 | -1;
          shirt: string;
          pants: string;
          pack: boolean;
          pauseOffset: number;
          pausePeriod: number;
        }
      | {
          type: 'walkway';
          xBase: number;
          speed: number;
          offset: number;
          dir: 1 | -1;
          shirt: string;
          pants: string;
          pack: boolean;
          pauseOffset: number;
          pausePeriod: number;
        }
      | {
          type: 'lawn';
          cx: number;
          cz: number;
          rx: number;
          rz: number;
          speed: number;
          phase: number;
          shirt: string;
          pants: string;
          pack: boolean;
          pauseOffset: number;
          pausePeriod: number;
        }
      | {
          type: 'idle';
          x: number;
          z: number;
          facing: number;
          phase: number;
          shirt: string;
          pants: string;
          pack: boolean;
        };

    const walkerSpecs: WalkerSpec[] = [
      { type: 'circle', radius: 5.0, speed: 0.4, phase: 0.0, shirt: '#1d4ed8', pants: '#1e293b', pack: true, pauseOffset: 1.2, pausePeriod: 11.5 },
      { type: 'circle', radius: 5.8, speed: -0.35, phase: 1.8, shirt: '#0f766e', pants: '#272c38', pack: true, pauseOffset: 5.4, pausePeriod: 13.0 },
      { type: 'circle', radius: 4.5, speed: 0.44, phase: 3.4, shirt: '#0284c7', pants: '#334155', pack: false, pauseOffset: 3.1, pausePeriod: 10.5 },
      { type: 'cross', zBase: 11.4, speed: 1.45, offset: -18, dir: 1, shirt: '#4f46e5', pants: '#1e293b', pack: true, pauseOffset: 2.5, pausePeriod: 12.0 },
      { type: 'cross', zBase: 12.6, speed: 1.3, offset: 14, dir: -1, shirt: '#b45309', pants: '#272c38', pack: true, pauseOffset: 7.0, pausePeriod: 14.0 },
      { type: 'cross', zBase: 11.9, speed: 1.6, offset: -6, dir: 1, shirt: '#be123c', pants: '#1e293b', pack: false, pauseOffset: 4.2, pausePeriod: 11.0 },
      { type: 'cross', zBase: 12.2, speed: 1.25, offset: 4, dir: -1, shirt: '#2563eb', pants: '#2c3548', pack: true, pauseOffset: 8.6, pausePeriod: 13.5 },
      { type: 'walkway', xBase: -1.1, speed: 1.35, offset: 7, dir: 1, shirt: '#0d9488', pants: '#1e293b', pack: true, pauseOffset: 1.8, pausePeriod: 12.5 },
      { type: 'walkway', xBase: 1.1, speed: 1.22, offset: 22, dir: -1, shirt: '#1d4ed8', pants: '#334155', pack: true, pauseOffset: 6.2, pausePeriod: 11.8 },
      { type: 'walkway', xBase: 0.3, speed: 1.15, offset: 15, dir: 1, shirt: '#7c3aed', pants: '#1e293b', pack: false, pauseOffset: 4.8, pausePeriod: 14.2 },
      { type: 'lawn', cx: -11.5, cz: 15.5, rx: 3.5, rz: 2.8, speed: 0.42, phase: 0.5, shirt: '#b91c1c', pants: '#1e293b', pack: true, pauseOffset: 2.0, pausePeriod: 10.2 },
      { type: 'lawn', cx: 11.5, cz: 16.0, rx: 3.8, rz: 3.0, speed: -0.38, phase: 2.2, shirt: '#1d4ed8', pants: '#2a3040', pack: true, pauseOffset: 5.9, pausePeriod: 12.4 },
      { type: 'lawn', cx: -12.5, cz: 5.5, rx: 2.8, rz: 2.2, speed: 0.46, phase: 1.1, shirt: '#d97706', pants: '#2e3442', pack: false, pauseOffset: 3.7, pausePeriod: 11.2 },
      { type: 'lawn', cx: 12.5, cz: 5.5, rx: 3.0, rz: 2.4, speed: -0.44, phase: 4.1, shirt: '#0f766e', pants: '#1e293b', pack: true, pauseOffset: 7.4, pausePeriod: 13.0 },
      // Idle & conversing campus pairs near Fountain Benches and Portico Steps
      { type: 'idle', x: -5.4, z: 14.9, facing: 1.18, phase: 0.3, shirt: '#0284c7', pants: '#1e293b', pack: true },
      { type: 'idle', x: -4.5, z: 15.3, facing: -1.92, phase: 2.1, shirt: '#7c3aed', pants: '#334155', pack: false },
      { type: 'idle', x: 5.2, z: 14.7, facing: 1.35, phase: 1.4, shirt: '#0d9488', pants: '#1e293b', pack: true },
      { type: 'idle', x: 6.1, z: 15.0, facing: -1.78, phase: 3.6, shirt: '#d97706', pants: '#272c38', pack: true },
      { type: 'idle', x: -4.2, z: 2.9, facing: 0.72, phase: 0.9, shirt: '#1d4ed8', pants: '#1e293b', pack: true },
      { type: 'idle', x: -3.5, z: 3.4, facing: -2.4, phase: 4.3, shirt: '#be123c', pants: '#334155', pack: false },
    ];

    const walkers = walkerSpecs.map((spec, idx) => {
      const char = createProceduralWalker(spec.shirt, spec.pants, spec.pack, track);
      if (spec.type === 'idle') {
        char.group.position.set(spec.x, 0, spec.z);
        char.group.rotation.y = spec.facing;
      }
      scene.add(char.group);
      return {
        spec,
        ...char,
        walkClock: 0,
        gaitPhase: idx * 1.4,
        moveBlend: spec.type === 'idle' ? 0 : 1,
        curHeading: spec.type === 'idle' ? spec.facing : 0,
      };
    });

    const athleteStates = outsideGrounds.athletes.map((a, idx) => ({
      runClock: 0,
      gaitPhase: idx * 1.7,
      moveBlend: a.idleOnly ? 0 : 1,
      curHeading: a.facing ?? 0,
    }));

    // 8. Executive Academic Building Exterior & 3D Corridor Interior (z = 0 to z = -24)
    const facadeTex = track(createFacadePanelTexture());
    facadeTex.anisotropy = maxAniso;
    const wallMat = track(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.62, metalness: 0.06 }));
    const lowerCladMat = track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.18 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.36, metalness: 0.2 }));
    const roofMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.62 }));
    const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.32 }));

    // Front facade left, right, top lintel + executive granite plinth base
    const frontLeft = new THREE.Mesh(track(new THREE.BoxGeometry(12.3, 9, 0.5)), wallMat);
    frontLeft.position.set(-7.85, 4.5, -0.25);
    frontLeft.castShadow = true;
    frontLeft.receiveShadow = true;
    scene.add(frontLeft);

    const frontRight = new THREE.Mesh(track(new THREE.BoxGeometry(12.3, 9, 0.5)), wallMat);
    frontRight.position.set(7.85, 4.5, -0.25);
    frontRight.castShadow = true;
    frontRight.receiveShadow = true;
    scene.add(frontRight);

    const plinthLeft = new THREE.Mesh(track(new THREE.BoxGeometry(12.35, 1.35, 0.58)), lowerCladMat);
    plinthLeft.position.set(-7.85, 0.675, -0.22);
    scene.add(plinthLeft);

    const plinthRight = new THREE.Mesh(track(new THREE.BoxGeometry(12.35, 1.35, 0.58)), lowerCladMat);
    plinthRight.position.set(7.85, 0.675, -0.22);
    scene.add(plinthRight);

    const frontTop = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 5.4, 0.5)), wallMat);
    frontTop.position.set(0, 6.3, -0.25);
    scene.add(frontTop);

    // Side & rear building walls
    const extLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 9, 24)), wallMat);
    extLeft.position.set(-14, 4.5, -12);
    extLeft.castShadow = true;
    scene.add(extLeft);

    const extRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 9, 24)), wallMat);
    extRight.position.set(14, 4.5, -12);
    extRight.castShadow = true;
    scene.add(extRight);

    const extBack = new THREE.Mesh(track(new THREE.BoxGeometry(28.5, 9, 0.5)), wallMat);
    extBack.position.set(0, 4.5, -24);
    scene.add(extBack);

    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(29, 0.38, 24.6)), roofMat);
    roof.position.set(0, 9.16, -12);
    scene.add(roof);

    const roofTrim = new THREE.Mesh(track(new THREE.BoxGeometry(29.1, 0.45, 0.85)), trimMat);
    roofTrim.position.set(0, 9.48, -0.08);
    scene.add(roofTrim);

    // Architectural Vertical Pilasters along facade
    [-13.8, -8.8, -3.5, 3.5, 8.8, 13.8].forEach((px) => {
      const pilaster = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 9.1, 0.16)), darkMetalMat);
      pilaster.position.set(px, 4.55, 0.04);
      pilaster.castShadow = true;
      scene.add(pilaster);
    });

    // Portico Canopy & Brushed Steel Columns
    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.24, 2.8)), darkMetalMat);
    canopy.position.set(0, 3.65, 1.25);
    canopy.castShadow = true;
    scene.add(canopy);

    const canopyAccent = new THREE.Mesh(track(new THREE.BoxGeometry(6.84, 0.08, 2.84)), trimMat);
    canopyAccent.position.set(0, 3.79, 1.25);
    scene.add(canopyAccent);

    [-3.1, 3.1].forEach((cx) => {
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 14)), darkMetalMat);
      col.position.set(cx, 1.8, 2.38);
      col.castShadow = true;
      scene.add(col);
    });

    // Entrance steps
    [0, 1, 2].forEach((stepIdx) => {
      const step = new THREE.Mesh(
        track(new THREE.BoxGeometry(7.2 - 0.6 * stepIdx, 0.14, 0.55)),
        plazaMat
      );
      step.position.set(0, 0.07, 1 + (2 - stepIdx) * 0.55);
      step.receiveShadow = true;
      scene.add(step);
    });

    // Architectural Glass Curtain Windows with Brushed Mullion Frames
    const warmWinMat = track(
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 0.45,
        roughness: 0.16,
        metalness: 0.25,
      })
    );
    const coolWinMat = track(
      new THREE.MeshStandardMaterial({
        color: '#60a5fa',
        emissive: '#1e3a8a',
        emissiveIntensity: 0.35,
        roughness: 0.12,
        metalness: 0.4,
      })
    );
    for (const wy of [4.6, 7.05]) {
      for (let wx = -12; wx <= 12; wx += 2.4) {
        if (Math.abs(wx) <= 2.2 && wy < 5) continue;
        const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 1.62, 0.08)), darkMetalMat);
        frame.position.set(wx, wy, 0.02);
        scene.add(frame);
        const win = new THREE.Mesh(
          track(new THREE.PlaneGeometry(1.52, 1.42)),
          (Math.abs(wx * 7 + wy * 3) % 5) > 2 ? warmWinMat : coolWinMat
        );
        win.position.set(wx, wy, 0.07);
        scene.add(win);
      }
    }

    // Illuminated School Header Sign
    const schoolSignTex = track(
      createSignTexture('BOSSCODER SCHOOL OF TECHNOLOGY', null, '#0f172a', '#f8fafc', '#38bdf8', 1152, 160)
    );
    schoolSignTex.anisotropy = maxAniso;
    const schoolSign = new THREE.Mesh(
      track(new THREE.BoxGeometry(11.4, 1.32, 0.16)),
      track(new THREE.MeshStandardMaterial({ map: schoolSignTex, roughness: 0.35 }))
    );
    schoolSign.position.set(0, 5.45, 0.08);
    scene.add(schoolSign);

    // Automatic Sliding Glass Entrance Doors
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        metalness: 0.15,
      })
    );
    const leftEntryDoor = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 3.2, 0.06)), glassMat);
    leftEntryDoor.position.set(-0.7, 1.6, 0.05);
    scene.add(leftEntryDoor);

    const rightEntryDoor = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 3.2, 0.06)), glassMat);
    rightEntryDoor.position.set(0.7, 1.6, 0.05);
    scene.add(rightEntryDoor);

    // Interior Corridor Geometry (Polished Terrazzo + Slate-Alabaster Walls + Walnut Wainscoting)
    const terrazzoTex = track(createTerrazzoTexture());
    terrazzoTex.anisotropy = maxAniso;
    const corridorFloor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(6.6, 24.4)),
      track(new THREE.MeshStandardMaterial({ map: terrazzoTex, roughness: 0.38, metalness: 0.08 }))
    );
    corridorFloor.rotation.x = -Math.PI / 2;
    corridorFloor.position.set(0, 0.025, -12.1);
    corridorFloor.receiveShadow = true;
    scene.add(corridorFloor);

    // Executive Cobalt & Teal Corridor Runner Carpet
    const corridorRunner = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.75, 22)),
      track(new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.85 }))
    );
    corridorRunner.rotation.x = -Math.PI / 2;
    corridorRunner.position.set(0, 0.033, -11.5);
    scene.add(corridorRunner);

    const corridorBorderStripe = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.92, 22)),
      track(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.65 }))
    );
    corridorBorderStripe.rotation.x = -Math.PI / 2;
    corridorBorderStripe.position.set(0, 0.031, -11.5);
    scene.add(corridorBorderStripe);

    const innerWallMat = track(new THREE.MeshStandardMaterial({ color: '#e5ebf2', roughness: 0.68 }));
    const dadoWallMat = track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.58 }));
    const walnutTrimMat = track(new THREE.MeshStandardMaterial({ color: '#6b442a', roughness: 0.48 }));
    const innerTrimMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 }));

    const leftInnerWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 3.8, 24)), innerWallMat);
    leftInnerWall.position.set(-3.28, 1.9, -12);
    scene.add(leftInnerWall);

    const rightInnerWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 3.8, 24)), innerWallMat);
    rightInnerWall.position.set(3.28, 1.9, -12);
    scene.add(rightInnerWall);

    const backInnerWall = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 3.8, 0.2)), innerWallMat);
    backInnerWall.position.set(0, 1.9, -23.8);
    scene.add(backInnerWall);

    // Architectural lower dado wainscoting & walnut chair rail along corridor walls
    [-3.17, 3.17].forEach((wx) => {
      const dado = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 1.05, 23.6)), dadoWallMat);
      dado.position.set(wx, 0.58, -12);
      scene.add(dado);
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.09, 23.6)), walnutTrimMat);
      rail.position.set(wx, 1.12, -12);
      scene.add(rail);
    });

    const ceiling = new THREE.Mesh(
      track(new THREE.PlaneGeometry(6.8, 24.2)),
      track(new THREE.MeshStandardMaterial({ color: '#d6dee8', roughness: 0.78 }))
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.65, -12);
    scene.add(ceiling);

    // Ceiling light strips + warm architectural corridor lighting
    const lightFixtureMat = track(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#e0f2fe',
        emissiveIntensity: 1.4,
      })
    );
    [-3, -8.5, -14, -19.5].forEach((lz) => {
      const housing = new THREE.Mesh(track(new THREE.BoxGeometry(2.35, 0.06, 0.42)), innerTrimMat);
      housing.position.set(0, 3.62, lz);
      scene.add(housing);
      const strip = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.08, 0.28)), lightFixtureMat);
      strip.position.set(0, 3.59, lz);
      scene.add(strip);

      const pLight = new THREE.PointLight('#f1f5f9', 4.8, 15, 1.4);
      pLight.position.set(0, 3.2, lz);
      scene.add(pLight);
    });

    // Slate Baseboards
    [-3.16, 3.16].forEach((bx) => {
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.18, 23.6)), innerTrimMat);
      base.position.set(bx, 0.09, -12);
      scene.add(base);
    });

    // 9. Interactive 7 Corridor Doors
    interface DoorRuntime {
      spec: CorridorDoorSpec;
      leafPivot: THREE.Group;
      glowMat: THREE.MeshStandardMaterial;
      hitMesh: THREE.Mesh;
    }
    const doorRuntimes: DoorRuntime[] = [];
    const hitTargets: THREE.Mesh[] = [];

    CORRIDOR_DOORS.forEach((spec) => {
      const dGroup = new THREE.Group();
      if (spec.side === 0) {
        dGroup.position.set(0, 0, spec.z);
        dGroup.rotation.y = 0;
      } else {
        dGroup.position.set(3.16 * spec.side, 0, spec.z);
        dGroup.rotation.y = spec.side === -1 ? Math.PI / 2 : -Math.PI / 2;
      }

      // Frame
      const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 2.7, 0.1)), innerTrimMat);
      frame.position.set(0, 1.35, 0.02);
      dGroup.add(frame);

      // Glowing portal interior
      const glowMat = track(
        new THREE.MeshStandardMaterial({
          color: '#131720',
          emissive: spec.color,
          emissiveIntensity: 0.45,
          roughness: 0.4,
        })
      );
      const alcove = new THREE.Mesh(track(new THREE.PlaneGeometry(1.26, 2.42)), glowMat);
      alcove.position.set(0, 1.22, 0.075);
      dGroup.add(alcove);

      // Hinged Door Leaf
      const leafPivot = new THREE.Group();
      leafPivot.position.set(-0.62, 0, 0.09);

      const leafMat = track(
        new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.42, metalness: 0.12 })
      );
      const leaf = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 2.38, 0.06)), leafMat);
      leaf.position.set(0.62, 1.2, 0);
      leafPivot.add(leaf);

      const doorWindow = new THREE.Mesh(track(new THREE.PlaneGeometry(0.7, 0.62)), glassMat);
      doorWindow.position.set(0.62, 1.74, 0.035);
      leafPivot.add(doorWindow);

      const handle = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.055, 10, 8)),
        track(new THREE.MeshStandardMaterial({ color: '#f2d27a', metalness: 0.9, roughness: 0.2 }))
      );
      handle.position.set(1.08, 1.15, 0.06);
      leafPivot.add(handle);

      dGroup.add(leafPivot);

      // Nameplate plaque above door
      const plaqueTex = track(
        createSignTexture(spec.label.toUpperCase(), spec.sub, '#1a2030', '#ffffff', spec.color, 512, 128)
      );
      plaqueTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const plaque = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.85, 0.46, 0.06)),
        track(new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.35 }))
      );
      plaque.position.set(0, 2.98, 0.08);
      dGroup.add(plaque);

      // Simplified raycast hit mesh
      const hitMesh = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.8, 3.1, 0.4)),
        track(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.set(0, 1.55, 0.12);
      hitMesh.userData.doorSpec = spec;
      dGroup.add(hitMesh);

      scene.add(dGroup);
      doorRuntimes.push({ spec, leafPivot, glowMat, hitMesh });
      hitTargets.push(hitMesh);
    });

    // 10. Corridor Centerpiece: 3D College X-Ray Architectural Display Pedestal (z = -8.4)
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, 0, -8.4);

    const plinthBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.95, 1.08, 0.78, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#182235', roughness: 0.35, metalness: 0.45 }))
    );
    plinthBase.position.y = 0.39;
    plinthBase.receiveShadow = true;
    pedestalGroup.add(plinthBase);

    const plinthRingMat = track(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 1.25,
        roughness: 0.2,
      })
    );
    const plinthRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.92, 0.032, 8, 32)), plinthRingMat);
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.8;
    pedestalGroup.add(plinthRing);

    const pedestalPlate = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 24)),
      track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25, metalness: 0.5 }))
    );
    pedestalPlate.position.y = 0.81;
    pedestalGroup.add(pedestalPlate);

    const pedestalSignTex = track(
      createSignTexture('BOSSCODER SCHOOL OF TECHNOLOGY', '3D Campus X-Ray · Click to Inspect 360°', '#0f172a', '#ffffff', '#38bdf8', 640, 120)
    );
    pedestalSignTex.anisotropy = maxAniso;
    const pedestalSign = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.9, 0.36, 0.05)),
      track(new THREE.MeshStandardMaterial({ map: pedestalSignTex, roughness: 0.35 }))
    );
    pedestalSign.position.set(0, 2.9, 0);
    pedestalGroup.add(pedestalSign);

    const pedestalSpot = new THREE.PointLight('#7dd3fc', 3.4, 6.5, 1.6);
    pedestalSpot.position.set(0, 3.35, 0.4);
    pedestalGroup.add(pedestalSpot);

    const pedestalCollege = buildCollegeXRayRig(track, maxAniso);
    pedestalCollege.root.scale.setScalar(0.085);
    pedestalCollege.root.position.set(0, 0.88, 0);
    pedestalGroup.add(pedestalCollege.root);

    const pedestalHit = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.15, 1.15, 2.95, 12)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    pedestalHit.position.set(0, 1.48, 0);
    pedestalHit.userData.isXRayPedestal = true;
    pedestalGroup.add(pedestalHit);
    hitTargets.push(pedestalHit);
    scene.add(pedestalGroup);

    // 11. Dedicated 360° Full-Scale 3D College X-Ray Studio Zone (z = -90)
    const studioGroup = new THREE.Group();
    studioGroup.position.set(0, 0, -90);

    const studioDeck = new THREE.Mesh(
      track(new THREE.CylinderGeometry(15.5, 16.5, 0.5, 48)),
      track(new THREE.MeshStandardMaterial({ color: '#161f30', roughness: 0.65, metalness: 0.2 }))
    );
    studioDeck.position.y = -0.26;
    studioDeck.receiveShadow = true;
    studioGroup.add(studioDeck);

    const studioRing = new THREE.Mesh(
      track(new THREE.RingGeometry(10.8, 11.05, 64)),
      track(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45, side: THREE.DoubleSide }))
    );
    studioRing.rotation.x = -Math.PI / 2;
    studioRing.position.y = 0.02;
    studioGroup.add(studioRing);

    const studioKey = new THREE.DirectionalLight('#fff5e6', 1.85);
    studioKey.position.set(16, 26, -74);
    scene.add(studioKey);

    const studioFill = new THREE.PointLight('#60a5fa', 12, 48, 1.2);
    studioFill.position.set(-14, 14, -104);
    scene.add(studioFill);

    const studioCollege = buildCollegeXRayRig(track, maxAniso);
    studioGroup.add(studioCollege.root);
    scene.add(studioGroup);

    // Section Cut Plane Indicator Ring + Amber Border (visible only in Cutout mode)
    const cutGuideRing = new THREE.Mesh(
      track(new THREE.PlaneGeometry(17.8, 11.4)),
      track(
        new THREE.MeshBasicMaterial({
          color: '#f59e0b',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    cutGuideRing.rotation.x = -Math.PI / 2;
    cutGuideRing.visible = false;
    const cutBorder = new THREE.LineSegments(
      track(new THREE.EdgesGeometry(cutGuideRing.geometry)),
      track(new THREE.LineBasicMaterial({ color: '#fbbf24' }))
    );
    cutGuideRing.add(cutBorder);
    studioGroup.add(cutGuideRing);

    // OrbitControls for full 360° inspection in 'xray' phase
    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = !isSoftwareGl;
    orbitControls.dampingFactor = 0.07;
    orbitControls.minDistance = 8.5;
    orbitControls.maxDistance = 44;
    orbitControls.maxPolarAngle = Math.PI * 0.56;
    orbitControls.target.set(0, 8.4, -90);
    orbitControls.enabled = phaseRef.current === 'xray';
    orbitControls.addEventListener('start', () => {
      xrayCameraPresetRef.current = null;
    });

    if (phaseRef.current === 'xray') {
      camera.position.set(19, 15.5, -69);
      orbitControls.update();
    } else if (phaseRef.current === 'corridor') {
      camera.position.set(0, 1.7, -1.4);
    }

    // Camera Flight Curve from outside Main Gate -> Through Archway -> Inside Campus Courtyard
    const enterGroundsCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 5.4, 40.5),
      new THREE.Vector3(0, 3.6, 31.5),
      new THREE.Vector3(0, 2.35, 26.2),
      new THREE.Vector3(0, 1.72, 23.0),
    ]);

    // Camera Flight Curve from outside Main Gate -> Through Archway -> Plaza -> Inside 3D Corridor
    const enterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 6.8, 42.0),
      new THREE.Vector3(0, 4.1, 28.0),
      new THREE.Vector3(0.5, 3.1, 18.0),
      new THREE.Vector3(0, 2.0, 7.2),
      new THREE.Vector3(0, 1.72, 2.0),
      new THREE.Vector3(0, 1.7, -1.4),
    ]);

    const raycaster = new THREE.Raycaster();
    const pointerVec = new THREE.Vector2();
    let hoveredSpec: CorridorDoorSpec | null = null;
    let isHoveredPedestalNow = false;
    let doorsOpenTarget = 0;
    let enterProgress = 0;
    let enterGroundsProgress = 0;
    let pointerDownPos = { x: 0, y: 0 };
    let isDraggingLook = false;
    let lastDragPos = { x: 0, y: 0 };

    const triggerGateBoundaryNotice = () => {
      setGateBoundaryNotice(true);
      if (gateNoticeTimerRef.current !== null) {
        window.clearTimeout(gateNoticeTimerRef.current);
      }
      gateNoticeTimerRef.current = window.setTimeout(() => {
        setGateBoundaryNotice(false);
      }, 2200);
    };

    const applyCampusGroundsCollision = (rawX: number, rawZ: number): { x: number; z: number; hitGate: boolean; enterDoorway: boolean } => {
      let x = THREE.MathUtils.clamp(rawX, ROAM_BOUNDS.minX, ROAM_BOUNDS.maxX);
      let z = rawZ;
      let hitGate = false;

      // Hard lock: user can roam inside campus grounds, never exit back out through the Main Gate
      if (z > ROAM_BOUNDS.maxZ) {
        z = ROAM_BOUNDS.maxZ;
        hitGate = true;
      }
      if (z < ROAM_BOUNDS.minZ) {
        z = ROAM_BOUNDS.minZ;
      }

      // Main Gate granite pillars & security gatehouse cabin inside boundary
      if (z > 24.4 && x > -11.6 && x < -7.5) {
        z = 24.4;
      }
      if (z > 25.0 && Math.abs(x) > 3.7 && Math.abs(x) < 8.4) {
        z = 25.0;
      }

      // Central Fountain circular basin collision at (0, 12)
      const fdx = x;
      const fdz = z - 12;
      const fDist = Math.hypot(fdx, fdz);
      if (fDist < 3.25 && fDist > 0.001) {
        x = (fdx / fDist) * 3.25;
        z = 12 + (fdz / fDist) * 3.25;
      }

      // Academic Building entrance doorway check -> smoothly enter 3D corridor
      if (Math.abs(x) < 2.1 && z < 1.15 && z > -1.0) {
        return { x, z, hitGate, enterDoorway: true };
      }

      // Academic Building exterior walls collision (x in [-14.7, 14.7], z in [-24.6, 0.75])
      if (x > -14.7 && x < 14.7 && z < 0.75 && z > -24.6) {
        if (Math.abs(x) < 2.15 && z > -0.25) {
          // Allow stepping up onto the front sliding-glass portico alcove
        } else {
          const dFront = Math.abs(0.75 - z);
          const dBack = Math.abs(z - -24.6);
          const dLeft = Math.abs(x - -14.7);
          const dRight = Math.abs(14.7 - x);
          const minD = Math.min(dFront, dBack, dLeft, dRight);
          if (minD === dFront) z = 0.75;
          else if (minD === dBack) z = -24.6;
          else if (minD === dLeft) x = -14.7;
          else x = 14.7;
        }
      }

      return { x, z, hitGate, enterDoorway: false };
    };

    // Keyboard & Pointer Controls
    const keysDown = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      keysDown.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastRaycast = 0;
    let isHoveredBasementTTNow = false;
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (phaseRef.current === 'roam') {
        isDraggingLook = true;
        lastDragPos = { x: e.clientX, y: e.clientY };
        renderer.domElement.style.cursor = 'grabbing';
      }
    };
    const onPointerUp = () => {
      if (isDraggingLook) {
        isDraggingLook = false;
        renderer.domElement.style.cursor = phaseRef.current === 'roam' ? 'grab' : 'default';
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (showTTGameRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerNdcRef.current = { x: nx, y: ny };

      if (phaseRef.current === 'roam') {
        if (isDraggingLook) {
          const dx = e.clientX - lastDragPos.x;
          const dy = e.clientY - lastDragPos.y;
          lastDragPos = { x: e.clientX, y: e.clientY };
          roamYawRef.current -= dx * 0.0055;
          roamPitchRef.current = THREE.MathUtils.clamp(roamPitchRef.current - dy * 0.004, -0.42, 0.52);
        } else {
          renderer.domElement.style.cursor = 'grab';
        }
        return;
      }

      if (phaseRef.current !== 'corridor' && phaseRef.current !== 'door' && phaseRef.current !== 'xray') return;
      const nowMs = performance.now();
      if (nowMs - lastRaycast < 50) return;
      lastRaycast = nowMs;

      pointerVec.set(nx, ny);
      raycaster.setFromCamera(pointerVec, camera);

      if (phaseRef.current === 'xray') {
        const floorHits = raycaster.intersectObjects(studioCollege.hitMeshes, false);
        const firstFloorIdx = floorHits[0]?.object.userData.floorIndex as number | undefined;
        const hitTT =
          Boolean(floorHits[0]?.object.userData.isBasementTT) ||
          (firstFloorIdx === 0 && floorHits.some((h) => h.object.userData.isBasementTT));
        if (hitTT !== isHoveredBasementTTNow) {
          isHoveredBasementTTNow = hitTT;
          setHoveredBasementTT(hitTT);
        }
        renderer.domElement.style.cursor = floorHits.length > 0 ? 'pointer' : 'grab';
        return;
      }

      const hits = raycaster.intersectObjects(hitTargets, false);
      const hitObj = hits[0]?.object;
      const hitPedestal = Boolean(hitObj?.userData.isXRayPedestal);
      const hitDoor = (hitObj?.userData.doorSpec as CorridorDoorSpec | undefined) ?? null;

      if (hitPedestal !== isHoveredPedestalNow) {
        isHoveredPedestalNow = hitPedestal;
        setHoveredPedestal(hitPedestal);
      }
      if (hitDoor?.id !== hoveredSpec?.id) {
        hoveredSpec = hitDoor;
        setHoveredDoor(hitDoor);
      }
      renderer.domElement.style.cursor = hitDoor || hitPedestal ? 'pointer' : 'default';
    };

    const onClickCanvas = (e: MouseEvent) => {
      if (showTTGameRef.current) return;
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) {
        return;
      }
      if (phaseRef.current === 'exterior') {
        setPhaseBoth('entering_grounds');
        return;
      }
      if (phaseRef.current === 'roam') {
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      pointerVec.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerVec, camera);

      if (phaseRef.current === 'xray') {
        const floorHits = raycaster.intersectObjects(studioCollege.hitMeshes, false);
        const fIdx = floorHits[0]?.object.userData.floorIndex as number | undefined;
        const clickedTT =
          Boolean(floorHits[0]?.object.userData.isBasementTT) ||
          (fIdx === 0 && floorHits.some((h) => h.object.userData.isBasementTT));
        if (clickedTT) {
          setSelectedFloorIdx(0);
          setHoveredBasementTT(false);
          setShowTTGame(true);
          return;
        }
        if (typeof fIdx === 'number') {
          setSelectedFloorIdx((prev) => (prev === fIdx ? null : fIdx));
        }
        return;
      }

      if (phaseRef.current !== 'corridor' && phaseRef.current !== 'door') return;
      const hits = raycaster.intersectObjects(hitTargets, false);
      const hitObj = hits[0]?.object;
      if (hitObj?.userData.isXRayPedestal) {
        setPhaseBoth('xray');
        return;
      }
      const hitDoor = hitObj?.userData.doorSpec as CorridorDoorSpec | undefined;
      if (hitDoor) {
        selectedDoorRef.current = hitDoor;
        setSelectedDoor(hitDoor);
        setPhaseBoth('door');
        window.setTimeout(() => {
          enterCallbackRef.current(hitDoor.section);
        }, 780);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (phaseRef.current === 'roam') {
        e.preventDefault();
        const step = -e.deltaY * 0.015;
        const sinY = Math.sin(roamYawRef.current);
        const cosY = Math.cos(roamYawRef.current);
        const next = applyCampusGroundsCollision(
          roamPosRef.current.x - sinY * step,
          roamPosRef.current.z - cosY * step
        );
        roamPosRef.current.x = next.x;
        roamPosRef.current.z = next.z;
        if (next.hitGate) triggerGateBoundaryNotice();
        if (next.enterDoorway) {
          corridorZRef.current = -1.4;
          yawRef.current = 0;
          setCorridorZState(-1.4);
          setPhaseBoth('corridor');
        }
        return;
      }
      if (phaseRef.current !== 'corridor') return;
      e.preventDefault();
      const next = THREE.MathUtils.clamp(corridorZRef.current - e.deltaY * 0.012, -18.5, -1.4);
      corridorZRef.current = next;
      setCorridorZState(next);
    };

    let touchStart: { x: number; y: number } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!touchStart || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStart.x;
      const dy = e.touches[0].clientY - touchStart.y;
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      if (phaseRef.current === 'roam') {
        roamYawRef.current -= dx * 0.0055;
        roamPitchRef.current = THREE.MathUtils.clamp(roamPitchRef.current - dy * 0.004, -0.42, 0.52);
        return;
      }
      if (phaseRef.current !== 'corridor') return;
      corridorZRef.current = THREE.MathUtils.clamp(corridorZRef.current + dy * 0.04, -18.5, -1.4);
      yawRef.current = THREE.MathUtils.clamp(yawRef.current - dx * 0.004, -1.1, 1.1);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClickCanvas);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop (paced on software WebGL via afterDraw)
    const clock = new THREE.Clock();
    const lookTarget = new THREE.Vector3(0, 4.2, 0);
    let frameId = 0;
    let stopped = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (stopped) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (stopped) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Fountain water droplets
      const posAttr = dropGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < DROP_COUNT; i++) {
        dropAge[i] += dt * 0.9;
        const t = dropAge[i] % 1.15;
        dropPos[i * 3] = dropVel[i * 3] * t;
        dropPos[i * 3 + 1] = Math.max(0.55, 1.3 + dropVel[i * 3 + 1] * t - 4.9 * t * t);
        dropPos[i * 3 + 2] = dropVel[i * 3 + 2] * t;
      }
      posAttr.needsUpdate = true;

      // Waving flag
      const flagAttr = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < flagAttr.count; i++) {
        const fx = flagBaseZ[i * 3];
        const factor = (fx + 0.95) / 1.9;
        flagAttr.setZ(i, 0.14 * Math.sin(3.4 * fx - 4.2 * elapsed) * factor);
      }
      flagAttr.needsUpdate = true;
      flagGeo.computeVertexNormals();

      // Tree gentle sway
      treeGroups.forEach((tg, i) => {
        tg.rotation.z = 0.02 * Math.sin(0.8 * elapsed + i);
      });

      // Drifting clouds
      cloudGroups.forEach((cg) => {
        cg.position.x += dt * 0.7;
        if (cg.position.x > 75) cg.position.x = -75;
      });

      // Animate Campus Walkers & Idle/Conversing People with Subtle Stride, Breathing & Head Looks
      walkers.forEach((w, idx) => {
        if (w.spec.type === 'idle') {
          const tIdle = elapsed * 1.45 + w.spec.phase;
          const breath = Math.sin(tIdle * 1.3);
          const sway = Math.sin(tIdle * 0.55);
          const gesture = Math.sin(tIdle * 1.15);
          w.group.position.set(w.spec.x, 0, w.spec.z);
          w.group.rotation.y = w.spec.facing + sway * 0.08;
          w.group.rotation.z = sway * 0.018;
          w.torso.position.y = 1.02 + breath * 0.008;
          w.torso.scale.y = 1 + breath * 0.014;
          w.torso.rotation.x = 0.015 * Math.sin(tIdle * 0.7);
          w.headGroup.rotation.y = Math.sin(tIdle * 0.85) * 0.24;
          w.headGroup.rotation.x = Math.sin(tIdle * 1.35) * 0.09;
          w.leftLeg.rotation.x = 0.025 * sway;
          w.rightLeg.rotation.x = -0.025 * sway;
          w.leftArm.rotation.x = -0.08 + gesture * 0.14;
          w.leftArm.rotation.z = 0.06 + Math.max(0, gesture) * 0.09;
          w.rightArm.rotation.x = -0.14 - gesture * 0.18;
          w.rightArm.rotation.z = -0.06 - Math.max(0, -gesture) * 0.09;
          return;
        }

        // Periodic natural walk <-> pause-to-look cycle
        const cyclePos = (elapsed + w.spec.pauseOffset) % w.spec.pausePeriod;
        const isPaused = cyclePos > w.spec.pausePeriod - 2.6;
        const targetBlend = isPaused ? 0 : 1;
        w.moveBlend = THREE.MathUtils.lerp(w.moveBlend, targetBlend, 1 - Math.exp(-5.0 * dt));
        w.walkClock += dt * w.moveBlend;
        w.gaitPhase += dt * 6.2 * w.moveBlend;

        let wx = 0;
        let wz = 0;
        let heading = 0;
        if (w.spec.type === 'circle') {
          const ang = w.walkClock * w.spec.speed + w.spec.phase;
          wx = Math.cos(ang) * w.spec.radius;
          wz = 12 + Math.sin(ang) * w.spec.radius;
          heading = w.spec.speed > 0 ? -ang : -ang + Math.PI;
        } else if (w.spec.type === 'cross') {
          const span = 46;
          const raw = ((w.walkClock * w.spec.speed * w.spec.dir + w.spec.offset + 23) % span + span) % span;
          wx = raw - 23;
          wz = w.spec.zBase;
          heading = w.spec.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else if (w.spec.type === 'walkway') {
          const span = 22;
          const raw = ((w.walkClock * w.spec.speed * w.spec.dir + w.spec.offset) % span + span) % span;
          wx = w.spec.xBase;
          wz = 4.5 + raw;
          heading = w.spec.dir > 0 ? 0 : Math.PI;
        } else {
          const ang = w.walkClock * w.spec.speed + w.spec.phase;
          wx = w.spec.cx + Math.cos(ang) * w.spec.rx;
          wz = w.spec.cz + Math.sin(ang) * w.spec.rz;
          heading = w.spec.speed > 0 ? -ang : -ang + Math.PI;
        }

        // Shortest-angle heading interpolation
        let diffH = heading - w.curHeading;
        while (diffH > Math.PI) diffH -= Math.PI * 2;
        while (diffH < -Math.PI) diffH += Math.PI * 2;
        w.curHeading += diffH * Math.min(1, dt * 8);

        const stride = Math.sin(w.gaitPhase) * w.moveBlend;
        const idleAmt = 1 - w.moveBlend;
        const idleBreath = Math.sin(elapsed * 1.9 + idx * 1.1);
        const headLook = Math.sin(elapsed * 0.95 + idx * 2.3) * (0.14 + idleAmt * 0.24);

        w.group.position.set(wx, Math.abs(stride) * 0.036 * w.moveBlend, wz);
        w.group.rotation.y = w.curHeading;
        w.group.rotation.z = stride * 0.025 + idleBreath * 0.012 * idleAmt;
        w.torso.position.y = 1.02 + idleBreath * 0.006 * idleAmt;
        w.torso.rotation.x = 0.05 * w.moveBlend;
        w.headGroup.rotation.y = headLook;
        w.headGroup.rotation.x = Math.sin(elapsed * 1.5 + idx) * 0.06 * idleAmt;
        w.leftLeg.rotation.x = stride * 0.44;
        w.rightLeg.rotation.x = -stride * 0.44;
        w.leftArm.rotation.x = -stride * 0.34 + Math.sin(elapsed * 1.6 + idx) * 0.06 * idleAmt;
        w.rightArm.rotation.x = stride * 0.34 - Math.sin(elapsed * 1.6 + idx) * 0.06 * idleAmt;
        w.leftArm.rotation.z = 0.04 * idleAmt;
        w.rightArm.rotation.z = -0.04 * idleAmt;
      });

      // Animate Athletes, Gate Guard & Spectators on Outdoor Sports Grounds
      outsideGrounds.athletes.forEach((a, idx) => {
        const st = athleteStates[idx];
        if (a.idleOnly) {
          const tIdle = elapsed * 1.4 + a.phase;
          const breath = Math.sin(tIdle * 1.35);
          a.group.position.set(a.cx, 0, a.cz);
          a.group.rotation.y = (a.facing ?? 0) + Math.sin(tIdle * 0.45) * 0.07;
          a.torso.position.y = 1.02 + breath * 0.008;
          a.torso.scale.y = 1 + breath * 0.015;
          a.headGroup.rotation.y = Math.sin(tIdle * 0.8) * (a.kind === 'guard' ? 0.36 : 0.22);
          a.headGroup.rotation.x = Math.sin(tIdle * 1.2) * 0.07;
          a.leftArm.rotation.x = -0.06 + Math.sin(tIdle * 0.9) * 0.08;
          a.rightArm.rotation.x = -0.06 - Math.sin(tIdle * 0.9) * 0.08;
          a.leftArm.rotation.z = 0.05;
          a.rightArm.rotation.z = -0.05;
          return;
        }

        // Occasional quick catch-breath pause between runs
        const cyclePos = (elapsed + idx * 2.1) % 12.0;
        const targetBlend = cyclePos > 10.1 ? 0 : 1;
        st.moveBlend = THREE.MathUtils.lerp(st.moveBlend, targetBlend, 1 - Math.exp(-5.5 * dt));
        st.runClock += dt * st.moveBlend;
        st.gaitPhase += dt * 8.2 * st.moveBlend;

        const ang = st.runClock * a.speed + a.phase;
        const ax = a.cx + Math.cos(ang) * a.rx;
        const az = a.cz + Math.sin(ang) * a.rz;
        const heading = a.speed > 0 ? -ang : -ang + Math.PI;
        let diffH = heading - st.curHeading;
        while (diffH > Math.PI) diffH -= Math.PI * 2;
        while (diffH < -Math.PI) diffH += Math.PI * 2;
        st.curHeading += diffH * Math.min(1, dt * 10);

        const stride = Math.sin(st.gaitPhase) * st.moveBlend;
        const idleAmt = 1 - st.moveBlend;
        const breath = Math.sin(elapsed * 2.8 + idx);
        a.group.position.set(ax, Math.abs(stride) * 0.055 * st.moveBlend, az);
        a.group.rotation.y = st.curHeading;
        a.torso.position.y = 1.02 + breath * 0.009 * idleAmt;
        a.torso.rotation.x = 0.09 * st.moveBlend + 0.04 * idleAmt;
        a.headGroup.rotation.y = Math.sin(elapsed * 1.1 + idx) * (0.12 + idleAmt * 0.2);
        a.leftLeg.rotation.x = stride * 0.62;
        a.rightLeg.rotation.x = -stride * 0.62;
        a.leftArm.rotation.x = -stride * 0.5;
        a.rightArm.rotation.x = stride * 0.5;
      });

      // Free Roam Keyboard Controls (Strictly Locked Inside Main Gate)
      if (phaseRef.current === 'roam') {
        const speed = keysDown.has('shift') ? 10.5 : 6.2;
        const moveDist = dt * speed;
        const turnSpeed = dt * 1.9;
        if (keysDown.has('arrowleft') || keysDown.has('q')) {
          roamYawRef.current += turnSpeed;
        }
        if (keysDown.has('arrowright') || keysDown.has('e')) {
          roamYawRef.current -= turnSpeed;
        }

        let fwd = 0;
        let strafe = 0;
        if (keysDown.has('w') || keysDown.has('arrowup')) fwd += 1;
        if (keysDown.has('s') || keysDown.has('arrowdown')) fwd -= 1;
        if (keysDown.has('d')) strafe += 1;
        if (keysDown.has('a')) strafe -= 1;

        if (fwd !== 0 || strafe !== 0) {
          const len = Math.hypot(fwd, strafe);
          const nf = fwd / len;
          const ns = strafe / len;
          const sinY = Math.sin(roamYawRef.current);
          const cosY = Math.cos(roamYawRef.current);
          // Forward vector in world XZ is (-sinY, -cosY) for camera lookAt at yaw
          const dx = (-sinY * nf + cosY * ns) * moveDist;
          const dz = (-cosY * nf - sinY * ns) * moveDist;
          const next = applyCampusGroundsCollision(
            roamPosRef.current.x + dx,
            roamPosRef.current.z + dz
          );
          roamPosRef.current.x = next.x;
          roamPosRef.current.z = next.z;
          if (next.hitGate) triggerGateBoundaryNotice();
          if (next.enterDoorway) {
            corridorZRef.current = -1.4;
            yawRef.current = 0;
            setCorridorZState(-1.4);
            setPhaseBoth('corridor');
          }
        }
      }

      // Corridor walking keyboard controls
      if (phaseRef.current === 'corridor') {
        const moveStep = dt * 6.0;
        const yawStep = dt * 1.6;
        if (keysDown.has('w') || keysDown.has('arrowup')) {
          corridorZRef.current = Math.max(-18.5, corridorZRef.current - moveStep);
        }
        if (keysDown.has('s') || keysDown.has('arrowdown')) {
          corridorZRef.current = Math.min(-1.4, corridorZRef.current + moveStep);
        }
        if (keysDown.has('a') || keysDown.has('arrowleft')) {
          yawRef.current = Math.max(-1.05, yawRef.current - yawStep);
        }
        if (keysDown.has('d') || keysDown.has('arrowright')) {
          yawRef.current = Math.min(1.05, yawRef.current + yawStep);
        }
      }

      // Sync 3D College X-Ray Pedestal & Studio Rigs
      if (xrayVisualDirtyRef.current) {
        xrayVisualDirtyRef.current = false;
        pedestalCollege.setVisualMode(xrayModeRef.current, selectedFloorRef.current);
        studioCollege.setVisualMode(xrayModeRef.current, selectedFloorRef.current);
      }

      pedestalCollege.root.rotation.y = elapsed * 0.35;
      pedestalSign.lookAt(camera.position.x, pedestalSign.position.y + pedestalGroup.position.y, camera.position.z);
      pedestalCollege.update(dt, elapsed, explodeRef.current * 0.55, cutRatioRef.current, xrayModeRef.current, cornerCutRef.current);
      studioCollege.update(dt, elapsed, explodeRef.current, cutRatioRef.current, xrayModeRef.current, cornerCutRef.current);

      cutGuideRing.visible = phaseRef.current === 'xray' && xrayModeRef.current === 'cutout';
      if (cutGuideRing.visible) {
        cutGuideRing.position.y = studioCollege.clipPlaneY.constant;
      }

      // Camera Choreography & Scene Backdrop Contrast
      const curPhase = phaseRef.current;
      const inXRay = curPhase === 'xray';
      orbitControls.enabled = inXRay && !showTTGameRef.current;
      studioGroup.visible = inXRay;
      skyDome.visible = !inXRay;

      const bgColor = scene.background as THREE.Color;
      bgColor.lerp(inXRay ? _xraySkyColor : _daySkyColor, 0.14);
      sceneFog.color.copy(bgColor);
      sceneFog.near = inXRay ? 75 : 68;
      sceneFog.far = inXRay ? 190 : 210;

      if (inXRay) {
        if (xrayCameraPresetRef.current) {
          const presetAlpha = 1 - Math.exp(-6.5 * dt);
          camera.position.lerp(xrayCameraPresetRef.current.pos, presetAlpha);
          orbitControls.target.lerp(xrayCameraPresetRef.current.target, presetAlpha);
          if (camera.position.distanceTo(xrayCameraPresetRef.current.pos) < 0.08) {
            xrayCameraPresetRef.current = null;
          }
        }
        orbitControls.update();
      } else {
        const dampLambda = curPhase === 'entering' || curPhase === 'entering_grounds' ? 12 : curPhase === 'roam' ? 14 : 5.5;
        const alpha = 1 - Math.exp(-dampLambda * dt);

        if (curPhase === 'exterior') {
          enterProgress = 0;
          enterGroundsProgress = 0;
          doorsOpenTarget = 0;
          const ev = exteriorViewRef.current;
          if (ev === 'overview') {
            _vec3.set(
              Math.sin(elapsed * 0.12) * 8.5 + pointerNdcRef.current.x * 4.0,
              27.5 + pointerNdcRef.current.y * 2.0,
              52.0
            );
            _lookVec.set(pointerNdcRef.current.x * 2.0, 1.5, -2.0);
          } else if (ev === 'football_cricket') {
            _vec3.set(
              -26 + Math.sin(elapsed * 0.15) * 2.8 + pointerNdcRef.current.x * 2.5,
              15.5 + pointerNdcRef.current.y * 1.4,
              28.5
            );
            _lookVec.set(-34, 1.0, -5.0);
          } else if (ev === 'basketball_tennis') {
            _vec3.set(
              27 + Math.sin(elapsed * 0.15) * 2.8 + pointerNdcRef.current.x * 2.5,
              15.5 + pointerNdcRef.current.y * 1.4,
              28.5
            );
            _lookVec.set(32, 1.0, -1.0);
          } else {
            // 'gate': Hero Main Campus Gate approach framing archway, security booth, fountain & building
            _vec3.set(
              Math.sin(elapsed * 0.14) * 3.4 + pointerNdcRef.current.x * 2.2,
              6.8 + Math.sin(elapsed * 0.2) * 0.22 + pointerNdcRef.current.y * 0.75,
              43.0
            );
            _lookVec.set(pointerNdcRef.current.x * 1.1, 3.9 + pointerNdcRef.current.y * 0.4, 12.0);
          }
        } else if (curPhase === 'entering_grounds') {
          enterGroundsProgress = Math.min(1, enterGroundsProgress + dt / 1.9);
          const eased =
            enterGroundsProgress < 0.5
              ? 4 * enterGroundsProgress * enterGroundsProgress * enterGroundsProgress
              : 1 - Math.pow(-2 * enterGroundsProgress + 2, 3) / 2;
          enterGroundsCurve.getPointAt(eased, _vec3);
          enterGroundsCurve.getPointAt(Math.min(1, eased + 0.1), _lookVec);
          _lookVec.y = Math.max(1.68, _lookVec.y - 0.15);
          _lookVec.z -= 4;
          doorsOpenTarget = 0;
          if (enterGroundsProgress >= 1) {
            roamPosRef.current = { x: 0, z: 23.0 };
            roamYawRef.current = 0;
            roamPitchRef.current = 0.02;
            setPhaseBoth('roam');
          }
        } else if (curPhase === 'roam') {
          const rx = roamPosRef.current.x;
          const rz = roamPosRef.current.z;
          const sinY = Math.sin(roamYawRef.current);
          const cosY = Math.cos(roamYawRef.current);
          const nearDoor = Math.abs(rx) < 3.4 && rz < 4.5 && rz > -0.5;
          doorsOpenTarget = nearDoor ? THREE.MathUtils.clamp((4.5 - rz) / 2.6, 0, 1) : 0;
          const isWalkingNow =
            keysDown.has('w') ||
            keysDown.has('s') ||
            keysDown.has('a') ||
            keysDown.has('d') ||
            keysDown.has('arrowup') ||
            keysDown.has('arrowdown');
          const bob = isWalkingNow ? Math.sin(elapsed * 10.5) * 0.032 : Math.sin(elapsed * 1.5) * 0.008;
          _vec3.set(rx, 1.72 + bob, rz);
          _lookVec.set(
            rx - sinY * 6.0,
            1.72 + bob + Math.sin(roamPitchRef.current) * 6.0,
            rz - cosY * 6.0
          );
        } else if (curPhase === 'entering') {
          enterProgress = Math.min(1, enterProgress + dt / 3.1);
          const eased =
            enterProgress < 0.5
              ? 4 * enterProgress * enterProgress * enterProgress
              : 1 - Math.pow(-2 * enterProgress + 2, 3) / 2;
          enterCurve.getPointAt(eased, _vec3);
          enterCurve.getPointAt(Math.min(1, eased + 0.08), _lookVec);
          _lookVec.z -= 2;
          doorsOpenTarget = THREE.MathUtils.clamp((eased - 0.35) / 0.25, 0, 1);
          if (enterProgress >= 1) {
            corridorZRef.current = -1.4;
            yawRef.current = 0;
            setCorridorZState(-1.4);
            setPhaseBoth('corridor');
          }
        } else if (curPhase === 'corridor') {
          doorsOpenTarget = 1;
          // Smooth lateral curve around the central X-Ray pedestal at z = -8.4 so walker never clips inside
          const bypassOffset = Math.exp(-Math.pow((corridorZRef.current + 8.4) / 2.1, 2)) * 1.75;
          _vec3.set(bypassOffset, 1.7 + Math.sin(elapsed * 1.3) * 0.012, corridorZRef.current);
          _lookVec.set(
            bypassOffset * 0.4 + Math.sin(yawRef.current) * 4.2 + pointerNdcRef.current.x * 0.7,
            1.65 + pointerNdcRef.current.y * 0.35,
            corridorZRef.current - Math.cos(yawRef.current) * 4.2
          );
        } else if (curPhase === 'door' && selectedDoorRef.current) {
          doorsOpenTarget = 1;
          const d = selectedDoorRef.current;
          if (d.side === 0) {
            _vec3.set(0, 1.7, d.z + 3.6);
            _lookVec.set(0, 1.65, d.z);
          } else {
            _vec3.set(-0.85 * d.side, 1.7, d.z);
            _lookVec.set(3.2 * d.side, 1.55, d.z);
          }
        }

        camera.position.lerp(_vec3, alpha);
        lookTarget.lerp(_lookVec, alpha);
        camera.lookAt(lookTarget);
      }

      // Animate glass entrance sliding doors
      leftEntryDoor.position.x = THREE.MathUtils.lerp(
        leftEntryDoor.position.x,
        -0.7 - 1.35 * doorsOpenTarget,
        0.12
      );
      rightEntryDoor.position.x = THREE.MathUtils.lerp(
        rightEntryDoor.position.x,
        0.7 + 1.35 * doorsOpenTarget,
        0.12
      );

      // Animate corridor doors on hover/select
      doorRuntimes.forEach((dr) => {
        const isSelected = selectedDoorRef.current?.id === dr.spec.id;
        const isHovered = hoveredSpec?.id === dr.spec.id;
        const targetRot = isSelected ? -1.25 : isHovered ? -0.18 : 0;
        dr.leafPivot.rotation.y = THREE.MathUtils.lerp(dr.leafPivot.rotation.y, targetRot, 0.12);
        dr.glowMat.emissiveIntensity = THREE.MathUtils.lerp(
          dr.glowMat.emissiveIntensity,
          isSelected ? 1.8 : isHovered ? 1.2 : 0.45,
          0.12
        );
      });

      plinthRingMat.emissiveIntensity = isHoveredPedestalNow ? 2.2 : 1.15;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      stopped = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (gateNoticeTimerRef.current !== null) {
        clearTimeout(gateNoticeTimerRef.current);
      }
      orbitControls.dispose();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClickCanvas);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleSelectFloor = (idx: number | null) => {
    setSelectedFloorIdx(idx);
    if (idx === null) {
      xrayCameraPresetRef.current = {
        pos: new THREE.Vector3(19, 15.5, -69),
        target: new THREE.Vector3(0, 8.4, -90),
      };
    } else {
      const fy = idx * (FLOOR_HEIGHT + explodeAmt * 1.45) + 1.1;
      xrayCameraPresetRef.current = {
        pos: new THREE.Vector3(14.5, fy + 4.5, -76),
        target: new THREE.Vector3(0, fy, -90),
      };
    }
  };

  const handleEnterDoor = (door: CorridorDoorSpec) => {
    selectedDoorRef.current = door;
    setSelectedDoor(door);
    setPhaseBoth('door');
    window.setTimeout(() => {
      onEnterSection(door.section);
    }, 680);
  };

  const nudgeCorridor = (delta: number) => {
    const next = THREE.MathUtils.clamp(corridorZRef.current + delta, -18.5, -1.4);
    corridorZRef.current = next;
    setCorridorZState(next);
  };

  const teleportRoam = (x: number, z: number, yaw: number) => {
    roamPosRef.current = {
      x: THREE.MathUtils.clamp(x, ROAM_BOUNDS.minX, ROAM_BOUNDS.maxX),
      z: THREE.MathUtils.clamp(z, ROAM_BOUNDS.minZ, ROAM_BOUNDS.maxZ),
    };
    roamYawRef.current = yaw;
    roamPitchRef.current = 0.02;
    setGateBoundaryNotice(false);
    setPhaseBoth('roam');
  };

  const nudgeRoam = (fwd: number, turnDelta = 0) => {
    roamYawRef.current += turnDelta;
    if (fwd !== 0) {
      const sinY = Math.sin(roamYawRef.current);
      const cosY = Math.cos(roamYawRef.current);
      const rawX = roamPosRef.current.x - sinY * fwd;
      const rawZ = roamPosRef.current.z - cosY * fwd;
      const clampedX = THREE.MathUtils.clamp(rawX, ROAM_BOUNDS.minX, ROAM_BOUNDS.maxX);
      let clampedZ = rawZ;
      if (clampedZ > ROAM_BOUNDS.maxZ) {
        clampedZ = ROAM_BOUNDS.maxZ;
        setGateBoundaryNotice(true);
        if (gateNoticeTimerRef.current !== null) window.clearTimeout(gateNoticeTimerRef.current);
        gateNoticeTimerRef.current = window.setTimeout(() => setGateBoundaryNotice(false), 2200);
      }
      if (clampedZ < ROAM_BOUNDS.minZ) clampedZ = ROAM_BOUNDS.minZ;
      roamPosRef.current = { x: clampedX, z: clampedZ };
    }
  };

  if (webglUnavailable) {
    return (
      <div className="min-h-dvh bg-cp-bg flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="max-w-lg space-y-2">
          <h1 className="text-3xl font-extrabold text-cp-ink">Bosscoder School of Technology</h1>
          <p className="text-sm text-cp-muted">
            Your browser does not support WebGL, so here are the same campus rooms and building floors ready to explore.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl w-full">
          {CORRIDOR_DOORS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onEnterSection(d.section)}
              className="cp-card p-4 text-left hover:border-cp-ink/30"
            >
              <div className="h-1.5 w-10 rounded-full mb-2" style={{ backgroundColor: d.color }} />
              <div className="font-bold text-sm text-cp-ink">{d.label}</div>
              <div className="text-xs text-cp-muted mt-0.5">{d.sub}</div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const activeFloorSpec = selectedFloorIdx !== null ? COLLEGE_FLOORS[selectedFloorIdx] : null;

  return (
    <div className="relative w-full h-dvh bg-[#131720] overflow-hidden select-none">
      {/* Isolated WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top Bar (No backdrop-blur over WebGL) */}
      <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto px-4 py-2.5 rounded-2xl bg-[#131720]/88 border border-white/15 text-white flex items-center gap-3">
          <Compass size={18} className="text-[#849eee] shrink-0" aria-hidden="true" />
          <div>
            <div className="font-display font-bold text-sm leading-tight">
              {phase === 'xray'
                ? 'Bosscoder School of Technology · 3D X-Ray'
                : 'Bosscoder School of Technology'}
            </div>
            <div className="text-[11px] text-white/75">
              {phase === 'exterior' && 'Outside Main Gate · Click anywhere to enter campus grounds'}
              {phase === 'entering_grounds' && 'Entering through Main Campus Gate...'}
              {phase === 'roam' && 'Inside Campus Grounds · Drag to look · WASD / Arrows to roam · Locked inside Main Gate'}
              {phase === 'entering' && 'Walking into Academic Building corridor...'}
              {phase === 'corridor' && 'School Corridor · Click the X-Ray Model Pedestal or any room door'}
              {phase === 'door' && `Entering ${selectedDoor?.label ?? 'Room'}...`}
              {phase === 'xray' && 'Basement + 6 Floors · Drag to Orbit · Scroll to Zoom · Click any floor'}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEnterSection('assistant')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0d9488] hover:bg-[#14b8a6] text-white text-xs font-bold shadow-lg whitespace-nowrap"
          >
            <Bot size={15} aria-hidden="true" />
            AI Guide
          </button>

          {phase !== 'xray' ? (
            <button
              type="button"
              onClick={() => setPhaseBoth('xray')}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#090d16] text-xs font-bold shadow-lg whitespace-nowrap"
            >
              <Scan size={15} aria-hidden="true" />
              3D College X-Ray
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                corridorZRef.current = -5.6;
                setCorridorZState(-5.6);
                setPhaseBoth('corridor');
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#1e293b] hover:bg-[#334155] border border-white/15 text-white text-xs font-semibold shadow-lg whitespace-nowrap"
            >
              <DoorOpen size={15} aria-hidden="true" />
              Back to Corridor
            </button>
          )}

          <button
            type="button"
            onClick={onSkipToDashboard}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#2563eb] text-white text-xs font-semibold shadow-lg whitespace-nowrap"
          >
            <LayoutDashboard size={15} aria-hidden="true" />
            Open Dashboard
          </button>
        </div>
      </div>

      {/* Hovered Target Floating Caption inside Corridor or Basement TT Court */}
      {phase === 'corridor' && (hoveredDoor || hoveredPedestal) && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-xl bg-[#131720]/92 border border-white/20 text-white text-center">
          {hoveredPedestal ? (
            <>
              <div className="text-sm font-bold text-[#38bdf8]">Bosscoder School of Technology · 3D X-Ray</div>
              <div className="text-[11px] text-white/75">
                Basement + 6 Floors · Ghosted, Dollhouse &amp; Cutout Views · Click to inspect 360°
              </div>
            </>
          ) : (
            hoveredDoor && (
              <>
                <div className="text-sm font-bold">{hoveredDoor.label}</div>
                <div className="text-[11px] text-white/75">{hoveredDoor.sub} · Click door to enter</div>
              </>
            )
          )}
        </div>
      )}
      {phase === 'xray' && hoveredBasementTT && !showTTGame && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-xl bg-[#0f172a]/95 border border-[#10b981]/60 text-white text-center shadow-lg">
          <div className="text-sm font-bold text-[#34d399]">Basement · Indoor Table Tennis Court</div>
          <div className="text-[11px] text-white/80">Click court to launch playable Table Tennis match</div>
        </div>
      )}
      {phase === 'roam' && gateBoundaryNotice && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-xl bg-[#0f172a]/95 border border-[#f59e0b]/70 text-white flex items-center gap-2 shadow-lg">
          <ShieldAlert size={15} className="text-[#fbbf24] shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold text-[#fde68a]">
            Main Gate Boundary · Roaming stays inside campus grounds
          </span>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(940px,94vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-xl bg-[#131720]/90 border border-white/15 text-[11px] font-semibold text-white/85 hover:text-white"
        >
          {dockCollapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          {dockCollapsed
            ? phase === 'xray'
              ? 'Show X-Ray & Floor Controls'
              : 'Show Campus Controls'
            : 'Hide Controls'}
        </button>

        {!dockCollapsed && phase === 'xray' && (
          <div className="w-full p-3.5 rounded-2xl bg-[#131720]/92 border border-white/15 text-white space-y-3">
            {/* Row 1: View Mode Switcher + Floor Info + Sliders */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="3D view modes">
                {(
                  [
                    { id: 'xray', label: 'X-Ray', Icon: Scan },
                    { id: 'ghosted', label: 'Ghosted', Icon: Eye },
                    { id: 'dollhouse', label: 'Dollhouse', Icon: Box },
                    { id: 'cutout', label: 'Cutout', Icon: Scissors },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = xrayMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setXrayMode(id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#38bdf8] text-[#090d16]'
                          : 'bg-white/10 hover:bg-white/15 text-white'
                      }`}
                    >
                      <Icon size={13} aria-hidden="true" />
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 text-white/80">
                  <Layers size={13} className="text-[#38bdf8]" aria-hidden="true" />
                  <span className="whitespace-nowrap">Explode</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={explodeAmt}
                    onChange={(e) => setExplodeAmt(Number(e.target.value))}
                    className="w-20 accent-[#38bdf8]"
                  />
                </label>

                {xrayMode === 'cutout' && (
                  <>
                    <label className="inline-flex items-center gap-2 text-white/80">
                      <Scissors size={13} className="text-[#f59e0b]" aria-hidden="true" />
                      <span className="whitespace-nowrap">Section Height</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.02}
                        value={cutRatio}
                        onChange={(e) => setCutRatio(Number(e.target.value))}
                        className="w-24 accent-[#f59e0b]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setCornerCut((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                        cornerCut
                          ? 'bg-[#f59e0b] text-[#090d16] border-[#f59e0b]'
                          : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                      }`}
                    >
                      Corner Cut
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Row 2: Floor Selector Pills (Pure Floor Names) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => handleSelectFloor(null)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  selectedFloorIdx === null
                    ? 'bg-white text-[#090d16] border-white'
                    : 'bg-white/8 text-white/85 border-white/10 hover:bg-white/15'
                }`}
              >
                All Floors
              </button>
              {COLLEGE_FLOORS.map((fl, idx) => {
                const active = selectedFloorIdx === idx;
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => handleSelectFloor(idx)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-[#1e293b] text-white border-[#38bdf8]'
                        : 'bg-white/8 text-white/85 border-white/10 hover:bg-white/15'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: fl.accent }}
                      aria-hidden="true"
                    />
                    <span>{fl.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Row 3: Selected Floor Description, Room Breakdown & Basement Game CTA */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              {activeFloorSpec ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded font-mono font-bold text-[#090d16]"
                      style={{ backgroundColor: activeFloorSpec.accent }}
                    >
                      {activeFloorSpec.code}
                    </span>
                    <span className="font-bold text-white">{activeFloorSpec.name}</span>
                    <span className="text-white/80">— {activeFloorSpec.description}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-white/65">{activeFloorSpec.rooms.join(' · ')}</span>
                    {selectedFloorIdx === 0 && (
                      <button
                        type="button"
                        onClick={() => setShowTTGame(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#10b981] hover:bg-[#34d399] text-[#052e16] text-xs font-extrabold shadow-md whitespace-nowrap transition-colors"
                      >
                        <Gamepad2 size={14} aria-hidden="true" />
                        Play Table Tennis
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="w-full flex flex-wrap items-center justify-between gap-2">
                  <span className="text-white/85 font-medium">
                    Bosscoder School of Technology · Select any floor above or click inside the 3D building to inspect rooms
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectFloor(0);
                      setShowTTGame(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#10b981]/20 hover:bg-[#10b981]/30 border border-[#10b981]/50 text-[#34d399] text-[11px] font-bold whitespace-nowrap transition-colors"
                  >
                    <Gamepad2 size={13} aria-hidden="true" />
                    Basement Table Tennis
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {!dockCollapsed && phase !== 'xray' && (
          <div className="w-full p-3 rounded-2xl bg-[#131720]/90 border border-white/15 text-white space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {phase === 'exterior' || phase === 'entering_grounds' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPhaseBoth('entering_grounds')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10b981] hover:bg-[#34d399] text-[#052e16] text-xs font-extrabold whitespace-nowrap"
                  >
                    <Footprints size={15} aria-hidden="true" />
                    Enter Campus Grounds
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhaseBoth('entering')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#4a66c4] hover:bg-[#5774d4] text-xs font-bold whitespace-nowrap"
                  >
                    <DoorOpen size={15} aria-hidden="true" />
                    Enter Corridor
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhaseBoth('xray')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold whitespace-nowrap"
                  >
                    <Scan size={14} className="text-[#38bdf8]" aria-hidden="true" />
                    3D X-Ray
                  </button>
                  <div className="flex flex-wrap items-center gap-1 ml-1">
                    {(
                      [
                        { id: 'gate', label: 'Main Gate' },
                        { id: 'overview', label: 'Full Grounds' },
                        { id: 'football_cricket', label: 'Football & Cricket' },
                        { id: 'basketball_tennis', label: 'Courts & Volleyball' },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => setExteriorView(cam.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                          exteriorView === cam.id
                            ? 'bg-[#38bdf8] text-[#090d16]'
                            : 'bg-white/10 text-white/80 hover:bg-white/15'
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : phase === 'roam' ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => nudgeRoam(3.2, 0)}
                    aria-label="Walk forward"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#10b981]/25 hover:bg-[#10b981]/40 border border-[#10b981]/50 text-[#a7f3d0] text-xs font-bold"
                  >
                    <ArrowUp size={13} />
                    Step Fwd
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeRoam(-3.2, 0)}
                    aria-label="Walk backward"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
                  >
                    <ArrowDown size={13} />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeRoam(0, 0.35)}
                    aria-label="Turn left"
                    className="inline-flex items-center gap-1 px-2 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
                  >
                    <ArrowLeft size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeRoam(0, -0.35)}
                    aria-label="Turn right"
                    className="inline-flex items-center gap-1 px-2 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
                  >
                    <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      corridorZRef.current = -1.4;
                      yawRef.current = 0;
                      setCorridorZState(-1.4);
                      setPhaseBoth('corridor');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#4a66c4] hover:bg-[#5774d4] text-xs font-bold whitespace-nowrap"
                  >
                    <DoorOpen size={14} aria-hidden="true" />
                    Enter Building Corridor
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhaseBoth('exterior')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold whitespace-nowrap"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    Gate View
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => teleportRoam(0, 4.8, Math.PI)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#10b981]/20 hover:bg-[#10b981]/35 border border-[#10b981]/45 text-[#a7f3d0] text-xs font-bold whitespace-nowrap"
                  >
                    <Footprints size={13} aria-hidden="true" />
                    Step Outside Grounds
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      selectedDoorRef.current = null;
                      setSelectedDoor(null);
                      setPhaseBoth('exterior');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold whitespace-nowrap"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    Gate View
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeCorridor(-2.8)}
                    disabled={corridorZState <= -18.4}
                    aria-label="Walk forward down corridor"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold"
                  >
                    <ArrowUp size={13} />
                    Walk Forward
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeCorridor(2.8)}
                    disabled={corridorZState >= -1.5}
                    aria-label="Walk back toward entrance"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold"
                  >
                    <ArrowDown size={13} />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhaseBoth('xray')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#090d16] text-xs font-bold whitespace-nowrap"
                  >
                    <Scan size={13} aria-hidden="true" />
                    Open X-Ray Model ({xrayMode})
                  </button>
                </div>
              )}

              <span className="text-[11px] text-white/70 hidden lg:inline">
                {phase === 'exterior' || phase === 'entering_grounds'
                  ? 'Main Gate · Football, Cricket, Basketball, Tennis & Volleyball Grounds'
                  : phase === 'roam'
                    ? 'Drag to look · WASD / Shift to roam · Walk up to doors to enter building'
                    : 'W/S or Scroll to walk · Click pedestal for 3D X-Ray · Click any door'}
              </span>
            </div>

            {/* Bottom Row: Grounds Quick-Explore Points in Roam, Pedestal Modes in Corridor, and Room Shortcuts */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {phase === 'roam'
                ? (
                    [
                      { label: 'Gate Plaza (Inside)', x: 0, z: 23.0, yaw: 0 },
                      { label: 'Fountain Plaza', x: 0, z: 17.0, yaw: 0 },
                      { label: 'Football Pitch', x: -20.5, z: 10.0, yaw: Math.PI / 2 },
                      { label: 'Cricket Ground', x: -15.5, z: -20.0, yaw: Math.PI / 2 },
                      { label: 'Basketball Court', x: 18.5, z: 12.0, yaw: -Math.PI / 2 },
                      { label: 'Tennis Courts', x: 17.5, z: -14.0, yaw: -Math.PI / 2 },
                      { label: 'Volleyball Court', x: 39.5, z: 12.0, yaw: -Math.PI / 2 },
                      { label: 'Building Steps', x: 0, z: 4.8, yaw: 0 },
                    ] as const
                  ).map((spot) => (
                    <button
                      key={spot.label}
                      type="button"
                      onClick={() => teleportRoam(spot.x, spot.z, spot.yaw)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/18 border border-white/10 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      <MapPin size={12} className="text-[#34d399]" aria-hidden="true" />
                      <span>{spot.label}</span>
                    </button>
                  ))
                : (
                  <>
                    {phase === 'corridor' &&
                      (['xray', 'ghosted', 'dollhouse', 'cutout'] as const).map((modeId) => (
                        <button
                          key={modeId}
                          type="button"
                          onClick={() => setXrayMode(modeId)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold capitalize whitespace-nowrap shrink-0 border transition-colors ${
                            xrayMode === modeId
                              ? 'bg-[#38bdf8] text-[#090d16] border-[#38bdf8]'
                              : 'bg-white/8 text-white/80 border-white/10 hover:bg-white/15'
                          }`}
                        >
                          Pedestal: {modeId}
                        </button>
                      ))}
                    {CORRIDOR_DOORS.map((door) => (
                      <button
                        key={door.id}
                        type="button"
                        onClick={() => {
                          if (phaseRef.current === 'exterior') {
                            onEnterSection(door.section);
                          } else {
                            handleEnterDoor(door);
                          }
                        }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: door.color }}
                          aria-hidden="true"
                        />
                        <span>{door.label}</span>
                      </button>
                    ))}
                  </>
                )}
            </div>
          </div>
        )}
      </div>

      {/* Playable Basement Table Tennis Game Overlay */}
      {showTTGame && (
        <BasementTableTennisGame onBackToBasement={() => setShowTTGame(false)} />
      )}
    </div>
  );
}
