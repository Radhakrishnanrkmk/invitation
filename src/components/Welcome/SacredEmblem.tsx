import type { EmblemStyle } from '../../types/wedding.ts';

interface SacredEmblemProps {
  style: EmblemStyle;
  color: string;
  initials?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function SacredEmblem({
  style,
  color,
  initials = '',
  size = 'md',
}: SacredEmblemProps) {
  if (style === 'none') return null;

  const dim = size === 'lg' ? 'h-20 w-20' : size === 'sm' ? 'h-12 w-12' : 'h-16 w-16';

  if (style === 'om') {
    return (
      <div className={`mx-auto flex items-center justify-center ${dim}`} aria-hidden="true">
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <text
            x="40"
            y="56"
            textAnchor="middle"
            fill={color}
            fontSize="44"
            fontFamily="Cormorant Garamond, Georgia, serif"
          >
            ॐ
          </text>
        </svg>
      </div>
    );
  }

  if (style === 'monogram') {
    if (!initials.trim()) return null;
    return (
      <div
        className={`mx-auto flex items-center justify-center rounded-full border ${dim}`}
        style={{ borderColor: `${color}55` }}
      >
        <span className="font-wedding-script text-2xl" style={{ color }}>
          {initials}
        </span>
      </div>
    );
  }

  if (style === 'floral') {
    return (
      <div className={`mx-auto flex items-center justify-center ${dim}`} aria-hidden="true">
        <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" stroke={color} strokeWidth="1.5">
          <path d="M50 18 C58 30, 58 42, 50 50 C42 42, 42 30, 50 18 Z" />
          <path d="M50 82 C58 70, 58 58, 50 50 C42 58, 42 70, 50 82 Z" />
          <path d="M18 50 C30 42, 42 42, 50 50 C42 58, 30 58, 18 50 Z" />
          <path d="M82 50 C70 42, 58 42, 50 50 C58 58, 70 58, 82 50 Z" />
          <path d="M27 27 C39 30, 45 37, 50 50 C37 45, 30 39, 27 27 Z" opacity="0.6" />
          <path d="M73 27 C61 30, 55 37, 50 50 C63 45, 70 39, 73 27 Z" opacity="0.6" />
          <path d="M27 73 C39 70, 45 63, 50 50 C37 55, 30 61, 27 73 Z" opacity="0.6" />
          <path d="M73 73 C61 70, 55 63, 50 50 C63 55, 70 61, 73 73 Z" opacity="0.6" />
          <circle cx="50" cy="50" r="4" fill={color} />
        </svg>
      </div>
    );
  }

  // Default: Fine-art minimal line-art Ganesha crest matching frame 00:08
  return (
    <div className={`mx-auto flex items-center justify-center ${dim}`} aria-hidden="true">
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        fill="none"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Ornate Mukuta (Crown) */}
        <path d="M46 30 L60 12 L74 30" />
        <path d="M42 35 C52 28, 68 28, 78 35" />
        <circle cx="60" cy="24" r="2.2" fill={color} />
        {/* Tilak */}
        <path d="M55 41 C58 44, 62 44, 65 41" strokeWidth="1.6" />
        <circle cx="60" cy="46" r="1.4" fill={color} />
        {/* Ears */}
        <path d="M42 42 C24 38, 18 54, 26 68 C31 74, 38 72, 42 66" />
        <path d="M78 42 C96 38, 102 54, 94 68 C89 74, 82 72, 78 66" />
        {/* Head & graceful curved trunk */}
        <path d="M44 40 C42 52, 44 64, 52 70 C58 74, 58 84, 52 88 C47 91, 41 87, 43 82" />
        <path d="M76 40 C78 52, 75 64, 66 71 C61 75, 62 84, 66 88" />
        {/* Eyes */}
        <path d="M49 52 C51 50, 54 50, 55 52" strokeWidth="1.6" />
        <path d="M65 52 C66 50, 69 50, 71 52" strokeWidth="1.6" />
        {/* Lotus base flourish */}
        <path d="M34 98 C46 92, 74 92, 86 98" strokeWidth="1.5" opacity="0.75" />
        <path d="M44 104 C54 100, 66 100, 76 104" strokeWidth="1.3" opacity="0.6" />
      </svg>
    </div>
  );
}
