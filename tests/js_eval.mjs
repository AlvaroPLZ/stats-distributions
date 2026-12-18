// Evalúa las funciones de js/dist.js sobre los casos que manda verify_scipy.py.
// Entrada (stdin, JSON): { evals: [...], quantiles: [...], samples: [...] }
// Salida (stdout, JSON): los resultados en el mismo orden.
import { DISTS, density, quantile } from '../js/dist.js';
import { makeRng } from '../js/rng.js';

const fin = (v) => (Number.isFinite(v) ? v : String(v)); // JSON no admite Infinity/NaN

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const req = JSON.parse(raw);

const out = {
  evals: req.evals.map(({ dist, params, xs }) => ({
    dens: xs.map((x) => fin(density(dist, x, params))),
    cdf: xs.map((x) => fin(DISTS[dist].cdf(x, params))),
    mean: fin(DISTS[dist].mean(params)),
    variance: fin(DISTS[dist].variance(params)),
  })),
  quantiles: req.quantiles.map(({ dist, params, qs }) => qs.map((q) => fin(quantile(dist, q, params)))),
  samples: req.samples.map(({ dist, params, n, seed }) => {
    const rng = makeRng(seed);
    return Array.from({ length: n }, () => DISTS[dist].sample(rng, params));
  }),
};
process.stdout.write(JSON.stringify(out));
