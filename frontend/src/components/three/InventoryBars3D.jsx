import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { WebGLErrorBoundary, checkWebGLSupport } from './WebGLErrorBoundary';

const SingleBar = ({
  item,
  index,
  total,
  maxStock,
  onHover,
  isHovered,
}) => {
  const meshRef = useRef();
  const currentHeightRef = useRef(0.2);

  // Position along X axis
  const spacing = 1.6;
  const startX = -((total - 1) * spacing) / 2;
  const x = startX + index * spacing;

  // Calculate target height
  const normalizedHeight = Math.max(0.25, (item.quantity / (maxStock || 1)) * 4.2);

  // Color selection
  let barColor = '#00ff88'; // green/good stock
  let isCritical = false;

  if (item.quantity === 0) {
    barColor = '#ff3333'; // out of stock (red)
    isCritical = true;
  } else if (item.quantity <= item.threshold) {
    barColor = '#ffaa00'; // low stock (yellow/amber)
  }

  useFrame((state, delta) => {
    // Smoothly interpolate height
    currentHeightRef.current = THREE.MathUtils.lerp(
      currentHeightRef.current,
      normalizedHeight,
      delta * 4.0
    );

    if (meshRef.current) {
      meshRef.current.scale.y = currentHeightRef.current;
      meshRef.current.position.y = currentHeightRef.current / 2;

      // Pulse red glow for critical stock
      if (isCritical) {
        const pulse = (Math.sin(state.clock.elapsedTime * 6) + 1) / 2;
        meshRef.current.material.emissiveIntensity = 0.5 + pulse * 1.5;
      }
    }
  });

  return (
    <group position={[x, 0, 0]}>
      {/* 3D Bar Mesh */}
      <mesh
        ref={meshRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(item);
        }}
        onPointerOut={() => onHover(null)}
        scale={[1, 0.2, 1]}
      >
        <boxGeometry args={[0.9, 1, 0.9]} />
        <meshStandardMaterial
          color={barColor}
          emissive={barColor}
          emissiveIntensity={isHovered ? 1.4 : 0.6}
          roughness={0.2}
          metalness={0.7}
          transparent
          opacity={0.9}
        />
        {/* Wireframe border edge */}
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(0.92, 1.02, 0.92)]} />
          <lineBasicMaterial color={isHovered ? '#ffffff' : barColor} />
        </lineSegments>
      </mesh>

      {/* Floating 3D Label & Value Tag */}
      <Html
        position={[0, normalizedHeight + 0.5, 0]}
        center
        distanceFactor={10}
        className="pointer-events-none select-none"
      >
        <div
          className={`
            px-2 py-1 rounded-md text-[10px] font-mono font-bold whitespace-nowrap
            border backdrop-blur-md transition-all duration-200
            ${isHovered ? 'scale-125 z-30' : 'scale-100'}
          `}
          style={{
            backgroundColor: `${barColor}22`,
            borderColor: barColor,
            color: '#ffffff',
            boxShadow: `0 0 10px ${barColor}40`,
          }}
        >
          {item.quantity} QTY
        </div>
      </Html>

      {/* Base Pedestal Platform */}
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[1.2, 0.1, 1.2]} />
        <meshStandardMaterial color="#111738" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Floor Label (SKU) */}
      <Html
        position={[0, -0.4, 0.7]}
        center
        distanceFactor={10}
        className="pointer-events-none select-none"
      >
        <div className="text-[9px] font-mono text-cyan-300 font-semibold truncate max-w-[80px] text-center">
          {item.sku}
        </div>
      </Html>
    </group>
  );
};

// Floor Cybernetic Holographic Grid
const FloorGrid = () => {
  return (
    <group position={[0, -0.1, 0]}>
      <gridHelper args={[24, 24, '#00d4ff', '#1b2352']} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshBasicMaterial color="#060919" transparent opacity={0.6} />
      </mesh>
    </group>
  );
};

export const InventoryBars3D = ({
  inventory = [],
  title = 'Real-Time Inventory Volumetrics',
  className = '',
}) => {
  const [hoveredItem, setHoveredItem] = useState(null);

  const displayItems = useMemo(() => {
    return inventory.slice(0, 8); // show up to 8 primary items in 3D bar chart
  }, [inventory]);

  const maxStock = useMemo(() => {
    return Math.max(...displayItems.map((i) => i.quantity || 0), 10);
  }, [displayItems]);

  const webglSupported = useMemo(() => checkWebGLSupport(), []);

  return (
    <div className={`relative w-full h-[420px] rounded-2xl overflow-hidden glass-panel ${className}`}>
      {!webglSupported ? (
        <div className="w-full h-full flex flex-col justify-between p-6 pt-16 overflow-y-auto">
          {displayItems.length === 0 ? (
            <div className="m-auto text-center text-xs font-mono text-cyan-300">
              RADAR GRID IDLE // ZERO INVENTORY RECORDS
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayItems.map((item, idx) => {
                const qty = item.quantity || 0;
                const pct = Math.min(100, Math.round((qty / maxStock) * 100));
                const barColor = qty === 0 ? 'bg-rose-500' : qty <= (item.threshold || 10) ? 'bg-amber-400' : 'bg-emerald-400';
                return (
                  <div key={item.id || idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono text-slate-300">
                      <span className="truncate pr-2">{item.name}</span>
                      <span>{qty} / thr {item.threshold || 10}</span>
                    </div>
                    <div className="h-2 rounded-full bg-navy-900 overflow-hidden border border-white/5">
                      <div className={`h-full ${barColor}`} style={{ width: `${Math.max(4, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <WebGLErrorBoundary heightClass="h-full">
          {/* 3D Scene */}
          <Canvas
            camera={{ position: [0, 4.5, 9.5], fov: 40 }}
            gl={{ antialias: true, alpha: true }}
          >
            <ambientLight intensity={0.6} />
            <pointLight position={[10, 10, 10]} intensity={1.5} color="#00d4ff" />
            <pointLight position={[-10, 8, -5]} intensity={1.2} color="#ff006e" />
            <directionalLight position={[0, 12, 5]} intensity={0.8} />

            <OrbitControls
              enableZoom={true}
              maxPolarAngle={Math.PI / 2 - 0.05}
              minPolarAngle={Math.PI / 6}
              minDistance={5}
              maxDistance={15}
              enablePan={false}
            />

            <FloorGrid />

            {displayItems.length === 0 && (
              <Html center distanceFactor={8} className="pointer-events-none select-none text-center">
                <div className="px-5 py-2.5 rounded-xl bg-navy-950/90 border border-cyan-500/40 text-cyan-300 font-mono text-xs shadow-glow-cyan backdrop-blur-md">
                  RADAR GRID IDLE // ZERO INVENTORY RECORDS
                </div>
              </Html>
            )}

            {displayItems.map((item, idx) => (
              <SingleBar
                key={item.id || idx}
                item={item}
                index={idx}
                total={displayItems.length}
                maxStock={maxStock}
                isHovered={hoveredItem?.id === item.id}
                onHover={setHoveredItem}
              />
            ))}
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Header Overlay */}
      <div className="absolute top-4 left-6 pointer-events-none">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-glow-emerald animate-pulse" />
          <h3 className="text-sm font-bold tracking-wider uppercase text-white font-mono">
            {title}
          </h3>
        </div>
        <p className="text-xs text-slate-400 mt-0.5">
          Left-click & drag to orbit • Scroll to zoom
        </p>
      </div>

      {/* Hover Information HUD */}
      {hoveredItem && (
        <div className="absolute bottom-4 left-6 z-20 pointer-events-none p-3 rounded-xl bg-navy-900/90 border border-cyan-500/40 backdrop-blur-md shadow-glow-cyan text-xs">
          <div className="font-bold text-white">{hoveredItem.name}</div>
          <div className="flex items-center gap-3 mt-1 text-[11px] font-mono text-slate-300">
            <span>SKU: {hoveredItem.sku}</span>
            <span>Stock: <strong className="text-cyan-accent">{hoveredItem.quantity}</strong></span>
            <span>Threshold: {hoveredItem.threshold}</span>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute top-4 right-6 flex items-center gap-3 text-[10px] font-mono bg-navy-950/70 p-2 rounded-xl border border-white/10 pointer-events-none">
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Optimal
        </span>
        <span className="flex items-center gap-1 text-amber-400">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Low Stock
        </span>
        <span className="flex items-center gap-1 text-rose-500">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" /> Depleted
        </span>
      </div>
    </div>
  );
};

export default InventoryBars3D;
