/* Armazón de la app: secciones como capítulos de una revista, índice con buscador, cambio de país. */
import { el, $ } from "./util.js";
import { resumen as cargarResumen, paises as cargarPaises } from "./datos.js";
import { cargarGlosario } from "./glosario.js";
import { destruirTodos } from "./graficos.js";
import { alCambiarPrefs } from "./tarjetas.js";
import { prepararInstalacion, guiaPrimeraVez } from "./guia.js";
import { buscarTodo } from "./buscador.js";
import { cerrar as cerrarHistorias } from "./historias.js";
import { pantallaResumen, panoramaPais } from "./pantallas/resumen.js";
import { pantallaIndicadores } from "./pantallas/indicadores.js";
import { pantallaIndicador } from "./pantallas/indicador.js";
import { pantallaAlertas } from "./pantallas/alertas.js";
import { pantallaAnalisis } from "./pantallas/analisis.js";
import { pantallaFuturo } from "./pantallas/futuro.js";
import { pantallaNota } from "./pantallas/nota.js";
import { pantallaGobiernos } from "./pantallas/gobiernos.js";
import { pantallaSerie } from "./pantallas/serie.js";

/* Las cinco secciones, en orden de lectura */
const CAPITULOS = [
  { ruta: "", hash: "#/", nombre: "Resumen", bajada: "cómo viene el país, en una mirada" },
  { ruta: "indicadores", hash: "#/indicadores", nombre: "Indicadores", bajada: "los 47 datos, uno por uno" },
  { ruta: "alertas", hash: "#/alertas/roja", nombre: "Alertas", bajada: "lo que empeora, lo que no cierra, el radar" },
  { ruta: "analisis", hash: "#/analisis/cruces", nombre: "Análisis", bajada: "cruces, gobiernos y región" },
  { ruta: "futuro", hash: "#/futuro/pronosticos", nombre: "Futuro", bajada: "pronósticos, lectura con IA, inversiones" },
];
const PERTENECE = { indicador: "indicadores", serie: "indicadores", gobiernos: "analisis", nota: "" };
const PAISES_CORTO = { ARG: "AR", URY: "UY", BRA: "BR", CHL: "CL", PRY: "PY", BOL: "BO", PER: "PE", COL: "CO", MEX: "MX", ESP: "ES", USA: "US" };
let datos = null;
let paisesDatos = null;
const pais = () => localStorage.getItem("indices-pais") || "ARG";

function capituloActual() {
  const [, ruta = ""] = (location.hash || "#/").slice(1).split("/");
  const r = PERTENECE[ruta] ?? ruta;
  return Math.max(0, CAPITULOS.findIndex((c) => c.ruta === r));
}

async function render() {
  cerrarHistorias();
  if (!$("#indice").hidden) cerrarIndice();
  const contenedor = $("#pantalla");
  const scrollAntes = window.scrollY;
  const mismaRuta = contenedor.dataset.ruta === location.hash;
  destruirTodos();
  contenedor.replaceChildren();
  contenedor.dataset.ruta = location.hash;
  const [, ruta = "", sub] = (location.hash || "#/").slice(1).split("/");

  const k = capituloActual();
  $("#num-seccion").textContent = String(k + 1).padStart(2, "0");
  $("#nombre-seccion").textContent = CAPITULOS[k].nombre;
  $("#pulgar-texto").textContent = `${String(k + 1).padStart(2, "0")} ${CAPITULOS[k].nombre}`;
  $("#progreso").replaceChildren(...CAPITULOS.map((_, i) => el("span", { class: i === k ? "actual" : "" })));
  contenedor.classList.remove("entra"); void contenedor.offsetWidth; contenedor.classList.add("entra");

  if (pais() !== "ARG") {
    if (ruta === "analisis") await pantallaAnalisis(contenedor, datos, "region");
    else await panoramaPais(contenedor, pais(), paisesDatos);
  } else if (ruta === "indicadores") pantallaIndicadores(contenedor, datos);
  else if (ruta === "indicador") await pantallaIndicador(contenedor, datos, sub);
  else if (ruta === "alertas") await pantallaAlertas(contenedor, datos, sub || "roja");
  else if (ruta === "analisis") await pantallaAnalisis(contenedor, datos, sub || "cruces");
  else if (ruta === "futuro") await pantallaFuturo(contenedor, datos, sub || "pronosticos");
  else if (ruta === "nota") await pantallaNota(contenedor, datos);
  else if (ruta === "gobiernos") await pantallaGobiernos(contenedor, datos, sub || "todos");
  else if (ruta === "serie") await pantallaSerie(contenedor, decodeURIComponent(sub));
  else await pantallaResumen(contenedor, datos);

  if (mismaRuta) window.scrollTo(0, scrollAntes); else window.scrollTo(0, 0);
}

/* ---------- Índice ---------- */
function abrirIndice() {
  const indice = $("#indice");
  const k = capituloActual();
  $("#capitulos").replaceChildren(...CAPITULOS.map((c, i) => el("a", { href: c.hash, class: i === k ? "actual" : "" },
    el("span", { class: "cap-num", text: String(i + 1).padStart(2, "0") }),
    el("span", { class: "cap-nombre", text: c.nombre }),
    el("span", { class: "cap-bajada", text: c.bajada }))));
  indice.hidden = false;
  document.body.classList.add("sin-scroll");
  requestAnimationFrame(() => indice.classList.add("abierto"));
}
function cerrarIndice() {
  const indice = $("#indice");
  indice.classList.remove("abierto");
  document.body.classList.remove("sin-scroll");
  setTimeout(() => { indice.hidden = true; $("#buscar-todo").value = ""; $("#resultados-indice").replaceChildren(); }, 220);
}

/* Deslizar el cabezal = pasar de sección */
function prepararDeslizar() {
  let x0 = 0, y0 = 0;
  const cab = $("#cabezal");
  cab.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  cab.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)) return;
    const k = capituloActual() + (dx < 0 ? 1 : -1);
    if (k >= 0 && k < CAPITULOS.length) location.hash = CAPITULOS[k].hash;
  });
}

function pintarPais() {
  const codigo = pais();
  $("#boton-pais").replaceChildren(el("span", { class: "codigo", text: PAISES_CORTO[codigo] || codigo }), " ", paisesDatos?.paises[codigo] || "Argentina");
}

function abrirPaises() {
  document.querySelector(".hoja")?.remove();
  const hoja = el("div", { class: "hoja", role: "dialog", "aria-label": "Elegir país" },
    el("div", { class: "hoja-cuerpo" }, el("span", { class: "asa" }), el("h3", { text: "País" }),
      Object.entries(paisesDatos?.paises || { ARG: "Argentina" }).map(([codigo, nombre]) => el("button", {
        type: "button", class: `opcion ${codigo === pais() ? "elegida" : ""}`,
        onclick: () => { localStorage.setItem("indices-pais", codigo); hoja.remove(); pintarPais(); location.hash = "#/"; render(); },
      }, el("span", { class: "icono-op", text: PAISES_CORTO[codigo] || "" }), nombre,
      el("span", { class: "sub", text: codigo === "ARG" ? "completo" : "datos anuales" })))));
  hoja.addEventListener("click", (e) => { if (e.target === hoja) hoja.remove(); });
  document.body.append(hoja);
  requestAnimationFrame(() => hoja.classList.add("abierta"));
}

async function iniciar() {
  Chart.defaults.font.family = '"Instrument Sans", "Segoe UI", sans-serif';
  try {
    [datos, paisesDatos] = await Promise.all([cargarResumen(), cargarPaises(), cargarGlosario()]);
    const fecha = new Date(datos.generado);
    $("#actualizado").textContent = `datos del ${fecha.toLocaleDateString("es-AR", { day: "numeric", month: "long" })}, ${fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
    pintarPais();
    $("#boton-pais").addEventListener("click", abrirPaises);
    $("#titulo-seccion").addEventListener("click", abrirIndice);
    $("#pulgar").addEventListener("click", abrirIndice);
    $("#cerrar-indice").addEventListener("click", cerrarIndice);
    $("#capitulos").addEventListener("click", (e) => { if (e.target.closest("a")) cerrarIndice(); });
    $("#resultados-indice").addEventListener("click", (e) => { if (e.target.closest("a")) cerrarIndice(); });
    $("#buscar-todo").addEventListener("input", (e) => buscarTodo(e.target.value, $("#resultados-indice"), datos.indicadores));
    $("#ver-guia").addEventListener("click", () => { cerrarIndice(); guiaPrimeraVez(true); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#indice").hidden) cerrarIndice(); });
    prepararDeslizar();
    prepararInstalacion();
    alCambiarPrefs(render);
    window.addEventListener("redibujar", render);
    window.addEventListener("hashchange", render);
    await render();
    guiaPrimeraVez();
  } catch (e) {
    $("#pantalla").replaceChildren(el("div", { class: "vacio", text: "No se pudieron cargar los datos. Probá recargar." }));
    console.error(e);
  }
}
iniciar();
