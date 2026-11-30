import type { NochNieView } from '../../shared/games/nochnie';
import type { GameProps } from './types';

export function NochNie(p: GameProps<NochNieView>) {
  const { v } = p;
  const voted = v.voted.filter(Boolean).length;
  if (v.phase === 'over') {
    return (
      <div className="stage">
        <div className="result-big">Runde vorbei!</div>
        <p style={{ fontWeight: 800 }}>{v.round} Aussagen gespielt{v.skipped ? `, ${v.skipped} übersprungen` : ''}.</p>
        {v.mode === 'online' && <p className="muted">Insgesamt {v.totals.yes}× „Hab ich schon“, {v.totals.no}× „Noch nie“, {v.totals.pass}× ausgesetzt.</p>}
      </div>
    );
  }
  return (
    <div className="stage">
      <div className="chip">Aussage {v.round + 1} von {v.config.rounds}</div>
      <div className="statement" style={{ ['--c' as any]: v.current?.cat === 'peinlich' ? '#c43d8c' : '#e94fae' }} data-testid="statement">
        <small>{v.current?.cat === 'peinlich' ? 'Peinlich' : 'Locker'}</small>
        Ich hab noch nie {v.current?.text}
      </div>
      {v.mode === 'local' ? (
        <>
          <p className="muted center" style={{ maxWidth: 560 }}>Lest die Aussage vor. Wer es schon getan hat, hebt die Hand – oder notiert einen Punkt.</p>
          <div className="row center">
            <button className="btn huge primary" style={{ width: 260 }} disabled={p.busy} onClick={() => p.act({ type: 'next' })}>Nächste Aussage</button>
            <button className="btn huge ghost" style={{ width: 220 }} disabled={p.busy} onClick={() => p.act({ type: 'skip' })}>Überspringen</button>
          </div>
          <button className="btn small ghost" onClick={() => p.act({ type: 'end' })}>Runde beenden</button>
        </>
      ) : v.phase === 'vote' ? (
        <>
          {p.seat !== null && (
            <div className="row center">
              <button className={`btn huge good${v.myVote === 'yes' ? ' sel' : ''}`} style={{ width: 220 }} disabled={p.busy} onClick={() => p.act({ type: 'vote', vote: 'yes' })}>Hab ich schon</button>
              <button className={`btn huge primary${v.myVote === 'no' ? ' sel' : ''}`} style={{ width: 220 }} disabled={p.busy} onClick={() => p.act({ type: 'vote', vote: 'no' })}>Noch nie</button>
              <button className={`btn huge ghost${v.myVote === 'pass' ? ' sel' : ''}`} style={{ width: 180 }} disabled={p.busy} onClick={() => p.act({ type: 'vote', vote: 'pass' })}>Aussetzen</button>
            </div>
          )}
          {v.myVote && <div className="chip">Deine Antwort ist abgegeben (nur für dich sichtbar). Ändern geht bis zur Auswertung.</div>}
          <p className="muted" data-testid="vote-count">{voted} von {v.names.length} haben geantwortet.</p>
          {p.isHost && (
            <div className="row center">
              <button className="btn" disabled={p.busy} onClick={() => p.act({ type: 'close' })}>Jetzt auswerten</button>
              <button className="btn ghost" disabled={p.busy} onClick={() => p.act({ type: 'skip' })}>Aussage überspringen</button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="bars" data-testid="nn-result">
            {([['yes', 'Hab ich schon'], ['no', 'Noch nie'], ['pass', 'Ausgesetzt']] as const).map(([k, label]) => (
              <div className="bar" key={k}><span>{label}</span><div className="fill" style={{ width: `${(v.result![k] / Math.max(1, v.names.length)) * 100}%` }} /><b>{v.result![k]}</b></div>
            ))}
          </div>
          <p className="muted">Nur die Gesamtzahl wird gezeigt – wer was gesagt hat, bleibt geheim.</p>
          {p.isHost ? <button className="btn huge primary" disabled={p.busy} onClick={() => p.act({ type: 'next' })}>Nächste Aussage</button> : <p className="muted">Der Host schaltet weiter …</p>}
        </>
      )}
      {p.mode === 'online' && p.isHost && <button className="btn small ghost" onClick={() => p.act({ type: 'end' })}>Runde beenden</button>}
    </div>
  );
}
