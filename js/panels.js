// Paneles de contraste entre distribuciones:
//   · Poisson ↔ Gamma: P(T_k ≤ t) = P(N(t) ≥ k), con un partido simulado en una línea de tiempo.
//   · Log-normal vs Pareto: misma mediana, colas muy distintas (escala log-log).
import { DISTS, density, quantile } from './dist.js';
import { makeRng, exponential } from './rng.js';
import { el, fmt, fmtFixed, renderMath, tex } from './ui.js';
import { baseLayout, plot, theme } from './plots.js';

function slider({ label, symbol, min, max, step, value, format, help, onInput }) {
  const id = `panel-${Math.random().toString(36).slice(2, 8)}`;
  const out = el('output', { for: id, text: format(value) });
  const range = el('input', { type: 'range', id, min, max, step, value });
  range.addEventListener('input', () => {
    out.textContent = format(Number(range.value));
    onInput(Number(range.value));
  });
  return el('div', { class: 'param' }, [
    el('div', { class: 'param-head' }, [el('label', { for: id, html: `${label} ${symbol ? `<span class="sym">${tex(symbol)}</span>` : ''}` }), out]),
    range,
    help ? el('p', { class: 'param-help', html: renderMath(help) }) : null,
  ]);
}

// ─────────────────────────── Poisson ↔ Gamma ───────────────────────────

export class PoissonGammaPanel {
  constructor(registry) {
    this.G = registry.get('gamma');
    this.P = registry.get('poisson');
    this.t = 90;
    this.initialized = false;
    this.rng = makeRng();
    this.match = null;
    // Diferido: si la λ de la Poisson cambia, la Gamma se sincroniza primero.
    const redraw = () => queueMicrotask(() => { this.match = null; if (this.initialized) this.draw(); });
    this.G.onParamChange(redraw);
    this.P.onParamChange(redraw);
  }

  get k() { return this.G.values.k; }
  get lambda() { return this.G.values.lambda; }

  build() {
    this.densDiv = el('div', { class: 'plot', role: 'img', 'aria-label': 'Densidad Gamma con el área hasta el minuto t sombreada' });
    this.poisDiv = el('div', { class: 'plot', role: 'img', 'aria-label': 'Distribución Poisson del número de goles hasta el minuto t' });
    this.identity = el('div', { class: 'identity', 'aria-live': 'polite' });
    this.paramsInfo = el('p', { class: 'param-help' });
    this.timeline = el('div', { class: 'timeline', 'aria-hidden': 'true' });
    this.matchText = el('p', { class: 'match-text', 'aria-live': 'polite' });

    const controls = el('div', { class: 'params' }, [
      el('h4', { text: 'Minuto de corte' }),
      slider({
        label: 'Minuto de juego', symbol: 't', min: 5, max: 270, step: 1, value: this.t,
        format: (v) => `${v} min`, help: 'Mira el reloj en el minuto $t$ (más de 90 = minutos acumulados en varios partidos).',
        onInput: (v) => { this.t = v; this.match = null; if (this.initialized) this.draw(); },
      }),
      this.paramsInfo,
    ]);

    this.root = el('article', { class: 'panel', id: 'poisson-gamma', 'aria-labelledby': 'pg-title' }, [
      el('p', { class: 'panel-kicker', text: 'Contraste' }),
      el('h3', { id: 'pg-title', text: 'La relación Poisson–Gamma' }),
      el('div', { class: 'dist-story', html: renderMath(`<p>Dos preguntas, un mismo evento: <strong>«el gol número
        $k$ ya cayó al minuto $t$»</strong> es exactamente lo mismo que <strong>«en los primeros $t$ minutos hubo
        al menos $k$ goles»</strong>. Por eso el área sombreada de la Gamma (izquierda) es igual a la suma de las
        barras resaltadas de la Poisson (derecha). Este panel usa $k$ y $\\lambda$ de la sección Gamma.</p>`) }),
      el('div', { class: 'panel-body' }, [
        el('div', { class: 'controls' }, [controls, this.identity]),
        el('div', { class: 'panel-plots' }, [
          el('div', {}, [el('h4', { html: 'Gamma: minuto del gol <em>k</em>' }), this.densDiv]),
          el('div', {}, [el('h4', { html: 'Poisson: goles hasta el minuto <em>t</em>' }), this.poisDiv]),
        ]),
      ]),
      el('div', { class: 'match' }, [
        el('div', { class: 'match-head' }, [
          el('h4', { text: 'Un partido simulado' }),
          el('button', { class: 'btn btn-primary btn-small', type: 'button', text: '⚽ Simular goles', onclick: () => { this.simulateMatch(); this.drawMatch(); } }),
        ]),
        this.timeline,
        this.matchText,
      ]),
    ]);
    return this.root;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;
    this.draw();
  }

  pause() {}

  simulateMatch() {
    const rate = this.lambda / 90;
    const horizon = Math.max(this.t, 90);
    const goals = [];
    let s = exponential(this.rng, rate);
    while (s <= horizon) {
      goals.push(s);
      s += exponential(this.rng, rate);
    }
    this.match = { goals, horizon };
  }

  draw() {
    const t = theme();
    const { k, lambda } = this;
    const g = { k, lambda };
    const mu = (lambda * this.t) / 90;
    const pGamma = DISTS.gamma.cdf(this.t, g);
    const pPois = 1 - DISTS.poisson.cdf(k - 1, { lambda: mu });

    this.paramsInfo.innerHTML = renderMath(`Gol número $k = ${k}$, ritmo $\\lambda = ${fmtFixed(lambda, 1)}$ goles por partido. Cámbialos en la sección Gamma.`);
    this.identity.innerHTML = `<h4>La identidad, con números</h4>` + tex(
      `\\underbrace{P(T_{${k}} \\le ${this.t})}_{\\text{Gamma}} = ${fmtFixed(pGamma, 4)}`, true,
    ) + tex(
      `\\underbrace{P\\big(N(${this.t}) \\ge ${k}\\big)}_{\\text{Poisson}(${fmt(mu, 2)})} = ${fmtFixed(pPois, 4)}`, true,
    ) + `<p class="param-help">${renderMath(`$N(t) \\sim \\text{Poisson}(\\lambda t / 90)$: en ${this.t} minutos se esperan ${fmt(mu, 2)} goles.`)}</p>`;

    // Gamma con área sombreada hasta t
    const hi = Math.max(this.t * 1.15, quantile('gamma', 0.995, g));
    const xs = Array.from({ length: 301 }, (_, i) => (hi * i) / 300);
    const ys = xs.map((x) => density('gamma', x, g));
    const xa = xs.filter((x) => x <= this.t).concat([this.t]);
    const ya = xa.map((x) => density('gamma', x, g));
    const L1 = baseLayout({ xTitle: 'Minuto del gol k (Tₖ)', yTitle: 'Densidad', height: 260 });
    L1.xaxis.range = [0, hi];
    L1.shapes = [{ type: 'line', xref: 'x', yref: 'paper', x0: this.t, x1: this.t, y0: 0, y1: 1, line: { color: t.mean, width: 2, dash: 'dash' } }];
    L1.annotations = [{ x: this.t, y: 1, xref: 'x', yref: 'paper', xanchor: 'left', yanchor: 'top', xshift: 4, text: `t = ${this.t}`, showarrow: false, font: { size: 11, color: t.mean } }];
    plot(this.densDiv, [
      { type: 'scatter', mode: 'lines', x: xa, y: ya, fill: 'tozeroy', fillcolor: t.band, line: { width: 0 }, name: `Área = ${fmtFixed(pGamma, 4)}`, hoverinfo: 'skip' },
      { type: 'scatter', mode: 'lines', x: xs, y: ys, name: 'Densidad Gamma', line: { color: t.theory, width: 2.5 }, hovertemplate: 'Minuto %{x:.1f}<br>f(t) = %{y:.4g}<extra></extra>' },
    ], L1);

    // Poisson(μ) con barras j ≥ k resaltadas
    const top = Math.max(k + 2, quantile('poisson', 0.998, { lambda: mu }));
    const js = Array.from({ length: top + 1 }, (_, j) => j);
    const ps = js.map((j) => density('poisson', j, { lambda: mu }));
    const L2 = baseLayout({ xTitle: 'Goles hasta el minuto t, N(t)', yTitle: 'Probabilidad', height: 260 });
    L2.xaxis.range = [-0.6, top + 0.6];
    if (top <= 24) L2.xaxis.dtick = 1;
    plot(this.poisDiv, [
      { type: 'bar', x: js.filter((j) => j < k), y: ps.filter((_, j) => j < k), name: `Menos de ${k}`, marker: { color: t.grid, line: { color: t.muted, width: 1 } }, hovertemplate: 'P(N = %{x}) = %{y:.4f}<extra></extra>' },
      { type: 'bar', x: js.filter((j) => j >= k), y: ps.filter((_, j) => j >= k), name: `${k} o más: suma = ${fmtFixed(pPois, 4)}`, marker: { color: t.theory }, hovertemplate: 'P(N = %{x}) = %{y:.4f}<extra></extra>' },
    ], L2);

    this.drawMatch();
  }

  drawMatch() {
    const { k } = this;
    const horizon = this.match ? this.match.horizon : Math.max(this.t, 90);
    const pos = (m) => `${(100 * m) / horizon}%`;
    const kids = [
      el('div', { class: 'tl-track' }),
      el('div', { class: `tl-cut${this.t > 0.8 * horizon ? ' tl-cut-left' : ''}`, style: `left:${pos(this.t)}` }, [el('span', { text: `t = ${this.t}′` })]),
    ];
    for (let m = 0; m <= horizon; m += horizon > 180 ? 45 : 15) {
      kids.push(el('span', { class: 'tl-tick', style: `left:${pos(m)}`, text: `${m}′` }));
    }
    if (!this.match) {
      this.timeline.replaceChildren(...kids);
      this.matchText.textContent = 'Presiona «Simular goles» para ver un partido: cada ⚽ es un gol en su minuto.';
      return;
    }
    const { goals } = this.match;
    goals.forEach((g, i) => {
      kids.push(el('span', { class: `tl-goal${i === k - 1 ? ' tl-k' : ''}`, style: `left:${pos(g)}`, title: `Gol #${i + 1}, minuto ${fmt(g, 1)}`, text: '⚽' }));
    });
    this.timeline.replaceChildren(...kids);
    const n = goals.filter((g) => g <= this.t).length;
    const Tk = goals[k - 1];
    const tkText = Tk === undefined ? `el gol #${k} no llegó antes del minuto ${horizon}` : `el gol #${k} cayó en el minuto ${fmt(Tk, 1)}`;
    const both = n >= k;
    this.matchText.innerHTML = `Hasta el minuto ${this.t} hubo <strong>${n} ${n === 1 ? 'gol' : 'goles'}</strong> y ${tkText}.
      ${both ? `Como $N(t) \\ge ${k}$, también $T_{${k}} \\le t$` : `Como $N(t) < ${k}$, también $T_{${k}} > t$`}: los dos eventos siempre coinciden.`;
    this.matchText.innerHTML = renderMath(this.matchText.innerHTML);
  }
}

// ─────────────────────────── Log-normal vs Pareto ───────────────────────────

export class TailsPanel {
  constructor() {
    this.median = 8;
    this.sigma = 0.8;
    this.alpha = 1.5;
    this.initialized = false;
  }

  params() {
    const ln = { median: this.median, sigma: this.sigma };
    const pa = { xm: this.median / 2 ** (1 / this.alpha), alpha: this.alpha };
    return { ln, pa };
  }

  build() {
    this.pdfDiv = el('div', { class: 'plot', role: 'img', 'aria-label': 'Densidades Log-normal y Pareto con la misma mediana' });
    this.tailDiv = el('div', { class: 'plot', role: 'img', 'aria-label': 'Probabilidad de superar x en escala log-log' });
    this.table = el('div', { class: 'tails-table', 'aria-live': 'polite' });
    const redraw = () => { if (this.initialized) this.draw(); };
    const controls = el('div', { class: 'params' }, [
      el('h4', { text: 'Parámetros del contraste' }),
      slider({ label: 'Mediana común', symbol: 'm', min: 2, max: 30, step: 0.5, value: this.median, format: (v) => `${fmtFixed(v, 1)} MDP`,
        help: 'Ambos modelos tienen la misma mediana: la mitad gana menos que $m$.', onInput: (v) => { this.median = v; redraw(); } }),
      slider({ label: 'σ de la Log-normal', symbol: '\\sigma', min: 0.2, max: 1.5, step: 0.05, value: this.sigma, format: (v) => fmtFixed(v, 2),
        help: 'Desigualdad en el modelo multiplicativo.', onInput: (v) => { this.sigma = v; redraw(); } }),
      slider({ label: 'α de la Pareto', symbol: '\\alpha', min: 0.8, max: 4, step: 0.05, value: this.alpha, format: (v) => fmtFixed(v, 2),
        help: 'Índice de cola; el umbral se ajusta solo: $x_m = m / 2^{1/\\alpha}$.', onInput: (v) => { this.alpha = v; redraw(); } }),
      el('p', { class: 'param-help', html: '<span class="badge">valores ilustrativos</span>' }),
    ]);

    this.root = el('article', { class: 'panel', id: 'lognormal-vs-pareto', 'aria-labelledby': 'tails-title' }, [
      el('p', { class: 'panel-kicker', text: 'Contraste' }),
      el('h3', { id: 'tails-title', text: 'Log-normal vs Pareto: ¿qué tan pesada es la cola?' }),
      el('div', { class: 'dist-story', html: renderMath(`<p>Las dos tienen cola larga a la derecha y, con la misma
        mediana, en la gráfica normal se parecen bastante. La diferencia está en los <strong>extremos</strong>:
        en escala <strong>log-log</strong>, la probabilidad de superar $x$ de la Pareto es una
        <strong>recta</strong> de pendiente $-\\alpha$ (ley de potencia), mientras que la de la Log-normal se
        <strong>curva hacia abajo</strong> y termina cayendo mucho más rápido. Para salarios «normales» de un
        plantel la Log-normal funciona bien; para la élite, la Pareto.</p>`) }),
      el('div', { class: 'panel-body' }, [
        el('div', { class: 'controls' }, [controls, this.table]),
        el('div', { class: 'panel-plots' }, [
          el('div', {}, [el('h4', { text: 'Densidades (escala normal)' }), this.pdfDiv]),
          el('div', {}, [el('h4', { html: 'Probabilidad de superar x, P(X &gt; x) (log-log)' }), this.tailDiv]),
        ]),
      ]),
    ]);
    return this.root;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;
    this.draw();
  }

  pause() {}

  draw() {
    const t = theme();
    const { ln, pa } = this.params();
    const m = this.median;

    // Densidades en escala normal
    const hi = Math.max(quantile('lognormal', 0.97, ln), 4 * m);
    const xs = Array.from({ length: 400 }, (_, i) => (hi * (i + 0.5)) / 400);
    if (pa.xm < hi) xs.push(pa.xm - 1e-9, pa.xm);
    xs.sort((a, b) => a - b);
    const L1 = baseLayout({ xTitle: 'Salario anual (MDP)', yTitle: 'Densidad', height: 260 });
    L1.xaxis.range = [0, hi];
    const yLn = xs.map((x) => density('lognormal', x, ln));
    const yPa = xs.map((x) => density('pareto', x, pa));
    L1.yaxis.range = [0, 1.1 * Math.max(...yLn, Math.min(Math.max(...yPa), 2.5 * Math.max(...yLn)))];
    plot(this.pdfDiv, [
      { type: 'scatter', mode: 'lines', x: xs, y: yLn, name: 'Log-normal', line: { color: t.theory, width: 2.5 }, hovertemplate: '%{x:.1f} MDP<br>f = %{y:.4g}<extra>Log-normal</extra>' },
      { type: 'scatter', mode: 'lines', x: xs, y: yPa, name: 'Pareto', line: { color: t.theory2, width: 2.5 }, hovertemplate: '%{x:.1f} MDP<br>f = %{y:.4g}<extra>Pareto</extra>' },
    ], L1);

    // Colas en log-log
    const x0 = Math.min(pa.xm, quantile('lognormal', 0.01, ln));
    const x1 = m * 1000;
    const lx = Array.from({ length: 240 }, (_, i) => x0 * (x1 / x0) ** (i / 239));
    const sLn = lx.map((x) => 1 - DISTS.lognormal.cdf(x, ln));
    const sPa = lx.map((x) => 1 - DISTS.pareto.cdf(x, pa));
    const clip = (v) => (v > 1e-9 ? v : null);
    const L2 = baseLayout({ xTitle: 'Salario anual x (MDP, escala log)', yTitle: 'P(X > x) (escala log)', height: 260, xType: 'log', yType: 'log' });
    L2.xaxis.range = [Math.log10(x0), Math.log10(x1)];
    L2.yaxis.range = [-8, 0.1];
    L2.yaxis.exponentformat = 'power';
    plot(this.tailDiv, [
      { type: 'scatter', mode: 'lines', x: lx, y: sLn.map(clip), name: 'Log-normal', line: { color: t.theory, width: 2.5 }, hovertemplate: 'x = %{x:.3g} MDP<br>P(X > x) = %{y:.3g}<extra>Log-normal</extra>' },
      { type: 'scatter', mode: 'lines', x: lx, y: sPa.map(clip), name: `Pareto (pendiente −${fmtFixed(this.alpha, 2)})`, line: { color: t.theory2, width: 2.5 }, hovertemplate: 'x = %{x:.3g} MDP<br>P(X > x) = %{y:.3g}<extra>Pareto</extra>' },
    ], L2);

    // Tabla de probabilidades de cola
    const row = (mult) => {
      const x = m * mult;
      const a = 1 - DISTS.lognormal.cdf(x, ln);
      const b = 1 - DISTS.pareto.cdf(x, pa);
      return `<tr><td>Más de ${mult}× la mediana<br><span class="muted">(${fmt(x, 0)} MDP)</span></td><td>${sci(a)}</td><td>${sci(b)}</td><td>${a > 0 ? (b / a >= 1e6 ? '&gt; 1 millón' : `${fmt(b / a, b / a < 10 ? 1 : 0)}×`) : '∞'}</td></tr>`;
    };
    this.table.innerHTML = `<h4>¿Qué tan raros son los extremos?</h4>
      <table><thead><tr><th>Ganar…</th><th>Log-normal</th><th>Pareto</th><th>Pareto / LN</th></tr></thead>
      <tbody>${row(5)}${row(20)}${row(100)}</tbody></table>
      <p class="param-help">Umbral implícito de la Pareto: $x_m$ = ${fmt(pa.xm, 2)} MDP.</p>`;
    this.table.innerHTML = renderMath(this.table.innerHTML);
  }
}

function sci(p) {
  if (p === 0) return '≈ 0';
  if (p >= 0.001) return fmtFixed(p, 4);
  const e = Math.floor(Math.log10(p));
  return `${fmtFixed(p / 10 ** e, 1)}×10<sup>${e}</sup>`;
}
