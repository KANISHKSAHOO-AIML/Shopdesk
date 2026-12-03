import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WebGLErrorBoundary, checkWebGLSupport } from './WebGLErrorBoundary';

// Energy Vortex Particles Component
const PortalVortexParticles = ({ count = 600, isSuccess = false }) => {
  const pointsRef = useRef();

  const [positions, originalRadius, speeds] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const rad = new Float32Array(count);
    const spd = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const radius = 1.8 + Math.random() * 3.8;
      const angle = Math.random() * Math.PI * 2;
      const z = (Math.random() - 0.5) * 8;

      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = Math.sin(angle) * radius;
      pos[i * 3 + 2] = z;

      rad[i] = radius;
      spd[i] = 0.5 + Math.random() * 1.5;
    }
    return [pos, rad, spd];
  }, [count]);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const posAttr = pointsRef.current.geometry.attributes.position;
    const array = posAttr.array;
    const multiplier = isSuccess ? 4.5 : 1.0;

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      let x = array[idx];
      let y = array[idx + 1];
      let z = array[idx + 2];

      const currentAngle = Math.atan2(y, x) + delta * speeds[i] * multiplier;
      const r = Math.sqrt(x * x + y * y);

      array[idx] = Math.cos(currentAngle) * r;
      array[idx + 1] = Math.sin(currentAngle) * r;

      // Pull toward center or fly forward on success
      if (isSuccess) {
        array[idx + 2] += delta * 12 * speeds[i];
        if (array[idx + 2] > 15) {
          array[idx + 2] = -5;
        }
      } else {
        array[idx + 2] += delta * 0.8;
        if (array[idx + 2] > 4) {
          array[idx + 2] = -4;
        }
      }
    }
    posAttr.needsUpdate = true;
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
      </bufferGeometry>
      <pointsMaterial
        size={isSuccess ? 0.16 : 0.08}
        color={isSuccess ? '#ff006e' : '#00d4ff'}
        transparent
        opacity={0.85}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

// Concentric Portal Rings
const ConcentricRings = ({ isSuccess = false }) => {
  const outerRing = useRef();
  const midRing = useRef();
  const innerRing = useRef();
  const coreRef = useRef();

  useFrame((state, delta) => {
    const speed = isSuccess ? 6.0 : 1.0;

    if (outerRing.current) {
      outerRing.current.rotation.z += delta * 0.4 * speed;
      outerRing.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.15;
    }
    if (midRing.current) {
      midRing.current.rotation.z -= delta * 0.8 * speed;
      midRing.current.rotation.y = Math.cos(state.clock.elapsedTime * 0.4) * 0.15;
    }
    if (innerRing.current) {
      innerRing.current.rotation.z += delta * 1.5 * speed;
    }

    // Expansion effect on success
    if (isSuccess && outerRing.current) {
      outerRing.current.scale.lerp(new THREE.Vector3(2.4, 2.4, 2.4), delta * 2.5);
      midRing.current.scale.lerp(new THREE.Vector3(2.2, 2.2, 2.2), delta * 2.5);
      innerRing.current.scale.lerp(new THREE.Vector3(2.0, 2.0, 2.0), delta * 2.5);
      if (coreRef.current) {
        coreRef.current.scale.lerp(new THREE.Vector3(3.5, 3.5, 3.5), delta * 3);
      }
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Outer Torus Ring */}
      <mesh ref={outerRing}>
        <torusGeometry args={[3.2, 0.08, 16, 100]} />
        <meshStandardMaterial
          color="#00d4ff"
          emissive="#00d4ff"
          emissiveIntensity={isSuccess ? 2.5 : 1.2}
          roughness={0.1}
          metalness={0.9}
        />
      </mesh>

      {/* Middle Segmented Ring with Wireframe */}
      <mesh ref={midRing}>
        <torusGeometry args={[2.7, 0.05, 16, 60]} />
        <meshStandardMaterial
          color="#ff006e"
          emissive="#ff006e"
          emissiveIntensity={isSuccess ? 3 : 1.4}
          roughness={0.2}
          wireframe
        />
      </mesh>

      {/* Inner High-Speed Ring */}
      <mesh ref={innerRing}>
        <torusGeometry args={[2.2, 0.04, 16, 40]} />
        <meshStandardMaterial
          color="#38e1ff"
          emissive="#38e1ff"
          emissiveIntensity={isSuccess ? 3.5 : 1.8}
        />
      </mesh>

      {/* Core Plasma Glow Sphere */}
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.9, 32, 32]} />
        <meshBasicMaterial
          color={isSuccess ? '#ff006e' : '#00d4ff'}
          transparent
          opacity={isSuccess ? 0.7 : 0.25}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
};

// Scene Camera Controller with gentle orbit
const CameraOrbit = ({ isSuccess = false }) => {
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const targetZ = isSuccess ? 5.5 : 8.5;
    const targetX = Math.sin(t * 0.3) * (isSuccess ? 0.5 : 1.2);
    const targetY = Math.cos(t * 0.25) * (isSuccess ? 0.3 : 0.8);

    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetX, delta * 2);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetY, delta * 2);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, delta * 1.5);
    state.camera.lookAt(0, 0, 0);
  });
  return null;
};

export const LoginPortal = ({ isSuccess = false, isOtp = false }) => {
  const lightColor = isSuccess ? '#ff006e' : isOtp ? '#ffaa00' : '#00d4ff';
  const webglSupported = useMemo(() => checkWebGLSupport(), []);

  if (!webglSupported) {
    return <div className="absolute inset-0 w-full h-full bg-[#060919]" />;
  }

  return (
    <div className="absolute inset-0 w-full h-full">
      <WebGLErrorBoundary heightClass="h-full w-full">
        <Canvas
          camera={{ position: [0, 0, 8.5], fov: 50 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.5} />
          <pointLight position={[0, 0, 5]} intensity={isSuccess ? 4 : isOtp ? 2.8 : 2} color={lightColor} />
          <pointLight position={[5, -5, 2]} intensity={1.5} color={isOtp ? '#ff006e' : '#38e1ff'} />
          <directionalLight position={[0, 10, 5]} intensity={1} />

          <CameraOrbit isSuccess={isSuccess} />
          <ConcentricRings isSuccess={isSuccess} />
          <PortalVortexParticles count={650} isSuccess={isSuccess} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};

export default LoginPortal;
