import { RANKS } from './cards';
import { DEFAULT_CONFIG } from './rules';
import type { GameId } from './types';

const clampInt = (v: unknown, def: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def;
const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
const str = (v: unknown, def: string, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : def);

/** Prüft eine (z. B. vom Host gesendete) Konfiguration und füllt Lücken mit Standardwerten. */
export function sanitizeConfig(id: GameId, raw: any): any {
  const c = raw && typeof raw === 'object' ? raw : {};
  switch (id) {
    case 'kingscup': {
      const d = DEFAULT_CONFIG.kingscup;
      const rules = Object.fromEntries(RANKS.map((r) => [r, {
        title: str(c.rules?.[r]?.title, d.rules[r].title, 30),
        text: str(c.rules?.[r]?.text, d.rules[r].text, 220),
      }]));
      return { endOnFourthKing: bool(c.endOnFourthKing, d.endOnFourthKing), rules };
    }
    case 'werwolf': {
      const d = DEFAULT_CONFIG.werwolf;
      const r = c.roles ?? {};
      return {
        narrator: bool(c.narrator, d.narrator), wolves: clampInt(c.wolves, 0, 0, 6),
        roles: Object.fromEntries(Object.keys(d.roles).map((k) => [k, bool(r[k], (d.roles as any)[k])])),
        hauptmann: bool(c.hauptmann, d.hauptmann), revealRoles: bool(c.revealRoles, d.revealRoles),
        wolvesWinOnParity: bool(c.wolvesWinOnParity, d.wolvesWinOnParity), healerSameTwice: bool(c.healerSameTwice, d.healerSameTwice),
        healerSelf: bool(c.healerSelf, d.healerSelf), girlRisk: clampInt(c.girlRisk, d.girlRisk, 0, 100), deadSeeAll: bool(c.deadSeeAll, d.deadSeeAll),
      };
    }
    case 'busfahrer':
      return {
        equalCountsWrong: bool(c.equalCountsWrong, true),
        finaleCards: clampInt(c.finaleCards, 5, 3, 7),
        finaleMaxAttempts: clampInt(c.finaleMaxAttempts, 3, 1, 10),
      };
    case 'maexchen':
      return { lives: clampInt(c.lives, 3, 1, 9), maexchenLoss: clampInt(c.maexchenLoss, 2, 1, 3) };
    case 'nochnie': {
      const cats = Array.isArray(c.categories) ? c.categories.filter((x: unknown) => x === 'locker' || x === 'peinlich') : [];
      return { categories: cats.length ? [...new Set(cats)] : ['locker', 'peinlich'], rounds: clampInt(c.rounds, 15, 3, 30) };
    }
    case 'wereher':
      return { rounds: clampInt(c.rounds, 12, 3, 30) };
    case 'zehntausend':
      return {
        target: clampInt(c.target, 10000, 1000, 20000),
        minBank: clampInt(c.minBank, 350, 0, 1000),
        finalRound: bool(c.finalRound, true),
      };
    case 'schocken':
      return { deckel: DEFAULT_CONFIG.schocken.deckel };
  }
}
