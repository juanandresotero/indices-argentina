/* Armazón de la app: inicio → secciones → submenús → detalle. Barra con volver y título; menú fijo abajo. */
import { el, $, prefs, guardarPrefs, VERSION, robotDormido, MESES } from "./util.js";
import { PERIODOS } from "./periodo.js";
import { resumen as cargarResumen, paises as cargarPaises, revisarPrueba } from "./datos.js";
import { cargarGlosario, info } from "./glosario.js";
import { destruirTodos } from "./graficos.js";
import { alCambiarPrefs } from "./tarjetas.js";
import { prepararInstalacion, guiaPrimeraVez } from "./guia.js";
import { icono } from "./iconos.js";
import { pais, PAIS, esCompleto, COMPLETOS, cambiarPais, esArgentina } from "./pais.js";
document.body.classList.add(`pais-${PAIS.codigo}`); // la bandera del encabezado del inicio
import { colgarListon } from "./liston.js";
import { panoramaPais } from "./pantallas/resumen.js";
import { pantallaInicio, pantallaPulso, pantallaBalance } from "./pantallas/inicio.js";
import { pantallaMenu, pantallaArea, nombreArea } from "./pantallas/menus.js";
import { pantallaAjustes, pantallaPais, pantallaBuscar, aplicarTema, novedades, marcarVisto } from "./pantallas/ajustes.js";
import { pantallaSemana } from "./pantallas/semana.js";
import { pantallaNoticiero } from "./pantallas/noticiero.js";
import { pantallaRobot } from "./pantallas/robot.js";
import { pantallaFuentes } from "./pantallas/fuentes.js";
import { pantallaIndicador } from "./pantallas/indicador.js";
import { pantallaAlertas, senalesRojas } from "./pantallas/alertas.js";
import { crearNavegacion } from "./navegacion.js";
import { ponerNumerito } from "./avisos.js";
import { avisosParaMostrar } from "./mis_avisos.js";
import { entendimiento } from "./tarjetas.js";
import { seisDelInicio } from "./pantallas/inicio.js";
import { pantallaHoy } from "./pantallas/hoy.js";
import { pantallaInstrumento } from "./pantallas/inversiones.js";
import { pantallaValle } from "./valle.js";
import { pantallaAnalisis } from "./pantallas/analisis.js";
import { pantallaFuturo } from "./pantallas/futuro.js";
import { pantallaNota } from "./pantallas/nota.js";
import { pantallaGobiernos } from "./pantallas/gobiernos.js";
import { pantallaSerie } from "./pantallas/serie.js";

let datos = null;
let paisesDatos = null;
const SECCIONES = { indicadores: "Indicadores", alertas: "Alertas", analisis: "Análisis", futuro: "Futuro" };
const SUB = {
  alertas: { roja: "Zona roja", cruces: "Contradicciones", radar: "Radar" },
  analisis: { cruces: "Estadísticas", region: "Región" },
  futuro: { agenda: "Lo que viene", avisame: "Avisame cuando…", sueldo: "Mi sueldo", pronosticos: "Pronósticos", vecinos: "Dos países", comparar: "Comparar", anios: "Mejor y peor año", cruzar: "Dos datos", contraste: "Dos fuentes", cuentas: "¿Qué pasaría si?", adivina: "Adiviná el dato", ...(esArgentina ? { inversiones: "Inversiones" } : {}) },
};

/** Qué pestaña del menú de abajo queda marcada en cada pantalla. */
const PESTANA = { "": "inicio", area: "indicadores", indicador: "indicadores", buscar: "indicadores", serie: "indicadores",
  alertas: "alertas", analisis: "analisis", gobiernos: "analisis", nota: "analisis", pulso: "inicio", balance: "inicio", futuro: "futuro", inversion: "futuro" };
let navegacion = null;
function marcarPestana(ruta, sub) {
  navegacion?.cerrar();
  navegacion?.marcar(ruta === "s" ? sub : PESTANA[ruta] || null);
}

/** Título, miga (de dónde viene) y a dónde vuelve cada pantalla. */
function ubicacion(ruta, sub) {
  const ind = ruta === "indicador" ? datos.indicadores.find((i) => i.id === sub) : null;
  const mapa = {
    "": [PAIS.nombre, `Veleta · ${VERSION}${PAIS.enPrueba ? " · en prueba" : ""}`, null],
    s: [SECCIONES[sub] || "", "Inicio", "#/"],
    area: [nombreArea(datos, sub), "Indicadores", "#/s/indicadores"],
    indicador: [ind?.nombre.replace(/ \(.*?\)/g, "") || "Indicador", ind ? nombreArea(datos, ind.area) : "", ind ? `#/area/${ind.area}` : "#/s/indicadores"],
    alertas: [SUB.alertas[sub] || "Alertas", "Alertas", "#/s/alertas"],
    analisis: [SUB.analisis[sub] || "Análisis", "Análisis", "#/s/analisis"],
    gobiernos: ["Por gobierno", "Análisis", "#/s/analisis"],
    nota: ["Nota en datos", "Análisis", "#/s/analisis"],
    pulso: ["Pulso del país", "Inicio", "#/"],
    balance: ["Balance", "Inicio", "#/"],
    futuro: [SUB.futuro[sub] || "Futuro", "Futuro", "#/s/futuro"],
    serie: ["Serie oficial", "Buscar", "#/buscar"],
    buscar: ["Buscar", "Inicio", "#/"],
    novedades: ["La semana", "Inicio", "#/"],
    noticiero: [location.hash.endsWith("/detras") ? "Detrás del noticiero" : "Noticiero Veleta", sub ? "Noticiero Veleta" : "Inicio", sub ? "#/noticiero" : "#/"],
    fuentes: ["Confiabilidad de las fuentes", "Ajustes", "#/ajustes"],
    robot: ["Cómo anda el robot", "Ajustes", "#/ajustes"],
    ajustes: ["Ajustes", "Inicio", "#/"],
    hoy: [`${PAIS.nombre} hoy`, "Inicio", "#/"],
    inversion: ["Instrumento", "Inversiones", "#/futuro/inversiones"],
    pais: ["País", "Ajustes", "#/ajustes"],
  };
  return mapa[ruta] || [PAIS.nombre, "", null];
}

/** Menos texto: los párrafos explicativos largos se pliegan en un botón ⓘ (salvo que en Ajustes pidas verlos). */
function plegarTextos(raiz) {
  if (prefs().textosCompletos) return;
  raiz.querySelectorAll("p.nota, p.bajada, p.desc, p.pista-larga, p.aviso:not(.fijo)").forEach((p) => {
    if (p.dataset.plegado || p.closest(".burbuja, .hoja, details") || p.textContent.length < 90) return;
    p.dataset.plegado = "1";
    const aviso = p.classList.contains("aviso");
    p.replaceWith(el("p", { class: `plegado ${aviso ? "es-aviso" : ""}` }, aviso ? "⚠ aviso" : "cómo leer esto", info(p.textContent)));
  });
}

/** Recorrido dentro de la app (para que "atrás" vuelva adonde estabas). */
const recorrido = [];
// Una herramienta que anota lo elegido en la dirección (replaceState) avisa: el último paso del camino es la nueva
window.addEventListener("ruta-reemplazada", () => { if (recorrido.length) recorrido[recorrido.length - 1] = location.hash; const p = $("#pantalla"); if (p) p.dataset.ruta = location.hash; });
function anotarRecorrido() {
  const h = location.hash || "#/";
  if (recorrido.length > 1 && recorrido.at(-2) === h) recorrido.pop(); // fue un "atrás"
  else if (recorrido.at(-1) !== h) recorrido.push(h);
}

// Lo que llega después (gráficos, búsquedas) también se pliega
const plegador = new MutationObserver(() => plegarTextos($("#pantalla")));
function observarPantalla(nodo) {
  plegador.disconnect();
  plegador.observe(nodo, { childList: true, subtree: true });
}

async function render() {
  anotarRecorrido();
  document.body.classList.remove("hoja-abierta");
  document.querySelector(".burbuja")?.remove();
  // Cada pantalla se arma en un contenedor nuevo: si una pantalla anterior termina de cargar tarde
  // (por ejemplo, el inicio mientras ya entraste a Ajustes), lo suyo cae en el viejo, que ya no se ve.
  const viejo = $("#pantalla");
  const scrollAntes = window.scrollY;
  const mismaRuta = viejo.dataset.ruta === location.hash;
  destruirTodos();
  const contenedor = viejo.cloneNode(false);
  viejo.replaceWith(contenedor);
  observarPantalla(contenedor);
  contenedor.dataset.ruta = location.hash;
  const [, ruta = "", sub] = (location.hash || "#/").slice(1).split("/");
  const [titulo, miga, padre] = ubicacion(ruta, sub);
  $("#titulo").textContent = titulo;
  $("#miga").textContent = miga;
  $("#volver").hidden = !padre;
  $("#volver").dataset.padre = padre || "";
  // El inicio y el valle de las áreas son paisajes a pantalla completa
  document.body.classList.toggle("es-inicio", ruta === "" || (ruta === "s" && sub === "indicadores"));
  marcarPestana(ruta, sub);
  const nuevos = novedades(datos).length;
  ponerNumerito(nuevos);
  $("#insignia-novedades").hidden = !nuevos;
  $("#insignia-novedades").textContent = String(nuevos);
  // Si se llegó tirando del listón, la pantalla baja como una cortina (sigue el tirón); si no, el fundido de siempre
  const entrada = document.documentElement.dataset.entrada === "cortina" ? "entra-cortina" : "entra";
  delete document.documentElement.dataset.entrada;
  contenedor.classList.remove("entra", "entra-cortina"); void contenedor.offsetWidth; contenedor.classList.add(entrada);

  if (!esCompleto() && !["ajustes", "pais", "analisis", "buscar"].includes(ruta)) await panoramaPais(contenedor, pais(), paisesDatos);
  else if (ruta === "s" && sub === "indicadores") await pantallaValle(contenedor, datos);
  else if (ruta === "s") await pantallaMenu(contenedor, datos, sub);
  else if (ruta === "area") pantallaArea(contenedor, datos, sub);
  else if (ruta === "indicador") await pantallaIndicador(contenedor, datos, sub);
  else if (ruta === "alertas") await pantallaAlertas(contenedor, datos, sub || "roja");
  else if (ruta === "analisis") await pantallaAnalisis(contenedor, datos, !esCompleto() ? "region" : sub || "cruces");
  else if (ruta === "futuro") await pantallaFuturo(contenedor, datos, sub || "pronosticos");
  else if (ruta === "nota") await pantallaNota(contenedor, datos);
  else if (ruta === "gobiernos") await pantallaGobiernos(contenedor, datos, sub || "todos");
  else if (ruta === "serie") await pantallaSerie(contenedor, decodeURIComponent(sub));
  else if (ruta === "pulso") await pantallaPulso(contenedor, datos);
  else if (ruta === "balance") await pantallaBalance(contenedor, datos);
  else if (ruta === "buscar") pantallaBuscar(contenedor, datos);
  else if (ruta === "novedades") await pantallaSemana(contenedor, datos);
  else if (ruta === "noticiero") await pantallaNoticiero(contenedor, datos);
  else if (ruta === "vuelo") location.replace("#/noticiero/semana"); // el vuelo de la semana ahora es el noticiero
  else if (ruta === "fuentes") await pantallaFuentes(contenedor, datos);
  else if (ruta === "robot") await pantallaRobot(contenedor, datos);
  else if (ruta === "hoy") await pantallaHoy(contenedor, datos);
  else if (ruta === "inversion") await pantallaInstrumento(contenedor, datos, sub);
  else if (ruta === "ajustes") pantallaAjustes(contenedor, datos, paisesDatos);
  else if (ruta === "pais") pantallaPais(contenedor, paisesDatos);
  else await pantallaInicio(contenedor, datos);

  plegarTextos(contenedor);
  if (mismaRuta) window.scrollTo(0, scrollAntes); else window.scrollTo(0, 0);
}

// Si la app se abrió desde una notificación (?aviso=1), se anota antes de que se limpie la dirección
const vinoDeUnAviso = new URLSearchParams(location.search).has("aviso");

/** Al abrir la app (no al recargar) siempre se entra al inicio; solo los links compartidos abren directo (el resumen
 *  de hoy y las comparaciones de Futuro, que traen lo elegido en la dirección). */
function entrarAlInicio() {
  const recarga = performance.getEntriesByType("navigation")[0]?.type === "reload";
  const compartido = ["", "#", "#/", "#/hoy"].includes(location.hash) || /^#\/futuro\/(comparar|cruzar)\/[^/]+\/[^/]+$/.test(location.hash)
    || /^#\/noticiero(\/(semana|mes|anio|ultimo))?$/.test(location.hash) // un programa del noticiero compartido
    || vinoDeUnAviso; // tocar una notificación abre el dato que avisó
  if (!recarga && !compartido) history.replaceState(null, "", "#/");
}

/** Un link vivo compartido trae el plazo (?plazo=24): la app se abre mirando todo en ese plazo, y después se puede cambiar. */
/* La bandera del inicio es un botón: abre un menú con los países que tienen la app completa (Argentina, Uruguay). */
function menuDePaises(boton) {
  const cerrar = () => { document.querySelector(".menu-pais")?.remove(); boton.setAttribute("aria-expanded", "false"); };
  if (document.querySelector(".menu-pais")) { cerrar(); return; }
  const r = boton.getBoundingClientRect();
  const menu = el("div", { class: "menu-pais", role: "menu", style: `left:${Math.max(8, r.left - 6)}px; top:${r.bottom + 10}px` },
    Object.values(COMPLETOS).map((p) => el("button", { type: "button", role: "menuitemradio", "aria-checked": String(p.codigo === PAIS.codigo),
      onclick: () => { cerrar(); if (p.codigo !== PAIS.codigo) cambiarPais(p.codigo); } },
      el("span", { class: `mp-bandera bandera-${p.codigo}` }),
      el("span", {}, p.nombre, el("small", { text: p.enPrueba ? "en prueba" : "completo" })),
      p.codigo === PAIS.codigo ? el("span", { class: "mp-marca", text: "✓" }) : null)));
  document.body.append(menu);
  boton.setAttribute("aria-expanded", "true");
  // Se cierra tocando afuera, con Escape o al cambiar de pantalla
  setTimeout(() => {
    const fuera = (e) => { if (!menu.contains(e.target) && e.target !== boton) { cerrar(); quitar(); } };
    const tecla = (e) => { if (e.key === "Escape") { cerrar(); quitar(); } };
    const quitar = () => { document.removeEventListener("pointerdown", fuera, true); document.removeEventListener("keydown", tecla); window.removeEventListener("hashchange", alCambiar); };
    const alCambiar = () => { cerrar(); quitar(); };
    document.addEventListener("pointerdown", fuera, true); document.addEventListener("keydown", tecla); window.addEventListener("hashchange", alCambiar);
  });
}

function aplicarPlazoDelLink() {
  const u = new URL(location.href), id = u.searchParams.get("plazo");
  u.searchParams.delete("pais"); // pais.js ya lo adoptó al arrancar
  u.searchParams.delete("aviso"); // vino de una notificación: ya se abrió el dato
  if (id == null) { history.replaceState(null, "", u.pathname + u.search + u.hash); return; }
  if (PERIODOS.some((x) => x.id === id)) { const p = prefs(); p.periodo = id; guardarPrefs(p); }
  u.searchParams.delete("plazo");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
}

/** Si el robot de GitHub dejó de traer datos hace más de 2 días, un cartel arriba lo dice (tocarlo lo cierra). */
function avisarRobotDormido(r) {
  const f = robotDormido(r);
  if (!f) return;
  document.body.append(el("a", { class: "aviso-robot", href: "#/robot", onclick: (e) => e.currentTarget.remove() },
    el("b", { text: "El robot de datos no anda" }),
    el("span", { text: ` desde el ${f.getDate()} de ${MESES[f.getMonth()]}: lo que ves puede estar viejo. Tocá para ver qué pasó.` })));
}

/** Mis avisos que se cumplieron ("el dólar pasó de…", "hoy sale la inflación"): un cartel arriba que lleva al dato. */
async function mostrarMisAvisos(r) {
  try {
    const lista = await avisosParaMostrar(r, PAIS.codigo);
    const ya = document.querySelectorAll(".aviso-robot").length; // si está el del robot, van debajo
    lista.slice(0, 2).forEach((a, k) => document.body.append(el("a", { class: "aviso-robot aviso-mio", href: a.href, style: `top:calc(env(safe-area-inset-top) + ${74 + (ya + k) * 64}px)`,
      onclick: (e) => e.currentTarget.remove() }, el("b", { text: "🔔 " }), el("span", { text: a.texto }))));
  } catch { /* sin almacenamiento: no pasa nada */ }
}

async function iniciar() {
  aplicarPlazoDelLink();
  entrarAlInicio();
  if (window.Chart) Chart.defaults.font.family = '"Instrument Sans", "Segoe UI", sans-serif'; // si no cargó, la app arranca igual
  aplicarTema();
  $("#volver").append(icono("volver"));
  $("#ir-buscar").append(icono("buscar"));
  $("#ir-novedades").prepend(icono("diario"));
  $("#bandera").setAttribute("aria-label", `${PAIS.nombre}: tocá para cambiar de país`);
  $("#bandera").addEventListener("click", (e) => menuDePaises(e.currentTarget));
  colgarListon($("#ir-novedades"), () => { document.documentElement.dataset.entrada = "cortina"; location.hash = "#/novedades"; });
  $("#ir-ajustes").append(icono("ajustes"));
  // "Atrás" vuelve a la pantalla de la que viniste (si no hay, a la sección de arriba)
  $("#volver").addEventListener("click", (e) => {
    if (recorrido.length > 1) history.back();
    else location.hash = e.currentTarget.dataset.padre || "#/";
  });
  $("#ir-compartir").append(icono("compartir"));
  // La barra de arriba gana una sombra suave cuando hay contenido debajo
  window.addEventListener("scroll", () => $("#barra").classList.toggle("con-sombra", window.scrollY > 4), { passive: true });
  try {
    [datos, paisesDatos] = await Promise.all([cargarResumen(), cargarPaises(), cargarGlosario(), revisarPrueba()]);
    avisarRobotDormido(datos);
    mostrarMisAvisos(datos);
    if (!localStorage.getItem("indices-visto")) marcarVisto(datos); // la primera visita no cuenta como "novedad"
    const { fijos, extra } = seisDelInicio(datos);
    navegacion = crearNavegacion([...fijos, ...extra].slice(0, 6).map((i) => entendimiento(i).tono), senalesRojas(datos).length);
    document.body.append(navegacion.nav);
    prepararInstalacion();
    alCambiarPrefs(render);
    window.addEventListener("redibujar", render);
    window.addEventListener("hashchange", render);
    // Lo que llega después (gráficos, búsquedas) también se pliega
    observarPantalla($("#pantalla"));
    await render();
    guiaPrimeraVez();
  } catch (e) {
    $("#pantalla").replaceChildren(el("div", { class: "vacio" }, el("p", { text: "No se pudieron cargar los datos (¿sin señal?)." }),
      el("button", { type: "button", class: "boton-principal", onclick: () => location.reload() }, "Reintentar")));
    window.addEventListener("online", () => location.reload(), { once: true }); // vuelve la señal: se reintenta solo
    console.error(e);
  }
}
iniciar();
