import { RANK_NAME, RANKS } from './cards';
import { ALL_VALUES, valueName } from './games/maexchen';
import { DEFAULT_CONFIG } from './rules';
import type { GameId } from './types';

export interface Section { title: string; items: string[] }
export interface GameMeta {
  id: GameId;
  name: string;
  short: string;
  min: number;
  max: number;
  groupText: string;
  color: string;
  /** Verdeckte Inhalte → lokal mit Weitergabebildschirm. */
  hasPrivate: boolean;
  variant(config: any): string;
  rules(config: any): Section[];
}

export const ROLE_LABEL: Record<string, string> = { seherin: 'Seherin', hexe: 'Hexe', jaeger: 'Jäger', heiler: 'Heiler', amor: 'Amor', maedchen: 'Kleines Mädchen' };
const NO_DRINK = 'Trinken ist immer freiwillig: Wasser, Softdrinks oder einfach Punkte zählen funktioniert genauso.';

export const CATALOG: GameMeta[] = [
  {
    id: 'kingscup', name: 'Kings Cup', short: 'Karte ziehen, Regel ausführen – bis der vierte König fällt.',
    min: 2, max: 12, groupText: '3–10 Personen', color: '#e0465b', hasPrivate: false,
    variant: (c) => (c.endOnFourthKing ? 'Standard: Der vierte König beendet die Runde.' : 'Hausregel: Es wird bis zur letzten Karte gespielt.'),
    rules: (c) => [
      { title: 'Ablauf', items: ['Reihum zieht jede Person eine Karte vom gemischten Stapel. Alle sehen die Karte.', 'Unter der Karte steht die Regel für diesen Kartenwert. Aufgaben sind mild und dürfen übersprungen werden.', c.endOnFourthKing ? 'Wer den vierten König zieht, beendet die Runde – ohne Trinkaufgabe.' : 'Die Runde endet, wenn der Stapel leer ist.'] },
      { title: 'Regeln je Kartenwert', items: RANKS.map((r) => `${RANK_NAME[r]}: ${c.rules[r].title} – ${c.rules[r].text}`) },
      { title: 'Hausregeln', items: ['Vor dem Start kann die Gruppe jede Regel ändern und als Hausregel speichern. Online gelten die Regeln des Hosts.', NO_DRINK] },
    ],
  },
  {
    id: 'werwolf', name: 'Werwolf', short: 'Nachts jagen die Wölfe, tagsüber sucht das Dorf die Schuldigen.',
    min: 5, max: 18, groupText: '6–16 Personen', color: '#5b3fd1', hasPrivate: true,
    variant: (c) => {
      const roles = Object.entries(c.roles).filter(([, on]) => on).map(([r]) => ROLE_LABEL[r]).join(', ');
      return `${c.narrator ? 'Mit Spielleitung' : 'Die App erzählt'}; Werwölfe: ${c.wolves || 'automatisch'}; Sonderrollen: ${roles || 'keine'}${c.hauptmann ? '; mit Hauptmann' : ''}${c.wolvesWinOnParity ? '; Wölfe gewinnen bei Gleichstand der Zahl' : ''}.`;
    },
    rules: (c) => [
      { title: 'Ziel', items: ['Das Dorf gewinnt, wenn alle Werwölfe tot sind.', c.wolvesWinOnParity ? 'Die Werwölfe gewinnen, sobald sie mindestens so viele sind wie alle anderen zusammen.' : 'Die Werwölfe gewinnen, wenn niemand außer ihnen übrig ist.', 'Sind ein Werwolf und ein Dorfmitglied verliebt und als Letzte übrig, gewinnt die Liebe.'] },
      { title: 'Spielleitung', items: [c.narrator ? 'Eine Person ist Spielleitung: Sie spielt nicht mit, sieht alle Rollen, liest die Ansagen vor und schaltet weiter.' : 'Die App ist die Spielleitung: Sie sagt per Sprachausgabe an, wer erwacht und einschläft, und schaltet automatisch weiter, sobald alle gehandelt haben.', 'Online sieht jede Person auf dem eigenen Handy ihre Rolle, ihre Infos und wer gestorben ist. Auf einem Handy wird das Gerät für geheime Momente weitergegeben.'] },
      { title: 'Nacht (in dieser Reihenfolge)', items: [
        ...(c.roles.amor ? ['Nur Nacht 1 – Amor verliebt zwei Personen; die Verliebten erkennen einander.'] : []),
        ...(c.roles.heiler ? [`Heiler schützt eine Person vor den Werwölfen${c.healerSameTwice ? '' : ' (nicht zweimal hintereinander dieselbe)'}${c.healerSelf ? ', auch sich selbst' : ''}.`] : []),
        ...(c.roles.seherin ? ['Seherin sieht die Rolle einer Person.'] : []),
        'Werwölfe wählen gemeinsam ein Opfer (Mehrheit, bei Gleichstand das Los).',
        ...(c.roles.maedchen ? [`Kleines Mädchen darf währenddessen blinzeln: Es erkennt einen Werwolf, wird aber mit ${c.girlRisk} % Wahrscheinlichkeit entdeckt – dann kennen die Werwölfe es.`] : []),
        ...(c.roles.hexe ? ['Hexe sieht das Opfer und kann einmal im Spiel heilen und einmal vergiften.'] : []),
      ] },
      { title: 'Tag', items: [`Am Morgen erfahren alle, wer gestorben ist${c.revealRoles ? ' – und welche Rolle die Person hatte' : ''}.`, ...(c.hauptmann ? ['Am ersten Tag wird ein Hauptmann gewählt. Seine Stimme zählt doppelt, bei Gleichstand entscheidet er. Stirbt er, bestimmt er eine Nachfolge.'] : []), 'Dann diskutiert das Dorf und stimmt ab. Wer die meisten Stimmen hat, wird verurteilt. Gleichstand ohne Hauptmann: niemand stirbt.', ...(c.roles.jaeger ? ['Stirbt der Jäger, nimmt er sofort eine Person mit.'] : []), ...(c.roles.amor ? ['Stirbt eine verliebte Person, stirbt die andere vor Kummer.'] : [])] },
      { title: 'Rollen', items: ['Dorfbewohner – keine Nachtaktion, aber eine Stimme.', 'Werwolf – kennt die anderen Wölfe und jagt nachts.', 'Seherin, Hexe, Jäger, Heiler, Amor, Kleines Mädchen – siehe oben.', 'Hauptmann – keine Karte, sondern ein Titel, den das Dorf vergibt.', 'Werwolf ist ein reines Rollenspiel: Es gibt keine Trinkregeln.'] },
    ],
  },
  {
    id: 'busfahrer', name: 'Busfahrer', short: 'Vier Kartenfragen, eine Pyramide und ein Finale für eine Person.',
    min: 2, max: 8, groupText: '2–8 Personen', color: '#f2c12e', hasPrivate: true,
    variant: (c) => `Hausvariante: ${c.equalCountsWrong ? 'gleicher Wert zählt als falsch' : 'gleicher Wert zählt als richtig'}; Finale mit ${c.finaleCards} Karten und höchstens ${c.finaleMaxAttempts} Versuchen.`,
    rules: (c) => [
      { title: 'Phase 1 – Vier Fragen', items: ['Reihum beantwortet jede Person vier Fragen zu ihrer nächsten Karte: Rot/Schwarz, Höher/Tiefer, Innerhalb/Außerhalb, Symbol.', 'Die Karten sind privat (online nur auf dem eigenen Gerät, lokal erst nach dem Weitergabebildschirm). Für jeden Fehlversuch gibt es einen Punkt.', c.equalCountsWrong ? 'Gleicher Wert zählt als falsch.' : 'Gleicher Wert zählt als richtig.'] },
      { title: 'Phase 2 – Pyramide', items: ['Zehn Karten liegen als Pyramide (4-3-2-1). Sie werden nacheinander aufgedeckt.', 'Wer eine Karte mit gleichem Wert auf der Hand hat, legt sie automatisch ab und verteilt Punkte an eine andere Person: Reihe 1 = 1 Punkt … Reihe 4 = 4 Punkte.'] },
      { title: 'Phase 3 – Finale', items: ['Busfahrer wird, wer die meisten Karten übrig hat (Gleichstand: mehr Punkte, dann das Los).', `Im Finale rät der Busfahrer bei einer Reihe von ${c.finaleCards} Karten jeweils „höher“ oder „tiefer“. Ein Fehler gibt einen Punkt und startet die Reihe neu.`, `Nach ${c.finaleMaxAttempts} Versuchen ist das Finale in jedem Fall vorbei. Wenig Punkte sind gut.`] },
      { title: 'Hinweis', items: [NO_DRINK] },
    ],
  },
  {
    id: 'maexchen', name: 'Mäxchen', short: 'Verdeckt würfeln, ansagen, bluffen. Glauben oder aufdecken?',
    min: 2, max: 10, groupText: '3–8 Personen', color: '#2a9df4', hasPrivate: true,
    variant: (c) => `Jede Person hat ${c.lives} Leben; bei Mäxchen kostet die Auflösung ${c.maexchenLoss}.`,
    rules: (c) => [
      { title: 'Ablauf', items: ['Du würfelst verdeckt mit zwei Würfeln, nur du siehst den Wurf. Dann sagst du einen Wert an – gern auch geflunkert.', 'Die nächste Person entscheidet: glauben oder aufdecken.', 'Glaubt sie, würfelt sie selbst verdeckt und muss eine höhere Ansage machen (Mindestansage: über der vorherigen).'] },
      { title: 'Rangfolge (hoch → niedrig)', items: ['Mäxchen (21: eine 2 und eine 1) ist der höchste Wurf und steht über allen Paaren.', 'Danach die Pasche: 66, 55, 44, 33, 22, 11.', 'Danach alle übrigen Würfe, höhere Zahl vorn: 65, 64, 63, 62, 61, 54, 53 … bis 31 als niedrigster Wurf.', `Gültige Ansagen von niedrig nach hoch: ${ALL_VALUES.map(valueName).join(', ')}.`] },
      { title: 'Aufdecken', items: ['Ist der echte Wurf mindestens so hoch wie die Ansage, verliert die aufdeckende Person ein Leben. Sonst verliert die ansagende Person.', `Ist Mäxchen angesagt oder gewürfelt, kostet die Auflösung ${c.maexchenLoss} Leben. Wer ein angesagtes Mäxchen glaubt, verliert 1 Leben (überbieten geht nicht).`, 'Wer verliert, beginnt die nächste Runde ohne Mindestansage.', 'Wer kein Leben mehr hat, verliert das Spiel – die Runde ist zu Ende.'] },
      { title: 'Hinweis', items: [NO_DRINK] },
    ],
  },
  {
    id: 'nochnie', name: 'Ich hab noch nie', short: 'Aussagen vorlesen und ehrlich sein – locker oder peinlich.',
    min: 2, max: 20, groupText: '3–15 Personen', color: '#e94fae', hasPrivate: false,
    variant: (c) => `Kategorien: ${c.categories.map((x: string) => (x === 'locker' ? 'Locker' : 'Peinlich')).join(' + ')}; ${c.rounds} Aussagen pro Runde.`,
    rules: (c) => [
      { title: 'Ein Handy', items: ['Die App zeigt eine Aussage. Eine Person liest sie vor.', 'Wer es schon getan hat, zeigt es (z. B. Hand heben oder Punkt notieren).', 'Mit „Nächste“ geht es weiter, „Überspringen“ wechselt die Aussage ohne Wertung.'] },
      { title: 'Online', items: ['Alle antworten auf dem eigenen Gerät: „Hab ich schon“, „Noch nie“ oder „Aussetzen“.', 'Erst wenn alle abgestimmt haben (oder der Host auswertet), erscheint nur die Gesamtauswertung – niemand sieht einzelne Antworten.', `Nach ${c.rounds} Aussagen ist die Runde vorbei.`] },
      { title: 'Hinweis', items: [NO_DRINK] },
    ],
  },
  {
    id: 'wereher', name: 'Wer würde eher?', short: 'Eine Frage, alle zeigen auf jemanden. Wer sammelt die meisten Titel?',
    min: 3, max: 20, groupText: '3–15 Personen', color: '#21b8c9', hasPrivate: false,
    variant: (c) => `${c.rounds} Fragen pro Runde; Gleichstand entscheidet das Los.`,
    rules: (c) => [
      { title: 'Ein Handy', items: ['Die App zeigt eine Frage. Auf „3, 2, 1“ zeigen alle gleichzeitig auf eine Person.', 'Tragt ein, wer die meisten Finger abbekommen hat. Bei Gleichstand mehrere wählen – das Los entscheidet sichtbar.'] },
      { title: 'Online', items: ['Alle wählen auf dem eigenen Handy eine Person (auch sich selbst).', 'Nach der Abstimmung sehen alle die Stimmen pro Person. Bei Gleichstand zieht die App sichtbar ein Los.'] },
      { title: 'Ende', items: [`Nach ${c.rounds} Fragen gibt es die Titelwertung.`, NO_DRINK] },
    ],
  },
  {
    id: 'zehntausend', name: '10.000', short: 'Sechs Würfel, Risiko oder sichern – wer knackt zuerst die Zehntausend?',
    min: 2, max: 8, groupText: '2–6 Personen', color: '#7a4ee0', hasPrivate: false,
    variant: (c) => `Ziel ${c.target.toLocaleString('de-DE')}; sichern ab ${c.minBank} Punkten im Zug${c.finalRound ? '; danach eine Schlussrunde' : ''}.`,
    rules: (c) => [
      { title: 'Zug', items: ['Würfle mit sechs Würfeln. Lege nach jedem Wurf mindestens einen wertenden Würfel zur Seite.', 'Danach: weiterwürfeln mit den übrigen Würfeln oder die Zugpunkte sichern.', 'Werten alle sechs Würfel, darfst du mit allen sechs weiterwürfeln.', 'Fehlwurf: Wirft keiner der Würfel Punkte, sind alle Zugpunkte verloren und die nächste Person ist dran.'] },
      { title: 'Wertung (nur innerhalb eines Wurfs)', items: ['Einzelne Eins = 100, einzelne Fünf = 50.', 'Dreierpasch = Augenzahl × 100 (drei Einsen = 1.000).', 'Jeder weitere gleiche Würfel verdoppelt: vier gleiche = ×2, fünf = ×4, sechs = ×8.', 'Straße 1-2-3-4-5-6 = 1.500. Drei Paare = 1.500 (beides nur mit allen sechs Würfeln eines Wurfs).', 'Andere Würfel werten nicht. Eine Auswahl mit nicht wertenden Würfeln wird abgelehnt.'] },
      { title: 'Ende', items: [`Sichern ist erst ab ${c.minBank} Punkten im Zug erlaubt.`, c.finalRound ? `Erreicht jemand ${c.target.toLocaleString('de-DE')} Punkte, haben alle anderen noch genau einen Zug (Schlussrunde). Danach gewinnt der höchste Stand, bei Gleichstand teilen sich die Besten den Sieg.` : `Wer zuerst ${c.target.toLocaleString('de-DE')} Punkte sichert, gewinnt.`, NO_DRINK] },
    ],
  },
  {
    id: 'schocken', name: 'Schocken', short: 'Drei Würfel, drei Würfe, dreizehn Deckel. Wer sie am Ende alle hat, verliert.',
    min: 2, max: 10, groupText: '3–8 Personen', color: '#2fae62', hasPrivate: false,
    variant: (c) => `Kneipenvariante mit ${c.deckel} Deckeln, eine Hälfte, ohne „Sechsen drehen“.`,
    rules: (c) => [
      { title: 'Zug', items: ['Du hast bis zu drei Würfe mit drei Würfeln. Nach jedem Wurf darfst du Würfel liegen lassen und den Rest neu werfen – oder aufhören.', 'Der Eröffner (verliert er, beginnt er die nächste Runde) legt mit seiner Wurfzahl fest, wie oft alle anderen in dieser Runde höchstens werfen dürfen.'] },
      { title: 'Rangfolge (hoch → niedrig)', items: ['Schock aus (1-1-1): Wer die Runde verliert, bekommt sofort alle Deckel – Spielende.', 'Schock 6 … Schock 2 (zwei Einsen + X): X Deckel.', 'General (drei gleiche, 6-6-6 vor 5-5-5 …): 3 Deckel.', 'Straße (z. B. 4-5-6 vor 3-4-5 …): 2 Deckel.', 'Alle anderen Würfe als Zahl, größte Augen vorn (z. B. 6-4-2 = 642): 1 Deckel.'] },
      { title: 'Deckel', items: [`Zuerst liegen ${c.deckel} Deckel in der Mitte. Der schlechteste Wurf der Runde bekommt so viele Deckel, wie der beste Wurf wert ist.`, 'Ist die Mitte leer, gibt der Beste die Deckel aus seinem Bestand an den Schlechtesten. Wer keine Deckel hat, ist raus und sicher.', `Wer alle ${c.deckel} Deckel hat, verliert das Spiel.`, 'Gleichstand: weniger Würfe ist besser; danach ist besser, wer früher geworfen hat.', NO_DRINK] },
    ],
  },
];

export const META: Record<GameId, GameMeta> = Object.fromEntries(CATALOG.map((m) => [m.id, m])) as Record<GameId, GameMeta>;
export const defaultConfigFor = (id: GameId) => JSON.parse(JSON.stringify(DEFAULT_CONFIG[id]));
