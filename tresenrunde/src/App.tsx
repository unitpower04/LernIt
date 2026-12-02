import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { APP_NAME, APP_TAGLINE } from '../shared/brand';
import { CATALOG, META, defaultConfigFor } from '../shared/catalog';
import { sanitizeConfig } from '../shared/config';
import { GAMES } from '../shared/games';
import { CODE_LENGTH, normalizeCode } from '../shared/protocol';
import { randomRng } from '../shared/rng';
import { GameError, type GameId, type Status } from '../shared/types';
import { Avatar, GameArt, Wordmark } from './art';
import { VIEWS } from './games';
import { emit, tokenKey, useRoom } from './online';
import { match, navigate, usePath } from './router';
import { loadHouseRules, Modal, PassGate, PlayerEditor, RulesPanel, session, store, useToast, VariantEditor } from './ui';

const isGame = (id: string): id is GameId => id in GAMES;
const DARK_INK = new Set<GameId>(['busfahrer']);

function Link({ to, className, children, ...rest }: { to: string; className?: string; children: ReactNode; [k: string]: any }) {
  return <a href={to} className={className} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); navigate(to); }} {...rest}>{children}</a>;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { error: String((e as Error)?.message ?? e) }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="wrap narrow stack" style={{ paddingTop: 40 }}>
        <div className="error" role="alert">Da ist etwas schiefgelaufen: {this.state.error}</div>
        <div className="row"><button className="btn primary" onClick={() => location.reload()}>Neu laden</button><a className="btn ghost" href="/">Zur Startseite</a></div>
      </main>
    );
  }
}

export function App() {
  const path = usePath();
  return <ErrorBoundary key={path}><Routes path={path} /></ErrorBoundary>;
}

function Routes({ path }: { path: string }) {
  let m: Record<string, string> | null;
  if ((m = match('/spiel/:id', path)) && isGame(m.id)) return <GamePage id={m.id} />;
  if ((m = match('/spiel/:id/lokal', path)) && isGame(m.id)) return <LocalPage id={m.id} />;
  if ((m = match('/spiel/:id/hosten', path)) && isGame(m.id)) return <HostPage id={m.id} />;
  if ((m = match('/beitreten', path))) return <JoinPage />;
  if ((m = match('/spiel/:id/beitreten', path)) && isGame(m.id)) return <JoinPage id={m.id} />;
  if ((m = match('/lobby/:code', path))) return <RoomPage code={normalizeCode(m.code)} />;
  return <Home />;
}

function TopBar({ children, logo = true }: { children?: ReactNode; logo?: boolean }) {
  return (
    <header className="wrap topbar">
      {logo && <Link to="/" aria-label={`${APP_NAME} – Startseite`} className="wordmark"><Wordmark /></Link>}
      <span className="spacer" />
      {children}
    </header>
  );
}

/* ---------------- Startseite ---------------- */
function Home() {
  const listRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
    setActive(Math.round(el.scrollLeft / (w + 16)));
  };
  return (
    <div className="page">
      <TopBar logo={false}><Link to="/beitreten" className="btn small primary">Lobby beitreten</Link></TopBar>
      <main className="wrap">
        <section className="hero">
          <h1 className="sr-only">{APP_NAME}</h1>
          <div><Wordmark big /></div>
          <p>{APP_TAGLINE} Kein Konto, keine Werbung. Trinken ist immer freiwillig – Wasser, Softdrinks oder einfach Punkte gehen genauso.</p>
          <div className="hero-actions">
            <Link to="/beitreten" className="btn primary">Ich habe einen Code – Lobby beitreten</Link>
          </div>
        </section>
        <div className="games" ref={listRef} onScroll={onScroll} aria-label="Spiele">
          {CATALOG.map((g) => (
            <button key={g.id} className={`gcard${DARK_INK.has(g.id) ? ' dark-ink' : ''}`} style={{ ['--c' as any]: g.color }} onClick={() => navigate(`/spiel/${g.id}`)} data-testid={`game-${g.id}`}>
              <div className="art"><GameArt id={g.id} /></div>
              <div className="info">
                <div className="name">{g.name}</div>
                <span className="group">{g.groupText}</span>
                <div className="desc">{g.short}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="swipe-hint">
          Wische für weitere Spiele →
          <div className="dots">{CATALOG.map((g, i) => <span key={g.id} className={i === active ? 'on' : ''} />)}</div>
        </div>
      </main>
    </div>
  );
}

/* ---------------- Spielseite: Modus wählen ---------------- */
function GamePage({ id }: { id: GameId }) {
  const m = META[id];
  return (
    <div className="page">
      <TopBar><Link to="/" className="btn small ghost">Alle Spiele</Link></TopBar>
      <main className="wrap">
        <div className="game-head">
          <div className="mini-card" style={{ ['--c' as any]: m.color }}><GameArt id={id} /></div>
          <div>
            <h1 className="h1">{m.name}</h1>
            <p className="muted" style={{ margin: 0, fontWeight: 700 }}>{m.short} · {m.groupText} · mindestens {m.min}</p>
            <div className="modes" role="list">
              <button className="mode" role="listitem" onClick={() => navigate(`/spiel/${id}/lokal`)}>
                <span className="ic" aria-hidden="true">📱</span><span className="t">Auf einem Handy</span>
                <span className="d">Ein Gerät für alle – wird bei Bedarf weitergereicht. Am PC mit Maus und Tastatur.</span>
              </button>
              <button className="mode" role="listitem" onClick={() => navigate(`/spiel/${id}/hosten`)}>
                <span className="ic" aria-hidden="true">📡</span><span className="t">Lobby hosten</span>
                <span className="d">Du bekommst einen Code und einen Link. Alle spielen auf ihrem eigenen Gerät.</span>
              </button>
              <button className="mode" role="listitem" onClick={() => navigate(`/spiel/${id}/beitreten`)}>
                <span className="ic" aria-hidden="true">🔑</span><span className="t">Lobby beitreten</span>
                <span className="d">Code eingeben und mit deinem Namen mitspielen.</span>
              </button>
            </div>
          </div>
        </div>
        <section className="panel" style={{ marginTop: 8 }}>
          <h2 className="h2">Kurzanleitung</h2>
          <RulesPanel id={id} config={id === 'kingscup' ? sanitizeConfig(id, loadHouseRules() ?? defaultConfigFor(id)) : defaultConfigFor(id)} />
        </section>
      </main>
    </div>
  );
}

/* ---------------- Gemeinsamer Spielrahmen ---------------- */
function Shell({ id, config, title, onLeave, children, status, names, right }: {
  id: GameId; config: any; title?: string; onLeave: () => void; children: ReactNode; status: Status | null; names: string[]; right?: ReactNode;
}) {
  const [rules, setRules] = useState(false);
  return (
    <div className="page">
      <div className="game-top">
        <div className="wrap">
          <button className="btn small ghost" onClick={onLeave} aria-label="Spiel verlassen">← Verlassen</button>
          <div className="title">{title ?? META[id].name}</div>
          {right}
          <button className="btn small" onClick={() => setRules(true)}>Anleitung</button>
        </div>
      </div>
      <main className="wrap">
        {status && (
          <div className="turnbar" aria-live="polite">
            {status.actor !== null && status.actor >= 0 && !status.over && <Avatar name={names[status.actor] ?? '?'} i={status.actor} />}
            <span className="who" data-testid="status-hint">{status.hint}</span>
          </div>
        )}
        {children}
      </main>
      {rules && <Modal title={`Anleitung: ${META[id].name}`} onClose={() => setRules(false)}><RulesPanel id={id} config={config} /></Modal>}
    </div>
  );
}

/* ---------------- Ein Gerät ---------------- */
function LocalPage({ id }: { id: GameId }) {
  const m = META[id];
  const [names, setNamesRaw] = useState<string[]>(() => store.get('names', ['', '']));
  const setNames = (n: string[]) => { setNamesRaw(n); store.set('names', n); };
  const [config, setConfig] = useState<any>(() => (id === 'kingscup' ? sanitizeConfig(id, loadHouseRules() ?? defaultConfigFor(id)) : defaultConfigFor(id)));
  const [game, setGame] = useState<{ names: string[]; state: any; version: number } | null>(null);
  const [error, setError] = useState('');
  const clean = names.map((n) => n.trim()).filter(Boolean);

  const start = () => {
    if (clean.length < m.min) { setError(`${m.name} braucht mindestens ${m.min} Personen.`); return; }
    if (clean.length > m.max) { setError(`Höchstens ${m.max} Personen.`); return; }
    if (new Set(clean.map((n) => n.toLowerCase())).size !== clean.length) { setError('Bitte jeden Namen nur einmal verwenden.'); return; }
    setError('');
    const cfg = sanitizeConfig(id, config);
    setConfig(cfg);
    setGame({ names: clean, state: GAMES[id].setup(clean, cfg, 'local', randomRng), version: 0 });
  };

  if (game) return <LocalGame id={id} config={config} game={game} setGame={setGame} onLeave={() => setGame(null)} />;

  return (
    <div className="page">
      <TopBar><Link to={`/spiel/${id}`} className="btn small ghost">Zurück</Link></TopBar>
      <main className="wrap narrow stack">
        <h1 className="h1">{m.name} · Auf einem Handy</h1>
        <section className="panel stack">
          <h2 className="h2">Wer spielt mit?</h2>
          <PlayerEditor names={names} setNames={setNames} min={m.min} max={m.max} />
          {id === 'werwolf' && config.narrator && <p className="notice" style={{ margin: 0 }}>Die Spielleitung spielt nicht mit – ihren Namen bitte nicht in die Liste eintragen.</p>}
        </section>
        <section className="panel stack">
          <h2 className="h2">{id === 'kingscup' ? 'Regeln je Kartenwert (Hausregeln)' : 'Variante'}</h2>
          <VariantEditor id={id} config={config} onChange={setConfig} />
          <p className="variant">Aktiv: {m.variant(config)}</p>
        </section>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn huge primary" onClick={start} disabled={clean.length < m.min}>Spiel starten</button>
        <details className="panel"><summary style={{ cursor: 'pointer', fontWeight: 800 }}>Kurzanleitung</summary><RulesPanel id={id} config={config} /></details>
      </main>
    </div>
  );
}

function LocalGame({ id, config, game, setGame, onLeave }: {
  id: GameId; config: any; game: { names: string[]; state: any; version: number };
  setGame: (g: { names: string[]; state: any; version: number }) => void; onLeave: () => void;
}) {
  const def = GAMES[id];
  const toast = useToast();
  const status = def.status(game.state);
  const [confirmed, setConfirmed] = useState<number | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  useEffect(() => { if (status.privateFor === null && confirmed !== null) setConfirmed(null); }, [status.privateFor, confirmed]);

  const holder = status.privateFor ?? status.actor;
  const version = game.version;
  const act = useCallback((action: any) => {
    const g = gameRef.current;
    if (g.version !== version) return; // Doppelklick: Aktion basiert auf veraltetem Stand
    try {
      const next = def.action(g.state, holder ?? 0, action, { rng: randomRng, isHost: true });
      const ng = { ...g, state: next, version: g.version + 1 };
      gameRef.current = ng;
      setGame(ng);
    } catch (e) {
      if (e instanceof GameError) toast.show(e.message); else throw e;
    }
  }, [def, holder, version, setGame, toast]);

  const rematch = () => { setConfirmed(null); setGame({ names: game.names, state: def.setup(game.names, config, 'local', randomRng), version: 0 }); };
  const View = VIEWS[id];
  const needGate = status.privateFor !== null && confirmed !== status.privateFor;
  const view = def.view(game.state, status.privateFor);

  return (
    <Shell id={id} config={config} status={needGate ? null : status} names={game.names} onLeave={() => { if (confirm('Spiel verlassen? Der Spielstand geht verloren.')) onLeave(); }}>
      {needGate ? (
        <PassGate name={status.privateFor === -2 ? 'die Spielleitung' : game.names[status.privateFor!]} onConfirm={() => setConfirmed(status.privateFor)} />
      ) : (
        <>
          <View v={view} seat={holder} act={act} mode="local" isHost busy={false} status={status} names={game.names} />
          {status.over && (
            <div className="endbar">
              <button className="btn huge primary" style={{ maxWidth: 280 }} onClick={rematch}>Revanche</button>
              <button className="btn huge ghost" style={{ maxWidth: 280 }} onClick={onLeave}>Namen &amp; Regeln</button>
              <button className="btn huge ghost" style={{ maxWidth: 280 }} onClick={() => navigate('/')}>Anderes Spiel</button>
            </div>
          )}
        </>
      )}
      {toast.node}
    </Shell>
  );
}

/* ---------------- Online: hosten / beitreten ---------------- */
function NameForm({ title, button, onSubmit, withCode, initialCode = '', info }: {
  title: string; button: string; withCode?: boolean; initialCode?: string; info?: ReactNode;
  onSubmit: (name: string, code: string) => Promise<string | null>;
}) {
  const [name, setName] = useState(() => store.get('myName', ''));
  const [code, setCode] = useState(initialCode);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const n = name.trim();
    if (!n) { setErr('Bitte gib deinen Namen ein.'); return; }
    if (withCode && normalizeCode(code).length !== CODE_LENGTH) { setErr('Der Code hat vier Buchstaben.'); return; }
    setBusy(true); setErr('');
    store.set('myName', n);
    const res = await onSubmit(n, normalizeCode(code));
    setBusy(false);
    if (res) setErr(res);
  };
  return (
    <form className="panel stack" onSubmit={submit} style={{ maxWidth: 520 }}>
      <h1 className="h1" style={{ marginTop: 0 }}>{title}</h1>
      {info}
      {withCode && (
        <div>
          <label className="lbl" htmlFor="code">Lobby-Code</label>
          <input id="code" className="input code-input" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" inputMode="text" maxLength={CODE_LENGTH} autoFocus={!initialCode} />
        </div>
      )}
      <div>
        <label className="lbl" htmlFor="name">Dein Name</label>
        <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="nickname" autoFocus={!withCode || !!initialCode} />
      </div>
      {err && <div className="error" role="alert">{err}</div>}
      <button className="btn huge primary" type="submit" disabled={busy}>{busy ? 'Verbinde …' : button}</button>
    </form>
  );
}

function HostPage({ id }: { id: GameId }) {
  return (
    <div className="page">
      <TopBar><Link to={`/spiel/${id}`} className="btn small ghost">Zurück</Link></TopBar>
      <main className="wrap" style={{ display: 'grid', placeItems: 'center', paddingTop: 20 }}>
        <NameForm title={`${META[id].name} · Lobby hosten`} button="Lobby erstellen"
          info={<p className="muted" style={{ margin: 0 }}>Du bekommst einen Code und einen Link für die anderen. Du startest die Runde.</p>}
          onSubmit={async (name) => {
            const res = await emit<{ code: string; token: string }>('create', { gameId: id, name });
            if (!res.ok) return res.error;
            session.set(tokenKey(res.code), res.token);
            navigate(`/lobby/${res.code}`);
            return null;
          }} />
      </main>
    </div>
  );
}

function JoinPage({ id }: { id?: GameId }) {
  return (
    <div className="page">
      <TopBar><Link to={id ? `/spiel/${id}` : '/'} className="btn small ghost">Zurück</Link></TopBar>
      <main className="wrap" style={{ display: 'grid', placeItems: 'center', paddingTop: 20 }}>
        <NameForm title="Lobby beitreten" button="Beitreten" withCode
          info={id ? <p className="muted" style={{ margin: 0 }}>Das Spiel bestimmt der Host – auch wenn es nicht {META[id].name} ist.</p> : undefined}
          onSubmit={async (name, code) => {
            const res = await emit<{ code: string; token: string }>('join', { code, name });
            if (!res.ok) return res.error;
            session.set(tokenKey(res.code), res.token);
            navigate(`/lobby/${res.code}`);
            return null;
          }} />
      </main>
    </div>
  );
}

function RoomPage({ code }: { code: string }) {
  const room = useRoom(code);
  const toast = useToast();
  const { snap } = room;
  const leave = async () => {
    if (snap?.status === 'playing' && !confirm('Lobby verlassen?')) return;
    await room.call('leave');
    session.del(tokenKey(code));
    navigate('/');
  };
  const run = async (event: string, payload?: unknown) => {
    const res = await room.call(event, payload);
    if (!res.ok && res.code !== 'BUSY') toast.show(res.error);
    return res;
  };
  const act = async (action: unknown) => {
    const res = await room.act(action);
    if (!res.ok && res.code !== 'BUSY') toast.show(res.error);
  };

  const connBanner = room.conn !== 'connected' ? <div className="conn" role="status">{room.conn === 'connecting' ? 'Verbinde …' : 'Verbindung unterbrochen – verbinde neu …'}</div> : null;

  if (room.fatal) {
    return (
      <div className="page"><TopBar />
        <main className="wrap narrow stack" style={{ paddingTop: 30 }}>
          <div className="error" role="alert" data-testid="room-error">{room.fatal}</div>
          <div className="row"><Link to="/beitreten" className="btn primary">Anderen Code eingeben</Link><Link to="/" className="btn ghost">Zur Startseite</Link></div>
        </main>
      </div>
    );
  }
  if (room.needsName) {
    return (
      <div className="page"><TopBar />{connBanner}
        <main className="wrap" style={{ display: 'grid', placeItems: 'center', paddingTop: 20 }}>
          <NameForm title={`Lobby ${code} beitreten`} button="Beitreten" onSubmit={async (name) => { const r = await room.join(name); return r.ok ? null : r.error; }} />
        </main>
      </div>
    );
  }
  if (!snap) {
    return <div className="page"><TopBar />{connBanner}<main className="wrap"><p className="h2 center" style={{ paddingTop: 60 }}>Lobby {code} wird geladen …</p></main></div>;
  }

  if (snap.status === 'lobby') return <><Lobby room={room} run={run} leave={leave} />{connBanner}{toast.node}</>;

  const View = VIEWS[snap.gameId];
  const status = snap.gameStatus!;
  const offlineActor = status.actor !== null && snap.players.find((p) => p.seat === status.actor && !p.connected);
  return (
    <Shell id={snap.gameId} config={snap.config} status={status} names={snap.seatNames} onLeave={leave}
      right={<span className="chip hide-narrow" title="Lobby-Code">Code {snap.code}</span>}>
      {connBanner}
      {snap.seat === null && <div className="notice center" style={{ marginBottom: 12 }}>Du schaust zu – bei der nächsten Runde spielst du mit.</div>}
      {offlineActor && <div className="notice center" style={{ marginBottom: 12 }}>{offlineActor.name} ist gerade offline. Ein Reload oder erneutes Beitreten mit gleichem Namen holt die Person zurück{snap.isHost ? ' – oder du gehst zurück zur Lobby.' : '.'}</div>}
      <View v={snap.view} seat={snap.seat} act={act} mode="online" isHost={snap.isHost} busy={room.busy || room.conn !== 'connected'} status={status} names={snap.seatNames} />
      {!status.over && snap.isHost && (
        <div className="row center" style={{ marginBottom: 24 }}>
          <button className="btn small ghost" onClick={() => { if (confirm('Runde abbrechen und zurück zur Lobby?')) run('toLobby'); }}>Runde abbrechen → Lobby</button>
        </div>
      )}
      {status.over && (
        <div className="endbar">
          {snap.isHost ? (
            <>
              {status.over && <button className="btn huge primary" style={{ maxWidth: 300 }} onClick={() => run('start')}>Revanche</button>}
              <button className="btn huge ghost" style={{ maxWidth: 300 }} onClick={() => run('toLobby')}>Anderes Spiel wählen</button>
            </>
          ) : <p className="muted" style={{ margin: 0 }}>Der Host entscheidet: Revanche oder anderes Spiel.</p>}
        </div>
      )}
      {toast.node}
    </Shell>
  );
}

function Lobby({ room, run, leave }: { room: ReturnType<typeof useRoom>; run: (e: string, p?: unknown) => Promise<unknown>; leave: () => void }) {
  const snap = room.snap!;
  const m = META[snap.gameId];
  const link = `${location.origin}/lobby/${snap.code}`;
  const [copied, setCopied] = useState(false);
  const connected = snap.players.filter((p) => p.connected).length;
  // Entwurf gehört immer zu genau einem Spiel – beim Spielwechsel nie die alte Konfiguration verwenden.
  const [draftState, setDraftState] = useState<{ id: GameId; config: any }>({ id: snap.gameId, config: snap.config });
  useEffect(() => setDraftState({ id: snap.gameId, config: snap.config }), [snap.config, snap.gameId]);
  const draft = draftState.id === snap.gameId ? draftState.config : snap.config;
  const setDraft = (config: any) => setDraftState({ id: snap.gameId, config });
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(snap.config), [draft, snap.config]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { prompt('Link kopieren:', link); }
  };
  return (
    <div className="page">
      <TopBar><button className="btn small ghost" onClick={leave}>Lobby verlassen</button></TopBar>
      <main className="wrap">
        <div className="game-head">
          <div className="mini-card" style={{ ['--c' as any]: m.color }}><GameArt id={snap.gameId} /></div>
          <div className="stack">
            <div className="muted" style={{ fontWeight: 800 }}>Lobby · {m.name}</div>
            <div className="row" style={{ alignItems: 'baseline' }}>
              <span className="h1" data-testid="lobby-code" style={{ letterSpacing: 6, fontSize: 'clamp(48px, 9vw, 80px)', margin: 0 }}>{snap.code}</span>
            </div>
            <div className="row">
              <input className="input" readOnly value={link} aria-label="Einladungslink" style={{ flex: 1, minWidth: 200, fontSize: 15 }} onFocus={(e) => e.target.select()} data-testid="invite-link" />
              <button className="btn primary" onClick={copy}>{copied ? 'Kopiert ✓' : 'Link kopieren'}</button>
            </div>
            <p className="muted" style={{ margin: 0 }}>Andere öffnen den Link oder geben den Code unter „Lobby beitreten“ ein.</p>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginTop: 18 }}>
          <section className="panel stack">
            <h2 className="h2">Mitspielende ({connected} verbunden)</h2>
            <div className="players" data-testid="lobby-players">
              {snap.players.map((p, i) => (
                <div className="pl" key={p.id}>
                  <Avatar name={p.name} i={i} />
                  <span className="n">{p.name}{p.id === snap.you ? ' (du)' : ''}</span>
                  {p.isHost && <span className="chip">Host</span>}
                  <span className={`dot${p.connected ? '' : ' off'}`} title={p.connected ? 'verbunden' : 'offline'} />
                  <span className="sr-only">{p.connected ? 'verbunden' : 'offline'}</span>
                </div>
              ))}
            </div>
            <p className={connected < m.min ? 'notice' : 'muted'} style={{ margin: 0 }}>{m.name}: mindestens {m.min}, höchstens {m.max} Personen{snap.gameId === 'werwolf' && snap.config.narrator ? ' – plus der Host als Spielleitung (spielt nicht mit)' : ''}.</p>
            {snap.isHost ? (
              <button className="btn huge primary" onClick={async () => { if (dirty) await run('setConfig', { config: draft }); run('start'); }} data-testid="start">Runde starten</button>
            ) : <p className="banner">Warte, bis der Host die Runde startet …</p>}
          </section>

          <section className="panel stack">
            <h2 className="h2">Spiel</h2>
            {snap.isHost ? (
              <select className="input" value={snap.gameId} onChange={(e) => run('setGame', { gameId: e.target.value })} aria-label="Spiel wählen">
                {CATALOG.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.min}–{g.max})</option>)}
              </select>
            ) : <div className="h3">{m.name}</div>}
            <p className="variant">Aktive Variante: {m.variant(snap.config)}</p>
            {snap.isHost ? (
              <details>
                <summary style={{ cursor: 'pointer', fontWeight: 800 }}>{snap.gameId === 'kingscup' ? 'Regeln je Kartenwert (gelten für alle)' : 'Variante anpassen'}</summary>
                <div className="stack" style={{ marginTop: 10 }}>
                  {snap.gameId === 'kingscup' && loadHouseRules() && <button className="btn small" onClick={() => setDraft(sanitizeConfig('kingscup', loadHouseRules()))}>Meine gespeicherte Hausregel laden</button>}
                  <VariantEditor id={snap.gameId} config={draft} onChange={setDraft} />
                  <button className="btn" disabled={!dirty} onClick={() => run('setConfig', { config: draft })}>Für die Lobby übernehmen</button>
                </div>
              </details>
            ) : null}
            <details><summary style={{ cursor: 'pointer', fontWeight: 800 }}>Kurzanleitung</summary><RulesPanel id={snap.gameId} config={snap.config} /></details>
          </section>
        </div>
      </main>
    </div>
  );
}
