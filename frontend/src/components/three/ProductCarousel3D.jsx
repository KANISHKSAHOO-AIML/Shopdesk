import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ChevronLeft, ChevronRight, Eye, Zap, AlertTriangle, LayoutGrid, Package } from 'lucide-react';
import { WebGLErrorBoundary, checkWebGLSupport } from './WebGLErrorBoundary';

const CARD_WIDTH = 1.36;
const CARD_HEIGHT = 1.82;
const CARD_DEPTH = 0.05;
const CARD_MAX_ACTIVE_SCALE = 1.1;
const MIN_CARD_CHORD_SPACING = CARD_WIDTH * CARD_MAX_ACTIVE_SCALE + 0.85; // >= 2.35u ensures clean gap when hovered/selected

const SHARED_CARD_GEO = new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH);
const SHARED_EDGE_GEO = new THREE.EdgesGeometry(new THREE.BoxGeometry(CARD_WIDTH + 0.02, CARD_HEIGHT + 0.02, CARD_DEPTH + 0.01));
const SHARED_PEDESTAL_GEO = new THREE.CylinderGeometry(0.4, 0.5, 0.045, 24);
const SHARED_PEDESTAL_RING_GEO = new THREE.RingGeometry(0.44, 0.49, 32);

function computeCarouselLayout(totalProducts) {
  if (!totalProducts || totalProducts <= 1) {
    return { radius: 0, frontDistance: 3.85, useMultiTierY: false };
  }
  if (totalProducts === 2) {
    return { radius: 1.85, frontDistance: 4.35, useMultiTierY: false };
  }
  const requiredRadius = MIN_CARD_CHORD_SPACING / (2 * Math.sin(Math.PI / totalProducts));
  const clampedRadius = Math.min(11.0, Math.max(2.6, Number(requiredRadius.toFixed(2))));
  const useMultiTierY = totalProducts > 28;
  const frontDistance = Math.min(5.85, 4.45 + Math.max(0, totalProducts - 6) * 0.045);
  return { radius: clampedRadius, frontDistance, useMultiTierY };
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text || '').split(/\s+/);
  let line = '';
  let lineCount = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = words[i];
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        let truncated = line;
        while (i + 1 < words.length && ctx.measureText(`${truncated} ${words[i + 1]}...`).width <= maxWidth) {
          i += 1;
          truncated = `${truncated} ${words[i]}`;
        }
        if (i < words.length - 1) truncated = `${truncated}...`;
        ctx.fillText(truncated, x, y + lineCount * lineHeight);
        return;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lineCount * lineHeight);
  }
}

function buildProductCardTexture(product, accentColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 684;
  const ctx = canvas.getContext('2d');

  // Deep cybernetic background gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 684);
  grad.addColorStop(0, '#10183c');
  grad.addColorStop(0.55, '#0a102b');
  grad.addColorStop(1, '#060919');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 684);

  // Subtle Grid Backdrop
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (let y = 40; y < 684; y += 44) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 40; x < 512; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 684);
    ctx.stroke();
  }

  // Outer Neon Border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 668);

  // Top Category Pill
  ctx.fillStyle = accentColor;
  ctx.fillRect(28, 28, 456, 48);
  ctx.fillStyle = '#050816';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(product.category || 'Uncategorized').toUpperCase().slice(0, 26), 256, 60);

  // Holographic Geometric Emblem
  const cx = 256;
  const cy = 160;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 32, cy - 32, 64, 64);

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();

  // Product Name
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px Inter, sans-serif';
  ctx.textAlign = 'center';
  wrapCanvasText(ctx, product.name || 'Unnamed Product', 256, 260, 444, 38, 2);

  // SKU Badge
  ctx.fillStyle = 'rgba(0, 212, 255, 0.14)';
  ctx.fillRect(76, 336, 360, 38);
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(76, 336, 360, 38);
  ctx.fillStyle = '#38e1ff';
  ctx.font = 'bold 19px "JetBrains Mono", monospace';
  ctx.fillText(`SKU: ${product.sku || 'N/A'}`, 256, 361);

  // Description snippet
  ctx.fillStyle = '#94a3b8';
  ctx.font = '19px Inter, sans-serif';
  wrapCanvasText(
    ctx,
    product.description || 'Registered shop inventory item ready for POS billing.',
    256,
    408,
    436,
    25,
    2
  );

  // Unit Price
  ctx.fillStyle = '#00ff88';
  ctx.font = 'bold 44px "JetBrains Mono", monospace';
  ctx.fillText(`$${Number(product.price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 256, 496);

  // Stock Bar & Status
  const stock = Number(product.stock ?? 0);
  const threshold = Number(product.threshold ?? 10);
  let statusColor = '#00ff88';
  let statusLabel = 'IN STOCK';
  if (stock === 0) {
    statusColor = '#ff3355';
    statusLabel = 'OUT OF STOCK';
  } else if (stock <= threshold) {
    statusColor = '#ffaa00';
    statusLabel = 'LOW STOCK';
  }

  ctx.fillStyle = '#1b2352';
  ctx.fillRect(36, 532, 440, 22);
  const ratio = Math.min(1, Math.max(0.03, stock / Math.max(threshold * 4, 40)));
  ctx.fillStyle = statusColor;
  ctx.fillRect(36, 532, stock === 0 ? 0 : 440 * ratio, 22);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText(`STOCK: ${stock}  |  MIN: ${threshold}`, 36, 586);

  ctx.textAlign = 'right';
  ctx.fillStyle = statusColor;
  ctx.fillText(statusLabel, 476, 586);

  // Location & Action Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px "JetBrains Mono", monospace';
  ctx.fillText(`BAY: ${product.warehouse || 'Main Shelf'}`, 256, 624);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText('CLICK TO FOCUS  •  INSPECT SPECS', 256, 658);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const ProductCard3D = ({
  product,
  index,
  total,
  radius,
  useMultiTierY = false,
  isSelected,
  onCardClick,
  onCardHover,
}) => {
  const cardGroupRef = useRef();
  const [hovered, setHovered] = useState(false);

  const accentColor = useMemo(() => {
    const cat = String(product.category || '').toLowerCase();
    const fallbackColor = cat.includes('grocer') || cat.includes('pantry')
      ? '#00d4ff'
      : cat.includes('bever') || cat.includes('dairy')
        ? '#00ff88'
        : cat.includes('snack') || cat.includes('food')
          ? '#ffaa00'
          : cat.includes('house') || cat.includes('essential')
            ? '#ff006e'
            : '#00d4ff';
    return product.color || fallbackColor;
  }, [product.color, product.category]);

  const frontTexture = useMemo(
    () => buildProductCardTexture(product, accentColor),
    [
      product.id,
      product.name,
      product.sku,
      product.category,
      product.description,
      product.price,
      product.stock,
      product.threshold,
      product.warehouse,
      accentColor,
    ]
  );

  useEffect(() => {
    return () => {
      frontTexture.dispose();
    };
  }, [frontTexture]);

  const cardMaterials = useMemo(() => {
    const sideMat = new THREE.MeshStandardMaterial({
      color: '#0d1536',
      metalness: 0.55,
      roughness: 0.3,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTexture,
      roughness: 0.25,
      metalness: 0.1,
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: '#080c21',
      emissive: new THREE.Color(accentColor),
      emissiveIntensity: 0.15,
      roughness: 0.5,
    });
    return [sideMat, sideMat, sideMat, sideMat, frontMat, backMat];
  }, [frontTexture, accentColor]);

  useEffect(() => {
    return () => {
      cardMaterials.forEach((m) => m.dispose());
    };
  }, [cardMaterials]);

  const cardAngle = total <= 1 ? 0 : (index / total) * Math.PI * 2;
  const x = total <= 1 ? 0 : Math.sin(cardAngle) * radius;
  const z = total <= 1 ? 0 : Math.cos(cardAngle) * radius;
  const tierOffsetY = useMultiTierY ? (index % 2 === 0 ? 0.36 : 0) : 0;

  useFrame((state, delta) => {
    if (!cardGroupRef.current) return;
    const targetScale = isSelected ? CARD_MAX_ACTIVE_SCALE : hovered ? 1.04 : 1.0;
    const nextScale = THREE.MathUtils.lerp(cardGroupRef.current.scale.x, targetScale, Math.min(1, delta * 8));
    cardGroupRef.current.scale.set(nextScale, nextScale, nextScale);

    const floatY = isSelected ? Math.sin(state.clock.elapsedTime * 2.2) * 0.035 + 0.09 : hovered ? 0.05 : 0;
    cardGroupRef.current.position.y = THREE.MathUtils.lerp(
      cardGroupRef.current.position.y,
      tierOffsetY + floatY,
      Math.min(1, delta * 8)
    );
  });

  return (
    <group
      ref={cardGroupRef}
      position={[x, tierOffsetY, z]}
      rotation={[0, cardAngle, 0]}
    >
      <mesh
        geometry={SHARED_CARD_GEO}
        material={cardMaterials}
        onClick={(e) => {
          e.stopPropagation();
          onCardClick(index, product);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
          if (onCardHover) onCardHover(product);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
          document.body.style.cursor = 'auto';
          if (onCardHover) onCardHover(null);
        }}
      />
      <lineSegments geometry={SHARED_EDGE_GEO}>
        <lineBasicMaterial color={isSelected || hovered ? '#ffffff' : accentColor} />
      </lineSegments>

      {/* Compact Pedestal Base */}
      <group position={[0, -(CARD_HEIGHT / 2 + 0.14), 0]}>
        <mesh geometry={SHARED_PEDESTAL_GEO}>
          <meshStandardMaterial
            color="#0b1330"
            metalness={0.75}
            roughness={0.25}
            emissive={accentColor}
            emissiveIntensity={isSelected ? 0.35 : hovered ? 0.2 : 0.08}
          />
        </mesh>
        <mesh geometry={SHARED_PEDESTAL_RING_GEO} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <meshBasicMaterial
            color={isSelected || hovered ? '#ffffff' : accentColor}
            transparent
            opacity={isSelected ? 0.9 : 0.5}
          />
        </mesh>
      </group>
    </group>
  );
};

const CarouselRig = ({
  products = [],
  activeIndex = 0,
  radius = 4.2,
  frontDistance = 4.8,
  useMultiTierY = false,
  onSelectIndex,
  onInspectProduct,
  onHoverProduct,
}) => {
  const carouselGroupRef = useRef();
  const { camera } = useThree();
  const currentRotRef = useRef(0);

  // Auto-fit camera distance & elevation cleanly so compact items never clip HUD
  useEffect(() => {
    const targetZ = radius + frontDistance;
    const targetY = products.length <= 1 ? 0.08 : 0.32;
    camera.position.set(0, targetY, targetZ);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [products.length, radius, frontDistance, camera]);

  // Smooth shortest-path rotation around Y axis using ref mutation (no React state loop!)
  useFrame((_, delta) => {
    if (!carouselGroupRef.current || products.length === 0) return;
    const targetRot = products.length <= 1 ? 0 : -(activeIndex / products.length) * Math.PI * 2;
    // Shortest angular delta in [-PI, PI]
    const diff = Math.atan2(
      Math.sin(targetRot - currentRotRef.current),
      Math.cos(targetRot - currentRotRef.current)
    );
    currentRotRef.current += diff * Math.min(1, delta * 5.5);
    carouselGroupRef.current.rotation.y = currentRotRef.current;
  });

  const handleCardClick = useCallback(
    (idx, product) => {
      if (idx === activeIndex && onInspectProduct) {
        onInspectProduct(product);
      } else {
        onSelectIndex(idx);
      }
    },
    [activeIndex, onInspectProduct, onSelectIndex]
  );

  const gridSpan = useMemo(() => Math.max(8, Math.ceil(radius * 2.5)), [radius]);

  return (
    <group position={[0, 0.05, 0]}>
      {/* Compact Floor Stage & Holographic Orbital Ring */}
      <group position={[0, -1.18, 0]}>
        <gridHelper key={gridSpan} args={[gridSpan, 14, '#00d4ff', '#111d45']} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[Math.max(0.9, radius - 0.1), Math.max(0.98, radius + 0.04), 72]} />
          <meshBasicMaterial color="#00d4ff" side={THREE.DoubleSide} transparent opacity={0.38} />
        </mesh>
      </group>

      {/* Rotating Carousel Ring */}
      <group ref={carouselGroupRef}>
        {products.map((product, idx) => (
          <ProductCard3D
            key={product.id || product.sku || idx}
            product={product}
            index={idx}
            total={products.length}
            radius={radius}
            useMultiTierY={useMultiTierY}
            isSelected={idx === activeIndex}
            onCardClick={handleCardClick}
            onCardHover={onHoverProduct}
          />
        ))}
      </group>
    </group>
  );
};

export const ProductCarousel3D = ({
  products = [],
  onSelectProduct,
  onFallback2D,
  className = '',
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredProduct, setHoveredProduct] = useState(null);
  const [contextLost, setContextLost] = useState(false);
  const dragStartRef = useRef(null);

  const webGLSupported = useMemo(() => checkWebGLSupport(), []);

  // Prevent out-of-bounds activeIndex when filters/search shrink the list
  useEffect(() => {
    if (products.length === 0) {
      setActiveIndex(0);
    } else if (activeIndex >= products.length) {
      setActiveIndex(0);
    }
  }, [products.length, activeIndex]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const { radius, frontDistance, useMultiTierY } = useMemo(
    () => computeCarouselLayout(products.length),
    [products.length]
  );

  const handlePrev = useCallback(() => {
    if (!products.length) return;
    setActiveIndex((prev) => (prev - 1 + products.length) % products.length);
  }, [products.length]);

  const handleNext = useCallback(() => {
    if (!products.length) return;
    setActiveIndex((prev) => (prev + 1) % products.length);
  }, [products.length]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') handlePrev();
    if (e.key === 'ArrowRight') handleNext();
  };

  // Horizontal swipe/drag navigation on canvas container
  const handlePointerDown = (e) => {
    dragStartRef.current = e.clientX;
  };

  const handlePointerUp = (e) => {
    if (dragStartRef.current === null || products.length <= 1) return;
    const dx = e.clientX - dragStartRef.current;
    dragStartRef.current = null;
    if (dx > 45) handlePrev();
    else if (dx < -45) handleNext();
  };

  const currentProduct = products[activeIndex] || products[0] || null;

  if (!webGLSupported || contextLost) {
    return (
      <div className={`w-full h-[520px] rounded-2xl glass-panel border border-amber-500/40 flex flex-col items-center justify-center p-8 text-center space-y-4 ${className}`}>
        <AlertTriangle className="w-10 h-10 text-amber-400" />
        <div className="space-y-1 max-w-md">
          <h3 className="text-base font-mono font-bold text-white uppercase">
            {contextLost ? 'WebGL Context Interrupted' : 'WebGL Unavailable on This Browser'}
          </h3>
          <p className="text-xs font-mono text-slate-400">
            Use 2D Grid View to browse and manage all {products.length} catalogue items seamlessly.
          </p>
        </div>
        {onFallback2D && (
          <button
            type="button"
            onClick={onFallback2D}
            className="px-4 py-2 rounded-xl cyber-button-primary text-xs font-mono flex items-center gap-2"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Open 2D Grid View</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <WebGLErrorBoundary onFallback2D={onFallback2D} heightClass="h-[540px]">
      <div
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`relative w-full h-[540px] rounded-2xl overflow-hidden glass-panel border border-cyan-500/30 focus:outline-none select-none ${className}`}
      >
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0.32, radius + frontDistance], fov: 40 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            const el = gl.domElement;
            el.addEventListener('webglcontextlost', (ev) => {
              ev.preventDefault();
              setContextLost(true);
            });
            el.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          <color attach="background" args={['#060919']} />
          <fog attach="fog" args={['#060919', frontDistance + radius * 0.75, frontDistance + radius * 2.0 + 4.5]} />
          <ambientLight intensity={0.85} />
          <directionalLight position={[5, 10, 8]} intensity={1.15} color="#ffffff" />
          <pointLight position={[-6, 4, 6]} intensity={1.0} color="#00d4ff" />
          <pointLight position={[6, -3, 6]} intensity={0.8} color="#ff006e" />

          <CarouselRig
            products={products}
            activeIndex={activeIndex}
            radius={radius}
            frontDistance={frontDistance}
            useMultiTierY={useMultiTierY}
            onSelectIndex={setActiveIndex}
            onInspectProduct={onSelectProduct}
            onHoverProduct={setHoveredProduct}
          />
        </Canvas>

        {/* Top Left Focused Item Telemetry */}
        <div className="absolute top-4 left-5 z-10 pointer-events-none max-w-sm">
          <span className="text-[10px] font-mono tracking-widest text-cyan-400 uppercase flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 animate-pulse" />
            3D Interactive Product Carousel
          </span>
          {currentProduct && (
            <div className="mt-1 px-3 py-2 rounded-xl bg-navy-950/85 border border-white/10 backdrop-blur-md">
              <div className="text-sm font-bold text-white truncate">{currentProduct.name}</div>
              <div className="text-[11px] font-mono text-slate-300 flex items-center gap-3 mt-0.5">
                <span className="text-cyan-300">{currentProduct.sku}</span>
                <span className="text-emerald-400 font-bold">
                  ${Number(currentProduct.price || 0).toFixed(2)}
                </span>
                <span>Stock: {currentProduct.stock}</span>
              </div>
            </div>
          )}
        </div>

        {/* Top Right Inspect Button + Hover Hint */}
        <div className="absolute top-4 right-5 z-20 flex items-center gap-2">
          {hoveredProduct && hoveredProduct.id !== currentProduct?.id && (
            <div className="hidden sm:block px-3 py-1.5 rounded-xl bg-navy-950/90 border border-cyan-500/30 text-[11px] font-mono text-cyan-200 pointer-events-none">
              Click to focus: <strong>{hoveredProduct.name}</strong>
            </div>
          )}
          {currentProduct && onSelectProduct && (
            <button
              type="button"
              onClick={() => onSelectProduct(currentProduct)}
              className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-xs font-mono font-bold text-cyan-200 flex items-center gap-1.5 shadow-glow-cyan transition-all"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect Specs</span>
            </button>
          )}
        </div>

        {/* Bottom Navigation Controls + Quick Jump Dots */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-20">
          {products.length > 1 && products.length <= 16 && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-navy-950/75 border border-white/10 backdrop-blur-md">
              {products.map((p, idx) => (
                <button
                  key={p.id || idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  title={p.name}
                  className={`h-2 rounded-full transition-all ${idx === activeIndex ? 'w-6 bg-cyan-400' : 'w-2 bg-slate-600 hover:bg-slate-400'
                    }`}
                />
              ))}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={products.length <= 1}
              className="p-2.5 rounded-full bg-navy-900/90 border border-cyan-500/40 text-cyan-400 hover:text-white hover:bg-cyan-500/20 disabled:opacity-40 hover:scale-105 active:scale-95 transition-all shadow-glow-cyan"
              title="Previous Product (Left Arrow)"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <span className="font-mono text-xs text-slate-200 px-3.5 py-1.5 rounded-full bg-navy-950/85 border border-white/10 flex items-center gap-2">
              <Package className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {(activeIndex + 1).toString().padStart(2, '0')} / {products.length.toString().padStart(2, '0')}
              </span>
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={products.length <= 1}
              className="p-2.5 rounded-full bg-navy-900/90 border border-cyan-500/40 text-cyan-400 hover:text-white hover:bg-cyan-500/20 disabled:opacity-40 hover:scale-105 active:scale-95 transition-all shadow-glow-cyan"
              title="Next Product (Right Arrow)"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </WebGLErrorBoundary>
  );
};

export default ProductCarousel3D;
