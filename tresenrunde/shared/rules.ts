/**
 * ZENTRALE STELLE für Standardregeln und Hausvarianten aller Spiele.
 * Werte hier ändern → gilt lokal und online. Die Anleitungstexte (catalog.ts)
 * lesen diese Werte aus, damit die aktive Variante immer angezeigt wird.
 */
import type { Rank } from './cards';

export interface KingsRule { title: string; text: string }
export interface KingsCupConfig {
  /** Standard: der vierte König beendet die Runde. Sonst endet sie mit dem letzten Stapelkarte. */
  endOnFourthKing: boolean;
  rules: Record<Rank, KingsRule>;
}

export const KINGS_CUP_DEFAULT_RULES: Record<Rank, KingsRule> = {
  A: { title: 'Wasserfall', text: 'Alle nehmen reihum ab dir einen Schluck – oder sagen „Punkt“. Wer nicht mag, setzt aus.' },
  '2': { title: 'Du', text: 'Bestimme eine Person: Schluck oder ein Punkt auf ihrem Zettel.' },
  '3': { title: 'Ich', text: 'Du selbst: ein Schluck oder ein Punkt.' },
  '4': { title: 'Boden', text: 'Alle tippen auf den Boden. Wer zuletzt dran ist, bekommt einen Punkt.' },
  '5': { title: 'Daumen', text: 'Leg unauffällig einen Daumen auf den Tisch. Wer es zuletzt merkt, bekommt einen Punkt.' },
  '6': { title: 'Himmel', text: 'Alle zeigen nach oben. Die langsamste Hand bekommt einen Punkt.' },
  '7': { title: 'Kategorie', text: 'Nenne ein Thema (z. B. Käsesorten). Reihum Begriffe – wer stockt, bekommt einen Punkt.' },
  '8': { title: 'Partner', text: 'Wähle eine Partnerperson. Bis zur nächsten 8 bekommt sie bei dir jeden Punkt mit.' },
  '9': { title: 'Reim', text: 'Sag ein Wort, reihum wird gereimt. Wer keinen Reim findet, bekommt einen Punkt.' },
  '10': { title: 'Fragemeister', text: 'Bis zur nächsten 10: Wer auf deine Fragen antwortet, bekommt einen Punkt.' },
  J: { title: 'Neue Regel', text: 'Erfinde eine harmlose Tischregel, die bis zum Ende gilt (z. B. kein „ja“ sagen).' },
  Q: { title: 'Noch nie', text: 'Sag „Ich hab noch nie …“. Wer es schon getan hat, bekommt einen Punkt.' },
  K: { title: 'König', text: 'Du darfst dir eine Mini-Aufgabe für die Runde ausdenken. Beim vierten König ist Schluss.' },
};

export interface WerwolfConfig {
  /** true: eine Person ist Spielleitung (spielt nicht mit). false: die App erzählt und sagt an. */
  narrator: boolean;
  /** 0 = automatisch (etwa jede vierte Person). */
  wolves: number;
  roles: { seherin: boolean; hexe: boolean; jaeger: boolean; heiler: boolean; amor: boolean; maedchen: boolean };
  /** Hauptmann wird am ersten Tag gewählt, Stimme zählt doppelt, entscheidet Gleichstände. */
  hauptmann: boolean;
  /** Rolle Verstorbener wird allen gezeigt. */
  revealRoles: boolean;
  /** Werwölfe gewinnen, sobald sie mindestens so viele sind wie alle anderen. */
  wolvesWinOnParity: boolean;
  healerSameTwice: boolean;
  healerSelf: boolean;
  /** Risiko in Prozent, dass das Kleine Mädchen beim Blinzeln entdeckt wird. */
  girlRisk: number;
  /** Tote sehen online alle Rollen (Geistermodus). */
  deadSeeAll: boolean;
}
export interface BusfahrerConfig {
  /** Gleicher Wert bei Höher/Tiefer bzw. Innen/Außen zählt als falsch. */
  equalCountsWrong: boolean;
  finaleCards: number;
  finaleMaxAttempts: number;
}
export interface MaexchenConfig { lives: number; maexchenLoss: number }
export interface NochNieConfig { categories: ('locker' | 'peinlich')[]; rounds: number }
export interface WerEherConfig { rounds: number }
export interface ZehntausendConfig { target: number; minBank: number; finalRound: boolean }
export interface SchockenConfig { deckel: number }

export const DEFAULT_CONFIG = {
  kingscup: { endOnFourthKing: true, rules: KINGS_CUP_DEFAULT_RULES } as KingsCupConfig,
  werwolf: {
    narrator: false, wolves: 0,
    roles: { seherin: true, hexe: true, jaeger: true, heiler: true, amor: true, maedchen: true },
    hauptmann: true, revealRoles: true, wolvesWinOnParity: true, healerSameTwice: false, healerSelf: true,
    girlRisk: 25, deadSeeAll: true,
  } as WerwolfConfig,
  busfahrer: { equalCountsWrong: true, finaleCards: 5, finaleMaxAttempts: 3 } as BusfahrerConfig,
  maexchen: { lives: 3, maexchenLoss: 2 } as MaexchenConfig,
  nochnie: { categories: ['locker', 'peinlich'], rounds: 15 } as NochNieConfig,
  wereher: { rounds: 12 } as WerEherConfig,
  zehntausend: { target: 10000, minBank: 350, finalRound: true } as ZehntausendConfig,
  schocken: { deckel: 13 } as SchockenConfig,
};
