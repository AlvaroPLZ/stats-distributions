// Utilidades de interfaz: formato de números, KaTeX y creación de elementos.

const nf = (digits) =>
  new Intl.NumberFormat('es-MX', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const cache = new Map();

/** Formatea un número en español de México; ∞ para infinito. */
export function fmt(v, digits = 2) {
  if (v === Infinity) return '∞';
  if (v === -Infinity) return '−∞';
  if (Number.isNaN(v)) return '—';
  if (!cache.has(digits)) cache.set(digits, nf(digits));
  return cache.get(digits).format(v);
}

/** Formatea con un número fijo de decimales (útil para valores de sliders). */
export function fmtFixed(v, digits) {
  return new Intl.NumberFormat('es-MX', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}

/** Convierte $…$ (en línea) y $$…$$ (en bloque) a HTML con KaTeX. */
export function renderMath(html) {
  const k = window.katex;
  if (!k) return html;
  const opts = (display) => ({ displayMode: display, throwOnError: false, strict: 'ignore' });
  return html
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => k.renderToString(tex, opts(true)))
    .replace(/\$([^$\n]+?)\$/g, (_, tex) => k.renderToString(tex, opts(false)));
}

/** KaTeX de una sola expresión. */
export function tex(expr, display = false) {
  return window.katex
    ? window.katex.renderToString(expr, { displayMode: display, throwOnError: false, strict: 'ignore' })
    : expr;
}

/** Crea un elemento: el('div', {class: 'x', html: '…'}, [hijos]). */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(children)) if (c) node.append(c);
  return node;
}

/** Lee una variable CSS del tema actual. */
export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Decimales que implica el paso de un slider (0.01 → 2). */
export function decimalsOf(step) {
  const s = String(step);
  return s.includes('.') ? s.split('.')[1].length : 0;
}
