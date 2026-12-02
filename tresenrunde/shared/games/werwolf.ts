import { pickIndex, shuffle, type Rng } from '../rng';
import { DEFAULT_CONFIG, type WerwolfConfig } from '../rules';
import { clone, fail, type GameDef, type Mode } from '../types';

export type Role = 'dorf' | 'werwolf' | 'seherin' | 'hexe' | 'jaeger' | 'heiler' | 'amor' | 'maedchen';
export type Step = 'amor' | 'lovers' | 'heiler' | 'seherin' | 'werwoelfe' | 'hexe' | 'pass1' | 'pass2';
export type Cause = 'werwolf' | 'gift' | 'dorf' | 'jaeger' | 'liebe';
export type Winner = 'dorf' | 'werwolf' | 'liebe';
/** Sitznummer der Spielleitung (Erzähler/in). */
export const NARRATOR = -2;

export const ROLE_INFO: Record<Role, { name: string; team: 'dorf' | 'werwolf'; short: string; ability: string }> = {
  dorf: { name: 'Dorfbewohner', team: 'dorf', short: 'Ehrlich, misstrauisch, unbewaffnet.', ability: 'Du hast keine Nachtaktion. Finde tagsüber die Werwölfe und stimme klug ab.' },
  werwolf: { name: 'Werwolf', team: 'werwolf', short: 'Nachts auf der Jagd, tagsüber harmlos.', ability: 'Nachts wählst du mit den anderen Werwölfen ein Opfer. Tagsüber tust du unschuldig.' },
  seherin: { name: 'Seherin', team: 'dorf', short: 'Sieht, was andere verbergen.', ability: 'Jede Nacht erfährst du die Rolle einer Person deiner Wahl.' },
  hexe: { name: 'Hexe', team: 'dorf', short: 'Zwei Tränke, zwei Chancen.', ability: 'Du siehst das Opfer der Werwölfe. Einmal im Spiel kannst du heilen, einmal vergiften.' },
  jaeger: { name: 'Jäger', team: 'dorf', short: 'Geht nie allein.', ability: 'Stirbst du, nimmst du mit deinem letzten Schuss eine Person mit.' },
  heiler: { name: 'Heiler', team: 'dorf', short: 'Hält schützend die Hand über das Dorf.', ability: 'Jede Nacht schützt du eine Person vor den Werwölfen – nicht zweimal hintereinander dieselbe.' },
  amor: { name: 'Amor', team: 'dorf', short: 'Ein Pfeil, zwei Herzen.', ability: 'In der ersten Nacht verliebst du zwei Personen. Stirbt eine, stirbt die andere vor Kummer.' },
  maedchen: { name: 'Kleines Mädchen', team: 'dorf', short: 'Neugierig – manchmal zu neugierig.', ability: 'Während die Werwölfe wach sind, darfst du blinzeln: Du erkennst einen Werwolf, wirst aber vielleicht entdeckt.' },
};
export const CAUSE_TEXT: Record<Cause, string> = {
  werwolf: 'von den Werwölfen gerissen', gift: 'vergiftet', dorf: 'vom Dorf verurteilt', jaeger: 'vom Jäger erschossen', liebe: 'vor Liebeskummer gestorben',
};
const WAKE: Record<Step, string> = {
  amor: 'Amor erwacht und verliebt zwei Personen.',
  lovers: 'Die Verliebten erwachen und erkennen einander.',
  heiler: 'Der Heiler erwacht und wählt, wen er heute Nacht beschützt.',
  seherin: 'Die Seherin erwacht und blickt in die Seele einer Person.',
  werwoelfe: 'Die Werwölfe erwachen und suchen sich ein Opfer.',
  hexe: 'Die Hexe erwacht. Sie sieht das Opfer und darf ihre Tränke einsetzen.',
  pass1: 'Gebt das Handy reihum weiter. Jede Person schaut allein und tippt auf Weiter.',
  pass2: 'Noch eine Runde: Gebt das Handy wieder reihum weiter.',
};
const SLEEP: Record<Step, string> = {
  amor: 'Amor schläft wieder ein.', lovers: 'Die Verliebten schlafen wieder ein.', heiler: 'Der Heiler schläft wieder ein.',
  seherin: 'Die Seherin schläft wieder ein.', werwoelfe: 'Die Werwölfe haben gewählt und schlafen wieder ein.', hexe: 'Die Hexe schläft wieder ein.',
  pass1: '', pass2: '',
};

export interface Trigger { kind: 'hunter' | 'captain' | 'tie'; seat: number; options: number[] }
export interface WState {
  names: string[];
  config: WerwolfConfig;
  mode: Mode;
  narrator: boolean;
  passMode: boolean;
  roles: Role[];
  alive: boolean[];
  phase: 'reveal' | 'night' | 'dawn' | 'trigger' | 'election' | 'vote' | 'dusk' | 'over';
  ready: boolean[];
  revealIdx: number;
  night: number;
  day: number;
  steps: Step[];
  stepIdx: number;
  passOrder: number[];
  passIdx: number;
  lovers: [number, number] | null;
  loversAck: boolean[];
  protect: number | null;
  lastProtect: number | null;
  seerTarget: number | null;
  seerAck: boolean;
  seerLog: { night: number; target: number; role: Role }[];
  wolfVotes: (number | null)[];
  wolfTarget: number | null;
  girlPeeked: boolean;
  girlLog: { night: number; wolf: number; spotted: boolean }[];
  girlSpotted: number | null;
  potions: { heal: boolean; poison: boolean };
  witchDone: boolean;
  witchHeal: boolean;
  witchPoison: number | null;
  captain: number | null;
  captainElected: boolean;
  votes: (number | null)[];
  lastVote: null | { kind: 'vote' | 'election'; votes: (number | null)[]; counts: number[]; target: number | null; tie: number[] | null; text: string };
  triggers: Trigger[];
  resume: 'day' | 'night';
  deaths: { seat: number; cause: Cause; when: string }[];
  lastDeaths: { seat: number; cause: Cause }[];
  event: string | null;
  announce: { n: number; text: string };
  winner: Winner | null;
}
export type WAction =
  | { type: 'ready' } | { type: 'ack' } | { type: 'next' } | { type: 'force' }
  | { type: 'amor'; a: number; b: number } | { type: 'protect'; target: number } | { type: 'see'; target: number }
  | { type: 'wolf'; target: number } | { type: 'peek' } | { type: 'witch'; heal: boolean; poison: number | null }
  | { type: 'electVote'; target: number } | { type: 'elect'; target: number }
  | { type: 'dayVote'; target: number } | { type: 'lynch'; target: number | null }
  | { type: 'shoot'; target: number } | { type: 'successor'; target: number } | { type: 'tiebreak'; target: number };

/* ---------- Rollenverteilung ---------- */
const SPECIAL_ORDER: Role[] = ['seherin', 'hexe', 'jaeger', 'heiler', 'amor', 'maedchen'];
export function roleSet(n: number, c: WerwolfConfig): Role[] {
  const maxWolves = Math.max(1, Math.ceil(n / 2) - 1);
  const wolves = Math.min(maxWolves, c.wolves > 0 ? c.wolves : Math.max(1, Math.floor(n / 4)));
  const specials = SPECIAL_ORDER.filter((r) => c.roles[r as keyof WerwolfConfig['roles']]);
  while (specials.length + wolves > n) specials.pop();
  const set: Role[] = [...Array(wolves).fill('werwolf'), ...specials];
  while (set.length < n) set.push('dorf');
  return set;
}

/* ---------- Hilfen ---------- */
const living = (s: WState) => s.alive.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
const aliveWith = (s: WState, r: Role) => s.roles.map((x, i) => (x === r && s.alive[i] ? i : -1)).filter((i) => i >= 0);
const has = (s: WState, r: Role) => aliveWith(s, r).length > 0;
const say = (s: WState, text: string) => { s.announce = { n: s.announce.n + 1, text }; };
const name = (s: WState, i: number) => s.names[i];
const roleName = (s: WState, i: number) => ROLE_INFO[s.roles[i]].name;
const validLiving = (s: WState, t: unknown) => typeof t === 'number' && Number.isInteger(t) && t >= 0 && t < s.names.length && s.alive[t];

function plurality(counts: number[], rng: Rng): { target: number | null; tie: number[] | null } {
  const max = Math.max(0, ...counts);
  if (max === 0) return { target: null, tie: null };
  const top = counts.map((c, i) => (c === max ? i : -1)).filter((i) => i >= 0);
  if (top.length === 1) return { target: top[0], tie: null };
  return { target: top[pickIndex(rng, top.length)], tie: top };
}

function kill(s: WState, seat: number, cause: Cause) {
  if (!s.alive[seat]) return;
  s.alive[seat] = false;
  const when = s.phase === 'night' || s.phase === 'dawn' ? `Nacht ${s.night}` : `Tag ${s.day}`;
  s.deaths.push({ seat, cause, when });
  s.lastDeaths.push({ seat, cause });
  if (s.roles[seat] === 'jaeger' && living(s).length > 0) s.triggers.push({ kind: 'hunter', seat, options: [] });
  if (s.config.hauptmann && s.captain === seat) {
    s.captain = null;
    s.triggers.push({ kind: 'captain', seat, options: [] });
  }
  if (s.lovers?.includes(seat)) {
    const other = s.lovers[0] === seat ? s.lovers[1] : s.lovers[0];
    if (s.alive[other]) kill(s, other, 'liebe');
  }
}

function deathText(s: WState, list: { seat: number; cause: Cause }[]): string {
  if (!list.length) return 'Niemand ist gestorben.';
  return list.map((d) => `${name(s, d.seat)}${s.config.revealRoles ? ` (${roleName(s, d.seat)})` : ''} wurde ${CAUSE_TEXT[d.cause]}.`).join(' ');
}

export function checkWin(s: WState): Winner | null {
  const liv = living(s);
  const wolves = liv.filter((i) => s.roles[i] === 'werwolf').length;
  const others = liv.length - wolves;
  if (s.lovers && liv.length === 2 && s.lovers.every((l) => s.alive[l]) && s.roles[s.lovers[0]] !== s.roles[s.lovers[1]] && (s.roles[s.lovers[0]] === 'werwolf' || s.roles[s.lovers[1]] === 'werwolf')) return 'liebe';
  if (wolves === 0) return 'dorf';
  if (s.config.wolvesWinOnParity ? wolves >= others : others === 0) return 'werwolf';
  return null;
}

/* ---------- Ablauf ---------- */
function startNight(s: WState) {
  s.phase = 'night';
  s.night++;
  s.protect = null; s.seerTarget = null; s.seerAck = false; s.wolfTarget = null; s.girlPeeked = false;
  s.witchDone = false; s.witchHeal = false; s.witchPoison = null;
  s.wolfVotes = s.names.map(() => null);
  s.lastDeaths = []; s.event = null;
  if (s.passMode) {
    s.steps = ['pass1', 'pass2'];
  } else {
    const st: Step[] = [];
    if (s.night === 1 && has(s, 'amor')) st.push('amor', 'lovers');
    if (has(s, 'heiler')) st.push('heiler');
    if (has(s, 'seherin')) st.push('seherin');
    st.push('werwoelfe');
    if (has(s, 'hexe')) st.push('hexe');
    s.steps = st;
  }
  s.stepIdx = -1;
  enterStep(s, 0, `Nacht ${s.night}: Die Nacht bricht herein. Alle schließen die Augen.`);
}

function enterStep(s: WState, idx: number, prefix: string) {
  s.stepIdx = idx;
  const step = s.steps[idx];
  if (!step) return;
  if (step === 'pass1' || step === 'pass2') { s.passOrder = living(s); s.passIdx = 0; }
  if (step === 'lovers') s.loversAck = s.names.map(() => false);
  say(s, `${prefix} ${WAKE[step]}`.trim());
}

function finishWolves(s: WState, rng: Rng) {
  const counts = s.names.map((_, i) => s.wolfVotes.filter((v) => v === i).length);
  s.wolfTarget = plurality(counts, rng).target;
}

function advanceStep(s: WState, rng: Rng) {
  const step = s.steps[s.stepIdx];
  if (step === 'werwoelfe' || step === 'pass1') finishWolves(s, rng);
  const next = s.stepIdx + 1;
  if (next < s.steps.length) enterStep(s, next, SLEEP[step]);
  else resolveNight(s, SLEEP[step]);
}

function stepComplete(s: WState): boolean {
  const step = s.steps[s.stepIdx];
  switch (step) {
    case 'amor': return s.lovers !== null;
    case 'lovers': return !s.lovers || s.lovers.every((l) => s.loversAck[l] || !s.alive[l]);
    case 'heiler': return s.protect !== null;
    case 'seherin': return s.seerAck;
    case 'werwoelfe': return aliveWith(s, 'werwolf').every((w) => s.wolfVotes[w] !== null);
    case 'hexe': return s.witchDone;
    case 'pass1': case 'pass2': return s.passIdx >= s.passOrder.length;
  }
  return false;
}

function maybeAdvance(s: WState, rng: Rng) {
  if (s.phase === 'night' && !s.narrator && stepComplete(s)) advanceStep(s, rng);
}

function resolveNight(s: WState, prefix: string) {
  s.lastDeaths = [];
  s.phase = 'dawn';
  if (s.wolfTarget !== null && s.wolfTarget !== s.protect && !s.witchHeal) kill(s, s.wolfTarget, 'werwolf');
  if (s.witchPoison !== null) kill(s, s.witchPoison, 'gift');
  s.lastProtect = s.protect;
  s.day++;
  s.resume = 'day';
  say(s, `${prefix} Es wird Morgen, das Dorf erwacht. ${deathText(s, s.lastDeaths)}`.trim());
}

/** Nach einer Ergebnis-Anzeige: Auslöser (Jäger, Hauptmann) abarbeiten, Sieg prüfen, weiter. */
function proceed(s: WState) {
  // Auslöser ohne mögliche Wahl verfallen (z. B. niemand mehr am Leben).
  while (s.triggers.length && living(s).filter((i) => i !== s.triggers[0].seat).length === 0) s.triggers.shift();
  if (s.triggers.length) {
    s.phase = 'trigger';
    const t = s.triggers[0];
    if (t.kind === 'hunter') say(s, `${name(s, t.seat)} war der Jäger und nimmt mit dem letzten Schuss jemanden mit.`);
    if (t.kind === 'captain') say(s, `${name(s, t.seat)} war Hauptmann und bestimmt eine Nachfolge.`);
    return;
  }
  const w = checkWin(s);
  if (w) {
    s.winner = w;
    s.phase = 'over';
    say(s, w === 'dorf' ? 'Alle Werwölfe sind tot. Das Dorf hat gewonnen!' : w === 'werwolf' ? 'Die Werwölfe haben das Dorf übernommen. Die Werwölfe gewinnen!' : 'Nur die Verliebten sind übrig – die Liebe gewinnt!');
    return;
  }
  if (s.resume === 'day') {
    s.votes = s.names.map(() => null);
    if (s.config.hauptmann && !s.captainElected) { s.phase = 'election'; say(s, 'Das Dorf wählt einen Hauptmann. Seine Stimme zählt doppelt.'); }
    else { s.phase = 'vote'; say(s, `Tag ${s.day}: Diskutiert und stimmt ab, wer verurteilt wird.`); }
  } else startNight(s);
}

function execute(s: WState, target: number | null, text: string) {
  s.lastDeaths = [];
  if (target !== null) kill(s, target, 'dorf');
  s.phase = 'dusk';
  s.resume = 'night';
  say(s, `${text} ${target !== null ? deathText(s, s.lastDeaths) : ''}`.trim());
}

function resolveVote(s: WState, rng: Rng) {
  const counts = s.names.map(() => 0);
  s.votes.forEach((v, voter) => { if (v !== null && s.alive[voter]) counts[v] += s.config.hauptmann && s.captain === voter ? 2 : 1; });
  const max = Math.max(0, ...counts);
  const top = counts.map((c, i) => (c === max && max > 0 ? i : -1)).filter((i) => i >= 0);
  if (top.length === 1) {
    s.lastVote = { kind: 'vote', votes: s.votes.slice(), counts, target: top[0], tie: null, text: `${name(s, top[0])} wird verurteilt.` };
    execute(s, top[0], `Das Dorf hat entschieden: ${name(s, top[0])}.`);
    return;
  }
  if (top.length > 1 && s.config.hauptmann && s.captain !== null && s.alive[s.captain]) {
    s.lastVote = { kind: 'vote', votes: s.votes.slice(), counts, target: null, tie: top, text: `Gleichstand – Hauptmann ${name(s, s.captain)} entscheidet.` };
    s.triggers.unshift({ kind: 'tie', seat: s.captain, options: top });
    s.phase = 'trigger';
    say(s, `Gleichstand zwischen ${top.map((i) => name(s, i)).join(' und ')}. Der Hauptmann entscheidet.`);
    return;
  }
  s.lastVote = { kind: 'vote', votes: s.votes.slice(), counts, target: null, tie: top.length ? top : null, text: top.length ? 'Gleichstand – heute stirbt niemand.' : 'Keine Stimmen – heute stirbt niemand.' };
  execute(s, null, s.lastVote.text);
  void rng;
}

function resolveElection(s: WState, rng: Rng) {
  const counts = s.names.map((_, i) => s.votes.filter((v, voter) => v === i && s.alive[voter]).length);
  const r = plurality(counts, rng);
  const target = r.target ?? living(s)[pickIndex(rng, living(s).length)];
  s.captain = target;
  s.captainElected = true;
  const text = `${name(s, target)} ist Hauptmann${r.tie ? ' (Gleichstand – per Los)' : ''}.`;
  s.lastVote = { kind: 'election', votes: s.votes.slice(), counts, target, tie: r.tie, text };
  s.votes = s.names.map(() => null);
  s.phase = 'vote';
  say(s, `${text} Tag ${s.day}: Diskutiert und stimmt ab, wer verurteilt wird.`);
}

/* ---------- Spieldefinition ---------- */
export const werwolf: GameDef<WState, WAction, WerwolfConfig> = {
  id: 'werwolf',
  defaultConfig: DEFAULT_CONFIG.werwolf,
  usesNarrator: (c) => !!c?.narrator,
  setup(names, config, mode, rng) {
    const roles = shuffle(roleSet(names.length, config), rng);
    const s: WState = {
      names, config, mode, narrator: config.narrator, passMode: mode === 'local' && !config.narrator,
      roles, alive: names.map(() => true), phase: 'reveal', ready: names.map(() => false), revealIdx: 0,
      night: 0, day: 0, steps: [], stepIdx: 0, passOrder: [], passIdx: 0,
      lovers: null, loversAck: names.map(() => false), protect: null, lastProtect: null,
      seerTarget: null, seerAck: false, seerLog: [], wolfVotes: names.map(() => null), wolfTarget: null,
      girlPeeked: false, girlLog: [], girlSpotted: null, potions: { heal: true, poison: true },
      witchDone: false, witchHeal: false, witchPoison: null, captain: null, captainElected: false,
      votes: names.map(() => null), lastVote: null, triggers: [], resume: 'day', deaths: [], lastDeaths: [],
      event: null, announce: { n: 0, text: 'Jede Person schaut sich geheim ihre Rolle an.' }, winner: null,
    };
    return s;
  },
  action(s0, seat, a, ctx) {
    if (s0.phase === 'over') fail('Das Spiel ist vorbei.');
    const s = clone(s0);
    const rng = ctx.rng;
    const narr = seat === NARRATOR;
    if (narr && !s.narrator) fail('Dieses Spiel hat keine Spielleitung.');
    // Wer moderieren darf: Spielleitung – oder ohne Spielleitung der Host bzw. lokal alle.
    const ctrl = narr || (!s.narrator && (ctx.isHost || s.mode === 'local'));
    const me = seat >= 0 ? s.roles[seat] : null;
    const meAlive = seat >= 0 && s.alive[seat];
    const step = s.phase === 'night' ? s.steps[s.stepIdx] : null;
    const passSeat = step === 'pass1' || step === 'pass2' ? s.passOrder[s.passIdx] : null;
    const actingAs = (role: Role) => {
      if (narr) return true;
      if (!meAlive || me !== role) return false;
      return passSeat === null || passSeat === seat;
    };

    switch (a.type) {
      case 'ready': {
        if (s.phase !== 'reveal' || seat < 0) fail('Gerade nicht.');
        s.ready[seat] = true;
        if (!s.narrator && s.ready.every(Boolean)) startNight(s);
        return s;
      }
      case 'ack': {
        if (s.phase === 'reveal' && s.mode === 'local' && s.revealIdx < s.names.length) {
          s.ready[s.revealIdx] = true;
          s.revealIdx++;
          if (s.revealIdx >= s.names.length) { if (s.narrator) say(s, 'Alle kennen ihre Rolle. Gebt das Handy der Spielleitung.'); else startNight(s); }
          return s;
        }
        if (step === 'lovers') {
          if (!narr && !(meAlive && s.lovers?.includes(seat))) fail('Gerade nicht.');
          if (seat >= 0) s.loversAck[seat] = true;
          maybeAdvance(s, rng);
          return s;
        }
        if (step === 'seherin') {
          if (!actingAs('seherin')) fail('Gerade nicht.');
          if (s.seerTarget === null && !narr) fail('Wähle zuerst eine Person.');
          s.seerAck = true;
          maybeAdvance(s, rng);
          return s;
        }
        if (passSeat !== null) {
          if (seat !== passSeat) fail(`${name(s, passSeat)} hat gerade das Handy.`);
          if (step === 'pass1') {
            if (me === 'amor' && s.night === 1 && !s.lovers) fail('Wähle zuerst zwei Verliebte.');
            if (me === 'heiler' && s.protect === null) fail('Wähle zuerst, wen du schützt.');
            if (me === 'werwolf' && s.wolfVotes[seat] === null) fail('Wähle zuerst ein Opfer.');
          }
          if (step === 'pass2' && me === 'hexe') s.witchDone = true;
          s.passIdx++;
          maybeAdvance(s, rng);
          return s;
        }
        fail('Gerade gibt es nichts zu bestätigen.');
      }
      case 'next': {
        if (!ctrl) fail('Das entscheidet die Spielleitung bzw. der Host.');
        if (s.phase === 'reveal') { if (!s.narrator) fail('Warte, bis alle bereit sind.'); startNight(s); return s; }
        if (s.phase === 'night') {
          if (!s.narrator) fail('Die Nacht läuft automatisch weiter.');
          advanceStep(s, rng);
          return s;
        }
        if (s.phase === 'dawn' || s.phase === 'dusk') { proceed(s); return s; }
        fail('Gerade nicht.');
      }
      case 'force': {
        if (!ctrl) fail('Nur Spielleitung oder Host.');
        if (s.phase === 'reveal') { startNight(s); return s; }
        if (s.phase === 'night') { advanceStep(s, rng); return s; }
        if (s.phase === 'vote') { resolveVote(s, rng); return s; }
        if (s.phase === 'election') { resolveElection(s, rng); return s; }
        fail('Gerade nicht.');
      }
      case 'amor': {
        if (!(step === 'amor' || (step === 'pass1' && s.night === 1)) || !actingAs('amor')) fail('Gerade nicht.');
        if (s.lovers) fail('Die Verliebten stehen schon fest.');
        if (!validLiving(s, a.a) || !validLiving(s, a.b) || a.a === a.b) fail('Wähle zwei verschiedene Personen.');
        s.lovers = [a.a, a.b];
        maybeAdvance(s, rng);
        return s;
      }
      case 'protect': {
        if (!(step === 'heiler' || step === 'pass1') || !actingAs('heiler')) fail('Gerade nicht.');
        if (!validLiving(s, a.target)) fail('Ungültige Wahl.');
        if (!s.config.healerSameTwice && a.target === s.lastProtect) fail('Dieselbe Person darfst du nicht zweimal hintereinander schützen.');
        if (!s.config.healerSelf && seat >= 0 && a.target === seat) fail('Dich selbst darfst du nicht schützen.');
        s.protect = a.target;
        maybeAdvance(s, rng);
        return s;
      }
      case 'see': {
        if (!(step === 'seherin' || step === 'pass1') || !actingAs('seherin')) fail('Gerade nicht.');
        if (s.seerTarget !== null) fail('Du hast heute Nacht schon geschaut.');
        if (!validLiving(s, a.target) || a.target === seat) fail('Ungültige Wahl.');
        s.seerTarget = a.target;
        s.seerLog.push({ night: s.night, target: a.target, role: s.roles[a.target] });
        return s;
      }
      case 'wolf': {
        if (!(step === 'werwoelfe' || step === 'pass1') || !actingAs('werwolf')) fail('Gerade nicht.');
        if (!validLiving(s, a.target)) fail('Ungültiges Opfer.');
        if (narr) { aliveWith(s, 'werwolf').forEach((w) => { s.wolfVotes[w] = a.target; }); }
        else s.wolfVotes[seat] = a.target;
        maybeAdvance(s, rng);
        return s;
      }
      case 'peek': {
        if (!(step === 'werwoelfe' || step === 'pass1') || !actingAs('maedchen')) fail('Gerade nicht.');
        if (s.girlPeeked) fail('Du hast heute Nacht schon geblinzelt.');
        const wolves = aliveWith(s, 'werwolf');
        const wolf = wolves[pickIndex(rng, wolves.length)];
        const spotted = rng() * 100 < s.config.girlRisk;
        const girl = narr ? aliveWith(s, 'maedchen')[0] : seat;
        s.girlPeeked = true;
        s.girlLog.push({ night: s.night, wolf, spotted });
        if (spotted) s.girlSpotted = girl;
        return s;
      }
      case 'witch': {
        if (!(step === 'hexe' || step === 'pass2') || !actingAs('hexe')) fail('Gerade nicht.');
        if (s.witchDone) fail('Du hast dich heute schon entschieden.');
        if (a.heal && (!s.potions.heal || s.wolfTarget === null)) fail('Der Heiltrank ist nicht verfügbar.');
        if (a.poison !== null && (!s.potions.poison || !validLiving(s, a.poison))) fail('Der Gifttrank ist nicht verfügbar.');
        if (a.heal) { s.potions.heal = false; s.witchHeal = true; }
        if (a.poison !== null) { s.potions.poison = false; s.witchPoison = a.poison; }
        s.witchDone = true;
        maybeAdvance(s, rng);
        return s;
      }
      case 'electVote': case 'dayVote': {
        const ph = a.type === 'electVote' ? 'election' : 'vote';
        if (s.phase !== ph) fail('Gerade wird nicht abgestimmt.');
        if (!meAlive) fail('Nur Lebende stimmen ab.');
        if (!validLiving(s, a.target) || (a.type === 'dayVote' && a.target === seat)) fail('Ungültige Stimme.');
        s.votes[seat] = a.target;
        if (!s.narrator && living(s).every((i) => s.votes[i] !== null)) (ph === 'vote' ? resolveVote : resolveElection)(s, rng);
        return s;
      }
      case 'elect': {
        if (!ctrl || s.phase !== 'election') fail('Gerade nicht.');
        if (!validLiving(s, a.target)) fail('Ungültige Wahl.');
        s.votes = s.names.map(() => null);
        s.votes[a.target] = a.target;
        s.captain = a.target; s.captainElected = true;
        s.lastVote = { kind: 'election', votes: [], counts: [], target: a.target, tie: null, text: `${name(s, a.target)} ist Hauptmann.` };
        s.votes = s.names.map(() => null);
        s.phase = 'vote';
        say(s, `${name(s, a.target)} ist Hauptmann. Tag ${s.day}: Diskutiert und stimmt ab, wer verurteilt wird.`);
        return s;
      }
      case 'lynch': {
        if (!ctrl || s.phase !== 'vote') fail('Gerade nicht.');
        if (a.target !== null && !validLiving(s, a.target)) fail('Ungültige Wahl.');
        s.lastVote = { kind: 'vote', votes: [], counts: [], target: a.target, tie: null, text: a.target === null ? 'Heute stirbt niemand.' : `${name(s, a.target)} wird verurteilt.` };
        execute(s, a.target, a.target === null ? 'Das Dorf verschont heute alle.' : `Das Dorf hat entschieden: ${name(s, a.target)}.`);
        return s;
      }
      case 'shoot': case 'successor': case 'tiebreak': {
        if (s.phase !== 'trigger') fail('Gerade nicht.');
        const t = s.triggers[0];
        const kind = a.type === 'shoot' ? 'hunter' : a.type === 'successor' ? 'captain' : 'tie';
        if (t.kind !== kind) fail('Gerade nicht.');
        if (!narr && seat !== t.seat) fail(`${name(s, t.seat)} entscheidet.`);
        if (!validLiving(s, a.target) || (t.kind === 'tie' && !t.options.includes(a.target))) fail('Ungültige Wahl.');
        s.triggers.shift();
        if (t.kind === 'hunter') {
          s.lastDeaths = [];
          kill(s, a.target, 'jaeger');
          s.event = `${name(s, t.seat)} schießt: ${deathText(s, s.lastDeaths)}`;
          say(s, s.event);
          proceed(s);
        } else if (t.kind === 'captain') {
          s.captain = a.target;
          s.event = `${name(s, a.target)} ist neuer Hauptmann.`;
          say(s, s.event);
          proceed(s);
        } else {
          if (s.lastVote) { s.lastVote.target = a.target; s.lastVote.text = `Hauptmann entscheidet: ${name(s, a.target)}.`; }
          execute(s, a.target, `Der Hauptmann entscheidet: ${name(s, a.target)}.`);
        }
        return s;
      }
    }
    fail('Unbekannte Aktion.');
  },
  view(s, seat) {
    const isNarr = seat === NARRATOR;
    const over = s.phase === 'over';
    const ghost = seat !== null && seat >= 0 && !s.alive[seat] && s.config.deadSeeAll;
    const all = isNarr || over || ghost;
    const me = seat !== null && seat >= 0 ? s.roles[seat] : null;
    const step = s.phase === 'night' ? s.steps[s.stepIdx] ?? null : null;
    const pass = step === 'pass1' || step === 'pass2';
    const passSeat = pass ? s.passOrder[s.passIdx] ?? null : null;
    const knownRoles = s.names.map((_, i) => {
      if (all || i === seat) return s.roles[i];
      if (!s.alive[i] && s.config.revealRoles) return s.roles[i];
      if (me === 'werwolf' && s.roles[i] === 'werwolf') return 'werwolf';
      return null;
    });
    const wolfStep = step === 'werwoelfe' || step === 'pass1';
    const witchStep = step === 'hexe' || step === 'pass2';
    const iAmLover = seat !== null && s.lovers?.includes(seat);
    return {
      names: s.names, config: s.config, mode: s.mode, narrator: s.narrator, passMode: s.passMode,
      mySeat: seat, myRole: me, alive: s.alive, phase: s.phase, night: s.night, day: s.day,
      step, stepIdx: s.stepIdx, steps: s.steps, passSeat,
      ready: s.ready, revealIdx: s.revealIdx,
      roles: knownRoles,
      roleCounts: roleSet(s.names.length, s.config).reduce((acc, r) => ({ ...acc, [r]: (acc[r] ?? 0) + 1 }), {} as Record<string, number>),
      lovers: all || iAmLover ? s.lovers : null,
      wolfVotes: all || me === 'werwolf' ? s.wolfVotes : null,
      girlSpotted: all || me === 'werwolf' ? s.girlSpotted : null,
      seerLog: all || me === 'seherin' ? s.seerLog : [],
      seerTarget: all || me === 'seherin' ? s.seerTarget : null,
      girlLog: all || me === 'maedchen' ? s.girlLog : [],
      girlPeeked: all || me === 'maedchen' ? s.girlPeeked : false,
      protect: all || me === 'heiler' ? s.protect : null,
      lastProtect: all || me === 'heiler' ? s.lastProtect : null,
      potions: all || me === 'hexe' ? s.potions : null,
      witchDone: all || me === 'hexe' ? s.witchDone : false,
      // Das Opfer der Werwölfe sieht nur die Hexe in ihrem Schritt (und die Spielleitung).
      wolfTarget: all || (me === 'hexe' && witchStep) || (me === 'werwolf' && !wolfStep && s.phase === 'night') ? s.wolfTarget : null,
      witchHeal: all ? s.witchHeal : null, witchPoison: all ? s.witchPoison : null,
      loversAck: all ? s.loversAck : null,
      captain: s.captain,
      votes: s.votes.map((v, i) => (all || i === seat ? v : null)),
      voted: s.votes.map((v) => v !== null),
      lastVote: s.lastVote,
      trigger: s.triggers[0] ?? null,
      deaths: s.deaths, lastDeaths: s.lastDeaths, event: s.event,
      announce: s.announce, winner: s.winner,
    };
  },
  status(s) {
    const local = s.mode === 'local';
    const narrLocal = local && s.narrator;
    switch (s.phase) {
      case 'reveal':
        if (local && s.revealIdx < s.names.length) return { actor: s.revealIdx, privateFor: s.revealIdx, over: false, hint: `${s.names[s.revealIdx]} schaut sich die Rolle an` };
        return { actor: s.narrator ? NARRATOR : null, privateFor: narrLocal ? NARRATOR : null, over: false, hint: s.narrator ? 'Spielleitung startet die erste Nacht' : 'Alle schauen sich ihre Rolle an' };
      case 'night': {
        const step = s.steps[s.stepIdx];
        if (step === 'pass1' || step === 'pass2') {
          const p = s.passOrder[s.passIdx];
          return { actor: p, privateFor: p, over: false, hint: `Nacht ${s.night}: ${s.names[p]} ist allein am Handy` };
        }
        // Wer nachts wach ist, bleibt geheim: kein öffentlicher „actor“ (der Status geht an alle Clients).
        return { actor: narrLocal ? NARRATOR : null, privateFor: narrLocal ? NARRATOR : null, over: false, hint: `Nacht ${s.night}` };
      }
      case 'dawn': case 'dusk':
        return { actor: s.narrator ? NARRATOR : null, privateFor: narrLocal ? NARRATOR : null, over: false, hint: s.phase === 'dawn' ? `Morgen ${s.day}` : 'Abend im Dorf' };
      case 'trigger': {
        const t = s.triggers[0];
        return { actor: narrLocal ? NARRATOR : t.seat, privateFor: narrLocal ? NARRATOR : null, over: false, hint: t.kind === 'hunter' ? `Jäger ${s.names[t.seat]} zielt …` : t.kind === 'captain' ? `${s.names[t.seat]} bestimmt die Hauptmann-Nachfolge` : `Hauptmann ${s.names[t.seat]} entscheidet` };
      }
      case 'election': return { actor: narrLocal ? NARRATOR : null, privateFor: narrLocal ? NARRATOR : null, over: false, hint: 'Hauptmannwahl' };
      case 'vote': return { actor: narrLocal ? NARRATOR : null, privateFor: narrLocal ? NARRATOR : null, over: false, hint: `Tag ${s.day}: Abstimmung` };
      default: return { actor: null, privateFor: narrLocal ? NARRATOR : null, over: true, hint: 'Spiel vorbei' };
    }
  },
};
export type WView = ReturnType<typeof werwolf.view> & Record<string, any>;
export const roleOf = (r: Role) => ROLE_INFO[r];
