// Generador pseudoaleatorio con semilla (mulberry32).
// En la app la semilla es aleatoria; en las pruebas se fija para reproducibilidad.

/** Devuelve una función que produce uniformes en el intervalo abierto (0, 1). */
export function makeRng(seed = (Math.random() * 2 ** 32) >>> 0) {
  let a = seed >>> 0;
  return function uniform() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    // +0.5 evita exactamente 0 (log(0) = −∞ en la transformada inversa).
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
  };
}

/** Normal estándar por Box–Muller. */
export function standardNormal(rng) {
  const u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Exponencial con tasa `rate`. */
export function exponential(rng, rate) {
  return -Math.log(rng()) / rate;
}
