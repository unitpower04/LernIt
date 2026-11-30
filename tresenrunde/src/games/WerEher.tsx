import { useEffect, useState } from 'react';
import type { WerEherView } from '../../shared/games/wereher';
import type { GameProps } from './types';

export function WerEher(p: GameProps<WerEherView>) {
  const { v } = p;
  const [picked, setPicked] = useState<number[]>([]);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => { setPicked([]); setCount(null); }, [v.question]);
  useEffect(() => {
    if (count === null || count <= 0) return;
    const t = setTimeout(() => setCount(count - 1), 700);
    return () => clearTimeout(t);
  }, [count]);

  if (v.phase === 'over') {
    const max = Math.max(...v.titles);
    return (
      <div className="stage">
        <div className="result-big">Titelwertung</div>
        <div className="bars">
          {v.names.map((n, i) => <div key={i} className={`bar${v.titles[i] === max && max > 0 ? ' win' : ''}`}><span>{n}</span><div className="fill" style={{ width: `${(v.titles[i] / Math.max(1, max)) * 100}%` }} /><b>{v.titles[i]}</b></div>)}
        </div>
        {v.history.length > 0 && (
          <div className="panel" style={{ maxWidth: 680, width: '100%' }}>
            {v.history.map((h, i) => <div key={i} style={{ padding: '4px 0' }}><b>{v.names[h.chosen]}</b> – <span className="muted">{h.question}</span></div>)}
          </div>
        )}
      </div>
    );
  }
  const voted = v.voted.filter(Boolean).length;
  const r = v.result;
  return (
    <div className="stage">
      <div className="chip">Frage {v.round + (v.phase === 'vote' ? 1 : 0)} von {v.config.rounds}</div>
      <div className="statement" style={{ ['--c' as any]: '#1a9fb0' }} data-testid="question">{v.question}</div>
      {v.phase === 'vote' && v.mode === 'local' && (
        <>
          {count === null ? (
            <button className="btn huge primary" onClick={() => setCount(3)}>3 – 2 – 1 – zeigen!</button>
          ) : count > 0 ? (
            <div className="result-big" aria-live="polite">{count}</div>
          ) : (
            <div className="result-big" aria-live="polite">Zeigt jetzt!</div>
          )}
          <p className="muted center">Wer hat die meisten Finger abbekommen? Bei Gleichstand mehrere antippen.</p>
          <div className="grid-btns">
            {v.names.map((n, i) => (
              <button key={i} className={`btn${picked.includes(i) ? ' primary sel' : ''}`} aria-pressed={picked.includes(i)} onClick={() => setPicked((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}>{n}</button>
            ))}
          </div>
          <div className="row center">
            <button className="btn huge good" style={{ width: 280 }} disabled={!picked.length || p.busy} onClick={() => p.act({ type: 'result', targets: picked })}>Ergebnis eintragen</button>
            <button className="btn ghost" disabled={p.busy} onClick={() => p.act({ type: 'skip' })}>Frage überspringen</button>
          </div>
        </>
      )}
      {v.phase === 'vote' && v.mode === 'online' && (
        <>
          {p.seat !== null && (
            <>
              <p className="h3">Auf wen zeigst du?</p>
              <div className="grid-btns">
                {v.names.map((n, i) => (
                  <button key={i} className={`btn${v.myVote === i ? ' primary sel' : ''}`} disabled={p.busy} onClick={() => p.act({ type: 'vote', target: i })}>{n}{i === p.seat ? ' (ich)' : ''}</button>
                ))}
              </div>
            </>
          )}
          <p className="muted" data-testid="vote-count">{voted} von {v.names.length} haben abgestimmt.</p>
          {p.isHost && (
            <div className="row center">
              <button className="btn" disabled={p.busy || voted === 0} onClick={() => p.act({ type: 'close' })}>Jetzt auswerten</button>
              <button className="btn ghost" disabled={p.busy} onClick={() => p.act({ type: 'skip' })}>Frage überspringen</button>
            </div>
          )}
        </>
      )}
      {v.phase === 'result' && r && (
        <>
          {v.mode === 'online' && (
            <div className="bars" data-testid="we-result">
              {v.names.map((n, i) => <div key={i} className={`bar${i === r.chosen ? ' win' : ''}`}><span>{n}</span><div className="fill" style={{ width: `${(r.counts[i] / Math.max(1, ...r.counts)) * 100}%` }} /><b>{r.counts[i]}</b></div>)}
            </div>
          )}
          {r.byLot && <div className="banner">Gleichstand zwischen {r.tied.map((i) => v.names[i]).join(', ')} – das Los zieht …</div>}
          <div className="result-big">{v.names[r.chosen]}!</div>
          {p.isHost ? <button className="btn huge primary" disabled={p.busy} onClick={() => p.act({ type: 'next' })}>Nächste Frage</button> : <p className="muted">Der Host schaltet weiter …</p>}
        </>
      )}
      {p.isHost && <button className="btn small ghost" onClick={() => p.act({ type: 'end' })}>Runde beenden</button>}
    </div>
  );
}
