import type { Role } from '../../shared/games/werwolf';

const INK = '#141a3c';
const CREAM = '#fffdf6';

export const ROLE_COLOR: Record<Role, [string, string]> = {
  dorf: ['#5f8f3e', '#2f5a24'],
  werwolf: ['#9b1d42', '#3b0a1c'],
  seherin: ['#7048e8', '#2c1676'],
  hexe: ['#1f9a63', '#0b4a33'],
  jaeger: ['#c06a2b', '#5a2a0c'],
  heiler: ['#16a7b0', '#07525a'],
  amor: ['#ee4d86', '#7d1240'],
  maedchen: ['#e7a91f', '#7a4f00'],
};

export function WolfHead({ x = 0, y = 0, s = 1 }: { x?: number; y?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M60 104 L34 76 L26 24 L46 44 L60 38 L74 44 L94 24 L86 76 Z" fill="#2a2440" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M33 30 L44 46 L36 50 Z M87 30 L76 46 L84 50 Z" fill="#e85a7a" />
      <path d="M46 70 L60 104 L74 70 Q60 64 46 70 Z" fill="#c9c3dd" />
      <ellipse cx="47" cy="60" rx="7" ry="4.5" fill="#ffd23d" transform="rotate(18 47 60)" />
      <ellipse cx="73" cy="60" rx="7" ry="4.5" fill="#ffd23d" transform="rotate(-18 73 60)" />
      <circle cx="48" cy="60" r="2" fill={INK} /><circle cx="72" cy="60" r="2" fill={INK} />
      <path d="M55 92 Q60 97 65 92" stroke={INK} strokeWidth="3" fill="none" />
      <circle cx="60" cy="88" r="4" fill={INK} />
    </g>
  );
}

const ART: Record<Role, JSX.Element> = {
  dorf: (
    <g>
      <path d="M22 62 L60 30 L98 62 Z" fill="#e0465b" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <rect x="30" y="60" width="60" height="44" rx="4" fill={CREAM} stroke="#fff" strokeWidth="4" />
      <rect x="52" y="76" width="16" height="28" rx="3" fill="#8a5a2b" />
      <rect x="36" y="68" width="12" height="12" rx="2" fill="#ffd23d" /><rect x="72" y="68" width="12" height="12" rx="2" fill="#ffd23d" />
      <rect x="74" y="36" width="8" height="16" fill={CREAM} stroke="#fff" strokeWidth="3" />
    </g>
  ),
  werwolf: <g><circle cx="92" cy="26" r="14" fill="#ffe9a8" opacity="0.9" /><WolfHead x={4} y={4} s={0.95} /></g>,
  seherin: (
    <g>
      <circle cx="60" cy="56" r="34" fill="#b9a6ff" stroke="#fff" strokeWidth="4" />
      <circle cx="50" cy="44" r="8" fill="#fff" opacity="0.6" />
      <path d="M36 58 Q60 38 84 58 Q60 78 36 58 Z" fill={CREAM} />
      <circle cx="60" cy="58" r="9" fill="#3a1fa0" /><circle cx="60" cy="58" r="4" fill={INK} />
      <path d="M38 96 L82 96 L74 84 L46 84 Z" fill="#f2c12e" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M22 22 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z M98 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#fff" />
    </g>
  ),
  hexe: (
    <g>
      <path d="M20 58 Q60 46 100 58 Q60 70 20 58 Z" fill="#1d1a33" stroke="#fff" strokeWidth="4" />
      <path d="M40 56 L66 10 L80 54 Z" fill="#1d1a33" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <rect x="44" y="46" width="34" height="7" fill="#a46cff" />
      <path d="M30 108 L30 86 Q30 78 38 76 L38 70 L48 70 L48 76 Q56 78 56 86 L56 108 Z" fill="#46e08f" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M66 108 L66 90 Q66 82 74 80 L74 74 L84 74 L84 80 Q92 82 92 90 L92 108 Z" fill="#c43d6a" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="79" cy="96" r="5" fill="#fff" opacity="0.6" />
    </g>
  ),
  jaeger: (
    <g>
      <circle cx="60" cy="60" r="38" fill="none" stroke="#fff" strokeWidth="6" />
      <circle cx="60" cy="60" r="24" fill="none" stroke={CREAM} strokeWidth="5" />
      <circle cx="60" cy="60" r="8" fill="#e0465b" stroke="#fff" strokeWidth="3" />
      <path d="M60 10 V34 M60 86 V110 M10 60 H34 M86 60 H110" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M92 18 L66 52 M66 52 L70 40 M66 52 L78 48" stroke="#ffd23d" strokeWidth="5" strokeLinecap="round" />
    </g>
  ),
  heiler: (
    <g>
      <path d="M60 14 L96 28 Q96 80 60 106 Q24 80 24 28 Z" fill={CREAM} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M52 38 H68 V54 H84 V70 H68 V86 H52 V70 H36 V54 H52 Z" fill="#16a7b0" />
    </g>
  ),
  amor: (
    <g>
      <path d="M60 100 C20 74 18 44 36 34 C48 28 58 36 60 44 C62 36 72 28 84 34 C102 44 100 74 60 100 Z" fill="#ff7aa6" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M14 98 L104 22" stroke="#ffd23d" strokeWidth="5" strokeLinecap="round" />
      <path d="M104 22 L90 24 L100 34 Z" fill="#ffd23d" />
      <path d="M14 98 L18 88 M14 98 L24 94 M20 92 L24 82 M20 92 L30 88" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  maedchen: (
    <g>
      <path d="M18 60 Q60 22 102 60 Q60 98 18 60 Z" fill={CREAM} stroke="#fff" strokeWidth="4" />
      <circle cx="60" cy="60" r="16" fill="#5aa0e8" /><circle cx="60" cy="60" r="7" fill={INK} /><circle cx="55" cy="55" r="3" fill="#fff" />
      <path d="M30 44 L24 34 M44 34 L41 23 M60 31 V20 M76 34 L79 23 M90 44 L96 34" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="10" y="66" width="44" height="40" rx="18" fill="#f2b38a" stroke="#fff" strokeWidth="4" />
      <rect x="66" y="66" width="44" height="40" rx="18" fill="#f2b38a" stroke="#fff" strokeWidth="4" />
    </g>
  ),
};

export function RoleArt({ role, size = 120 }: { role: Role; size?: number }) {
  return <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">{ART[role]}</svg>;
}

export function CaptainStar({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-label="Hauptmann" role="img">
      <path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8z" fill="#ffd23d" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
