"""Verifica las fórmulas de js/dist.js contra scipy.stats.

Uso (desde la raíz del repo):
    conda env create -f tests/environment.yml   # solo la primera vez
    conda run -n stats-dist python tests/verify_scipy.py

Comprueba, para una malla de parámetros:
  1. PMF/PDF y CDF punto por punto (tolerancia relativa 1e-9).
  2. Media y varianza (incluido ∞ en la Pareto).
  3. Cuantiles (usados para los ejes).
  4. Que los muestreadores generen la distribución correcta (KS / χ²).
  5. La identidad Poisson–Gamma: P(T_k ≤ t) = P(N(t) ≥ k).
"""

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import stats

ROOT = Path(__file__).resolve().parent.parent
REL_TOL = 1e-9
ABS_TOL = 1e-13
P_MIN = 1e-4  # umbral de p-valor para las pruebas de muestreo (semillas fijas)
N_SAMPLES = 20_000


def scipy_dist(name, p):
    """Mapeo de nuestra parametrización a scipy.stats."""
    if name == "binomial":
        return stats.binom(p["n"], p["p"])
    if name == "geometric":  # scipy.geom ya cuenta ensayos totales (1, 2, …)
        return stats.geom(p["p"])
    if name == "negbinomial":  # scipy.nbinom cuenta fallos → desplazar k
        return stats.nbinom(p["k"], p["p"], loc=p["k"])
    if name == "poisson":
        return stats.poisson(p["lambda"])
    if name == "gamma":
        return stats.gamma(a=p["k"], scale=90 / p["lambda"])
    if name == "exponential":
        return stats.expon(scale=90 / p["lambda"])
    if name == "normal":
        return stats.norm(p["mu"], p["sigma"])
    if name == "lognormal":
        return stats.lognorm(s=p["sigma"], scale=p["median"])
    if name == "pareto":
        return stats.pareto(b=p["alpha"], scale=p["xm"])
    if name == "weibull":
        return stats.weibull_min(c=p["k"], scale=p["lambda"])
    if name == "gumbel":
        return stats.gumbel_r(loc=p["mu"], scale=p["beta"])
    if name == "beta":
        return stats.beta(p["a"], p["b"])
    if name == "hypergeom":  # scipy: hypergeom(M=total, n=éxitos, N=extracciones)
        return stats.hypergeom(M=p["N"], n=p["K"], N=p["n"])
    if name == "betabinom":
        return stats.betabinom(p["n"], p["a"], p["b"])
    raise ValueError(name)


DISCRETE = {"binomial", "geometric", "negbinomial", "poisson", "betabinom", "hypergeom"}
NO_SAMPLER = {"beta", "betabinom"}

CASES = {
    "binomial": [dict(n=1, p=0.5), dict(n=10, p=0.75), dict(n=10, p=0.05), dict(n=50, p=0.97)],
    "geometric": [dict(p=0.05), dict(p=0.3), dict(p=0.9)],
    "negbinomial": [dict(k=1, p=0.3), dict(k=3, p=0.4), dict(k=8, p=0.1), dict(k=5, p=0.85)],
    "poisson": [dict(**{"lambda": 0.2}), dict(**{"lambda": 2.6}), dict(**{"lambda": 8}), dict(**{"lambda": 15})],
    "gamma": [dict(k=1, **{"lambda": 2.6}), dict(k=2, **{"lambda": 2.6}), dict(k=5, **{"lambda": 0.5}), dict(k=10, **{"lambda": 6})],
    "exponential": [dict(**{"lambda": 0.5}), dict(**{"lambda": 2.6}), dict(**{"lambda": 6})],
    "normal": [dict(mu=178, sigma=7), dict(mu=0, sigma=1), dict(mu=170, sigma=15)],
    "lognormal": [dict(median=8, sigma=0.3), dict(median=8, sigma=0.8), dict(median=2, sigma=1.5)],
    "pareto": [dict(xm=50, alpha=0.8), dict(xm=50, alpha=1.5), dict(xm=50, alpha=2.5), dict(xm=10, alpha=5)],
    "weibull": [dict(k=0.6, **{"lambda": 18}), dict(k=1, **{"lambda": 18}), dict(k=1.5, **{"lambda": 18}), dict(k=3.5, **{"lambda": 6})],
    "gumbel": [dict(mu=110, beta=6), dict(mu=0, beta=1)],
    "beta": [dict(a=1, b=1), dict(a=0.5, b=0.5), dict(a=8, b=2), dict(a=30, b=12), dict(a=2.5, b=7.3)],
    "hypergeom": [dict(N=23, K=6, n=11), dict(N=15, K=10, n=15), dict(N=30, K=1, n=5), dict(N=20, K=10, n=12), dict(N=15, K=10, n=8)],
    "betabinom": [dict(n=5, a=1, b=1), dict(n=10, a=8, b=2), dict(n=20, a=30, b=12)],
}

QS = [0.001, 0.01, 0.25, 0.5, 0.75, 0.99, 0.995]


def grid(name, d):
    """Puntos donde comparar: todo el soporte relevante + puntos fuera de él."""
    lo, hi = d.ppf(1e-7), d.ppf(1 - 1e-7)
    if name in DISCRETE:
        lo = int(max(lo, d.support()[0]))
        xs = list(range(lo, int(hi) + 1))
        xs += [lo - 1, lo - 0.5, lo + 0.5, lo + 2.3]  # fuera del soporte y no enteros
        return [float(x) for x in xs]
    xs = list(np.linspace(lo, hi, 60))
    a, b = d.support()
    span = hi - lo
    if np.isfinite(a):
        xs += [a - 0.1 * span, a - 1e-9]
    if np.isfinite(b):
        xs += [b + 0.1 * span]
    return [float(x) for x in xs]


def from_js(v):
    return float(v) if not isinstance(v, str) else float(v.replace("Infinity", "inf"))


def close(js, ref, rel=REL_TOL, abs_=ABS_TOL):
    if math.isinf(ref) or math.isinf(js):
        return js == ref
    return abs(js - ref) <= max(abs_, rel * abs(ref))


def main():
    # Construir la solicitud para Node
    evals, quants, samples = [], [], []
    meta = []
    for name, plist in CASES.items():
        for i, p in enumerate(plist):
            d = scipy_dist(name, p)
            xs = grid(name, d)
            evals.append(dict(dist=name, params=p, xs=xs))
            quants.append(dict(dist=name, params=p, qs=QS))
            meta.append((name, p, d, xs))
            if name not in NO_SAMPLER:
                samples.append(dict(dist=name, params=p, n=N_SAMPLES, seed=1000 + 17 * len(samples)))

    proc = subprocess.run(
        ["node", str(ROOT / "tests" / "js_eval.mjs")],
        input=json.dumps(dict(evals=evals, quantiles=quants, samples=samples)),
        capture_output=True, text=True, check=True,
    )
    res = json.loads(proc.stdout)

    failures = []
    n_checks = 0

    # 1-3. Densidad, CDF, momentos, cuantiles
    for (name, p, d, xs), ev, qv in zip(meta, res["evals"], res["quantiles"]):
        tag = f"{name}{p}"
        ref_dens = d.pmf(xs) if name in DISCRETE else d.pdf(xs)
        # CDF discreta: F(x) = F(⌊x⌋). (scipy.hypergeom.cdf devuelve nan en x no enteros.)
        ref_cdf = d.cdf(np.floor(xs)) if name in DISCRETE else d.cdf(xs)
        for x, js, ref in zip(xs, ev["dens"], ref_dens):
            n_checks += 1
            if not close(from_js(js), float(ref)):
                failures.append(f"{tag} densidad x={x}: js={js} scipy={ref}")
        for x, js, ref in zip(xs, ev["cdf"], ref_cdf):
            n_checks += 1
            if not close(from_js(js), float(ref)):
                failures.append(f"{tag} cdf x={x}: js={js} scipy={ref}")
        m_ref, v_ref = (float(v) for v in d.stats(moments="mv"))
        # scipy devuelve nan cuando el momento diverge; nosotros usamos ∞
        if name == "pareto":
            m_ref = m_ref if p["alpha"] > 1 else math.inf
            v_ref = v_ref if p["alpha"] > 2 else math.inf
        for label, js, ref in (("media", ev["mean"], m_ref), ("varianza", ev["variance"], v_ref)):
            n_checks += 1
            if not close(from_js(js), ref, rel=1e-10):
                failures.append(f"{tag} {label}: js={js} scipy={ref}")
        for q, js in zip(QS, qv):
            n_checks += 1
            ref = float(d.ppf(q))
            if not close(from_js(js), ref, rel=1e-8, abs_=1e-9):
                failures.append(f"{tag} cuantil q={q}: js={js} scipy={ref}")

    # 4. Muestreadores
    si = 0
    for name, p, d, _ in meta:
        if name in NO_SAMPLER:
            continue
        x = np.asarray(res["samples"][si], dtype=float)
        si += 1
        n_checks += 1
        if name in DISCRETE:
            pval = chi2_discrete(x, d)
            test = "χ²"
        else:
            pval = stats.kstest(x, d.cdf).pvalue
            test = "KS"
        status = "ok" if pval > P_MIN else "FALLA"
        print(f"  muestreo {name}{p}: {test} p={pval:.3g} [{status}]")
        if pval <= P_MIN:
            failures.append(f"{name}{p} muestreo: {test} p={pval:.3g}")

    # 5. Identidad Poisson–Gamma (con scipy como referencia de ambos lados)
    for k in (1, 2, 3, 5):
        for lam in (1.0, 2.6, 5.0):
            for t in (10, 45, 90, 200):
                n_checks += 1
                lhs = stats.gamma(a=k, scale=90 / lam).cdf(t)
                rhs = stats.poisson(lam * t / 90).sf(k - 1)
                if not close(lhs, rhs):
                    failures.append(f"Poisson–Gamma k={k} λ={lam} t={t}: {lhs} vs {rhs}")

    print(f"\n{n_checks} comprobaciones, {len(failures)} fallas")
    for f in failures[:40]:
        print("  ✗", f)
    sys.exit(1 if failures else 0)


def chi2_discrete(x, d):
    """χ² de bondad de ajuste, agrupando celdas hasta tener esperados ≥ 5."""
    n = len(x)
    lo, hi = int(x.min()), int(x.max())
    values = np.arange(lo, hi + 1)
    obs = np.array([(x == v).sum() for v in values], dtype=float)
    # Acumular las colas en la primera y la última celda
    exp = d.pmf(values) * n
    exp[0] = d.cdf(lo) * n
    exp[-1] = d.sf(hi - 1) * n
    bins_o, bins_e, acc_o, acc_e = [], [], 0.0, 0.0
    for o, e in zip(obs, exp):
        acc_o += o
        acc_e += e
        if acc_e >= 5:
            bins_o.append(acc_o)
            bins_e.append(acc_e)
            acc_o = acc_e = 0.0
    if acc_e > 0:
        if bins_e:
            bins_o[-1] += acc_o
            bins_e[-1] += acc_e
        else:
            bins_o.append(acc_o)
            bins_e.append(acc_e)
    if len(bins_e) < 2:
        return 1.0
    bins_e = np.array(bins_e) * n / np.sum(bins_e)
    return stats.chisquare(bins_o, bins_e).pvalue


if __name__ == "__main__":
    main()
