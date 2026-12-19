/* Inicio: todo lo importante en una pantalla, sin bajar. De acá se desprende el resto de la app. */
import { el, numero, prefs, RANGOS, css, periodo, recortar, poner } from "../util.js";
import { registrarFavoritosBase, entendimiento, abrirMenu } from "../tarjetas.js";
import { datoVisual, forma, trazo, colorTono } from "../formas.js";
import { senalesRojas } from "./alertas.js";
import { lineaTiempo, mini } from "../graficos.js";
import { calcularPulso, calcularNotas, textoPulso } from "../pulso.js";
import { todasLasSeries } from "../datos.js";
import { clasificar, contadores } from "../contadores.js";
import { info } from "../glosario.js";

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
const ANCHO = 390, ALTO = 560;

function etiqueta(x, lado, y) {
  return `<a class="e-etq ${lado}" href="#/indicador/${x.id}" style="top:${y}px">
    <span class="e-forma">${forma(x)}</span>
    <span class="n">${esc(x.nombre)}</span>
    <span class="v">${x.valor}<small> ${esc(x.unidadCorta)}</small></span>
    <span class="c t-${x.tono}">${x.simbolo} ${esc(x.cambio)}</span></a>`;
}

function escena(d) {
  const cx = ANCHO / 2, cy = 212, r = 56, filas = [cy - 134, cy, cy + 134];
  const punto = (ang, rr) => [cx + rr * Math.sin(ang), cy - rr * Math.cos(ang)];
  let gajos = "", etiquetas = "";
  d.seis.forEach((x, i) => {
    const paso = 360 / d.seis.length;
    const a0 = (i * paso + 3) * Math.PI / 180, a1 = ((i + 1) * paso - 3) * Math.PI / 180;
    const [x0, y0] = punto(a0, r), [x1, y1] = punto(a1, r);
    gajos += `<a href="#/indicador/${x.id}" aria-label="${esc(x.nombre)}"><path class="gajo" d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${colorTono(x.tono)}" stroke-width="18"/></a>`;
    const der = i < 3;
    etiquetas += etiqueta(x, der ? "der" : "izq", der ? filas[i] : filas[5 - i]);
  });
  // Pulso: el pasado llega a "hoy" y desde ahí se abre el abanico del futuro (incierto: no es un pronóstico)
  const H = 120, hoyX = 262;
  const t = trazo(d.pulso.map((p) => p[1]), "sube", 14, hoyX, 30, 92, 2.4);
  const [hx, hy] = t.ultimo;
  const lila = css("--pastel");
  const linea = `<svg viewBox="0 0 ${ANCHO} ${H}" width="${ANCHO}" height="${H}">
    <defs><linearGradient id="e-fut" x1="0" x2="1"><stop offset="0" stop-color="${lila}" stop-opacity=".45"/><stop offset="1" stop-color="${lila}" stop-opacity=".04"/></linearGradient></defs>
    <a href="#/pulso" aria-label="Pulso del país"><rect x="0" y="0" width="${hx}" height="${H}" fill="transparent"/>${t.svg}</a>
    <a href="#/s/futuro" aria-label="Futuro"><path d="M${hx} ${hy} L${ANCHO} ${hy - 44} L${ANCHO} ${hy + 44} Z" fill="url(#e-fut)"/>
      <path d="M${hx} ${hy} L${ANCHO} ${hy - 6}" stroke="${lila}" stroke-width="2" stroke-dasharray="3 5" fill="none"/>
      <text x="${hx + 30}" y="${hy - 26}" class="e-fut-txt">futuro ✦</text></a>
    <circle cx="${hx}" cy="${hy}" r="5" fill="${css("--fondo")}" stroke="${css("--tinta")}" stroke-width="2"/>
    <text x="${hx}" y="${hy + 20}" text-anchor="middle" class="e-hoy">hoy</text></svg>`;
  return `<p class="e-sobre">cómo viene el país</p>
    <svg class="e-rueda" viewBox="0 0 ${ANCHO} ${ALTO}" width="${ANCHO}" height="${ALTO}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${css("--superficie-2")}" stroke-width="8"/>${gajos}</svg>
    <a class="e-centro" href="#/s/analisis" style="top:${cy}px"><span class="v t-${d.tonoNota}">${d.nota}</span><small>nota · ${esc(d.gobierno)}</small><em>análisis ›</em></a>
    <a class="e-alerta" href="#/s/alertas" style="left:${cx}px;top:${cy - r - 44}px"><b>${d.rojas}</b><span>alertas</span></a>
    <span class="e-hilo" style="left:${cx - 1}px;top:${cy - r - 20}px"></span>
    ${etiquetas}
    <a class="e-balance" href="#/balance" style="top:${cy + 196}px">en ${d.dias} días <b class="t-bueno">↗ ${d.buenos}</b> mejoraron · <b class="t-malo">↘ ${d.malos}</b> empeoraron</a>
    <div class="e-linea" style="top:${cy + 224}px"><span class="e-linea-txt">pulso del país · <b>${esc(d.textoPulso)}</b></span>${linea}</div>`;
}

/** Hoja de abajo con todos los datos, por área. Se sube tocándola o arrastrándola. */
function hojaDatos(r, visibles, series) {
  const areas = r.areas.map((a) => {
    const inds = visibles.filter((i) => i.area === a.id);
    if (!inds.length) return "";
    const tonos = inds.map((i) => entendimiento(i).tono), n = inds.length;
    const pb = (tonos.filter((t) => t === "bueno").length / n) * 100, pm = (tonos.filter((t) => t === "malo").length / n) * 100;
    const muestra = datoVisual(inds[0], series[inds[0].id] || []);
    return `<a class="h-area" href="#/area/${a.id}"><span class="h-forma">${forma(muestra, 44, 18)}</span><span class="n">${esc(a.nombre)}</span>
      <span class="h-prop"><i style="width:${pb}%;background:${css("--linea-bueno")}"></i><i style="width:${pm}%;background:${css("--linea-malo")}"></i></span><span class="cuenta">${n}</span></a>`;
  }).join("");
  const hoja = el("div", { class: "hoja-datos", role: "region", "aria-label": "Todos los datos" });
  hoja.innerHTML = `<button type="button" class="h-tirador" aria-expanded="false"><span class="asa"></span>
      <span class="h-titulo"><b>Todos los datos</b> <span>${visibles.length} · ${r.areas.length} áreas</span></span></button>
    <div class="h-areas">${areas}
      <a class="h-area extra" href="#/area/todos"><span class="h-forma"></span><span class="n">Todos en una lista</span><span></span><span class="cuenta">›</span></a>
      <a class="h-area extra" href="#/area/destacados"><span class="h-forma"></span><span class="n">Tus destacados ★</span><span></span><span class="cuenta">›</span></a>
      <a class="h-area extra" href="#/buscar"><span class="h-forma"></span><span class="n">Buscar en ~30.000 series oficiales</span><span></span><span class="cuenta">›</span></a></div>`;
  const boton = hoja.querySelector(".h-tirador");
  const alternar = (abrir = !hoja.classList.contains("abierta")) => { hoja.classList.toggle("abierta", abrir); boton.setAttribute("aria-expanded", String(abrir)); };
  boton.addEventListener("click", () => alternar());
  // Arrastrar hacia arriba o abajo
  let y0 = null;
  boton.addEventListener("pointerdown", (e) => { y0 = e.clientY; });
  boton.addEventListener("pointerup", (e) => { if (y0 != null && Math.abs(e.clientY - y0) > 30) alternar(e.clientY < y0); y0 = null; });
  return hoja;
}

let cajaActual = null;
window.addEventListener("resize", () => cajaActual?.isConnected && ajustarEscala(cajaActual));

/** Escala la escena para que entre entera, sin scroll, en cualquier pantalla. */
function ajustarEscala(caja) {
  const disponibleAlto = innerHeight - 64 - 96;
  const escala = Math.max(0.72, Math.min(1.45, (Math.min(innerWidth, 760) - 8) / ANCHO, disponibleAlto / ALTO));
  caja.style.zoom = String(escala);
}

export async function pantallaInicio(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);
  const { fijos, extra } = seisDelInicio(r);
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const notas = calcularNotas(calculo, visibles, prefs().pesos);
  const actual = notas.at(-1);
  const dias = prefs().diasContador || 30;
  const g = clasificar(visibles, series, dias);
  const n = actual.nota;
  const d = {
    nota: n == null ? "—" : numero(n, 1), tonoNota: tonoNota(n), gobierno: actual.nombre,
    pulso: recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
    dias, buenos: g.bueno.length, malos: g.malo.length, rojas: senalesRojas(r).length,
    seis: [...fijos, ...extra].slice(0, 6).map((ind) => datoVisual(ind, series[ind.id] || [])),
  };
  const caja = el("div", { class: "escena" });
  caja.innerHTML = escena(d);
  const marco = el("div", { class: "marco-escena" }, caja);
  poner(contenedor, marco, hojaDatos(r, visibles, series));
  ajustarEscala(caja);
  cajaActual = caja;
  // Mantener apretado una etiqueta abre sus opciones (destacar, fijar, contador…)
  caja.querySelectorAll(".e-etq").forEach((a) => {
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
  poner(contenedor, contadores(visibles, series));
}
