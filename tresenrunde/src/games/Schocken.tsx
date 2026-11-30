import { useEffect, useState } from 'react';
import { evaluate, type SchockView } from '../../shared/games/schocken';
import { Die } from '../art';
import { Scores } from '../ui';
import { canAct, you, type GameProps } from './types';

const Deckel = ({ n }: { n: number }) => <span className="deckel" aria-label={`${n} Deckel`}>{Array.from({ length: n }, (_, i) => <i key={i} />)}{n === 0 && <span className="muted">0</span>}</span>;

export function Schocken(p: GameProps<SchockView>) {
  const { v } = p;
  const act = canAct(p);
  const [hold, setHold] = useState<number[]>([]);
  useEffect(() => setHold([]), [v.idx, v.roundNo, v.throws]);
  const cur = v.order[v.idx];
  const max = v.limit ?? 3;
  const ev = v.dice.length ? evaluate(v.dice) : null;
  const passPhase = v.pool === 0;
  return (
    <div className="stage">
      <Scores names={v.names} active={v.phase === 'over' ? null : cur} me={p.mode === 'online' ? p.seat : null}
        render={(i) => <><Deckel n={v.deckel[i]} />{passPhase && v.deckel[i] === 0 && v.phase !== 'over' && <span className="chip">raus</span>}</>} />
      <div className="row center">
        <span className="chip">Mitte: {v.pool} Deckel</span>
        <span className="chip">Runde {v.roundNo}</span>
        <span className="chip">{v.limit === null ? 'Eröffner: bis zu 3 Würfe' : `Höchstens ${v.limit} Wurf/Würfe (vom Eröffner)`}</span>
      </div>
      {v.lastRound && <div className="banner" data-testid="sk-last">{v.lastRound.text}</div>}
      {v.phase === 'play' && (
        <>
          <div className="h2 center">{you(p, cur)} {p.mode === 'online' && p.seat === cur ? 'bist' : 'ist'} dran · Wurf {v.throws}/{max}</div>
          <div className="dice" style={{ minHeight: 100, paddingBottom: 18 }}>
            {v.dice.length === 0 ? [0, 1, 2].map((i) => <Die key={i} n={null} hidden size={76} />)
              : v.dice.map((d, i) => (
                <div key={i} style={{ position: 'relative' }}>
                  <Die n={d} size={76} rollKey={hold.includes(i) ? undefined : `${v.throws}-${i}`} held={hold.includes(i)}
                    onClick={act && v.throws < max ? () => setHold((h) => (h.includes(i) ? h.filter((x) => x !== i) : [...h, i])) : undefined} />
                  {hold.includes(i) && <span className="held-label">liegt</span>}
                </div>
              ))}
          </div>
          {ev && <div className="h2" style={{ color: 'var(--accent)' }}>{ev.label}</div>}
          {act ? (
            <div className="row center">
              <button className="btn huge primary" style={{ width: 260 }} disabled={v.throws >= max || hold.length >= 3} onClick={() => p.act({ type: 'roll', hold: v.throws === 0 ? [] : hold })}>
                {v.throws === 0 ? 'Würfeln' : hold.length ? `${3 - hold.length} neu würfeln` : 'Alle neu würfeln'}
              </button>
              {v.throws > 0 && <button className="btn huge good" style={{ width: 260 }} onClick={() => p.act({ type: 'stand' })}>Stehen lassen</button>}
            </div>
          ) : <p className="muted">{v.names[cur]} würfelt …</p>}
          {v.throws > 0 && act && <p className="muted" style={{ margin: 0 }}>Tippe Würfel an, um sie liegen zu lassen.</p>}
          {v.results.length > 0 && (
            <div className="panel" style={{ width: '100%', maxWidth: 560 }}>
              <div className="h3">Diese Runde</div>
              <table className="tbl"><tbody>
                {v.results.map((r) => <tr key={r.seat}><td>{v.names[r.seat]}</td><td><b>{r.label}</b></td><td className="muted">{r.dice.join('-')} · {r.throws} Wurf</td></tr>)}
              </tbody></table>
            </div>
          )}
        </>
      )}
      {v.phase === 'over' && (
        <div className="stack center">
          <div className="result-big">{v.names[v.loser!]} hat alle {v.config.deckel} Deckel – verloren!</div>
          <p style={{ fontWeight: 800 }}>Alle anderen haben gewonnen.</p>
        </div>
      )}
      <details className="panel" style={{ maxWidth: 640, width: '100%' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 800 }}>Rangfolge &amp; Deckel</summary>
        <ul style={{ margin: '8px 0 0' }}>
          <li><b>Schock aus</b> (1-1-1): alle Deckel</li>
          <li><b>Schock 6 … 2</b> (1-1-X): X Deckel</li>
          <li><b>General</b> (drei gleiche): 3 Deckel</li>
          <li><b>Straße</b> (z. B. 3-4-5): 2 Deckel</li>
          <li><b>Zahl</b> (z. B. 6-4-2 = 642): 1 Deckel</li>
          <li>Gleichstand: weniger Würfe gewinnt, dann wer früher geworfen hat.</li>
        </ul>
      </details>
    </div>
  );
}
