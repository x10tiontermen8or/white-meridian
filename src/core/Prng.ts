const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 0.999999));
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  derive(salt: number): SeededRng {
    return new SeededRng(hashCombine(this.state, salt));
  }
}

export function hashCombine(a: number, b: number): number {
  let h = Math.imul((a ^ 0x9e3779b9) >>> 0, 0x85ebca6b) >>> 0;
  h = Math.imul((h ^ (b + 0x7f4a7c15)) >>> 0, 0xc2b2ae35) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function encodeSeedCode(seed: number): string {
  let value = (seed >>> 0) || 1;
  let code = '';
  for (let i = 0; i < 6; i++) {
    code = SEED_ALPHABET[value % SEED_ALPHABET.length] + code;
    value = Math.floor(value / SEED_ALPHABET.length) ^ ((i + 1) * 7);
    value = value >>> 0;
  }
  return code;
}

export function randomRunSeed(): number {
  return ((Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0) || 0x1a2b3c4d;
}
