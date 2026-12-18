// Sección bayesiana Beta–Binomial: ¿qué tan bueno es el nuevo cobrador de penales?
// Prior Beta(α, β) → penales observados (a mano o en «modo misterio») → posterior Beta(α + g, β + f)
// → predictiva Beta-Binomial para los próximos penales.
import { DISTS, density, quantile } from './dist.js';
import { makeRng } from './rng.js';
import { el, fmt, fmtFixed, renderMath, tex } from './ui.js';
import { baseLayout, plot, theme } from './plots.js';

const PRESETS = [
  { id: 'nada', label: 'Sin idea', a: 1, b: 1, help: 'Uniforme: cualquier $p$ entre 0 y 1 es igual de creíble.' },
  { id: 'esceptico', label: 'Escéptico', a: 5, b: 5, help: 'Cree que es un cobrador del montón ($p \\approx 0.5$).' },
  { id: 'liga', label: 'Como la liga', a: 15, b: 5, help: 'Parecido al cobrador típico de la liga ($p \\approx 0.75$, ilustrativo).' },
  { id: 'optimista', label: 'Optimista', a: 18, b: 2, help: 'Lo fichamos porque es un crack ($p \\approx 0.9$).' },
];
const SHOW_LAST = 60;

export class BayesSection {
  constructor() {
    this.a = 15;
    this.b = 5;
    this.kicks = []; // true = gol, false = fallo
    this.mode = 'manual';
    this.mystery = null; // {p, revealed}
    this.nPred = 5;
    this.rng = makeRng();
    this.initialized = false;
  }

  get goals() { return this.kicks.filter(Boolean).length; }
  get misses() { return this.kicks.length - this.goals; }
  post() { return { a: this.a + this.goals, b: this.b + this.misses }; }

  build() {
    // Prior
    this.presetGroup = el('div', { class: 'seg seg-wrap', role: 'group', 'aria-label': 'Creencias previas predefinidas' });
    this.presetHelp = el('p', { class: 'param-help' });
    for (const p of PRESETS) {
      this.presetGroup.append(el('button', { type: 'button', 'data-id': p.id, text: p.label, onclick: () => this.setPrior(p.a, p.b) }));
    }
    this.sliderA = this.slider('Goles «imaginarios» previos', '\\alpha', (v) => { this.a = v; this.update(); });
    this.sliderB = this.slider('Fallos «imaginarios» previos', '\\beta', (v) => { this.b = v; this.update(); });
    const priorBox = el('div', { class: 'params' }, [
      el('h4', { text: '1 · Creencia previa (prior)' }),
      this.presetGroup, this.presetHelp, this.sliderA.node, this.sliderB.node,
      el('p', { class: 'param-help', html: renderMath('Un prior $\\text{Beta}(\\alpha, \\beta)$ equivale a haber visto $\\alpha$ goles y $\\beta$ fallos antes de empezar. <span class="badge">valores ilustrativos</span>') }),
    ]);

    // Observaciones
    this.modeGroup = el('div', { class: 'seg', role: 'group', 'aria-label': 'Modo de observación' }, [
      el('button', { type: 'button', 'data-mode': 'manual', text: 'Registrar a mano', onclick: () => this.setMode('manual') }),
      el('button', { type: 'button', 'data-mode': 'misterio', text: 'Modo misterio', onclick: () => this.setMode('misterio') }),
    ]);
    this.manualBox = el('div', { class: 'obs-buttons' }, [
      el('button', { class: 'btn btn-primary', type: 'button', text: '⚽ Gol', onclick: () => this.addKick(true) }),
      el('button', { class: 'btn', type: 'button', text: '✖ Fallo', onclick: () => this.addKick(false) }),
      el('button', { class: 'btn btn-ghost', type: 'button', text: '↺ Borrar', onclick: () => { this.kicks = []; this.update(); } }),
    ]);
    this.revealBtn = el('button', { class: 'btn btn-ghost', type: 'button', text: '👁 Revelar p real', onclick: () => { this.mystery.revealed = true; this.update(); } });
    this.mysteryBox = el('div', { class: 'obs-buttons', hidden: true }, [
      el('button', { class: 'btn btn-primary', type: 'button', text: 'Patear 1', onclick: () => this.kickMystery(1) }),
      el('button', { class: 'btn', type: 'button', text: 'Patear 10', onclick: () => this.kickMystery(10) }),
      this.revealBtn,
      el('button', { class: 'btn btn-ghost', type: 'button', text: '🔄 Nuevo cobrador', onclick: () => this.newMystery() }),
    ]);
    this.modeHelp = el('p', { class: 'param-help' });
    this.record = el('div', { class: 'kick-record', 'aria-live': 'polite' });
    const obsBox = el('div', { class: 'params' }, [
      el('h4', { text: '2 · Penales observados' }),
      this.modeGroup, this.modeHelp, this.manualBox, this.mysteryBox, this.record,
    ]);

    this.statsBox = el('div', { class: 'stats', 'aria-live': 'polite' });

    // Gráficas
    this.postDiv = el('div', { class: 'plot', role: 'img', 'aria-label': 'Densidades prior, verosimilitud y posterior de p' });
    this.predDiv = el('div', { class: 'plot', role: 'img', 'aria-label': 'Distribución predictiva de goles en los próximos penales' });
    const predSlider = this.slider('Próximos penales', 'm', (v) => { this.nPred = v; this.draw(); }, { min: 1, max: 15, step: 1, value: this.nPred, format: (v) => `${v} penales` });

    this.root = el('article', { class: 'dist', id: 'beta-binomial', 'aria-labelledby': 'bb-title' }, [
      el('header', { class: 'dist-head' }, [
        el('h3', { id: 'bb-title', text: 'Beta–Binomial' }),
        el('p', { class: 'dist-question', text: '¿Qué tan bueno es el nuevo cobrador de penales?' }),
      ]),
      el('div', { class: 'dist-story', html: renderMath(`<p>El club fichó a un cobrador y no conocemos su
        probabilidad real de anotar un penal, $p$. En lugar de un solo número, la estadística bayesiana describe
        nuestra <strong>incertidumbre sobre $p$</strong> con una distribución. Empezamos con una creencia previa
        (<em>prior</em>) $\\text{Beta}(\\alpha, \\beta)$; cada penal que vemos la actualiza. Como la Beta es
        <strong>conjugada</strong> de la Binomial, la creencia posterior vuelve a ser Beta: basta con sumar los
        goles a $\\alpha$ y los fallos a $\\beta$.</p>`) }),
      el('div', { class: 'dist-body' }, [
        el('div', { class: 'controls' }, [priorBox, obsBox, this.statsBox]),
        el('div', { class: 'plots' }, [
          el('h4', { html: '3 · Prior → posterior de <em>p</em>' }),
          this.postDiv,
          el('div', { class: 'plot-head' }, [el('h4', { text: '4 · Predicción: goles en los próximos penales' })]),
          el('div', { class: 'pred-slider' }, [predSlider.node]),
          this.predDiv,
        ]),
      ]),
      el('div', { class: 'formulas' }, [
        el('div', { class: 'formula' }, [el('span', { class: 'formula-label', text: 'ACTUALIZACIÓN' }), el('div', {
          html: tex('\\underbrace{\\text{Beta}(\\alpha, \\beta)}_{\\text{prior}} \\xrightarrow{\\;g \\text{ goles},\\ f \\text{ fallos}\\;} \\underbrace{\\text{Beta}(\\alpha + g,\\ \\beta + f)}_{\\text{posterior}}', true)
            + tex('f(p) = \\dfrac{p^{\\alpha-1}(1-p)^{\\beta-1}}{B(\\alpha, \\beta)}, \\quad 0 < p < 1', true),
        })]),
        el('div', { class: 'formula' }, [el('span', { class: 'formula-label', text: 'MEDIA POSTERIOR Y PREDICTIVA' }), el('div', {
          html: tex('E[p \\mid \\text{datos}] = w\\,\\underbrace{\\tfrac{\\alpha}{\\alpha+\\beta}}_{\\text{prior}} + (1-w)\\,\\underbrace{\\tfrac{g}{n}}_{\\text{datos}},\\quad w = \\tfrac{\\alpha+\\beta}{\\alpha+\\beta+n}', true)
            + tex('P(Y = y) = \\binom{m}{y}\\dfrac{B(y + \\alpha\', m - y + \\beta\')}{B(\\alpha\', \\beta\')}', true),
        })]),
      ]),
      el('details', { class: 'notes' }, [
        el('summary', { text: 'Nota técnica' }),
        el('div', { html: renderMath(`<p><strong>Conjugación:</strong> verosimilitud binomial $\\propto p^{g}(1-p)^{f}$
          por prior $\\propto p^{\\alpha-1}(1-p)^{\\beta-1}$ da $\\propto p^{\\alpha+g-1}(1-p)^{\\beta+f-1}$: otra Beta.</p>
          <ul>
            <li>La media posterior es un <strong>promedio ponderado</strong> entre la media previa y la proporción
            observada $g/n$. Con pocos penales manda el prior; con muchos, mandan los datos.</li>
            <li>La curva punteada «solo datos» es la verosimilitud normalizada, $\\text{Beta}(g+1, f+1)$: la
            posterior que tendrías con un prior uniforme.</li>
            <li>El <strong>intervalo de credibilidad</strong> del 95 % (zona sombreada) se lee directo: «dados los
            datos, hay 95 % de probabilidad de que $p$ esté aquí». No es lo mismo que un intervalo de confianza
            frecuentista.</li>
            <li>La <strong>predictiva</strong> Beta-Binomial ($\\alpha' = \\alpha + g$, $\\beta' = \\beta + f$) es más
            ancha que una Binomial con $p$ fija en la media posterior, porque incluye la incertidumbre sobre $p$.</li>
            <li>En el modo misterio la $p$ real se sortea uniforme entre 0.40 y 0.95, independiente de tu prior: un
            prior equivocado se nota, pero los datos terminan corrigiéndolo.</li>
          </ul>`) }),
        el('p', { class: 'scipy', html: 'Equivalente en scipy (verificado en <code>tests/verify_scipy.py</code>): <code>stats.beta(α + g, β + f)</code> y <code>stats.betabinom(m, α + g, β + f)</code>' }),
      ]),
    ]);
    this.setPrior(this.a, this.b, false);
    this.setMode('manual', false);
    this.update();
    return this.root;
  }

  slider(label, symbol, onInput, opts = {}) {
    const { min = 0.5, max = 30, step = 0.5, value = 1, format = (v) => fmtFixed(v, 1) } = opts;
    const id = `bb-${symbol.replace(/\W/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
    const out = el('output', { for: id, text: format(value) });
    const range = el('input', { type: 'range', id, min, max, step, value });
    range.addEventListener('input', () => { out.textContent = format(Number(range.value)); onInput(Number(range.value)); });
    return {
      node: el('div', { class: 'param' }, [
        el('div', { class: 'param-head' }, [el('label', { for: id, html: `${label} <span class="sym">${tex(symbol)}</span>` }), out]),
        range,
      ]),
      set: (v) => { range.value = v; out.textContent = format(v); },
    };
  }

  setPrior(a, b, redraw = true) {
    this.a = a;
    this.b = b;
    this.sliderA.set(a);
    this.sliderB.set(b);
    if (redraw) this.update();
    else this.syncPresets();
  }

  syncPresets() {
    const match = PRESETS.find((p) => p.a === this.a && p.b === this.b);
    this.presetGroup.querySelectorAll('button').forEach((btn) => {
      const on = match && btn.dataset.id === match.id;
      btn.classList.toggle('active', !!on);
      btn.setAttribute('aria-pressed', String(!!on));
    });
    this.presetHelp.innerHTML = renderMath(match ? match.help : 'Prior personalizado con los sliders.');
  }

  setMode(mode, redraw = true) {
    this.mode = mode;
    this.kicks = [];
    this.modeGroup.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    this.manualBox.hidden = mode !== 'manual';
    this.mysteryBox.hidden = mode !== 'misterio';
    if (mode === 'misterio') this.newMystery(false);
    else this.mystery = null;
    this.modeHelp.innerHTML = mode === 'manual'
      ? 'Anota lo que ves en la práctica: cada clic es un penal.'
      : 'La app eligió en secreto la $p$ real de un cobrador. Patea penales, mira cómo se mueve la posterior y al final revela la verdad.';
    this.modeHelp.innerHTML = renderMath(this.modeHelp.innerHTML);
    if (redraw) this.update();
  }

  newMystery(redraw = true) {
    this.mystery = { p: 0.4 + 0.55 * this.rng(), revealed: false };
    this.kicks = [];
    if (redraw) this.update();
  }

  addKick(goal) {
    this.kicks.push(goal);
    this.update();
  }

  kickMystery(n) {
    for (let i = 0; i < n; i++) this.kicks.push(this.rng() < this.mystery.p);
    this.update();
  }

  update() {
    this.syncPresets();
    this.renderRecord();
    this.renderStats();
    if (this.initialized) this.draw();
  }

  renderRecord() {
    const n = this.kicks.length;
    if (n === 0) {
      this.record.innerHTML = '<span class="muted">Todavía no hay penales observados.</span>';
      return;
    }
    const shown = this.kicks.slice(-SHOW_LAST).map((g) => `<span class="${g ? 'k-gol' : 'k-fallo'}" title="${g ? 'Gol' : 'Fallo'}">${g ? '⚽' : '✖'}</span>`).join('');
    const more = n > SHOW_LAST ? `<span class="muted">… y ${n - SHOW_LAST} antes</span> ` : '';
    let reveal = '';
    if (this.mystery?.revealed) {
      const p = this.post();
      const lo = quantile('beta', 0.025, p);
      const hi = quantile('beta', 0.975, p);
      const inside = this.mystery.p >= lo && this.mystery.p <= hi;
      reveal = `<p class="reveal ${inside ? 'ok' : 'miss'}">La $p$ real era <strong>${fmtFixed(this.mystery.p, 3)}</strong>.
        ${inside ? '✅ Quedó dentro del intervalo de credibilidad del 95 %.' : '⚠️ Quedó fuera del intervalo del 95 %: pasa (5 % de las veces), sobre todo con un prior equivocado y pocos datos.'}</p>`;
    }
    this.record.innerHTML = renderMath(`<div class="kicks">${more}${shown}</div>
      <p class="kick-count"><strong>${this.goals}</strong> goles y <strong>${this.misses}</strong> fallos en ${n} penales
      (${fmt((100 * this.goals) / n, 1)} % de efectividad observada).</p>${reveal}`);
  }

  renderStats() {
    const pr = { a: this.a, b: this.b };
    const po = this.post();
    const n = this.kicks.length;
    const w = (this.a + this.b) / (this.a + this.b + n);
    const lo = quantile('beta', 0.025, po);
    const hi = quantile('beta', 0.975, po);
    const pAbove = 1 - DISTS.beta.cdf(0.75, po);
    const row = (label, value) => el('div', { class: 'stat' }, [el('span', { class: 'stat-label', html: label }), el('span', { class: 'stat-value', html: value })]);
    this.statsBox.replaceChildren(
      el('h4', { text: 'Resumen' }),
      row('Media previa', fmtFixed(DISTS.beta.mean(pr), 3)),
      row(`Posterior ${tex(`\\text{Beta}(${fmt(po.a, 1)},\\ ${fmt(po.b, 1)})`)}`, ''),
      row('Media posterior', fmtFixed(DISTS.beta.mean(po), 3)),
      row('Intervalo de credibilidad 95 %', `[${fmtFixed(lo, 3)}, ${fmtFixed(hi, 3)}]`),
      row(tex('P(p > 0.75 \\mid \\text{datos})'), fmtFixed(pAbove, 3)),
      el('p', { class: 'stat-note', html: renderMath(n === 0
        ? 'Sin datos, la posterior es igual al prior.'
        : `Peso del prior en la media posterior: $w = ${fmtFixed(w, 2)}$; peso de los datos: $${fmtFixed(1 - w, 2)}$.`) }),
    );
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;
    this.draw();
  }

  pause() {}

  draw() {
    const t = theme();
    const pr = { a: this.a, b: this.b };
    const po = this.post();
    const g = this.goals;
    const f = this.misses;
    const n = g + f;
    const xs = Array.from({ length: 399 }, (_, i) => (i + 1) / 400);
    const val = (p) => xs.map((x) => { const y = density('beta', x, p); return isFinite(y) ? y : null; });
    const yPrior = val(pr);
    const yPost = val(po);
    const lo = quantile('beta', 0.025, po);
    const hi = quantile('beta', 0.975, po);
    const band = xs.filter((x) => x >= lo && x <= hi);

    const data = [
      { type: 'scatter', mode: 'lines', x: band, y: band.map((x) => density('beta', x, po)), fill: 'tozeroy', fillcolor: t.band, line: { width: 0 }, name: 'Credibilidad 95 %', hoverinfo: 'skip' },
      { type: 'scatter', mode: 'lines', x: xs, y: yPrior, name: 'Prior', line: { color: t.muted, width: 2, dash: 'dash' }, hovertemplate: 'p = %{x:.3f}<br>densidad = %{y:.3f}<extra>Prior</extra>' },
    ];
    let yLik = [];
    if (n > 0) {
      yLik = val({ a: g + 1, b: f + 1 });
      data.push({ type: 'scatter', mode: 'lines', x: xs, y: yLik, name: 'Solo datos', line: { color: t.histLine, width: 1.8, dash: 'dot' }, hovertemplate: 'p = %{x:.3f}<br>densidad = %{y:.3f}<extra>Solo datos</extra>' });
    }
    data.push({ type: 'scatter', mode: 'lines', x: xs, y: yPost, name: 'Posterior', line: { color: t.theory, width: 3 }, hovertemplate: 'p = %{x:.3f}<br>densidad = %{y:.3f}<extra>Posterior</extra>' });

    // Máximo lejos de los bordes: con α < 1 o β < 1 la densidad diverge en 0 o 1.
    const finiteMax = (arr) => Math.max(0, ...arr.filter((y, i) => y !== null && xs[i] >= 0.01 && xs[i] <= 0.99));
    const L = baseLayout({ xTitle: 'Probabilidad de anotar un penal, p', yTitle: 'Densidad', height: 300 });
    L.xaxis.range = [0, 1];
    L.yaxis.range = [0, 1.1 * Math.max(finiteMax(yPrior), finiteMax(yPost), finiteMax(yLik))];
    L.shapes = [];
    L.annotations = [];
    if (this.mystery?.revealed) {
      L.shapes.push({ type: 'line', xref: 'x', yref: 'paper', x0: this.mystery.p, x1: this.mystery.p, y0: 0, y1: 1, line: { color: t.mean, width: 2.5 } });
      L.annotations.push({ x: this.mystery.p, y: 1, xref: 'x', yref: 'paper', xanchor: this.mystery.p > 0.8 ? 'right' : 'left', yanchor: 'top', xshift: this.mystery.p > 0.8 ? -4 : 4, text: `p real = ${fmtFixed(this.mystery.p, 3)}`, showarrow: false, font: { size: 12, color: t.mean } });
    }
    L.margin.t = 34;
    plot(this.postDiv, data, L);

    // Predictiva: Beta-Binomial vs Binomial con p = media posterior
    const m = this.nPred;
    const ys = Array.from({ length: m + 1 }, (_, y) => y);
    const bb = ys.map((y) => density('betabinom', y, { n: m, ...po }));
    const pHat = DISTS.beta.mean(po);
    const bi = ys.map((y) => density('binomial', y, { n: m, p: pHat }));
    const L2 = baseLayout({ xTitle: `Goles en los próximos ${m} penales`, yTitle: 'Probabilidad', height: 240 });
    L2.xaxis.range = [-0.6, m + 0.6];
    L2.xaxis.dtick = 1;
    plot(this.predDiv, [
      { type: 'bar', x: ys, y: bb, name: 'Predictiva Beta-Binomial', marker: { color: t.theory }, opacity: 0.85, hovertemplate: 'P(%{x} goles) = %{y:.4f}<extra>Beta-Binomial</extra>' },
      { type: 'scatter', mode: 'markers', x: ys, y: bi, name: `Binomial con p = ${fmtFixed(pHat, 3)}`, marker: { color: t.hist, size: 9, symbol: 'diamond', line: { color: t.histLine, width: 1 } }, hovertemplate: 'P(%{x} goles) = %{y:.4f}<extra>Binomial</extra>' },
    ], L2);
  }
}

export const FAMILY = {
  id: 'bayes',
  short: 'Bayes',
  kicker: 'Sección bayesiana',
  title: 'Aprender de los datos: el nuevo cobrador',
  intro: `Hasta ahora $p$ era un número conocido. En la vida real hay que <em>estimarlo</em> a partir de lo que
    observamos. El enfoque bayesiano combina lo que creíamos antes (prior) con los penales observados
    (verosimilitud Binomial) para obtener lo que creemos después (posterior).`,
  items: [{ id: 'beta-binomial', tocLabel: 'Beta–Binomial', create: () => new BayesSection() }],
};
