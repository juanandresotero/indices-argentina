/* Armazón de la app: menú, rutas entre pantallas y cambio de país. */
import { el, $, $$ } from "./util.js";
import { resumen as cargarResumen, paises as cargarPaises } from "./datos.js";
import { cargarGlosario } from "./glosario.js";
import { destruirTodos } from "./graficos.js";
import { alCambiarPrefs } from "./tarjetas.js";
import { piedra } from "./forma.js";
import { prepararInstalacion, guiaPrimeraVez } from "./guia.js";
import { pantallaResumen, panoramaPais } from "./pantallas/resumen.js";
import { pantallaIndicadores } from "./pantallas/indicadores.js";
import { pantallaIndicador } from "./pantallas/indicador.js";
import { pantallaAlertas } from "./pantallas/alertas.js";
import { pantallaAnalisis } from "./pantallas/analisis.js";
import { pantallaFuturo } from "./pantallas/futuro.js";
import { pantallaNota } from "./pantallas/nota.js";
import { pantallaGobiernos } from "./pantallas/gobiernos.js";
import { pantallaSerie } from "./pantallas/serie.js";

const BANDERAS = { ARG: "🇦🇷", URY: "🇺🇾", BRA: "🇧🇷", CHL: "🇨🇱", PRY: "🇵🇾", BOL: "🇧🇴", PER: "🇵🇪", COL: "🇨🇴", MEX: "🇲🇽", ESP: "🇪🇸", USA: "🇺🇸" };
let datos = null;
let paisesDatos = null;
const pais = () => localStorage.getItem("indices-pais") || "ARG";

async function render() {
  const contenedor = $("#pantalla");
  const scrollAntes = window.scrollY;
  const mismaRuta = contenedor.dataset.ruta === location.hash;
  destruirTodos();
  contenedor.replaceChildren();
  contenedor.dataset.ruta = location.hash;
  const [, ruta = "", sub] = (location.hash || "#/").slice(1).split("/");
  const NOMBRES = { "": "Resumen", indicadores: "Indicadores", indicador: "Indicadores", serie: "Buscar", alertas: "Alertas", analisis: "Análisis", gobiernos: "Por gobierno", futuro: "Futuro", nota: "Nota" };
  $("#donde").textContent = NOMBRES[ruta] ?? "";
  $$(".abanico a").forEach((a) => a.classList.toggle("activo", a.dataset.ruta === (ruta === "indicador" ? "indicadores" : ruta === "nota" ? "" : ruta === "gobiernos" ? "analisis" : ruta === "serie" ? "indicadores" : ruta)));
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

function pintarPais() {
  const codigo = pais();
  const boton = $("#boton-pais");
  boton.replaceChildren(el("span", { class: "bandera", text: BANDERAS[codigo] || "◌" }),
    el("span", { class: "nombre-pais", text: paisesDatos?.paises[codigo] || "Argentina" }), el("span", { class: "flecha", text: "⌄" }));
}

function abrirPaises() {
  document.querySelector(".hoja")?.remove();
  const hoja = el("div", { class: "hoja", role: "dialog", "aria-label": "Elegir país" },
    el("div", { class: "hoja-cuerpo" }, el("span", { class: "asa" }), el("h3", { text: "País" }),
      Object.entries(paisesDatos?.paises || { ARG: "Argentina" }).map(([codigo, nombre]) => el("button", {
        type: "button", class: `opcion ${codigo === pais() ? "elegida" : ""}`,
        onclick: () => { localStorage.setItem("indices-pais", codigo); hoja.remove(); pintarPais(); location.hash = "#/"; render(); },
      }, el("span", { class: "icono-op", text: BANDERAS[codigo] || "◌" }), nombre,
      el("span", { class: "sub", text: codigo === "ARG" ? "completo: diario y mensual" : "datos anuales (FMI y Banco Mundial)" })))));
  hoja.addEventListener("click", (e) => { if (e.target === hoja) hoja.remove(); });
  document.body.append(hoja);
  requestAnimationFrame(() => hoja.classList.add("abierta"));
}

function prepararMenu() {
  const boton = $("#piedra-menu"), abanico = $("#abanico");
  $(".grande-menu").style.clipPath = piedra("menu", { puntas: 9, irregularidad: 0.18 });
  $$(".guijarro").forEach((g, i) => { g.style.clipPath = piedra(`menu-${i}`, { puntas: 7, irregularidad: 0.25 }); });
  const alternar = (abrir) => {
    boton.setAttribute("aria-expanded", String(abrir));
    document.body.classList.toggle("menu-abierto", abrir);
  };
  boton.addEventListener("click", (e) => { e.stopPropagation(); alternar(boton.getAttribute("aria-expanded") !== "true"); });
  abanico.addEventListener("click", () => alternar(false));
  document.addEventListener("click", (e) => { if (!e.target.closest("#abanico, #piedra-menu")) alternar(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") alternar(false); });
}

async function iniciar() {
  Chart.defaults.font.family = '"Instrument Sans", "Segoe UI", sans-serif';
  try {
    [datos, paisesDatos] = await Promise.all([cargarResumen(), cargarPaises(), cargarGlosario()]);
    const fecha = new Date(datos.generado);
    $("#actualizado").textContent = `datos del ${fecha.toLocaleDateString("es-AR", { day: "numeric", month: "short" })}, ${fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
    pintarPais();
    $("#boton-pais").addEventListener("click", abrirPaises);
    prepararMenu();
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
