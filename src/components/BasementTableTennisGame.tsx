import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Crown,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Difficulty = 'casual' | 'club' | 'pro' | 'champion_sam';
type ServerSide = 'player' | 'ai';

interface DifficultySpec {
  id: Difficulty;
  label: string;
  badge?: string;
  desc: string;
  aiSpeed: number;
  aiError: number;
  aiShotSpeed: number;
  aiSmashChance: number;
  winCoins: number;
  winXp: number;
  paddlePrimary: string;
  paddleEdge: string;
}

const DIFFICULTIES: Record<Difficulty, DifficultySpec> = {
  casual: {
    id: 'casual',
    label: 'Casual',
    desc: 'Relaxed rally speed, steady arcs & forgiving placement',
    aiSpeed: 1.75,
    aiError: 0.16,
    aiShotSpeed: 1.48,
    aiSmashChance: 0,
    winCoins: 15,
    winXp: 35,
    paddlePrimary: '#1e293b',
    paddleEdge: '#e2e8f0',
  },
  club: {
    id: 'club',
    label: 'Club',
    desc: 'Balanced topspin rallies & sharper cross-court angles',
    aiSpeed: 2.55,
    aiError: 0.08,
    aiShotSpeed: 1.74,
    aiSmashChance: 0.1,
    winCoins: 25,
    winXp: 55,
    paddlePrimary: '#0f172a',
    paddleEdge: '#38bdf8',
  },
  pro: {
    id: 'pro',
    label: 'Bosscoder Pro',
    desc: 'Fast topspin drives, corner winners & surprise smashes',
    aiSpeed: 3.45,
    aiError: 0.032,
    aiShotSpeed: 2.02,
    aiSmashChance: 0.28,
    winCoins: 40,
    winXp: 85,
    paddlePrimary: '#172554',
    paddleEdge: '#818cf8',
  },
  champion_sam: {
    id: 'champion_sam',
    label: 'Champion Sam',
    badge: 'UNBEATABLE',
    desc: 'Undefeated campus legend. Full trajectory prediction, zero errors & blistering counter-smashes.',
    aiSpeed: 8.8,
    aiError: 0,
    aiShotSpeed: 2.38,
    aiSmashChance: 0.48,
    winCoins: 100,
    winXp: 200,
    paddlePrimary: '#7f1d1d',
    paddleEdge: '#fbbf24',
  },
};

const TARGET_POINTS = 11;
const NET_HEIGHT = 0.145;
const GRAVITY = 4.5;
const TABLE_BOUNCE_Y = 0.024;
const SPIN_ACCEL_SCALE = 1.25;

interface BallTrailPoint {
  x: number;
  y: number;
  z: number;
  smash: boolean;
}

interface CourtRingEffect {
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  color: string;
  radius: number;
}

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  color: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Closed-form ballistic trajectory solver from (bx, by, bz) to land cleanly at (tx, TABLE_BOUNCE_Y, tz)
 * while clearing the net at z = 0 by at least `minNetY`.
 */
function solveShotTrajectory(
  bx: number,
  by: number,
  bz: number,
  tx: number,
  tz: number,
  desiredSpeedZ: number,
  spinX: number,
  minNetY: number
): { vx: number; vy: number; vz: number } {
  const distZ = Math.max(0.2, Math.abs(tz - bz));
  let T = distZ / Math.max(0.8, desiredSpeedZ);

  // Enforce minimum flight time T so arc at z = 0 cleanly clears minNetY
  if ((bz > 0 && tz < 0) || (bz < 0 && tz > 0)) {
    const r = clamp(Math.abs(bz) / distZ, 0.08, 0.92);
    const baseLinear = by * (1 - r) + TABLE_BOUNCE_Y * r;
    const neededLift = minNetY - baseLinear;
    if (neededLift > 0) {
      const minT = Math.sqrt(neededLift / (0.5 * GRAVITY * r * (1 - r)));
      if (T < minT) T = minT;
    }
  }

  const spinAccel = spinX * SPIN_ACCEL_SCALE;
  const vz = (tz - bz) / T;
  const vy = (TABLE_BOUNCE_Y - by + 0.5 * GRAVITY * T * T) / T;
  const vx = (tx - bx - 0.5 * spinAccel * T * T) / T;
  return { vx, vy, vz };
}

/**
 * Predicts exact (x, z) intercept on AI side (z <= -0.86) using lightweight bounded forward integration.
 */
function predictAiIntercept(
  bx: number,
  by: number,
  bz: number,
  bvx: number,
  bvy: number,
  bvz: number,
  spinX: number
): { ix: number; iz: number } {
  let sx = bx;
  let sy = by;
  let sz = bz;
  let svx = bvx;
  let svy = bvy;
  let svz = bvz;
  const step = 0.018;
  let bouncedOnAi = false;

  for (let i = 0; i < 60; i++) {
    svx += spinX * SPIN_ACCEL_SCALE * step;
    svy -= GRAVITY * step;
    sx += svx * step;
    sy += svy * step;
    sz += svz * step;

    if (sy <= TABLE_BOUNCE_Y && svy < 0 && Math.abs(sx) <= 1.02 && Math.abs(sz) <= 1.04) {
      sy = TABLE_BOUNCE_Y + 0.002;
      svy = clamp(Math.abs(svy) * 0.86, 0.95, 1.56);
      svx += spinX * 0.22;
      if (sz < 0) bouncedOnAi = true;
    }

    if ((sz <= -0.84 && bouncedOnAi) || sz <= -1.04) {
      return { ix: clamp(sx, -1.18, 1.18), iz: clamp(sz, -1.14, -0.84) };
    }
  }

  return { ix: clamp(sx, -1.18, 1.18), iz: -1.0 };
}

export function BasementTableTennisGame({ onBackToBasement }: { onBackToBasement: () => void }) {
  const { claimGameReward: completeArcade, notify, currentUser } = useClassPulse();

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('club');
  const [muted, setMuted] = useState(false);

  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [server, setServer] = useState<ServerSide>('player');
  const [rallyCount, setRallyCount] = useState(0);
  const [bestRally, setBestRally] = useState(0);
  const [statusBanner, setStatusBanner] = useState('Move paddle & click or press Space to serve');
  const [rewardGranted, setRewardGranted] = useState<{ coins: number; xp: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const phaseRef = useRef<GamePhase>(phase);
  const diffRef = useRef<Difficulty>(difficulty);
  const mutedRef = useRef<boolean>(muted);
  phaseRef.current = phase;
  diffRef.current = difficulty;
  mutedRef.current = muted;

  const completeArcadeRef = useRef(completeArcade);
  completeArcadeRef.current = completeArcade;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  // Mutable 60fps simulation state
  const simRef = useRef({
    pScore: 0,
    aScore: 0,
    server: 'player' as ServerSide,
    rally: 0,
    bestRally: 0,
    awaitingServe: true,
    serveLockTimer: 0.25,
    aiServeTimer: 0.6,
    pointPauseTimer: 0,
    lastWinner: null as 'player' | 'ai' | null,

    // Player paddle in normalized table space: x in [-1.22, 1.22], z in [0.76, 1.18]
    px: 0,
    pz: 1.02,
    targetPx: 0,
    targetPz: 1.02,
    prevPx: 0,
    prevPz: 1.02,
    pvx: 0,
    pvz: 0,
    pSwingFlash: 0,
    smashChargeTimer: 0,

    // AI paddle: x in [-1.22, 1.22], z in [-1.14, -0.78]
    ax: 0,
    az: -1.0,
    targetAx: 0,
    targetAz: -1.0,
    aiTargetOffset: 0,
    aSwingFlash: 0,

    // Ball 3D state
    bx: 0,
    by: 0.27,
    bz: 0.95,
    bvx: 0,
    bvy: 0,
    bvz: 0,
    spinX: 0,
    isSmash: false,
    lastHitBy: 'player' as 'player' | 'ai',
    bouncesOnTargetSide: 0,
    bouncedOwnSideOnServe: false,
    isServeStroke: false,

    // Visual juice (fixed-size pre-allocated arrays / capped pools)
    shakeTimer: 0,
    shakeMag: 0,
    keys: new Set<string>(),
    trail: [] as BallTrailPoint[],
    rings: [] as CourtRingEffect[],
    callouts: [] as FloatingCallout[],
  });

  const spawnRing = (x: number, y: number, z: number, color: string, radius = 0.14) => {
    const rings = simRef.current.rings;
    if (rings.length >= 12) rings.shift();
    rings.push({ x, y, z, age: 0, maxAge: 0.34, color, radius });
  };

  const spawnCallout = (text: string, x: number, y: number, z: number, color: string) => {
    const callouts = simRef.current.callouts;
    if (callouts.length >= 4) callouts.shift();
    callouts.push({ text, x, y, z, age: 0, maxAge: 0.85, color });
  };

  const playSound = useCallback((kind: 'paddle' | 'smash' | 'table' | 'net' | 'win' | 'lose') => {
    if (mutedRef.current) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;

      const tone = (
        freq: number,
        endFreq: number,
        dur: number,
        type: OscillatorType,
        gainVal: number
      ) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
        gain.gain.setValueAtTime(gainVal, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur);
      };

      if (kind === 'paddle') tone(560, 340, 0.06, 'triangle', 0.14);
      else if (kind === 'smash') tone(820, 240, 0.12, 'sawtooth', 0.16);
      else if (kind === 'table') tone(320, 175, 0.045, 'sine', 0.12);
      else if (kind === 'net') tone(145, 70, 0.1, 'triangle', 0.13);
      else if (kind === 'win') {
        tone(523, 659, 0.15, 'triangle', 0.14);
        window.setTimeout(() => tone(659, 880, 0.2, 'triangle', 0.14), 100);
      } else {
        tone(280, 170, 0.16, 'sine', 0.12);
      }
    } catch {
      // ignore audio restrictions
    }
  }, []);

  const prepareServe = useCallback((nextServer: ServerSide) => {
    const s = simRef.current;
    s.server = nextServer;
    s.awaitingServe = true;
    s.serveLockTimer = 0.25;
    s.aiServeTimer = diffRef.current === 'champion_sam' ? 0.42 : 0.62;
    s.rally = 0;
    s.spinX = 0;
    s.isSmash = false;
    s.bouncesOnTargetSide = 0;
    s.bouncedOwnSideOnServe = false;
    s.isServeStroke = true;
    s.trail.length = 0;
    s.targetAz = -1.0;

    if (nextServer === 'player') {
      s.bx = s.px;
      s.bz = clamp(s.pz - 0.07, 0.82, 1.06);
      s.by = 0.27;
      s.lastHitBy = 'player';
      setStatusBanner('Your Serve · Click table or press Space');
    } else {
      s.bx = s.ax;
      s.bz = -0.96;
      s.by = 0.27;
      s.lastHitBy = 'ai';
      setStatusBanner(
        diffRef.current === 'champion_sam'
          ? 'Champion Sam Serving · Brace yourself!'
          : `${DIFFICULTIES[diffRef.current].label} Serving · Get ready`
      );
    }
    setServer(nextServer);
    setRallyCount(0);
  }, []);

  const launchPlayerServe = useCallback(() => {
    const s = simRef.current;
    if (
      phaseRef.current !== 'PLAYING' ||
      !s.awaitingServe ||
      s.server !== 'player' ||
      s.serveLockTimer > 0
    ) {
      return;
    }
    s.awaitingServe = false;
    s.isServeStroke = true;
    s.bouncedOwnSideOnServe = false;
    s.bouncesOnTargetSide = 0;
    s.lastHitBy = 'player';
    s.bx = s.px;
    s.bz = clamp(s.pz - 0.06, 0.78, 1.02);
    s.by = 0.28;

    // Guaranteed realistic 2-bounce serve: hits player half around z = 0.42, clears net, lands AI half
    const ownTargetZ = 0.42;
    const T1 = 0.285;
    const aimX = clamp(-s.px * 0.42 + s.pvx * 0.14, -0.78, 0.78);
    const midX = s.bx + (aimX - s.bx) * 0.34;
    s.bvz = (ownTargetZ - s.bz) / T1;
    s.bvx = (midX - s.bx) / T1;
    s.bvy = (TABLE_BOUNCE_Y - s.by + 0.5 * GRAVITY * T1 * T1) / T1;
    s.spinX = clamp(s.pvx * 0.24, -0.45, 0.45);
    s.isSmash = false;
    s.pSwingFlash = 1;
    s.rally = 1;
    setRallyCount(1);
    setStatusBanner('Rally live!');
    spawnRing(s.bx, s.by, s.bz, '#38bdf8', 0.14);
    playSound('paddle');
  }, [playSound]);

  const startNewMatch = useCallback(
    (selectedDiff?: Difficulty) => {
      if (selectedDiff) setDifficulty(selectedDiff);
      const s = simRef.current;
      s.pScore = 0;
      s.aScore = 0;
      s.px = 0;
      s.pz = 1.02;
      s.targetPx = 0;
      s.targetPz = 1.02;
      s.ax = 0;
      s.az = -1.0;
      s.targetAx = 0;
      s.targetAz = -1.0;
      s.bestRally = 0;
      s.pointPauseTimer = 0;
      s.rings.length = 0;
      s.callouts.length = 0;
      s.shakeTimer = 0;
      setPlayerScore(0);
      setAiScore(0);
      setBestRally(0);
      setRewardGranted(null);
      prepareServe('player');
      setPhase('PLAYING');
    },
    [prepareServe]
  );

  // Resize crisp high-DPI canvas buffer cleanly via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = clamp(rect.width - 16, 320, 1080);
      const cssH = clamp(rect.height - 16, 260, 700);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${Math.round(cssW)}px`;
      canvas.style.height = `${Math.round(cssH)}px`;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Main 60fps animation & sub-stepped physics loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const awardPoint = (winner: 'player' | 'ai', callout: string) => {
      const s = simRef.current;
      if (s.pointPauseTimer > 0) return;

      if (winner === 'player') {
        s.pScore += 1;
        setPlayerScore(s.pScore);
        playSound('win');
        spawnCallout(callout, s.bx, Math.max(0.25, s.by + 0.1), clamp(s.bz, -0.9, 0.9), '#34d399');
      } else {
        s.aScore += 1;
        setAiScore(s.aScore);
        playSound('lose');
        spawnCallout(callout, s.bx, Math.max(0.25, s.by + 0.1), clamp(s.bz, -0.9, 0.9), '#fb7185');
      }

      if (s.rally > s.bestRally) {
        s.bestRally = s.rally;
        setBestRally(s.bestRally);
      }

      const pWon = s.pScore >= TARGET_POINTS && s.pScore - s.aScore >= 2;
      const aWon = s.aScore >= TARGET_POINTS && s.aScore - s.pScore >= 2;

      if (pWon || aWon) {
        const spec = DIFFICULTIES[diffRef.current];
        const isSam = diffRef.current === 'champion_sam';
        setStatusBanner(
          pWon
            ? 'Match Point Won! Basement Champion!'
            : isSam
              ? 'Champion Sam Remains Undefeated!'
              : 'Match Complete · Rematch Ready'
        );
        setPhase('GAME_OVER');
        const coins = pWon
          ? spec.winCoins
          : isSam
            ? 8 + Math.min(18, Math.floor(s.bestRally / 2))
            : 6;
        const xp = pWon ? spec.winXp : isSam ? 22 + s.bestRally * 3 : 15;
        setRewardGranted({ coins, xp });
        void completeArcadeRef.current(coins, xp);
        notifyRef.current(
          pWon
            ? `Won Basement Table Tennis vs ${spec.label} (${s.pScore}-${s.aScore})! +${coins} coins`
            : isSam
              ? `Challenged Champion Sam (Best Rally ${s.bestRally})! +${coins} coins`
              : `Completed Table Tennis match! +${coins} coins`,
          pWon ? 'ok' : 'info'
        );
        return;
      }

      const totalPts = s.pScore + s.aScore;
      const inDeuce = s.pScore >= 10 && s.aScore >= 10;
      const nextServer: ServerSide = inDeuce
        ? totalPts % 2 === 0
          ? 'player'
          : 'ai'
        : Math.floor(totalPts / 2) % 2 === 0
          ? 'player'
          : 'ai';

      setStatusBanner(
        `${callout}${inDeuce ? ' · DEUCE' : s.pScore === 10 || s.aScore === 10 ? ' · GAME POINT' : ''}`
      );
      s.lastWinner = winner;
      s.pointPauseTimer = 0.85;
      s.awaitingServe = true;
      s.server = nextServer;
      setServer(nextServer);
    };

    const integrateSubstep = (subDt: number) => {
      const s = simRef.current;
      const diff = diffRef.current;
      const diffSpec = DIFFICULTIES[diff];
      const isSam = diff === 'champion_sam';

      if (s.pointPauseTimer > 0 || s.awaitingServe) return;

      // AI Footwork: Champion Sam predicts exact trajectory & depth, standard bots track ball x
      if (isSam) {
        if (s.bvz < 0) {
          const pred = predictAiIntercept(s.bx, s.by, s.bz, s.bvx, s.bvy, s.bvz, s.spinX);
          s.targetAx = pred.ix;
          s.targetAz = pred.iz;
        } else {
          s.targetAx = s.px * 0.22;
          s.targetAz = -1.0;
        }
      } else {
        s.targetAx =
          s.bvz < 0 ? clamp(s.bx + s.aiTargetOffset, -1.12, 1.12) : s.ax * 0.92;
        s.targetAz = -1.0;
      }

      const aiMaxStep = diffSpec.aiSpeed * subDt;
      s.ax += clamp(s.targetAx - s.ax, -aiMaxStep, aiMaxStep);
      s.az += clamp(s.targetAz - s.az, -aiMaxStep * 0.65, aiMaxStep * 0.65);

      // Integrate Ball Position & Spin
      const prevBx = s.bx;
      const prevBy = s.by;
      const prevBz = s.bz;

      s.bvx += s.spinX * SPIN_ACCEL_SCALE * subDt;
      s.bvy -= GRAVITY * subDt;
      s.bx += s.bvx * subDt;
      s.by += s.bvy * subDt;
      s.bz += s.bvz * subDt;

      // 1. Net Collision Check (swept z = 0 crossing)
      if ((prevBz > 0 && s.bz <= 0) || (prevBz < 0 && s.bz >= 0)) {
        const frac = Math.abs(prevBz) / Math.max(0.0001, Math.abs(s.bz - prevBz));
        const netX = prevBx + (s.bx - prevBx) * frac;
        const netY = prevBy + (s.by - prevBy) * frac;
        if (netY < NET_HEIGHT && Math.abs(netX) <= 1.07) {
          playSound('net');
          spawnRing(netX, netY, 0, '#ffffff', 0.16);
          if (netY > NET_HEIGHT * 0.72 && Math.abs(s.bvz) > 1.35) {
            // Dramatic net cord trickle over!
            s.bvz *= 0.62;
            s.bvy = 0.72;
            s.by = NET_HEIGHT + 0.025;
            spawnCallout('NET CORD!', netX, NET_HEIGHT + 0.15, 0, '#fde047');
          } else {
            awardPoint(s.lastHitBy === 'player' ? 'ai' : 'player', 'Net clip!');
            return;
          }
        }
      }

      // 2. Table Surface Bounce Check (y <= TABLE_BOUNCE_Y)
      if (s.by <= TABLE_BOUNCE_Y && s.bvy < 0) {
        const overTable = Math.abs(s.bx) <= 1.02 && Math.abs(s.bz) <= 1.04;
        if (overTable) {
          s.by = TABLE_BOUNCE_Y + 0.002;
          s.bvy = clamp(Math.abs(s.bvy) * 0.86, 0.96, 1.56);
          s.bvx += s.spinX * 0.22;
          playSound('table');
          spawnRing(
            s.bx,
            TABLE_BOUNCE_Y,
            s.bz,
            s.lastHitBy === 'player' ? '#38bdf8' : isSam ? '#fbbf24' : '#fb7185',
            0.13
          );

          if (s.isServeStroke) {
            const onHitterSide = s.lastHitBy === 'player' ? s.bz > 0 : s.bz < 0;
            if (onHitterSide) {
              if (s.bouncedOwnSideOnServe) {
                awardPoint(
                  s.lastHitBy === 'player' ? 'ai' : 'player',
                  'Double bounce on serve!'
                );
                return;
              }
              s.bouncedOwnSideOnServe = true;
              // Gently normalize rebound energy so serve clears net smoothly
              s.bvy = clamp(s.bvy, 1.24, 1.44);
            } else {
              s.bouncedOwnSideOnServe = true;
              s.bouncesOnTargetSide += 1;
              if (s.bouncesOnTargetSide >= 2) {
                awardPoint(s.lastHitBy, s.lastHitBy === 'player' ? 'Ace Serve!' : 'Opponent Ace!');
                return;
              }
            }
          } else {
            const onTargetSide = s.lastHitBy === 'player' ? s.bz < 0 : s.bz > 0;
            if (!onTargetSide) {
              awardPoint(s.lastHitBy === 'player' ? 'ai' : 'player', 'Hit own side!');
              return;
            }
            s.bouncesOnTargetSide += 1;
            if (s.bouncesOnTargetSide >= 2) {
              awardPoint(
                s.lastHitBy,
                s.lastHitBy === 'player'
                  ? s.isSmash
                    ? 'Smash Winner!'
                    : 'Clean Winner!'
                  : isSam
                    ? 'Sam Unstoppable!'
                    : 'Double Bounce!'
              );
              return;
            }
          }
        } else if (prevBy > TABLE_BOUNCE_Y && Math.abs(s.bz) > 1.04) {
          if (s.bouncesOnTargetSide === 0) {
            awardPoint(s.lastHitBy === 'player' ? 'ai' : 'player', 'Ball went long!');
          } else {
            awardPoint(
              s.lastHitBy,
              s.lastHitBy === 'player'
                ? 'Point Won!'
                : isSam
                  ? 'Champion Sam Point!'
                  : 'Missed Return!'
            );
          }
          return;
        }
      }

      // 3. Swept Player Paddle Hit Detection (near end)
      const pHitMinZ = s.pz - 0.16;
      const pHitMaxZ = s.pz + 0.15;
      const crossedPlayerZ =
        s.bvz > 0 &&
        ((prevBz <= pHitMaxZ && s.bz >= pHitMinZ) ||
          (s.bz >= pHitMinZ && s.bz <= pHitMaxZ));

      if (crossedPlayerZ && Math.abs(s.bx - s.px) <= 0.30 && s.by >= -0.05 && s.by < 0.85) {
        if (s.bouncesOnTargetSide === 0 && s.bz < 1.02) {
          awardPoint('ai', 'Hit before bounce!');
          return;
        }

        const offset = clamp((s.bx - s.px) / 0.28, -1, 1);
        const spaceSmash = s.keys.has(' ') || s.smashChargeTimer > 0;
        const forwardForce = clamp(-s.pvz * 0.26, 0, 0.55) + (spaceSmash ? 0.45 : 0);
        const smash = forwardForce > 0.34;
        const desiredSpeedZ = clamp(
          1.72 + forwardForce * 0.95 + (diff === 'pro' || isSam ? 0.18 : 0),
          1.68,
          2.75
        );

        const targetX = clamp(offset * 0.86 + s.pvx * 0.16, -0.92, 0.92);
        const targetZ = smash ? -0.72 : clamp(-0.56 - forwardForce * 0.2, -0.74, -0.32);
        const newSpin = clamp(s.pvx * 0.26 + offset * 0.22, -0.68, 0.68);
        const solved = solveShotTrajectory(
          s.bx,
          Math.max(0.14, s.by),
          s.pz - 0.16,
          targetX,
          targetZ,
          desiredSpeedZ,
          newSpin,
          smash ? NET_HEIGHT + 0.03 : NET_HEIGHT + 0.065
        );

        s.lastHitBy = 'player';
        s.isServeStroke = false;
        s.bouncesOnTargetSide = 0;
        s.bz = s.pz - 0.17;
        s.bvx = solved.vx;
        s.bvy = solved.vy;
        s.bvz = solved.vz;
        s.spinX = newSpin;
        s.isSmash = smash;
        s.pSwingFlash = 1;
        s.smashChargeTimer = 0;

        if (isSam) {
          s.aiTargetOffset = 0;
        } else {
          s.aiTargetOffset = (Math.random() - 0.5) * diffSpec.aiError * 2;
        }

        if (smash) {
          s.shakeTimer = 0.12;
          s.shakeMag = 4.5;
          spawnCallout('SMASH!', s.bx, s.by + 0.18, s.bz, '#fbbf24');
        }

        s.rally += 1;
        setRallyCount(s.rally);
        if (s.rally >= 8 && s.rally % 5 === 0) {
          spawnCallout(`${s.rally} HIT RALLY!`, 0, 0.42, 0, '#38bdf8');
        }
        setStatusBanner(smash ? 'Topspin Smash!' : `Rally ${s.rally}`);
        spawnRing(s.bx, s.by, s.bz, smash ? '#fbbf24' : '#f87171', smash ? 0.22 : 0.15);
        playSound(smash ? 'smash' : 'paddle');
        return;
      }

      // 4. Swept AI Paddle Hit Detection (far end)
      const aHitMinZ = s.az - 0.15;
      const aHitMaxZ = s.az + 0.16;
      const hitReachX = isSam ? 0.34 : 0.26;
      const crossedAiZ =
        s.bvz < 0 &&
        ((prevBz >= aHitMinZ && s.bz <= aHitMaxZ) ||
          (s.bz >= aHitMinZ && s.bz <= aHitMaxZ));

      if (crossedAiZ && Math.abs(s.bx - s.ax) <= hitReachX && s.by >= -0.05 && s.by < 0.88) {
        if (s.bouncesOnTargetSide === 0 && !s.isServeStroke) {
          awardPoint('player', 'Opponent volleyed!');
          return;
        }

        let targetX: number;
        let targetZ: number;
        let aiSmash = false;
        let desiredSpeedZ = diffSpec.aiShotSpeed;
        let newSpin = 0;

        if (isSam) {
          // Champion Sam aims decisively away from player's current position with wicked curve
          const openSide = s.px >= 0 ? -1 : 1;
          const sharpAngle = openSide * (0.64 + Math.random() * 0.26);
          aiSmash = Math.random() < diffSpec.aiSmashChance || s.by > 0.26;
          const isDropShot = !aiSmash && Math.random() < 0.16;
          targetX = clamp(sharpAngle, -0.90, 0.90);
          targetZ = isDropShot ? 0.34 : aiSmash ? 0.68 : 0.54 + Math.random() * 0.12;
          desiredSpeedZ = isDropShot ? 1.68 : aiSmash ? 2.68 : 2.34;
          newSpin = openSide * (0.35 + Math.random() * 0.32);
        } else {
          const spread = diff === 'pro' ? 0.82 : diff === 'club' ? 0.68 : 0.5;
          targetX = clamp((Math.random() - 0.5) * 2 * spread, -0.88, 0.88);
          aiSmash = Math.random() < diffSpec.aiSmashChance;
          targetZ = aiSmash ? 0.68 : 0.48 + Math.random() * 0.18;
          desiredSpeedZ = diffSpec.aiShotSpeed + (aiSmash ? 0.38 : 0);
          newSpin = (Math.random() - 0.5) * (diff === 'casual' ? 0.1 : 0.38);
        }

        const solved = solveShotTrajectory(
          s.bx,
          Math.max(0.14, s.by),
          s.az + 0.16,
          targetX,
          targetZ,
          desiredSpeedZ,
          newSpin,
          aiSmash ? NET_HEIGHT + 0.032 : NET_HEIGHT + 0.075
        );

        s.lastHitBy = 'ai';
        s.isServeStroke = false;
        s.bouncesOnTargetSide = 0;
        s.bz = s.az + 0.17;
        s.bvx = solved.vx;
        s.bvy = solved.vy;
        s.bvz = solved.vz;
        s.spinX = newSpin;
        s.isSmash = aiSmash;
        s.aSwingFlash = 1;

        if (aiSmash) {
          s.shakeTimer = 0.11;
          s.shakeMag = 4.0;
          spawnCallout(isSam ? 'SAM SMASH!' : 'SMASH!', s.bx, s.by + 0.18, s.bz, '#fb7185');
        }

        s.rally += 1;
        setRallyCount(s.rally);
        setStatusBanner(
          aiSmash
            ? isSam
              ? 'Champion Sam Counter-Smash!'
              : 'Incoming Smash!'
            : `Rally ${s.rally}`
        );
        spawnRing(s.bx, s.by, s.bz, isSam ? '#fbbf24' : '#38bdf8', aiSmash ? 0.22 : 0.15);
        playSound(aiSmash ? 'smash' : 'paddle');
        return;
      }

      // 5. Out of Play Bounds Check
      if (s.bz > 1.42 || s.bz < -1.42 || Math.abs(s.bx) > 1.56 || s.by < -0.55) {
        if (s.bouncesOnTargetSide >= 1) {
          awardPoint(
            s.lastHitBy,
            s.lastHitBy === 'player'
              ? 'Clean Winner!'
              : isSam
                ? 'Champion Sam Winner!'
                : 'Missed Return!'
          );
        } else {
          awardPoint(s.lastHitBy === 'player' ? 'ai' : 'player', 'Wide / Long!');
        }
      }
    };

    const stepPhysics = (dt: number) => {
      const s = simRef.current;
      if (phaseRef.current !== 'PLAYING') return;

      const diff = diffRef.current;
      const diffSpec = DIFFICULTIES[diff];
      const isSam = diff === 'champion_sam';

      // Keyboard movement
      const moveSpeed = 2.15;
      if (s.keys.has('a') || s.keys.has('arrowleft')) {
        s.targetPx = clamp(s.targetPx - moveSpeed * dt, -1.22, 1.22);
      }
      if (s.keys.has('d') || s.keys.has('arrowright')) {
        s.targetPx = clamp(s.targetPx + moveSpeed * dt, -1.22, 1.22);
      }
      if (s.keys.has('w') || s.keys.has('arrowup')) {
        s.targetPz = clamp(s.targetPz - 0.95 * dt, 0.76, 1.18);
      }
      if (s.keys.has('s') || s.keys.has('arrowdown')) {
        s.targetPz = clamp(s.targetPz + 0.95 * dt, 0.76, 1.18);
      }

      s.prevPx = s.px;
      s.prevPz = s.pz;
      s.px += (s.targetPx - s.px) * Math.min(1, dt * 22);
      s.pz += (s.targetPz - s.pz) * Math.min(1, dt * 22);
      s.pvx = (s.px - s.prevPx) / Math.max(0.004, dt);
      s.pvz = (s.pz - s.prevPz) / Math.max(0.004, dt);

      s.pSwingFlash = Math.max(0, s.pSwingFlash - dt * 4.5);
      s.aSwingFlash = Math.max(0, s.aSwingFlash - dt * 4.5);
      s.smashChargeTimer = Math.max(0, s.smashChargeTimer - dt);
      s.shakeTimer = Math.max(0, s.shakeTimer - dt);

      // Update expanding court rings & callouts
      for (let i = s.rings.length - 1; i >= 0; i--) {
        s.rings[i].age += dt;
        if (s.rings[i].age >= s.rings[i].maxAge) s.rings.splice(i, 1);
      }
      for (let i = s.callouts.length - 1; i >= 0; i--) {
        s.callouts[i].age += dt;
        if (s.callouts[i].age >= s.callouts[i].maxAge) s.callouts.splice(i, 1);
      }

      if (s.pointPauseTimer > 0) {
        s.pointPauseTimer -= dt;
        if (s.pointPauseTimer <= 0) {
          prepareServe(s.server);
        }
        return;
      }

      if (s.awaitingServe) {
        s.serveLockTimer = Math.max(0, s.serveLockTimer - dt);
        if (s.server === 'player') {
          s.bx = s.px;
          s.bz = clamp(s.pz - 0.07, 0.78, 1.04);
          s.by = 0.27 + Math.sin(performance.now() * 0.0065) * 0.025;
        } else {
          s.ax += (0 - s.ax) * Math.min(1, dt * 6);
          s.bx = s.ax;
          s.bz = s.az + 0.07;
          s.by = 0.28;
          s.aiServeTimer -= dt;
          if (s.aiServeTimer <= 0) {
            s.awaitingServe = false;
            s.isServeStroke = true;
            s.bouncedOwnSideOnServe = false;
            s.bouncesOnTargetSide = 0;
            s.lastHitBy = 'ai';

            // Guaranteed 2-bounce realistic serve onto player side
            const ownTargetZ = -0.42;
            const T1 = isSam ? 0.275 : 0.295;
            const aimX = isSam
              ? (s.px >= 0 ? -0.76 : 0.76)
              : (Math.random() - 0.5) * 1.15;
            const midX = s.bx + (aimX - s.bx) * 0.34;
            s.bvz = (ownTargetZ - s.bz) / T1;
            s.bvx = (midX - s.bx) / T1;
            s.bvy = (TABLE_BOUNCE_Y - s.by + 0.5 * GRAVITY * T1 * T1) / T1;
            s.spinX = isSam ? (s.px >= 0 ? -0.45 : 0.45) : (Math.random() - 0.5) * 0.25;
            s.isSmash = false;
            s.aSwingFlash = 1;
            s.rally = 1;
            setRallyCount(1);
            setStatusBanner(isSam ? 'Champion Sam Serves!' : 'Rally live!');
            spawnRing(s.bx, s.by, s.bz, isSam ? '#fbbf24' : '#38bdf8', 0.14);
            playSound('paddle');
          }
        }
        return;
      }

      // Run 2 sub-steps per animation frame for crisp swept collisions
      const subDt = dt * 0.5;
      integrateSubstep(subDt);
      if (!s.awaitingServe && s.pointPauseTimer <= 0 && phaseRef.current === 'PLAYING') {
        integrateSubstep(subDt);
      }

      // Record motion trail once per frame
      s.trail.push({ x: s.bx, y: s.by, z: s.bz, smash: s.isSmash });
      if (s.trail.length > 12) s.trail.shift();
    };

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const s = simRef.current;
      const diff = diffRef.current;
      const diffSpec = DIFFICULTIES[diff];
      const isSam = diff === 'champion_sam';

      ctx.save();
      if (s.shakeTimer > 0) {
        const mag = s.shakeMag * (s.shakeTimer / 0.12) * (w / 980);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // 2.5D Perspective projection helper
      const proj = (tx: number, ty: number, tz: number) => {
        const depth = (tz + 1) * 0.5;
        const scale = 0.56 + depth * 0.44;
        const screenX = w * 0.5 + tx * (w * 0.275) * scale;
        const tableY = h * 0.25 + Math.pow(depth, 1.07) * (h * 0.55);
        const screenY = tableY - ty * (h * 0.36) * scale;
        return { x: screenX, y: screenY, scale };
      };

      // 1. Basement Arena Background & Overhead Tournament Spotlight
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.42,
        w * 0.04,
        w * 0.5,
        h * 0.52,
        w * 0.72
      );
      if (isSam) {
        bgGrad.addColorStop(0, '#2a1222');
        bgGrad.addColorStop(0.55, '#130b1c');
        bgGrad.addColorStop(1, '#060812');
      } else {
        bgGrad.addColorStop(0, '#162f59');
        bgGrad.addColorStop(0.55, '#0b1831');
        bgGrad.addColorStop(1, '#050b18');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Arena court perimeter surround markings
      ctx.strokeStyle = isSam ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = Math.max(1.5, w * 0.002);
      ctx.strokeRect(w * 0.06, h * 0.08, w * 0.88, h * 0.85);

      ctx.fillStyle = isSam ? 'rgba(251, 191, 36, 0.32)' : 'rgba(148, 163, 184, 0.26)';
      ctx.font = `700 ${Math.round(w * 0.0125)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(
        isSam
          ? 'BOSSCODER BASEMENT ARENA · CHAMPION SAM UNBEATABLE CHALLENGE'
          : 'BOSSCODER BASEMENT · TABLE TENNIS ARENA',
        w * 0.5,
        h * 0.055
      );

      // Table Corner Coordinates
      const fl = proj(-1, 0, -1);
      const fr = proj(1, 0, -1);
      const nr = proj(1, 0, 1);
      const nl = proj(-1, 0, 1);

      // Table Shadow on Basement Floor
      ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
      ctx.beginPath();
      ctx.moveTo(fl.x - 14, fl.y + h * 0.055);
      ctx.lineTo(fr.x + 14, fr.y + h * 0.055);
      ctx.lineTo(nr.x + 28, nr.y + h * 0.082);
      ctx.lineTo(nl.x - 28, nl.y + h * 0.082);
      ctx.closePath();
      ctx.fill();

      // Table Legs
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(5, w * 0.007);
      ctx.beginPath();
      ctx.moveTo(nl.x + w * 0.02, nl.y + 8);
      ctx.lineTo(nl.x + w * 0.02, nl.y + h * 0.068);
      ctx.moveTo(nr.x - w * 0.02, nr.y + 8);
      ctx.lineTo(nr.x - w * 0.02, nr.y + h * 0.068);
      ctx.stroke();

      // 3D Table Front Apron Edge
      ctx.fillStyle = isSam ? '#1c2541' : '#093823';
      ctx.beginPath();
      ctx.moveTo(nl.x, nl.y);
      ctx.lineTo(nr.x, nr.y);
      ctx.lineTo(nr.x, nr.y + h * 0.024);
      ctx.lineTo(nl.x, nl.y + h * 0.024);
      ctx.closePath();
      ctx.fill();

      // Table Top Playing Surface (Championship Blue-Slate for Champion Sam, ITTF Green otherwise)
      const tableGrad = ctx.createLinearGradient(0, fl.y, 0, nl.y);
      if (isSam) {
        tableGrad.addColorStop(0, '#1e3a5f');
        tableGrad.addColorStop(1, '#25528a');
      } else {
        tableGrad.addColorStop(0, '#0e5837');
        tableGrad.addColorStop(1, '#147a4d');
      }
      ctx.fillStyle = tableGrad;
      ctx.beginPath();
      ctx.moveTo(fl.x, fl.y);
      ctx.lineTo(fr.x, fr.y);
      ctx.lineTo(nr.x, nr.y);
      ctx.lineTo(nl.x, nl.y);
      ctx.closePath();
      ctx.fill();

      // Crisp White Court Markings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = Math.max(2, w * 0.0026);
      ctx.beginPath();
      ctx.moveTo(fl.x, fl.y);
      ctx.lineTo(fr.x, fr.y);
      ctx.lineTo(nr.x, nr.y);
      ctx.lineTo(nl.x, nl.y);
      ctx.closePath();
      ctx.stroke();

      const cFar = proj(0, 0, -1);
      const cNear = proj(0, 0, 1);
      ctx.lineWidth = Math.max(1.4, w * 0.0018);
      ctx.beginPath();
      ctx.moveTo(cFar.x, cFar.y);
      ctx.lineTo(cNear.x, cNear.y);
      ctx.stroke();

      // Incoming Landing Target Helper Ring on Player Side (helps read spin & depth!)
      if (!s.awaitingServe && s.pointPauseTimer <= 0 && s.bvz > 0 && s.bz < 0.85) {
        // Estimate bounce point on player side
        let sx = s.bx;
        let sy = s.by;
        let sz = s.bz;
        let svx = s.bvx;
        let svy = s.bvy;
        const svz = s.bvz;
        for (let i = 0; i < 40; i++) {
          svx += s.spinX * SPIN_ACCEL_SCALE * 0.02;
          svy -= GRAVITY * 0.02;
          sx += svx * 0.02;
          sy += svy * 0.02;
          sz += svz * 0.02;
          if (sy <= TABLE_BOUNCE_Y && svy < 0 && sz > 0) break;
        }
        if (Math.abs(sx) <= 1.05 && sz > 0 && sz <= 1.08) {
          const lp = proj(sx, 0.005, sz);
          ctx.strokeStyle = s.isSmash
            ? 'rgba(251, 191, 36, 0.72)'
            : 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(lp.x, lp.y, 13 * lp.scale, 7 * lp.scale, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Expanding Hit & Bounce Court Rings
      for (let i = 0; i < s.rings.length; i++) {
        const rg = s.rings[i];
        const t = rg.age / rg.maxAge;
        const rp = proj(rg.x, rg.y, rg.z);
        const rad = (rg.radius + t * 0.24) * (w * 0.14) * rp.scale;
        ctx.strokeStyle = rg.color;
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rad, rad * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Draw Paddle Helper
      const drawPaddle = (
        px: number,
        py: number,
        pz: number,
        isPlayer: boolean,
        flash: number
      ) => {
        const base = proj(px, py, pz);
        const r = (isPlayer ? w * 0.032 : w * 0.025) * base.scale;
        ctx.save();
        ctx.translate(base.x, base.y);
        ctx.rotate(px * 0.24);

        // Handle
        ctx.fillStyle = isPlayer ? '#a1623b' : '#78350f';
        ctx.fillRect(-r * 0.18, r * 0.65, r * 0.36, r * 0.72);

        // Blade
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 1.12, 0, 0, Math.PI * 2);
        ctx.fillStyle = isPlayer
          ? flash > 0.1
            ? '#f87171'
            : '#dc2626'
          : flash > 0.1
            ? '#eab308'
            : diffSpec.paddlePrimary;
        ctx.fill();
        ctx.lineWidth = isPlayer || isSam ? 3 : 2;
        ctx.strokeStyle = flash > 0.1 ? '#fde047' : isPlayer ? '#e2e8f0' : diffSpec.paddleEdge;
        ctx.stroke();

        // Crown emblem on Champion Sam's paddle
        if (!isPlayer && isSam) {
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      drawPaddle(s.ax, 0.16, s.az, false, s.aSwingFlash);

      const drawBallAndShadow = () => {
        const sh = proj(s.bx, 0, s.bz);
        const shAlpha = Math.max(0.12, 0.48 - s.by * 0.35);
        const shRad = Math.max(4, (w * 0.0115 - s.by * (w * 0.0055)) * sh.scale);
        ctx.fillStyle = `rgba(2, 6, 23, ${shAlpha})`;
        ctx.beginPath();
        ctx.ellipse(sh.x, sh.y, shRad, shRad * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < s.trail.length; i++) {
          const pt = s.trail[i];
          const tp = proj(pt.x, pt.y, pt.z);
          const alpha = ((i + 1) / s.trail.length) * (pt.smash ? 0.58 : 0.24);
          ctx.fillStyle = pt.smash
            ? `rgba(251, 191, 36, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(
            tp.x,
            tp.y,
            Math.max(2, w * 0.0078 * tp.scale * ((i + 1) / s.trail.length)),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        const bp = proj(s.bx, s.by, s.bz);
        const br = Math.max(5.5, w * 0.0098 * bp.scale);
        const ballGrad = ctx.createRadialGradient(
          bp.x - br * 0.3,
          bp.y - br * 0.3,
          1,
          bp.x,
          bp.y,
          br
        );
        ballGrad.addColorStop(0, '#ffffff');
        ballGrad.addColorStop(0.55, s.isSmash ? '#fde047' : '#fdba74');
        ballGrad.addColorStop(1, s.isSmash ? '#f59e0b' : '#ea580c');
        ctx.fillStyle = ballGrad;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, br, 0, Math.PI * 2);
        ctx.fill();
      };

      if (s.bz < 0) drawBallAndShadow();

      // Center Net
      const netL = proj(-1.06, 0, 0);
      const netR = proj(1.06, 0, 0);
      const netTopL = proj(-1.06, NET_HEIGHT, 0);
      const netTopR = proj(1.06, NET_HEIGHT, 0);

      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.beginPath();
      ctx.moveTo(netL.x, netL.y);
      ctx.lineTo(netR.x, netR.y);
      ctx.lineTo(netTopR.x, netTopR.y);
      ctx.lineTo(netTopL.x, netTopL.y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      for (let m = 1; m < 18; m++) {
        const t = m / 18;
        ctx.beginPath();
        ctx.moveTo(netL.x + (netR.x - netL.x) * t, netL.y + (netR.y - netL.y) * t);
        ctx.lineTo(netTopL.x + (netTopR.x - netTopL.x) * t, netTopL.y + (netTopR.y - netTopL.y) * t);
        ctx.stroke();
      }

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.5, w * 0.003);
      ctx.beginPath();
      ctx.moveTo(netTopL.x, netTopL.y);
      ctx.lineTo(netTopR.x, netTopR.y);
      ctx.stroke();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(3.5, w * 0.0042);
      ctx.beginPath();
      ctx.moveTo(netL.x, netL.y + 4);
      ctx.lineTo(netTopL.x, netTopL.y - 2);
      ctx.moveTo(netR.x, netR.y + 4);
      ctx.lineTo(netTopR.x, netTopR.y - 2);
      ctx.stroke();

      if (s.bz >= 0) drawBallAndShadow();

      // Player Paddle (foreground)
      drawPaddle(s.px, 0.16, s.pz, true, s.pSwingFlash);

      // Serve prompt right on player's side when awaiting serve
      if (phaseRef.current === 'PLAYING' && s.awaitingServe && s.server === 'player' && s.pointPauseTimer <= 0) {
        const sp = proj(0, 0.02, 0.62);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.font = `800 ${Math.round(w * 0.0155)}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('CLICK OR PRESS SPACE TO SERVE', sp.x, sp.y);
      }

      // Floating World-Space Callouts
      for (let i = 0; i < s.callouts.length; i++) {
        const co = s.callouts[i];
        const t = co.age / co.maxAge;
        const cp = proj(co.x, co.y + t * 0.25, co.z);
        ctx.globalAlpha = Math.max(0, 1 - t * t);
        ctx.fillStyle = co.color;
        ctx.font = `800 ${Math.round(w * 0.02)}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(co.text, cp.x, cp.y);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      stepPhysics(dt);
      drawFrame();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      simRef.current.keys.add(k);
      if (k === ' ') {
        if (phaseRef.current === 'PLAYING') {
          e.preventDefault();
          if (simRef.current.awaitingServe) {
            launchPlayerServe();
          } else {
            // Timed smash swing window
            simRef.current.smashChargeTimer = 0.2;
            simRef.current.pSwingFlash = 0.7;
          }
        }
      } else if (k === 'escape' && phaseRef.current === 'PLAYING') {
        setPhase('PAUSED');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, [launchPlayerServe, playSound, prepareServe]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || phaseRef.current !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    simRef.current.targetPx = clamp(nx * 1.48, -1.22, 1.22);
    simRef.current.targetPz = clamp(0.76 + (ny - 0.52) * 0.92, 0.76, 1.18);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handlePointerMove(e);
    if (phaseRef.current === 'PLAYING') {
      if (simRef.current.awaitingServe) {
        launchPlayerServe();
      } else {
        // Clicking triggers a crisp smash swing window!
        simRef.current.smashChargeTimer = 0.2;
        simRef.current.pSwingFlash = 0.7;
      }
    }
  };

  const isSamSelected = difficulty === 'champion_sam';
  const activeSpec = DIFFICULTIES[difficulty];

  return (
    <div className="fixed inset-0 z-40 bg-[#050a16] text-white flex flex-col select-none">
      {/* Unobtrusive Top Match HUD */}
      <header className="px-4 md:px-6 py-2.5 border-b border-white/15 bg-[#0b1326] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToBasement}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold whitespace-nowrap"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Back to 3D Basement
          </button>
          <div className="hidden sm:block">
            <div className="font-display font-bold text-sm leading-tight flex items-center gap-1.5">
              <span>Basement Table Tennis Arena</span>
              {isSamSelected && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                  <Crown size={10} aria-hidden="true" />
                  Unbeatable
                </span>
              )}
            </div>
            <div className="text-[11px] text-white/70">{statusBanner}</div>
          </div>
        </div>

        {/* Live Match Scoreboard */}
        <div className="flex items-center gap-4 px-4 py-1.5 rounded-xl bg-white/6 border border-white/15">
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
              {currentUser.name.split(' ')[0]}{' '}
              {server === 'player' && phase === 'PLAYING' ? '· SERVE' : ''}
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums leading-none mt-0.5">
              {playerScore}
            </div>
          </div>
          <div className="text-xs font-mono text-white/50">VS</div>
          <div className="text-left">
            <div
              className={`text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 ${
                isSamSelected ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              {isSamSelected && <Crown size={11} aria-hidden="true" />}
              <span>
                {isSamSelected ? 'Champion Sam' : `${activeSpec.label} Bot`}
                {server === 'ai' && phase === 'PLAYING' ? ' · SERVE' : ''}
              </span>
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums leading-none mt-0.5">
              {aiScore}
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <span className="hidden md:inline text-xs font-mono tabular-nums text-white/75 mr-1">
            Rally: {rallyCount} · Best: {bestRally}
          </span>
          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="p-2 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {phase === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setPhase('PAUSED')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold whitespace-nowrap"
            >
              <Pause size={14} aria-hidden="true" />
              Pause
            </button>
          )}
          <button
            type="button"
            onClick={() => startNewMatch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1d4ed8] hover:bg-[#2563eb] text-xs font-bold whitespace-nowrap"
          >
            <RotateCcw size={14} aria-hidden="true" />
            Restart
          </button>
        </div>
      </header>

      {/* Main Court Canvas Container */}
      <div
        ref={containerRef}
        className="relative flex-1 flex items-center justify-center p-2 overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handleCanvasPointerDown}
          className="rounded-2xl border border-white/15 shadow-2xl cursor-crosshair touch-none"
        />

        {/* TITLE MENU OVERLAY */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#050a16]/84 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-2xl rounded-2xl bg-[#0f172a] border border-white/15 p-5 md:p-7 space-y-5 shadow-2xl">
              <div>
                <p className="text-xs font-semibold text-sky-400">
                  Bosscoder School of Technology · Basement Court
                </p>
                <h2 className="text-2xl font-extrabold mt-1">Table Tennis Championship</h2>
                <p className="text-xs text-white/75 mt-1.5 leading-relaxed">
                  First to 11 points (win by 2 at deuce). Glide your mouse/finger or use WASD/Arrow keys to control the paddle. Click or press Space to serve and unleash topspin smashes!
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-white/85">Select Your Opponent</p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {(Object.values(DIFFICULTIES) as DifficultySpec[]).map((d) => {
                    const active = difficulty === d.id;
                    const isLegend = d.id === 'champion_sam';
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`p-3.5 rounded-xl border text-left transition-colors ${
                          active
                            ? isLegend
                              ? 'bg-gradient-to-br from-[#7f1d1d] to-[#991b1b] border-amber-400 text-white shadow-lg'
                              : 'bg-[#1d4ed8] border-sky-400 text-white'
                            : isLegend
                              ? 'bg-amber-500/10 border-amber-400/35 text-white hover:bg-amber-500/15'
                              : 'bg-white/5 border-white/15 text-white/85 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-sm font-extrabold">
                            {isLegend && <Crown size={15} className="text-amber-300 shrink-0" aria-hidden="true" />}
                            <span>{d.label}</span>
                          </div>
                          {d.badge && (
                            <span className="px-2 py-0.5 rounded bg-amber-400 text-[#1c1003] text-[10px] font-black tracking-wider">
                              {d.badge}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] opacity-85 mt-1 leading-snug">{d.desc}</div>
                        <div className="text-[10px] font-mono mt-2 text-amber-300">
                          {isLegend
                            ? 'Survive rallies for Bonus XP & Coins'
                            : `Win Reward: +${d.winCoins} coins · +${d.winXp} XP`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onBackToBasement}
                  className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold"
                >
                  Back to Basement
                </button>
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold whitespace-nowrap transition-colors ${
                    isSamSelected
                      ? 'bg-amber-400 hover:bg-amber-300 text-[#1c1003]'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-[#061210]'
                  }`}
                >
                  {isSamSelected ? <Flame size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {isSamSelected ? 'Challenge Champion Sam' : 'Start Match'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#050a16]/78 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0f172a] border border-white/15 p-6 text-center space-y-4">
              <h2 className="text-xl font-extrabold">Match Paused</h2>
              <p className="text-xs text-white/75 font-mono tabular-nums">
                Score {playerScore} – {aiScore} vs {activeSpec.label} · Best rally {bestRally}
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setPhase('PLAYING')}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#061210] text-xs font-extrabold"
                >
                  Resume Match
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('TITLE_MENU')}
                  className="w-full py-2.5 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold"
                >
                  Change Opponent
                </button>
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className="w-full py-2.5 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold"
                >
                  Restart Match
                </button>
                <button
                  type="button"
                  onClick={onBackToBasement}
                  className="w-full py-2 rounded-xl text-xs font-semibold text-white/70 hover:text-white"
                >
                  Return to 3D Basement
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER MODAL */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#050a16]/84 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-white/15 p-6 text-center space-y-5 shadow-2xl">
              <div
                className={`h-12 w-12 mx-auto rounded-2xl border grid place-items-center ${
                  isSamSelected && playerScore <= aiScore
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                    : 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                }`}
              >
                {isSamSelected && playerScore <= aiScore ? (
                  <ShieldAlert size={24} aria-hidden="true" />
                ) : (
                  <Trophy size={24} aria-hidden="true" />
                )}
              </div>

              <div>
                <h2 className="text-2xl font-extrabold">
                  {playerScore > aiScore
                    ? 'Basement Champion!'
                    : isSamSelected
                      ? 'Champion Sam Prevailed!'
                      : 'Good Match!'}
                </h2>
                <p className="text-sm text-white/80 mt-1 font-mono tabular-nums">
                  Final Score: {playerScore} – {aiScore} · Longest Rally: {bestRally} hits
                </p>
              </div>

              {rewardGranted && (
                <div className="p-3.5 rounded-xl bg-white/6 border border-white/12 flex items-center justify-center gap-4 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-amber-300 font-mono">
                    <Coins size={15} aria-hidden="true" />+{rewardGranted.coins} Coins
                  </span>
                  <span className="text-white/40">·</span>
                  <span className="text-sky-300 font-mono">+{rewardGranted.xp} XP</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPhase('TITLE_MENU')}
                  className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15 text-xs font-semibold whitespace-nowrap"
                >
                  Change Opponent
                </button>
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#061210] text-xs font-extrabold whitespace-nowrap"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Play Again
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Bottom Control Legend */}
      <div className="px-4 py-2 border-t border-white/10 bg-[#0b1326] text-center text-[11px] text-white/65 shrink-0">
        Controls: Move Mouse / Touch to aim paddle · WASD or Arrow Keys · Click or Space to Serve &amp; Smash
      </div>
    </div>
  );
}
