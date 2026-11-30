// Seeded RNG (mulberry32, public domain). The sim never uses Math.random:
// same seed + same inputs = same run, every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small helpers that all draw from a seeded rng, never from Math.random.
export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
