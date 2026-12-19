/* Inicio: todo lo importante en una pantalla, sin bajar. De acá se desprende el resto de la app. */
import { el, numero, prefs, RANGOS, css, periodo, recortar, poner } from "../util.js";
import { registrarFavoritosBase, entendimiento, abrirMenu } from "../tarjetas.js";
import { datoVisual, forma, trazo, colorTono } from "../formas.js";
import { paisaje, disposicion } from "../paisaje.js";
import { dibujarValleEn } from "../valle.js";
import { icono } from "../iconos.js";
import { ruedaPeriodo } from "../rueda.js";
import { senalesRojas } from "./alertas.js";
import { lineaTiempo, mini } from "../graficos.js";
import { calcularPulso, calcularNotas, notaDelPeriodo, textoPulso } from "../pulso.js";
import { periodoActual } from "../periodo.js";
import { todasLasSeries } from "../datos.js";
import { clasificar, contadores } from "../contadores.js";
import { info } from "../glosario.js";

export { climaDe } from "../clima.js";
import { climaDe } from "../clima.js";

/** Los 6 del inicio: los que elegiste (o los de fábrica), con 2 lugares para lo que se está moviendo si está activado. */
export function seisDelInicio(r) {
  const p = prefs();
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const dinamicos = p.dinamicos !== false;
  const base = p.fijados || r.favoritos;
  const fijos = base.slice(0, dinamicos ? 4 : 6).map((id) => visibles.find((i) => i.id === id)).filter(Boolean);
  const extra = [];
  if (dinamicos) for (const d of r.destacados) {
    if (extra.length === 2) break;
    const ind = visibles.find((i) => i.id === d.indicador);
    if (ind && !fijos.includes(ind) && !extra.includes(ind)) extra.push(ind);
  }
  return { fijos, extra };
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tonoNota = (n) => (n == null ? "quieto" : n >= 5.5 ? "bueno" : n <= 4.5 ? "malo" : "neutro");

/* La escena se diseña en 390 × 560 y se escala al tamaño de cada pantalla. */


/** Hoja de abajo con todos los datos, por área. Se sube tocándola o arrastrándola. */
export function hojaDatos(r, visibles, series, conValle = false) {
  const areas = r.areas.map((a) => {
    const inds = visibles.filter((i) => i.area === a.id);
    if (!inds.length) return "";
    const tonos = inds.map((i) => entendimiento(i).tono), n = inds.length;
    const pb = (tonos.filter((t) => t === "bueno").length / n) * 100, pm = (tonos.filter((t) => t === "malo").length / n) * 100;
    const muestra = datoVisual(inds[0], series[inds[0].id] || []);
    return `<a class="h-area" href="#/area/${a.id}"><span class="h-forma">${forma(muestra, 44, 18)}</span><span class="n">${esc(a.nombre)}</span>
      <span class="h-prop"><i style="width:${pb}%;background:${css("--linea-bueno")}"></i><i style="width:${pm}%;background:${css("--linea-malo")}"></i></span><span class="cuenta">${n}</span></a>`;
  }).join("");
  const hoja = el("div", { class: `hoja-datos${conValle ? " con-valle" : ""}`, role: "region", "aria-label": "El país por áreas" });
  // Con el valle, la solapa cerrada es una tranquera flotante: al abrirla se entra al valle de las áreas
  hoja.innerHTML = `<button type="button" class="h-tirador" aria-expanded="false"><span class="asa"></span>
      ${conValle ? `<span class="h-tranquera"><svg viewBox="0 0 34 22" aria-hidden="true"><path d="M3 2v19M31 2v19" stroke-width="3"/><path d="M3 6h28M3 11h28M3 16h28M3 18 31 4" stroke-width="2"/></svg></span>` : ""}
      <span class="h-titulo"><b>El país por áreas</b> <span>${visibles.length} datos</span></span>
      ${conValle ? `<span class="h-chevron"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>` : ""}</button>
    ${conValle ? `<div class="h-valle" aria-label="El país por áreas"></div><nav class="h-accesos" aria-label="Otras formas de ver los datos"><a href="#/area/todos">${icono("lista").outerHTML}<span>Lista</span></a><a href="#/area/destacados">${icono("nota").outerHTML}<span>Destacados</span></a><a href="#/buscar">${icono("buscar").outerHTML}<span>Buscar</span></a></nav>` : ""}
    <div class="h-areas" ${conValle ? "hidden" : ""}>${areas}
      <a class="h-area extra" href="#/area/todos"><span class="h-forma"></span><span class="n">Todos en una lista</span><span></span><span class="cuenta">›</span></a>
      <a class="h-area extra" href="#/area/destacados"><span class="h-forma"></span><span class="n">Tus destacados ★</span><span></span><span class="cuenta">›</span></a>
      <a class="h-area extra" href="#/buscar"><span class="h-forma"></span><span class="n">Buscar en ~30.000 series oficiales</span><span></span><span class="cuenta">›</span></a></div>`;
  const boton = hoja.querySelector(".h-tirador");
  const alternar = (abrir = !hoja.classList.contains("abierta")) => {
    hoja.classList.toggle("abierta", abrir); boton.setAttribute("aria-expanded", String(abrir));
    document.body.classList.toggle("hoja-abierta", abrir); // lo de atrás queda desenfocado
    // Al abrirla, adentro está el valle de las áreas (se dibuja cuando ya tiene su tamaño)
    if (abrir && conValle) setTimeout(() => dibujarValleEn(hoja.querySelector(".h-valle"), r, [(document.getElementById("barra")?.offsetHeight || 60) + 56, 92]), 420);
  };
  boton.addEventListener("click", () => alternar());
  // Tocar afuera (el paisaje desenfocado) cierra la hoja
  const velo = el("div", { class: "velo-hoja", "aria-hidden": "true" });
  velo.addEventListener("click", () => alternar(false));
  hoja.prepend(velo);
  // Arrastrar hacia arriba o abajo
  let y0 = null;
  boton.addEventListener("pointerdown", (e) => { y0 = e.clientY; });
  boton.addEventListener("pointerup", (e) => { if (y0 != null && Math.abs(e.clientY - y0) > 30) alternar(e.clientY < y0); y0 = null; });
  return hoja;
}

let escenaActual = null;
window.addEventListener("resize", () => escenaActual?.caja.isConnected && dibujarEscena(escenaActual.caja, escenaActual.d));

/** Arma el paisaje según la forma de la pantalla (vertical en el celu, a lo ancho en la PC) y lo escala para que entre sin scroll. */
function dibujarEscena(caja, d) {
  const marco = caja.parentElement;
  // El dibujo va de arriba de todo (por detrás de la barra) hasta la hoja de abajo
  const barra = document.getElementById("barra")?.offsetHeight || 60;
  const asomaHoja = 66; // lo que ocupa abajo la tranquera de "El país por áreas"
  document.documentElement.style.setProperty("--alto-barra", `${barra}px`);
  const anchoDisp = marco?.clientWidth || innerWidth;
  // El marco ocupa toda la pantalla: la hoja de abajo se apoya sobre el mismo suelo (sin huecos en sus esquinas curvas)
  const altoTotal = Math.max(560, innerHeight);
  const altoUtil = altoTotal - barra - asomaHoja;
  marco.style.marginTop = `${-barra}px`;
  marco.style.height = `${altoTotal}px`;
  const L = disposicion(anchoDisp, altoUtil);
  const escala = Math.min(anchoDisp / L.W, altoUtil / L.H);
  const sobra = Math.max(0, (altoUtil / escala - L.H) / 2);
  // Lo que sobra a los costados, arriba (incluida la barra) y abajo se completa con cielo y suelo
  const margen = [Math.max(0, (anchoDisp / escala - L.W) / 2), barra / escala + sobra, sobra + asomaHoja / escala];
  caja.style.width = `${L.W + 2 * margen[0]}px`;
  caja.style.height = `${L.H + margen[1] + margen[2]}px`;
  caja.innerHTML = paisaje(d, L, margen);
  caja.style.zoom = String(escala);
  document.body.classList.toggle("escena-noche", d.real && d.noche === true);
  document.body.classList.toggle("escena-dia", d.real && d.noche === false);
  const hoja = document.querySelector(".hoja-datos");
  if (hoja && d.colorSuelo) hoja.style.setProperty("--color-suelo", d.colorSuelo);
  escenaActual = { caja, d };
}

export async function pantallaInicio(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);
  const { fijos, extra } = seisDelInicio(r);
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  // La rueda del plazo manda. "Por defecto" es como siempre: nota de gestión y balance de 30 días
  const per = periodoActual(), deFabrica = per.id === "def";
  const actual = deFabrica ? calcularNotas(calculo, visibles, prefs().pesos).at(-1) : notaDelPeriodo(calculo, visibles, prefs().pesos, per.meses);
  const dias = prefs().diasContador || 30, g30 = deFabrica ? clasificar(visibles, series, dias) : null;
  const tonos = visibles.map((i) => entendimiento(i).tono);
  const n = actual.nota;
  // Inflación acumulada en el plazo (los precios de hoy contra los de hace N meses)
  const inflS = (series.inflacion_mensual || []).slice(-(per.meses || 1));
  const inflAcum = per.meses > 1 && inflS.length ? (inflS.reduce((a, p) => a * (1 + p[1] / 100), 1) - 1) * 100 : null;
  const d = {
    nota: n == null ? "—" : numero(n, 1), tonoNota: tonoNota(n), gobierno: actual.nombre,
    pulso: recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
    plazo: deFabrica ? "" : per.corto, dias,
    buenos: g30 ? g30.bueno.length : tonos.filter((t) => t === "bueno").length, malos: g30 ? g30.malo.length : tonos.filter((t) => t === "malo").length, rojas: senalesRojas(r).length,
    inflAcum: inflAcum == null ? null : `${numero(inflAcum, inflAcum >= 100 ? 0 : 1)}%`, inflDesde: inflS.length < per.meses && inflS[0] ? inflS[0][0].slice(0, 4) : null,
    seis: [...fijos, ...extra].slice(0, 6).map((ind) => datoVisual(ind, series[ind.id] || [])),
  };
  // Los datos que el paisaje dibuja, cada uno en su lugar
  d.claves = Object.fromEntries(["inflacion_mensual", "riesgo_pais", "pobreza", "salario_real", "emae", "resultado_financiero"]
    .map((id) => visibles.find((i) => i.id === id)).filter(Boolean).map((ind) => [ind.id, datoVisual(ind, series[ind.id] || [])]));
  d.notaNum = n;
  // Clima del cielo: de los datos que se movieron en la última semana, qué parte mejoró (si se movieron muy pocos, 30 días)
  d.real = prefs().colores !== "app";
  d.clima = climaDe(visibles);
  const caja = el("div", { class: "escena" });
  const marco = el("div", { class: "marco-escena" }, caja);
  poner(contenedor, marco, hojaDatos(r, visibles, series, true), ruedaPeriodo());
  dibujarEscena(caja, d);
  // Mantener apretado un dato del paisaje abre sus opciones (destacar, fijar, contador…)
  caja.querySelectorAll('a[href^="#/indicador/"]').forEach((a) => {
    const ind = visibles.find((i) => a.getAttribute("href").endsWith(`/${i.id}`));
    let t = null;
    a.addEventListener("contextmenu", (e) => { e.preventDefault(); abrirMenu(ind); });
    a.addEventListener("pointerdown", () => { t = setTimeout(() => { t = "abierto"; abrirMenu(ind); }, 520); });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => a.addEventListener(ev, () => { if (t !== "abierto") clearTimeout(t); }));
    a.addEventListener("click", (e) => { if (t === "abierto") { e.preventDefault(); t = null; } });
  });
}

/* Pantallas de detalle que salen del inicio */
export async function pantallaPulso(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const ultimo = calculo.pulso.at(-1);
  let meses = 60;
  const lienzo = el("canvas", { role: "img", "aria-label": "Pulso del país" });
  const botones = el("div", { class: "segmentos" }, [12, 36, 60, 120].map((m) => el("button", { type: "button", "data-m": String(m), text: m < 12 ? `${m}m` : `${m / 12} ${m === 12 ? "año" : "años"}`,
    onclick: () => { meses = m; dibujar(); } })));
  const dibujar = () => {
    botones.querySelectorAll("button").forEach((b) => b.classList.toggle("activo", Number(b.dataset.m) === meses));
    lineaTiempo(lienzo, [{ nombre: "Pulso", puntos: recortar(calculo.pulso.map(([m, v]) => [m, v]), meses, 400), color: css("--pastel"), mejor: "sube", agua: true }], { unidad: "desvíos", decimales: 2 });
  };
  poner(contenedor,
    el("div", { class: "cabeza-dato" }, el("span", { class: "cd-valor", text: textoPulso(ultimo?.[1]) }),
      info("Para cada indicador guía (inflación, salario real, actividad, desempleo, pobreza, superávit, reservas, riesgo país, empleo privado, deuda, consumo e informalidad) se mide qué tan bueno es cada mes comparado con su propia historia desde 2016. La línea es el promedio. Puede esconder que unos mejoran mientras otros empeoran.")),
    el("p", { class: "sub", text: `${periodo(ultimo[0], "mensual")} · ${ultimo[2]} indicadores` }),
    el("section", { class: "grupo" }, botones, el("div", { class: "lienzo alto" }, lienzo)));
  dibujar();
}

export async function pantallaBalance(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const clima = climaDe(visibles);
  poner(contenedor, el("p", { class: "frase-grande", text: `${clima.texto[0].toUpperCase()}${clima.texto.slice(1)}.` }),
    el("p", { class: "sub" }, "El clima del inicio sale de: ", clima.detalle.map((x, i) => [i ? " · " : "", el("span", { class: `t-${x.tono}`, text: x.ind.nombre.replace(/ \(.*?\)/g, "") })]).flat(), ". Se cambian en Ajustes → Clima."),
    contadores(visibles, series));
}
