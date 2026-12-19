// Distribuciones de probabilidad: densidad/masa, CDF, momentos y muestreo.
//
// Parametrizaciones (ver tabla en README.md):
//   binomial     {n, p}          goles en n penales
//   geometric    {p}             TIROS TOTALES hasta el 1er gol: 1, 2, 3, …
//   negbinomial  {k, p}          TIROS TOTALES hasta el k-ésimo gol: k, k+1, …
//   poisson      {lambda}        goles por partido (90 min)
//   gamma        {k, lambda}     minutos hasta el k-ésimo gol, λ en goles por partido
//   normal       {mu, sigma}
//   lognormal    {median, sigma} μ = ln(mediana)
//   pareto       {xm, alpha}
//   weibull      {k, lambda}     forma k, escala λ
//   gumbel       {mu, beta}      máximos (gumbel_r)
//   beta         {a, b}
//   betabinom    {n, a, b}
//   exponential  {lambda}        minutos hasta el 1er gol, λ en goles por partido
//   hypergeom    {N, K, n}       delanteros (K de N convocados) entre n titulares elegidos sin reemplazo
//
// Los muestreadores siguen la "historia" cuando es posible (penal por penal,
// tiro por tiro, goles que llegan en el tiempo) en lugar del algoritmo más rápido.

import { lgamma, lchoose, lbeta, gamma as gammaFn, gammaP, gammaQ, betaInc, normCdf, EULER_GAMMA } from './special.js';
import { standardNormal, exponential } from './rng.js';

const MATCH_MIN = 90;
const isInt = (x) => Number.isInteger(x);
const SQRT2PI = Math.sqrt(2 * Math.PI);

function binomialPmf(x, n, p) {
  if (!isInt(x) || x < 0 || x > n) return 0;
  if (p === 0) return x === 0 ? 1 : 0;
  if (p === 1) return x === n ? 1 : 0;
  return Math.exp(lchoose(n, x) + x * Math.log(p) + (n - x) * Math.log1p(-p));
}

function sumPmf(pmf, lo, x) {
  let s = 0;
  for (let i = lo; i <= Math.floor(x); i++) s += pmf(i);
  return Math.min(1, s);
}

export const DISTS = {
  binomial: {
    discrete: true,
    lower: () => 0,
    upper: ({ n }) => n,
    pmf: (x, { n, p }) => binomialPmf(x, n, p),
    cdf: (x, { n, p }) => (x < 0 ? 0 : x >= n ? 1 : sumPmf((i) => binomialPmf(i, n, p), 0, x)),
    mean: ({ n, p }) => n * p,
    variance: ({ n, p }) => n * p * (1 - p),
    sample(rng, { n, p }) {
      let goles = 0;
      for (let i = 0; i < n; i++) if (rng() < p) goles++;
      return goles;
    },
  },

  geometric: {
    discrete: true,
    lower: () => 1,
    upper: () => Infinity,
    pmf(x, { p }) {
      if (!isInt(x) || x < 1) return 0;
      if (p === 1) return x === 1 ? 1 : 0;
      return p * Math.exp((x - 1) * Math.log1p(-p));
    },
    cdf: (x, { p }) => (x < 1 ? 0 : -Math.expm1(Math.floor(x) * Math.log1p(-p))),
    mean: ({ p }) => 1 / p,
    variance: ({ p }) => (1 - p) / (p * p),
    sample(rng, { p }) {
      let tiros = 1;
      while (rng() >= p) tiros++;
      return tiros;
    },
  },

  negbinomial: {
    discrete: true,
    lower: ({ k }) => k,
    upper: () => Infinity,
    pmf(x, { k, p }) {
      if (!isInt(x) || x < k) return 0;
      if (p === 1) return x === k ? 1 : 0;
      return Math.exp(lchoose(x - 1, k - 1) + k * Math.log(p) + (x - k) * Math.log1p(-p));
    },
    // P(T ≤ x) = P(al menos k goles en x tiros) = I_p(k, x − k + 1)
    cdf: (x, { k, p }) => (x < k ? 0 : betaInc(p, k, Math.floor(x) - k + 1)),
    mean: ({ k, p }) => k / p,
    variance: ({ k, p }) => (k * (1 - p)) / (p * p),
    sample(rng, { k, p }) {
      let tiros = 0;
      let goles = 0;
      while (goles < k) {
        tiros++;
        if (rng() < p) goles++;
      }
      return tiros;
    },
  },

  poisson: {
    discrete: true,
    lower: () => 0,
    upper: () => Infinity,
    pmf(x, { lambda }) {
      if (!isInt(x) || x < 0) return 0;
      return Math.exp(x * Math.log(lambda) - lambda - lgamma(x + 1));
    },
    cdf: (x, { lambda }) => (x < 0 ? 0 : gammaQ(Math.floor(x) + 1, lambda)),
    mean: ({ lambda }) => lambda,
    variance: ({ lambda }) => lambda,
    // Goles que llegan al azar durante 90 minutos: tiempos entre goles exponenciales.
    // Es el mismo mecanismo que genera la Gamma (relación Poisson–Gamma).
    sample(rng, { lambda }) {
      const rate = lambda / MATCH_MIN;
      let t = exponential(rng, rate);
      let goles = 0;
      while (t <= MATCH_MIN) {
        goles++;
        t += exponential(rng, rate);
      }
      return goles;
    },
  },

  gamma: {
    discrete: false,
    lower: () => 0,
    upper: () => Infinity,
    pdf(x, { k, lambda }) {
      if (x < 0) return 0;
      const r = lambda / MATCH_MIN;
      if (x === 0) return k === 1 ? r : k < 1 ? Infinity : 0;
      return Math.exp(k * Math.log(r) + (k - 1) * Math.log(x) - r * x - lgamma(k));
    },
    cdf: (x, { k, lambda }) => (x <= 0 ? 0 : gammaP(k, (lambda / MATCH_MIN) * x)),
    mean: ({ k, lambda }) => (k * MATCH_MIN) / lambda,
    variance: ({ k, lambda }) => k * (MATCH_MIN / lambda) ** 2,
    // Suma de k esperas exponenciales entre goles (k entero: Erlang).
    sample(rng, { k, lambda }) {
      const rate = lambda / MATCH_MIN;
      let t = 0;
      for (let i = 0; i < k; i++) t += exponential(rng, rate);
      return t;
    },
  },

  hypergeom: {
    discrete: true,
    lower: ({ N, K, n }) => Math.max(0, n - (N - K)),
    upper: ({ K, n }) => Math.min(n, K),
    pmf(x, { N, K, n }) {
      if (!isInt(x) || x < Math.max(0, n - (N - K)) || x > Math.min(n, K)) return 0;
      return Math.exp(lchoose(K, x) + lchoose(N - K, n - x) - lchoose(N, n));
    },
    cdf(x, params) {
      const lo = DISTS.hypergeom.lower(params);
      if (x < lo) return 0;
      if (x >= DISTS.hypergeom.upper(params)) return 1;
      return sumPmf((i) => DISTS.hypergeom.pmf(i, params), lo, x);
    },
    mean: ({ N, K, n }) => (n * K) / N,
    variance: ({ N, K, n }) => ((n * K) / N) * ((N - K) / N) * ((N - n) / (N - 1)),
    // El DT elige a los titulares uno por uno, sin repetir: la probabilidad de que
    // el siguiente sea delantero depende de cuántos delanteros quedan.
    sample(rng, { N, K, n }) {
      let quedan = N;
      let delanteros = K;
      let x = 0;
      for (let i = 0; i < n; i++) {
        if (rng() < delanteros / quedan) {
          x++;
          delanteros--;
        }
        quedan--;
      }
      return x;
    },
  },

  exponential: {
    discrete: false,
    lower: () => 0,
    upper: () => Infinity,
    pdf: (x, { lambda }) => (x < 0 ? 0 : (lambda / MATCH_MIN) * Math.exp((-lambda / MATCH_MIN) * x)),
    cdf: (x, { lambda }) => (x <= 0 ? 0 : -Math.expm1((-lambda / MATCH_MIN) * x)),
    mean: ({ lambda }) => MATCH_MIN / lambda,
    variance: ({ lambda }) => (MATCH_MIN / lambda) ** 2,
    sample: (rng, { lambda }) => exponential(rng, lambda / MATCH_MIN),
  },

  normal: {
    discrete: false,
    lower: () => -Infinity,
    upper: () => Infinity,
    pdf: (x, { mu, sigma }) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2) / (sigma * SQRT2PI),
    cdf: (x, { mu, sigma }) => normCdf((x - mu) / sigma),
    mean: ({ mu }) => mu,
    variance: ({ sigma }) => sigma * sigma,
    sample: (rng, { mu, sigma }) => mu + sigma * standardNormal(rng),
  },

  lognormal: {
    discrete: false,
    lower: () => 0,
    upper: () => Infinity,
    pdf(x, { median, sigma }) {
      if (x <= 0) return 0;
      const z = (Math.log(x) - Math.log(median)) / sigma;
      return Math.exp(-0.5 * z * z) / (x * sigma * SQRT2PI);
    },
    cdf: (x, { median, sigma }) => (x <= 0 ? 0 : normCdf((Math.log(x) - Math.log(median)) / sigma)),
    mean: ({ median, sigma }) => median * Math.exp((sigma * sigma) / 2),
    variance: ({ median, sigma }) => Math.expm1(sigma * sigma) * median * median * Math.exp(sigma * sigma),
    sample: (rng, { median, sigma }) => median * Math.exp(sigma * standardNormal(rng)),
  },

  pareto: {
    discrete: false,
    lower: ({ xm }) => xm,
    upper: () => Infinity,
    pdf: (x, { xm, alpha }) => (x < xm ? 0 : (alpha * xm ** alpha) / x ** (alpha + 1)),
    cdf: (x, { xm, alpha }) => (x <= xm ? 0 : 1 - (xm / x) ** alpha),
    // Media infinita si α ≤ 1; varianza infinita si α ≤ 2.
    mean: ({ xm, alpha }) => (alpha > 1 ? (alpha * xm) / (alpha - 1) : Infinity),
    variance: ({ xm, alpha }) => (alpha > 2 ? (xm * xm * alpha) / ((alpha - 1) ** 2 * (alpha - 2)) : Infinity),
    sample: (rng, { xm, alpha }) => xm * rng() ** (-1 / alpha),
  },

  weibull: {
    discrete: false,
    lower: () => 0,
    upper: () => Infinity,
    pdf(x, { k, lambda }) {
      if (x < 0) return 0;
      if (x === 0) return k === 1 ? 1 / lambda : k < 1 ? Infinity : 0;
      const z = x / lambda;
      return (k / lambda) * z ** (k - 1) * Math.exp(-(z ** k));
    },
    cdf: (x, { k, lambda }) => (x <= 0 ? 0 : -Math.expm1(-((x / lambda) ** k))),
    mean: ({ k, lambda }) => lambda * gammaFn(1 + 1 / k),
    variance: ({ k, lambda }) => lambda * lambda * (gammaFn(1 + 2 / k) - gammaFn(1 + 1 / k) ** 2),
    sample: (rng, { k, lambda }) => lambda * (-Math.log(rng())) ** (1 / k),
  },

  gumbel: {
    discrete: false,
    lower: () => -Infinity,
    upper: () => Infinity,
    pdf(x, { mu, beta }) {
      const z = (x - mu) / beta;
      return Math.exp(-(z + Math.exp(-z))) / beta;
    },
    cdf: (x, { mu, beta }) => Math.exp(-Math.exp(-(x - mu) / beta)),
    mean: ({ mu, beta }) => mu + beta * EULER_GAMMA,
    variance: ({ beta }) => (Math.PI * Math.PI * beta * beta) / 6,
    sample: (rng, { mu, beta }) => mu - beta * Math.log(-Math.log(rng())),
  },

  beta: {
    discrete: false,
    lower: () => 0,
    upper: () => 1,
    pdf(x, { a, b }) {
      if (x < 0 || x > 1) return 0;
      if (x === 0) return a === 1 ? b : a < 1 ? Infinity : 0;
      if (x === 1) return b === 1 ? a : b < 1 ? Infinity : 0;
      return Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x) - lbeta(a, b));
    },
    cdf: (x, { a, b }) => betaInc(x, a, b),
    mean: ({ a, b }) => a / (a + b),
    variance: ({ a, b }) => (a * b) / ((a + b) ** 2 * (a + b + 1)),
  },

  betabinom: {
    discrete: true,
    lower: () => 0,
    upper: ({ n }) => n,
    pmf(x, { n, a, b }) {
      if (!isInt(x) || x < 0 || x > n) return 0;
      return Math.exp(lchoose(n, x) + lbeta(x + a, n - x + b) - lbeta(a, b));
    },
    cdf(x, params) {
      if (x < 0) return 0;
      if (x >= params.n) return 1;
      return sumPmf((i) => DISTS.betabinom.pmf(i, params), 0, x);
    },
    mean: ({ n, a, b }) => (n * a) / (a + b),
    variance: ({ n, a, b }) => (n * a * b * (a + b + n)) / ((a + b) ** 2 * (a + b + 1)),
  },
};

/** Densidad (continuas) o masa (discretas). */
export function density(name, x, params) {
  const d = DISTS[name];
  return d.discrete ? d.pmf(x, params) : d.pdf(x, params);
}

/**
 * Cuantil: el menor x con F(x) ≥ q. Se usa para elegir el rango de los ejes.
 * Discretas: búsqueda secuencial. Continuas: búsqueda por bisección.
 */
export function quantile(name, q, params) {
  const d = DISTS[name];
  const F = (x) => d.cdf(x, params);
  const lo0 = d.lower(params);
  const hi0 = d.upper(params);
  if (d.discrete) {
    let x = lo0;
    while (x < hi0 && F(x) < q && x - lo0 < 1e6) x++;
    return x;
  }
  // Acotar el intervalo [lo, hi] con F(lo) ≤ q ≤ F(hi).
  const m = d.mean(params);
  const v = d.variance(params);
  const step = isFinite(v) && v > 0 ? Math.sqrt(v) : isFinite(m) && m !== 0 ? Math.abs(m) : 1;
  const start = isFinite(m) ? m : isFinite(lo0) ? lo0 + step : 0;
  let lo = isFinite(lo0) ? lo0 : start - step;
  let hi = isFinite(hi0) ? hi0 : start + step;
  for (let i = 0; i < 200 && F(lo) > q; i++) lo -= step * 2 ** i;
  for (let i = 0; i < 200 && F(hi) < q; i++) hi += step * 2 ** i;
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (F(mid) < q) lo = mid;
    else hi = mid;
    if (hi - lo <= 1e-12 * Math.max(1, Math.abs(hi))) break;
  }
  return hi;
}
