import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { WebGLErrorBoundary, checkWebGLSupport } from './WebGLErrorBoundary';

const TimelinePillar = ({
  entry,
  index,
  total,
  maxValue,
  isForecast,
  onHover,
  isHovered,
}) => {
  const meshRef = useRef();
  const currentHeightRef = useRef(0.15);

  const spacing = 1.35;
  const startX = -((total - 1) * spacing) / 2;
  const x = startX + index * spacing;
  const val = isForecast ? entry.predicted_revenue : entry.revenue;
  const targetHeight = Math.max(0.28, (val / (maxValue || 1)) * 4.4);
  const color = isForecast ? '#b537f2' : '#00d4ff';

  useFrame((state, delta) => {
    currentHeightRef.current = THREE.MathUtils.lerp(
      currentHeightRef.current,
      targetHeight,
      delta * 4.0
    );
    if (meshRef.current) {
      meshRef.current.scale.y = currentHeightRef.current;
      meshRef.current.position.y = currentHeightRef.current / 2;
      if (isForecast) {
        const pulse = (Math.sin(state.clock.elapsedTime * 2.5 + index) + 1) / 2;
        meshRef.current.material.emissiveIntensity = 0.45 + pulse * 0.45;
      }
    }
  });

  return (
    <group position={[x, 0, isForecast ? 0.5 : -0.5]}>
      <mesh
        ref={meshRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover({ ...entry, isForecast, label: entry.date });
        }}
        onPointerOut={() => onHover(null)}
        scale={[1, 0.15, 1]}
      >
        <boxGeometry args={[0.78, 1, 0.78]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isHovered ? 1.3 : 0.55}
          metalness={0.65}
          roughness={0.2}
          transparent
          opacity={isForecast ? 0.78 : 0.92}
        />
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(0.8, 1.02, 0.8)]} />
          <lineBasicMaterial color={isHovered ? '#ffffff' : color} />
        </lineSegments>
      </mesh>

      {/* Top Value Tag */}
      <Html
        position={[0, targetHeight + 0.45, 0]}
        center
        distanceFactor={11}
        className="pointer-events-none select-none"
      >
        <div
          className="px-2 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border backdrop-blur-md"
          style={{
            backgroundColor: isForecast ? 'rgba(181, 55, 242, 0.2)' : 'rgba(0, 212, 255, 0.2)',
            borderColor: color,
            color: '#ffffff',
          }}
        >
          ${Math.round(val).toLocaleString()}
        </div>
      </Html>

      {/* Date Axis Label */}
      <Html
        position={[0, -0.35, 0.75]}
        center
        distanceFactor={11}
        className="pointer-events-none select-none"
      >
        <div className="text-[8px] font-mono text-slate-300 whitespace-nowrap">
          {String(entry.date || '').slice(5)}
        </div>
      </Html>

      <mesh position={[0, -0.04, 0]}>
        <boxGeometry args={[1.05, 0.08, 1.05]} />
        <meshStandardMaterial color="#0d1330" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
};

const ProductNodeOrbit = ({ item, index, total, maxRev, onHover, isHovered }) => {
  const orbRef = useRef();
  const radius = 3.2;
  const angle = (index / Math.max(total, 1)) * Math.PI * 2;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const barHeight = Math.max(0.4, (item.total_revenue / (maxRev || 1)) * 3.6);

  const urgencyColor =
    item.urgency === 'critical'
      ? '#ff3355'
      : item.urgency === 'reorder_soon'
      ? '#ffaa00'
      : '#00ff88';

  useFrame((state) => {
    if (orbRef.current) {
      orbRef.current.rotation.y = state.clock.elapsedTime * 0.6;
    }
  });

  return (
    <group position={[x, 0, z]}>
      <mesh
        ref={orbRef}
        position={[0, barHeight / 2, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover({ ...item, isProduct: true });
        }}
        onPointerOut={() => onHover(null)}
      >
        <cylinderGeometry args={[0.38, 0.52, barHeight, 6]} />
        <meshStandardMaterial
          color={urgencyColor}
          emissive={urgencyColor}
          emissiveIntensity={isHovered ? 1.2 : 0.45}
          metalness={0.7}
          roughness={0.25}
        />
      </mesh>

      <Html
        position={[0, barHeight + 0.45, 0]}
        center
        distanceFactor={10}
        className="pointer-events-none select-none"
      >
        <div
          className="px-2 py-1 rounded text-[9px] font-mono font-bold whitespace-nowrap border backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(10, 14, 39, 0.85)',
            borderColor: urgencyColor,
            color: '#ffffff',
          }}
        >
          {item.sku}: {item.predicted_demand}u ML
        </div>
      </Html>
    </group>
  );
};

export const Analytics3DScene = ({
  historicalSeries = [],
  forecastSeries = [],
  productForecasts = [],
  mode = 'timeline', // 'timeline' | 'products'
}) => {
  const [hovered, setHovered] = useState(null);

  const combinedTimeline = useMemo(() => {
    const histTail = (historicalSeries || []).slice(-7).map((d) => ({ ...d, isForecast: false }));
    const foreHead = (forecastSeries || []).slice(0, 7).map((d) => ({ ...d, isForecast: true }));
    return [...histTail, ...foreHead];
  }, [historicalSeries, forecastSeries]);

  const maxTimelineVal = useMemo(() => {
    const vals = combinedTimeline.map((e) => (e.isForecast ? e.predicted_revenue : e.revenue));
    return Math.max(100, ...vals);
  }, [combinedTimeline]);

  const linePoints = useMemo(() => {
    const total = combinedTimeline.length;
    if (total < 2) return [];
    const spacing = 1.35;
    const startX = -((total - 1) * spacing) / 2;
    return combinedTimeline.map((entry, idx) => {
      const val = entry.isForecast ? entry.predicted_revenue : entry.revenue;
      const h = Math.max(0.28, (val / (maxTimelineVal || 1)) * 4.4);
      return [startX + idx * spacing, h + 0.15, entry.isForecast ? 0.5 : -0.5];
    });
  }, [combinedTimeline, maxTimelineVal]);

  const topProducts = useMemo(() => (productForecasts || []).slice(0, 8), [productForecasts]);
  const maxProductRev = useMemo(
    () => Math.max(100, ...topProducts.map((p) => p.total_revenue || 0)),
    [topProducts]
  );
  const webglSupported = useMemo(() => checkWebGLSupport(), []);

  return (
    <div className="relative w-full h-[430px] rounded-2xl overflow-hidden glass-panel border border-cyan-500/30 shadow-2xl">
      {/* Legend Overlay */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none flex flex-wrap gap-3">
        <div className="px-3 py-1.5 rounded-xl bg-navy-950/85 border border-white/10 backdrop-blur-md">
          <div className="text-xs font-mono font-bold text-white flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>
              {mode === 'timeline'
                ? '3D Revenue Trajectory (Observed vs ML Forecast)'
                : '3D Product Velocity & Restock Ring'}
            </span>
          </div>
          {mode === 'timeline' ? (
            <div className="flex items-center gap-3 mt-1 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-cyan-300">
                <span className="w-2 h-2 rounded-sm bg-[#00d4ff]" /> Observed
              </span>
              <span className="flex items-center gap-1 text-purple-300">
                <span className="w-2 h-2 rounded-sm bg-[#b537f2]" /> scikit-learn Predicted
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3 mt-1 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-sm bg-[#00ff88]" /> Healthy
              </span>
              <span className="flex items-center gap-1 text-amber-400">
                <span className="w-2 h-2 rounded-sm bg-[#ffaa00]" /> Reorder Soon
              </span>
              <span className="flex items-center gap-1 text-rose-400">
                <span className="w-2 h-2 rounded-sm bg-[#ff3355]" /> Critical
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Hover Tooltip HUD */}
      {hovered && (
        <div className="absolute top-4 right-4 z-10 pointer-events-none px-4 py-2.5 rounded-xl bg-navy-950/95 border border-cyan-400/50 backdrop-blur-md text-xs font-mono shadow-xl max-w-xs">
          {hovered.isProduct ? (
            <>
              <div className="font-bold text-cyan-300">{hovered.product_name}</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Stock: <strong className="text-white">{hovered.current_stock}</strong> • Predicted Demand:{' '}
                <strong className="text-purple-300">{hovered.predicted_demand}u</strong>
              </div>
              <div className="text-[11px] text-emerald-400">
                Revenue: ${Number(hovered.total_revenue || 0).toLocaleString()}
              </div>
            </>
          ) : (
            <>
              <div className="font-bold text-white flex items-center gap-2">
                <span>{hovered.date}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded ${
                    hovered.isForecast ? 'bg-purple-500/30 text-purple-200' : 'bg-cyan-500/30 text-cyan-200'
                  }`}
                >
                  {hovered.isForecast ? 'ML FORECAST' : 'OBSERVED'}
                </span>
              </div>
              <div className="text-[11px] text-cyan-300 mt-1">
                Revenue: $
                {Number(hovered.isForecast ? hovered.predicted_revenue : hovered.revenue).toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-400">
                Profit: $
                {Number(hovered.isForecast ? hovered.predicted_profit : hovered.profit).toLocaleString()}
              </div>
            </>
          )}
        </div>
      )}

      {!webglSupported ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-navy-950/80">
          <div className="text-xs font-mono font-bold text-cyan-300 uppercase mb-2">
            2D Analytics Telemetry Active (WebGL Unavailable)
          </div>
          <p className="text-[11px] text-slate-400 font-mono max-w-md">
            WebGL 3D rendering is unavailable on this browser or device. Use the summary KPIs and forecast tables below for full analytics.
          </p>
        </div>
      ) : (
        <WebGLErrorBoundary heightClass="h-full">
          <Canvas camera={{ position: [0, 5.8, 12.2], fov: 46 }}>
            <color attach="background" args={['#060919']} />
            <ambientLight intensity={0.7} />
            <directionalLight position={[6, 12, 8]} intensity={1.3} color="#ffffff" />
            <pointLight position={[-6, 6, -4]} intensity={1.0} color="#00d4ff" />
            <pointLight position={[6, 5, 4]} intensity={0.9} color="#b537f2" />

            <group position={[0, -0.05, 0]}>
              <gridHelper args={[24, 24, '#00d4ff', '#1b2352']} />
            </group>

            {mode === 'timeline' ? (
              <>
                {combinedTimeline.map((entry, idx) => (
                  <TimelinePillar
                    key={`${entry.date}-${entry.isForecast ? 'f' : 'h'}`}
                    entry={entry}
                    index={idx}
                    total={combinedTimeline.length}
                    maxValue={maxTimelineVal}
                    isForecast={entry.isForecast}
                    onHover={setHovered}
                    isHovered={hovered?.date === entry.date && hovered?.isForecast === entry.isForecast}
                  />
                ))}
                {linePoints.length >= 2 && (
                  <Line points={linePoints} color="#00ff88" lineWidth={2} dashed dashSize={0.25} gapSize={0.12} />
                )}
              </>
            ) : (
              topProducts.map((item, idx) => (
                <ProductNodeOrbit
                  key={item.product_id}
                  item={item}
                  index={idx}
                  total={topProducts.length}
                  maxRev={maxProductRev}
                  onHover={setHovered}
                  isHovered={hovered?.product_id === item.product_id}
                />
              ))
            )}

            <OrbitControls
              enablePan
              enableZoom
              minDistance={6}
              maxDistance={22}
              maxPolarAngle={Math.PI / 2 - 0.05}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}
    </div>
  );
};

export default Analytics3DScene;
