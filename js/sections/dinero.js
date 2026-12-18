// Familia 3 — Jugadores y dinero: Normal, Log-normal y Pareto.
import { DISTS } from '../dist.js';
import { fmt, fmtFixed } from '../ui.js';
import { TailsPanel } from '../panels.js';

const mdp = (v) => `${fmtFixed(v, v < 10 ? 1 : 0)} MDP`;

export const normal = {
  id: 'normal',
  dist: 'normal',
  title: 'Normal',
  question: '¿Qué estatura tiene un jugador del plantel?',
  story: `<p>La estatura es el resultado de <strong>muchos factores pequeños</strong> que se suman (genes,
    alimentación, etc.). Por el Teorema Central del Límite, esa suma tiende a una campana simétrica
    alrededor de un promedio <strong>μ</strong>, con una dispersión <strong>σ</strong>. $X$ es la estatura,
    en centímetros, de un jugador elegido al azar.</p>`,
  params: [
    { key: 'mu', label: 'Estatura promedio', symbol: '\\mu', min: 160, max: 195, step: 0.5, value: 178, unit: 'cm',
      help: 'El centro de la campana: la estatura típica del plantel.' },
    { key: 'sigma', label: 'Dispersión', symbol: '\\sigma', min: 2, max: 15, step: 0.5, value: 7, unit: 'cm',
      help: 'Qué tan distintos son los jugadores entre sí (porteros altos, extremos bajitos…).' },
  ],
  rangeQ: [0.0005, 0.9995],
  xName: 'Estatura',
  xTitle: 'Estatura del jugador (cm)',
  unit: 'cm',
  unitSq: 'cm²',
  xDigits: 1,
  statDigits: 1,
  sampleNoun: ['jugador simulado', 'jugadores simulados'],
  simHelp: 'Cada muestra es un jugador; su estatura se genera con el método de Box–Muller a partir de dos uniformes.',
  formulas: {
    density: 'f(x) = \\dfrac{1}{\\sigma\\sqrt{2\\pi}}\\, \\exp\\!\\Big(-\\dfrac{(x-\\mu)^{2}}{2\\sigma^{2}}\\Big)',
    cdf: 'F(x) = \\Phi\\!\\Big(\\dfrac{x-\\mu}{\\sigma}\\Big), \\qquad \\Phi(z) = \\tfrac12\\big[1 + \\operatorname{erf}(z/\\sqrt2)\\big]',
    mean: '\\mu',
    variance: '\\sigma^{2}',
  },
  statsNote: (p) => {
    const over = 1 - DISTS.normal.cdf(190, p);
    return `Regla 68–95–99.7: el 95 % del plantel mide entre ${fmt(p.mu - 2 * p.sigma, 1)} y ${fmt(p.mu + 2 * p.sigma, 1)} cm.
      Probabilidad de medir más de 190 cm: ${fmt(over, 4)}.`;
  },
  notes: `<p><strong>Por qué aparece tanto:</strong> la suma (o el promedio) de muchas variables independientes
    con varianza finita se parece a una Normal, sin importar su distribución original (Teorema Central del
    Límite). Por eso la Binomial con $n$ grande se ve como campana.</p>
    <ul>
      <li>La CDF $\\Phi$ no tiene fórmula cerrada; se calcula con la función de error $\\operatorname{erf}$.</li>
      <li>Simétrica: media = mediana = moda = $\\mu$. Si estandarizas, $Z = (X-\\mu)/\\sigma \\sim N(0, 1)$.</li>
      <li>Ojo: el modelo da probabilidad (minúscula) a estaturas negativas o de 3 metros; es una aproximación
      útil, no una ley física.</li>
    </ul>`,
  scipy: 'stats.norm(μ, σ)',
};

export const lognormal = {
  id: 'lognormal',
  dist: 'lognormal',
  title: 'Log-normal',
  question: '¿Cuánto gana un jugador del plantel?',
  story: `<p>Los salarios crecen por <strong>aumentos porcentuales</strong> (renovaciones, bonos, traspasos):
    el efecto es <em>multiplicativo</em>. Si $\\ln X$ es Normal, $X$ es Log-normal: siempre positiva y con
    cola larga a la derecha. $X$ es el salario anual de un jugador, en <strong>millones de pesos (MDP)</strong>.</p>`,
  params: [
    { key: 'median', label: 'Salario mediano', symbol: 'e^{\\mu}', min: 1, max: 30, step: 0.5, value: 8, format: mdp,
      help: 'La mitad del plantel gana menos que esto y la otra mitad, más.' },
    { key: 'sigma', label: 'Desigualdad', symbol: '\\sigma', min: 0.1, max: 1.5, step: 0.05, value: 0.8,
      help: 'Dispersión de $\\ln X$: con $\\sigma$ grande, unos pocos ganan muchísimo más que el resto.' },
  ],
  rangeQ: [0, 0.99],
  xName: 'Salario',
  xTitle: 'Salario anual (millones de pesos)',
  unit: 'MDP',
  unitSq: 'MDP²',
  xDigits: 1,
  sampleNoun: ['jugador simulado', 'jugadores simulados'],
  simHelp: 'Cada muestra es un jugador: se genera una Normal $Z$ y el salario es $\\text{mediana} \\cdot e^{\\sigma Z}$.',
  formulas: {
    density: 'f(x) = \\dfrac{1}{x\\,\\sigma\\sqrt{2\\pi}}\\, \\exp\\!\\Big(-\\dfrac{(\\ln x-\\mu)^{2}}{2\\sigma^{2}}\\Big), \\quad x > 0,\\; \\mu = \\ln(\\text{mediana})',
    cdf: 'F(x) = \\Phi\\!\\Big(\\dfrac{\\ln x - \\mu}{\\sigma}\\Big)',
    mean: 'e^{\\mu + \\sigma^{2}/2}',
    variance: '\\big(e^{\\sigma^{2}} - 1\\big)\\, e^{2\\mu + \\sigma^{2}}',
  },
  statsNote: ({ median, sigma }) => {
    const mean = median * Math.exp((sigma * sigma) / 2);
    const mode = median * Math.exp(-sigma * sigma);
    return `Moda ${fmt(mode, 1)} &lt; mediana ${fmt(median, 1)} &lt; media ${fmt(mean, 1)} MDP: unos pocos sueldos
      altos jalan el promedio hacia arriba.`;
  },
  notes: `<p><strong>Parametrización:</strong> el slider controla la mediana $e^{\\mu}$ (más intuitiva que
    $\\mu$) y $\\sigma$, la desviación estándar de $\\ln X$. En scipy, <code>s=σ</code> y
    <code>scale=mediana</code>.</p>
    <ul>
      <li>Si $X_1, X_2, \\dots$ son factores multiplicativos independientes, $\\ln(X_1 X_2 \\cdots)$ es una
      suma y el TCL la vuelve Normal: por eso la Log-normal es el «TCL multiplicativo».</li>
      <li>Su cola es larga pero <em>todos</em> sus momentos son finitos. Compárala con la Pareto (siguiente
      sección), donde la media o la varianza pueden no existir.</li>
    </ul>`,
  scipy: 'stats.lognorm(s=σ, scale=mediana)',
};

export const pareto = {
  id: 'pareto',
  dist: 'pareto',
  title: 'Pareto',
  question: '¿Cuánto gana una súper estrella?',
  story: `<p>Ahora miramos solo la <strong>élite</strong>: los jugadores que ganan más de un umbral
    <strong>x<sub>m</sub></strong>. En la cima, «al que más tiene, más se le da» (patrocinios, derechos de
    imagen) y aparece una <strong>ley de potencia</strong>: la probabilidad de ganar más de $x$ cae como
    $x^{-\\alpha}$. $X$ es el salario anual de una súper estrella, en millones de pesos.</p>`,
  params: [
    { key: 'xm', label: 'Umbral de súper estrella', symbol: 'x_m', min: 20, max: 100, step: 5, value: 50, format: mdp,
      help: 'Salario mínimo para entrar a la élite: nadie del grupo gana menos.' },
    { key: 'alpha', label: 'Índice de cola', symbol: '\\alpha', min: 0.6, max: 5, step: 0.05, value: 2.5,
      help: 'Qué tan rápido se vuelven raros los sueldos enormes. Con $\\alpha$ pequeño la cola es pesadísima.' },
  ],
  rangeQ: [0, 0.95],
  xName: 'Salario',
  xTitle: 'Salario anual de la súper estrella (millones de pesos)',
  unit: 'MDP',
  unitSq: 'MDP²',
  xDigits: 1,
  sampleNoun: ['estrella simulada', 'estrellas simuladas'],
  simHelp: 'Transformada inversa: con $U$ uniforme, $X = x_m\\, U^{-1/\\alpha}$. Fíjate en cuántas muestras caen fuera de la gráfica.',
  formulas: {
    density: 'f(x) = \\dfrac{\\alpha\\, x_m^{\\alpha}}{x^{\\alpha+1}}, \\qquad x \\ge x_m',
    cdf: 'F(x) = 1 - \\Big(\\dfrac{x_m}{x}\\Big)^{\\alpha}, \\qquad x \\ge x_m',
    mean: '\\dfrac{\\alpha\\, x_m}{\\alpha - 1}\\ (\\alpha > 1)',
    variance: '\\dfrac{x_m^{2}\\, \\alpha}{(\\alpha-1)^{2}(\\alpha-2)}\\ (\\alpha > 2)',
  },
  statsNote: ({ alpha }) => {
    if (alpha <= 1) return '<strong>Con α ≤ 1 la media es infinita:</strong> el promedio de muestras nunca se estabiliza, porque de vez en cuando aparece un sueldo descomunal.';
    const share = 0.2 ** (1 - 1 / alpha);
    const varNote = alpha <= 2 ? ' <strong>Con α ≤ 2 la varianza es infinita.</strong>' : '';
    return `El 20 % mejor pagado de las estrellas se lleva el ${fmt(100 * share, 1)} % de la nómina del grupo (con α ≈ 1.16 sale la famosa regla 80/20).${varNote}`;
  },
  notes: `<p><strong>Cola pesada:</strong> $P(X > x) = (x_m/x)^{\\alpha}$ decae como potencia, mucho más lento
    que la exponencial de la Normal o que la Log-normal. En escala log-log es una recta de pendiente
    $-\\alpha$ (ver el panel de contraste).</p>
    <ul>
      <li>El momento $E[X^m]$ existe solo si $\\alpha > m$. Por eso la media es $\\infty$ con $\\alpha \\le 1$ y
      la varianza con $\\alpha \\le 2$; scipy devuelve <code>inf</code> en esos casos.</li>
      <li><strong>Autosimilar:</strong> entre los que ganan más de $y \\ge x_m$, el salario vuelve a ser Pareto
      con el mismo $\\alpha$ y umbral $y$. «Los ricos entre los ricos» se ven igual.</li>
      <li>Participación del top $q$: el $q$ más rico tiene la fracción $q^{1 - 1/\\alpha}$ del total.</li>
    </ul>`,
  scipy: 'stats.pareto(b=α, scale=x_m)',
};

export const FAMILY = {
  id: 'dinero',
  short: 'Dinero',
  kicker: 'Familia 3 · continuas',
  title: 'Jugadores y dinero',
  intro: `Cuando las cosas se <em>suman</em> (estatura) sale una campana simétrica. Cuando se
    <em>multiplican</em> (salarios) sale una Log-normal con cola a la derecha. Y en la élite aparecen las
    leyes de potencia (Pareto), donde los extremos dominan. Todos los salarios están en millones de pesos
    al año y son <strong>ilustrativos</strong>.`,
  items: [normal, lognormal, pareto, { id: 'lognormal-vs-pareto', tocLabel: 'LN vs Pareto', create: () => new TailsPanel() }],
};
