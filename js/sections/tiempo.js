// Familia 2 — Goles en el tiempo: Poisson, Exponencial y Gamma (con la misma λ).
import { el, fmt, fmtFixed } from '../ui.js';
import { PoissonGammaPanel } from '../panels.js';

const lambdaParam = {
  key: 'lambda', label: 'Ritmo de goles', symbol: '\\lambda',
  min: 0.2, max: 6, step: 0.1, value: 2.6,
  format: (v) => `${fmtFixed(v, 1)} por partido`,
  help: 'Cuántos goles hay en promedio en 90 minutos de juego.',
};

/** Casilla «Usar la misma λ que en la Poisson» (Exponencial y Gamma). */
function linkControl(id) {
  return (section) => {
    section.linked = true;
    const box = el('input', { type: 'checkbox', id, checked: true });
    box.addEventListener('change', () => {
      section.linked = box.checked;
      if (box.checked) section.onLinkRestored?.();
    });
    return el('label', { class: 'check', for: id }, [box, ' Usar la misma λ que en la Poisson']);
  };
}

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

export const exponential = {
  id: 'exponencial',
  dist: 'exponential',
  title: 'Exponencial',
  question: '¿En qué minuto cae el primer gol?',
  story: `<p>Si los goles llegan al azar a un ritmo de $\\lambda$ por partido (tasa $r = \\lambda/90$ por minuto),
    la espera $T$ hasta el <strong>primer gol</strong> es Exponencial. Es la versión continua de la Geométrica:
    en lugar de contar tiros, medimos minutos. Si $T$ pasa de 90, ese partido terminó 0 a 0 y el reloj sigue
    contando minutos de juego acumulados.</p>`,
  params: [{ ...lambdaParam, help: 'La misma λ que en la Poisson: goles promedio en 90 minutos.' }],
  extraControls: linkControl('exp-link'),
  rangeQ: [0, 0.99],
  xName: 'Minuto',
  xTitle: 'Minutos de juego hasta el primer gol (T)',
  unit: 'min',
  unitSq: 'min²',
  xDigits: 1,
  statDigits: 1,
  sampleNoun: ['espera simulada', 'esperas simuladas'],
  simHelp: 'Transformada inversa: con $U$ uniforme, $T = -\\ln(U)/r$, donde $r = \\lambda/90$.',
  formulas: {
    density: 'f(t) = r\\,e^{-r t}, \\qquad t \\ge 0,\; r = \\dfrac{\\lambda}{90}',
    cdf: 'F(t) = 1 - e^{-r t}',
    mean: '\\dfrac{1}{r} = \\dfrac{90}{\\lambda}',
    variance: '\\dfrac{1}{r^{2}}',
  },
  statsNote: ({ lambda }) => {
    const r = lambda / 90;
    return `Probabilidad de gol en los <strong>primeros 15 minutos</strong>: ${fmt(-Math.expm1(-15 * r), 3)}.
      Probabilidad de que no haya gol en 90 minutos: $e^{-\\lambda} = ${fmt(Math.exp(-lambda), 4)}$, el mismo
      0 a 0 que calcula la Poisson.`;
  },
  notes: `<p><strong>Falta de memoria:</strong> $P(T > s + t \\mid T > s) = P(T > t)$. Si van 60 minutos sin goles,
    la espera que falta desde ahí tiene la misma distribución que al inicio del partido: no «ya toca» un gol.
    Es la única distribución continua con esta propiedad (la Geométrica es su gemela discreta).</p>
    <ul>
      <li>Es la Gamma con $k = 1$ y la Weibull con $k = 1$ (riesgo constante).</li>
      <li>Su media y su desviación estándar son iguales: $1/r$.</li>
      <li>Conecta con la Poisson: $P(T > t) = e^{-rt} = P(N(t) = 0)$, «el primer gol todavía no llega» es lo
      mismo que «hasta el minuto $t$ hubo cero goles».</li>
    </ul>`,
  scipy: 'stats.expon(scale=90/λ)',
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
  extraControls: linkControl('gamma-link'),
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
  intro: `Si los goles llegan al azar a un ritmo constante, surgen tres preguntas naturales: <em>¿cuántos</em>
    goles caben en un partido? (Poisson, discreta), <em>¿cuánto hay que esperar</em> al primer gol?
    (Exponencial) ¿y al gol número $k$? (Gamma). Son caras del mismo proceso y comparten el parámetro $\\lambda$.`,
  items: [poisson, exponential, gamma, { id: 'poisson-gamma', tocLabel: 'Poisson ↔ Gamma', create: (registry) => new PoissonGammaPanel(registry) }],
  // Poisson, Exponencial y Gamma comparten λ mientras su casilla esté marcada.
  link(registry) {
    const P = registry.get('poisson');
    const linked = [registry.get('exponencial'), registry.get('gamma')];
    const broadcast = (source, v) => {
      if (source !== P) P.setParam('lambda', v);
      for (const s of linked) if (s !== source && s.linked) s.setParam('lambda', v);
    };
    P.onParamChange((key, v) => { if (key === 'lambda') broadcast(P, v); });
    for (const s of linked) {
      s.onParamChange((key, v) => { if (key === 'lambda' && s.linked) broadcast(s, v); });
      s.onLinkRestored = () => s.setParam('lambda', P.values.lambda, { notify: true });
    }
  },
};
