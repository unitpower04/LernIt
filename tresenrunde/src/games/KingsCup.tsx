import type { KingsView } from '../../shared/games/kingscup';
import { RANK_NAME } from '../../shared/cards';
import { PlayingCard } from '../art';
import { canAct, you, type GameProps } from './types';

export function KingsCup(p: GameProps<KingsView>) {
  const { v } = p;
  const rule = v.current ? v.config.rules[v.current.r] : null;
  return (
    <div className="stage">
      <div className="row center" aria-label={`${v.kings} von 4 Königen gezogen`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="chip" style={{ opacity: i < v.kings ? 1 : 0.35, background: i < v.kings ? 'rgba(255,207,61,0.25)' : undefined }}>
            <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true"><path d="M1 13 L1 3 L5 7 L9 1 L13 7 L17 3 L17 13 Z" fill="#ffcf3d" /></svg>
            König {i + 1}
          </span>
        ))}
        <span className="chip">{v.deckCount} Karten übrig</span>
      </div>
      <PlayingCard card={v.current} back={!v.current} w={190} flipKey={v.drawn} />
      {v.current && rule ? (
        <div className="banner" style={{ maxWidth: 560 }} data-testid="kc-rule">
          <div className="muted" style={{ fontSize: 14 }}>{you(p, v.lastBy)} zog {RANK_NAME[v.current.r]}</div>
          <div className="h2" style={{ margin: '4px 0' }}>{rule.title}</div>
          <div style={{ fontWeight: 700 }}>{rule.text}</div>
          {!v.over && <div className="muted" style={{ fontSize: 14, marginTop: 6 }}>Aufgaben sind freiwillig – einfach überspringen ist okay.</div>}
        </div>
      ) : (
        <p className="muted">Die erste Karte wartet. Alle sehen, was gezogen wird.</p>
      )}
      {v.over ? (
        <div className="result-big">{v.endReason === 'kings' ? 'Der vierte König – Runde vorbei!' : 'Stapel leer – Runde vorbei!'}</div>
      ) : (
        <button className="btn huge primary" disabled={!canAct(p)} onClick={() => p.act({ type: 'draw' })}>
          {canAct(p) ? 'Karte ziehen' : `${p.names[v.turn]} zieht …`}
        </button>
      )}
    </div>
  );
}
