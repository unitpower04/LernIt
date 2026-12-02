import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CAUSE_TEXT, NARRATOR, ROLE_INFO, type Role } from '../../shared/games/werwolf';
import { Avatar } from '../art';
import { store } from '../ui';
import { CaptainStar, RoleArt, ROLE_COLOR } from './werwolfArt';
import type { GameProps } from './types';

type V = Record<string, any>;

/* ---------- Sprachausgabe ---------- */
function speak(text: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    u.rate = 0.95;
    const de = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('de'));
    if (de) u.voice = de;
    synth.speak(u);
  } catch { /* keine Sprachausgabe verfügbar */ }
}

/* ---------- Bausteine ---------- */
export function RoleCard({ role, hidden, onToggle, extra }: { role: Role; hidden?: boolean; onToggle?: () => void; extra?: ReactNode }) {
  const info = ROLE_INFO[role];
  const [c1, c2] = ROLE_COLOR[role];
  if (hidden) {
    return (
      <button type="button" className="rolecard back" onClick={onToggle} data-testid="role-hidden">
        <span className="rc-moon" aria-hidden="true" />
        <span className="rc-q">?</span>
        <span className="rc-hint">Tippen, um deine Rolle zu sehen</span>
      </button>
    );
  }
  return (
    <div className="rolecard" style={{ background: `radial-gradient(circle at 50% 30%, ${c1}, ${c2})` }} data-testid="role-card" data-role={role}>
      <div className="rc-team">{info.team === 'werwolf' ? 'Team Werwolf' : 'Team Dorf'}</div>
      <div className="rc-art"><RoleArt role={role} size={150} /></div>
      <div className="rc-name">{info.name}</div>
      <div className="rc-short">{info.short}</div>
      <div className="rc-ability">{info.ability}</div>
      {extra}
      {onToggle && <button type="button" className="btn small ghost" style={{ marginTop: 10, color: '#fff', borderColor: 'rgba(255,255,255,0.5)' }} onClick={onToggle}>Verdecken</button>}
    </div>
  );
}

function Picker({ v, options, selected, onPick, disabled, mark }: { v: V; options: number[]; selected?: number[] | number | null; onPick: (i: number) => void; disabled?: boolean; mark?: (i: number) => ReactNode }) {
  const sel = Array.isArray(selected) ? selected : selected === null || selected === undefined ? [] : [selected];
  return (
    <div className="ww-picker">
      {options.map((i) => (
        <button key={i} type="button" className={`ww-pick${sel.includes(i) ? ' on' : ''}`} disabled={disabled} onClick={() => onPick(i)} aria-pressed={sel.includes(i)}>
          <Avatar name={v.names[i]} i={i} />
          <span>{v.names[i]}{i === v.mySeat ? ' (du)' : ''}</span>
          {mark?.(i)}
        </button>
      ))}
    </div>
  );
}

function Village({ v, compact }: { v: V; compact?: boolean }) {
  return (
    <div className={`ww-village${compact ? ' compact' : ''}`} aria-label="Dorf">
      {v.names.map((n: string, i: number) => {
        const r: Role | null = v.roles[i];
        const lover = v.lovers?.includes(i);
        return (
          <div key={i} className={`ww-vil${v.alive[i] ? '' : ' dead'}${i === v.mySeat ? ' me' : ''}`}>
            {r ? <span className="ww-mini" style={{ background: ROLE_COLOR[r][0] }}><RoleArt role={r} size={30} /></span> : <Avatar name={n} i={i} />}
            <span className="ww-n">{n}{i === v.mySeat ? ' (du)' : ''}</span>
            {v.captain === i && <CaptainStar />}
            {lover && <span aria-label="verliebt" title="verliebt">❤</span>}
            {r && <span className="ww-r">{ROLE_INFO[r].name}</span>}
            {!v.alive[i] && <span className="ww-r">†</span>}
          </div>
        );
      })}
    </div>
  );
}

const living = (v: V) => v.alive.map((a: boolean, i: number) => (a ? i : -1)).filter((i: number) => i >= 0);

/** Private Infos der eigenen Rolle (Liebe, Seherin, Hexe …). */
function Secrets({ v }: { v: V }) {
  const items: ReactNode[] = [];
  const me = v.mySeat;
  if (v.lovers && v.lovers.includes(me)) { const o = v.lovers[0] === me ? v.lovers[1] : v.lovers[0]; items.push(<li key="l">❤ Du bist verliebt in <b>{v.names[o]}</b>. Stirbt einer, stirbt auch der andere.</li>); }
  if (v.myRole === 'werwolf') items.push(<li key="w">Dein Rudel: <b>{v.names.filter((_: string, i: number) => v.roles[i] === 'werwolf').join(', ')}</b>{v.girlSpotted !== null ? <> · Das Kleine Mädchen ist <b>{v.names[v.girlSpotted]}</b>!</> : null}</li>);
  for (const e of v.seerLog ?? []) items.push(<li key={`s${e.night}`}>Nacht {e.night}: <b>{v.names[e.target]}</b> ist <b>{ROLE_INFO[e.role as Role].name}</b>.</li>);
  for (const e of v.girlLog ?? []) items.push(<li key={`g${e.night}`}>Nacht {e.night}: Du hast <b>{v.names[e.wolf]}</b> als Werwolf erkannt{e.spotted ? ' – und wurdest entdeckt!' : '.'}</li>);
  if (v.potions) items.push(<li key="p">Tränke: Heiltrank {v.potions.heal ? 'verfügbar' : 'verbraucht'}, Gifttrank {v.potions.poison ? 'verfügbar' : 'verbraucht'}.</li>);
  if (v.myRole === 'heiler' && v.lastProtect !== null) items.push(<li key="h">Letzte Nacht geschützt: {v.names[v.lastProtect]} (heute nicht erneut).</li>);
  if (!items.length) return null;
  return <ul className="ww-secrets">{items}</ul>;
}

function MyRole({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  if (!v.myRole) return null;
  return (
    <details className="panel ww-mine" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>Meine Rolle &amp; Geheimnisse {!v.alive[v.mySeat] && '(tot – Geistermodus)'}</summary>
      {open && <div className="stack center" style={{ marginTop: 10 }}><RoleCard role={v.myRole} /><Secrets v={v} /></div>}
    </details>
  );
}

/* ---------- Nachtaktionen ---------- */
function NightAction({ v, act, busy, asNarrator }: { v: V; act: (a: any) => void; busy: boolean; asNarrator: boolean }) {
  const step: string = v.step;
  const me = v.mySeat;
  const liv = living(v);
  const [pair, setPair] = useState<number[]>([]);
  const [poison, setPoison] = useState<number | null>(null);
  const [heal, setHeal] = useState(false);
  const role: Role | null = asNarrator ? null : v.myRole;
  const pass = step === 'pass1' || step === 'pass2';
  const show = (r: Role) => asNarrator || role === r;
  const blocks: ReactNode[] = [];

  if ((step === 'amor' || (step === 'pass1' && v.night === 1)) && show('amor') && !(asNarrator && step !== 'amor')) {
    blocks.push(
      <div key="amor" className="stack center">
        <div className="h2">Amor: Wähle zwei Verliebte</div>
        {v.lovers ? <p className="banner good">Verliebt: {v.names[v.lovers[0]]} ❤ {v.names[v.lovers[1]]}</p> : (
          <>
            <Picker v={v} options={liv} selected={pair} onPick={(i) => setPair((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i].slice(-2)))} />
            <button className="btn huge primary" disabled={pair.length !== 2 || busy} onClick={() => act({ type: 'amor', a: pair[0], b: pair[1] })}>Pfeil abschießen</button>
          </>
        )}
      </div>,
    );
  }
  if (step === 'lovers' && (asNarrator || v.lovers?.includes(me))) {
    blocks.push(
      <div key="lovers" className="stack center">
        <div className="h2">❤ Die Verliebten</div>
        <p className="banner">{v.lovers ? `${v.names[v.lovers[0]]} und ${v.names[v.lovers[1]]} sind verliebt.` : ''}</p>
        {!asNarrator && <button className="btn huge primary" disabled={busy} onClick={() => act({ type: 'ack' })}>Gesehen</button>}
      </div>,
    );
  }
  if (step === 'pass2' && v.night === 1 && role && v.lovers?.includes(me)) {
    const o = v.lovers[0] === me ? v.lovers[1] : v.lovers[0];
    blocks.push(<p key="lv2" className="banner good">❤ Amor hat dich verliebt – in <b>{v.names[o]}</b>!</p>);
  }
  if ((step === 'heiler' || step === 'pass1') && show('heiler') && !(asNarrator && step !== 'heiler')) {
    const opts = liv.filter((i: number) => (v.config.healerSameTwice || i !== v.lastProtect) && (v.config.healerSelf || i !== me));
    blocks.push(
      <div key="heiler" className="stack center">
        <div className="h2">Heiler: Wen schützt du?</div>
        <Picker v={v} options={opts} selected={v.protect} onPick={(i) => act({ type: 'protect', target: i })} disabled={busy} />
      </div>,
    );
  }
  if ((step === 'seherin' || step === 'pass1') && show('seherin') && !(asNarrator && step !== 'seherin')) {
    const seen = v.seerTarget !== null ? v.seerLog.find((e: any) => e.night === v.night) : null;
    blocks.push(
      <div key="seherin" className="stack center">
        <div className="h2">Seherin: Wessen Rolle siehst du?</div>
        {seen ? (
          <div className="stack center" data-testid="seer-result">
            <p className="banner">{v.names[seen.target]} ist …</p>
            <RoleCard role={seen.role} />
            {!pass && !asNarrator && <button className="btn huge primary" disabled={busy} onClick={() => act({ type: 'ack' })}>Weiter</button>}
          </div>
        ) : <Picker v={v} options={liv.filter((i: number) => i !== me)} onPick={(i) => act({ type: 'see', target: i })} disabled={busy} />}
      </div>,
    );
  }
  if ((step === 'werwoelfe' || step === 'pass1') && show('werwolf') && !(asNarrator && step !== 'werwoelfe')) {
    const wolves = v.names.map((_: string, i: number) => i).filter((i: number) => v.roles[i] === 'werwolf' && v.alive[i]);
    blocks.push(
      <div key="wolf" className="stack center">
        <div className="h2">Werwölfe: Wer wird euer Opfer?</div>
        {v.girlSpotted !== null && <p className="banner bad">Ihr habt das Kleine Mädchen entdeckt: {v.names[v.girlSpotted]}!</p>}
        <Picker v={v} options={liv} selected={asNarrator ? null : v.wolfVotes?.[me]} onPick={(i) => act({ type: 'wolf', target: i })} disabled={busy}
          mark={(i) => { const by = wolves.filter((w: number) => v.wolfVotes?.[w] === i); return by.length ? <span className="chip">🐺 {by.map((w: number) => v.names[w]).join(', ')}</span> : null; }} />
        <p className="muted">Mehrheit entscheidet, bei Gleichstand das Los. {pass ? 'Später im Kreis kommende Wölfe sehen deine Wahl.' : 'Ihr seht live, wen eure Rudelmitglieder wählen.'}</p>
      </div>,
    );
  }
  if ((step === 'werwoelfe' || step === 'pass1') && show('maedchen') && !(asNarrator && step !== 'werwoelfe')) {
    const last = (v.girlLog ?? []).find((e: any) => e.night === v.night);
    blocks.push(
      <div key="girl" className="stack center">
        <div className="h2">Kleines Mädchen</div>
        {last ? <p className={`banner ${last.spotted ? 'bad' : 'good'}`}>Du erkennst {v.names[last.wolf]} als Werwolf{last.spotted ? ' – aber du wurdest entdeckt!' : '.'}</p>
          : <><p className="muted">Die Werwölfe sind wach. Blinzeln verrät dir einen Werwolf – mit {v.config.girlRisk} % Risiko, entdeckt zu werden.</p>
            <button className="btn huge pink" disabled={busy || v.girlPeeked} onClick={() => act({ type: 'peek' })}>Blinzeln</button></>}
      </div>,
    );
  }
  if ((step === 'hexe' || step === 'pass2') && show('hexe') && !(asNarrator && step !== 'hexe')) {
    blocks.push(
      <div key="hexe" className="stack center">
        <div className="h2">Hexe</div>
        <p className="banner">{v.wolfTarget !== null ? <>Die Werwölfe haben <b>{v.names[v.wolfTarget]}</b> gewählt.</> : 'Die Werwölfe haben niemanden gewählt.'}</p>
        {v.witchDone ? <p className="muted">Entscheidung getroffen.</p> : (
          <>
            <label className="row" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={heal} disabled={!v.potions?.heal || v.wolfTarget === null} onChange={(e) => setHeal(e.target.checked)} style={{ width: 22, height: 22 }} />
              Heiltrank geben {v.potions?.heal ? '' : '(verbraucht)'}
            </label>
            <div className="muted">Gifttrank {v.potions?.poison ? '– optional jemanden wählen:' : '(verbraucht)'}</div>
            {v.potions?.poison && <Picker v={v} options={liv} selected={poison} onPick={(i) => setPoison((p) => (p === i ? null : i))} />}
            <button className="btn huge primary" disabled={busy} onClick={() => act({ type: 'witch', heal, poison })}>{heal || poison !== null ? 'Tränke einsetzen' : 'Nichts tun'}</button>
          </>
        )}
      </div>,
    );
  }
  return <>{blocks}</>;
}

/* ---------- Hauptansicht ---------- */
export function Werwolf(p: GameProps<V>) {
  const v = p.v;
  const isNarr = v.mySeat === NARRATOR;
  const me: number | null = v.mySeat;
  const local = p.mode === 'local';
  const controller = isNarr || (!v.narrator && (local || p.isHost));
  const [hidden, setHidden] = useState(true);
  const [voice, setVoice] = useState<boolean>(() => store.get('ww.voice', !v.narrator && (local || p.isHost)));
  const lastN = useRef<number>(-1);
  useEffect(() => { setHidden(true); }, [me, v.phase === 'reveal']);
  useEffect(() => {
    if (lastN.current === v.announce.n) return;
    const first = lastN.current === -1;
    lastN.current = v.announce.n;
    if (voice && !(first && v.announce.n === 0)) speak(v.announce.text);
  }, [v.announce.n, voice]);
  const toggleVoice = () => { const nv = !voice; setVoice(nv); store.set('ww.voice', nv); if (!nv) window.speechSynthesis?.cancel(); else speak(v.announce.text); };

  const night = v.phase === 'night' || (v.phase === 'reveal');
  const pass = v.step === 'pass1' || v.step === 'pass2';
  const liv = living(v);
  const meAlive = me !== null && me >= 0 && v.alive[me];

  let body: ReactNode = null;

  if (v.phase === 'reveal') {
    if (local && me !== null && me >= 0) {
      body = (
        <div className="stack center">
          <RoleCard role={v.myRole} hidden={hidden} onToggle={() => setHidden((h) => !h)} extra={!hidden && <Secrets v={v} />} />
          <button className="btn huge primary" disabled={hidden} onClick={() => p.act({ type: 'ack' })}>Verstanden – Handy weitergeben</button>
        </div>
      );
    } else if (isNarr) {
      body = (
        <div className="stack center">
          <p className="banner">Alle Rollen im Überblick. {local ? 'Alle kennen ihre Rolle.' : `${v.ready.filter(Boolean).length} von ${v.names.length} sind bereit.`}</p>
          <Village v={v} />
          <button className="btn huge primary" disabled={p.busy} onClick={() => p.act({ type: 'next' })}>Erste Nacht beginnen</button>
        </div>
      );
    } else if (me !== null && me >= 0) {
      body = (
        <div className="stack center">
          <p className="muted">Schau dir deine Rolle geheim an. Niemand sonst sieht sie.</p>
          <RoleCard role={v.myRole} hidden={hidden} onToggle={() => setHidden((h) => !h)} extra={!hidden && <Secrets v={v} />} />
          <button className="btn huge primary" disabled={p.busy || v.ready[me]} onClick={() => p.act({ type: 'ready' })}>{v.ready[me] ? 'Bereit ✓' : 'Ich bin bereit'}</button>
          <p className="muted" data-testid="ready-count">{v.ready.filter(Boolean).length} von {v.names.length} bereit</p>
          {p.isHost && !v.narrator && <button className="btn small ghost" onClick={() => p.act({ type: 'force' })}>Nicht warten – Nacht starten</button>}
        </div>
      );
    }
  } else if (v.phase === 'night') {
    if (isNarr) {
      body = (
        <div className="stack center">
          <NightAction v={v} act={p.act} busy={p.busy} asNarrator />
          <button className="btn huge primary" disabled={p.busy} onClick={() => p.act({ type: 'next' })}>Weiter</button>
          <Village v={v} compact />
        </div>
      );
    } else if (pass) {
      const acting = <NightAction v={v} act={p.act} busy={p.busy} asNarrator={false} />;
      body = (
        <div className="stack center">
          <div className="muted" style={{ fontWeight: 800 }}>{v.names[me!]} – {ROLE_INFO[v.myRole as Role].name}</div>
          {acting}
          <SleepNote v={v} pass />
          <button className="btn huge primary" disabled={p.busy} onClick={() => p.act({ type: 'ack' })}>Fertig – Handy weitergeben</button>
        </div>
      );
    } else {
      const myTurn = meAlive && (
        (v.step === 'amor' && v.myRole === 'amor') || (v.step === 'lovers' && v.lovers?.includes(me)) ||
        (v.step === 'heiler' && v.myRole === 'heiler') || (v.step === 'seherin' && v.myRole === 'seherin') ||
        (v.step === 'werwoelfe' && (v.myRole === 'werwolf' || v.myRole === 'maedchen')) || (v.step === 'hexe' && v.myRole === 'hexe'));
      body = (
        <div className="stack center">
          {myTurn ? <NightAction v={v} act={p.act} busy={p.busy} asNarrator={false} /> : <SleepNote v={v} />}
          {me !== null && me >= 0 && !v.alive[me] && <Village v={v} compact />}
          {p.isHost && !v.narrator && <button className="btn small ghost" onClick={() => { if (confirm('Diesen Nachtschritt beenden, auch wenn noch nicht alle gehandelt haben?')) p.act({ type: 'force' }); }}>Schritt überspringen (Host)</button>}
        </div>
      );
    }
  } else if (v.phase === 'dawn' || v.phase === 'dusk') {
    body = (
      <div className="stack center">
        {v.phase === 'dusk' && v.lastVote && <VoteResult v={v} />}
        <Deaths v={v} />
        {controller ? <button className="btn huge primary" disabled={p.busy} onClick={() => p.act({ type: 'next' })}>{v.phase === 'dawn' ? 'Weiter zum Tag' : 'Die Nacht beginnt'}</button>
          : <p className="muted">{v.narrator ? 'Die Spielleitung' : 'Der Host'} geht weiter …</p>}
      </div>
    );
  } else if (v.phase === 'trigger' && v.trigger) {
    const t = v.trigger;
    const mine = isNarr || (me === t.seat && !v.narrator) || (local && !v.narrator);
    const opts = t.kind === 'tie' ? t.options : liv.filter((i: number) => i !== t.seat);
    const type = t.kind === 'hunter' ? 'shoot' : t.kind === 'captain' ? 'successor' : 'tiebreak';
    body = (
      <div className="stack center">
        {v.event && <p className="banner">{v.event}</p>}
        <Deaths v={v} />
        <div className="h2">{t.kind === 'hunter' ? `🎯 ${v.names[t.seat]} war der Jäger – wen nimmt er mit?` : t.kind === 'captain' ? `⭐ ${v.names[t.seat]} bestimmt den neuen Hauptmann` : `⭐ Gleichstand – Hauptmann ${v.names[t.seat]} entscheidet`}</div>
        {mine ? <Picker v={v} options={opts} onPick={(i) => p.act({ type, target: i })} disabled={p.busy} /> : <p className="muted">{v.names[t.seat]} entscheidet …</p>}
      </div>
    );
  } else if (v.phase === 'election' || v.phase === 'vote') {
    const election = v.phase === 'election';
    const direct = isNarr || (local && !v.narrator);
    body = (
      <div className="stack center">
        {v.phase === 'vote' && v.lastVote?.kind === 'election' && <p className="banner"><CaptainStar /> {v.lastVote.text}</p>}
        <div className="h2">{election ? '⭐ Wer wird Hauptmann?' : `☀️ Tag ${v.day}: Wer wird verurteilt?`}</div>
        {direct ? (
          <>
            <p className="muted">{election ? 'Stimmt per Handzeichen ab und tippt das Ergebnis an.' : `Diskutiert, stimmt per Handzeichen ab${v.config.hauptmann ? ' (Hauptmann zählt doppelt)' : ''} und tippt an, wer verurteilt wird.`}</p>
            <Picker v={v} options={liv} onPick={(i) => p.act({ type: election ? 'elect' : 'lynch', target: i })} disabled={p.busy} />
            {!election && <button className="btn ghost" disabled={p.busy} onClick={() => p.act({ type: 'lynch', target: null })}>Heute niemanden verurteilen</button>}
            {isNarr && <p className="muted">Stimmen von Handys: {v.voted.filter(Boolean).length} · <button className="btn small" onClick={() => p.act({ type: 'force' })}>Handy-Stimmen auswerten</button></p>}
          </>
        ) : meAlive ? (
          <>
            <Picker v={v} options={liv.filter((i: number) => election || i !== me)} selected={v.votes[me!]} onPick={(i) => p.act({ type: election ? 'electVote' : 'dayVote', target: i })} disabled={p.busy} />
            <p className="muted" data-testid="ww-vote-count">{v.voted.filter((x: boolean, i: number) => x && v.alive[i]).length} von {liv.length} haben abgestimmt.{!election && v.config.hauptmann ? ' Hauptmann zählt doppelt.' : ''}</p>
          </>
        ) : <p className="muted">Du bist tot und schaust zu.</p>}
        {!direct && p.isHost && !v.narrator && <button className="btn small ghost" onClick={() => p.act({ type: 'force' })}>Abstimmung jetzt auswerten</button>}
        <Village v={v} compact />
      </div>
    );
  } else if (v.phase === 'over') {
    body = (
      <div className="stack center">
        <div className="result-big" data-testid="ww-winner">{v.winner === 'dorf' ? '🏡 Das Dorf gewinnt!' : v.winner === 'werwolf' ? '🐺 Die Werwölfe gewinnen!' : '❤ Die Liebe gewinnt!'}</div>
        <Village v={v} />
      </div>
    );
  }

  return (
    <div className={`ww ${night ? 'ww-night' : 'ww-day'}`}>
      <div className="ww-sky" aria-hidden="true"><span className="ww-moonsun" /></div>
      <div className="ww-top">
        <span className="chip">{v.phase === 'reveal' ? 'Rollen' : night ? `🌙 Nacht ${v.night}` : `☀️ Tag ${v.day}`}</span>
        <span className="chip">{liv.length} leben</span>
        {isNarr && <span className="chip">Spielleitung</span>}
        <button className="btn small ghost ww-voice" onClick={toggleVoice} aria-pressed={voice}>{voice ? '🔊 Ansagen an' : '🔈 Ansagen aus'}</button>
      </div>
      {!(pass && v.phase === 'night') && v.phase !== 'reveal' && (
        <div className="ww-announce" aria-live="polite" data-testid="ww-announce">
          {isNarr && <span className="muted" style={{ fontSize: 13, display: 'block' }}>Vorlesen:</span>}
          {v.announce.text}
          <button className="btn small ghost" onClick={() => speak(v.announce.text)} aria-label="Ansage wiederholen">↻</button>
        </div>
      )}
      <div className="ww-body">{body}</div>
      {!local && me !== null && me >= 0 && v.phase !== 'reveal' && v.phase !== 'over' && <MyRole v={v} />}
    </div>
  );
}

function SleepNote({ v, pass }: { v: V; pass?: boolean }) {
  if (pass) {
    const hasAction = (v.step === 'pass1' && ['werwolf', 'seherin', 'heiler', 'maedchen'].includes(v.myRole)) || (v.step === 'pass1' && v.night === 1 && v.myRole === 'amor') || (v.step === 'pass2' && (v.myRole === 'hexe' || (v.night === 1 && v.lovers?.includes(v.mySeat))));
    return hasAction ? null : <div className="ww-sleep"><span className="zzz">Zzz</span><p>Du schläfst tief und fest. Tippe einfach auf „Fertig“ und gib das Handy weiter.</p></div>;
  }
  return (
    <div className="ww-sleep" data-testid="ww-sleep">
      <span className="zzz">Zzz</span>
      <p>Augen zu! {v.mySeat !== null && v.mySeat >= 0 && !v.alive[v.mySeat] ? 'Du bist tot und schaust als Geist zu.' : 'Gerade sind andere wach.'}</p>
    </div>
  );
}

function Deaths({ v }: { v: V }) {
  if (!v.lastDeaths.length) return <p className="banner good">Niemand ist gestorben.</p>;
  return (
    <div className="ww-deaths">
      {v.lastDeaths.map((d: any) => {
        const r: Role | null = v.roles[d.seat];
        return (
          <div key={d.seat} className="ww-death" style={r ? { background: `linear-gradient(160deg, ${ROLE_COLOR[r][0]}, ${ROLE_COLOR[r][1]})` } : undefined}>
            {r && <RoleArt role={r} size={64} />}
            <div><b style={{ fontSize: 20 }}>† {v.names[d.seat]}</b><br />{r ? ROLE_INFO[r].name : 'Rolle geheim'} – {CAUSE_TEXT[d.cause as keyof typeof CAUSE_TEXT]}</div>
          </div>
        );
      })}
    </div>
  );
}

function VoteResult({ v }: { v: V }) {
  const lv = v.lastVote;
  return (
    <div className="panel" style={{ width: '100%', maxWidth: 560 }}>
      <div className="h3">{lv.text}</div>
      {lv.votes.length > 0 && (
        <table className="tbl"><tbody>
          {lv.votes.map((t: number | null, i: number) => t !== null && <tr key={i}><td>{v.names[i]}{v.captain === i ? ' ⭐' : ''}</td><td>→ {v.names[t]}</td></tr>)}
        </tbody></table>
      )}
    </div>
  );
}
