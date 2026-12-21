/* Menús: cada sección muestra sus submenús como lista (ícono, nombre, resumen corto, número, ›). */
import { PAIS, esArgentina } from "../pais.js";
import { el, poner, cambio, prefs, guardarPrefs, lectura, GOBIERNOS, MESES } from "../util.js";
import { PERIODOS, periodoActual, baseEnPeriodo, valorFinal } from "../periodo.js";
import { indicadoresDelClima } from "../clima.js";
import { tarjeta, ordenar, entendimiento } from "../tarjetas.js";
import { icono } from "../iconos.js";
import { senalesRojas } from "./alertas.js";
import { radar as cargarRadar, todasLasSeries } from "../datos.js";
import { escenaDatos, escenaAlertas, escenaAnalisis, escenaFuturo, escenaArea, montarEscena } from "../escenas.js";
import { climaDe } from "./inicio.js";
import { calcularPulso, calcularNotas, GUIAS } from "../pulso.js";

export function filaMenu(hash, ic, titulo, sub = "", insignia = null, clase = "") {
  return el("a", { class: `fila-menu ${clase}`, href: hash },
    el("span", { class: "fm-icono" }, icono(ic)),
    el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: titulo }), sub ? el("span", { class: "fm-sub", text: sub }) : null),
    insignia != null ? el("span", { class: `fm-insignia ${clase}`, text: String(insignia) }) : null,
    el("span", { class: "fm-chevron" }, icono("chevron")));
}
const grupo = (titulo, filas) => el("section", { class: "grupo" }, titulo ? el("h2", { class: "g-titulo", text: titulo }) : null, el("div", { class: "lista-menu" }, filas));

/** Resumen corto de un área: cuántos mejoraron y empeoraron frente al dato anterior. */
function estadoArea(inds) {
  let b = 0, m = 0;
  for (const i of inds) { const t = entendimiento(i).tono; if (t === "bueno") b += 1; if (t === "malo") m += 1; }
  return `${inds.length} datos · ↗ ${b} · ↘ ${m}`;
}

export async function pantallaMenu(contenedor, r, seccion) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  await listaMenu(contenedor, r, seccion, visibles);
  // Arriba de cada sección, su escena: el mismo idioma del paisaje, cada tema en su lugar
  const series = await todasLasSeries(visibles);
  const puntaje = climaDe(visibles, series, prefs().diasContador || 30).puntaje;
  if (!contenedor.isConnected) return;
  if (seccion === "indicadores") {
    const conteo = {};
    for (const i of visibles) { const t = entendimiento(i).tono; conteo[i.area] ??= { b: 0, m: 0 }; if (t === "bueno") conteo[i.area].b++; if (t === "malo") conteo[i.area].m++; }
    montarEscena(contenedor, escenaDatos(r, conteo, puntaje), "Las áreas del país");
  } else if (seccion === "alertas") {
    const rd = await cargarRadar();
    montarEscena(contenedor, escenaAlertas({ rojas: senalesRojas(r).length, cruces: (r.contradicciones || []).length, radar: rd?.avisos?.length ?? 0 }, puntaje), "Tormenta de alertas");
  } else if (seccion === "analisis") {
    const calculo = calcularPulso(visibles, series);
    montarEscena(contenedor, escenaAnalisis(calcularNotas(calculo, visibles, prefs().pesos), puntaje, calculo.pulso.slice(-36)), "Observatorio de análisis");
  } else if (seccion === "futuro") {
    montarEscena(contenedor, escenaFuturo(puntaje), "Amanecer del futuro");
  }
}

async function listaMenu(contenedor, r, seccion, visibles) {
  if (seccion === "indicadores") {
    poner(contenedor, grupo("Áreas", r.areas.map((a) => {
      const inds = visibles.filter((i) => i.area === a.id);
      return inds.length ? filaMenu(`#/area/${a.id}`, "indicadores", a.nombre, estadoArea(inds)) : null;
    }).filter(Boolean)),
    grupo("Otras formas de ver", [
      filaMenu("#/area/destacados", "nota", "Tus destacados", "los que marcaste con ★"),
      filaMenu("#/area/todos", "indicadores", "Todos en una lista", `${visibles.length} indicadores`),
      filaMenu("#/buscar", "buscar", "Buscar en todo el Estado", "~30.000 series oficiales"),
    ]));
    return;
  }
  if (seccion === "alertas") {
    const rd = await cargarRadar();
    poner(contenedor, grupo(null, [
      filaMenu("#/alertas/roja", "roja", "Zona roja", "todo lo que empeora", senalesRojas(r).length, "rojo"),
      filaMenu("#/alertas/cruces", "cruces", "Datos que se contradicen", "en el último año", (r.contradicciones || []).length),
      filaMenu("#/alertas/radar", "radar", "Radar", `${rd?.revisadas || "~390"} series vigiladas`, rd?.avisos?.length ?? null),
    ]));
    return;
  }
  if (seccion === "analisis") {
    poner(contenedor, grupo(null, [
      filaMenu("#/analisis/cruces", "estadisticas", "Estadísticas cruzadas", "qué mejoró, qué se mueve junto"),
      filaMenu("#/gobiernos/todos", "gobiernos", "Por gobierno", GOBIERNOS.map((g) => g.nombre).join(" · ")),
      filaMenu("#/nota", "nota", "Nota en datos", "desglose y pesos"),
      filaMenu("#/pulso", "estadisticas", "Pulso del país", "una línea que resume todo"),
      filaMenu("#/analisis/region", "region", `${PAIS.nombre} y la región`, "11 países"),
    ]));
    return;
  }
  if (seccion === "futuro") {
    const d = new Date(), hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const prox = r.indicadores.filter((i) => !i.solo_comparacion && !i.oculto && i.frecuencia !== "diaria" && i.estado?.proximo_dato >= hoy)
      .sort((a, b) => a.estado.proximo_dato.localeCompare(b.estado.proximo_dato) || Number(Boolean(b.estado.proximo_oficial)) - Number(Boolean(a.estado.proximo_oficial)))[0];
    poner(contenedor, grupo(null, [
      filaMenu("#/futuro/agenda", "novedades", "Lo que viene", prox ? `próximo: ${prox.nombre.replace(/ \(.*?\)/g, "").toLowerCase()}, ${new Date(`${prox.estado.proximo_dato}T12:00:00`).getDate()} ${MESES[new Date(`${prox.estado.proximo_dato}T12:00:00`).getMonth()]}` : "calendario de datos"),
      filaMenu("#/futuro/avisame", "alertas", "Avisame cuando…", "un dato pasa el número que elijas"),
      filaMenu("#/futuro/pronosticos", "pronosticos", "Pronósticos", "FMI y economistas, 1 a 5 años"),
      esArgentina && filaMenu("#/futuro/inversiones", "inversiones", "Para pensar inversiones", "datos, no recomendaciones"),
    ]), grupo("Para jugar con los datos", [
      filaMenu("#/futuro/vecinos", "region", PAIS.codigo === "URY" ? "Uruguay y Argentina" : "Argentina y Uruguay", "lo que se puede comparar, lado a lado"),
      filaMenu("#/futuro/comparar", "gobiernos", "Comparar presidentes o años", "A contra B, dato por dato"),
      filaMenu("#/futuro/anios", "nota", "El mejor y el peor año", "desde 2016, dato por dato"),
      filaMenu("#/futuro/cruzar", "estadisticas", "Dos datos en un gráfico", "¿se mueven juntos?"),
      filaMenu("#/futuro/contraste", "cruces", "Dos fuentes, un dato", "¿coinciden las fuentes?"),
      filaMenu("#/futuro/sueldo", "inversiones", "¿Mi sueldo le ganó a la inflación?", "lo que cobrabas contra lo que cobrás"),
      filaMenu("#/futuro/cuentas", "pronosticos", "¿Qué pasaría si…?", "inflación, sueldo y plazo fijo"),
      filaMenu("#/futuro/adivina", "radar", "Adiviná el dato", "¿mejor o peor que hoy?"),
    ]));
  }
}

/** Lista de indicadores de un área (o destacados / todos). */
/* ---------- Orden de las listas de indicadores ---------- */
const ORDENES = [
  ["def", "Por defecto", "tus destacados primero"],
  ["cambio", "De mejor a peor", "los que más mejoraron arriba, los que más empeoraron abajo"],
  ["importancia", "Por importancia", "primero los que definen el clima, después los del pulso del país"],
  ["recientes", "Más nuevos", "los que se actualizaron hace menos"],
];

/** Cuánto mejoró (positivo) o empeoró (negativo) un indicador en el plazo elegido, en proporción a su valor. */
function puntajeDeCambio(ind) {
  const desde = baseEnPeriodo(ind).valor, hasta = valorFinal(ind);
  if (desde == null || hasta == null) return null;
  const tono = lectura(ind, desde, hasta).tono, tamano = desde !== 0 ? Math.abs((hasta - desde) / desde) : Math.abs(hasta - desde);
  return tono === "bueno" ? tamano : tono === "malo" ? -tamano : 0;
}

function ordenarLista(inds, orden, r) {
  if (orden === "cambio") {
    const p = new Map(inds.map((i) => [i.id, puntajeDeCambio(i)]));
    return [...inds].sort((a, b) => (p.get(a.id) == null) - (p.get(b.id) == null) || (p.get(b.id) ?? 0) - (p.get(a.id) ?? 0));
  }
  if (orden === "importancia") {
    const lista = [...indicadoresDelClima(), ...GUIAS, ...(r.favoritos || [])];
    const puesto = (i) => { const n = lista.indexOf(i.id); return n >= 0 ? n : 1000 + (i.lo_destaca ? 0 : 1); };
    return [...inds].sort((a, b) => puesto(a) - puesto(b));
  }
  if (orden === "recientes") return [...inds].sort((a, b) => String(b.estado.ultima_fecha || "").localeCompare(String(a.estado.ultima_fecha || "")));
  return ordenar(inds);
}

/** Los dos selectores de arriba de la lista: cómo ordenarla y con qué plazo mirar cada dato. */
function barraDeOrden() {
  const elegir = (clave, valor) => { const q = prefs(); q[clave] = valor; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); };
  const selector = (rotulo, opciones, actual, alElegir) => el("label", { class: "orden-campo" }, el("span", { text: rotulo }),
    el("select", { onchange: (e) => alElegir(e.target.value) }, opciones.map(([v, t]) => { const o = el("option", { value: v, text: t }); o.selected = v === actual; return o; })));
  const orden = prefs().ordenLista || "def";
  return el("div", { class: "orden-lista" },
    selector("Ordenar", ORDENES.map(([v, t]) => [v, t]), orden, (v) => elegir("ordenLista", v)),
    selector("Plazo", PERIODOS.map((p) => [p.id, p.corto]), periodoActual().id, (v) => elegir("periodo", v)),
    el("p", { class: "orden-nota", text: `${ORDENES.find((o) => o[0] === orden)?.[2] || ""} · cada dato comparado ${periodoActual().id === "def" ? "contra su dato anterior" : periodoActual().cuando}` }));
}

export function pantallaArea(contenedor, r, id) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  let inds;
  if (id === "todos") inds = visibles;
  else if (id === "destacados") { const p = prefs().destacados; inds = visibles.filter((i) => p.includes(i.id)); }
  else inds = visibles.filter((i) => i.area === id);
  if (!inds.length) { poner(contenedor, el("p", { class: "vacio", text: id === "destacados" ? "Todavía no destacaste ninguno. Deslizá un indicador hacia la derecha o mantenelo apretado." : "Nada para mostrar." })); return; }
  poner(contenedor,
    barraDeOrden(),
    el("p", { class: "pista" }, "Deslizá → para destacar, ← para bajar · mantené apretado para más"),
    el("section", { class: "grupo" }, el("div", { class: "lista-menu renglones" }, ordenarLista(inds, prefs().ordenLista || "def", r).map((ind) => tarjeta(ind)))));
  const area = r.areas.find((a) => a.id === id);
  if (area) {
    const cnt = { b: 0, m: 0 };
    for (const i of inds) { const t = entendimiento(i).tono; if (t === "bueno") cnt.b++; if (t === "malo") cnt.m++; }
    todasLasSeries(visibles).then((series) => { if (contenedor.isConnected) montarEscena(contenedor, escenaArea(area, cnt, climaDe(visibles, series, prefs().diasContador || 30).puntaje), area.nombre); });
  }
}

/** Título de un área (para el encabezado). */
export function nombreArea(r, id) {
  if (id === "todos") return "Todos";
  if (id === "destacados") return "Destacados";
  return r.areas.find((a) => a.id === id)?.nombre || "Área";
}

export { cambio };
