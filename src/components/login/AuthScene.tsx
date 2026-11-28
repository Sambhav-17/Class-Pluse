import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, PerformanceMonitor, TorusKnot } from "@react-three/drei";
import { useReducedMotion } from "motion/react";
import * as THREE from "three";

export type LoginPalette = "aurora" | "sunset" | "tide";

const paletteColors: Record<LoginPalette, { primary: string; secondary: string; glow: string; accent: string }> = {
  aurora: { primary: "#ae79ff", secondary: "#62e9dd", glow: "#6d45dc", accent: "#d7a4ff" },
  sunset: { primary: "#ff987b", secondary: "#ffd274", glow: "#c94d94", accent: "#ffc5a0" },
  tide: { primary: "#68b9ff", secondary: "#66edd0", glow: "#288acb", accent: "#a4e5ff" },
};

function SceneObjects({
  lowPower,
  successful,
  palette,
}: {
  lowPower: boolean;
  successful: boolean;
  palette: LoginPalette;
}) {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const knot = useRef<THREE.Mesh>(null);
  const orbitA = useRef<THREE.Group>(null);
  const orbitB = useRef<THREE.Group>(null);
  const satellite = useRef<THREE.Group>(null);
  const colors = paletteColors[palette] ?? paletteColors.aurora;
  const positions = useMemo(() => {
    const count = lowPower ? 500 : 2000;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const radius = 2.15 + Math.random() * 1.6;
      const theta = Math.random() * Math.PI * 2;
      const armWave = Math.sin(theta * 2.4) * 0.48;
      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = armWave + (Math.random() - 0.5) * 0.68;
      positions[i * 3 + 2] = Math.sin(theta) * radius * 0.78;
    }
    return positions;
  }, [lowPower]);
  const particleColors = useMemo(() => {
    const colors = new Float32Array(positions.length);
    const first = new THREE.Color(paletteColors[palette]?.primary ?? paletteColors.aurora.primary);
    const second = new THREE.Color(paletteColors[palette]?.secondary ?? paletteColors.aurora.secondary);
    for (let i = 0; i < positions.length / 3; i += 1) {
      const color = first.clone().lerp(second, Math.random() * 0.8);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    return colors;
  }, [palette, positions]);

  useFrame((state, delta) => {
    const elapsed = state.clock.elapsedTime;
    const pointerX = state.pointer.x;
    const pointerY = state.pointer.y;
    const scrollOffset = typeof window === "undefined"
      ? 0
      : Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, pointerX * 0.2, 1.4, delta);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, pointerY * 0.12 - scrollOffset * 0.32, 1.4, delta);
    state.camera.position.z = THREE.MathUtils.damp(state.camera.position.z, successful ? 8.6 : 10, 1.2, delta);
    state.camera.lookAt(0, 0, 0);
    if (group.current) {
      group.current.rotation.y += delta * 0.035;
      group.current.rotation.x = THREE.MathUtils.damp(
        group.current.rotation.x,
        pointerY * 0.055,
        2,
        delta,
      );
      group.current.rotation.z = THREE.MathUtils.damp(
        group.current.rotation.z,
        -pointerX * 0.045,
        2,
        delta,
      );
      group.current.position.y = 1.45 + Math.sin(elapsed * 0.22) * 0.12;
    }
    if (core.current) {
      core.current.rotation.x += delta * 0.12;
      core.current.rotation.y += delta * 0.18;
      const target = successful ? 1.28 : 1;
      core.current.scale.setScalar(THREE.MathUtils.damp(core.current.scale.x, target, 1.5, delta));
    }
    if (knot.current) {
      knot.current.rotation.x += delta * 0.08;
      knot.current.rotation.y -= delta * 0.1;
    }
    if (orbitA.current) {
      orbitA.current.rotation.z += delta * 0.035;
      orbitA.current.rotation.x = THREE.MathUtils.damp(
        orbitA.current.rotation.x,
        0.48 + pointerY * 0.06,
        1.4,
        delta,
      );
    }
    if (orbitB.current) {
      orbitB.current.rotation.y -= delta * 0.025;
      orbitB.current.rotation.z = Math.sin(elapsed * 0.17) * 0.08;
    }
    if (satellite.current) {
      const orbit = elapsed * 0.22;
      satellite.current.position.set(
        Math.cos(orbit) * 2.38,
        Math.sin(orbit) * 0.92,
        Math.sin(orbit) * 0.8,
      );
    }
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <pointLight position={[2.5, 1.6, 2]} color={colors.primary} intensity={30} distance={9} />
      <pointLight position={[-3, -1.5, -1]} color={colors.secondary} intensity={22} distance={10} />
      <group ref={group} position={[3.25, 1.45, -1.6]}>
        <mesh scale={2.25}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshBasicMaterial
            color={colors.glow}
            side={THREE.BackSide}
            transparent
            opacity={0.075}
            depthWrite={false}
          />
        </mesh>
        <mesh scale={2.12}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshBasicMaterial
            color={colors.primary}
            wireframe
            transparent
            opacity={0.07}
            depthWrite={false}
          />
        </mesh>
        <group ref={orbitA}>
          <mesh rotation={[Math.PI / 2, 0.15, 0]}>
            <torusGeometry args={[2.15, 0.009, 8, 180]} />
            <meshBasicMaterial color={colors.secondary} transparent opacity={0.78} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0.15, 0]}>
            <torusGeometry args={[2.21, 0.027, 6, 180]} />
            <meshBasicMaterial color={colors.secondary} transparent opacity={0.2} />
          </mesh>
        </group>
        <group ref={orbitB}>
          <mesh rotation={[0.95, 0.1, -0.62]}>
            <torusGeometry args={[1.77, 0.008, 8, 160]} />
            <meshBasicMaterial color={colors.accent} transparent opacity={0.68} />
          </mesh>
          <mesh rotation={[0.95, 0.1, -0.62]}>
            <torusGeometry args={[1.83, 0.022, 6, 160]} />
            <meshBasicMaterial color={colors.primary} transparent opacity={0.2} />
          </mesh>
        </group>
        <Float speed={lowPower ? 0.45 : 0.8} rotationIntensity={0.12} floatIntensity={0.18}>
          <mesh ref={core} scale={1.18}>
            <icosahedronGeometry args={[1.14, 3]} />
            <MeshDistortMaterial
              color={colors.primary}
              emissive={colors.glow}
              emissiveIntensity={0.7}
              roughness={0.2}
              metalness={0.64}
              distort={0.3}
              speed={lowPower ? 0.45 : 0.85}
            />
          </mesh>
          <mesh scale={1.22}>
            <icosahedronGeometry args={[1.15, 2]} />
            <meshBasicMaterial color={colors.accent} wireframe transparent opacity={0.2} />
          </mesh>
        </Float>
        <group ref={satellite}>
          <mesh scale={0.085}>
            <icosahedronGeometry args={[1, 2]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={colors.secondary}
              emissiveIntensity={3.4}
              roughness={0.18}
              metalness={0.3}
            />
          </mesh>
          <pointLight color={colors.secondary} intensity={3} distance={1.4} />
        </group>
        {!lowPower && (
          <TorusKnot ref={knot} args={[1.38, 0.006, 160, 8, 2, 3]} rotation={[0.5, 0.3, -0.35]}>
            <meshBasicMaterial color={colors.secondary} transparent opacity={0.72} />
          </TorusKnot>
        )}
      </group>
      <points position={[3.25, 1.45, -1.6]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[particleColors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={lowPower ? 0.025 : 0.032}
          vertexColors
          transparent
          opacity={0.82}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </>
  );
}

export function AuthScene({ successful, palette }: { successful: boolean; palette: LoginPalette }) {
  const reduceMotion = useReducedMotion();
  const [lowPower, setLowPower] = useState(getLowPowerProfile);
  const [dpr, setDpr] = useState(() => getDpr(lowPower));

  useEffect(() => {
    const updateProfile = () => {
      const nextLowPower = getLowPowerProfile();
      setLowPower(nextLowPower);
      setDpr(getDpr(nextLowPower));
    };

    window.addEventListener("resize", updateProfile, { passive: true });
    return () => window.removeEventListener("resize", updateProfile);
  }, []);

  if (reduceMotion) {
    return <div className="scene-fallback" aria-hidden="true" />;
  }

  return (
    <div className="scene-layer" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 10], fov: 40 }}
        dpr={dpr}
        gl={{ alpha: true, antialias: !lowPower, powerPreference: lowPower ? "low-power" : "high-performance" }}
        fallback={<div className="scene-fallback" />}
      >
        <PerformanceMonitor
          flipflops={2}
          onDecline={() => setDpr(1)}
          onIncline={() => setDpr(lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 1.35))}
        />
        <SceneObjects lowPower={lowPower} successful={successful} palette={palette} />
      </Canvas>
    </div>
  );
}

function getLowPowerProfile() {
  if (typeof window === "undefined") return true;

  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  const connection = nav.connection;
  const smallViewport = window.matchMedia("(max-width: 760px)").matches;
  const limitedMemory = nav.deviceMemory !== undefined && nav.deviceMemory <= 4;
  const limitedCores = navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency <= 4;

  return smallViewport || limitedMemory || limitedCores || Boolean(connection?.saveData);
}

function getDpr(lowPower: boolean) {
  if (typeof window === "undefined") return 1;
  if (lowPower) return 1;
  return Math.min(window.devicePixelRatio || 1, 1.5);
}
