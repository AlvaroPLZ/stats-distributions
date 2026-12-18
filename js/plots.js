// Envoltura delgada sobre Plotly con los colores del tema actual.
import { cssVar } from './ui.js';

export const PLOT_CONFIG = {
  displayModeBar: false,
  responsive: true,
  scrollZoom: false,
};

export function theme() {
  return {
    text: cssVar('--text'),
    muted: cssVar('--muted'),
    grid: cssVar('--grid'),
    surface: cssVar('--surface'),
    theory: cssVar('--theory'),
    theory2: cssVar('--theory-2'),
    hist: cssVar('--hist'),
    histLine: cssVar('--hist-line'),
    mean: cssVar('--mean'),
    band: cssVar('--band'),
  };
}

/** Layout base: ejes con título, cuadrícula suave, sin márgenes de más. */
export function baseLayout({ xTitle, yTitle, height = 320, xType = 'linear', yType = 'linear' }) {
  const t = theme();
  const axis = (title, type) => ({
    title: { text: title, font: { size: 12, color: t.muted }, standoff: 8 },
    type,
    gridcolor: t.grid,
    zerolinecolor: t.grid,
    linecolor: t.grid,
    tickfont: { size: 11, color: t.muted },
    // Sin automargin: obliga a Plotly a redibujar varias veces y a recalcular el
    // layout de toda la página (muy costoso en una página larga). Márgenes fijos.
    automargin: false,
    fixedrange: true,
  });
  return {
    height,
    margin: { l: 62, r: 14, t: 34, b: 48 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: cssVar('--font'), color: t.text },
    xaxis: axis(xTitle, xType),
    yaxis: axis(yTitle, yType),
    showlegend: true,
    legend: { orientation: 'h', x: 0, y: 1.02, yanchor: 'bottom', font: { size: 11, color: t.muted }, bgcolor: 'rgba(0,0,0,0)' },
    bargap: 0.08,
    hoverlabel: { font: { family: cssVar('--font') } },
    separators: '.,',
  };
}

/** Tallos (líneas verticales con punto) para una PMF teórica. */
export function stems(xs, ys) {
  const sx = [];
  const sy = [];
  xs.forEach((x, i) => {
    sx.push(x, x, null);
    sy.push(0, ys[i], null);
  });
  return { sx, sy };
}

export function plot(div, data, layout) {
  return window.Plotly.react(div, data, layout, PLOT_CONFIG);
}
