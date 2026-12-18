// Punto de entrada: arma la página a partir de js/content.js,
// inicializa cada sección solo cuando se ve y maneja el tema claro/oscuro.
import { FAMILIES } from './content.js';
import { DistSection } from './section.js';
import { el, renderMath } from './ui.js';

const blocks = []; // {id, obj, node}
const registry = new Map(); // id → objeto (secciones y paneles)

function buildPage() {
  const root = document.getElementById('families');
  const toc = document.getElementById('toc');

  for (const fam of FAMILIES) {
    const inner = el('div', { class: 'wrap' }, [
      el('header', { class: 'family-head' }, [
        el('p', { class: 'eyebrow', text: fam.kicker }),
        el('h2', { id: `${fam.id}-titulo`, text: fam.title }),
        el('p', { html: renderMath(fam.intro) }),
      ]),
    ]);
    const group = el('div', { class: 'toc-group' }, [el('span', { class: 'toc-group-label', text: fam.short })]);

    for (const item of fam.items) {
      // Un item es la configuración de una distribución o un panel con create(registry).
      const obj = item.create ? item.create(registry) : new DistSection(item);
      const node = obj.build();
      registry.set(item.id, obj);
      blocks.push({ id: item.id, obj, node });
      inner.append(node);
      if (item.tocLabel !== null) {
        group.append(el('a', { href: `#${item.id}`, html: item.tocLabel ?? item.title, 'data-target': item.id }));
      }
    }
    root.append(el('section', { class: 'family', id: fam.id, 'aria-labelledby': `${fam.id}-titulo` }, [inner]));
    toc.append(group);
  }

  for (const fam of FAMILIES) fam.link?.(registry);
}

/** Inicializa (dibuja) cada bloque al acercarse a la pantalla y pausa su simulación al salir. */
function observe() {
  const lazy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const b = blocks.find((x) => x.node === e.target);
        if (e.isIntersecting) b.obj.init();
        else b.obj.pause?.();
      }
    },
    { rootMargin: '300px 0px' },
  );
  blocks.forEach((b) => lazy.observe(b.node));

  // Resaltar en el índice la sección que se está leyendo.
  const links = new Map([...document.querySelectorAll('.toc a')].map((a) => [a.dataset.target, a]));
  const spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => a.classList.remove('active'));
        const a = links.get(e.target.id);
        if (a) {
          a.classList.add('active');
          a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }
    },
    { rootMargin: '-35% 0px -60% 0px' },
  );
  blocks.forEach((b) => spy.observe(b.node));
}

function setupTheme() {
  const btn = document.getElementById('theme-toggle');
  const label = () => {
    const dark = document.documentElement.dataset.theme === 'oscuro';
    btn.innerHTML = dark ? '☀️<span class="btn-label"> Modo claro</span>' : '🌙<span class="btn-label"> Modo oscuro</span>';
  };
  label();
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'oscuro' ? 'claro' : 'oscuro';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('tema', next);
    label();
    for (const b of blocks) if (b.obj.initialized) b.obj.draw();
  });
}

buildPage();
observe();
setupTheme();
