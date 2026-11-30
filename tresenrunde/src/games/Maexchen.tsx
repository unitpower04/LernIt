import { ALL_VALUES, rankOf, throwValue, valueName, type MaexView } from '../../shared/games/maexchen';
import { Die } from '../art';
import { Scores } from '../ui';
import { canAct, you, type GameProps } from './types';

export function Maexchen(p: GameProps<MaexView>) {
  const { v } = p;
  const act = canAct(p);
  const hearts = (i: number) => <b aria-label={`${v.lives[i]} Leben`}>{'♥'.repeat(v.lives[i]) || '✕'}</b>;
  const truth = v.myRoll ? throwValue(v.myRoll[0], v.myRoll[1]) : null;
  const allowed = ALL_VALUES.filter((x) => v.minPrev === null || rankOf(x) > rankOf(v.minPrev));
  return (
    <div className="stage">
      <Scores names={v.names} active={p.status.actor} me={p.mode === 'online' ? p.seat : null} render={hearts} />
      {v.minPrev !== null && v.phase !== 'revealed' && <div className="chip">Mindestansage: höher als {valueName(v.minPrev)}</div>}

      {v.phase === 'roll' && (
        <div className="stack center">
          <div className="dice"><Die n={null} hidden size={84} /><Die n={null} hidden size={84} /></div>
          <p className="muted">Würfle verdeckt. Nur du siehst gleich deinen Wurf.</p>
          <button className="btn huge primary" disabled={!act} onClick={() => p.act({ type: 'roll' })}>{act ? 'Verdeckt würfeln' : `${v.names[v.turn]} würfelt …`}</button>
        </div>
      )}

      {v.phase === 'announce' && (
        v.myRoll ? (
          <div className="stack center" data-testid="maex-private">
            <div className="muted" style={{ fontWeight: 800 }}>Dein Wurf – geheim!</div>
            <div className="dice"><Die n={v.myRoll[0]} size={84} rollKey="a" /><Die n={v.myRoll[1]} size={84} rollKey="b" /></div>
            <div className="h2">= {valueName(truth!)}</div>
            <p className="muted">Sag einen Wert an. Er muss {v.minPrev !== null ? `höher als ${valueName(v.minPrev)}` : 'nur gültig'} sein – flunkern erlaubt.</p>
            <div className="grid-btns" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))' }}>
              {allowed.map((x) => (
                <button key={x} className={`btn${x === truth ? ' primary' : ''}`} disabled={!act} onClick={() => p.act({ type: 'announce', value: x })} aria-label={`${valueName(x)} ansagen${x === truth ? ' (Wahrheit)' : ''}`}>
                  {x === 21 ? 'Mäxchen' : x}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="stack center">
            <div className="dice"><Die n={null} hidden size={84} /><Die n={null} hidden size={84} /></div>
            <p className="h2">{v.names[v.turn]} schaut heimlich und sagt gleich an …</p>
          </div>
        )
      )}

      {v.phase === 'decide' && (
        <div className="stack center">
          <div className="muted" style={{ fontWeight: 800 }}>{you(p, v.turn)} {p.mode === 'online' && p.seat === v.turn ? 'hast' : 'hat'} angesagt:</div>
          <div className="result-big">{valueName(v.announced!)}</div>
          <div className="dice"><Die n={null} hidden size={70} /><Die n={null} hidden size={70} /></div>
          {act ? (
            <div className="row center">
              <button className="btn huge good" style={{ width: 220 }} onClick={() => p.act({ type: 'believe' })}>{v.announced === 21 ? 'Glauben (−1 Leben)' : 'Glauben'}</button>
              <button className="btn huge bad" style={{ width: 220 }} onClick={() => p.act({ type: 'reveal' })}>Aufdecken</button>
            </div>
          ) : <p className="muted">{v.names[v.decider!]} entscheidet: glauben oder aufdecken?</p>}
        </div>
      )}

      {(v.phase === 'revealed' || v.phase === 'over') && v.reveal && (
        <div className="stack center">
          {v.reveal.dice ? (
            <>
              <div className="muted" style={{ fontWeight: 800 }}>Angesagt: {valueName(v.reveal.announced)} – aufgedeckt:</div>
              <div className="dice"><Die n={v.reveal.dice[0]} size={84} rollKey="r1" /><Die n={v.reveal.dice[1]} size={84} rollKey="r2" /></div>
              <div className="h2">{valueName(v.reveal.value!)}</div>
            </>
          ) : <div className="h2">{v.names[v.reveal.revealer]} glaubt das Mäxchen.</div>}
          <div className="banner bad">{you(p, v.reveal.loser)} {p.mode === 'online' && p.seat === v.reveal.loser ? 'verlierst' : 'verliert'} {v.reveal.lost} Leben.</div>
          {v.phase === 'revealed' && (
            <button className="btn huge primary" disabled={!act} onClick={() => p.act({ type: 'continue' })}>{act ? 'Neue Runde beginnen' : `${v.names[v.turn]} beginnt die nächste Runde …`}</button>
          )}
        </div>
      )}
      {v.phase === 'over' && <div className="result-big">{v.names[v.loser!]} hat keine Leben mehr – Spiel vorbei!</div>}

      <details className="panel" style={{ maxWidth: 640, width: '100%' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 800 }}>Rangfolge (niedrig → hoch)</summary>
        <div className="rank-list" style={{ marginTop: 10 }}>{ALL_VALUES.map((x) => <span key={x} className={x === 21 || x % 11 === 0 ? 'hot' : ''}>{x === 21 ? 'Mäxchen' : x}</span>)}</div>
      </details>
    </div>
  );
}
