/* Inicio: todo lo importante en una pantalla, sin bajar. De acá se desprende el resto de la app. */
import { PAIS } from "../pais.js";
import { el, numero, prefs, RANGOS, css, periodo, recortar, poner, MESES } from "../util.js";
import { registrarFavoritosBase, entendimiento, abrirMenu } from "../tarjetas.js";
import { datoVisual, forma, trazo, colorTono } from "../formas.js";
import { paisaje, disposicion, esOscuro } from "../paisaje.js";
import { dibujarValleEn, ponerGrano } from "../valle.js";
import { icono } from "../iconos.js";
import { ruedaPeriodo } from "../rueda.js";
import { soltarPerro } from "../perro.js";
import { avionEnElCielo } from "./vuelo.js";
import { enCartel } from "./noticiero.js";
import { saludDelPais } from "../salud.js";
import { ritmar, mover } from "../ritmo.js";
import { paralaje } from "../paralaje.js";
import { piedraImg, lajaSVG, rocaComoFoto, ASOMA } from "../piedra.js";
import { senalesRojas } from "./alertas.js";
import { lineaTiempo, mini } from "../graficos.js";
import { calcularPulso, calcularNotas, notaDelPeriodo, notaDelSol, textoPulso } from "../pulso.js";
import { periodoActual, baseEnPeriodo } from "../periodo.js";
import { todasLasSeries, noticiero } from "../datos.js";
import { contadores } from "../contadores.js";
import { info } from "../glosario.js";

export { climaDe } from "../clima.js";
import { climaDe, climaDeTodos, climaManual, CLIMA_BASE, indicadoresDelClima, NIVELES } from "../clima.js";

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
export function hojaDatos(r, visibles, series, conValle = false, noche = false) {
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
  // Con el valle, la solapa es una piedra: cerrada descansa al pie del paisaje; tirada para arriba crece, muestra
  // Lista / Destacados / Buscar tallados en la roca y queda como techo del valle. El título va fuera del botón: el botón
  // cambia de tamaño al abrir (cerrado solo se agarra la roca) y el título no tiene que cambiar con él.
  const acceso = (href, ic, texto, variante) => `<a href="${href}">${lajaSVG(variante, noche)}${icono(ic).outerHTML}<span>${texto}</span></a>`;
  hoja.innerHTML = conValle
    ? `<div class="h-piedra">${piedraImg(noche)}<button type="button" class="h-tirador" aria-expanded="false" aria-label="El país por áreas"></button>
      <span class="h-titulo" aria-hidden="true">${lajaSVG(0, noche)}<b>El país por áreas</b><span>${visibles.length} datos · ${climaDeTodos(visibles).nombre}</span></span>
      <nav class="h-accesos" aria-label="Otras formas de ver los datos">${acceso("#/area/todos", "lista", "Lista", 1)}${acceso("#/area/destacados", "nota", "Destacados", 2)}${acceso("#/buscar", "buscar", "Buscar", 3)}</nav></div>
      <div class="h-valle" aria-label="El país por áreas"></div>`
    : `<button type="button" class="h-tirador" aria-expanded="false"><span class="asa"></span><span class="h-titulo"><b>El país por áreas</b> <span>${visibles.length} datos</span></span></button>`;
  hoja.insertAdjacentHTML("beforeend", `
    <div class="h-areas" ${conValle ? "hidden" : ""}>${areas}
      <a class="h-area extra" href="#/area/todos"><span class="h-forma"></span><span class="n">Todos en una lista</span><span></span><span class="cuenta">›</span></a>
      <a class="h-area extra" href="#/area/destacados"><span class="h-forma"></span><span class="n">Tus destacados ★</span><span></span><span class="cuenta">›</span></a>
      <a class="h-area extra" href="#/buscar"><span class="h-forma"></span><span class="n">Buscar en ~30.000 series oficiales</span><span></span><span class="cuenta">›</span></a></div>`);
  const boton = hoja.querySelector(".h-tirador"), caja = hoja.querySelector(".h-valle");
  const escenaInicio = () => document.querySelector(".marco-escena");
  // Medidas que se toman una sola vez (pedirlas en cada toque obliga al teléfono a rehacer cuentas)
  const barraTelefono = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--barra-telefono")) || 0;
  let alto = 0;
  const cerradaEn = () => (alto ||= hoja.offsetHeight) - (conValle ? ASOMA : 92) - barraTelefono;
  // El valle se dibuja de antemano (cuando el teléfono está libre) y queda quieto hasta que se abre la hoja
  let valleListo = false;
  const dibujarValle = () => {
    if (!conValle || valleListo || !hoja.isConnected) return;
    dibujarValleEn(caja, r, [30, 0]); valleListo = true;
    if (!hoja.classList.contains("abierta")) mover(caja, false);
    cuandoLibre(() => ritmar(caja), 2500); // sus animaciones, al ritmo de 24 cuadros por segundo
  };
  const roca = hoja.querySelector(".roca-solapa");
  // Lo que se prepara de antemano va en pedazos, cada uno cuando el teléfono está libre: todo junto era una tarea de
  // más de un segundo (medido en un procesador de celular) en la que un toque no respondía
  if (conValle) {
    const pasos = [() => dibujarValle(), () => cerradaEn(), () => rocaComoFoto(roca, noche)];
    const siguiente = () => { const paso = pasos.shift(); if (!paso || !hoja.isConnected) return; paso(); cuandoLibre(siguiente, 1500); };
    cuandoLibre(siguiente, 1500);
  }
  hojaViva = { hoja, alCambiar: () => {
    alto = 0; valleListo = false;
    if (roca) rocaComoFoto(roca, noche);
    if (hoja.classList.contains("abierta")) dibujarValle();
  } };
  // Mientras la hoja se mueve, los dos dibujos quedan quietos; después se mueve solo el que se está mirando.
  // Se pausan las animaciones directamente: hacerlo con clases de CSS obligaba al teléfono a recalcular
  // los dos dibujos enteros en cada toque (medido: hasta 0,4 s de congelamiento en un procesador de celular).
  let finMovimiento = null;
  const aquietar = () => { clearTimeout(finMovimiento); mover(escenaInicio(), false); mover(caja, false); };
  // Se reanuda un rato después de que la hoja llegó (no en el mismo instante: eso se notaba como un tirón al final)
  const reanudar = () => {
    clearTimeout(finMovimiento);
    finMovimiento = setTimeout(() => mover(hoja.classList.contains("abierta") ? caja : escenaInicio(), true), 640);
  };
  let ultimoPolvo = 0;
  // El polvo se arma un instante después: primero arranca la hoja, que es lo que tiene que responder al dedo
  const levantarPolvo = (fuerza) => { if (!conValle || Date.now() - ultimoPolvo < 700) return; ultimoPolvo = Date.now(); setTimeout(() => polvo(fuerza), 70); };
  let finDuracion = null;
  /** Duración del viaje que falta: con la velocidad del dedo al soltar, la curva arranca a esa misma velocidad (así no
   *  frena de golpe ni se arrastra al final); un toque usa la de siempre. */
  const ajustarDuracion = (falta, velocidadDedo) => {
    clearTimeout(finDuracion);
    if (!velocidadDedo || Math.abs(velocidadDedo) < 0.25) { hoja.style.removeProperty("--dur-hoja"); hoja.style.removeProperty("--curva-hoja"); return; }
    // cubic-bezier(.25, 1, .5, 1) arranca con pendiente 4: velocidad inicial = 4 × distancia / duración
    const ms = Math.round(Math.max(200, Math.min(520, (4 * falta) / Math.abs(velocidadDedo))));
    hoja.style.setProperty("--dur-hoja", `${ms}ms`); hoja.style.setProperty("--curva-hoja", "cubic-bezier(.25, 1, .5, 1)");
    finDuracion = setTimeout(() => { hoja.style.removeProperty("--dur-hoja"); hoja.style.removeProperty("--curva-hoja"); }, ms + 80);
  };
  const alternar = (abrir = !hoja.classList.contains("abierta"), velocidadDedo = 0) => {
    const estabaAbierta = hoja.classList.contains("abierta"), deUna = hoja.classList.contains("sin-transicion");
    aquietar();
    if (conValle) medirFluidez(abrir);
    ajustarDuracion(abrir ? pos : tope - pos, velocidadDedo);
    hoja.classList.remove("arrastrando"); hoja.style.transform = ""; velo.style.opacity = "";
    hoja.classList.toggle("abierta", abrir); boton.setAttribute("aria-expanded", String(abrir));
    if (abrir) dibujarValle();
    reanudar();
    // La roca levanta polvo al arrancarla del suelo, y un poco al volver a apoyarse
    if (!deUna && abrir && !estabaAbierta) levantarPolvo(1);
    if (!deUna && !abrir && estabaAbierta) setTimeout(() => { ultimoPolvo = 0; levantarPolvo(0.6); }, 330);
    if (conValle) cuandoLibre(() => { try { sessionStorage.setItem("hoja-abierta", abrir ? "1" : ""); } catch { /* sin almacenamiento */ } }, 1200);
  };
  // Abrirla de una, sin deslizar (cuando se vuelve "para atrás" y había quedado abierta)
  hoja.abrirYa = () => {
    hoja.classList.add("sin-transicion"); alternar(true);
    requestAnimationFrame(() => requestAnimationFrame(() => hoja.classList.remove("sin-transicion")));
  };
  // Con el teclado (o un toque que ya resolvió el puntero) se abre y se cierra con el clic
  let resueltoPorPuntero = false;
  boton.addEventListener("click", () => { if (resueltoPorPuntero) { resueltoPorPuntero = false; return; } alternar(); });
  // Tocar afuera (el paisaje en penumbra) cierra la hoja
  const velo = el("div", { class: "velo-hoja", "aria-hidden": "true" });
  // (declarados acá porque alternar los usa al soltar: dónde quedó la hoja y hasta dónde baja)
  let pos = 0, tope = 0;
  velo.addEventListener("click", () => alternar(false));
  hoja.prepend(velo);
  // Con el valle, cerrada solo asoma la roca (abajo a la derecha): está incrustada en el borde de la ventana,
  // así que al levantarla (un toque, un gesto o arrastrando) la ventana sube pegada a ella.
  // Arrastrar: la hoja sigue al dedo y, al soltar, sigue de largo para el lado al que iba (o al más cercano)
  let y0 = null, desde = 0, movio = false, ultimo = null, velocidad = 0;
  boton.addEventListener("pointerdown", (e) => {
    y0 = e.clientY; movio = false; velocidad = 0; ultimo = [e.clientY, e.timeStamp];
    aquietar(); // apenas se apoya el dedo, los dibujos quedan quietos: el teléfono queda libre para seguirlo
    tope = cerradaEn(); desde = pos = hoja.classList.contains("abierta") ? 0 : tope;
    boton.setPointerCapture(e.pointerId);
  });
  boton.addEventListener("pointermove", (e) => {
    if (y0 == null) return;
    const d = e.clientY - y0;
    if (!movio && Math.abs(d) < 6) return;
    if (!movio) { hoja.classList.add("arrastrando"); if (desde === tope && d < 0) levantarPolvo(1); }
    movio = true;
    pos = Math.max(0, Math.min(tope, desde + d));
    hoja.style.transform = `translate3d(0, ${pos.toFixed(1)}px, 0)`;
    if (tope) velo.style.opacity = (0.5 * (1 - pos / tope)).toFixed(3); // la penumbra acompaña al dedo
    const dt = e.timeStamp - ultimo[1];
    if (dt > 0) velocidad = 0.7 * ((e.clientY - ultimo[0]) / dt) + 0.3 * velocidad;
    ultimo = [e.clientY, e.timeStamp];
  });
  const soltar = (e) => {
    if (y0 == null) return;
    y0 = null; resueltoPorPuntero = true;
    setTimeout(() => { resueltoPorPuntero = false; }, 350);
    sinClicsHasta = Date.now() + 450; // el toque no "atraviesa" la hoja hacia lo que queda detrás
    if (!movio && e.type === "pointercancel") return reanudar(); // el teléfono canceló el toque: no pasa nada
    if (!movio) return alternar(); // un toque
    alternar(Math.abs(velocidad) > 0.3 ? velocidad < 0 : pos < tope * (hoja.classList.contains("abierta") ? 0.4 : 0.8), velocidad);
  };
  boton.addEventListener("pointerup", soltar);
  boton.addEventListener("pointercancel", soltar);
  return hoja;
}

// La hoja que está en pantalla: un solo oyente de cambio de tamaño para todas (antes se sumaba uno por visita al inicio,
// y cada uno retenía su hoja vieja con el valle y la roca)
let hojaViva = null;
window.addEventListener("resize", () => { if (hojaViva?.hoja.isConnected) hojaViva.alCambiar(); else hojaViva = null; });

const cuandoLibre = (f, tope = 1500) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: tope }) : setTimeout(f, Math.min(tope, 700)));

// Después de tocar o soltar la hoja, por un instante no se aceptan clics: si no, el mismo toque
// "atraviesa" la hoja que se está yendo y abre lo que quedó detrás (por ejemplo, el riesgo país).
let sinClicsHasta = 0;
document.addEventListener("click", (e) => { if (Date.now() < sinClicsHasta) { e.preventDefault(); e.stopPropagation(); } }, true);

/** Polvo y piedritas que saltan cuando la roca se arranca del suelo (o vuelve a apoyarse). Pocas partículas, cada una
    animada con sus valores ya resueltos: así las mueve la placa gráfica sola, sin pedirle nada al resto de la página. */
function polvo(fuerza = 1) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const azar = (a, b) => a + Math.random() * (b - a);
  const nube = el("div", { class: "polvo", "aria-hidden": "true" });
  const particula = (etiqueta, estilo, dx, dy, crece, demora) => {
    const p = el(etiqueta); p.style.cssText = estilo; nube.append(p);
    p.animate([{ opacity: 0, transform: "translate3d(0, 0, 0) scale(.35)" }, { opacity: 0.9, offset: 0.18 }, { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, 0) scale(${crece})` }],
      { duration: 900, delay: demora * 1000, easing: "ease-out", fill: "both" });
  };
  for (let i = 0; i < Math.round(6 * fuerza); i++) { const t = azar(30, 64) * (0.7 + 0.3 * fuerza);
    particula("i", `right:${azar(-10, 170).toFixed(0)}px;width:${t.toFixed(0)}px;height:${t.toFixed(0)}px`, azar(-70, 30).toFixed(0), azar(-64, -16).toFixed(0), 2, azar(0, 0.16)); }
  for (let i = 0; i < Math.round(4 * fuerza); i++) { const t = azar(4, 8);
    particula("b", `right:${azar(10, 160).toFixed(0)}px;width:${t.toFixed(1)}px;height:${(t * 0.8).toFixed(1)}px`, azar(-90, 40).toFixed(0), azar(-70, -26).toFixed(0), 1, azar(0, 0.1)); }
  document.body.append(nube);
  setTimeout(() => nube.remove(), 1300);
}

/** Mide cuántos cuadros salen lentos al mover la solapa. Se lee en Ajustes → App → Diagnóstico (sirve para ver qué pasa en cada teléfono). */
function medirFluidez(abrir) {
  const t = [], fin = performance.now() + 520;
  const paso = (x) => {
    t.push(x);
    if (x < fin) return requestAnimationFrame(paso);
    const d = t.slice(1).map((v, i) => v - t[i]), lentos = d.filter((v) => v > 24).length;
    const texto = `al ${abrir ? "abrir" : "cerrar"}, ${lentos} cuadros lentos de ${d.length} (el peor: ${Math.round(Math.max(...d))} ms)`;
    cuandoLibre(() => { try { sessionStorage.setItem("fluidez", texto); } catch { /* sin almacenamiento */ } }, 1500);
  };
  requestAnimationFrame(paso);
}

// Cuándo fue la última vez que se navegó "para atrás" (botón del teléfono o la flecha de la app)
let volvioAtras = 0;
window.addEventListener("popstate", () => { volvioAtras = Date.now(); });

let escenaActual = null;
window.addEventListener("resize", () => escenaActual?.caja.isConnected && dibujarEscena(escenaActual.caja, escenaActual.d));

// Reposo: a los 30 s sin que nadie toque, el dibujo que se ve queda quieto (todas sus animaciones, también el perrito):
// con todo andando, el paisaje tenía ocupado casi todo el procesador del teléfono. Al tocar, vuelve a moverse al instante.
const REPOSO_MS = 30000;
let enReposo = null, dormido = null, relojReposo = null, vigilando = false;
const dibujoVisible = () => document.querySelector(".hoja-datos.abierta .h-valle") || document.querySelector(".marco-escena");
function dormir() {
  const dibujo = dibujoVisible();
  if (!dibujo?.isConnected || document.hidden) return;
  mover(dibujo, false); dormido = dibujo; // el ambiente (que marca el reloj de ritmo.js)
  enReposo = dibujo.getAnimations({ subtree: true }).filter((a) => a.playState === "running"); // y lo demás: perrito, gato
  for (const a of enReposo) a.pause();
}
function despertar() {
  clearTimeout(relojReposo);
  if (enReposo) { for (const a of enReposo) if (a.playState === "paused") a.play(); enReposo = null; }
  if (dormido) { if (dormido.isConnected) mover(dormido, true); dormido = null; }
  if (document.querySelector(".marco-escena")) relojReposo = setTimeout(dormir, REPOSO_MS);
}
function vigilarReposo() {
  if (!vigilando) {
    vigilando = true;
    for (const tipo of ["pointerdown", "keydown", "wheel", "touchstart"]) document.addEventListener(tipo, despertar, { passive: true, capture: true });
  }
  enReposo = null;
  despertar();
}

/** Arma el paisaje según la forma de la pantalla (vertical en el celu, a lo ancho en la PC) y lo escala para que entre sin scroll. */
function dibujarEscena(caja, d) {
  const marco = caja.parentElement;
  // El dibujo va de arriba de todo (por detrás de la barra) hasta la hoja de abajo
  const barra = document.getElementById("barra")?.offsetHeight || 60;
  // abajo quedan la piedra de la rueda (izquierda) y la roca (derecha), que suben lo que ocupe la barra del teléfono
  const asomaHoja = 90 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--barra-telefono")) || 0);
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
  paralaje(caja); // el fondo se corre al inclinar el teléfono
  ponerGrano(); // el granulado de ilustración que lleva encima (ver .marco-escena::after)
  if (d.luz && marco) { // el halo de luz del sol, en la misma capa quieta del grano
    const hex = d.luz.color, rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",");
    marco.style.setProperty("--luz", `radial-gradient(circle at ${(d.luz.x * 100).toFixed(1)}% ${(d.luz.y * 100).toFixed(1)}%, rgba(${rgb},${d.luz.fuerza}) 0, rgba(${rgb},${(d.luz.fuerza * 0.28).toFixed(3)}) 40%, rgba(${rgb},0) 85%)`);
  }
  soltarPerro(caja, L, margen, d); // el perrito que recorre todo el paisaje
  // el avión del Noticiero Veleta: el cartel anuncia la edición nueva, el último momento o la salud del país
  if (d.cartel) avionEnElCielo(caja, L, margen, d.cartel);
  cuandoLibre(() => ritmar(caja), 2500); // las animaciones del paisaje, al ritmo de 24 cuadros por segundo (ver ritmo.js)
  caja.style.zoom = String(escala);
  document.body.classList.toggle("escena-noche", d.real && d.noche === true);
  document.body.classList.toggle("escena-dia", d.real && d.noche === false);
  const hoja = document.querySelector(".hoja-datos");
  if (hoja && d.colorSuelo) hoja.style.setProperty("--color-suelo", d.colorSuelo);
  escenaActual = { caja, d };
}

/** Si el pulso del país mejoró, empeoró o quedó igual en el plazo de la rueda (por defecto, contra un año antes). */
function tonoDelPulso(pulso, per) {
  if (!pulso?.length) return "quieto";
  const valor = (mes) => [...pulso].reverse().find(([m]) => m.slice(0, 7) <= mes.slice(0, 7))?.[1];
  const ultimo = pulso.at(-1)[0];
  const mesAntes = (m, n) => { const t = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 - n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
  const desde = per.gobierno ? mesAntes(per.gobierno.desde.slice(0, 7), 1) : mesAntes(ultimo, per.id === "def" || per.id === "ult" ? 12 : per.meses || 12);
  const hasta = per.gobierno?.hasta ? mesAntes(per.gobierno.hasta.slice(0, 7), 1) : ultimo;
  const a = valor(desde) ?? pulso[0][1], b = valor(hasta);
  if (a == null || b == null) return "quieto";
  return b - a > 0.1 ? "bueno" : b - a < -0.1 ? "malo" : "quieto";
}

export async function pantallaInicio(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);
  const { fijos, extra } = seisDelInicio(r);
  const [series, programas] = await Promise.all([todasLasSeries(visibles), noticiero()]);
  const calculo = calcularPulso(visibles, series);
  const saludNota = (() => { try { return saludDelPais(r, series).nota; } catch { return null; } })();
  // La rueda del plazo manda. "Por defecto" es la nota de gestión. El balance cuenta con la misma regla que el valle,
  // el clima y la lista (si no, el cartel decía 16/16 y el valle 14/18 a la vez)
  const per = periodoActual(), deFabrica = per.id === "def";
  // Un gobierno elegido en la rueda: su propia nota (la misma cuenta que "Por gobierno")
  const actual = notaDelSol(calculo, visibles, prefs().pesos, per);
  const dias = prefs().diasContador || 30;
  const lecturas = visibles.map((i) => entendimiento(i)).filter((l) => !l.sinDatos), tonos = lecturas.map((l) => l.tono);
  const n = actual.nota;
  // Inflación acumulada en el plazo (los precios de hoy contra los de hace N meses)
  const inflS = per.gobierno ? (series.inflacion_mensual || []).filter(([f]) => f >= per.gobierno.desde.slice(0, 7) && (!per.gobierno.hasta || f < per.gobierno.hasta.slice(0, 7)))
    : (series.inflacion_mensual || []).slice(-(per.meses || 1));
  const inflAcum = per.meses > 1 && inflS.length ? (inflS.reduce((a, p) => a * (1 + p[1] / 100), 1) - 1) * 100 : null;
  // La pizarra del almacén según el plazo: con 1 año o más (o un gobierno) ya no tiene sentido la inflación de UN mes:
  // muestra la acumulada en el plazo, el promedio por año si es más de un año, y la flecha contra el período anterior
  // del mismo largo (¿hubo más o menos inflación que en los N meses de antes?)
  const pizarra = (() => {
    if (inflAcum == null || inflS.length < 2) return null;
    const todas = series.inflacion_mensual || [], i0 = todas.findIndex((p) => p[0] === inflS[0][0]), largo = inflS.length;
    const antes = i0 >= largo ? todas.slice(i0 - largo, i0) : [];
    const acum = (lista) => (lista.reduce((a, p) => a * (1 + p[1] / 100), 1) - 1) * 100;
    const porAnio = (a, n) => ((1 + a / 100) ** (12 / n) - 1) * 100;
    const previo = antes.length === largo ? acum(antes) : null;
    const tasa = porAnio(inflAcum, largo), tasaPrevia = previo == null ? null : porAnio(previo, largo);
    const tono = tasaPrevia == null || Math.abs(tasa / tasaPrevia - 1) < 0.03 ? "quieto" : tasa < tasaPrevia ? "bueno" : "malo";
    const fmt = (v) => `${numero(v, v >= 100 ? 0 : 1)}%`;
    const titulo = per.gobierno ? `con ${per.gobierno.corto || per.gobierno.nombre}` : largo >= 24 ? `en ${Math.round(largo / 12)} años` : "en 1 año";
    const tarde = per.gobierno && inflS[0][0].slice(0, 7) > per.gobierno.desde.slice(0, 7);
    return { titulo: tarde ? `${per.gobierno.corto || per.gobierno.nombre}, desde ${inflS[0][0].slice(0, 4)}` : titulo,
      // sin período anterior con qué comparar (antes de 2016 no hay datos confiables), no hay flecha
      grande: fmt(inflAcum), simbolo: tasaPrevia == null ? "" : tono === "quieto" ? "≈" : tasa < tasaPrevia ? "↘" : "↗", tono,
      chico: largo > 13 ? `por año: ${fmt(tasa)}` : previo != null ? `año antes: ${fmt(previo)}` : `mes: ${numero(inflS.at(-1)[1], 1)}%` };
  })();
  const d = {
    nota: n == null ? "—" : numero(n, 1), tonoNota: tonoNota(n), gobierno: actual.nombre,
    pulso: recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
    tonoPulso: tonoDelPulso(calculo.pulso, per),
    plazo: deFabrica ? "" : per.corto, dias, total: lecturas.length,
    hoyFecha: (() => { const f = new Date(r.generado); return Number.isNaN(f.getTime()) ? "" : `${f.getDate()} ${MESES[f.getMonth()]}`; })(),
    buenos: tonos.filter((t) => t === "bueno").length, malos: tonos.filter((t) => t === "malo").length, rojas: senalesRojas(r).length,
    inflAcum: inflAcum == null ? null : `${numero(inflAcum, inflAcum >= 100 ? 0 : 1)}%`, inflDesde: inflS[0] && (per.gobierno ? inflS[0][0].slice(0, 7) > per.gobierno.desde.slice(0, 7) : inflS.length < per.meses) ? inflS[0][0].slice(0, 4) : null,
    seis: [...fijos, ...extra].slice(0, 6).map((ind) => datoVisual(ind, series[ind.id] || [])),
    saludNota, pizarra, cartel: enCartel(programas, saludNota),
    // Con un gobierno en la rueda: su nombre y sus años en la leyenda del sol, y "al final" si ya terminó
    // Con un presidente elegido y muchos datos sin con qué comparar, se explica por qué (en vez de "s/d" mudos)
    avisoPlazo: (() => {
      const conMejor = visibles.filter((i) => i.mejor), sinDatos = conMejor.filter((i) => entendimiento(i).sinDatos).length;
      if (!per.gobierno || sinDatos < conMejor.length * 0.35) return null;
      return PAIS.codigo === "ARG" && per.gobierno.desde < "2016" ? [`${sinDatos} datos sin comparar: el INDEC`, "estuvo intervenido (2007-2015)"]
        : [`${sinDatos} datos sin comparar: empiezan`, `después de ${per.gobierno.desde.slice(0, 4)}`];
    })(),
    etiquetaPlazo: per.gobierno ? per.etiqueta : null, hoyTexto: per.gobierno?.hasta ? "al final" : "hoy", gobierno: per.gobierno || null,
  };
  // Los datos que el paisaje dibuja, cada uno en su lugar
  d.claves = Object.fromEntries(["inflacion_mensual", "riesgo_pais", "pobreza", "salario_real", "emae", "resultado_financiero"]
    .map((id) => visibles.find((i) => i.id === id)).filter(Boolean).map((ind) => [ind.id, datoVisual(ind, series[ind.id] || [])]));
  d.notaNum = n;
  // El dato que mejor viene, por cuánto mejoró en proporción (para el perrito: al final del paseo se va a dormir ahí).
  // La nota entra según cuánto pasa de 5, que es "quedó igual".
  const candidatos = Object.values(d.claves).map((x) => { const desde = baseEnPeriodo(x.ind).valor, hasta = x.valorNum;
    const tamano = desde == null || hasta == null ? 0 : Math.min(5, desde !== 0 ? Math.abs((hasta - desde) / desde) : Math.abs(hasta - desde));
    return { id: x.id, puntaje: x.tono === "bueno" ? tamano : x.tono === "malo" ? -tamano : 0 }; });
  if (n != null) candidatos.push({ id: "nota", puntaje: (n - 5) / 5 });
  d.favorito = candidatos.sort((a, b) => b.puntaje - a.puntaje)[0]?.id;
  // Clima del cielo: de los datos que se movieron en la última semana, qué parte mejoró (si se movieron muy pocos, 30 días)
  d.real = prefs().colores !== "app";
  d.clima = climaDe(visibles);
  // Lo que está a tu medida en este aparato (se guarda solo acá): se avisa debajo del sol
  const pesosPropios = Object.values(prefs().pesos || {}).some((v) => v !== 1);
  const climaPropio = climaManual() != null ? `clima elegido a mano: ${NIVELES[climaManual()].nombre}`
    : indicadoresDelClima().join() !== CLIMA_BASE.join() ? "clima con tus datos elegidos" : null;
  d.personal = { pesos: pesosPropios, lineas: [pesosPropios ? "nota con tus pesos" : null, climaPropio].filter(Boolean) };
  const caja = el("div", { class: "escena" });
  const marco = el("div", { class: "marco-escena" }, caja);
  const noche = d.real ? d.clima.nivel >= 3 : esOscuro();
  const hoja = hojaDatos(r, visibles, series, true, noche);
  poner(contenedor, marco, hoja, ruedaPeriodo(noche));
  dibujarEscena(caja, d);
  vigilarReposo();
  // Si se vuelve "para atrás" y la solapa había quedado abierta, se la encuentra abierta (no desde cero)
  let quedoAbierta = false;
  try { quedoAbierta = sessionStorage.getItem("hoja-abierta") === "1"; } catch { /* sin almacenamiento */ }
  if (quedoAbierta && Date.now() - volvioAtras < 4000) hoja.abrirYa();
  else try { sessionStorage.removeItem("hoja-abierta"); } catch { /* sin almacenamiento */ }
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
    el("section", { class: "grupo" }, botones, el("div", { class: "lienzo alto" }, lienzo)),
    desglosePulso(calculo, visibles, ultimo?.[0]));
  dibujar();
}

/** En qué se basa el pulso: cada indicador guía con su puntaje del último mes (0 = su promedio desde 2016; + mejor,
    − peor), una barra de −2 a +2 y si mejoró o empeoró contra un año antes. El pulso es el promedio de estas barras. */
function desglosePulso(calculo, visibles, mes) {
  if (!mes) return null;
  const hace = (m, n) => { const t = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 - n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-01`; };
  const filas = Object.entries(calculo.puntajes).map(([id, mapa]) => {
    const ind = visibles.find((i) => i.id === id), z = mapa.get(mes), antes = mapa.get(hace(mes, 12));
    return ind && z != null ? { ind, z, antes } : null;
  }).filter(Boolean).sort((a, b) => b.z - a.z);
  const ancho = (z) => `${Math.min(50, Math.abs(z) * 25).toFixed(1)}%`;
  return el("section", { class: "bloque desglose-pulso" },
    el("h2", { text: "En qué se basa" }),
    el("p", { class: "sub", text: `El pulso es el promedio de estos ${filas.length} datos. Cada barra dice qué tan bien está el dato este mes comparado con su propio promedio desde 2016 (a la derecha, mejor de lo habitual; a la izquierda, peor).` }),
    ...filas.map(({ ind, z, antes }) => el("a", { class: "dp-fila", href: `#/indicador/${ind.id}` },
      el("span", { class: "dp-nombre", text: ind.nombre.replace(/ \(.*?\)/g, "") }),
      el("span", { class: "dp-barra" }, el("i", { class: z >= 0 ? "bueno" : "malo", style: `width:${ancho(z)};${z >= 0 ? "left:50%" : `right:50%`}` })),
      el("span", { class: `dp-texto t-${z >= 0.2 ? "bueno" : z <= -0.2 ? "malo" : "quieto"}`, text: textoPulso(z) }),
      antes != null ? el("span", { class: "dp-antes", text: z - antes > 0.1 ? "↗ mejor que hace un año" : z - antes < -0.1 ? "↘ peor que hace un año" : "≈ como hace un año" }) : null)));
}

export async function pantallaBalance(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const clima = climaDe(visibles);
  poner(contenedor, el("p", { class: "frase-grande", text: `${clima.texto[0].toUpperCase()}${clima.texto.slice(1)}.` }),
    el("p", { class: "sub" }, "El clima del inicio sale de: ", clima.detalle.map((x, i) => [i ? " · " : "", el("span", { class: `t-${x.tono}`, text: x.ind.nombre.replace(/ \(.*?\)/g, "") })]).flat(), ". Se cambian en Ajustes → Clima."),
    contadores(visibles, series));
}
