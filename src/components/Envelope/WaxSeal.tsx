import { motion } from 'motion/react';

interface WaxSealProps {
  initials: string;
  waxColor: string;
  isOpening: boolean;
  onClick: () => void;
}

export function WaxSeal({ initials, waxColor, isOpening, onClick }: WaxSealProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={isOpening}
      aria-label="Tap the wax seal to open the wedding invitation"
      whileHover={isOpening ? undefined : { scale: 1.055 }}
      whileTap={isOpening ? undefined : { scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className="group relative flex h-[118px] w-[118px] cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90 focus-visible:ring-offset-4 focus-visible:ring-offset-purple-200 sm:h-[132px] sm:w-[132px]"
    >
      {/* Soft ambient halo behind wax seal */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-full opacity-60 blur-md transition-opacity duration-300 group-hover:opacity-90"
        style={{
          background: `radial-gradient(circle, rgba(255,255,255,0.75) 0%, ${waxColor}66 55%, transparent 75%)`,
        }}
      />

      {/* Organic scalloped outer wax rim SVG */}
      <svg
        viewBox="0 0 200 200"
        className="h-full w-full drop-shadow-[0_12px_20px_rgba(92,52,90,0.34)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="waxBaseGrad" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFF7FC" />
            <stop offset="32%" stopColor={waxColor} />
            <stop offset="82%" stopColor="#C9A2C4" />
            <stop offset="100%" stopColor="#A67BA4" />
          </radialGradient>
          <radialGradient id="waxInnerGrad" cx="62%" cy="68%" r="65%">
            <stop offset="0%" stopColor="#F8E9F4" />
            <stop offset="55%" stopColor={waxColor} />
            <stop offset="100%" stopColor="#B88FB4" />
          </radialGradient>
          <linearGradient id="waxSpecular" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.7)" />
            <stop offset="45%" stopColor="rgba(255,255,255,0.06)" />
            <stop offset="100%" stopColor="rgba(105,64,102,0.22)" />
          </linearGradient>
        </defs>

        {/* Irregular hand-poured wax outer contour */}
        <path
          d="M100 7 C118 6, 134 11, 148 20 C163 29, 177 41, 184 57 C192 73, 195 92, 191 110 C188 128, 183 147, 170 161 C157 176, 139 186, 119 190 C99 195, 78 193, 60 185 C42 177, 26 164, 17 146 C8 129, 7 109, 9 90 C11 71, 16 50, 29 36 C42 22, 60 14, 78 9 C86 7, 93 7, 100 7 Z"
          fill="url(#waxBaseGrad)"
          stroke="rgba(255,255,255,0.52)"
          strokeWidth="1.8"
        />

        {/* Raised inner wax lip */}
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="url(#waxInnerGrad)"
          stroke="rgba(130, 88, 126, 0.42)"
          strokeWidth="2.4"
        />
        <circle
          cx="100"
          cy="100"
          r="71"
          fill="none"
          stroke="rgba(255,255,255,0.58)"
          strokeWidth="1.2"
        />

        {/* Delicate laurel wreath ring matching the reference video wax seal */}
        <g
          fill="none"
          stroke="#8C6088"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.78"
        >
          <path d="M56 135 A 54 54 0 0 1 56 65" />
          <path d="M144 135 A 54 54 0 0 0 144 65" />
          {/* Left wreath leaves */}
          <path d="M46 116 c-6 -4 -8 -10 -4 -14 c5 2 8 7 4 14 z" />
          <path d="M44 98 c-6 -5 -6 -11 -1 -14 c5 3 6 8 1 14 z" />
          <path d="M49 80 c-5 -6 -4 -12 2 -14 c4 4 4 9 -2 14 z" />
          <path d="M58 132 c-6 -2 -9 -7 -6 -12 c5 0 9 5 6 12 z" />
          {/* Right wreath leaves */}
          <path d="M154 116 c6 -4 8 -10 4 -14 c-5 2 -8 7 -4 14 z" />
          <path d="M156 98 c6 -5 6 -11 1 -14 c-5 3 -6 8 -1 14 z" />
          <path d="M151 80 c5 -6 4 -12 -2 -14 c-4 4 -4 9 2 14 z" />
          <path d="M142 132 c6 -2 9 -7 6 -12 c-5 0 -9 5 -6 12 z" />
        </g>

        {/* Embossed butterfly centerpiece inside the wax seal */}
        <g transform="translate(100 97)">
          {/* Subtle light bevel highlight */}
          <g transform="translate(-0.8 -0.8)" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.9">
            <path d="M0 -4 C-10 -24, -36 -28, -36 -8 C-36 4, -22 10, -8 6 C-20 12, -26 26, -13 30 C-4 32, 0 20, 0 12" />
            <path d="M0 -4 C10 -24, 36 -28, 36 -8 C36 4, 22 10, 8 6 C20 12, 26 26, 13 30 C4 32, 0 20, 0 12" />
          </g>
          {/* Main carved butterfly relief */}
          <g fill="rgba(255,247,252,0.32)" stroke="#845780" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M0 -4 C-10 -24, -36 -28, -36 -8 C-36 4, -22 10, -8 6 C-20 12, -26 26, -13 30 C-4 32, 0 20, 0 12 Z" />
            <path d="M0 -4 C10 -24, 36 -28, 36 -8 C36 4, 22 10, 8 6 C20 12, 26 26, 13 30 C4 32, 0 20, 0 12 Z" />
            <line x1="0" y1="-12" x2="0" y2="17" strokeWidth="2.1" />
            <path d="M-1 -12 C-5 -20, -10 -22, -13 -21" fill="none" strokeWidth="1.3" />
            <path d="M1 -12 C5 -20, 10 -22, 13 -21" fill="none" strokeWidth="1.3" />
            {/* Inner wing filigree */}
            <path d="M-10 -6 C-18 -14, -27 -13, -26 -4" fill="none" strokeWidth="1" opacity="0.7" />
            <path d="M10 -6 C18 -14, 27 -13, 26 -4" fill="none" strokeWidth="1" opacity="0.7" />
          </g>
        </g>

        {/* Subtle couple initials stamped delicately beneath the butterfly */}
        <text
          x="100"
          y="151"
          textAnchor="middle"
          fill="#7D5078"
          fontSize={/[\u0B80-\u0BFF]/.test(initials) ? '10.5' : '12'}
          letterSpacing={/[\u0B80-\u0BFF]/.test(initials) ? '0' : '2.2'}
          fontFamily="'Cormorant Garamond', 'Noto Serif Tamil', Georgia, serif"
          fontWeight="600"
          opacity="0.88"
        >
          {initials}
        </text>

        {/* Soft specular gloss pass */}
        <circle cx="100" cy="100" r="76" fill="url(#waxSpecular)" />
      </svg>
    </motion.button>
  );
}
