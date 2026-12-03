import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { AlertCircle, AlertTriangle } from 'lucide-react';
import { WebGLErrorBoundary, checkWebGLSupport } from './WebGLErrorBoundary';

const AlertOrb = ({
  alert,
  index,
  total,
  onSelect,
}) => {
  const orbRef = useRef();
  const cageRef = useRef();
  const [hovered, setHovered] = useState(false);

  // Distribute in a spherical orbit
  const phi = Math.acos(-1 + (2 * index) / Math.max(total, 1));
  const theta = Math.sqrt(total * Math.PI) * phi;
  const radius = 2.4;

  const posX = radius * Math.cos(theta) * Math.sin(phi);
  const posY = radius * Math.sin(theta) * Math.sin(phi);
  const posZ = radius * Math.cos(phi);

  const isCritical = alert.severity === 'critical' || alert.quantity === 0;
  const orbColor = isCritical ? '#ff3333' : '#ffaa00';

  useFrame((state, delta) => {
    // Pulse animation
    const t = state.clock.getElapsedTime() * 3 + index;
    const pulseFactor = (Math.sin(t) + 1) / 2;

    if (orbRef.current) {
      const baseScale = hovered ? 1.4 : 1.0;
      const s = baseScale + pulseFactor * 0.15;
      orbRef.current.scale.set(s, s, s);
      orbRef.current.material.emissiveIntensity = 0.8 + pulseFactor * 1.2;
    }

    if (cageRef.current) {
      cageRef.current.rotation.x += delta * 0.8;
      cageRef.current.rotation.y += delta * 1.2;
    }
  });

  return (
    <group position={[posX, posY, posZ]}>
      {/* Central Glowing Orb */}
      <mesh
        ref={orbRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(alert);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <sphereGeometry args={[0.38, 24, 24]} />
        <meshStandardMaterial
          color={orbColor}
          emissive={orbColor}
          emissiveIntensity={1.2}
          roughness={0.2}
          metalness={0.6}
        />
      </mesh>

      {/* Outer Wireframe Cage */}
      <mesh ref={cageRef} scale={[0.55, 0.55, 0.55]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial
          color={orbColor}
          wireframe
          transparent
          opacity={hovered ? 0.9 : 0.45}
        />
      </mesh>

      {/* Floating Info Tag on Hover */}
      <Html
        position={[0, 0.65, 0]}
        center
        distanceFactor={8}
        className="pointer-events-none select-none transition-opacity duration-200"
        style={{ opacity: hovered ? 1 : 0.8 }}
      >
        <div
          className={`
            px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold
            border backdrop-blur-md flex items-center gap-1.5 whitespace-nowrap
            ${hovered ? 'scale-110 shadow-lg' : ''}
          `}
          style={{
            backgroundColor: 'rgba(10, 14, 39, 0.85)',
            borderColor: orbColor,
            color: '#ffffff',
            boxShadow: `0 0 15px ${orbColor}55`,
          }}
        >
          {isCritical ? (
            <AlertCircle className="w-3 h-3 text-rose-500 animate-pulse" />
          ) : (
            <AlertTriangle className="w-3 h-3 text-amber-400" />
          )}
          <span className="truncate max-w-[120px]">{alert.name}</span>
          <span
            className="px-1 py-0.2 rounded text-[9px]"
            style={{ backgroundColor: `${orbColor}33`, color: orbColor }}
          >
            {alert.quantity} Left
          </span>
        </div>
      </Html>
    </group>
  );
};

// Slowly revolving orb cluster
const ClusterGroup = ({ alerts = [], onSelectAlert }) => {
  const groupRef = useRef();

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.2;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.15) * 0.15;
    }
  });

  return (
    <group ref={groupRef}>
      {alerts.map((alert, idx) => (
        <AlertOrb
          key={alert.id || idx}
          alert={alert}
          index={idx}
          total={alerts.length}
          onSelect={onSelectAlert}
        />
      ))}
    </group>
  );
};

export const StockAlertOrbs = ({
  alerts = [],
  onSelectAlert,
  className = '',
}) => {
  const [selectedAlert, setSelectedAlert] = useState(null);

  const handleSelect = (alert) => {
    setSelectedAlert(alert);
    if (onSelectAlert) onSelectAlert(alert);
  };

  const webglSupported = useMemo(() => checkWebGLSupport(), []);

  return (
    <div className={`relative w-full h-[360px] rounded-2xl overflow-hidden glass-panel ${className}`}>
      {alerts.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-center mb-3 text-emerald-400">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="text-xs font-mono font-bold text-emerald-300 tracking-wider uppercase">
            ALL STOCK NOMINAL // ZERO ALERTS
          </div>
          <p className="text-[11px] text-slate-400 font-mono mt-1.5 max-w-xs">
            No low-stock or out-of-stock products detected. Load showcase data or record products &amp; sales to inspect live stock alerts.
          </p>
        </div>
      ) : !webglSupported ? (
        <div className="w-full h-full flex flex-col gap-2 p-6 pt-16 overflow-y-auto">
          {alerts.map((alert) => (
            <button
              key={alert.id}
              type="button"
              onClick={() => handleSelect(alert)}
              className="flex items-center justify-between p-2.5 rounded-xl bg-navy-900/80 border border-rose-500/30 hover:border-cyan-400/50 text-left text-xs font-mono"
            >
              <span className="flex items-center gap-2 text-white truncate">
                <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${alert.quantity === 0 ? 'text-rose-500' : 'text-amber-400'}`} />
                <span className="truncate">{alert.name}</span>
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] ${alert.quantity === 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>
                QTY: {alert.quantity}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <WebGLErrorBoundary heightClass="h-full">
          <Canvas
            camera={{ position: [0, 0, 6.5], fov: 45 }}
            gl={{ antialias: true, alpha: true }}
          >
            <ambientLight intensity={0.5} />
            <pointLight position={[5, 5, 5]} intensity={1.8} color="#ff006e" />
            <pointLight position={[-5, -5, -3]} intensity={1.5} color="#00d4ff" />

            <OrbitControls
              enableZoom={false}
              autoRotate={false}
              maxPolarAngle={Math.PI / 1.5}
              minPolarAngle={Math.PI / 3}
            />

            <ClusterGroup
              alerts={alerts}
              onSelectAlert={handleSelect}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Overlay Title */}
      <div className="absolute top-4 left-6 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-glow-danger animate-ping" />
          <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white">
            Stock Alert Cluster ({alerts.length})
          </h4>
        </div>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Click glowing orbs to inspect low-stock alerts
        </p>
      </div>

      {/* Selected alert inspector mini-card */}
      {selectedAlert && (
        <div className="absolute bottom-4 left-6 right-6 p-3 rounded-xl bg-navy-950/90 border border-rose-500/40 backdrop-blur-xl shadow-glow-danger flex items-center justify-between text-xs z-10">
          <div>
            <div className="font-bold text-white flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${selectedAlert.quantity === 0 ? 'bg-rose-500' : 'bg-amber-400'}`} />
              {selectedAlert.name}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              {selectedAlert.message || `Remaining stock: ${selectedAlert.quantity}`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedAlert(null)}
            className="px-2.5 py-1 text-[11px] font-mono rounded bg-white/10 hover:bg-white/20 text-slate-200"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};

export default StockAlertOrbs;
