/* Menús: cada sección muestra sus submenús como lista (ícono, nombre, resumen corto, número, ›). */
import { el, poner, cambio, prefs } from "../util.js";
import { tarjeta, ordenar, entendimiento } from "../tarjetas.js";
import { icono } from "../iconos.js";
import { senalesRojas } from "./alertas.js";
import { radar as cargarRadar, todasLasSeries } from "../datos.js";
import { escenaDatos, escenaAlertas, escenaAnalisis, escenaFuturo, escenaArea, montarEscena } from "../escenas.js";
import { climaDe } from "./inicio.js";
import { calcularPulso, calcularNotas } from "../pulso.js";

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
      filaMenu("#/gobiernos/todos", "gobiernos", "Por gobierno", "Macri · Fernández · Milei"),
      filaMenu("#/nota", "nota", "Nota en datos", "desglose y pesos"),
      filaMenu("#/pulso", "estadisticas", "Pulso del país", "una línea que resume todo"),
      filaMenu("#/analisis/region", "region", "Argentina y la región", "11 países"),
    ]));
    return;
  }
  if (seccion === "futuro") {
    poner(contenedor, grupo(null, [
      filaMenu("#/futuro/pronosticos", "pronosticos", "Pronósticos", "FMI y economistas, 1 a 5 años"),
      filaMenu("#/futuro/ia", "ia", "Lectura con IA", "análisis cruzando todos los datos"),
      filaMenu("#/futuro/inversiones", "inversiones", "Para pensar inversiones", "datos, no recomendaciones"),
    ]));
  }
}

/** Lista de indicadores de un área (o destacados / todos). */
export function pantallaArea(contenedor, r, id) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  let inds;
  if (id === "todos") inds = visibles;
  else if (id === "destacados") { const p = prefs().destacados; inds = visibles.filter((i) => p.includes(i.id)); }
  else inds = visibles.filter((i) => i.area === id);
  if (!inds.length) { poner(contenedor, el("p", { class: "vacio", text: id === "destacados" ? "Todavía no destacaste ninguno. Deslizá un indicador hacia la derecha o mantenelo apretado." : "Nada para mostrar." })); return; }
  poner(contenedor,
    el("p", { class: "pista" }, "Deslizá → para destacar, ← para bajar · mantené apretado para más"),
    el("section", { class: "grupo" }, el("div", { class: "lista-menu renglones" }, ordenar(inds).map((ind) => tarjeta(ind)))));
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
