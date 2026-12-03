import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WebGLErrorBoundary, checkWebGLSupport } from './WebGLErrorBoundary';

// Particle Field Component
const ParticleStars = ({ count = 350 }) => {
  const pointsRef = useRef();

  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);

    const palette = [
      new THREE.Color('#00d4ff'),
      new THREE.Color('#ff006e'),
      new THREE.Color('#38e1ff'),
      new THREE.Color('#7928ca'),
      new THREE.Color('#00ff88'),
    ];

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 50;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 50;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 35;

      const chosenColor = palette[Math.floor(Math.random() * palette.length)];
      col[i * 3] = chosenColor.r;
      col[i * 3 + 1] = chosenColor.g;
      col[i * 3 + 2] = chosenColor.b;
    }
    return [pos, col];
  }, [count]);

  useFrame((state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.02;
      pointsRef.current.rotation.x += delta * 0.01;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={colors.length / 3}
          array={colors}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.12}
        vertexColors
        transparent
        opacity={0.7}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
};

// Floating Geometry Item
const FloatingShape = ({ initialPos, speed, shapeType, color, scale }) => {
  const meshRef = useRef();

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime() * speed;

    meshRef.current.rotation.x = t * 0.5;
    meshRef.current.rotation.y = t * 0.7;
    meshRef.current.rotation.z = t * 0.3;

    meshRef.current.position.y = initialPos[1] + Math.sin(t + initialPos[0]) * 0.8;
    meshRef.current.position.x = initialPos[0] + Math.cos(t * 0.8) * 0.4;
  });

  return (
    <group position={initialPos}>
      <mesh ref={meshRef} scale={scale}>
        {shapeType === 0 && <icosahedronGeometry args={[1, 0]} />}
        {shapeType === 1 && <octahedronGeometry args={[1, 0]} />}
        {shapeType === 2 && <torusKnotGeometry args={[0.7, 0.25, 64, 12]} />}
        {shapeType === 3 && <tetrahedronGeometry args={[1, 0]} />}

        {/* Dual visual effect: translucent fill + glowing wireframe */}
        <meshPhysicalMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.25}
          roughness={0.1}
          metalness={0.8}
          transmission={0.4}
          transparent
          opacity={0.35}
          wireframe={false}
        />
        <lineSegments>
          <wireframeGeometry
            args={[
              shapeType === 0
                ? new THREE.IcosahedronGeometry(1.01, 0)
                : shapeType === 1
                ? new THREE.OctahedronGeometry(1.01, 0)
                : shapeType === 2
                ? new THREE.TorusKnotGeometry(0.705, 0.255, 32, 8)
                : new THREE.TetrahedronGeometry(1.01, 0),
            ]}
          />
          <lineBasicMaterial color={color} transparent opacity={0.6} blending={THREE.AdditiveBlending} />
        </lineSegments>
      </mesh>
    </group>
  );
};

// Dynamic shifting light
const ShiftingLight = () => {
  const lightRef1 = useRef();
  const lightRef2 = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * 0.5;
    if (lightRef1.current) {
      lightRef1.current.position.x = Math.sin(t) * 15;
      lightRef1.current.position.y = Math.cos(t * 0.8) * 10;
    }
    if (lightRef2.current) {
      lightRef2.current.position.x = Math.cos(t * 0.7) * -15;
      lightRef2.current.position.y = Math.sin(t * 0.9) * -10;
    }
  });

  return (
    <>
      <pointLight ref={lightRef1} intensity={2.5} color="#00d4ff" distance={40} />
      <pointLight ref={lightRef2} intensity={2} color="#ff006e" distance={40} />
      <directionalLight position={[0, 10, 5]} intensity={0.8} color="#ffffff" />
      <ambientLight intensity={0.4} />
    </>
  );
};

export const AnimatedBackground = ({ count = 35 }) => {
  // Generate random shapes configuration once
  const shapes = useMemo(() => {
    const items = [];
    const colors = ['#00d4ff', '#ff006e', '#38e1ff', '#9d4edd', '#00ff88'];

    for (let i = 0; i < count; i++) {
      items.push({
        id: i,
        initialPos: [
          (Math.random() - 0.5) * 36,
          (Math.random() - 0.5) * 26,
          (Math.random() - 0.5) * 18 - 8,
        ],
        speed: 0.3 + Math.random() * 0.5,
        shapeType: Math.floor(Math.random() * 4),
        color: colors[Math.floor(Math.random() * colors.length)],
        scale: 0.35 + Math.random() * 0.55,
      });
    }
    return items;
  }, [count]);

  const webglSupported = useMemo(() => checkWebGLSupport(), []);
  if (!webglSupported) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <WebGLErrorBoundary heightClass="h-full w-full">
        <Canvas
          camera={{ position: [0, 0, 15], fov: 60 }}
          dpr={[1, 1.5]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          }}
        >
          <ShiftingLight />
          <ParticleStars count={280} />
          {shapes.map((s) => (
            <FloatingShape key={s.id} {...s} />
          ))}
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};

export default AnimatedBackground;
