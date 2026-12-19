"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Float } from "@react-three/drei";
import { SCENE_CONFIG, type SyscallEventKind } from "@/lib/scene-config";

export interface ContainmentCellSceneProps {
  phase: "assemble" | "running" | "condensing" | "locked";
  scrollProgress: number;
  burstTrigger?: { kind: SyscallEventKind; nonce: number } | null;
  paused: boolean;
  reducedMotion: boolean;
  compact: boolean;
  themeMode: "light" | "dark";
}

interface ParticleState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  kind: SyscallEventKind;
  life: number;
  maxLife: number;
  deadAtWall: boolean;
  seed: number;
}

const KINDS: SyscallEventKind[] = [
  "file.read",
  "file.read",
  "file.write",
  "process.exec",
  "network.connect",
];

function createLockSlabGeometry(): THREE.ExtrudeGeometry {
  const r = 0.78;
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  geo.center();
  return geo;
}

function ChamberAssembly({
  phase,
  scrollProgress,
  burstTrigger,
  paused,
  reducedMotion,
  compact,
  themeMode,
}: ContainmentCellSceneProps) {
  const palette = SCENE_CONFIG.colors[themeMode];
  const groupRef = React.useRef<THREE.Group>(null);
  const topCapRef = React.useRef<THREE.Group>(null);
  const botCapRef = React.useRef<THREE.Group>(null);
  const glassRef = React.useRef<THREE.Group>(null);
  const coreRef = React.useRef<THREE.Mesh>(null);
  const ring1Ref = React.useRef<THREE.Mesh>(null);
  const ring2Ref = React.useRef<THREE.Mesh>(null);
  const slabGroupRef = React.useRef<THREE.Group>(null);
  const wallFlashRef = React.useRef<THREE.Mesh>(null);
  const particlesRef = React.useRef<THREE.InstancedMesh>(null);

  const { pointer } = useThree();

  const particleCount = compact
    ? SCENE_CONFIG.particles.mobileCount
    : SCENE_CONFIG.particles.desktopCount;

  const lockSlabGeo = React.useMemo(() => createLockSlabGeometry(), []);
  const hexGlassGeo = React.useMemo(() => new THREE.CylinderGeometry(1.48, 1.48, 2.3, 6, 1, true), []);
  const hexEdgesGeo = React.useMemo(() => new THREE.EdgesGeometry(hexGlassGeo), [hexGlassGeo]);
  const particleSphereGeo = React.useMemo(() => new THREE.IcosahedronGeometry(0.038, 0), []);
  const particleMat = React.useMemo(
    () => new THREE.MeshBasicMaterial({ toneMapped: false }),
    [],
  );

  React.useEffect(() => {
    return () => {
      lockSlabGeo.dispose();
      hexGlassGeo.dispose();
      hexEdgesGeo.dispose();
      particleSphereGeo.dispose();
      particleMat.dispose();
    };
  }, [lockSlabGeo, hexGlassGeo, hexEdgesGeo, particleSphereGeo, particleMat]);

  const poolRef = React.useRef<ParticleState[]>([]);
  const dummyObj = React.useMemo(() => new THREE.Object3D(), []);
  const tempColor = React.useMemo(() => new THREE.Color(), []);
  const wallFlashTimer = React.useRef(0);
  const snapPulse = React.useRef(0);
  const lastLockState = React.useRef(false);

  // Initialize particle pool deterministically without Math.random at module scope
  React.useEffect(() => {
    const arr: ParticleState[] = [];
    for (let i = 0; i < particleCount; i += 1) {
      const kind = KINDS[i % KINDS.length];
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = (((i * 53) % 140) - 70) * (Math.PI / 180);
      const speed = kind === "network.connect" ? 1.55 : kind === "process.exec" ? 1.25 : 0.85;
      arr.push({
        pos: new THREE.Vector3(0, 0, 0),
        vel: new THREE.Vector3(
          Math.cos(theta) * Math.cos(phi) * speed,
          Math.sin(phi) * speed * 0.65,
          Math.sin(theta) * Math.cos(phi) * speed,
        ),
        kind,
        life: (i % 10) / 10,
        maxLife: 1.0 + (i % 5) * 0.16,
        deadAtWall: false,
        seed: i + 1,
      });
    }
    poolRef.current = arr;
  }, [particleCount]);

  // Burst injection when user triggers a syscall button or runs CLI observe
  React.useEffect(() => {
    if (!burstTrigger) return;
    const pool = poolRef.current;
    const burstTotal = Math.min(SCENE_CONFIG.particles.burstSize, pool.length);
    for (let i = 0; i < burstTotal; i += 1) {
      const idx = (burstTrigger.nonce * 7 + i) % pool.length;
      const p = pool[idx];
      if (!p) continue;
      p.kind = burstTrigger.kind;
      p.pos.set(0, 0, 0);
      const angle = ((idx * 47 + burstTrigger.nonce * 29) % 360) * (Math.PI / 180);
      const elev = ((((idx + i) * 31) % 100) - 50) * 0.015;
      const speed = burstTrigger.kind === "network.connect" ? 1.9 : 1.35;
      p.vel.set(Math.cos(angle) * speed, elev, Math.sin(angle) * speed);
      p.life = 0;
      p.maxLife = 1.2;
      p.deadAtWall = false;
    }
    if (burstTrigger.kind === "network.connect") {
      wallFlashTimer.current = 1.0;
    }
  }, [burstTrigger]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Resolve effective progress cleanly from scrollProgress or explicit phase override
    const effectivePhase =
      phase === "locked"
        ? 1.0
        : phase === "condensing"
          ? Math.max(scrollProgress, 0.72)
          : phase === "assemble"
            ? Math.min(scrollProgress, 0.18)
            : scrollProgress;

    const assemblyAmt = THREE.MathUtils.clamp(effectivePhase / 0.22, 0.15, 1.0);
    const condenseAmt = THREE.MathUtils.clamp((effectivePhase - 0.56) / 0.28, 0, 1);
    const isLocked = effectivePhase >= 0.86 || phase === "locked";

    if (isLocked && !lastLockState.current) {
      snapPulse.current = 1.0;
    }
    lastLockState.current = isLocked;
    snapPulse.current = THREE.MathUtils.lerp(snapPulse.current, 0, 0.12);

    // Subtle pointer parallax + idle rotation
    if (groupRef.current) {
      const targetRotY =
        (reducedMotion ? 0.35 : t * SCENE_CONFIG.motion.idleRotationSpeed) +
        pointer.x * SCENE_CONFIG.motion.parallaxStrength;
      const targetRotX = pointer.y * (SCENE_CONFIG.motion.parallaxStrength * 0.6);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 0.08);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, 0.08);
    }

    // Mechanical assembly / seal positioning
    if (topCapRef.current) {
      topCapRef.current.position.y = THREE.MathUtils.lerp(1.9, 1.2, assemblyAmt);
    }
    if (botCapRef.current) {
      botCapRef.current.position.y = THREE.MathUtils.lerp(-1.9, -1.2, assemblyAmt);
    }
    if (glassRef.current) {
      glassRef.current.scale.y = THREE.MathUtils.lerp(0.65, 1, assemblyAmt);
    }

    // Suspended server core dynamics
    if (coreRef.current) {
      if (!paused && !reducedMotion) {
        coreRef.current.rotation.x += dt * 0.45;
        coreRef.current.rotation.y += dt * 0.62;
      }
      const coreScale = THREE.MathUtils.lerp(1.0, 0.42, condenseAmt);
      coreRef.current.scale.setScalar(coreScale * (1 + Math.sin(t * 2.4) * 0.03));
    }

    if (ring1Ref.current && ring2Ref.current && !paused && !reducedMotion) {
      ring1Ref.current.rotation.z += dt * 0.5;
      ring1Ref.current.rotation.x = 0.7;
      ring2Ref.current.rotation.y -= dt * 0.42;
      ring2Ref.current.rotation.z = -0.6;
    }

    // behavior.lock slab snap animation
    if (slabGroupRef.current) {
      const targetY = isLocked ? -0.76 : THREE.MathUtils.lerp(-1.42, -0.84, condenseAmt);
      const snapScale = isLocked ? 1.0 + snapPulse.current * 0.14 : THREE.MathUtils.lerp(0.25, 0.96, condenseAmt);
      slabGroupRef.current.position.y = THREE.MathUtils.lerp(slabGroupRef.current.position.y, targetY, 0.16);
      slabGroupRef.current.scale.setScalar(THREE.MathUtils.lerp(slabGroupRef.current.scale.x, snapScale, 0.16));
      slabGroupRef.current.visible = condenseAmt > 0.08 || isLocked;
    }

    // Wall --network none shock ripple
    wallFlashTimer.current = Math.max(0, wallFlashTimer.current - dt * 2.4);
    if (wallFlashRef.current) {
      const mat = wallFlashRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = wallFlashTimer.current * 0.55;
      wallFlashRef.current.visible = wallFlashTimer.current > 0.02;
    }

    // Update syscall particles in-place
    const instanced = particlesRef.current;
    if (!instanced) return;
    const pool = poolRef.current;
    const wallRadius = SCENE_CONFIG.particles.wallRadius;

    for (let i = 0; i < pool.length; i += 1) {
      const p = pool[i];
      if (!paused && !reducedMotion) {
        p.life += dt;
        if (condenseAmt > 0.05) {
          // Spiral down cleanly into the behavior.lock slab pedestal
          p.pos.lerp(new THREE.Vector3(0, -0.76, 0), dt * 3.8 * (0.4 + condenseAmt));
        } else if (!p.deadAtWall) {
          p.pos.addScaledVector(p.vel, dt);
          const radialDist = Math.hypot(p.pos.x, p.pos.z);

          if (p.kind === "network.connect" && radialDist >= wallRadius - 0.05) {
            // Slams into the solid glass wall and extinguishes (--network none)
            p.vel.set(0, -0.18, 0);
            p.deadAtWall = true;
            p.life = Math.max(p.life, p.maxLife - 0.25);
            wallFlashTimer.current = Math.max(wallFlashTimer.current, 0.45);
          } else if (radialDist >= wallRadius - 0.1 || Math.abs(p.pos.y) >= 1.0) {
            if (p.kind === "file.read" || p.kind === "file.write") {
              p.vel.multiplyScalar(-0.45);
            }
          }
        } else {
          p.pos.y -= dt * 0.3;
        }

        if (p.life >= p.maxLife) {
          p.life = 0;
          p.deadAtWall = false;
          p.pos.set(0, 0, 0);
          const angle = (((p.seed * 67 + Math.floor(t * 25)) % 360) * Math.PI) / 180;
          const elev = ((((p.seed * 19 + Math.floor(t * 17)) % 100) - 50) / 50) * 0.65;
          const speed = p.kind === "network.connect" ? 1.7 : p.kind === "process.exec" ? 1.3 : 0.9;
          p.vel.set(Math.cos(angle) * speed, elev, Math.sin(angle) * speed);
        }
      }

      const lifeFrac = p.life / Math.max(0.01, p.maxLife);
      let s = 1 - lifeFrac * 0.6;
      if (p.kind === "file.write") s *= 1.35;
      if (p.kind === "process.exec") s *= 0.95;
      if (p.deadAtWall) s *= Math.max(0.15, (p.maxLife - p.life) * 3.5);
      if (condenseAmt > 0.75) s *= Math.max(0, 1 - (condenseAmt - 0.75) * 4);

      dummyObj.position.copy(p.pos);
      dummyObj.scale.setScalar(Math.max(0.001, s));
      dummyObj.updateMatrix();
      instanced.setMatrixAt(i, dummyObj.matrix);

      const colHex =
        p.kind === "file.read"
          ? palette.fileRead
          : p.kind === "file.write"
            ? palette.fileWrite
            : p.kind === "process.exec"
              ? palette.processExec
              : palette.networkConnect;
      tempColor.set(colHex);
      instanced.setColorAt(i, tempColor);
    }

    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={groupRef} position={[0, 0.05, 0]}>
      {/* Upper anodized hexagonal collar ring */}
      <group ref={topCapRef} position={[0, 1.2, 0]}>
        <mesh>
          <cylinderGeometry args={[1.56, 1.52, 0.14, 6]} />
          <meshStandardMaterial color={palette.housing} metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <torusGeometry args={[1.38, 0.02, 8, 6]} />
          <meshStandardMaterial
            color={palette.slabEdge}
            emissive={palette.slabEdge}
            emissiveIntensity={0.85}
          />
        </mesh>
      </group>

      {/* Lower anodized base pedestal ring */}
      <group ref={botCapRef} position={[0, -1.2, 0]}>
        <mesh>
          <cylinderGeometry args={[1.52, 1.62, 0.2, 6]} />
          <meshStandardMaterial color={palette.housing} metalness={0.88} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[1.18, 1.22, 0.04, 6]} />
          <meshStandardMaterial color={palette.rimEdge} metalness={0.75} roughness={0.35} />
        </mesh>
      </group>

      {/* 6 perimeter isolation struts */}
      {Array.from({ length: 6 }).map((_, i) => {
        const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const r = 1.49;
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * r, 0, Math.sin(angle) * r]}
            rotation={[0, -angle, 0]}
          >
            <boxGeometry args={[0.045, 2.34, 0.045]} />
            <meshStandardMaterial color={palette.housing} metalness={0.85} roughness={0.28} />
          </mesh>
        );
      })}

      {/* Glass Containment Cell Envelope */}
      <group ref={glassRef}>
        <mesh geometry={hexGlassGeo}>
          <meshPhysicalMaterial
            color={palette.glassTint}
            transparent
            opacity={themeMode === "dark" ? 0.2 : 0.28}
            roughness={0.07}
            metalness={0.12}
            clearcoat={1}
            clearcoatRoughness={0.04}
            ior={1.48}
            reflectivity={0.92}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <lineSegments geometry={hexEdgesGeo}>
          <lineBasicMaterial color={palette.rimEdge} transparent opacity={0.55} />
        </lineSegments>
      </group>

      {/* Network block firewall shockwave cylinder */}
      <mesh ref={wallFlashRef} visible={false}>
        <cylinderGeometry args={[1.47, 1.47, 2.24, 6, 1, true]} />
        <meshBasicMaterial
          color={palette.networkConnect}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Suspended MCP Server Core + Telemetry Gimbals */}
      <Float speed={reducedMotion || paused ? 0 : 1.8} rotationIntensity={0.15} floatIntensity={0.25}>
        <mesh ref={coreRef} position={[0, 0.14, 0]}>
          <icosahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            color={palette.coreActive}
            emissive={palette.coreIdle}
            emissiveIntensity={themeMode === "dark" ? 1.15 : 0.65}
            metalness={0.3}
            roughness={0.22}
          />
        </mesh>
        <mesh ref={ring1Ref} position={[0, 0.14, 0]}>
          <torusGeometry args={[0.68, 0.015, 8, 48]} />
          <meshStandardMaterial color={palette.rimEdge} metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh ref={ring2Ref} position={[0, 0.14, 0]}>
          <torusGeometry args={[0.84, 0.012, 8, 48]} />
          <meshStandardMaterial
            color={palette.slabEdge}
            emissive={palette.slabEdge}
            emissiveIntensity={0.45}
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
      </Float>

      {/* Syscall Particles Pool */}
      <instancedMesh
        ref={particlesRef}
        args={[particleSphereGeo, particleMat, particleCount]}
        frustumCulled={false}
      />

      {/* Condensed Hash-Stamped behavior.lock Crystal Slab */}
      <group ref={slabGroupRef} position={[0, -1.3, 0]} visible={false}>
        <mesh geometry={lockSlabGeo}>
          <meshPhysicalMaterial
            color={palette.slabBase}
            metalness={0.5}
            roughness={0.18}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </mesh>
        {/* Top laser-etched hash circuit grooves */}
        <mesh position={[0, 0.115, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.44, 6]} />
          <meshBasicMaterial color={palette.slabEdge} />
        </mesh>
        <mesh position={[0, 0.116, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.56, 0.05]} />
          <meshBasicMaterial color={palette.fileRead} />
        </mesh>
      </group>
    </group>
  );
}

export function ContainmentCellScene(props: ContainmentCellSceneProps) {
  const [inView, setInView] = React.useState(true);
  const hostRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || !hostRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { threshold: 0.05 },
    );
    obs.observe(hostRef.current);
    return () => obs.disconnect();
  }, []);

  const shouldLoop = inView && !props.paused && !props.reducedMotion;

  return (
    <div ref={hostRef} className="h-full w-full">
      <Canvas
        dpr={SCENE_CONFIG.dpr}
        frameloop={shouldLoop ? "always" : "demand"}
        camera={{ position: [0, 0.45, 5.1], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={props.themeMode === "dark" ? 0.55 : 0.85} />
        <directionalLight position={[4, 6, 4]} intensity={2.2} color="#FFF3E0" />
        <directionalLight position={[-4, -2, -3]} intensity={1.1} color="#FF7B33" />

        {/* Procedural Studio Reflection Panels (zero network HDR requests) */}
        <Environment resolution={64}>
          <Lightformer
            form="rect"
            intensity={2.5}
            position={[3, 2, 3]}
            scale={[4, 2, 1]}
            target={[0, 0, 0]}
            color="#FFFFFF"
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            position={[-3, 1, -2]}
            scale={[3, 3, 1]}
            target={[0, 0, 0]}
            color="#FF8C42"
          />
          <Lightformer
            form="ring"
            intensity={1.2}
            position={[0, 4, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={3}
            color="#FFF0D6"
          />
        </Environment>

        <ChamberAssembly {...props} />
      </Canvas>
    </div>
  );
}
