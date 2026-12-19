// Familia 1 — Intentos y goles: Binomial, Hipergeométrica, Geométrica, Binomial Negativa.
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

export const hypergeom = {
  id: 'hipergeometrica',
  dist: 'hypergeom',
  title: 'Hipergeométrica',
  question: 'Si el DT sortea a los titulares, ¿cuántos delanteros salen?',
  story: `<p>Una convocatoria de <strong>N jugadores</strong> incluye <strong>K delanteros</strong>. Un DT muy
    indeciso sortea a sus <strong>n titulares</strong>, sin repetir a nadie. $X$ es el número de delanteros
    entre los titulares. Parece una Binomial, pero hay una diferencia clave: cada jugador que sale ya no
    puede volver a salir, así que lo que queda cambia con cada elección y las elecciones
    <strong>no son independientes</strong>.</p>`,
  params: [
    { key: 'N', label: 'Jugadores convocados', symbol: 'N', min: 15, max: 30, step: 1, value: 23, unit: 'jugadores',
      help: 'Tamaño de la convocatoria: el grupo del que se sortea.' },
    { key: 'K', label: 'Delanteros en la convocatoria', symbol: 'K', min: 1, max: 10, step: 1, value: 6, unit: 'delanteros',
      help: 'Cuántos de los convocados son delanteros.' },
    { key: 'n', label: 'Titulares sorteados', symbol: 'n', min: 1, max: 15, step: 1, value: 11, unit: 'titulares',
      help: 'Cuántos jugadores se eligen, sin repetir.' },
  ],
  fullSupport: true,
  xName: 'Delanteros',
  xTitle: 'Delanteros entre los titulares (X)',
  unit: 'delanteros',
  sampleNoun: ['sorteo simulado', 'sorteos simulados'],
  simHelp: 'Cada muestra es un sorteo: se eligen los $n$ titulares uno por uno, sin repetir, y se cuentan los delanteros.',
  formulas: {
    density: 'P(X = k) = \\dfrac{\\binom{K}{k}\\binom{N-K}{n-k}}{\\binom{N}{n}}, \\qquad \\max(0,\\, n-N+K) \\le k \\le \\min(n, K)',
    cdf: 'F(x) = \\sum_{k \\le \\lfloor x \\rfloor} \\dfrac{\\binom{K}{k}\\binom{N-K}{n-k}}{\\binom{N}{n}}',
    mean: 'n\\,\\dfrac{K}{N}',
    variance: 'n\\,\\dfrac{K}{N}\\,\\dfrac{N-K}{N}\\,\\dfrac{N-n}{N-1}',
  },
  statsNote: ({ N, K, n }) => {
    const p = K / N;
    const vBin = n * p * (1 - p);
    const vHyp = vBin * (N - n) / (N - 1);
    return `Una Binomial con la misma $p = K/N = ${fmt(p, 3)}$ (sorteo <em>con</em> reemplazo) tendría varianza
      ${fmt(vBin, 2)}; sin reemplazo es ${fmt(vHyp, 2)}. El factor de corrección es $\\tfrac{N-n}{N-1} = ${fmt((N - n) / (N - 1), 3)}$.`;
  },
  notes: `<p><strong>Con o sin reemplazo:</strong> la media es la misma que en la Binomial ($np$ con $p = K/N$), pero
    la varianza se multiplica por $\\frac{N-n}{N-1} < 1$. Sacar sin reemplazo da resultados más predecibles,
    porque cada delantero que sale deja menos delanteros disponibles.</p>
    <ul>
      <li>Si sorteas a <strong>todos</strong> ($n = N$), salen exactamente los $K$ delanteros y la varianza es 0.
      Pruébalo con $N = 15$ y $n = 15$.</li>
      <li>Si la convocatoria es enorme comparada con $n$, sacar uno casi no cambia lo que queda y la
      Hipergeométrica se parece a una Binomial$(n, K/N)$.</li>
      <li>Aparece en el control de calidad (lotes defectuosos), en las loterías y en la prueba exacta de Fisher.</li>
      <li><strong>Ojo con los nombres en scipy:</strong> <code>hypergeom(M, n, N)</code> usa $M$ para el total,
      $n$ para los «éxitos» y $N$ para las extracciones, justo al revés de la notación de los libros.</li>
    </ul>`,
  scipy: 'stats.hypergeom(M=N, n=K, N=n)',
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
  intro: `Tres distribuciones nacen de la misma pieza: un tiro que es gol con probabilidad $p$, repetido de
    forma independiente (un <em>ensayo de Bernoulli</em>). Solo cambia la pregunta: ¿cuántos goles en $n$
    tiros?, ¿cuántos tiros hasta el primer gol?, ¿y hasta $k$ goles? La Hipergeométrica es el contraste:
    cuenta éxitos igual que la Binomial, pero eligiendo <em>sin reemplazo</em>, así que los intentos ya no
    son independientes.`,
  items: [binomial, hypergeom, geometric, negbinomial],
};
