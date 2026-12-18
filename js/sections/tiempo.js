// Familia 2 — Goles en el tiempo: Poisson y Gamma (con la misma λ).
import { el, fmt, fmtFixed } from '../ui.js';
import { PoissonGammaPanel } from '../panels.js';

const lambdaParam = {
  key: 'lambda', label: 'Ritmo de goles', symbol: '\\lambda',
  min: 0.2, max: 6, step: 0.1, value: 2.6,
  format: (v) => `${fmtFixed(v, 1)} por partido`,
  help: 'Cuántos goles hay en promedio en 90 minutos de juego.',
};

export const poisson = {
  id: 'poisson',
  dist: 'poisson',
  title: 'Poisson',
  question: '¿Cuántos goles habrá en un partido?',
  story: `<p>Los goles llegan <strong>al azar</strong> a lo largo del partido, a un ritmo promedio constante de
    <strong>λ goles por partido</strong>, y un gol no hace más ni menos probable el siguiente. Bajo esos
    supuestos, el número de goles $X$ en 90 minutos sigue una Poisson: $X = 0, 1, 2, \\dots$</p>`,
  params: [{ ...lambdaParam }],
  rangeQ: [0, 0.998],
  xName: 'Goles',
  xTitle: 'Goles en el partido (X)',
  unit: 'goles',
  sampleNoun: ['partido simulado', 'partidos simulados'],
  simHelp: `Cada muestra es un partido: se generan los minutos de los goles (esperas exponenciales entre
    uno y otro) y se cuentan los que caen antes del minuto 90. Es el mismo mecanismo que produce la Gamma.`,
  formulas: {
    density: 'P(X = k) = \\dfrac{e^{-\\lambda}\\, \\lambda^{k}}{k!}, \\qquad k = 0, 1, 2, \\dots',
    cdf: 'F(x) = \\sum_{k=0}^{\\lfloor x \\rfloor} \\dfrac{e^{-\\lambda}\\, \\lambda^{k}}{k!}',
    mean: '\\lambda',
    variance: '\\lambda',
  },
  statsNote: ({ lambda }) => `Probabilidad de un <strong>0 a 0</strong> (ningún gol): $e^{-\\lambda} = ${fmt(Math.exp(-lambda), 4)}$.`,
  notes: `<p><strong>Media = varianza.</strong> Es la huella de la Poisson. En datos reales de goles la
    varianza suele ser un poco mayor que la media (<em>sobredispersión</em>: hay partidos abiertos y
    partidos cerrados), y entonces se usa una Binomial Negativa en su versión de conteo.</p>
    <ul>
      <li><strong>Límite de la Binomial:</strong> divide el partido en $n$ intervalos muy cortos, cada uno con
      probabilidad $p = \\lambda/n$ de gol. Cuando $n \\to \\infty$, $\\text{Binomial}(n, \\lambda/n) \\to
      \\text{Poisson}(\\lambda)$.</li>
      <li><strong>Proceso de Poisson:</strong> si los goles llegan así, los minutos entre goles son
      Exponenciales con tasa $\\lambda/90$ por minuto, y el minuto del $k$-ésimo gol es Gamma. Eso es lo que
      muestra la siguiente sección.</li>
    </ul>`,
  scipy: 'stats.poisson(λ)',
};

export const gamma = {
  id: 'gamma',
  dist: 'gamma',
  title: 'Gamma',
  question: '¿En qué minuto cae el k-ésimo gol?',
  story: `<p>Misma historia que la Poisson, ahora mirando el <strong>reloj</strong>: $T_k$ es el minuto de
    juego en que cae el <strong>gol número k</strong>. Con goles que llegan a ritmo $\\lambda$ por partido, la
    tasa por minuto es $r = \\lambda/90$ y $T_k$ es la suma de $k$ esperas exponenciales. Si $T_k$ pasa de 90,
    piensa en minutos de juego acumulados (el reloj sigue en el siguiente partido).</p>`,
  params: [
    { key: 'k', label: 'Número de gol', symbol: 'k', min: 1, max: 8, step: 1, value: 2,
      format: (v) => `gol #${v}`, help: '¿Esperamos el primer gol, el segundo, el tercero…?' },
    { ...lambdaParam, help: 'La misma λ que en la Poisson: goles promedio en 90 minutos.' },
  ],
  extraControls(section) {
    section.linked = true;
    const box = el('input', { type: 'checkbox', id: 'gamma-link', checked: true });
    box.addEventListener('change', () => {
      section.linked = box.checked;
      if (box.checked) section.onLinkRestored?.();
    });
    return el('label', { class: 'check', for: 'gamma-link' }, [box, ' Usar la misma λ que en la Poisson']);
  },
  rangeQ: [0, 0.995],
  xName: 'Minuto',
  xTitle: 'Minutos de juego hasta el k-ésimo gol (Tₖ)',
  unit: 'min',
  unitSq: 'min²',
  xDigits: 1,
  statDigits: 1,
  sampleNoun: ['espera simulada', 'esperas simuladas'],
  simHelp: 'Cada muestra suma $k$ esperas exponenciales entre goles (tasa $\\lambda/90$ por minuto) y registra el minuto del gol $k$.',
  formulas: {
    density: 'f(t) = \\dfrac{r^{k}\\, t^{k-1} e^{-r t}}{(k-1)!}, \\qquad t > 0,\\; r = \\dfrac{\\lambda}{90}',
    cdf: 'F(t) = 1 - \\sum_{j=0}^{k-1} \\dfrac{e^{-r t} (r t)^{j}}{j!} = P\\big(\\text{Poisson}(r t) \\ge k\\big)',
    mean: '\\dfrac{k}{r} = \\dfrac{90k}{\\lambda}',
    variance: '\\dfrac{k}{r^{2}}',
  },
  statsNote: ({ k, lambda }) => {
    const r = lambda / 90;
    const p90 = 1 - Array.from({ length: k }, (_, j) => Math.exp(-r * 90) * (r * 90) ** j / factorial(j)).reduce((a, b) => a + b, 0);
    return `Tasa por minuto: $r = ${fmt(r, 4)}$. Probabilidad de que el gol #${k} caiga <strong>dentro de los 90 minutos</strong>: ${fmt(p90, 4)}.`;
  },
  notes: `<p><strong>La CDF es una Poisson disfrazada:</strong> «el gol $k$ llega antes del minuto $t$» es
    exactamente lo mismo que «hay al menos $k$ goles en los primeros $t$ minutos». Por eso
    $P(T_k \\le t) = P(N(t) \\ge k)$ con $N(t) \\sim \\text{Poisson}(\\lambda t / 90)$. El panel de abajo lo
    muestra en vivo.</p>
    <ul>
      <li>Con $k = 1$ es la <strong>Exponencial</strong>: minutos hasta el primer gol.</li>
      <li>Con $k$ entero se llama <strong>Erlang</strong>. La Gamma general permite $k$ real, pero entonces
      «el gol número 2.5» pierde sentido en esta historia.</li>
      <li><strong>Parametrización:</strong> forma $k$ y tasa $r = \\lambda/90$ por minuto; scipy usa escala
      $\\theta = 1/r = 90/\\lambda$ minutos.</li>
    </ul>`,
  scipy: 'stats.gamma(a=k, scale=90/λ)',
};

function factorial(j) {
  let f = 1;
  for (let i = 2; i <= j; i++) f *= i;
  return f;
}

export const FAMILY = {
  id: 'tiempo',
  short: 'Tiempo',
  kicker: 'Familia 2 · discreta y continua',
  title: 'Goles en el tiempo',
  intro: `Si los goles llegan al azar a un ritmo constante, hay dos preguntas naturales: <em>¿cuántos</em>
    goles caben en un partido? (Poisson, discreta) y <em>¿cuánto hay que esperar</em> para ver $k$ goles?
    (Gamma, continua). Son dos caras del mismo proceso y comparten el parámetro $\\lambda$.`,
  items: [poisson, gamma, { id: 'poisson-gamma', tocLabel: 'Poisson ↔ Gamma', create: (registry) => new PoissonGammaPanel(registry) }],
  link(registry) {
    const P = registry.get('poisson');
    const G = registry.get('gamma');
    P.onParamChange((key, v) => { if (G.linked && key === 'lambda') G.setParam('lambda', v); });
    G.onParamChange((key, v) => { if (G.linked && key === 'lambda') P.setParam('lambda', v); });
    G.onLinkRestored = () => G.setParam('lambda', P.values.lambda, { notify: true });
  },
};
