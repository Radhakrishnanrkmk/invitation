import { motion } from 'motion/react';
import type { AnimationIntensity } from '../../types/wedding.ts';

interface FloatingButterfliesProps {
  enableButterflies: boolean;
  enablePetals: boolean;
  intensity: AnimationIntensity;
  accentColor: string;
}

function ButterflySvg({ fill, stroke }: { fill: string; stroke: string }) {
  return (
    <svg viewBox="0 0 64 56" className="h-full w-full drop-shadow-[0_4px_6px_rgba(98,64,78,0.16)]" aria-hidden="true">
      <g className="animate-wing-left">
        <path
          d="M32 25 C22 7, 4 5, 5 22 C6 33, 18 35, 27 31 C17 36, 13 48, 23 50 C29 51, 31 41, 32 35 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      </g>
      <g className="animate-wing-right">
        <path
          d="M32 25 C42 7, 60 5, 59 22 C58 33, 46 35, 37 31 C47 36, 51 48, 41 50 C35 51, 33 41, 32 35 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      </g>
      <line x1="32" y1="16" x2="32" y2="39" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const BUTTERFLY_PATHS = [
  { id: 'bf-1', top: '14%', left: '8%', size: 28, duration: 15, dx: 55, dy: -36, delay: 0 },
  { id: 'bf-2', top: '42%', left: '84%', size: 24, duration: 18, dx: -62, dy: -28, delay: 2.5 },
  { id: 'bf-3', top: '72%', left: '12%', size: 22, duration: 16, dx: 48, dy: -44, delay: 4.5 },
  { id: 'bf-4', top: '86%', left: '80%', size: 26, duration: 20, dx: -52, dy: -32, delay: 1.4 },
];

const BLOSSOM_PETALS = [
  { id: 'pt-1', left: '10%', delay: 0, duration: 12, size: 13 },
  { id: 'pt-2', left: '28%', delay: 3.1, duration: 15, size: 11 },
  { id: 'pt-3', left: '54%', delay: 1.4, duration: 13, size: 12 },
  { id: 'pt-4', left: '76%', delay: 4.6, duration: 16, size: 14 },
  { id: 'pt-5', left: '90%', delay: 2.2, duration: 14, size: 11 },
];

export function FloatingButterflies({
  enableButterflies,
  enablePetals,
  intensity,
  accentColor,
}: FloatingButterfliesProps) {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion || (!enableButterflies && !enablePetals)) return null;

  const bfCount = intensity === 'cinematic' ? 4 : intensity === 'balanced' ? 3 : 2;
  const ptCount = intensity === 'cinematic' ? 5 : intensity === 'balanced' ? 4 : 2;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {enableButterflies &&
        BUTTERFLY_PATHS.slice(0, bfCount).map((bf) => (
          <motion.div
            key={bf.id}
            style={{ top: bf.top, left: bf.left, width: bf.size, height: bf.size }}
            className="absolute opacity-70"
            animate={{
              x: [0, bf.dx, bf.dx * 0.35, 0],
              y: [0, bf.dy, bf.dy * 0.65, 0],
              rotate: [-6, 10, -4, -6],
            }}
            transition={{
              duration: bf.duration,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: bf.delay,
            }}
          >
            <ButterflySvg fill="rgba(252, 246, 236, 0.92)" stroke={accentColor || '#B89566'} />
          </motion.div>
        ))}

      {enablePetals &&
        BLOSSOM_PETALS.slice(0, ptCount).map((pt) => (
          <motion.div
            key={pt.id}
            style={{ left: pt.left, width: pt.size, height: pt.size }}
            className="absolute -top-6 opacity-65"
            animate={{
              y: ['0vh', '108vh'],
              x: [0, 26, -18, 12],
              rotate: [0, 140, 290, 420],
            }}
            transition={{
              duration: pt.duration,
              repeat: Infinity,
              ease: 'linear',
              delay: pt.delay,
            }}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full">
              <path
                d="M12 2 C15 6, 19 8, 17 13 C20 15, 16 20, 12 18 C8 20, 4 15, 7 13 C5 8, 9 6, 12 2 Z"
                fill="#E8B9C7"
                opacity="0.78"
              />
              <circle cx="12" cy="11.5" r="2" fill="#E6C27A" />
            </svg>
          </motion.div>
        ))}
    </div>
  );
}
