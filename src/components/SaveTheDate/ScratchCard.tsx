import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

interface ScratchCardProps {
  label: string;
  value: string;
  scratchPrompt?: string;
  foilColor: string;
  accentColor: string;
  revealed: boolean;
  onReveal: () => void;
}

interface SparkleParticle {
  id: number;
  x: number;
  y: number;
  angle: number;
  distance: number;
  size: number;
  color: string;
}

/**
 * Interactive HTML5 Canvas metallic lavender scratch-off card matching frames 00:11–00:15.
 * Works via finger drag, mouse drag, or keyboard/click reveal, triggering a golden confetti burst.
 */
export function ScratchCard({
  label,
  value,
  scratchPrompt = '✦ SCRATCH',
  foilColor,
  accentColor,
  revealed,
  onReveal,
}: ScratchCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokeCountRef = useRef(0);
  const [sparkles, setSparkles] = useState<SparkleParticle[]>([]);

  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // Metallic lavender-pastel foil gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#CAB8DA');
    grad.addColorStop(0.5, foilColor || '#BFA9D2');
    grad.addColorStop(1, '#AE97C4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Fine foil sheen highlights
    const sheen = ctx.createRadialGradient(w * 0.25, h * 0.2, 8, w * 0.35, h * 0.3, w * 0.9);
    sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Subtle crisp label on the scratch foil matching frame 00:11
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 20px "Noto Serif Tamil", "Cormorant Garamond", Georgia, serif';
    ctx.fillText(label, w / 2, h * 0.43);

    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.font = '600 12px "Noto Sans Tamil", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(scratchPrompt, w / 2, h * 0.64);
  }, [foilColor, label, scratchPrompt]);

  useEffect(() => {
    if (!revealed) {
      strokeCountRef.current = 0;
      paintFoil();
    }
  }, [revealed, paintFoil]);

  const triggerReveal = useCallback(() => {
    if (revealed) return;
    const burstColors = ['#D9B166', '#E5C484', '#D7A3B8', '#C6ABD9', '#F2D694'];
    const burst: SparkleParticle[] = Array.from({ length: 14 }, (_, i) => ({
      id: Date.now() + i,
      x: 50,
      y: 50,
      angle: (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.3,
      distance: 36 + Math.random() * 44,
      size: 5 + Math.random() * 5,
      color: burstColors[i % burstColors.length],
    }));
    setSparkles(burst);
    onReveal();
    window.setTimeout(() => setSparkles([]), 1000);
  }, [revealed, onReveal]);

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    strokeCountRef.current += 1;
    if (strokeCountRef.current % 4 === 0) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = 0;
      const total = pixels.length / 4;
      for (let i = 3; i < pixels.length; i += 16) {
        if (pixels[i] < 128) transparent += 1;
      }
      const ratio = (transparent * 4) / total;
      if (ratio >= 0.34) {
        triggerReveal();
      }
    }
  };

  return (
    <div className="relative flex flex-col items-center">
      {/* Golden confetti sparkle burst upon reveal (frame 00:14) */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-visible">
        {sparkles.map((sp) => (
          <motion.span
            key={sp.id}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
            animate={{
              opacity: 0,
              x: Math.cos(sp.angle) * sp.distance,
              y: Math.sin(sp.angle) * sp.distance,
              scale: 1.15,
              rotate: 160,
            }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              width: sp.size,
              height: sp.size,
              backgroundColor: sp.color,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
          />
        ))}
      </div>

      <motion.div
        whileHover={revealed ? undefined : { y: -2 }}
        className="relative h-28 w-full overflow-hidden rounded-2xl border bg-[#FCF9F4] shadow-[0_8px_22px_rgba(116,90,78,0.08)] sm:h-32"
        style={{
          borderColor: revealed ? '#DFD3C3' : 'rgba(186,162,208,0.45)',
        }}
      >
        {/* Revealed Ivory Date Face */}
        <div className="flex h-full w-full flex-col items-center justify-center px-2 text-center">
          <span className="font-wedding-heading text-[10px] tracking-[0.26em] uppercase opacity-60">
            {label}
          </span>
          <span
            className="font-wedding-heading mt-1 text-xl font-medium tabular-nums sm:text-2xl"
            style={{ color: accentColor || '#4A3933' }}
          >
            {value}
          </span>
        </div>

        {/* Interactive Scratch Canvas Layer */}
        {!revealed && (
          <canvas
            ref={canvasRef}
            width={220}
            height={220}
            role="button"
            tabIndex={0}
            aria-label={`Scratch or press Enter to reveal wedding ${label.toLowerCase()}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerReveal();
              }
            }}
            onPointerDown={(e) => {
              drawingRef.current = true;
              (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current) return;
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              drawingRef.current = false;
              // Allow single quick tap to reveal smoothly on touch devices if minimal drag
              if (strokeCountRef.current <= 2) {
                triggerReveal();
              }
            }}
            onPointerCancel={() => {
              drawingRef.current = false;
            }}
            className="absolute inset-0 z-20 h-full w-full cursor-pointer touch-none transition-opacity duration-300"
          />
        )}
      </motion.div>
    </div>
  );
}
