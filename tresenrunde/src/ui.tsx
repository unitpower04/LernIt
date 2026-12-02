import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { APP_STORAGE_PREFIX } from '../shared/brand';
import { RANK_NAME, RANKS } from '../shared/cards';
import { META } from '../shared/catalog';
import { sanitizeConfig } from '../shared/config';
import { KINGS_CUP_DEFAULT_RULES } from '../shared/rules';
import type { GameId } from '../shared/types';
import { Avatar } from './art';

export const store = {
  get<T>(key: string, fallback: T): T {
    try { const v = localStorage.getItem(`${APP_STORAGE_PREFIX}.${key}`); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
  },
  set(key: string, v: unknown) { try { localStorage.setItem(`${APP_STORAGE_PREFIX}.${key}`, JSON.stringify(v)); } catch { /* egal */ } },
};
export const session = {
  get(key: string): string | null { try { return sessionStorage.getItem(`${APP_STORAGE_PREFIX}.${key}`); } catch { return null; } },
  set(key: string, v: string) { try { sessionStorage.setItem(`${APP_STORAGE_PREFIX}.${key}`, v); } catch { /* egal */ } },
  del(key: string) { try { sessionStorage.removeItem(`${APP_STORAGE_PREFIX}.${key}`); } catch { /* egal */ } },
};

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <h2 className="h2" style={{ margin: 0 }}>{title}</h2>
          <button className="btn small ghost" onClick={onClose}>Schließen</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function RulesPanel({ id, config }: { id: GameId; config: any }) {
  const m = META[id];
  return (
    <div className="rules">
      <p className="variant">Aktive Variante: {m.variant(config)}</p>
      <p className="muted" style={{ margin: '6px 0 0' }}>Mindestens {m.min} Personen, höchstens {m.max}. Empfohlen: {m.groupText}.</p>
      {m.rules(config).map((s) => (
        <section key={s.title}>
          <h3>{s.title}</h3>
          <ul>{s.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<{ text: string; kind: 'error' | 'info' } | null>(null);
  const timer = useRef<number>();
  const show = useCallback((text: string, kind: 'error' | 'info' = 'error') => {
    setMsg({ text, kind });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 3200);
  }, []);
  const node = msg ? <div className={`toast ${msg.kind}`} role="status" aria-live="polite">{msg.text}</div> : null;
  return { show, node };
}

export function PassGate({ name, onConfirm, note }: { name: string; onConfirm: () => void; note?: ReactNode }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus(); }, [name]);
  return (
    <div className="gate">
      <div className="card" data-testid="pass-gate">
        {note && <div className="banner" style={{ marginBottom: 14 }}>{note}</div>}
        <div className="muted" style={{ fontWeight: 800 }}>Gib das Gerät an</div>
        <div className="name">{name}</div>
        <p className="muted">Nur {name} schaut jetzt hin. Die anderen bitte wegsehen.</p>
        <button ref={btn} className="btn huge primary" onClick={onConfirm}>Ich bin {name} – zeigen</button>
      </div>
    </div>
  );
}

export function Scores({ names, values, active, me, render }: { names: string[]; values?: (number | string)[]; active?: number | null; me?: number | null; render?: (i: number) => ReactNode }) {
  return (
    <div className="scores" aria-label="Spielstand">
      {names.map((n, i) => (
        <div key={i} className={`score${active === i ? ' active' : ''}${me === i ? ' me' : ''}`} aria-current={active === i ? 'true' : undefined}>
          <Avatar name={n} i={i} />
          <span>{n}{me === i ? ' (du)' : ''}</span>
          {render ? render(i) : values ? <b>{values[i]}</b> : null}
        </div>
      ))}
    </div>
  );
}

/** Namen für das Spiel auf einem Gerät. */
export function PlayerEditor({ names, setNames, min, max }: { names: string[]; setNames: (n: string[]) => void; min: number; max: number }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const n = draft.trim().slice(0, 20);
    if (!n || names.length >= max) return;
    setNames([...names, names.some((x) => x.toLowerCase() === n.toLowerCase()) ? `${n} ${names.length + 1}` : n]);
    setDraft('');
  };
  return (
    <div className="stack">
      <div className="players">
        {names.map((n, i) => (
          <div className="pl" key={i}>
            <Avatar name={n || '?'} i={i} />
            <input aria-label={`Name ${i + 1}`} value={n} maxLength={20} onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} />
            <button className="btn small ghost" onClick={() => setNames(names.filter((_, j) => j !== i))} aria-label={`${n} entfernen`}>Entfernen</button>
          </div>
        ))}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Name hinzufügen" value={draft} maxLength={20} onChange={(e) => setDraft(e.target.value)} aria-label="Neuer Name" />
        <button className="btn" type="submit" disabled={!draft.trim() || names.length >= max}>Hinzufügen</button>
      </form>
      <div className={names.filter((n) => n.trim()).length < min ? 'notice' : 'muted'}>
        {names.filter((n) => n.trim()).length} von mindestens {min} Personen{max < 99 ? ` (höchstens ${max})` : ''}.
      </div>
    </div>
  );
}

/** Regelvarianten bearbeiten (lokal vor dem Start, online vom Host in der Lobby). */
export function VariantEditor({ id, config, onChange, disabled }: { id: GameId; config: any; onChange: (c: any) => void; disabled?: boolean }) {
  const set = (patch: any) => onChange(sanitizeConfig(id, { ...config, ...patch }));
  const num = (key: string, label: string, min: number, max: number, step = 1) => (
    <label className="row" key={key}>
      <span style={{ flex: 1 }}>{label}</span>
      <input className="input" style={{ width: 120 }} type="number" min={min} max={max} step={step} value={config[key]} disabled={disabled}
        onChange={(e) => set({ [key]: Number(e.target.value) })} />
    </label>
  );
  const chk = (key: string, label: string) => (
    <label className="row" key={key} style={{ cursor: 'pointer' }}>
      <input type="checkbox" checked={!!config[key]} disabled={disabled} onChange={(e) => set({ [key]: e.target.checked })} style={{ width: 22, height: 22 }} />
      <span>{label}</span>
    </label>
  );
  let fields: ReactNode = null;
  switch (id) {
    case 'kingscup': return <KingsRulesEditor config={config} onChange={onChange} disabled={disabled} />;
    case 'werwolf': {
      const role = (k: string, label: string) => (
        <label className="row" key={k} style={{ cursor: 'pointer' }}>
          <input type="checkbox" style={{ width: 22, height: 22 }} disabled={disabled} checked={!!config.roles[k]} onChange={(e) => set({ roles: { ...config.roles, [k]: e.target.checked } })} />
          <span>{label}</span>
        </label>
      );
      fields = [
        <div key="narr" className="stack">
          <span className="lbl">Wer erzählt?</span>
          <div className="row">
            <button type="button" className={`btn${!config.narrator ? ' primary sel' : ''}`} disabled={disabled} onClick={() => set({ narrator: false })}>📢 Die App (alle spielen mit)</button>
            <button type="button" className={`btn${config.narrator ? ' primary sel' : ''}`} disabled={disabled} onClick={() => set({ narrator: true })}>🎙️ Eine Person als Spielleitung</button>
          </div>
          <span className="muted" style={{ fontSize: 14 }}>{config.narrator ? 'Die Spielleitung spielt nicht mit, sieht alles und liest die Ansagen vor. Online ist das der Host.' : 'Die App sagt per Sprachausgabe an („Die Werwölfe erwachen …“) und schaltet automatisch weiter.'}</span>
        </div>,
        num('wolves', 'Anzahl Werwölfe (0 = automatisch)', 0, 6),
        <div key="roles" className="row" style={{ gap: '6px 18px' }}>{role('seherin', 'Seherin')}{role('hexe', 'Hexe')}{role('jaeger', 'Jäger')}{role('heiler', 'Heiler')}{role('amor', 'Amor')}{role('maedchen', 'Kleines Mädchen')}</div>,
        chk('hauptmann', 'Hauptmann wählen (Stimme zählt doppelt)'),
        chk('revealRoles', 'Rolle von Toten aufdecken'),
        chk('wolvesWinOnParity', 'Wölfe gewinnen, sobald sie gleich viele sind'),
        chk('healerSelf', 'Heiler darf sich selbst schützen'),
        chk('healerSameTwice', 'Heiler darf dieselbe Person zweimal hintereinander schützen'),
        num('girlRisk', 'Risiko beim Blinzeln (%)', 0, 100, 5),
        chk('deadSeeAll', 'Tote sehen online alle Rollen (Geistermodus)'),
      ];
      break;
    }
    case 'busfahrer': fields = [chk('equalCountsWrong', 'Gleicher Wert zählt als falsch'), num('finaleCards', 'Karten im Finale', 3, 7), num('finaleMaxAttempts', 'Versuche im Finale', 1, 10)]; break;
    case 'maexchen': fields = [num('lives', 'Leben pro Person', 1, 9), num('maexchenLoss', 'Lebensverlust bei Mäxchen', 1, 3)]; break;
    case 'nochnie': fields = [
      <div className="row" key="cats">
        {(['locker', 'peinlich'] as const).map((c) => (
          <label key={c} className="row" style={{ cursor: 'pointer' }}>
            <input type="checkbox" style={{ width: 22, height: 22 }} disabled={disabled} checked={config.categories.includes(c)}
              onChange={(e) => set({ categories: e.target.checked ? [...config.categories, c] : config.categories.filter((x: string) => x !== c) })} />
            {c === 'locker' ? 'Locker' : 'Peinlich'}
          </label>
        ))}
      </div>,
      num('rounds', 'Aussagen pro Runde', 3, 30)]; break;
    case 'wereher': fields = [num('rounds', 'Fragen pro Runde', 3, 30)]; break;
    case 'zehntausend': fields = [num('target', 'Zielmarke', 1000, 20000, 500), num('minBank', 'Sichern ab (Punkte im Zug)', 0, 1000, 50), chk('finalRound', 'Schlussrunde für alle anderen')]; break;
    case 'schocken': fields = <p className="muted">Schocken nutzt die feste Hausvariante mit 13 Deckeln.</p>; break;
  }
  return <div className="stack">{fields}</div>;
}

const HOUSE_KEY = 'kingscup.hausregeln';
export function loadHouseRules() { return store.get<any>(HOUSE_KEY, null); }

export function KingsRulesEditor({ config, onChange, disabled }: { config: any; onChange: (c: any) => void; disabled?: boolean }) {
  const [saved, setSaved] = useState(false);
  const upd = (r: string, field: 'title' | 'text', v: string) => onChange({ ...config, rules: { ...config.rules, [r]: { ...config.rules[r], [field]: v } } });
  return (
    <div className="stack">
      <label className="row" style={{ cursor: 'pointer' }}>
        <input type="checkbox" style={{ width: 22, height: 22 }} checked={config.endOnFourthKing} disabled={disabled} onChange={(e) => onChange({ ...config, endOnFourthKing: e.target.checked })} />
        Der vierte König beendet die Runde
      </label>
      <table className="tbl">
        <tbody>
          {RANKS.map((r) => (
            <tr key={r}>
              <th style={{ width: 70 }}>{RANK_NAME[r]}</th>
              <td>
                <input className="input" style={{ minHeight: 40, padding: '6px 10px', fontSize: 16, marginBottom: 4 }} value={config.rules[r].title} maxLength={30} disabled={disabled} aria-label={`Titel ${RANK_NAME[r]}`} onChange={(e) => upd(r, 'title', e.target.value)} />
                <textarea className="input" style={{ minHeight: 56, padding: '6px 10px', fontSize: 15 }} value={config.rules[r].text} maxLength={220} disabled={disabled} aria-label={`Regel ${RANK_NAME[r]}`} onChange={(e) => upd(r, 'text', e.target.value)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!disabled && (
        <div className="row">
          <button className="btn" onClick={() => { store.set(HOUSE_KEY, config); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>Als Hausregel speichern</button>
          <button className="btn ghost" onClick={() => onChange({ ...config, rules: KINGS_CUP_DEFAULT_RULES, endOnFourthKing: true })}>Standard wiederherstellen</button>
          {saved && <span className="chip">Gespeichert ✓</span>}
        </div>
      )}
    </div>
  );
}
