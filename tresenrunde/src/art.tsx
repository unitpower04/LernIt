import type { ReactNode } from 'react';
import { APP_NAME } from '../shared/brand';
import { isRed, RANK_LABEL, SUIT_SYMBOL, type Card } from '../shared/cards';
import type { GameId } from '../shared/types';
import { WolfHead } from './games/werwolfArt';

const INK = '#141a3c';
const CREAM = '#fffdf6';

/** Eigener Schriftzug: Bierdeckel-Symbol + Titel in zentraler Marke. */
export function Wordmark({ big = false }: { big?: boolean }) {
  return (
    <span className={`wordmark${big ? ' big' : ''}`}>
      <svg className="wm-cap" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="18" fill="#ffcf3d" stroke="#fff" strokeWidth="2.5" />
        <circle cx="20" cy="20" r="12" fill="none" stroke="#b8501e" strokeWidth="2" strokeDasharray="3 3" />
        <circle cx="20" cy="20" r="5" fill="#ff5c9a" />
      </svg>
      <span className="wm-text">{APP_NAME}</span>
    </span>
  );
}

function Pips({ n, color = INK }: { n: number; color?: string }) {
  const P: Record<number, [number, number][]> = {
    1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };
  return <>{(P[n] ?? []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={9} fill={n === 1 ? '#e0465b' : color} />)}</>;
}

export function DieFace({ n }: { n: number }) {
  return <svg viewBox="0 0 100 100" aria-hidden="true"><Pips n={n} /></svg>;
}

/** Würfel in einer Illustration (x, y, Größe, Drehung). */
function IllDie({ x, y, s, r = 0, n, fill = CREAM }: { x: number; y: number; s: number; r?: number; n: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s / 100})`}>
      <rect x="-50" y="-50" width="100" height="100" rx="22" fill={fill} stroke="#fff" strokeWidth="5" />
      <g transform="translate(-50 -50)"><Pips n={n} /></g>
    </g>
  );
}

function IllCard({ x, y, r = 0, label, suit, red = false, s = 1 }: { x: number; y: number; r?: number; label: string; suit: string; red?: boolean; s?: number }) {
  const c = red ? '#d3263a' : INK;
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <rect x="-30" y="-42" width="60" height="84" rx="9" fill={CREAM} stroke="#fff" strokeWidth="3" />
      <text x="-21" y="-22" fontSize="17" fontWeight="900" fill={c} fontFamily="Arial, sans-serif">{label}</text>
      <text x="0" y="16" fontSize="34" textAnchor="middle" fill={c}>{suit}</text>
    </g>
  );
}

function Deckel({ x, y, r, color = '#fff6dc' }: { x: number; y: number; r: number; color?: string }) {
  return (
    <g>
      <circle cx={x} cy={y + 5} r={r} fill="rgba(0,0,0,0.18)" />
      <circle cx={x} cy={y} r={r} fill={color} stroke="#fff" strokeWidth="3" />
      <circle cx={x} cy={y} r={r * 0.72} fill="none" stroke="#2fae62" strokeWidth="3" strokeDasharray="5 4" />
      <circle cx={x} cy={y} r={r * 0.32} fill="#ffcf3d" />
    </g>
  );
}

export function HorseHead({ fill = CREAM, mane = INK }: { fill?: string; mane?: string }) {
  return (
    <g>
      <path d="M52 168 C48 128 54 98 78 74 L70 44 L92 60 C112 50 140 54 158 78 C168 92 172 110 162 118 C152 126 138 118 128 110 C118 124 112 146 116 168 Z" fill={fill} stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
      <path d="M78 74 C70 96 62 120 60 150 L52 168 C46 130 50 100 70 76 Z" fill={mane} />
      <path d="M92 60 C84 70 80 76 78 74 L72 50 Z" fill={mane} />
      <circle cx="122" cy="80" r="6" fill={INK} />
      <circle cx="150" cy="106" r="3.5" fill={INK} />
    </g>
  );
}

const ART: Record<GameId, ReactNode> = {
  kingscup: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <IllCard x={60} y={112} r={-16} label="K" suit="♥" red />
      <IllCard x={160} y={112} r={16} label="K" suit="♠" />
      <path d="M78 110 L88 160 Q110 170 132 160 L142 110 Z" fill="#ffcf3d" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
      <path d="M82 104 L70 40 L95 70 L110 30 L125 70 L150 40 L138 104 Z" fill="#ffcf3d" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="110" cy="84" r="8" fill="#ff5c9a" stroke="#fff" strokeWidth="3" />
      <circle cx="70" cy="40" r="6" fill="#fff" /><circle cx="110" cy="30" r="6" fill="#fff" /><circle cx="150" cy="40" r="6" fill="#fff" />
    </svg>
  ),
  werwolf: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <circle cx="150" cy="58" r="40" fill="#fff3c4" stroke="#fff" strokeWidth="4" />
      <circle cx="138" cy="48" r="7" fill="#f0dc9a" /><circle cx="164" cy="70" r="5" fill="#f0dc9a" />
      <path d="M20 22 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z M200 120 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z M48 70 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" fill="#fff" />
      <path d="M0 170 Q60 140 110 160 T220 150 V180 H0 Z" fill="#2a1f63" />
      <g transform="translate(30 40) scale(1.05)"><WolfHead /></g>
    </svg>
  ),
  busfahrer: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <rect x="22" y="44" width="176" height="96" rx="20" fill={CREAM} stroke="#fff" strokeWidth="5" />
      <rect x="36" y="58" width="36" height="32" rx="6" fill="#3fd5e6" />
      <rect x="80" y="58" width="36" height="32" rx="6" fill="#3fd5e6" />
      <rect x="124" y="58" width="36" height="32" rx="6" fill="#3fd5e6" />
      <rect x="168" y="58" width="22" height="58" rx="5" fill="#3fd5e6" />
      <rect x="22" y="104" width="176" height="10" fill="#e0465b" />
      <circle cx="62" cy="142" r="16" fill={INK} stroke="#fff" strokeWidth="5" />
      <circle cx="158" cy="142" r="16" fill={INK} stroke="#fff" strokeWidth="5" />
      <IllCard x={176} y={34} r={14} label="7" suit="♦" red s={0.62} />
      <IllCard x={150} y={30} r={-4} label="A" suit="♣" s={0.62} />
    </svg>
  ),
  maexchen: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <path d="M40 30 L100 30 L92 128 L48 128 Z" fill="#1b2454" stroke="#fff" strokeWidth="5" strokeLinejoin="round" transform="rotate(-18 70 80)" />
      <ellipse cx="62" cy="44" rx="31" ry="9" fill="#0d1330" stroke="#fff" strokeWidth="4" transform="rotate(-18 70 80)" />
      <IllDie x={128} y={118} s={58} r={-10} n={2} />
      <IllDie x={180} y={96} s={50} r={14} n={1} />
      <text x="150" y="52" fontFamily="Lilita One, Arial Black" fontSize="34" fill="#fff" transform="rotate(-8 150 52)">21!</text>
    </svg>
  ),
  nochnie: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <path d="M24 30 h120 a16 16 0 0 1 16 16 v54 a16 16 0 0 1 -16 16 h-74 l-26 22 v-22 h-20 a16 16 0 0 1 -16 -16 v-54 a16 16 0 0 1 16 -16 z" fill={CREAM} stroke="#fff" strokeWidth="5" />
      <text x="84" y="84" textAnchor="middle" fontFamily="Lilita One, Arial Black" fontSize="30" fill="#e94fae">noch nie?</text>
      <path d="M150 92 h46 a12 12 0 0 1 12 12 v34 a12 12 0 0 1 -12 12 h-8 v16 l-18 -16 h-20 a12 12 0 0 1 -12 -12 v-34 a12 12 0 0 1 12 -12 z" fill="#ffcf3d" stroke="#fff" strokeWidth="5" />
      <text x="174" y="134" textAnchor="middle" fontFamily="Lilita One, Arial Black" fontSize="30" fill={INK}>ups</text>
    </svg>
  ),
  wereher: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      {[[50, 120, '#ffcf3d'], [110, 70, '#ff5c9a'], [170, 120, '#7a4ee0']].map(([x, y, c], i) => (
        <g key={i}>
          <circle cx={x as number} cy={y as number} r="26" fill={c as string} stroke="#fff" strokeWidth="5" />
          <circle cx={(x as number) - 8} cy={(y as number) - 4} r="3.5" fill={INK} /><circle cx={(x as number) + 8} cy={(y as number) - 4} r="3.5" fill={INK} />
          <path d={`M${(x as number) - 9} ${(y as number) + 8} q9 8 18 0`} stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M58 88 Q80 60 92 66" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" markerEnd="url(#ar)" />
      <path d="M162 88 Q140 60 128 66" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" markerEnd="url(#ar)" />
      <path d="M110 150 Q110 120 110 104" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" markerEnd="url(#ar)" />
      <defs><marker id="ar" markerWidth="5" markerHeight="5" refX="2.5" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5 Z" fill="#fff" /></marker></defs>
      <text x="110" y="30" textAnchor="middle" fontFamily="Lilita One, Arial Black" fontSize="30" fill="#fff">?</text>
    </svg>
  ),
  zehntausend: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <IllDie x={58} y={70} s={60} r={-14} n={5} />
      <IllDie x={124} y={58} s={56} r={10} n={1} />
      <IllDie x={176} y={92} s={50} r={-6} n={1} />
      <IllDie x={92} y={130} s={52} r={8} n={1} />
      <text x="172" y="160" textAnchor="middle" fontFamily="Lilita One, Arial Black" fontSize="34" fill="#ffcf3d" stroke="#fff" strokeWidth="1.5">10k</text>
    </svg>
  ),
  schocken: (
    <svg viewBox="0 0 220 180" aria-hidden="true">
      <Deckel x={64} y={112} r={40} />
      <Deckel x={78} y={96} r={40} />
      <Deckel x={92} y={80} r={40} />
      <IllDie x={160} y={120} s={50} r={-12} n={1} />
      <IllDie x={176} y={66} s={44} r={16} n={1} />
      <IllDie x={140} y={36} s={38} r={-4} n={1} fill="#ffcf3d" />
    </svg>
  ),
};

export function GameArt({ id }: { id: GameId }) { return <>{ART[id]}</>; }

export function PlayingCard({ card, w = 150, back = false, flipKey }: { card: Card | null; w?: number; back?: boolean; flipKey?: string | number }) {
  const style = { ['--w' as any]: `${w}px` };
  if (back) return <div className="pcard back" style={style} aria-label="verdeckte Karte" />;
  if (!card) return <div className="pcard empty" style={style} aria-label="leer" />;
  const label = RANK_LABEL[card.r];
  return (
    <div key={flipKey} className={`pcard flip${isRed(card) ? ' red' : ''}`} style={style} role="img" aria-label={`${label} ${SUIT_SYMBOL[card.s]}`}>
      <div className="corner">{label}<br />{SUIT_SYMBOL[card.s]}</div>
      <div className="mid">{SUIT_SYMBOL[card.s]}</div>
      <div className="corner br">{label}<br />{SUIT_SYMBOL[card.s]}</div>
    </div>
  );
}

export function Die({ n, size = 64, held, onClick, hidden, rollKey, label, disabled }: {
  n: number | null; size?: number; held?: boolean; onClick?: () => void; hidden?: boolean; rollKey?: string | number; label?: string; disabled?: boolean;
}) {
  const cls = `die${held ? ' held' : ''}${hidden ? ' hidden' : ''}${rollKey !== undefined ? ' roll' : ''}`;
  const style = { ['--s' as any]: `${size}px` };
  const inner = hidden || n === null ? <span style={{ fontSize: size * 0.45, color: '#fff', fontWeight: 900 }}>?</span> : <DieFace n={n} />;
  if (onClick) {
    return (
      <button key={rollKey} type="button" className={cls} style={style} onClick={onClick} disabled={disabled} aria-pressed={!!held} aria-label={label ?? `Würfel ${n}${held ? ', ausgewählt' : ''}`}>
        {inner}
      </button>
    );
  }
  return <div key={rollKey} className={cls} style={style} role="img" aria-label={hidden ? 'verdeckter Würfel' : `Würfel ${n}`}>{inner}</div>;
}

const AV_COLORS = ['#ffcf3d', '#ff5c9a', '#3fd5e6', '#46d68a', '#b48cff', '#ff9a3d', '#7fd0ff', '#ff7b7b', '#c6f36b', '#f7a6ff'];
export function Avatar({ name, i }: { name: string; i: number }) {
  return <span className="av" style={{ background: AV_COLORS[i % AV_COLORS.length] }} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
}
