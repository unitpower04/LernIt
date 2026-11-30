import { useEffect, useState } from 'react';
import { scoreSelection, type ZtView } from '../../shared/games/zehntausend';
import { Die } from '../art';
import { Scores } from '../ui';
import { canAct, you, type GameProps } from './types';

const fmt = (n: number) => n.toLocaleString('de-DE');

export function Zehntausend(p: GameProps<ZtView>) {
  const { v } = p;
  const act = canAct(p);
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => setSel([]), [v.rolls, v.turn]);
  const selPts = sel.length ? scoreSelection(sel.map((i) => v.dice[i])) : null;
  const total = v.turnPoints + (selPts ?? 0);
  const toggle = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  return (
    <div className="stage">
      <Scores names={v.names} active={v.phase === 'over' ? null : v.turn} me={p.mode === 'online' ? p.seat : null} values={v.scores.map(fmt)} />
      <div className="chip">Ziel: {fmt(v.config.target)} Punkte · sichern ab {v.config.minBank}</div>
      {v.finalBy !== null && v.phase !== 'over' && <div className="banner">Schlussrunde! {v.names[v.finalBy]} hat {fmt(v.config.target)} erreicht – alle anderen haben noch einen Zug.</div>}
      {v.last && v.phase !== 'over' && (
        <div className={`banner ${v.last.kind === 'bust' ? 'bad' : 'good'}`} data-testid="zt-last">
          {v.last.kind === 'bust' ? `Fehlwurf bei ${you(p, v.last.seat)}: ${v.last.dice.join(' ')} – ${fmt(v.last.points)} Zugpunkte verloren.` : `${you(p, v.last.seat)} ${p.mode === 'online' && p.seat === v.last.seat ? 'sicherst' : 'sichert'} ${fmt(v.last.points)} Punkte.`}
        </div>
      )}
      {v.phase !== 'over' && (
        <>
          <div className="row center" style={{ gap: 24 }}>
            <div className="stack center"><span className="muted">Zugpunkte</span><span className="h2" data-testid="zt-turn">{fmt(v.turnPoints)}</span></div>
            <div className="stack center"><span className="muted">mit Auswahl</span><span className="h2">{selPts === null && sel.length ? '—' : fmt(total)}</span></div>
          </div>
          {v.setAside.length > 0 && (
            <div className="stack center"><span className="muted" style={{ fontSize: 14, fontWeight: 800 }}>Liegen geblieben</span>
              <div className="dice">{v.setAside.map((d, i) => <Die key={i} n={d} size={40} />)}</div></div>
          )}
          <div className="dice" style={{ minHeight: 100, paddingBottom: 18 }}>
            {v.phase === 'start' ? Array.from({ length: 6 }, (_, i) => <Die key={i} n={null} hidden size={68} />)
              : v.dice.map((d, i) => (
                <div key={`${v.rolls}-${i}`} style={{ position: 'relative' }}>
                  <Die n={d} size={68} rollKey={`${v.rolls}-${i}`} held={sel.includes(i)} onClick={act ? () => toggle(i) : undefined} />
                  {sel.includes(i) && <span className="held-label">gewählt</span>}
                </div>
              ))}
          </div>
          {act ? (
            v.phase === 'start' ? (
              <button className="btn huge primary" onClick={() => p.act({ type: 'roll' })}>Würfeln</button>
            ) : (
              <div className="stack center" style={{ width: '100%' }}>
                <p className="muted" style={{ margin: 0 }}>{sel.length === 0 ? 'Tippe wertende Würfel an (Einsen, Fünfen, Kombinationen).' : selPts === null ? 'Diese Auswahl wertet nicht.' : `Auswahl: ${fmt(selPts)} Punkte`}</p>
                <div className="row center">
                  <button className="btn huge primary" style={{ width: 260 }} disabled={selPts === null} onClick={() => p.act({ type: 'roll', keep: sel })}>
                    Weiterwürfeln ({sel.length === v.dice.length ? 6 : v.dice.length - sel.length})
                  </button>
                  <button className="btn huge good" style={{ width: 260 }} disabled={selPts === null || total < v.config.minBank} onClick={() => p.act({ type: 'bank', keep: sel })}>
                    Sichern {selPts !== null ? fmt(total) : ''}
                  </button>
                </div>
              </div>
            )
          ) : <p className="muted">{v.names[v.turn]} ist am Zug …</p>}
        </>
      )}
      {v.phase === 'over' && (
        <div className="stack center">
          <div className="result-big">{v.winners.map((w) => v.names[w]).join(' & ')} {v.winners.length > 1 ? 'gewinnen' : 'gewinnt'}!</div>
          <p style={{ fontWeight: 800 }}>mit {fmt(Math.max(...v.scores))} Punkten</p>
        </div>
      )}
    </div>
  );
}
