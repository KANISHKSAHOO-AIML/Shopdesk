import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

const CardMesh = ({
  frontContent,
  backContent,
  color = '#00d4ff',
  title = '',
  value = '',
}) => {
  const meshRef = useRef();
  const [flipped, setFlipped] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  // Spring physics targets
  const targetRotationY = useRef(0);
  const targetRotationX = useRef(0);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    // Base flip angle (0 or PI)
    const baseFlip = flipped ? Math.PI : 0;

    // Trackball cursor tilt
    const tiltX = -pointer.y * 0.35;
    const tiltY = baseFlip + pointer.x * 0.35;

    // Spring interpolation
    targetRotationX.current = THREE.MathUtils.lerp(targetRotationX.current, tiltX, delta * 8);
    targetRotationY.current = THREE.MathUtils.lerp(targetRotationY.current, tiltY, delta * 8);

    meshRef.current.rotation.x = targetRotationX.current;
    meshRef.current.rotation.y = targetRotationY.current;

    // Gentle float wave
    meshRef.current.position.y = Math.sin(state.clock.elapsedTime * 2) * 0.08;
  });

  return (
    <group
      onPointerMove={(e) => {
        // Normalize pointer between -1 and 1
        setPointer({
          x: (e.point.x / 2.5),
          y: (e.point.y / 2.5),
        });
      }}
      onPointerLeave={() => setPointer({ x: 0, y: 0 })}
      onClick={(e) => {
        e.stopPropagation();
        setFlipped((prev) => !prev);
      }}
    >
      <mesh ref={meshRef}>
        <boxGeometry args={[3.2, 2.2, 0.12]} />
        <meshPhysicalMaterial
          color="#0e1638"
          transmission={0.65}
          opacity={0.88}
          transparent
          roughness={0.15}
          metalness={0.7}
          reflectivity={0.9}
          clearcoat={0.8}
        />

        {/* Neon Edge Highlights */}
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(3.22, 2.22, 0.13)]} />
          <lineBasicMaterial color={color} transparent opacity={0.7} />
        </lineSegments>

        {/* Front Face Content */}
        <Html
          position={[0, 0, 0.08]}
          center
          transform
          distanceFactor={3.2}
          className="select-none pointer-events-none"
          style={{
            display: !flipped ? 'block' : 'none',
          }}
        >
          <div className="w-[280px] p-4 text-white">
            {frontContent ? (
              frontContent
            ) : (
              <div>
                <div className="text-[11px] font-mono tracking-widest uppercase text-cyan-400">
                  {title}
                </div>
                <div className="text-2xl font-bold font-mono mt-1 text-white">
                  {value}
                </div>
                <div className="text-[10px] text-slate-400 mt-3 flex items-center justify-between">
                  <span>Click card to inspect</span>
                  <span className="text-cyan-300 font-mono">3D TILT ACTIVE</span>
                </div>
              </div>
            )}
          </div>
        </Html>

        {/* Back Face Content (Rotated 180 deg) */}
        <Html
          position={[0, 0, -0.08]}
          rotation={[0, Math.PI, 0]}
          center
          transform
          distanceFactor={3.2}
          className="select-none pointer-events-none"
          style={{
            display: flipped ? 'block' : 'none',
          }}
        >
          <div className="w-[280px] p-4 text-white">
            {backContent ? (
              backContent
            ) : (
              <div className="text-center">
                <div className="text-xs font-mono text-cyan-400 font-bold uppercase">
                  Product Summary
                </div>
                <p className="text-[11px] text-slate-300 mt-2">
                  Live retail inventory metrics synchronized with your store database.
                </p>
                <div className="mt-3 text-[10px] font-mono text-neon-magenta">
                  Click again to return
                </div>
              </div>
            )}
          </div>
        </Html>
      </mesh>
    </group>
  );
};

export const FloatingCard = ({
  frontContent,
  backContent,
  color = '#00d4ff',
  title,
  value,
  className = '',
}) => {
  return (
    <div className={`relative w-full h-56 rounded-2xl overflow-hidden glass-panel ${className}`}>
      <Canvas
        camera={{ position: [0, 0, 4.2], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.7} />
        <pointLight position={[5, 5, 5]} intensity={1.8} color={color} />
        <pointLight position={[-5, -5, -2]} intensity={1.2} color="#ff006e" />

        <CardMesh
          frontContent={frontContent}
          backContent={backContent}
          color={color}
          title={title}
          value={value}
        />
      </Canvas>
    </div>
  );
};

export default FloatingCard;
