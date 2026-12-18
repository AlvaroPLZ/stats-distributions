// Familia 1 — Intentos y goles: Binomial, Geométrica, Binomial Negativa.
import { fmt } from '../ui.js';

const pct = (v) => `${Math.round(v * 100)} %`;

const pParam = (help) => ({
  key: 'p', label: 'Probabilidad de gol por tiro', symbol: 'p',
  min: 0.05, max: 0.95, step: 0.01, value: 0.3, format: pct, help,
});

export const binomial = {
  id: 'binomial',
  dist: 'binomial',
  title: 'Binomial',
  question: '¿Cuántos goles anota un cobrador en una tanda de 10 penales?',
  story: `<p>Un delantero practica <strong>n penales</strong>. Cada uno entra con la misma probabilidad
    <strong>p</strong> y lo que pasa en un penal no cambia los demás (son independientes). La variable
    aleatoria $X$ cuenta los <strong>goles</strong> de la tanda: puede valer $0, 1, \\dots, n$.</p>`,
  params: [
    { key: 'n', label: 'Penales en la tanda', symbol: 'n', min: 1, max: 30, step: 1, value: 10, unit: 'penales',
      help: 'Cuántos penales patea en la sesión de práctica.' },
    { key: 'p', label: 'Probabilidad de anotar cada penal', symbol: 'p', min: 0.05, max: 0.99, step: 0.01, value: 0.75, format: pct,
      help: 'Qué tan probable es que un penal cualquiera termine en gol.' },
  ],
  fullSupport: true,
  xName: 'Goles',
  xTitle: 'Goles anotados en la tanda (X)',
  unit: 'goles',
  sampleNoun: ['tanda simulada', 'tandas simuladas'],
  simHelp: 'Cada muestra es una tanda completa: se patean los $n$ penales uno por uno y se cuentan los goles.',
  formulas: {
    density: 'P(X = k) = \\binom{n}{k}\\, p^{k} (1-p)^{n-k}, \\qquad k = 0, 1, \\dots, n',
    cdf: 'F(x) = P(X \\le x) = \\sum_{k=0}^{\\lfloor x \\rfloor} \\binom{n}{k}\\, p^{k} (1-p)^{n-k}',
    mean: 'np',
    variance: 'np(1-p)',
  },
  statsNote: ({ n, p }) => `Con estos valores, la probabilidad de anotar <strong>todos</strong> es $p^n = ${fmt(p ** n, 4)}$.`,
  notes: `<p><strong>Supuestos:</strong> número de intentos fijo, intentos independientes y la misma $p$ en
    todos. En la cancha real la presión o el portero pueden cambiar $p$ de un penal a otro: ese es el
    supuesto más frágil.</p>
    <ul>
      <li>Con $n = 1$ es una <strong>Bernoulli</strong>: un solo penal, gol o fallo.</li>
      <li>Para $n$ fijo, la varianza $np(1-p)$ es máxima en $p = 0.5$: la tanda es más impredecible cuando
      el cobrador es «moneda al aire».</li>
      <li>Es la suma de $n$ Bernoulli independientes, así que por el Teorema Central del Límite se parece a
      una Normal cuando $n$ es grande (prueba $n = 30$, $p = 0.5$).</li>
    </ul>`,
  scipy: 'stats.binom(n, p)',
};

export const geometric = {
  id: 'geometrica',
  dist: 'geometric',
  title: 'Geométrica',
  question: '¿Cuántos tiros necesita un delantero para anotar su primer gol?',
  story: `<p>Un delantero tira a gol una y otra vez. Cada tiro entra con probabilidad <strong>p</strong>,
    independientemente de los anteriores. La variable $X$ es el <strong>número total de tiros</strong>
    hasta el primer gol, <em>contando el tiro que entra</em>: $X = 1, 2, 3, \\dots$</p>`,
  params: [pParam('Probabilidad de que un tiro cualquiera termine en gol.')],
  rangeQ: [0, 0.99],
  xName: 'Tiros',
  xTitle: 'Tiros hasta el primer gol (X)',
  unit: 'tiros',
  sampleNoun: ['delantero simulado', 'delanteros simulados'],
  simHelp: 'Cada muestra es un delantero que tira hasta anotar; se registra cuántos tiros le tomó.',
  formulas: {
    density: 'P(X = k) = (1-p)^{k-1}\\, p, \\qquad k = 1, 2, 3, \\dots',
    cdf: 'F(x) = P(X \\le x) = 1 - (1-p)^{\\lfloor x \\rfloor}, \\qquad x \\ge 1',
    mean: '\\dfrac{1}{p}',
    variance: '\\dfrac{1-p}{p^{2}}',
  },
  statsNote: ({ p }) => `Probabilidad de necesitar <strong>más de 10 tiros</strong>: $(1-p)^{10} = ${fmt((1 - p) ** 10, 4)}$.`,
  notes: `<p><strong>Convención:</strong> aquí $X$ cuenta tiros totales (soporte $1, 2, \\dots$), igual que
    <code>scipy.stats.geom</code>. Otros libros cuentan los <em>fallos antes del primer gol</em>
    ($Y = X - 1$, soporte $0, 1, \\dots$); la media entonces es $(1-p)/p$.</p>
    <ul>
      <li><strong>Falta de memoria:</strong> $P(X > s + t \\mid X > s) = P(X > t)$. Si el delantero ya falló 5
      tiros, los que le faltan se distribuyen igual que al principio: no «le toca» anotar.</li>
      <li>Es el caso $k = 1$ de la Binomial Negativa (siguiente sección) y la versión discreta de la
      Exponencial.</li>
    </ul>`,
  scipy: 'stats.geom(p)',
};

export const negbinomial = {
  id: 'binomial-negativa',
  dist: 'negbinomial',
  title: 'Binomial Negativa',
  question: '¿Cuántos tiros necesita un delantero para llegar a k goles?',
  story: `<p>La misma historia que la Geométrica, pero ahora el delantero no se detiene en el primer gol:
    sigue tirando hasta completar <strong>k goles</strong>. $X$ es el <strong>número total de
    tiros</strong>, contando el que completa el $k$-ésimo gol: $X = k, k+1, k+2, \\dots$</p>`,
  params: [
    { key: 'k', label: 'Goles que debe anotar', symbol: 'k', min: 1, max: 10, step: 1, value: 3, unit: 'goles',
      help: 'Meta de goles: el delantero deja de tirar al llegar a ella.' },
    pParam('Probabilidad de que un tiro cualquiera termine en gol.'),
  ],
  rangeQ: [0, 0.99],
  xName: 'Tiros',
  xTitle: 'Tiros hasta el k-ésimo gol (X)',
  unit: 'tiros',
  sampleNoun: ['delantero simulado', 'delanteros simulados'],
  simHelp: 'Cada muestra es un delantero que tira hasta acumular $k$ goles; se registra el total de tiros.',
  formulas: {
    density: 'P(X = x) = \\binom{x-1}{k-1}\\, p^{k} (1-p)^{x-k}, \\qquad x = k, k+1, \\dots',
    cdf: 'F(x) = P(\\text{al menos } k \\text{ goles en } \\lfloor x \\rfloor \\text{ tiros}) = I_{p}\\big(k,\\, \\lfloor x \\rfloor - k + 1\\big)',
    mean: '\\dfrac{k}{p}',
    variance: '\\dfrac{k(1-p)}{p^{2}}',
  },
  notes: `<p><strong>Por qué el coeficiente $\\binom{x-1}{k-1}$:</strong> el último tiro tiene que ser gol, y
    los otros $k-1$ goles pueden estar en cualquiera de los $x-1$ tiros anteriores.</p>
    <ul>
      <li>Es la suma de $k$ Geométricas independientes: el tiempo hasta el 1er gol, más el tiempo del 1º al
      2º, etc. Por eso la media es $k$ veces $1/p$. Con $k = 1$ recuperas la Geométrica.</li>
      <li><strong>Relación con la Binomial:</strong> «necesitar a lo más $x$ tiros para $k$ goles» es lo mismo
      que «anotar al menos $k$ goles en $x$ tiros». Así se calcula la CDF ($I_p$ es la beta incompleta
      regularizada).</li>
      <li><strong>Convención:</strong> <code>scipy.stats.nbinom</code> cuenta <em>fallos</em> ($X - k$); por
      eso el equivalente lleva <code>loc=k</code>.</li>
    </ul>`,
  scipy: 'stats.nbinom(k, p, loc=k)',
};

export const FAMILY = {
  id: 'intentos',
  short: 'Intentos',
  kicker: 'Familia 1 · discretas',
  title: 'Intentos y goles',
  intro: `Tres distribuciones que nacen de la misma pieza: un tiro que es gol con probabilidad $p$,
    repetido de forma independiente (un <em>ensayo de Bernoulli</em>). Cambia solo la pregunta:
    ¿cuántos goles en $n$ tiros?, ¿cuántos tiros hasta el primer gol?, ¿y hasta $k$ goles?`,
  items: [binomial, geometric, negbinomial],
};
