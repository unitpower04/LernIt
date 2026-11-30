/** Deterministischer Zufall (mulberry32) für Tests; der Server nutzt crypto. */
export type Rng = () => number;

export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Feste Folge von Werten (für Tests mit vorgegebenen Würfen). */
export function sequence(values: number[], fallback: Rng = seeded(1)): Rng {
  let i = 0;
  return () => (i < values.length ? values[i++] : fallback());
}

/** Liefert eine Rng, die genau die angegebenen Würfelaugen erzeugt. */
export function diceRng(faces: number[], fallback: Rng = seeded(7)): Rng {
  return sequence(faces.map((f) => (f - 1) / 6 + 0.0001), fallback);
}

export const randomRng: Rng = () => {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.getRandomValues) {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
};

export const die = (rng: Rng) => 1 + Math.floor(rng() * 6);
export const pickIndex = (rng: Rng, n: number) => Math.floor(rng() * n);

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
