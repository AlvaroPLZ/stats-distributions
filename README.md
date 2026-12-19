# ⚽ Distribuciones en la cancha

Explorador interactivo de distribuciones de probabilidad explicadas con **una sola historia: el futbol**.
Proyecto final de Herramientas Estadísticas y Computacionales I (ITAM).

**App en vivo:** https://alvaroplz.github.io/stats-distributions/

> **Valores ilustrativos.** Todos los números por default (probabilidad de anotar un penal, goles por
> partido, estaturas, salarios, etc.) están elegidos para que los ejemplos se entiendan. No son datos reales
> de ninguna liga, equipo o jugador.

## Qué hace

Cada distribución tiene:

1. **Un ejemplo futbolero concreto**, con una pregunta y una historia.
2. **Sliders** con cada parámetro explicado en palabras.
3. **Gráficas de la PMF/PDF y de la CDF**, con la media (línea punteada roja) y la banda media ± σ, además de
   las fórmulas (KaTeX), la media, la varianza y una nota técnica.
4. **Una simulación** que saca muestras una por una (o ×10, ×100) y llena un histograma que converge a la
   curva teórica. La CDF empírica se dibuja sobre la teórica.

| Familia | Distribución | Ejemplo |
|---|---|---|
| Intentos y goles | Binomial | Goles en una tanda de 10 penales |
| | Hipergeométrica | Delanteros entre 11 titulares sorteados sin reemplazo |
| | Geométrica | Tiros hasta el primer gol |
| | Binomial Negativa | Tiros hasta el k-ésimo gol |
| Goles en el tiempo | Poisson | Goles por partido |
| | Exponencial | Minuto del primer gol |
| | Gamma | Minuto del k-ésimo gol |
| Jugadores y dinero | Normal | Estatura de los jugadores |
| | Log-normal | Salarios del plantel |
| | Pareto | Salarios de las súper estrellas |
| Duración y extremos | Weibull | Meses que dura un DT en el cargo |
| | Gumbel | Disparo más rápido de la jornada |
| Bayes | Beta–Binomial | ¿Qué tan bueno es el nuevo cobrador de penales? |

Además hay dos **paneles de contraste**:

- **Poisson ↔ Gamma:** muestra en vivo que $P(T_k \le t) = P(N(t) \ge k)$ (el área bajo la Gamma es igual a
  la suma de barras de la Poisson) y simula un partido en una línea de tiempo.
- **Log-normal vs Pareto:** con la misma mediana, compara las densidades y la probabilidad de superar $x$
  en escala log-log, donde la Pareto es una recta y la Log-normal se curva hacia abajo.

En la **sección bayesiana** eliges un prior Beta (o un preset), registras penales a mano o juegas el
**modo misterio**, donde la app esconde la $p$ real del cobrador y la revela al final. Ahí se ven la
posterior, el intervalo de credibilidad del 95 % y la predictiva Beta-Binomial para los próximos penales.

## Cómo usarla

1. Abre la app y recorre la página con el scroll, o salta a una distribución desde el índice superior.
2. Mueve los sliders. Los ejes se quedan fijos para que veas cómo se desplaza o se aplana la curva. Si la
   curva se sale, se reajustan solos, y también puedes usar **⤢ Reajustar ejes**.
3. Presiona **▶ Simular** y cambia la velocidad con **×10** o **×100**. Si cambias un parámetro, la
   simulación se reinicia, porque las muestras anteriores venían de otra distribución.
4. Abre **Nota técnica** para ver los supuestos, las relaciones entre distribuciones y el equivalente en scipy.
5. El botón 🌙 / ☀️ cambia entre modo claro y oscuro.

## Parametrizaciones (y su equivalente en `scipy.stats`)

| Distribución | Parámetros en la app | scipy |
|---|---|---|
| Binomial | n penales, p | `binom(n, p)` |
| Hipergeométrica | N convocados, K delanteros, n titulares | `hypergeom(M=N, n=K, N=n)` |
| Geométrica | p; **tiros totales** (1, 2, …) | `geom(p)` |
| Binomial Negativa | k goles, p; **tiros totales** (k, k+1, …) | `nbinom(k, p, loc=k)` |
| Poisson | λ goles por partido | `poisson(λ)` |
| Exponencial | λ goles por partido; tasa por minuto r = λ/90 | `expon(scale=90/λ)` |
| Gamma | k (entero), λ goles por partido; tasa por minuto r = λ/90 | `gamma(a=k, scale=90/λ)` |
| Normal | μ, σ (cm) | `norm(μ, σ)` |
| Log-normal | mediana (MDP), σ de ln X | `lognorm(s=σ, scale=mediana)` |
| Pareto | x_m (MDP), α | `pareto(b=α, scale=x_m)` |
| Weibull | forma k, escala λ (meses) | `weibull_min(c=k, scale=λ)` |
| Gumbel (máximos) | μ, β (km/h) | `gumbel_r(loc=μ, scale=β)` |
| Beta (prior/posterior) | α, β | `beta(α, β)` |
| Predictiva | m próximos penales, α′, β′ | `betabinom(m, α′, β′)` |

La Poisson, la Exponencial y la Gamma comparten λ, con una casilla para desvincularlas. En la Pareto, la media es ∞ si
α ≤ 1 y la varianza es ∞ si α ≤ 2.

## Verificación de las fórmulas

Todas las funciones de [`js/dist.js`](js/dist.js) se comparan contra `scipy.stats` en
[`tests/verify_scipy.py`](tests/verify_scipy.py). El script revisa:

- **Valores puntuales:** PMF/PDF, CDF, media, varianza y cuantiles en una malla de parámetros, incluidos
  puntos fuera del soporte, con tolerancia relativa de 1e-9. Son 6 102 comprobaciones.
- **Muestreadores:** prueba KS (continuas) o χ² (discretas) con 20 000 muestras.
- **La identidad Poisson–Gamma.**

```bash
conda env create -f tests/environment.yml
```

```bash
conda run -n stats-dist python tests/verify_scipy.py
```

El entorno (`python`, `numpy`, `scipy`, `nodejs`) solo se usa para las pruebas. La app no lo necesita.

## Correr la app localmente

Es HTML/CSS/JavaScript sin paso de build. Por usar módulos ES hay que servirla por HTTP, no con `file://`:

```bash
python3 -m http.server 8000
```

y abre http://localhost:8000.

## Estructura

```
index.html            página única (portada, índice y contenedor de secciones)
css/styles.css        estilos (modo claro/oscuro, responsive)
js/main.js            arma la página, carga diferida de secciones, tema
js/content.js         orden de familias y secciones
js/sections/*.js      textos, sliders y fórmulas de cada familia
js/section.js         motor genérico: sliders → gráficas → simulación
js/panels.js          paneles Poisson↔Gamma y Log-normal vs Pareto
js/bayes.js           sección Beta–Binomial
js/dist.js            PMF/PDF, CDF, momentos, cuantiles y muestreo
js/special.js         lgamma, gamma y beta incompletas, Φ
js/rng.js             generador pseudoaleatorio con semilla (mulberry32)
vendor/               Plotly.js basic 4.3.1 y KaTeX 0.19.1 (copias locales, licencia MIT)
tests/                verificación contra scipy
```

## Despliegue en GitHub Pages

El sitio es 100 % estático, sin backend ni API keys, y usa solo rutas relativas. En el repositorio entra a
**Settings → Pages → Build and deployment → Source: Deploy from a branch** y elige `main` / `/ (root)`.
El archivo `.nojekyll` evita que Pages procese el sitio con Jekyll.

## Créditos

- Gráficas: [Plotly.js](https://plotly.com/javascript/) (MIT). Fórmulas: [KaTeX](https://katex.org/) (MIT).
- Desarrollado con apoyo de Claude Code como asistente de programación.
