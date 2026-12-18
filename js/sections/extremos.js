// Familia 4 — Duración y extremos: Weibull y Gumbel.
import { DISTS } from '../dist.js';
import { fmt, fmtFixed } from '../ui.js';

export const weibull = {
  id: 'weibull',
  dist: 'weibull',
  title: 'Weibull',
  question: '¿Cuántos meses dura un director técnico en el cargo?',
  story: `<p>Cada mes, un DT corre el riesgo de ser despedido. La pregunta clave es si ese
    <strong>riesgo cambia con el tiempo</strong>. La Weibull lo controla con un parámetro de forma
    <strong>k</strong>: si $k < 1$ el riesgo baja (el que sobrevive al arranque se consolida), si $k = 1$ es
    constante y si $k > 1$ sube (desgaste). $X$ es la duración en <strong>meses</strong>.</p>`,
  params: [
    { key: 'k', label: 'Forma (cómo cambia el riesgo)', symbol: 'k', min: 0.5, max: 5, step: 0.1, value: 1.5,
      help: '$k < 1$: riesgo que baja; $k = 1$: constante; $k > 1$: riesgo que crece con los meses.' },
    { key: 'lambda', label: 'Escala', symbol: '\\lambda', min: 6, max: 48, step: 1, value: 18, unit: 'meses',
      help: 'Duración típica: el 63.2 % de los DT ya se fue al llegar a $\\lambda$ meses.' },
  ],
  rangeQ: [0, 0.99],
  xName: 'Duración',
  xTitle: 'Meses en el cargo',
  unit: 'meses',
  unitSq: 'meses²',
  xDigits: 1,
  statDigits: 1,
  sampleNoun: ['DT simulado', 'DT simulados'],
  simHelp: 'Transformada inversa: con $U$ uniforme, $X = \\lambda\\,(-\\ln U)^{1/k}$.',
  formulas: {
    density: 'f(x) = \\dfrac{k}{\\lambda}\\Big(\\dfrac{x}{\\lambda}\\Big)^{k-1} e^{-(x/\\lambda)^{k}}, \\qquad x \\ge 0',
    cdf: 'F(x) = 1 - e^{-(x/\\lambda)^{k}}',
    mean: '\\lambda\\, \\Gamma(1 + 1/k)',
    variance: '\\lambda^{2}\\big[\\Gamma(1 + 2/k) - \\Gamma(1 + 1/k)^{2}\\big]',
  },
  statsNote: (p) => {
    const s12 = 1 - DISTS.weibull.cdf(12, p);
    const trend = p.k < 1 ? 'decreciente' : p.k === 1 ? 'constante' : 'creciente';
    return `Probabilidad de que siga en el cargo <strong>después de 12 meses</strong>: ${fmt(s12, 3)}. Con $k = ${fmtFixed(p.k, 1)}$ el riesgo de despido es <strong>${trend}</strong>.`;
  },
  notes: `<p><strong>Función de riesgo</strong> (tasa de despido entre los que siguen en el cargo):
    $h(x) = \\dfrac{f(x)}{1 - F(x)} = \\dfrac{k}{\\lambda}\\Big(\\dfrac{x}{\\lambda}\\Big)^{k-1}$. Es una
    potencia de $x$: decreciente si $k < 1$, constante si $k = 1$ y creciente si $k > 1$.</p>
    <ul>
      <li>Con $k = 1$ es una <strong>Exponencial</strong> con media $\\lambda$: sin memoria, el riesgo no
      depende de cuánto lleva el DT.</li>
      <li>Con $k \\approx 3.5$ se parece a una Normal. Con $k < 1$ la densidad se dispara en $x = 0$: muchos
      despidos tempranos.</li>
      <li>Se usa en análisis de supervivencia y confiabilidad (vida útil de piezas, duración de contratos).</li>
    </ul>`,
  scipy: 'stats.weibull_min(c=k, scale=λ)',
};

export const gumbel = {
  id: 'gumbel',
  dist: 'gumbel',
  title: 'Gumbel',
  question: '¿Qué tan rápido es el disparo más rápido de la jornada?',
  story: `<p>En cada jornada se patean cientos de tiros. No nos interesa un tiro típico sino el
    <strong>máximo</strong>: el cañonazo más veloz. La teoría de valores extremos dice que el máximo de
    muchas variables con colas «ligeras» (como la Normal) sigue una Gumbel. $X$ es la velocidad del disparo
    más rápido, en <strong>km/h</strong>.</p>`,
  params: [
    { key: 'mu', label: 'Ubicación (moda)', symbol: '\\mu', min: 90, max: 130, step: 1, value: 110, unit: 'km/h',
      help: 'La velocidad máxima más frecuente de una jornada típica.' },
    { key: 'beta', label: 'Escala', symbol: '\\beta', min: 2, max: 15, step: 0.5, value: 6, unit: 'km/h',
      help: 'Qué tanto varía el récord de una jornada a otra.' },
  ],
  rangeQ: [0.001, 0.998],
  xName: 'Velocidad',
  xTitle: 'Disparo más rápido de la jornada (km/h)',
  unit: 'km/h',
  unitSq: '(km/h)²',
  xDigits: 1,
  statDigits: 1,
  sampleNoun: ['jornada simulada', 'jornadas simuladas'],
  simHelp: 'Transformada inversa: con $U$ uniforme, $X = \\mu - \\beta \\ln(-\\ln U)$.',
  formulas: {
    density: 'f(x) = \\dfrac{1}{\\beta}\\, e^{-(z + e^{-z})}, \\qquad z = \\dfrac{x - \\mu}{\\beta}',
    cdf: 'F(x) = \\exp\\!\\big(-e^{-(x-\\mu)/\\beta}\\big)',
    mean: '\\mu + \\beta\\gamma \\;\\; (\\gamma \\approx 0.5772)',
    variance: '\\dfrac{\\pi^{2}\\beta^{2}}{6}',
  },
  statsNote: (p) => `Probabilidad de que el récord de la jornada supere los 125 km/h: ${fmt(1 - DISTS.gumbel.cdf(125, p), 4)}.`,
  notes: `<p><strong>Teorema de Fisher–Tippett–Gnedenko:</strong> el máximo (bien normalizado) de muchas
    variables independientes solo puede tender a tres familias: Gumbel, Fréchet o Weibull invertida. La
    Gumbel aparece cuando las colas decaen exponencialmente (Normal, Exponencial, Gamma…).</p>
    <ul>
      <li>Es <strong>asimétrica a la derecha</strong>: un récord muy alto es más plausible que uno muy bajo.
      Moda $\\mu$ &lt; mediana $\\mu - \\beta\\ln\\ln 2$ &lt; media $\\mu + \\beta\\gamma$.</li>
      <li>$\\gamma$ es la constante de Euler–Mascheroni. Esta es la Gumbel de <em>máximos</em>
      (<code>gumbel_r</code>); la de mínimos es su reflejo.</li>
      <li>Se usa para diseñar contra extremos: la crecida máxima de un río, la ráfaga de viento más fuerte.</li>
    </ul>`,
  scipy: 'stats.gumbel_r(loc=μ, scale=β)',
};

export const FAMILY = {
  id: 'extremos',
  short: 'Extremos',
  kicker: 'Familia 4 · continuas',
  title: 'Duración y extremos',
  intro: `Dos preguntas que no son sobre un valor típico: <em>¿cuánto dura algo?</em> (Weibull, el modelo
    estándar de supervivencia) y <em>¿qué tan grande es el máximo?</em> (Gumbel, valores extremos).`,
  items: [weibull, gumbel],
};
