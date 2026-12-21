/* Noticiero Veleta: el canal de noticias de los datos, que trae el avión del inicio.
   - La programación (#/noticiero): La semana (domingos), El mes (día 1), El año (mediados de enero) y Último momento.
   - El programa (#/noticiero/semana|mes|anio|ultimo): una animación tipo video con locutor (la voz del teléfono), música
     y el mercado en un zócalo. Avanza sola; tocando a la derecha se adelanta, a la izquierda se vuelve, y manteniendo
     apretado se pausa.
   - Detrás del noticiero (#/noticiero/<programa>/detras): cada noticia ampliada y qué datos miró el programa.
   El guion lo escribe el robot (scripts/noticiero.py) con reglas fijas, sin IA: acá solo se reproduce. */
import { el, numero, poner, aviso, MESES } from "../util.js";
import { noticiero, todasLasSeries } from "../datos.js";
import { saludDelPais } from "../salud.js";
import { PAIS } from "../pais.js";
import { vineta } from "../vinetas.js";
import { avionSVG } from "./vuelo.js";
import { sonar, callar, efecto, musicaPrendida, guardarMusica } from "../musica.js";
import { decir, callarVoz, pausarVoz, seguirVoz, estaHablando, hayVoz, vozPrendida, guardarVoz } from "../voz.js";

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const f1 = (n) => n.toFixed(1);
const PROGRAMAS = ["semana", "mes", "anio"];
const NOMBRE = { semana: "La semana", mes: "El mes", anio: "El año", ultimo: "Último momento" };
const CUANDO = { semana: "Domingos", mes: "Día 1", anio: "Enero" };
const color = (t) => (t === "bueno" ? "var(--v-bueno)" : t === "malo" ? "var(--v-malo)" : "var(--v-neutro)");
const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const diaCorto = (f) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;
const sumarDias = (f, n) => { const d = new Date(`${f}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/* ---------- Qué hay al aire ---------- */

const completa = (e) => Boolean(e) && Array.isArray(e.secciones) && Array.isArray(e.zocalo) && Boolean(e.pronostico && e.cierre && e.miro);
/** La edición al aire de un programa; si la última salió mal, la de reserva. */
export const edicionDe = (n, programa) => { const p = n?.[programa]; return completa(p?.actual) ? p.actual : completa(p?.reserva) ? p.reserva : null; };
/** La placa de último momento que sigue en cartel (dura 48 horas). */
const placaDe = (n) => (n?.ultimo || []).find((p) => p.vence >= hoyIso()) || null;

const CLAVE = "noticiero-vistos";
const todosLosVistos = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}"); } catch { return {}; } };
const vistos = () => todosLosVistos()[PAIS.codigo] || {};
function marcarVisto(programa, id) {
  try { const t = todosLosVistos(); t[PAIS.codigo] = { ...t[PAIS.codigo], [programa]: id }; localStorage.setItem(CLAVE, JSON.stringify(t)); } catch { /* sin almacenamiento */ }
}
/** Una edición es "nueva" si no la viste y salió hace poco (una semana, 10 días el mes, un mes el año). */
function esNueva(programa, e) {
  if (!e || vistos()[programa] === e.id) return false;
  const salio = programa === "mes" ? sumarDias(e.hasta, 1) : e.hasta;
  return hoyIso() <= sumarDias(salio, { semana: 7, mes: 10, anio: 30 }[programa]);
}

/** Lo que anuncia el cartel del avión en el inicio: el último momento, una edición nueva o, si no hay nada nuevo,
    la salud del país. Devuelve { texto, href }. */
export function enCartel(n, salud) {
  const placa = placaDe(n);
  if (placa && vistos().ultimo !== placa.edicion) return { texto: `ÚLTIMO MOMENTO · ${placa.cartel}`, href: "#/noticiero/ultimo" };
  const nuevo = PROGRAMAS.find((p) => esNueva(p, edicionDe(n, p)));
  if (nuevo) return { texto: `NOTICIERO VELETA · ${NOMBRE[nuevo].toUpperCase()} · NUEVA EDICIÓN`, href: `#/noticiero/${nuevo}` };
  return { texto: salud != null ? `NOTICIERO VELETA · SALUD DEL PAÍS ${numero(salud, 1)}/10` : "NOTICIERO VELETA · TOCÁ", href: "#/noticiero" };
}

/* ---------- Los dibujos ---------- */

/** La veleta dorada del logo, que gira con el viento. */
function veletaSVG(ancho = 120) {
  return `<svg ${NS} viewBox="0 0 120 120" width="${ancho}" class="nt-veleta" aria-hidden="true">
    <path d="M60 46 V112" stroke="#8a5a1c" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="46" r="5" fill="#b8862b"/>
    <path d="M44 112 h32" stroke="#8a5a1c" stroke-width="4" stroke-linecap="round"/>
    <g class="nt-veleta-flecha"><path d="M22 34 H92" stroke="#e8b33a" stroke-width="5" stroke-linecap="round"/>
      <path d="M92 22 L112 34 L92 46 Z" fill="#f2c94c" stroke="#b8862b" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M22 34 L10 22 M22 34 L10 46 M30 34 L18 22 M30 34 L18 46" stroke="#e8b33a" stroke-width="4" stroke-linecap="round"/></g>
  </svg>`;
}

/** La línea del dato, que se dibuja sola, con el último punto marcado. */
function linea(puntos, tono) {
  if (!puntos || puntos.length < 3) return "";
  const W = 320, H = 92, p = 12, vs = puntos.map((q) => q[1]), lo = Math.min(...vs), hi = Math.max(...vs), rango = hi - lo || 1;
  const X = (i) => p + (i / (puntos.length - 1)) * (W - 2 * p), Y = (v) => H - p - ((v - lo) / rango) * (H - 2 * p - 8);
  const d = puntos.map((q, i) => `${i ? "L" : "M"}${f1(X(i))} ${f1(Y(q[1]))}`).join(" "), n = puntos.length - 1;
  return `<svg ${NS} viewBox="0 0 ${W} ${H}" class="v-grafico nt-linea" aria-hidden="true">
    <path d="M${p} ${H - p} H${W - p}" stroke="var(--v-pista)" stroke-width="1"/>
    <path class="v-linea" d="${d}" fill="none" stroke="var(--v-tinta-2)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>
    <circle class="v-punto" cx="${f1(X(n))}" cy="${f1(Y(puntos[n][1]))}" r="6" fill="${color(tono)}" stroke="#fff" stroke-width="2.5"/>
    <text x="${p}" y="${H - 1}" class="v-eje">${puntos[0][0].slice(0, 4)}</text><text x="${W - p}" y="${H - 1}" text-anchor="end" class="v-eje">${puntos[n][0].slice(0, 4)}</text>
  </svg>`;
}

/** El cielo del pronóstico: sol si se espera que la inflación baje, nube si se espera que suba, las dos si sigue igual. */
function cieloSVG(rumbo) {
  const sol = `<g class="nt-sol"><circle cx="60" cy="52" r="22" fill="#f2c94c" stroke="#e0a526" stroke-width="2"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M60 20 V10" stroke="#e8b33a" stroke-width="4" stroke-linecap="round" transform="rotate(${a} 60 52)"/>`).join("")}</g>`;
  const nube = (x, y, gris) => `<g class="nt-nube" transform="translate(${x} ${y})"><path d="M10 34 q-12 0 -12 -11 q0 -11 13 -11 q4 -13 19 -13 q15 0 18 13 q14 -1 14 11 q0 11 -12 11 z" fill="${gris ? "#9aa5b1" : "#fff"}" stroke="${gris ? "#7d8894" : "#d3dde6"}" stroke-width="2"/></g>`;
  const gotas = `<g class="nt-gotas">${[30, 50, 70].map((x, i) => `<path d="M${x} 78 l-4 12" stroke="#5aa9e6" stroke-width="4" stroke-linecap="round" style="--i:${i}"/>`).join("")}</g>`;
  return `<svg ${NS} viewBox="0 0 120 104" width="130" class="nt-cielo" aria-hidden="true">${rumbo === "suba" ? nube(26, 30, true) + gotas : rumbo === "baje" ? sol : sol + nube(40, 44, false)}</svg>`;
}

/* ---------- El guion: una escena por cosa que se cuenta ---------- */

/** La cifra grande: el número, y la unidad más chica al lado ("104,1" + "miles de millones de US$"). */
function cifra(texto, tono) {
  const [, num, resto] = texto.match(/^([+−-]?[\d.,]+%?)\s*(.*)$/) || [null, texto, ""];
  return `<p class="nt-cifra" style="color:${color(tono)}"><b>${num}</b>${resto ? `<small>${resto}</small>` : ""}</p>`;
}

/* Lo que da sensación de video: nubes que pasan por detrás, el suelo del valle, rayos que giran y una cámara que se acerca. */
const nubes = (k = 0) => `<div class="nt-nubes" aria-hidden="true">${[0, 1, 2].map((i) => `<svg ${NS} viewBox="0 0 80 40" class="nt-nube-f" style="--i:${i};--k:${k}"><path d="M14 36 q-13 0 -13 -11 q0 -11 13 -11 q4 -13 20 -13 q16 0 19 13 q15 -1 15 11 q0 11 -13 11 z" fill="#fff"/></svg>`).join("")}</div>`;
const RAYOS = '<div class="nt-rayos" aria-hidden="true"></div>';
const SUELO = `<svg ${NS} viewBox="0 0 400 90" preserveAspectRatio="none" class="nt-suelo" aria-hidden="true"><path d="M0 58 Q90 8 200 42 T400 28 V90 H0 Z" fill="#9cc98a"/><path d="M0 74 Q120 38 240 64 T400 54 V90 H0 Z" fill="#74ad66"/></svg>`;
const BANDA = { records: "#f2c94c", pais: "#1f2a33", mercado: "#2c5f7c", urgente: "#c8372d" };

/** Una noticia, como en la tele: el dibujo llena la pantalla (la cámara se le acerca) y abajo sube el zócalo con el
    titular, la cifra, el gráfico y por qué es noticia. */
function escenaNoticia(n, seccion, puesto, total) {
  return {
    clase: `nt-noticia nt-de-${seccion.id}`, base: 6500, banda: BANDA[seccion.id], sonido: seccion.id === "urgente" ? "urgente" : "barrido",
    voz: `${seccion.primera ? `${seccion.voz} ` : ""}${n.voz}`, fondo: nubes(puesto),
    html: `<div class="nt-escenario"><p class="nt-seccion nt-${seccion.id}"><span>${seccion.titulo}</span>${total > 1 ? `<i>${puesto}/${total}</i>` : ""}</p>
        <div class="nt-camara"><div class="v-vineta">${vineta(n, n.sube, n.tono)}</div></div>${SUELO}</div>
      <div class="nt-tercio" style="--tono:${color(n.tono)}">
        <h2 class="nt-titular">${n.titular}</h2>
        <div class="nt-tercio-fila">${cifra(n.cifra, n.tono)}${linea(n.puntos, n.tono)}</div>
        <p class="nt-bajada">${n.bajada}${n.estimada ? " · fecha estimada" : ""}</p>
        ${n.hechos.length ? `<p class="nt-chips">${n.hechos.slice(0, 2).map((h, i) => `<span style="--i:${i}">${h.chip}</span>`).join("")}</p>` : ""}
        ${n.significado ? `<p class="nt-significado">${n.significado}</p>` : ""}
      </div>`,
  };
}

function guionDe(e, salud) {
  const escenas = [{
    clase: "nt-apertura", base: 5400, voz: `${e.apertura_voz} ${e.balance}`, sonido: "cortina", banda: "#f2c94c", fondo: RAYOS + nubes(0),
    html: `<div class="v-avion">${avionSVG(`${PAIS.nombre.toUpperCase()} · ${e.titulo.toUpperCase()}`, 320)}</div>
      <div class="nt-veleta-sube">${veletaSVG(132)}</div>
      <p class="nt-sello"><span>Noticiero</span><b>Veleta</b></p>
      <p class="nt-programa"><span>${e.titulo}</span></p><p class="nt-periodo">${e.periodo}</p><p class="nt-balance">${e.balance}</p>`,
  }];
  if (salud) {
    escenas.push({
      clase: "nt-salud", base: 5600, voz: `Salud del país: ${numero(salud.nota, 1)} sobre 10.`, sonido: "barrido", fondo: RAYOS + nubes(1),
      html: `<p class="nt-seccion"><span>La salud del país</span></p><div class="nt-camara"><p class="v-nota" data-hasta="${f1(salud.nota)}">0</p></div><p class="v-sobre">de 10</p>
        <p class="v-palabra" style="color:${color(salud.nota >= 5.8 ? "bueno" : salud.nota <= 4.2 ? "malo" : "neutro")}">${salud.palabra.texto}</p>`,
      como: `Una nota de 0 a 10 con ${salud.lecturas.length} datos. De cada uno se mira dónde está hoy contra toda su historia desde 2016 (la mitad de la nota) y cuánto se movió en 3 meses y en 3 años comparado con lo que suele moverse (un cuarto cada uno). Pesan más los que tocan la vida diaria.`,
    });
  }
  const total = e.secciones.reduce((a, s) => a + s.noticias.length, 0);
  let puesto = 0;
  for (const s of e.secciones) s.noticias.forEach((n, i) => escenas.push(escenaNoticia(n, { ...s, primera: i === 0 }, ++puesto, total)));
  const p = e.pronostico;
  if (p.espera || p.vienen.length) {
    escenas.push({
      clase: "nt-pronostico", base: 6800, voz: `El pronóstico. ${p.voz}`, sonido: "barrido", banda: "#6f55d6", fondo: nubes(2),
      html: `<p class="nt-seccion nt-pron"><span>El pronóstico</span></p><div class="nt-camara">${cieloSVG(p.espera?.rumbo)}</div>
        ${p.espera ? `<div class="nt-espera">${p.espera.hoy != null ? `<p><small>Inflación hoy</small><b>${numero(p.espera.hoy, 1)}%</b></p><span aria-hidden="true">→</span>` : ""}
          <p><small>Esperada en 12 meses</small><b>${numero(p.espera.esperada, 1)}%</b></p></div>` : ""}
        ${p.vienen.length ? `<p class="v-antetitulo nt-viene">Lo que viene</p><ul class="v-proximos">${p.vienen.slice(0, 3).map((v, i) => `<li style="--i:${i}"><b>${diaCorto(v.fecha)}</b>${v.nombre}${v.oficial ? "" : " ≈"}</li>`).join("")}</ul>` : ""}`,
      como: "Lo que se espera sale de la encuesta a economistas que publica el banco central. Las fechas con ≈ son estimadas con el ritmo de cada fuente; las demás son oficiales.",
    });
  }
  return escenas;
}

function escenaCierre(programa, e) {
  const fuentes = e.cierre.fuentes || [];
  return {
    clase: "nt-cierre", base: 4000, voz: e.cierre.voz, sonido: "cierre", banda: "#f2c94c", fondo: RAYOS + nubes(3),
    html: `<div class="v-avion v-avion-sale">${avionSVG("TE ENTERASTE POR VELETA", 320)}</div>
      <img class="nt-logo" src="iconos/icono-192.png" alt="" width="96" height="96">
      <p class="nt-enteraste">Te enteraste por <b>Veleta</b></p>
      <div class="v-botones">${programa === "ultimo" ? "" : `<a href="#/noticiero/${programa}/detras" class="v-boton">Detrás del noticiero</a>`}
        <button type="button" class="v-boton suave" data-hacer="repetir">Ver de nuevo</button>
        <a href="#/noticiero" class="v-boton suave">Programación</a>
        <button type="button" class="v-boton suave" data-hacer="compartir">↗ Compartir</button></div>
      ${fuentes.length ? `<p class="nt-creditos">Datos: ${fuentes.join(" · ")}</p>` : ""}`,
  };
}

/** Una placa de último momento se reproduce como un programa cortito: la noticia y el cierre. */
function edicionDeUnaPlaca(placa) {
  return { id: placa.edicion, titulo: NOMBRE.ultimo, periodo: diaCorto(placa.salio), balance: placa.cartel, buenas: Number(placa.tono === "bueno"), malas: Number(placa.tono === "malo"),
    zocalo: [], cierre: { voz: "Te enteraste por Veleta.", fuentes: placa.fuente ? [placa.fuente] : [] } };
}

/* ---------- El programa ---------- */

/** Cuánto tarda el locutor en decir una escena, más o menos (para la barra de arriba y como tope si la voz no avisa). */
const decirla = (escena) => 1200 + escena.voz.length * 68;

async function reproducir(contenedor, r, n, programa) {
  const placa = programa === "ultimo" ? placaDe(n) : null;
  const e = placa ? edicionDeUnaPlaca(placa) : edicionDe(n, programa);
  if (!e) { poner(contenedor, sinPrograma(programa, n)); return; }
  let salud = null;
  if (programa === "semana") { // la nota de salud abre La semana (se calcula con los datos de hoy)
    try { const visibles = r.indicadores.filter((i) => !i.solo_comparacion); salud = saludDelPais(r, await todasLasSeries(visibles)); } catch { /* sin nota */ }
  }
  const guion = placa
    ? [{ ...escenaNoticia(placa, { id: "urgente", titulo: "Último momento", voz: "Último momento.", primera: true }, 1, 1), base: 7000 }]
    : guionDe(e, salud);
  guion.push(escenaCierre(programa, e));
  marcarVisto(programa, e.id);

  const escenas = guion.map((g) => {
    const s = el("section", { class: `v-escena ${g.clase}` });
    if (g.banda) s.style.setProperty("--banda", g.banda);
    s.innerHTML = `${g.fondo || ""}<div class="v-cuerpo">${g.html}</div>${g.como ? `<details class="v-como"><summary>cómo se calculó</summary><p>${g.como}</p></details>` : ""}`;
    return s;
  });
  const barras = el("div", { class: "v-barras" }, escenas.map(() => el("i", {}, el("b"))));
  const marca = el("p", { class: "nt-marca" }, el("img", { src: "iconos/icono-192.png", alt: "", width: "22", height: "22" }), "Noticiero Veleta");
  const cinta = e.zocalo.map((z) => `<span><b>${z.nombre}</b> ${z.valor}${z.cambio ? ` <em style="color:${z.tono === "bueno" ? "#7fe0a6" : z.tono === "malo" ? "#ff9d7d" : "#cfd6dd"}">${z.cambio}</em>` : ""}</span>`).join("");
  const zocalo = e.zocalo.length ? el("div", { class: "nt-zocalo", "aria-hidden": "true" }) : null;
  if (zocalo) zocalo.innerHTML = `<b class="nt-zocalo-rotulo">Mercados</b><div class="nt-cinta"><div class="nt-corre" style="--seg:${Math.max(14, e.zocalo.length * 5)}s">${cinta}${cinta}</div></div>`;

  // Sonido: la música con el ánimo de las noticias (más bajita si hay locutor) y la voz del teléfono
  const animo = e.buenas > e.malas ? "bueno" : e.malas > e.buenas ? "malo" : "neutro";
  const musicar = () => { if (musicaPrendida()) sonar(animo, hayVoz() && vozPrendida() ? 0.22 : 0.55); else callar(); };
  const botonMusica = el("button", { type: "button", class: "v-musica", "aria-label": "Música" }, musicaPrendida() ? "♪" : "♪̸");
  const botonVoz = hayVoz() ? el("button", { type: "button", class: "v-musica nt-voz", "aria-label": "Locutor", "aria-pressed": String(vozPrendida()) }, "🗣") : null;
  const cerrar = el("button", { type: "button", class: "v-cerrar", "aria-label": "Cerrar" }, "×");
  const raiz = el("div", { class: `vuelo-historia noticiero${programa === "ultimo" ? " nt-urgente" : ""}`, role: "dialog", "aria-label": `Noticiero Veleta: ${e.titulo}` },
    barras, marca, botonVoz, botonMusica, cerrar, ...escenas, zocalo);
  contenedor.append(raiz);
  document.body.classList.add("con-historia");
  // la música de fondo entra cuando termina la cortina de apertura (si no hay apertura, enseguida)
  setTimeout(() => { if (raiz.isConnected) musicar(); }, placa || !musicaPrendida() ? 0 : 2300);

  let actual = -1, reloj = null, vence = 0, restante = 0, pausada = false, vozLista = false;
  const apagar = () => { clearTimeout(reloj); callarVoz(); callar(); document.body.classList.remove("con-historia"); };
  const salir = () => { apagar(); if (history.length > 1) history.back(); else location.hash = "#/"; };
  // En cuánto pasa a la escena siguiente (la última, el cierre, se queda)
  const avanzarEn = (ms) => { clearTimeout(reloj); vence = performance.now() + ms; if (actual < guion.length - 1) reloj = setTimeout(() => ir(actual + 1), ms); };
  // Al cambiar de escena, la que sale queda un instante debajo y la nueva la tapa con un barrido (el corte de la tele)
  let saliente = null, relojSalida = null;
  const soltarSaliente = () => { clearTimeout(relojSalida); saliente?.classList.remove("activa", "saliendo"); saliente = null; };
  const ir = (i) => {
    if (!raiz.isConnected) { apagar(); return; }
    const previa = actual;
    actual = Math.max(0, Math.min(guion.length - 1, i));
    soltarSaliente();
    const g = guion[actual], conVoz = hayVoz() && vozPrendida(), dur = conVoz ? Math.max(g.base, decirla(g)) : g.base, empezo = performance.now();
    escenas.forEach((s, k) => { if (k !== actual && k !== previa) s.classList.remove("activa"); s.querySelector("details")?.removeAttribute("open"); });
    if (previa >= 0 && previa !== actual) { saliente = escenas[previa]; saliente.classList.add("saliendo"); relojSalida = setTimeout(soltarSaliente, 700); }
    [...barras.children].forEach((b, k) => { b.className = k < actual ? "llena" : k === actual ? "corre" : ""; });
    barras.children[actual].style.setProperty("--dur", `${dur}ms`);
    const s = escenas[actual]; s.classList.remove("activa"); void s.offsetWidth; s.classList.add("activa"); // reinicia sus animaciones
    raiz.classList.toggle("en-cierre", actual === guion.length - 1);
    contar(s);
    if (musicaPrendida()) efecto(g.sonido);
    pausada = false; vozLista = false; raiz.classList.remove("pausada");
    // Con locutor, la escena dura lo que tarda en decirla (y nunca menos de 3 segundos); si no puede hablar, lo que lleva leerla
    const alTerminar = (bien) => {
      vozLista = true;
      if (!pausada) avanzarEn(bien ? Math.max(700, 3000 - (performance.now() - empezo)) : g.base);
    };
    avanzarEn(g.base);
    // (si el navegador rechaza la voz en el acto, alTerminar ya corrió y manda ese tiempo: no se pisa con la espera larga)
    if (decir(g.voz, alTerminar) && !vozLista) avanzarEn(decirla(g) * 2 + 5000);
  };
  const pausar = () => { if (pausada) return; pausada = true; clearTimeout(reloj); restante = vence - performance.now(); pausarVoz(); raiz.classList.add("pausada"); };
  const seguir = () => {
    if (!pausada) return;
    pausada = false; raiz.classList.remove("pausada"); seguirVoz();
    avanzarEn(vozLista ? 700 : estaHablando() ? decirla(guion[actual]) * 2 + 5000 : Math.max(300, restante));
  };

  // Tocar: derecha adelanta, izquierda vuelve; mantener apretado pausa
  let abajo = 0;
  raiz.addEventListener("pointerdown", (ev) => { if (ev.target.closest("a, button, details")) return; abajo = performance.now(); pausar(); });
  raiz.addEventListener("pointerup", (ev) => {
    if (ev.target.closest("a, button, details") || !abajo) return;
    const largo = performance.now() - abajo; abajo = 0;
    if (largo > 350) { seguir(); return; }
    ir(ev.clientX < innerWidth / 3 ? actual - 1 : actual + 1);
  });
  raiz.addEventListener("toggle", (ev) => { if (ev.target.open) pausar(); else seguir(); }, true);
  raiz.addEventListener("click", async (ev) => {
    const hacer = ev.target.closest("[data-hacer]")?.dataset.hacer;
    if (hacer === "repetir") { musicar(); ir(0); }
    if (hacer === "compartir") {
      const url = `${location.origin}${location.pathname}?pais=${PAIS.codigo}#/noticiero/${programa}`, texto = `${e.titulo} en el Noticiero Veleta: ${e.balance}`;
      if (navigator.share) { try { await navigator.share({ title: "Noticiero Veleta", text: texto, url }); } catch { /* lo cancelaste */ } return; }
      try { await navigator.clipboard.writeText(`${texto} ${url}`); aviso("Link copiado"); } catch { aviso(url); }
    }
  });
  botonMusica.addEventListener("click", () => { const si = !musicaPrendida(); guardarMusica(si); botonMusica.textContent = si ? "♪" : "♪̸"; musicar(); });
  botonVoz?.addEventListener("click", () => { const si = !vozPrendida(); guardarVoz(si); botonVoz.setAttribute("aria-pressed", String(si)); musicar(); ir(actual); });
  cerrar.addEventListener("click", salir);
  addEventListener("hashchange", function alSalir() { apagar(); removeEventListener("hashchange", alSalir); });
  addEventListener("keydown", function teclas(ev) {
    if (!raiz.isConnected) { removeEventListener("keydown", teclas); return; }
    if (ev.key === "Escape") salir(); else if (ev.key === "ArrowRight") ir(actual + 1); else if (ev.key === "ArrowLeft") ir(actual - 1);
  });
  ir(0);
}

/** Los números grandes cuentan hasta su valor. */
function contar(escena) {
  for (const nodo of escena.querySelectorAll("[data-hasta]")) {
    const hasta = Number(nodo.dataset.hasta), t0 = performance.now(), dur = 1300;
    const paso = (t) => { const k = Math.min(1, (t - t0) / dur); nodo.textContent = numero(hasta * (1 - (1 - k) ** 3), 1); if (k < 1 && nodo.isConnected) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
}

function sinPrograma(programa, n) {
  const texto = programa === "ultimo" ? "No hay un último momento en cartel: aparece el día que sale un dato importante y dura 48 horas."
    : programa === "anio" && n?.anio?.proxima ? n.anio.proxima : "Este programa todavía no tiene una edición al aire.";
  return el("div", { class: "nt-vacio" }, el("p", { text: texto }), el("a", { class: "boton-enlace", href: "#/noticiero" }, "Ver la programación"));
}

/* ---------- La programación ---------- */

/** Un televisor con la veleta de antena: en la pantalla, lo que está al aire. */
function televisor(titulo, sub, href, urgente) {
  const a = el("a", { class: `nt-tele${urgente ? " urgente" : ""}`, href, "aria-label": `Ver ${titulo}` });
  a.innerHTML = `<span class="nt-antena">${veletaSVG(74)}</span>
    <span class="nt-pantalla"><i>${urgente ? "Último momento" : "Al aire"}</i><b>${titulo}</b><small>${sub}</small><span class="nt-play" aria-hidden="true">▶</span></span>
    <span class="nt-pie-tele" aria-hidden="true"><i></i><i></i><i></i></span>`;
  return a;
}

function programacion(contenedor, n) {
  const placa = placaDe(n), ediciones = Object.fromEntries(PROGRAMAS.map((p) => [p, edicionDe(n, p)]));
  const destacado = placa && vistos().ultimo !== placa.edicion ? "ultimo" : PROGRAMAS.find((p) => esNueva(p, ediciones[p])) || PROGRAMAS.find((p) => ediciones[p]);
  const fila = (p) => {
    const e = ediciones[p], nueva = esNueva(p, e);
    const cuerpo = [el("span", { class: "nt-cuando", text: CUANDO[p] }),
      el("span", { class: "nt-fila-txt" }, el("b", {}, NOMBRE[p], nueva ? el("em", { text: "nueva" }) : null),
        el("small", { text: e ? `${e.periodo[0].toUpperCase()}${e.periodo.slice(1)} · ${e.balance}` : p === "anio" ? n.anio?.proxima || "" : "Todavía no hay una edición." }),
        p === "anio" && e && n.anio?.proxima ? el("small", { class: "nt-proxima", text: n.anio.proxima }) : null),
      e ? el("span", { class: "nt-ver", "aria-hidden": "true", text: "▶" }) : null];
    return e ? el("a", { class: "nt-fila", href: `#/noticiero/${p}` }, ...cuerpo) : el("div", { class: "nt-fila sin" }, ...cuerpo);
  };
  const e = destacado && destacado !== "ultimo" ? ediciones[destacado] : null;
  poner(contenedor, el("article", { class: "nt-canal" },
    el("header", { class: "nt-canal-cabeza" }, el("span", { class: "nt-canal-marca", text: "Te enteraste por Veleta" }), el("h2", { text: "Noticiero Veleta" })),
    destacado === "ultimo" ? televisor(placa.cartel, `Salió el ${diaCorto(placa.salio)}`, "#/noticiero/ultimo", true)
      : e ? televisor(NOMBRE[destacado], e.periodo, `#/noticiero/${destacado}`, false) : null,
    el("h3", { class: "nt-grilla-titulo", text: "Programación" }),
    el("div", { class: "nt-grilla" }, PROGRAMAS.map(fila),
      placa ? el("a", { class: "nt-fila urgente", href: "#/noticiero/ultimo" }, el("span", { class: "nt-cuando", text: "Ahora" }),
        el("span", { class: "nt-fila-txt" }, el("b", { text: NOMBRE.ultimo }), el("small", { text: `${placa.titular}: ${placa.cifra}` })), el("span", { class: "nt-ver", "aria-hidden": "true", text: "▶" })) : null),
    el("p", { class: "nt-canal-pie", text: "Cada programa cuenta solo lo que de verdad se movió. Lo arma un robot con reglas fijas, sin inteligencia artificial y sin opinar. Con locutor: subí el volumen." }),
    el("div", { class: "nt-detras-links" }, PROGRAMAS.filter((p) => ediciones[p]).map((p) => el("a", { href: `#/noticiero/${p}/detras`, text: `Detrás ${NOMBRE[p].toLowerCase().replace(/^el /, "del ").replace(/^la /, "de la ")}` })))));
}

/* ---------- Detrás del noticiero ---------- */

function detras(contenedor, n, programa) {
  const e = edicionDe(n, programa);
  if (!e) { poner(contenedor, sinPrograma(programa, n)); return; }
  const parrafo = (rotulo, texto) => (texto ? el("p", { class: "nt-d-parrafo" }, el("b", { text: `${rotulo} ` }), texto) : null);
  const nota = (x, seccion) => el("section", { class: `nt-d-noticia ${x.tono}` },
    el("p", { class: "nt-d-seccion", text: `${seccion.titulo} · ${x.tono === "bueno" ? "buena noticia" : x.tono === "malo" ? "mala noticia" : "ni buena ni mala por sí sola"}` }),
    el("h3", {}, x.titular, el("span", { text: ` ${x.cifra}` })),
    el("p", { class: "nt-d-bajada", text: `${x.bajada}.${x.estimada ? " (La fecha en que salió es estimada.)" : ""}` }),
    x.hechos.length ? el("ul", { class: "nt-d-hechos" }, x.hechos.map((h) => el("li", { text: h.texto }))) : null,
    parrafo("Qué es.", x.que_es), parrafo("Cómo leerlo.", [x.significado, x.que_mide].filter(Boolean).join(" ")), parrafo("Ojo.", x.ojo),
    seccion.id === "mercado" ? el("p", { class: "nt-d-aclara", text: "Pasó en el mismo período que las otras noticias. Eso no quiere decir que una cosa haya causado la otra." }) : null,
    el("p", { class: "nt-d-fuente" }, x.fuente ? `Fuente: ${x.fuente}. ` : "", el("a", { href: `#/indicador/${x.id}`, text: "Ver el dato completo" })));
  const lista = (items) => el("ul", { class: "nt-d-lista" }, items.map((i) => el("li", {}, el("b", { text: i.nombre }), ` — ${i.motivo}`)));
  const m = e.miro, L = n.lista || {};
  poner(contenedor, el("article", { class: "nt-detras" },
    el("header", {}, el("span", { class: "nt-canal-marca", text: "Detrás del noticiero" }), el("h2", { text: e.titulo }),
      el("p", { class: "nt-d-periodo", text: `${e.periodo[0].toUpperCase()}${e.periodo.slice(1)} · ${e.balance}` })),
    el("a", { class: "boton-enlace", href: `#/noticiero/${programa}` }, "▶ Ver el programa"),
    e.aviso ? el("p", { class: "nt-d-aclara", text: e.aviso }) : null,
    ...e.secciones.flatMap((s) => s.noticias.map((x) => nota(x, s))),
    el("section", { class: "nt-d-miro" }, el("h3", { text: "Qué miró el noticiero" }),
      el("p", { text: "Un dato es noticia si importa (está en la lista de primera o de segunda) y además pasó algo: se movió más de lo que suele moverse, hizo un récord, cruzó un número redondo o encadenó una racha." }),
      m.entraron.length ? el("h4", { text: "Entraron" }) : null, m.entraron.length ? lista(m.entraron) : null,
      m.no.length ? el("h4", { text: "Se miraron y no entraron" }) : null, m.no.length ? lista(m.no) : null,
      m.sin_dato ? el("p", { class: "nt-d-aclara", text: `Otros ${m.sin_dato} datos no tuvieron nada nuevo en este período.` }) : null,
      el("details", { class: "nt-d-criterio" }, el("summary", { text: "La lista completa" }),
        parrafo("De primera (son noticia si se mueven más de lo habitual):", (L.primera || []).join(", ") + "."),
        parrafo("De segunda (solo si pasa algo fuerte):", (L.segunda || []).join(", ") + "."),
        parrafo("Fuera del noticiero (siguen en la app, nunca son titular):", (L.fuera || []).join(", ") + ".")))));
}

export async function pantallaNoticiero(contenedor, r) {
  const [, , programa, extra] = location.hash.slice(1).split("/");
  const n = await noticiero();
  if (!n) { poner(contenedor, el("div", { class: "nt-vacio" }, el("p", { text: "El noticiero no llegó. Revisá la conexión y probá de nuevo." }))); return; }
  if (!programa) programacion(contenedor, n);
  else if (!NOMBRE[programa]) { location.replace("#/noticiero"); }
  else if (extra === "detras" && programa !== "ultimo") detras(contenedor, n, programa);
  else await reproducir(contenedor, r, n, programa);
}
