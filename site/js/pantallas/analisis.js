/* Análisis cruzado con tamaño de muestra configurable, y comparación con la región. */
import { el, numero, css, restarMeses, valorEn, cambio, poner } from "../util.js";
import { barras, lineaAnual } from "../graficos.js";
import { todasLasSeries, paises as cargarPaises } from "../datos.js";
import { subpestanas } from "./alertas.js";
import { conGlosario } from "../glosario.js";

const MUESTRAS = [
  { id: "2M", meses: 2, texto: "2 meses" }, { id: "6M", meses: 6, texto: "6 meses" }, { id: "1A", meses: 12, texto: "1 año" },
  { id: "3A", meses: 36, texto: "3 años" }, { id: "5A", meses: 60, texto: "5 años" }, { id: "10A", meses: 120, texto: "10 años" },
];

export async function pantallaAnalisis(contenedor, r, sub = "cruces") {
  poner(contenedor, 
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Cruzar ", el("em", { text: "los datos" }))),
    subpestanas(sub, [["cruces", "Estadísticas cruzadas", "#/analisis/cruces"], ["gobiernos", "Por gobierno", "#/gobiernos/todos"], ["region", "Argentina y la región", "#/analisis/region"]]));
  if (sub === "region") await region(contenedor);
  else await cruces(contenedor, r);
}

/* ---------- Estadísticas cruzadas ---------- */
function mensual(puntos) {
  const m = new Map();
  for (const [f, v] of puntos) m.set(f.slice(0, 7), v);
  return m;
}
function pearson(a, b) {
  const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

async function cruces(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  let muestra = MUESTRAS[3];
  const cuerpo = el("div");
  const selector = el("div", { class: "rango", role: "group", "aria-label": "Tamaño de la muestra" },
    MUESTRAS.map((m) => el("button", { type: "button", "data-id": m.id, text: m.texto, onclick: () => { muestra = m; dibujar(); } })));
  poner(contenedor, 
    el("div", { class: "bloque muestra" }, el("span", { class: "rotulo", text: "Tamaño de la muestra" }), selector,
      el("p", { class: "nota", text: "Todo lo de abajo se recalcula con los datos de ese período. Con muestras chicas los resultados son menos firmes: la app te avisa." })),
    cuerpo);

  function dibujar() {
    selector.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === muestra.id)));
    cuerpo.replaceChildren();

    // 1. Qué mejoró y qué empeoró (en desvíos, para comparar cosas distintas)
    const cambios = [];
    for (const ind of visibles) {
      const pts = series[ind.id];
      if (!pts?.length || !ind.mejor) continue;
      const inicio = valorEn(pts, restarMeses(pts.at(-1)[0], muestra.meses));
      if (!inicio || inicio === pts.at(-1)) continue;
      const vals = pts.map((p) => p[1]);
      const m = vals.reduce((a, b) => a + b, 0) / vals.length;
      const d = Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / vals.length) || 1;
      const signo = ind.mejor === "baja" ? -1 : 1;
      cambios.push({ ind, z: signo * (pts.at(-1)[1] - inicio[1]) / d, c: cambio(ind, inicio[1], pts.at(-1)[1]) });
    }
    cambios.sort((a, b) => b.z - a.z);
    const lienzo = el("canvas", { role: "img", "aria-label": "Qué mejoró y qué empeoró" });
    cuerpo.append(el("section", { class: "bloque" },
      el("h2", { text: `Qué mejoró y qué empeoró en ${muestra.texto}` }),
      el("p", { class: "nota", text: "Cada barra es cuánto se movió el indicador para el lado bueno (derecha) o malo (izquierda), medido en 'desvíos' para poder comparar cosas distintas (pesos, %, índices)." }),
      el("div", { class: "lienzo", style: `height:${Math.max(240, cambios.length * 22)}px` }, lienzo)));
    barras(lienzo, cambios.map((x) => x.ind.nombre.slice(0, 42)), cambios.map((x) => x.z),
      cambios.map((x) => (x.z >= 0 ? css("--bueno") : css("--malo"))), { sufijo: " desvíos" });

    // 2. Relaciones fuertes entre indicadores mensuales
    const mensuales = visibles.filter((i) => ["mensual", "diaria"].includes(i.frecuencia) && series[i.id]?.length);
    const corte = restarMeses(new Date().toISOString().slice(0, 10), muestra.meses + 2).slice(0, 7);
    const mapas = Object.fromEntries(mensuales.map((i) => [i.id, mensual(series[i.id])]));
    const pares = [];
    for (let i = 0; i < mensuales.length; i++) for (let j = i + 1; j < mensuales.length; j++) {
      const A = mapas[mensuales[i].id], B = mapas[mensuales[j].id];
      const meses = [...A.keys()].filter((k) => k >= corte && B.has(k));
      if (meses.length < 6) continue;
      const rr = pearson(meses.map((k) => A.get(k)), meses.map((k) => B.get(k)));
      if (Math.abs(rr) >= 0.8) pares.push({ a: mensuales[i], b: mensuales[j], r: rr, n: meses.length });
    }
    pares.sort((x, y) => Math.abs(y.r) - Math.abs(x.r));
    cuerpo.append(el("section", { class: "bloque" },
      el("h2", { text: "Qué se mueve junto" }),
      muestra.meses < 6 ? el("p", { class: "aviso", text: "Con menos de 6 meses de datos no se pueden medir relaciones con un mínimo de firmeza. Elegí una muestra más grande." }) :
        el("div", {},
          el("p", { class: "nota", text: "Pares de indicadores mensuales que subieron y bajaron juntos (o en espejo) en el período. Moverse juntos NO prueba que uno cause al otro: puede haber una tercera causa, o ser casualidad." }),
          pares.length ? el("ul", { class: "pares" }, pares.slice(0, 10).map((x) => el("li", {},
            el("span", { class: `r ${x.r > 0 ? "pos" : "neg"}`, text: `${x.r > 0 ? "juntos" : "en espejo"} ${numero(Math.abs(x.r), 2)}` }),
            el("a", { href: `#/indicador/${x.a.id}`, text: x.a.nombre }), " y ", el("a", { href: `#/indicador/${x.b.id}`, text: x.b.nombre }),
            el("span", { class: "sub", text: ` · ${x.n} meses` })))) :
            el("p", { class: "vacio", text: "No hay relaciones fuertes en este período." }))));

    // 3. Señales cruzadas en este período
    const porId = Object.fromEntries(visibles.map((i) => [i.id, i]));
    const direccion = (ind) => {
      const pts = series[ind.id];
      if (!pts?.length) return null;
      const inicio = valorEn(pts, restarMeses(pts.at(-1)[0], muestra.meses));
      if (!inicio || inicio === pts.at(-1)) return null;
      const c = cambio(ind, inicio[1], pts.at(-1)[1]);
      const tol = ind.unidad.trim().startsWith("%") ? Math.abs(pts.at(-1)[1] - inicio[1]) < 0.3 : Math.abs(pts.at(-1)[1] / inicio[1] - 1) < 0.01;
      return tol ? "estable" : c?.direccion;
    };
    const activas = (r.reglas_cruce || []).filter((g) => porId[g.a] && porId[g.b] && direccion(porId[g.a]) === g.si[0] && direccion(porId[g.b]) === g.si[1]);
    cuerpo.append(el("section", { class: "bloque" },
      el("h2", { text: `Datos que se contradicen en ${muestra.texto}` }),
      activas.length ? el("ul", { class: "cruces" }, activas.map((g) => el("li", {}, el("strong", { text: g.texto }), el("p", {}, conGlosario(g.explicacion))))) :
        el("p", { class: "vacio", text: `Ninguna de las ${r.reglas_cruce?.length || 0} relaciones vigiladas se contradice en este período.` })));
  }
  dibujar();
}

/* ---------- Región ---------- */
async function region(contenedor) {
  const p = await cargarPaises();
  if (!p) { poner(contenedor, el("div", { class: "vacio", text: "Todavía no hay datos de la región." })); return; }
  const estado = { indicador: "crecimiento", elegidos: ["BRA", "CHL", "URY"] };
  const botonesInd = el("div", { class: "selector" });
  const botonesPais = el("div", { class: "selector suave" });
  const lienzo = el("canvas", { role: "img", "aria-label": "Comparación entre países" });
  const leyenda = el("div", { class: "leyenda" });
  const pie = el("div");
  poner(contenedor, botonesInd, botonesPais,
    el("section", { class: "bloque grafico-grande" }, el("div", { class: "lienzo alto" }, lienzo), leyenda, pie));
  const color = (i) => css(`--pais-${i + 1}`);

  for (const ind of p.indicadores) botonesInd.append(el("button", { type: "button", "data-id": ind.id, text: ind.nombre, onclick: () => { estado.indicador = ind.id; dibujar(); } }));
  for (const [codigo, nombre] of Object.entries(p.paises)) {
    if (codigo === "ARG") continue;
    botonesPais.append(el("button", { type: "button", "data-pais": codigo, onclick: () => {
      estado.elegidos = estado.elegidos.includes(codigo) ? estado.elegidos.filter((c) => c !== codigo) : [...estado.elegidos, codigo].slice(-3);
      dibujar();
    } }, el("i"), nombre));
  }
  function dibujar() {
    const ind = p.indicadores.find((i) => i.id === estado.indicador);
    const codigos = ["ARG", ...estado.elegidos];
    botonesInd.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === estado.indicador)));
    botonesPais.querySelectorAll("button").forEach((b) => {
      const pos = codigos.indexOf(b.dataset.pais);
      b.setAttribute("aria-pressed", String(pos > 0));
      b.querySelector("i").style.background = pos > 0 ? color(pos) : "transparent";
    });
    const conjuntos = codigos.map((c, i) => {
      const todos = ind.series[c] || [];
      const ultimoRealPais = Math.max(...todos.filter((x) => !x[2]).map((x) => x[0]));
      return { nombre: p.paises[c], color: color(i), grosor: c === "ARG" ? 3 : 2,
        puntos: todos.filter((x) => x[0] >= 2010 && x[0] <= ultimoRealPais + 3) };
    });
    const ultimoReal = Math.max(...conjuntos.flatMap((d) => d.puntos.filter((x) => !x[2]).map((x) => x[0])));
    lineaAnual(lienzo, conjuntos, { unidad: ind.unidad, ultimoReal });
    leyenda.replaceChildren(...conjuntos.map((d) => el("span", {}, el("i", { style: `background:${d.color}` }), d.nombre)), el("span", { text: "- - - pronóstico" }));
    pie.replaceChildren(
      el("p", { class: "fuente" }, conGlosario(`${ind.nombre} · ${ind.unidad} · ${ind.fuente}${ind.fuente.startsWith("FMI") && p.edicion_fmi ? `, edición ${p.edicion_fmi}` : ""}`)),
      el("p", { class: "nota" }, conGlosario(ind.explicacion)),
      el("p", { class: "nota", text: "Las líneas punteadas son pronósticos, no datos. Cada país mide con sus métodos: las comparaciones son aproximadas." }));
  }
  dibujar();
}
