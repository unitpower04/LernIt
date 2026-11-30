import { QUESTIONS, PYRAMID_ROWS, type BusView } from '../../shared/games/busfahrer';
import { SUITS, SUIT_NAME, SUIT_SYMBOL } from '../../shared/cards';
import { PlayingCard } from '../art';
import { Scores } from '../ui';
import { canAct, you, type GameProps } from './types';

const PHASE_INFO: Record<string, string> = {
  questions: 'Phase 1: Beantworte die Frage zu deiner nächsten Karte – jeder Fehlversuch gibt einen Punkt.',
  pyramid: 'Phase 2: Pyramidenkarten aufdecken – wer den Wert auf der Hand hat, verteilt Punkte.',
  give: 'Phase 2: Wähle, wer die Punkte für deinen Treffer bekommt.',
  finale: 'Finale: Der Busfahrer rät bei jeder Karte „höher“ oder „tiefer“ bis zum Ende der Reihe.',
  done: 'Runde vorbei – wenig Punkte sind gut.',
};

export function Busfahrer(p: GameProps<BusView>) {
  const { v } = p;
  const act = canAct(p);
  const guessBtns: Record<number, { g: string; label: string }[]> = {
    0: [{ g: 'red', label: 'Rot' }, { g: 'black', label: 'Schwarz' }],
    1: [{ g: 'higher', label: 'Höher' }, { g: 'lower', label: 'Tiefer' }],
    2: [{ g: 'inside', label: 'Innerhalb' }, { g: 'outside', label: 'Außerhalb' }],
    3: SUITS.map((s) => ({ g: s, label: `${SUIT_SYMBOL[s]} ${SUIT_NAME[s]}` })),
  };
  const lg = v.lastGuess;
  return (
    <div className="stage">
      <p className="banner" style={{ fontWeight: 700 }}>{PHASE_INFO[v.phase]}</p>
      <Scores names={v.names} active={p.status.actor} me={p.mode === 'online' ? p.seat : null}
        render={(i) => <><b>{v.points[i]}</b><span className="muted" style={{ fontSize: 13 }}>Punkte · {v.handCounts[i]} Karten</span></>} />

      {v.phase === 'questions' && (
        <>
          {lg && !v.ack && lg.seat !== p.seat && (
            <div className={`banner ${lg.correct ? 'good' : 'bad'}`}>{you(p, lg.seat)} lag {lg.correct ? 'richtig' : 'falsch (+1 Punkt)'}.</div>
          )}
          {lg && !v.ack && lg.seat === p.seat && p.mode === 'online' && lg.card && (
            <div className={`banner ${lg.correct ? 'good' : 'bad'}`}>Deine Karte: {SUIT_SYMBOL[lg.card.s]} – {lg.correct ? 'richtig!' : 'falsch, +1 Punkt.'}</div>
          )}
          {v.myHand && (
            <div className="stack center">
              <div className="muted" style={{ fontWeight: 800 }}>{p.mode === 'local' ? `Karten von ${v.names[p.seat!]}` : 'Deine Karten (nur du siehst sie)'}</div>
              <div className="hand">
                {[0, 1, 2, 3].map((i) => <PlayingCard key={i} card={v.myHand![i] ?? null} w={74} flipKey={`h${i}${v.myHand![i]?.r}`} />)}
              </div>
            </div>
          )}
          {v.ack && lg ? (
            <div className="stack center">
              <div className={`result-big`} style={{ color: lg.correct ? 'var(--good)' : 'var(--bad)' }}>{lg.correct ? 'Richtig!' : 'Falsch – 1 Punkt'}</div>
              <button className="btn huge primary" disabled={!act} onClick={() => p.act({ type: 'ack' })}>Weiter</button>
            </div>
          ) : (
            <div className="stack center">
              <div className="h2">{QUESTIONS[v.q].title}</div>
              <div className="muted">{QUESTIONS[v.q].help}</div>
              {act ? (
                <div className="grid-btns" style={{ maxWidth: 560 }}>
                  {guessBtns[v.q].map((b) => <button key={b.g} className="btn primary" style={{ minHeight: 64, fontSize: 20 }} onClick={() => p.act({ type: 'guess', guess: b.g })}>{b.label}</button>)}
                </div>
              ) : <p className="muted">{v.names[v.qSeat]} ist dran.</p>}
            </div>
          )}
        </>
      )}

      {(v.phase === 'pyramid' || v.phase === 'give') && (
        <>
          <div className="pyramid" aria-label="Pyramide">
            {[3, 2, 1, 0].map((row) => {
              const start = [0, 4, 7, 9][row];
              return (
                <div className="prow" key={row}>
                  <span className="plabel">Reihe {row + 1}: {row + 1} P</span>
                  {Array.from({ length: PYRAMID_ROWS[row] }, (_, k) => start + k).map((i) => <PlayingCard key={i} card={v.pyramid[i]} back={!v.pyramid[i]} w={62} flipKey={i} />)}
                  <span className="plabel" />
                </div>
              );
            })}
          </div>
          {v.log.length > 0 && <div className="banner">{v.log[v.log.length - 1]}</div>}
          {v.phase === 'pyramid' ? (
            <button className="btn huge primary" disabled={!act} onClick={() => p.act({ type: 'flip' })}>{act ? 'Nächste Karte aufdecken' : `${p.names[p.status.actor!]} deckt auf …`}</button>
          ) : (
            <div className="stack center">
              <div className="h2">{act ? `Du verteilst ${v.gives[0].amount} Punkt(e)` : `${v.names[v.gives[0].from]} verteilt ${v.gives[0].amount} Punkt(e)`}</div>
              {act && (
                <div className="grid-btns">
                  {v.names.map((n, i) => i !== v.gives[0].from && <button key={i} className="btn primary" onClick={() => p.act({ type: 'give', to: i })}>an {n}</button>)}
                </div>
              )}
            </div>
          )}
          {p.mode === 'online' && v.myHand && v.myHand.length > 0 && (
            <div className="stack center"><div className="muted" style={{ fontWeight: 800 }}>Deine restlichen Karten</div><div className="hand">{v.myHand.map((c, i) => <PlayingCard key={i} card={c} w={56} />)}</div></div>
          )}
        </>
      )}

      {(v.phase === 'finale' || (v.phase === 'done' && v.finale.result)) && (
        <>
          <div className="h2 center">{v.driver !== null ? `${you(p, v.driver)} ${p.mode === 'online' && p.seat === v.driver ? 'fährst' : 'fährt'} den Bus` : ''}</div>
          <div className="muted center">{v.driverReason}. Versuch {v.finale.attempt} von {v.config.finaleMaxAttempts}.</div>
          <div className="hand">{v.finale.row.map((c, i) => <PlayingCard key={i} card={c} back={!c} w={78} flipKey={`${v.finale.attempt}-${i}-${c?.r}`} />)}</div>
          {v.finale.lastWrong && v.phase === 'finale' && <div className="banner bad">Daneben – 1 Punkt, die Reihe startet neu.</div>}
          {v.phase === 'finale' && (act ? (
            <div className="row center">
              <button className="btn huge primary" style={{ width: 200 }} onClick={() => p.act({ type: 'finale', guess: 'higher' })}>Höher</button>
              <button className="btn huge pink" style={{ width: 200 }} onClick={() => p.act({ type: 'finale', guess: 'lower' })}>Tiefer</button>
            </div>
          ) : <p className="muted">Daumen drücken!</p>)}
        </>
      )}

      {v.phase === 'done' && (
        <div className="stack center">
          <div className="result-big">{v.finale.result === 'won' ? 'Bus sicher geparkt!' : 'Finale vorbei!'}</div>
          <p style={{ fontWeight: 800 }}>Wenigste Punkte: {v.names.filter((_, i) => v.points[i] === Math.min(...v.points)).join(', ')}</p>
        </div>
      )}
    </div>
  );
}
