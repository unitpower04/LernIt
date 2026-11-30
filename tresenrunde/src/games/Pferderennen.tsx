import { useEffect, useState } from 'react';
import type { PferdeView } from '../../shared/games/pferderennen';
import { SUITS, SUIT_NAME, SUIT_SYMBOL, type Suit } from '../../shared/cards';
import { HorseHead, PlayingCard } from '../art';
import { canAct, type GameProps } from './types';

const HORSE_COLOR: Record<Suit, string> = { H: '#ff6b7a', D: '#ffb347', S: '#9aa6ff', C: '#6fe0a0' };

export function Horse({ suit }: { suit: Suit }) {
  return <svg viewBox="40 30 140 145" aria-hidden="true"><HorseHead fill={HORSE_COLOR[suit]} /></svg>;
}

export function Pferderennen(p: GameProps<PferdeView>) {
  const { v } = p;
  const [bump, setBump] = useState<Suit | null>(null);
  useEffect(() => { if (v.events[0]) { setBump(v.events[0].suit); const t = setTimeout(() => setBump(null), 600); return () => clearTimeout(t); } }, [v.step]);
  const n = v.config.trackLength;
  const backers = (s: Suit) => v.names.filter((_, i) => v.picks[i] === s);

  if (v.phase === 'pick') {
    const chooser = p.mode === 'local' ? p.status.actor : p.seat;
    return (
      <div className="stage">
        <p className="h2 center">{p.mode === 'local' ? `${v.names[chooser!]}, auf welches Pferd setzt du?` : 'Auf welches Pferd setzt du?'}</p>
        <div className="grid-btns" style={{ maxWidth: 640 }}>
          {SUITS.map((s) => (
            <button key={s} className={`btn${chooser !== null && v.picks[chooser] === s ? ' sel primary' : ''}`} style={{ minHeight: 110, flexDirection: 'column' }}
              disabled={p.busy || chooser === null} onClick={() => p.act({ type: 'pick', suit: s })}>
              <span style={{ width: 56, height: 56 }}><Horse suit={s} /></span>
              <span>{SUIT_SYMBOL[s]} {SUIT_NAME[s]}</span>
            </button>
          ))}
        </div>
        <div className="stack" style={{ width: '100%', maxWidth: 640 }}>
          {v.names.map((nm, i) => (
            <div key={i} className="pl"><span className="n">{nm}</span>{v.picks[i] ? <span className="chip">{SUIT_SYMBOL[v.picks[i]!]} {SUIT_NAME[v.picks[i]!]}</span> : <span className="muted">wählt noch …</span>}</div>
          ))}
        </div>
        <p className="muted">Mehrere dürfen dasselbe Pferd wählen. Es gibt keine Einsätze.</p>
      </div>
    );
  }
  const last = v.events[0]?.card ?? null;
  return (
    <div className="stage">
      <div className="track" style={{ ['--n' as any]: n }}>
        {v.config.hurdles && (
          <div className="hurdles" aria-label="Hürdenkarten">
            <span className="muted" style={{ fontSize: 12, fontWeight: 800 }}>Hürden</span>
            <div className="cells" style={{ marginRight: 12 }}>
              {v.hurdles.map((h, i) => (
                <div className="cell" key={i}>
                  <span className={`hurdle${h ? ' open' : ''}${h && (h.s === 'H' || h.s === 'D') ? ' red' : ''}`} aria-label={h ? `Hürde ${i + 1}: ${SUIT_NAME[h.s]}` : `Hürde ${i + 1}: verdeckt`}>
                    {h ? SUIT_SYMBOL[h.s] : i + 1}
                  </span>
                </div>
              ))}
              <div />
            </div>
          </div>
        )}
        {SUITS.map((s) => (
          <div className="lane" key={s}>
            <div className={`suit${s === 'H' || s === 'D' ? ' red' : ''}`} aria-hidden="true">{SUIT_SYMBOL[s]}</div>
            <div className="road" role="img" aria-label={`${SUIT_NAME[s]}: Feld ${v.pos[s]} von ${n}`}>
              <div className="goal" />
              <div className={`horse${bump === s ? ' bump' : ''}`} style={{ ['--p' as any]: Math.min(1, v.pos[s] / n) }}><Horse suit={s} /></div>
            </div>
          </div>
        ))}
      </div>
      <div className="row center" style={{ gap: 18 }}>
        <PlayingCard card={last} back={!last} w={96} flipKey={v.step} />
        <div className="stack" style={{ maxWidth: 360 }}>
          {v.events.map((e, i) => (
            <div key={i} className={`banner${e.kind === 'back' ? ' bad' : ''}`}>
              {e.kind === 'move' ? `${SUIT_SYMBOL[e.suit]} ${SUIT_NAME[e.suit]} läuft ein Feld vor!` : `Hürde: ${SUIT_SYMBOL[e.suit]} ${SUIT_NAME[e.suit]} muss ein Feld zurück!`}
            </div>
          ))}
          {!v.events.length && <p className="muted">Deckt reihum Karten auf. Die Farbe bestimmt, welches Pferd läuft.</p>}
        </div>
      </div>
      {v.phase === 'done' ? (
        <div className="stack center">
          <div className="result-big">{SUIT_SYMBOL[v.winner!]} {SUIT_NAME[v.winner!]} gewinnt!</div>
          <p style={{ fontWeight: 800 }}>{backers(v.winner!).length ? `Gesetzt hatten: ${backers(v.winner!).join(', ')}` : 'Niemand hatte auf dieses Pferd gesetzt.'}</p>
        </div>
      ) : (
        <button className="btn huge primary" disabled={!canAct(p)} onClick={() => p.act({ type: 'draw' })}>
          {canAct(p) ? 'Karte aufdecken' : `${v.names[v.turn]} deckt auf …`}
        </button>
      )}
      <div className="scores">{SUITS.map((s) => <span key={s} className="chip">{SUIT_SYMBOL[s]} {backers(s).join(', ') || '–'}</span>)}</div>
    </div>
  );
}
