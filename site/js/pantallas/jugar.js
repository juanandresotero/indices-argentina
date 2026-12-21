/* Futuro → para jugar con los datos: comparar dos presidentes o dos años, dos datos en un gráfico, la calculadora
   "¿qué pasaría si?" y "Adiviná el dato". Las cuentas viven en analitica.js (probadas aparte). */
import { el, numero, periodo, lectura, esPorcentaje, poner, css, aviso } from "../util.js";
import { PAIS, datosDe } from "../pais.js";
import { todasLasSeries, json, serie } from "../datos.js";
import { tramo } from "./gobiernos.js";
import { lineaTiempo } from "../graficos.js";
import { marcaMC } from "../tarjetas.js";
import * as A from "../analitica.js";

const cabecera = (antes, enfasis) => el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, antes, el("em", { text: enfasis })));
const sinParentesis = (ind) => ind.nombre.replace(/ \(.*?\)/g, "");
const ANIO_MS = 365.25 * 864e5;

/** Campo para elegir (en vez de la lista nativa del teléfono, que se ve pobre y larga): muestra lo elegido y, al
 *  tocarlo, abre una hoja desde abajo con las opciones agrupadas en botones. opciones: [{ id, rotulo, grupo? }]. */
export function campoElegir(opciones, elegido, alCambiar, { letra, clase = "", titulo }) {
  const rotulo = el("b", { text: opciones.find((o) => o.id === elegido)?.rotulo || "Elegí" });
  const campo = el("button", { type: "button", class: `jg-campo ${clase}`, "aria-haspopup": "dialog", "aria-label": `${titulo}: ${rotulo.textContent}` },
    el("span", { class: `jg-letra ${clase}`, text: letra }),
    el("span", { class: "jg-campo-texto" }, el("small", { text: titulo }), rotulo),
    el("span", { class: "jg-campo-flecha", "aria-hidden": "true", text: "▾" }));
  campo.addEventListener("click", () => abrirHoja(opciones, elegido, titulo, clase, campo, (id) => {
    elegido = id; rotulo.textContent = opciones.find((o) => o.id === id).rotulo; campo.setAttribute("aria-label", `${titulo}: ${rotulo.textContent}`);
    alCambiar(id);
  }));
  return campo;
}

function abrirHoja(opciones, elegido, titulo, clase, origen, alElegir) {
  const cerrar = () => {
    if (!fondo.isConnected || fondo.classList.contains("sale")) return;
    fondo.classList.add("sale"); document.removeEventListener("keydown", tecla); window.removeEventListener("hashchange", cerrar);
    setTimeout(() => fondo.remove(), 220);
    if (origen.isConnected) origen.focus({ preventScroll: true }); // el foco vuelve al campo
  };
  const tecla = (e) => { if (e.key === "Escape") cerrar(); };
  const grupos = [...new Set(opciones.map((o) => o.grupo || ""))];
  const hoja = el("div", { class: `jg-hoja ${clase}`, role: "dialog", "aria-modal": "true", "aria-label": titulo },
    el("div", { class: "jg-hoja-cabeza" }, el("b", { text: titulo }), el("button", { type: "button", class: "jg-hoja-cerrar", "aria-label": "Cerrar", onclick: cerrar }, "×")),
    el("div", { class: "jg-hoja-lista" }, grupos.map((g) => el("section", {},
      g ? el("h3", { text: g }) : null,
      el("div", { class: "jg-chips" }, opciones.filter((o) => (o.grupo || "") === g).map((o) => el("button", {
        type: "button", class: `jg-chip${o.id === elegido ? " elegido" : ""}`, "aria-pressed": String(o.id === elegido),
        onclick: () => { cerrar(); alElegir(o.id); } }, o.rotulo)))))));
  const fondo = el("div", { class: "jg-hoja-fondo", onclick: (e) => { if (e.target === fondo) cerrar(); } }, hoja);
  document.body.append(fondo);
  document.addEventListener("keydown", tecla);
  window.addEventListener("hashchange", cerrar); // con "atrás" (o cualquier cambio de pantalla) la hoja se va
  hoja.querySelector(".elegido")?.scrollIntoView({ block: "center" });
  hoja.querySelector(".elegido, .jg-chip")?.focus({ preventScroll: true });
}

/** Lo elegido viaja en la dirección (#/futuro/comparar/gob-macri/gob-milei): así un link compartido abre lo mismo. */
function elegidoEnLink(validos) {
  const [, , , a, b] = location.hash.split("/").map(decodeURIComponent);
  return validos.includes(a) && validos.includes(b) && a !== b ? { a, b } : null;
}
function anotarEnLink(herramienta, sel) {
  if (!location.hash.startsWith(`#/futuro/${herramienta}`)) return; // ya no estamos en esa pantalla: no se toca la dirección
  history.replaceState(null, "", `#/futuro/${herramienta}/${encodeURIComponent(sel.a)}/${encodeURIComponent(sel.b)}`);
  window.dispatchEvent(new Event("ruta-reemplazada")); // la app actualiza su camino para "volver"
}

/** Compartir lo que estás mirando: el link abre la app en este país con la misma elección (no es una foto: con los
 *  datos del día en que lo abran). */
function botonCompartir(herramienta, sel, titulo) {
  return el("button", { type: "button", class: "jg-compartir", onclick: async () => {
    const url = `${location.origin}${location.pathname}?pais=${PAIS.codigo}#/futuro/${herramienta}/${encodeURIComponent(sel.a)}/${encodeURIComponent(sel.b)}`;
    const texto = `${titulo()} — en Veleta, con datos oficiales:`;
    if (navigator.share) { try { await navigator.share({ title: "Veleta", text: texto, url }); } catch { /* lo cancelaste */ } return; }
    try { await navigator.clipboard.writeText(`${texto} ${url}`); aviso("Link copiado"); } catch { aviso(url); }
  } }, "↗ Compartir esta comparación");
}

/** Pocas opciones a la vista (el plazo): botones en fila. */
export function botonesElegir(opciones, elegido, alCambiar, etiqueta) {
  const fila = el("div", { class: "selector jg-plazos", role: "group", "aria-label": etiqueta });
  const pintar = () => fila.replaceChildren(...opciones.map((o) => el("button", { type: "button", "aria-pressed": String(o.id === elegido),
    onclick: () => { elegido = o.id; pintar(); alCambiar(o.id); } }, o.rotulo)));
  pintar();
  return fila;
}

/* ---------- 1. Comparar dos presidentes o dos años ---------- */

/** Los presidentes del país (los de la rueda) y los años desde 2016; el año en curso llega hasta el último dato. */
export function periodosParaComparar(pais, anioActual) {
  const pres = [...(pais.anteriores || []), ...pais.gobiernos].map((g) => ({
    id: `gob-${g.id}`, nombre: g.corto || g.nombre, grupo: "Presidentes", desde: g.desde, hasta: g.hasta,
    rotulo: `${g.nombre} (${g.desde.slice(0, 4)}–${g.hasta ? g.hasta.slice(0, 4) : "hoy"})` }));
  const anios = [];
  for (let y = anioActual; y >= 2016; y--) {
    anios.push({ id: `anio-${y}`, nombre: String(y), grupo: "Años", desde: `${y}-01-01`, hasta: y === anioActual ? null : `${y + 1}-01-01`,
      rotulo: y === anioActual ? `${y} (hasta hoy)` : String(y) });
  }
  return [...pres, ...anios];
}

const elegidos = {}; // lo que eligió, por país (se recuerda mientras la app está abierta)

export async function pantallaComparar(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const opciones = periodosParaComparar(PAIS, new Date(r.generado).getFullYear());
  const pres = opciones.filter((o) => o.grupo === "Presidentes");
  const sel = (elegidos[PAIS.codigo] ??= { a: pres.at(-2).id, b: pres.at(-1).id });
  Object.assign(sel, elegidoEnLink(opciones.map((o) => o.id)) || {});
  const nombre = (id) => opciones.find((o) => o.id === id)?.nombre;
  const resultado = el("div", { class: "jg-resultado" });
  const dibujar = () => { anotarEnLink("comparar", sel); resultado.replaceChildren(); compararPeriodos(resultado, r, visibles, series, opciones.find((o) => o.id === sel.a), opciones.find((o) => o.id === sel.b)); };
  poner(contenedor, cabecera("Comparar ", "A contra B"),
    el("p", { class: "nota", text: "Elegí dos presidentes o dos años. Cada dato se mide entre el último valor antes de empezar el período y el último antes de terminar (o el de hoy). Gana el que más mejoró por año, así se puede comparar un gobierno de 4 años con un año suelto. Muestra qué pasó en cada período, no cuánto se debe a quién gobernaba." }),
    el("div", { class: "jg-elegir-dos" },
      campoElegir(opciones, sel.a, (v) => { sel.a = v; dibujar(); }, { letra: "A", clase: "a", titulo: "Período A" }),
      campoElegir(opciones, sel.b, (v) => { sel.b = v; dibujar(); }, { letra: "B", clase: "b", titulo: "Período B" })),
    botonCompartir("comparar", sel, () => `${PAIS.nombre}: ${nombre(sel.a)} contra ${nombre(sel.b)}, dato por dato`),
    resultado);
  dibujar();
}

function medir(ind, puntos, p) {
  const t = tramo(puntos, p, ind.frecuencia);
  if (!t) return null;
  const anios = (new Date(t.fin[0]) - new Date(t.ini[0])) / ANIO_MS;
  return { ...t, l: lectura(ind, t.ini[1], t.fin[1]),
    m: A.mejoraPorAnio({ ini: t.ini[1], fin: t.fin[1], anios, mejor: ind.mejor, enPuntos: esPorcentaje(ind) }) };
}

function compararPeriodos(caja, r, visibles, series, pA, pB) {
  if (pA.id === pB.id) { poner(caja, el("p", { class: "vacio", text: "Elegí dos períodos distintos." })); return; }
  const filas = visibles.map((ind) => {
    const a = medir(ind, series[ind.id], pA), b = medir(ind, series[ind.id], pB);
    // Sin "mejor" (el dólar, las importaciones) no hay ganador; si en los dos casi no cambió, empate
    const gana = !ind.mejor ? null : a?.l.tono === "quieto" && b?.l.tono === "quieto" ? "=" : A.ganador(a?.m, b?.m);
    return { ind, a, b, gana };
  });
  const cuenta = (g) => filas.filter((f) => f.gana === g).length;
  const sinComparar = filas.filter((f) => f.gana == null).length;
  poner(caja, el("div", { class: "jg-marcador" },
    el("div", { class: "jg-equipo a" }, el("b", { text: String(cuenta("A")) }), el("span", { text: `ganó ${pA.nombre}` })),
    el("div", { class: "jg-equipo empate" }, el("b", { text: String(cuenta("=")) }), el("span", { text: "empates" })),
    el("div", { class: "jg-equipo b" }, el("b", { text: String(cuenta("B")) }), el("span", { text: `ganó ${pB.nombre}` }))),
    sinComparar ? el("p", { class: "jg-chico", text: `${sinComparar} ${sinComparar === 1 ? "dato no se pudo" : "datos no se pudieron"} comparar (sin datos en uno de los dos períodos, o es un dato que no es mejor ni peor por sí solo).` }) : null);

  const celda = (x, ind) => x
    ? el("span", { class: `celda ${x.l.tono}`, title: `${periodo(x.ini[0], ind.frecuencia)} → ${periodo(x.fin[0], ind.frecuencia)}` }, el("span", { class: "simbolo", text: x.l.simbolo }), " ", cambioCorto(ind, x))
    : el("span", { class: "celda vacia", text: "sin datos" });
  for (const area of r.areas) {
    const deArea = filas.filter((f) => f.ind.area === area.id);
    if (!deArea.length) continue;
    poner(caja, el("section", { class: "bloque" }, el("h2", { text: area.nombre }),
      el("div", { class: "matriz jg-matriz" },
        el("div", { class: "fila cabecera" }, el("span"), el("span", { class: "col", text: pA.nombre }), el("span", { class: "col", text: pB.nombre })),
        deArea.map(({ ind, a, b, gana }) => el("div", { class: `fila gana-${gana === "A" ? "a" : gana === "B" ? "b" : "no"}` },
          el("a", { class: "nombre-fila", href: `#/indicador/${ind.id}` }, sinParentesis(ind), marcaMC(ind)),
          celda(a, ind), celda(b, ind))))));
  }
}

function cambioCorto(ind, x) {
  const desde = x.ini[1], hasta = x.fin[1], diff = hasta - desde, s = diff >= 0 ? "+" : "−";
  if (esPorcentaje(ind)) return `${s}${numero(Math.abs(diff), 1)} pts`;
  if (desde > 0 && hasta > 0 && !ind.cambio_absoluto) return `${s}${numero(Math.abs(diff / desde) * 100, 0)}%`;
  return `${s}${numero(Math.abs(diff), 1)}`;
}

/* ---------- 2. Dos datos en un gráfico ---------- */

const PLAZOS_CRUCE = [{ id: "todo", rotulo: "Desde 2016", meses: null }, { id: "60", rotulo: "Últimos 5 años", meses: 60 }, { id: "36", rotulo: "Últimos 3 años", meses: 36 }];
const cruce = {};

export async function pantallaCruzar(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const usables = visibles.filter((i) => (series[i.id] || []).length >= 8);
  const opciones = r.areas.flatMap((a) => usables.filter((i) => i.area === a.id).map((i) => ({ id: i.id, rotulo: sinParentesis(i), grupo: a.nombre })));
  const porDefecto = (id, otro) => (usables.some((i) => i.id === id) ? id : usables.find((i) => i.id !== otro)?.id);
  const sel = (cruce[PAIS.codigo] ??= { a: porDefecto("inflacion_mensual"), b: porDefecto("salario_real", "inflacion_mensual"), plazo: "todo" });
  Object.assign(sel, elegidoEnLink(usables.map((i) => i.id)) || {});
  const nombre = (id) => sinParentesis(usables.find((i) => i.id === id));
  const resultado = el("div", { class: "jg-resultado" });
  const dibujar = () => { anotarEnLink("cruzar", sel); resultado.replaceChildren(); cruzar(resultado, usables.find((i) => i.id === sel.a), usables.find((i) => i.id === sel.b), series, PLAZOS_CRUCE.find((p) => p.id === sel.plazo)); };
  poner(contenedor, cabecera("Dos datos, ", "un gráfico"),
    el("p", { class: "nota", text: "Elegí dos datos y míralos en la misma línea de tiempo. Como tienen unidades distintas, cada uno se dibuja entre su punto más bajo (0) y su punto más alto (100) del plazo elegido. Para decir si se mueven juntos se comparan sus cambios contra un año antes, no sus niveles: dos cosas que suben con la inflación parecerían ir juntas sin tener nada que ver." }),
    el("div", { class: "jg-elegir-dos" },
      campoElegir(opciones, sel.a, (v) => { sel.a = v; dibujar(); }, { letra: "1", clase: "a", titulo: "Primer dato" }),
      campoElegir(opciones, sel.b, (v) => { sel.b = v; dibujar(); }, { letra: "2", clase: "b", titulo: "Segundo dato" })),
    botonesElegir(PLAZOS_CRUCE, sel.plazo, (v) => { sel.plazo = v; dibujar(); }, "Plazo"),
    botonCompartir("cruzar", sel, () => `${PAIS.nombre}: ${nombre(sel.a)} y ${nombre(sel.b)}, ¿se mueven juntos?`),
    resultado);
  dibujar();
}

function recortarMeses(puntos, meses) {
  if (!meses || !puntos.length) return puntos;
  const d = new Date(`${puntos.at(-1)[0]}T12:00:00`); d.setMonth(d.getMonth() - meses);
  const corte = d.toISOString().slice(0, 10);
  return puntos.filter((p) => p[0] >= corte);
}

function cruzar(caja, ia, ib, series, plazo) {
  if (!ia || !ib) return;
  if (ia.id === ib.id) { poner(caja, el("p", { class: "vacio", text: "Elegí dos datos distintos." })); return; }
  // Un punto por mes y el mismo tramo para los dos (desde que los dos tienen datos)
  const ma = A.mensualizar(series[ia.id]), mb = A.mensualizar(series[ib.id]);
  const desde = [ma[0]?.[0], mb[0]?.[0]].sort().at(-1);
  const recorte = (m) => recortarMeses(m.filter(([f]) => f >= desde).map(([f, v]) => [`${f}-01`, v]), plazo.meses);
  const pa = recorte(ma), pb = recorte(mb);
  const lienzo = el("canvas", { "aria-label": `${sinParentesis(ia)} y ${sinParentesis(ib)} en la misma escala` });
  poner(caja, el("div", { class: "jg-leyenda" },
    el("span", {}, el("i", { class: "a" }), sinParentesis(ia)), el("span", {}, el("i", { class: "b" }), sinParentesis(ib))),
    el("div", { class: "grafico jg-grafico" }, lienzo),
    el("p", { class: "jg-chico", text: "0 = lo más bajo de cada dato en el plazo, 100 = lo más alto. Las franjas de fondo son los gobiernos." }));
  setTimeout(() => lineaTiempo(lienzo, [
    { nombre: sinParentesis(ia), puntos: A.aEscala100(pa), color: css("--pastel") },
    { nombre: sinParentesis(ib), puntos: A.aEscala100(pb), color: css("--serie-2") }], { decimales: 0, cero: false }), 0);

  // Para la cuenta van los datos tal como los publica la fuente (no los rellenados mes a mes del gráfico): así un dato
  // anual cuenta una vez por año
  const enTramo = (puntos, ref) => (puntos || []).filter(([f]) => f.slice(0, 7) >= ref[0][0].slice(0, 7) && f.slice(0, 7) <= ref.at(-1)[0].slice(0, 7));
  const sj = pa.length && pb.length ? A.seMuevenJuntos(enTramo(series[ia.id], pa), enTramo(series[ib.id], pb), { maximo: 6 }) : null;
  poner(caja, el("section", { class: "bloque jg-veredicto" }, el("h2", { text: "¿Se mueven juntos?" }), ...veredicto(sj, sinParentesis(ia), sinParentesis(ib))));
}

/** El resultado de la correlación en palabras (con su advertencia). */
export function veredicto(sj, nombreA, nombreB) {
  if (!sj) return [el("p", { class: "jg-texto", text: "No hay suficientes datos en común para decir si se mueven juntos: hacen falta al menos 24 mediciones de los dos en las mismas fechas. Con un dato anual (o un plazo corto) no alcanza: miralos en el gráfico, sin sacar conclusiones." })];
  const fuerza = (r) => (Math.abs(r) < 0.3 ? "casi no se mueven juntos" : Math.abs(r) < 0.6 ? "se mueven algo juntos" : "se mueven bastante juntos");
  const sentido = (r) => (Math.abs(r) < 0.3 ? "" : r > 0 ? ", para el mismo lado" : ", para lados opuestos (cuando uno sube, el otro baja)");
  const partes = [el("p", { class: "jg-texto" }, el("b", { text: `${nombreA} y ${nombreB} ${fuerza(sj.r)}${sentido(sj.r)}.` }),
    ` (correlación ${numero(sj.r, 2)} sobre ${sj.n} mediciones en común: 1 sería ir siempre juntos, −1 siempre opuestos, 0 nada que ver.)`)];
  const { desfase, r } = sj.mejor;
  // Un corrimiento solo se cuenta si va para el mismo lado que el mes a mes y mejora bastante (si no, suele ser casualidad)
  if (desfase !== 0 && Math.abs(r) >= 0.3 && Math.abs(r) - Math.abs(sj.r) >= 0.1 && (Math.abs(sj.r) < 0.3 || Math.sign(r) === Math.sign(sj.r))) {
    const [primero, segundo] = desfase > 0 ? [nombreA, nombreB] : [nombreB, nombreA], n = Math.abs(desfase);
    partes.push(el("p", { class: "jg-texto", text: `Se nota más con un corrimiento: ${primero} se adelanta unos ${n} ${n === 1 ? "mes" : "meses"} a ${segundo} (correlación ${numero(r, 2)}).` }));
  }
  partes.push(el("p", { class: "jg-chico", text: "Que dos datos se muevan juntos no quiere decir que uno cause al otro: puede haber un tercero que mueve a los dos." }));
  return partes;
}

/* ---------- Dos fuentes, un dato (la otra cara del control de fuentes) ---------- */

const signo = (v, d = 1) => `${v >= 0 ? "+" : "−"}${numero(Math.abs(v), d)}`;

/** Cada dato que la app mide con dos fuentes independientes, en el mismo gráfico y en sus unidades, con la distancia
 *  entre las dos y si se salió de lo habitual (lo calcula el auditor: scripts/auditoria.py, separacion). */
export async function pantallaContraste(contenedor, r) {
  const auditoria = await json(datosDe("auditoria.json"));
  const contrastes = Object.assign({}, ...(auditoria?.fuentes || []).map((f) => f.contrastes || {}));
  const pares = r.indicadores.filter((i) => i.comparar_con && r.indicadores.some((o) => o.id === i.comparar_con));
  poner(contenedor, cabecera("Dos fuentes, ", "un dato"),
    el("p", { class: "nota", text: "Una forma de saber si un dato es creíble: medirlo con otra fuente que no dependa de la primera. Nunca dan exactamente igual (cada una mide un poco distinto), así que lo que importa es que se muevan juntas y que la distancia entre las dos no se salga de lo que fue siempre. La app lo controla en cada actualización." }));
  for (const ind of pares) {
    const otro = r.indicadores.find((o) => o.id === ind.comparar_con);
    const [pa, pb] = await Promise.all([serie(ind.id), serie(otro.id)]);
    const x = (contrastes[ind.id] || []).find((c) => c.tipo === "serie");
    const lienzo = el("canvas", { "aria-label": `${sinParentesis(ind)} según dos fuentes` });
    const centro = x ? (x.habitual[0] + x.habitual[1]) / 2 : null;
    const unidad = esPorcentaje(ind) ? " pts" : "";
    poner(contenedor, el("section", { class: "bloque jg-contraste" },
      el("h2", { text: sinParentesis(ind) }),
      el("div", { class: "jg-leyenda" }, el("span", {}, el("i", { class: "a" }), ind.fuente), el("span", {}, el("i", { class: "b" }), otro.fuente)),
      el("div", { class: "grafico jg-grafico" }, lienzo),
      x ? el("p", { class: `jg-veredicto-corto ${x.ok ? "bueno" : "malo"}` }, el("b", { text: x.ok ? "✓ Van parejas." : "⚠ Se separaron más de lo habitual." }),
        ` En ${periodo(x.fecha, ind.frecuencia)}: ${numero(x.propio, 1)} contra ${numero(x.otro, 1)} (distancia ${signo(x.brecha)}${unidad}). Lo habitual, en ${x.n} mediciones en común, es entre ${signo(x.habitual[0])} y ${signo(x.habitual[1])}${unidad}`
        + (Math.abs(centro) >= 0.5 ? `: en general, ${ind.fuente.split(" (")[0]} da ${numero(Math.abs(centro), 1)}${unidad} ${centro > 0 ? "más" : "menos"}.` : "."))
        : el("p", { class: "jg-chico", text: "Todavía no hay suficientes mediciones en común para juzgar la distancia." }),
      otro.que_no_mide ? el("p", { class: "jg-chico", text: otro.que_no_mide }) : null));
    setTimeout(() => lineaTiempo(lienzo, [
      { nombre: ind.fuente, puntos: pa, color: css("--pastel") },
      { nombre: otro.fuente, puntos: pb, color: css("--serie-2") }], { unidad: ind.unidad, decimales: ind.decimales ?? 1, frecuencia: ind.frecuencia }), 0);
  }
  // Controles del día: el último valor contra otra fuente, en cada actualización
  const hoy = Object.entries(contrastes).flatMap(([id, lista]) => lista.filter((c) => c.tipo !== "serie" && !c.error).map((c) => ({ ind: r.indicadores.find((i) => i.id === id), ...c })))
    .filter((c) => c.ind);
  if (hoy.length) {
    poner(contenedor, el("section", { class: "bloque" }, el("h2", { text: "Controles del día" }),
      el("p", { class: "jg-chico", text: "El último valor contra otra fuente que lo publica el mismo día (tiene que dar casi igual)." }),
      ...hoy.map((c) => el("p", { class: "jg-texto" }, el("b", { text: `${c.ok ? "✓" : "✗"} ${sinParentesis(c.ind)}: ` }),
        `${c.fuente} da ${numero(c.otro, c.otro < 100 ? 2 : 0)} y la app ${numero(c.propio, c.propio < 100 ? 2 : 0)} (diferencia ${numero(c.dif_pct, 1)}%).`))));
  }
  poner(contenedor, el("p", { class: "jg-chico" }, "El detalle de cada fuente, en ", el("a", { href: "#/fuentes", text: "¿Se puede creer?" }), "."));
}

/* ---------- El mejor y el peor año ---------- */

/** Para cada dato, sus años ordenados del que más mejoró al que más empeoró; para cada año, una nota de 0 a 10: el
 *  promedio del lugar que ocupó en cada dato (10 = fue el mejor año en todos). Cada dato pesa lo mismo. */
export function rankingDeAnios(porDato) {
  const lugares = {};
  for (const anios of Object.values(porDato)) {
    const conDato = Object.entries(anios).filter(([, m]) => m != null).sort((x, y) => y[1] - x[1]);
    if (conDato.length < 3) continue;
    conDato.forEach(([anio], k) => (lugares[anio] ??= []).push(1 - k / (conDato.length - 1)));
  }
  return Object.entries(lugares).filter(([, l]) => l.length >= 3)
    .map(([anio, l]) => ({ anio: Number(anio), nota: (10 * l.reduce((a, x) => a + x, 0)) / l.length, datos: l.length }))
    .sort((x, y) => y.nota - x.nota);
}

export async function pantallaAnios(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion && i.mejor);
  const series = await todasLasSeries(visibles);
  const anioActual = new Date(r.generado).getFullYear();
  const anios = periodosParaComparar(PAIS, anioActual).filter((o) => o.grupo === "Años");
  const porDato = {};
  for (const ind of visibles) {
    porDato[ind.id] = Object.fromEntries(anios.map((p) => [p.nombre, medir(ind, series[ind.id], p)?.m ?? null]));
  }
  const ranking = rankingDeAnios(porDato);
  const gobiernos = [...(PAIS.anteriores || []), ...PAIS.gobiernos];
  const quien = (anio) => { const g = gobiernos.find((x) => `${anio}-07-01` >= x.desde && (!x.hasta || `${anio}-07-01` < x.hasta)); return g?.corto || g?.nombre || ""; };
  const parcial = (anio) => anio === anioActual ? " (hasta hoy)" : "";
  poner(contenedor, cabecera("El mejor y el peor ", "año"),
    el("p", { class: "nota", text: "Para cada dato, se ordenan los años desde 2016 del que más mejoró al que más empeoró (como en Comparar, de diciembre a diciembre). La nota de cada año es el promedio del lugar que ocupó en todos los datos: 10 sería ser el mejor año en todo, 0 el peor en todo. Cada dato pesa lo mismo. El año en curso cuenta hasta el último dato y puede cambiar." }));
  if (ranking.length < 3) { poner(contenedor, el("p", { class: "vacio", text: "Todavía no hay suficientes años con datos." })); return; }
  const completos = ranking.filter((x) => x.anio !== anioActual); // el año en curso está incompleto: no va al podio
  const [mejor, peor] = [completos[0] || ranking[0], completos.at(-1) || ranking.at(-1)];
  poner(contenedor, el("div", { class: "an-podio" },
    el("div", { class: "an-extremo bueno" }, el("small", { text: "El mejor año" }), el("b", { text: `${mejor.anio}` }), el("span", { text: `${quien(mejor.anio)} · nota ${numero(mejor.nota, 1)}${parcial(mejor.anio)}` })),
    el("div", { class: "an-extremo malo" }, el("small", { text: "El peor año" }), el("b", { text: `${peor.anio}` }), el("span", { text: `${quien(peor.anio)} · nota ${numero(peor.nota, 1)}${parcial(peor.anio)}` }))),
    el("section", { class: "bloque" }, el("h2", { text: "Todos los años" }),
      el("div", { class: "an-barras" }, [...ranking].sort((x, y) => x.anio - y.anio).map((x) => el("div", { class: "an-fila" },
        el("span", { class: "an-anio" }, el("b", { text: String(x.anio) }), el("small", { text: quien(x.anio) })),
        el("span", { class: "an-barra" }, el("i", { class: x.nota >= 5 ? "bueno" : "malo", style: `width:${Math.max(4, x.nota * 10)}%` })),
        el("span", { class: "an-nota", text: `${numero(x.nota, 1)}${x.anio === anioActual ? "*" : ""}` })))),
      el("p", { class: "jg-chico", text: `${ranking.some((x) => x.anio === anioActual) ? `* ${anioActual}, hasta el último dato. ` : ""}Muestra qué pasó en cada año, no cuánto se debe a quién gobernaba: también pesan el mundo, la sequía, la pandemia y lo que venía de antes. Ojo con los rebotes: un año que sigue a una caída fuerte suele verse muy bien solo por recuperar lo perdido (como 2021 después de la pandemia).` })));
  // Dato por dato: su mejor y su peor año
  for (const area of r.areas) {
    const inds = visibles.filter((i) => i.area === area.id);
    const filas = inds.map((ind) => {
      const lista = Object.entries(porDato[ind.id]).filter(([, m]) => m != null).sort((x, y) => y[1] - x[1]);
      return lista.length >= 3 ? { ind, mejor: lista[0][0], peor: lista.at(-1)[0] } : null;
    }).filter(Boolean);
    if (!filas.length) continue;
    poner(contenedor, el("section", { class: "bloque" }, el("h2", { text: area.nombre }),
      ...filas.map(({ ind, mejor: mj, peor: pj }) => el("a", { class: "an-dato", href: `#/indicador/${ind.id}` },
        el("span", { class: "an-dato-nombre", text: sinParentesis(ind) }),
        el("span", { class: "an-chip bueno", text: `mejor ${mj}` }), el("span", { class: "an-chip malo", text: `peor ${pj}` })))));
  }
}

/* ---------- 3. Calculadora "¿qué pasaría si?" ---------- */

export async function pantallaCuentas(contenedor, r) {
  const dato = (id) => r.indicadores.find((i) => i.id === id)?.estado?.ultimo_valor;
  const inflReal = dato("inflacion_mensual"), tasaReal = dato("tasa_plazo_fijo");
  const v = { infl: Math.round((inflReal ?? 2) * 10) / 10, meses: 12, suba: 0, tna: Math.round(tasaReal ?? 10) };
  v.suba = Math.round(A.acumulada(v.infl, v.meses));
  const salida = el("div", { class: "jg-cuentas-salida" });
  const controles = {};
  let escenario = "ultimo";
  const perilla = (clave, rotulo, min, max, paso, sufijo) => {
    const valor = el("output", { class: "jg-valor" }), input = el("input", { type: "range", min, max, step: paso, value: v[clave], oninput: (e) => {
      v[clave] = Number(e.target.value); escenario = null; pintarEscenarios(); controles[clave].pintar(); calcular(); } });
    controles[clave] = { input, pintar: () => { input.value = v[clave]; valor.textContent = `${numero(v[clave], paso < 1 ? 1 : 0)}${sufijo}`; } };
    controles[clave].pintar();
    return el("label", { class: "jg-perilla" }, el("span", { class: "jg-perilla-rotulo" }, rotulo, valor), input);
  };
  // Escenarios de un toque: el último mes, el promedio del último año y lo que esperan los economistas (12 meses)
  const esperada = r.indicadores.find((i) => i.id === "inflacion_esperada");
  const serieInfl = await serie("inflacion_mensual");
  const ultimoAnio = serieInfl.slice(-12).map((p) => p[1]);
  const promedio = ultimoAnio.length ? ((ultimoAnio.reduce((a, x) => a * (1 + x / 100), 1)) ** (1 / ultimoAnio.length) - 1) * 100 : null;
  const mensualDe = (anual) => ((1 + anual / 100) ** (1 / 12) - 1) * 100;
  const ESCENARIOS = [
    inflReal != null && { id: "ultimo", rotulo: "Como el último mes", infl: inflReal },
    promedio != null && { id: "anio", rotulo: "Como el último año", infl: promedio },
    esperada?.estado?.ultimo_valor != null && { id: "rem", rotulo: "Lo que esperan los economistas", infl: mensualDe(esperada.estado.ultimo_valor) },
  ].filter(Boolean);
  const filaEscenarios = el("div", { class: "selector jg-plazos", role: "group", "aria-label": "Escenarios" });
  const pintarEscenarios = () => filaEscenarios.replaceChildren(...ESCENARIOS.map((e) => el("button", { type: "button", "aria-pressed": String(e.id === escenario),
    onclick: () => { escenario = e.id; v.infl = e.infl; v.meses = 12; v.suba = Math.round(A.acumulada(v.infl, 12));
      Object.values(controles).forEach((c) => c.pintar()); pintarEscenarios(); calcular(); } }, e.rotulo)));
  pintarEscenarios();
  const calcular = () => {
    const acum = A.acumulada(v.infl, v.meses), anual = A.acumulada(v.infl, 12), sueldo = A.real(v.suba, acum);
    const pf = A.plazoFijo(v.tna, v.meses), pfReal = A.real(pf, acum), plazo = `${v.meses} ${v.meses === 1 ? "mes" : "meses"}`;
    const linea = (tono, titulo, texto) => el("div", { class: `jg-cuenta ${tono}` }, el("b", { text: titulo }), el("span", { text: texto }));
    const tono = (x) => (Math.abs(x) < 0.05 ? "quieto" : x > 0 ? "bueno" : "malo");
    const contexto = escenario === "rem" ? linea("contexto", `Lo que esperan los economistas: ${numero(esperada.estado.ultimo_valor, 1)}% en 12 meses`,
        `Según ${PAIS.encuesta.startsWith("REM") ? "el" : "la"} ${PAIS.encuesta} (${periodo(esperada.estado.ultima_fecha, "mensual")}), unos ${numero(v.infl, 1)}% por mes. Si se cumple, un sueldo tiene que subir por lo menos eso en el año para no perder. Los pronósticos se equivocan seguido: tomalo como referencia, no como dato.`)
      : escenario === "anio" ? linea("contexto", "Como el último año", `La inflación de los últimos 12 meses, repartida pareja: ${numero(v.infl, 1)}% por mes.`) : null;
    salida.replaceChildren(...[contexto].filter(Boolean),
      linea("", `Precios: +${numero(acum, 1)}% en ${plazo}`, `Lo que hoy cuesta $1.000 va a costar $${numero(1000 * (1 + acum / 100), 0)}. A ese ritmo, en un año serían ${numero(anual, 1)}%.`),
      linea(tono(sueldo), `Sueldo: ${sueldo >= 0 ? "gana" : "pierde"} ${numero(Math.abs(sueldo), 1)}% de poder de compra`, `Con un aumento de ${numero(v.suba, 0)}% en ${plazo}. Para quedar igual haría falta ${numero(acum, 1)}%.`),
      linea(tono(pfReal), `Plazo fijo: ${pfReal >= 0 ? "le gana" : "pierde"} ${numero(Math.abs(pfReal), 1)}% contra la inflación`, `Renovándolo cada mes a ${numero(v.tna, 0)}% anual (TNA) rinde ${numero(pf, 1)}% en ${plazo}.`));
  };
  poner(contenedor, cabecera("¿Qué pasaría ", "si…?"),
    el("p", { class: "nota", text: `Mové las perillas y mirá la cuenta. Arrancan con los últimos datos reales${inflReal != null ? ` (inflación de ${numero(inflReal, 1)}% en el último mes${tasaReal != null ? `, plazo fijo a ${numero(tasaReal, 0)}% anual` : ""})` : ""}. Es solo aritmética con una inflación pareja todos los meses: no dice qué va a pasar.` }),
    filaEscenarios,
    el("div", { class: "jg-perillas" },
      perilla("infl", "Inflación por mes", 0, 25, 0.1, "%"),
      perilla("meses", "Durante", 1, 36, 1, " meses"),
      perilla("suba", "Aumento de sueldo en todo ese tiempo", 0, 400, 1, "%"),
      perilla("tna", "Tasa anual del plazo fijo (TNA)", 0, 150, 1, "%")),
    salida);
  calcular();
}

/* ---------- 4. Adiviná el dato ---------- */

const PREGUNTAS = 6;

/** Preguntas al azar: un dato en el mismo mes de un año pasado (2 años atrás o más) contra hoy, que haya cambiado claramente. */
export function armarPreguntas(indicadores, series, gobiernos, cantidad = PREGUNTAS, azar = Math.random) {
  const candidatas = [];
  for (const ind of indicadores) {
    const pts = series[ind.id] || [];
    if (!ind.mejor || pts.length < 8) continue;
    const hoy = pts.at(-1), limite = `${Number(hoy[0].slice(0, 4)) - 2}${hoy[0].slice(4)}`;
    // El mismo mes del año que el último dato: las exportaciones o la recaudación cambian con la temporada
    const mismoMes = ind.frecuencia === "diaria" ? null : hoy[0].slice(5, 7);
    const viejos = pts.filter((p) => p[0] <= limite && (!mismoMes || p[0].slice(5, 7) === mismoMes));
    if (!viejos.length) continue;
    const antes = viejos[Math.floor(azar() * viejos.length)];
    const l = lectura(ind, antes[1], hoy[1]);
    if (l.tono !== "bueno" && l.tono !== "malo") continue; // casi igual: no es una buena pregunta
    const g = gobiernos.find((x) => antes[0] >= x.desde && (!x.hasta || antes[0] < x.hasta));
    candidatas.push({ ind, antes, hoy, estabaMejor: l.tono === "malo", gobierno: g?.corto || g?.nombre });
  }
  for (let k = candidatas.length - 1; k > 0; k--) { const j = Math.floor(azar() * (k + 1)); [candidatas[k], candidatas[j]] = [candidatas[j], candidatas[k]]; }
  return candidatas.slice(0, cantidad);
}

export async function pantallaAdivina(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const juego = el("div", { class: "jg-juego" });
  poner(contenedor, cabecera("Adiviná ", "el dato"),
    el("p", { class: "nota", text: `${PREGUNTAS} preguntas al azar: un dato en un momento del pasado, ¿estaba mejor o peor que hoy? Sirve para descubrir qué recordamos mal.` }),
    juego);
  const ronda = () => {
    const preguntas = armarPreguntas(visibles, series, [...(PAIS.anteriores || []), ...PAIS.gobiernos]);
    let k = 0, aciertos = 0;
    const siguiente = () => {
      if (k >= preguntas.length) { final(); return; }
      const q = preguntas[k], dec = q.ind.decimales ?? 1;
      const cuando = `${periodo(q.antes[0], q.ind.frecuencia)}${q.gobierno ? `, con ${q.gobierno}` : ""}`;
      const botones = el("div", { class: "jg-botones" },
        el("button", { type: "button", class: "jg-boton", onclick: () => responder(true) }, "Mejor que hoy"),
        el("button", { type: "button", class: "jg-boton", onclick: () => responder(false) }, "Peor que hoy"));
      const tarjeta = el("div", { class: "jg-pregunta" },
        el("span", { class: "jg-paso", text: `Pregunta ${k + 1} de ${preguntas.length}` }),
        el("p", { class: "jg-cuando", text: cuando }),
        el("p", { class: "jg-dato" }, el("b", { text: sinParentesis(q.ind) }), " ¿estaba mejor o peor que hoy?"),
        botones);
      juego.replaceChildren(tarjeta);
      const responder = (dijoMejor) => {
        const bien = dijoMejor === q.estabaMejor;
        if (bien) aciertos += 1;
        botones.replaceChildren(
          el("p", { class: `jg-respuesta ${bien ? "bueno" : "malo"}`, text: bien ? "¡Bien!" : "No." }),
          el("p", { class: "jg-texto" }, `Entonces: ${numero(q.antes[1], dec)} ${q.ind.unidad} · Hoy (${periodo(q.hoy[0], q.ind.frecuencia)}): ${numero(q.hoy[1], dec)} ${q.ind.unidad}. `,
            el("b", { text: `Estaba ${q.estabaMejor ? "mejor" : "peor"} que hoy.` })),
          el("div", { class: "jg-botones" },
            el("a", { class: "jg-boton suave", href: `#/indicador/${q.ind.id}` }, "Ver el dato"),
            el("button", { type: "button", class: "jg-boton", onclick: () => { k += 1; siguiente(); } }, k + 1 < preguntas.length ? "Siguiente" : "Ver resultado")));
      };
    };
    const final = () => {
      const frase = aciertos === preguntas.length ? "Perfecto: tenés los datos al día." : aciertos >= preguntas.length * 0.66 ? "Muy bien: la memoria te falla poco."
        : aciertos >= preguntas.length * 0.34 ? "Más o menos: hay cosas que recordamos distinto de como fueron." : "Los datos te sorprendieron: pasa mucho, la memoria engaña.";
      juego.replaceChildren(el("div", { class: "jg-pregunta jg-final" },
        el("b", { class: "jg-puntaje", text: `${aciertos} de ${preguntas.length}` }),
        el("p", { class: "jg-texto", text: frase }),
        el("button", { type: "button", class: "boton-principal", onclick: ronda }, "Jugar otra vez")));
    };
    if (!preguntas.length) { juego.replaceChildren(el("p", { class: "vacio", text: "Todavía no hay datos suficientes para armar preguntas." })); return; }
    siguiente();
  };
  ronda();
}

