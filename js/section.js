// Motor genérico de una sección de distribución:
// sliders → gráfica PMF/PDF + CDF (con media y ±σ) → simulación que llena un histograma.
import { DISTS, density, quantile } from './dist.js';
import { makeRng } from './rng.js';
import { el, fmt, fmtFixed, renderMath, tex, decimalsOf } from './ui.js';
import { baseLayout, plot, stems, theme } from './plots.js';

const SPEEDS = [
  { id: 'x1', label: '1 a la vez', perTick: 1, interval: 220 },
  { id: 'x10', label: '×10', perTick: 10, interval: 100 },
  { id: 'x100', label: '×100', perTick: 100, interval: 50 },
];
const MAX_SAMPLES = 20000;
const GRID_POINTS = 300;
const BINS = 40;

let uid = 0;

export class DistSection {
  /**
   * @param {object} cfg configuración de la sección (ver js/sections/*.js)
   */
  constructor(cfg) {
    this.cfg = cfg;
    this.d = DISTS[cfg.dist];
    this.values = Object.fromEntries(cfg.params.map((p) => [p.key, p.value]));
    this.listeners = [];
    this.inputs = {};
    this.initialized = false;
    this.range = null; // {lo, hi}
    this.yTop = 0;
    this.speed = SPEEDS[0];
    this.running = false;
    this.timer = null;
    this.rng = makeRng();
    this.resetSim();
  }

  /** Parámetros en el formato que espera dist.js. */
  params() {
    return this.cfg.toParams ? this.cfg.toParams(this.values) : { ...this.values };
  }

  onParamChange(fn) {
    this.listeners.push(fn);
  }

  /** Cambia un parámetro desde fuera (p. ej. vincular Gamma con Poisson). */
  setParam(key, value, { notify = false } = {}) {
    const spec = this.cfg.params.find((p) => p.key === key);
    if (!spec) return;
    const v = Math.min(spec.max, Math.max(spec.min, value));
    if (this.values[key] === v) return;
    this.values[key] = v;
    const input = this.inputs[key];
    if (input) {
      input.range.value = v;
      input.out.textContent = this.formatParam(spec, v);
    }
    this.paramsChanged(notify ? key : null);
  }

  formatParam(spec, v) {
    if (spec.format) return spec.format(v);
    const txt = fmtFixed(v, decimalsOf(spec.step));
    return spec.unit ? `${txt} ${spec.unit}` : txt;
  }

  // ───────────────────────── Construcción del DOM ─────────────────────────

  build() {
    const c = this.cfg;
    const root = el('article', { class: 'dist', id: c.id, 'aria-labelledby': `${c.id}-title` });

    root.append(
      el('header', { class: 'dist-head' }, [
        el('h3', { id: `${c.id}-title`, html: c.title }),
        el('p', { class: 'dist-question', html: renderMath(c.question) }),
      ]),
      el('div', { class: 'dist-story', html: renderMath(c.story) }),
    );

    // Controles
    const controls = el('div', { class: 'controls' });
    const paramBox = el('div', { class: 'params' }, [el('h4', { text: 'Parámetros' })]);
    for (const spec of c.params) paramBox.append(this.buildSlider(spec));
    if (c.extraControls) paramBox.append(c.extraControls(this));
    controls.append(paramBox);

    this.statsBox = el('div', { class: 'stats', 'aria-live': 'polite' });
    controls.append(this.statsBox);
    controls.append(this.buildSimControls());

    // Gráficas
    this.densDiv = el('div', { class: 'plot plot-dens', role: 'img', 'aria-label': `Gráfica de ${this.densityName()} de la distribución ${c.titleText ?? c.title}` });
    this.cdfDiv = el('div', { class: 'plot plot-cdf', role: 'img', 'aria-label': `Función de distribución acumulada de ${c.titleText ?? c.title}` });
    const plots = el('div', { class: 'plots' }, [
      el('div', { class: 'plot-head' }, [
        el('h4', { html: `${this.densityLongName()}` }),
        el('button', { class: 'btn btn-ghost btn-small', type: 'button', title: 'Ajustar los ejes a los parámetros actuales', onclick: () => this.refit(), text: '⤢ Reajustar ejes' }),
      ]),
      this.densDiv,
      el('h4', { html: 'Función de distribución acumulada (CDF)' }),
      this.cdfDiv,
      el('p', { class: 'out-of-range', hidden: true }),
    ]);
    this.outOfRangeP = plots.querySelector('.out-of-range');

    root.append(el('div', { class: 'dist-body' }, [controls, plots]));

    // Fórmulas y nota técnica
    const f = c.formulas;
    root.append(
      el('div', { class: 'formulas' }, [
        el('div', { class: 'formula' }, [el('span', { class: 'formula-label', text: this.densityName().toUpperCase() }), el('div', { html: tex(f.density, true) })]),
        el('div', { class: 'formula' }, [el('span', { class: 'formula-label', text: 'CDF' }), el('div', { html: tex(f.cdf, true) })]),
      ]),
    );
    const notes = el('details', { class: 'notes' }, [
      el('summary', { text: 'Nota técnica' }),
      el('div', { html: renderMath(c.notes ?? '') }),
      c.scipy ? el('p', { class: 'scipy', html: `Equivalente en scipy (verificado en <code>tests/verify_scipy.py</code>): <code>${c.scipy}</code>` }) : null,
    ]);
    root.append(notes);
    if (c.after) root.append(c.after(this));

    this.root = root;
    this.updateStats();
    return root;
  }

  densityName() {
    return this.d.discrete ? 'PMF' : 'PDF';
  }

  densityLongName() {
    return this.d.discrete ? 'Función de masa de probabilidad (PMF)' : 'Función de densidad (PDF)';
  }

  buildSlider(spec) {
    const id = `p${++uid}-${spec.key}`;
    const out = el('output', { for: id, text: this.formatParam(spec, this.values[spec.key]) });
    const range = el('input', {
      type: 'range', id, min: spec.min, max: spec.max, step: spec.step, value: this.values[spec.key],
      'aria-describedby': `${id}-help`,
    });
    range.addEventListener('input', () => {
      const v = Number(range.value);
      this.values[spec.key] = v;
      out.textContent = this.formatParam(spec, v);
      this.paramsChanged(spec.key);
    });
    this.inputs[spec.key] = { range, out };
    const badge = spec.illustrative === false ? null : el('span', { class: 'badge', title: 'Valor de ejemplo elegido para ilustrar; no es un dato real.', text: 'valor ilustrativo' });
    return el('div', { class: 'param' }, [
      el('div', { class: 'param-head' }, [
        el('label', { for: id, html: `${spec.label} ${spec.symbol ? `<span class="sym">${tex(spec.symbol)}</span>` : ''}` }),
        out,
      ]),
      range,
      el('p', { class: 'param-help', id: `${id}-help` }, [el('span', { html: renderMath(spec.help) }), badge ? ' ' : null, badge]),
    ]);
  }

  buildSimControls() {
    this.playBtn = el('button', { class: 'btn btn-primary', type: 'button', onclick: () => this.toggle(), text: '▶ Simular' });
    const speedGroup = el('div', { class: 'seg', role: 'group', 'aria-label': 'Velocidad de la simulación' });
    for (const s of SPEEDS) {
      speedGroup.append(el('button', {
        type: 'button', class: s === this.speed ? 'active' : '', 'aria-pressed': String(s === this.speed),
        onclick: (e) => {
          this.speed = s;
          speedGroup.querySelectorAll('button').forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
          e.currentTarget.classList.add('active');
          e.currentTarget.setAttribute('aria-pressed', 'true');
          if (this.running) { this.stop(); this.start(); }
        },
        text: s.label,
      }));
    }
    this.counter = el('p', { class: 'sim-count', 'aria-live': 'off' });
    this.updateCounter();
    return el('div', { class: 'sim' }, [
      el('h4', { text: 'Simulación' }),
      el('p', { class: 'sim-help', html: renderMath(this.cfg.simHelp ?? 'Cada muestra es un experimento simulado; el histograma debe parecerse cada vez más a la curva teórica.') }),
      el('div', { class: 'sim-buttons' }, [
        this.playBtn,
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { this.stop(); this.resetSim(); this.draw(); }, text: '↺ Reiniciar' }),
      ]),
      speedGroup,
      this.counter,
    ]);
  }

  // ───────────────────────── Teoría ─────────────────────────

  /** Rango de x necesario para ver la distribución con los parámetros actuales. */
  neededRange() {
    const p = this.params();
    const [qa, qb] = this.cfg.rangeQ ?? [0.001, 0.995];
    const lower = this.d.lower(p);
    const upper = this.d.upper(p);
    if (this.d.discrete) {
      // Las discretas se muestran desde el inicio del soporte (0, 1 o k).
      if (this.cfg.fullSupport && isFinite(upper)) return { lo: lower, hi: upper };
      return { lo: lower, hi: Math.max(lower + 3, quantile(this.cfg.dist, qb, p)) };
    }
    let lo = quantile(this.cfg.dist, qa, p);
    let hi = quantile(this.cfg.dist, qb, p);
    // Si el soporte empieza cerca (p. ej. en 0), mostrarlo desde ahí.
    if (isFinite(lower) && lo - lower < 0.25 * (hi - lo)) lo = lower;
    if (isFinite(upper) && upper - hi < 0.25 * (hi - lo)) hi = upper;
    const pad = isFinite(lower) && lo === lower ? 0 : 0.04 * (hi - lo);
    return { lo: lo - pad, hi: hi + 0.04 * (hi - lo) };
  }

  computeTheory() {
    const p = this.params();
    const { lo, hi } = this.range;
    const name = this.cfg.dist;
    if (this.d.discrete) {
      const xs = [];
      for (let x = Math.ceil(lo); x <= Math.floor(hi); x++) xs.push(x);
      this.theory = { xs, ys: xs.map((x) => density(name, x, p)), cs: xs.map((x) => this.d.cdf(x, p)) };
    } else {
      const xs = [];
      const lower = this.d.lower(p);
      for (let i = 0; i <= GRID_POINTS; i++) xs.push(lo + ((hi - lo) * i) / GRID_POINTS);
      // Incluir el borde del soporte para que se vea el salto (p. ej. Pareto en x_m).
      if (isFinite(lower) && lower > lo && lower < hi) {
        xs.push(lower - 1e-9 * (hi - lo), lower);
        xs.sort((a, b) => a - b);
      }
      const ys = xs.map((x) => density(name, x, p));
      this.theory = { xs, ys: ys.map((y) => (isFinite(y) ? y : null)), cs: xs.map((x) => this.d.cdf(x, p)) };
    }
  }

  /** Altura de y que muestra bien la curva (acotando densidades que divergen). */
  theoryTop() {
    const finite = this.theory.ys.filter((y) => y !== null && isFinite(y));
    let top = Math.max(...finite);
    if (!this.d.discrete) {
      const p = this.params();
      const ref = density(this.cfg.dist, quantile(this.cfg.dist, 0.3, p), p);
      if (isFinite(ref) && ref > 0) top = Math.min(top, 4 * ref);
    }
    return top * 1.12;
  }

  /** Reajusta ejes: x e y a los parámetros actuales. */
  refit() {
    this.range = this.neededRange();
    this.computeTheory();
    this.yTop = this.theoryTop();
    this.rebin();
    this.draw();
  }

  paramsChanged(sourceKey) {
    // Las muestras anteriores ya no vienen de esta distribución: se reinicia.
    const wasRunning = this.running;
    this.stop();
    this.resetSim();
    this.updateStats();
    if (this.initialized) {
      const need = this.neededRange();
      const span = this.range.hi - this.range.lo;
      const tol = 1e-9 * Math.max(1, span);
      if (need.lo < this.range.lo - tol || need.hi > this.range.hi + tol) {
        this.range = need; // la curva se salió: reajustar automáticamente
        this.rebin();
      }
      this.computeTheory();
      this.yTop = Math.max(this.yTop, this.theoryTop());
      this.draw();
      if (wasRunning) this.start();
    }
    if (sourceKey !== null) for (const fn of this.listeners) fn(sourceKey, this.values[sourceKey], this);
  }

  updateStats() {
    const p = this.params();
    const m = this.d.mean(p);
    const v = this.d.variance(p);
    const f = this.cfg.formulas;
    const u = this.cfg.unit ? ` ${this.cfg.unit}` : '';
    const digits = this.cfg.statDigits ?? 2;
    const row = (label, formula, value, unit = '') =>
      el('div', { class: 'stat' }, [
        el('span', { class: 'stat-label', text: label }),
        el('span', { class: 'stat-formula', html: tex(formula) }),
        el('span', { class: 'stat-value', text: `${value}${unit}` }),
      ]);
    this.statsBox.replaceChildren(
      el('h4', { text: 'Resumen teórico' }),
      row('Media', `E[X] = ${f.mean}`, fmt(m, digits), isFinite(m) ? u : ''),
      row('Varianza', `\\operatorname{Var}(X) = ${f.variance}`, fmt(v, digits), isFinite(v) && this.cfg.unitSq ? ` ${this.cfg.unitSq}` : ''),
      row('Desv. estándar', '\\sigma = \\sqrt{\\operatorname{Var}(X)}', fmt(Math.sqrt(v), digits), isFinite(v) ? u : ''),
    );
    if (this.cfg.statsNote) {
      const note = this.cfg.statsNote(p, this);
      if (note) this.statsBox.append(el('p', { class: 'stat-note', html: renderMath(note) }));
    }
  }

  // ───────────────────────── Simulación ─────────────────────────

  resetSim() {
    this.n = 0;
    this.samples = new Float64Array(MAX_SAMPLES);
    this.counts = new Map(); // discretas: valor → frecuencia
    this.bins = null; // continuas: frecuencias por intervalo
    this.below = 0;
    this.above = 0;
    if (this.counter) this.updateCounter();
    if (this.playBtn) this.playBtn.textContent = '▶ Simular';
  }

  rebin() {
    if (this.d.discrete || !this.range) return;
    const { lo, hi } = this.range;
    this.binWidth = (hi - lo) / BINS;
    this.bins = new Float64Array(BINS);
    this.below = 0;
    this.above = 0;
    for (let i = 0; i < this.n; i++) this.addToBins(this.samples[i]);
  }

  addToBins(x) {
    const { lo, hi } = this.range;
    if (x < lo) this.below++;
    else if (x >= hi) this.above++;
    else this.bins[Math.min(BINS - 1, Math.floor((x - lo) / this.binWidth))]++;
  }

  addSample(x) {
    this.samples[this.n++] = x;
    if (this.d.discrete) this.counts.set(x, (this.counts.get(x) ?? 0) + 1);
    else this.addToBins(x);
  }

  toggle() {
    if (this.running) this.stop();
    else this.start();
  }

  start() {
    if (!this.initialized) return;
    if (this.n >= MAX_SAMPLES) this.resetSim();
    this.running = true;
    this.playBtn.textContent = '⏸ Pausa';
    const tick = () => {
      const p = this.params();
      const k = Math.min(this.speed.perTick, MAX_SAMPLES - this.n);
      for (let i = 0; i < k; i++) this.addSample(this.d.sample(this.rng, p));
      this.updateCounter();
      this.draw();
      if (this.n >= MAX_SAMPLES) {
        this.stop();
        this.playBtn.textContent = '▶ Simular de nuevo';
        return;
      }
      this.timer = setTimeout(tick, this.speed.interval);
    };
    tick();
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    this.timer = null;
    if (this.playBtn) this.playBtn.textContent = this.n > 0 ? '▶ Continuar' : '▶ Simular';
  }

  updateCounter() {
    const noun = this.n === 1 ? this.cfg.sampleNoun[0] : this.cfg.sampleNoun[1];
    const done = this.n >= MAX_SAMPLES ? ` (máximo: ${fmt(MAX_SAMPLES, 0)})` : '';
    this.counter.textContent = `${fmt(this.n, 0)} ${noun}${done}`;
  }

  /** Histograma normalizado (frecuencia relativa o densidad) y CDF empírica. */
  empirical() {
    if (this.n === 0) return null;
    const { lo, hi } = this.range;
    if (this.d.discrete) {
      const xs = this.theory.xs;
      let below = 0;
      let above = 0;
      for (const [v, c] of this.counts) {
        if (v < xs[0]) below += c;
        else if (v > xs[xs.length - 1]) above += c;
      }
      const freq = xs.map((x) => (this.counts.get(x) ?? 0) / this.n);
      let acc = below / this.n;
      const ecdf = freq.map((f) => (acc += f));
      return { x: xs, y: freq, width: 0.8, ecdfX: xs, ecdf, below, above };
    }
    const centers = [];
    const dens = [];
    for (let i = 0; i < BINS; i++) {
      centers.push(lo + (i + 0.5) * this.binWidth);
      dens.push(this.bins[i] / (this.n * this.binWidth));
    }
    let acc = this.below;
    const ecdfX = [lo];
    const ecdf = [this.below / this.n];
    for (let i = 0; i < BINS; i++) {
      acc += this.bins[i];
      ecdfX.push(lo + (i + 1) * this.binWidth);
      ecdf.push(acc / this.n);
    }
    return { x: centers, y: dens, width: this.binWidth, ecdfX, ecdf, below: this.below, above: this.above, hi };
  }

  // ───────────────────────── Dibujo ─────────────────────────

  init() {
    if (this.initialized) return;
    this.initialized = true;
    this.range = this.neededRange();
    this.computeTheory();
    this.yTop = this.theoryTop();
    this.rebin();
    this.draw({ only: 'dens' });
    setTimeout(() => this.draw({ only: 'cdf' }), 0);
  }

  /** @param {{only?: 'dens'|'cdf'}} opts dibujar solo una de las dos gráficas */
  draw({ only } = {}) {
    if (!this.initialized) return;
    const c = this.cfg;
    const t = theme();
    const p = this.params();
    const { xs, ys, cs } = this.theory;
    const emp = this.empirical();
    const xName = c.xName;
    const unit = c.unit ? ` ${c.unit}` : '';
    const xd = c.xDigits ?? 2;

    // --- PMF / PDF ---
    const dens = [];
    if (emp) {
      dens.push({
        type: 'bar', x: emp.x, y: emp.y, width: emp.width, name: 'Simulación',
        marker: { color: t.hist, line: { color: t.histLine, width: 0.5 } }, opacity: 0.75,
        hovertemplate: this.d.discrete
          ? `${xName}: %{x}<br>Frecuencia relativa: %{y:.4f}<extra></extra>`
          : `${xName} ≈ %{x:.${xd}f}${unit}<br>Densidad empírica: %{y:.4g}<extra></extra>`,
      });
    }
    if (this.d.discrete) {
      const { sx, sy } = stems(xs, ys);
      dens.push({ type: 'scatter', mode: 'lines', x: sx, y: sy, line: { color: t.theory, width: 2.5 }, hoverinfo: 'skip', showlegend: false });
      dens.push({
        type: 'scatter', mode: 'markers', x: xs, y: ys, name: 'Teórica', marker: { color: t.theory, size: 8 },
        hovertemplate: `${xName}: %{x}${unit}<br>P(X = %{x}) = %{y:.4f}<extra></extra>`,
      });
    } else {
      dens.push({
        type: 'scatter', mode: 'lines', x: xs, y: ys, name: 'Teórica', line: { color: t.theory, width: 2.5 },
        hovertemplate: `${xName}: %{x:.${xd}f}${unit}<br>f(x) = %{y:.4g}<extra></extra>`,
      });
    }

    const m = this.d.mean(p);
    const s = Math.sqrt(this.d.variance(p));
    const shapes = [];
    const annotations = [];
    if (isFinite(m)) {
      if (isFinite(s)) {
        shapes.push({ type: 'rect', xref: 'x', yref: 'paper', x0: m - s, x1: m + s, y0: 0, y1: 1, fillcolor: t.band, line: { width: 0 }, layer: 'below' });
      }
      shapes.push({ type: 'line', xref: 'x', yref: 'paper', x0: m, x1: m, y0: 0, y1: 1, line: { color: t.mean, width: 2, dash: 'dash' } });
      annotations.push({ x: m, y: 1, xref: 'x', yref: 'paper', yanchor: 'top', xanchor: 'left', xshift: 4, text: `media ${fmt(m, xd)}`, showarrow: false, font: { size: 11, color: t.mean } });
    } else {
      annotations.push({ x: 1, y: 1, xref: 'paper', yref: 'paper', xanchor: 'right', yanchor: 'top', text: 'media = ∞ (no existe)', showarrow: false, font: { size: 12, color: t.mean } });
    }
    // Leyenda para la banda ±σ y la media
    dens.push({ type: 'scatter', mode: 'lines', x: [null], y: [null], name: 'Media', line: { color: t.mean, width: 2, dash: 'dash' } });
    if (isFinite(m) && isFinite(s)) dens.push({ type: 'scatter', mode: 'markers', x: [null], y: [null], name: 'Media ± σ', marker: { color: t.band, size: 12, symbol: 'square' } });

    const histTop = emp ? Math.max(...emp.y) * 1.08 : 0;
    const lo = this.range.lo - (this.d.discrete ? 0.6 : 0);
    const hi = this.range.hi + (this.d.discrete ? 0.6 : 0);
    const densLayout = baseLayout({ xTitle: c.xTitle, yTitle: this.d.discrete ? 'Probabilidad' : 'Densidad', height: 300, xType: c.xType });
    densLayout.xaxis.range = c.xType === 'log' ? [Math.log10(lo), Math.log10(hi)] : [lo, hi];
    densLayout.yaxis.range = [0, Math.max(this.yTop, histTop)];
    densLayout.shapes = shapes;
    densLayout.annotations = annotations;
    densLayout.margin.t = 34;
    if (this.d.discrete && hi - lo <= 32) densLayout.xaxis.dtick = 1;
    if (only !== 'cdf') plot(this.densDiv, dens, densLayout);

    // --- CDF ---
    const cdf = [];
    if (this.d.discrete) {
      const x0 = xs[0] - 1;
      cdf.push({
        type: 'scatter', mode: 'lines', line: { shape: 'hv', color: t.theory, width: 2.5 }, name: 'Teórica',
        x: [x0, ...xs, xs[xs.length - 1] + 1], y: [this.d.cdf(x0, p), ...cs, cs[cs.length - 1]],
        hovertemplate: `P(X ≤ %{x}) = %{y:.4f}<extra></extra>`,
      });
    } else {
      cdf.push({
        type: 'scatter', mode: 'lines', x: xs, y: cs, name: 'Teórica', line: { color: t.theory, width: 2.5 },
        hovertemplate: `P(X ≤ %{x:.${xd}f}) = %{y:.4f}<extra></extra>`,
      });
    }
    if (emp) {
      cdf.push({
        type: 'scatter', mode: 'lines', x: emp.ecdfX, y: emp.ecdf, name: 'Empírica',
        line: { color: t.histLine, width: 2, dash: 'dot', shape: this.d.discrete ? 'hv' : 'linear' },
        hovertemplate: `Empírica: %{y:.4f}<extra></extra>`,
      });
    }
    const cdfLayout = baseLayout({ xTitle: c.xTitle, yTitle: 'P(X ≤ x)', height: 220, xType: c.xType });
    cdfLayout.xaxis.range = densLayout.xaxis.range;
    cdfLayout.yaxis.range = [0, 1.04];
    if (densLayout.xaxis.dtick) cdfLayout.xaxis.dtick = 1;
    if (only !== 'dens') plot(this.cdfDiv, cdf, cdfLayout);

    // Muestras fuera de la ventana visible
    const out = emp ? emp.below + emp.above : 0;
    this.outOfRangeP.hidden = out === 0;
    if (out) this.outOfRangeP.textContent = `${fmt(out, 0)} de ${fmt(this.n, 0)} muestras (${fmt((100 * out) / this.n, 1)} %) cayeron fuera del rango visible de la gráfica.`;
  }

  pause() {
    if (this.running) this.stop();
  }
}
