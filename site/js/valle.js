/* Lugar 2: "el valle de las áreas". La pantalla de Datos es un valle con un río y cada área del país es un lugar:
   comercio = barco en el río (que baja hacia el mundo) · deuda = ancla en el muelle · dinero = banco · Estado = balanza ·
   precios = almacén · actividad = fábrica · social = gente en la plaza · bolsillo = casas. Mismo cielo y clima que el inicio. */
import { el, css, prefs, poner } from "./util.js";
import { cieloYClima, coloresReales, mezclar, esOscuro } from "./paisaje.js";
import { OBJ } from "./escenas.js";
import { colorTono } from "./formas.js";
import { entendimiento } from "./tarjetas.js";
import { todasLasSeries } from "./datos.js";
import { climaDe } from "./clima.js";
import { hojaDatos } from "./pantallas/inicio.js";

const f1 = (n) => n.toFixed(1);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const texto = (x, y, t, clase, ancla = "middle") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${ancla}" class="${clase}">${esc(t)}</text>`;

/** Dónde va cada cosa (celu vertical o PC a lo ancho). Lugares: [área, x, base, tamaño]. */
function disposicion(anchoDisp, altoDisp) {
  const aspecto = anchoDisp / Math.max(altoDisp, 1);
  if (aspecto < 0.95) {
    const H = 700, W = Math.max(360, Math.round(H * aspecto)), x = (f) => W * f;
    return { W, H, horizonte: 336, montes: [300, 330], cieloAlto: 260, pajaros: [x(0.3), 150],
      rio: [[0.55, 330], [0.66, 410], [0.6, 470], [0.47, 555], [0.56, 640], [0.52, 780]].map(([f, y]) => [x(f), y]), anchoRio: [6, 120],
      lugares: [["dinero", x(0.17), 432, 1.5], ["estado", x(0.83), 424, 1.45], ["comercio", x(0.6), 476, 1.45], ["precios", x(0.17), 548, 1.45],
        ["actividad", x(0.84), 546, 1.45], ["deuda", x(0.4), 622, 1.3], ["social", x(0.2), 664, 1.3], ["bolsillo", x(0.82), 652, 1.4]] };
  }
  const H = 540, W = Math.round(H * Math.min(aspecto, 3)), x = (f) => W * f;
  return { W, H, horizonte: 262, montes: [232, 258], cieloAlto: 200, pajaros: [x(0.3), 110],
    rio: [[0.5, 258], [0.6, 320], [0.5, 390], [0.43, 460], [0.5, 560], [0.48, 640]].map(([f, y]) => [x(f), y]), anchoRio: [8, 150],
    lugares: [["dinero", x(0.12), 350, 1.5], ["precios", x(0.26), 430, 1.6], ["social", x(0.14), 505, 1.4], ["deuda", x(0.33), 478, 1.4],
      ["comercio", x(0.55), 368, 1.5], ["estado", x(0.72), 340, 1.5], ["actividad", x(0.86), 420, 1.55], ["bolsillo", x(0.7), 495, 1.5]] };
}

/** Puntos de una curva suave que pasa por los puntos dados (Catmull-Rom). */
function curva(pts, pasos = 12) {
  const salida = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    for (let k = 0; k < pasos; k++) {
      const t = k / pasos, t2 = t * t, t3 = t2 * t;
      salida.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  salida.push(pts.at(-1));
  return salida;
}

export function valle(d, L, margen = [0, 0, 0]) {
  const [mx, myArriba, myAbajo] = margen, W = L.W, H = L.H, nivel = d.clima.nivel;
  const oscuro = d.real ? nivel >= 3 : esOscuro();
  d.noche = oscuro;
  const R = d.real ? coloresReales([1, 0.78, 0.48, 0.32, 0.16, 0.04][nivel], oscuro) : null;
  const P = d.real
    ? (oscuro ? { oscuro, sup: "#d8d2c4", sup2: "#3a4038", tinta2: "#2c332e", lila: "#bba8f0", arena: "#e0b85a", cielo: "#8fc4ef", malo: "#c45f49", bueno: "#5fb07c", fondo: "#111714" }
      : { oscuro, sup: "#ffffff", sup2: "#e6e2d6", tinta2: "#4f5c54", lila: "#6f55d6", arena: "#a8790a", cielo: "#2f7cc4", malo: "#de7356", bueno: "#1a6e42", fondo: "#f3f1e8" })
    : { oscuro, sup: css("--superficie"), sup2: css("--superficie-2"), tinta2: css("--tinta-2"), lila: css("--pastel"), arena: css("--arena"), cielo: css("--cielo"), malo: css("--linea-malo"), bueno: css("--linea-bueno"), fondo: css("--fondo") };
  const suelo = R ? R.suelo : [mezclar(P.sup2, css("--arena-suave"), 0.35), P.sup2];
  d.colorSuelo = mezclar(suelo[1], P.fondo, 0.45); // la hoja de abajo toma este color
  const lejos = R ? R.lejos : [mezclar(P.lila, P.fondo, 0.55), mezclar(P.lila, P.fondo, 0.85)];
  const cc = cieloYClima({ W, H, mx, nivel, oscuro, R, cieloAlto: L.cieloAlto, montes: L.montes, baseTornado: L.horizonte - 4, pajaros: L.pajaros, tinta2: P.tinta2,
    cieloArriba: R ? R.cieloArriba : css("--pastel-suave"), cieloAbajo: R ? R.cieloAbajo : P.fondo });
  const agua = oscuro ? ["#2c5a7a", "#1d3e57"] : ["#7fc0e8", "#3f8fc4"];
  let defs = cc.defs + `<linearGradient id="v-suelo" gradientUnits="userSpaceOnUse" x1="0" y1="${L.horizonte}" x2="0" y2="${f1(H + myAbajo)}"><stop offset="0" stop-color="${suelo[0]}"/><stop offset="1" stop-color="${mezclar(suelo[1], P.fondo, 0.45)}"/></linearGradient>
    <linearGradient id="v-agua" gradientUnits="userSpaceOnUse" x1="0" y1="${L.horizonte}" x2="0" y2="${H}"><stop offset="0" stop-color="${agua[0]}"/><stop offset="1" stop-color="${agua[1]}"/></linearGradient>
    <linearGradient id="v-lejos" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lejos[0]}"/><stop offset="1" stop-color="${lejos[1]}"/></linearGradient>`;
  let s = cc.atras;
  // Montañas lejanas y el valle
  let picos = `M${f1(-mx - 200)} ${L.montes[1] + 30}`;
  for (let x = -mx - 200, i = 0; x < W + mx + 200; x += 70, i++) picos += ` L${f1(x + 35)} ${f1(L.montes[0] - 40 - ((i * 37) % 50))} L${f1(x + 70)} ${f1(L.montes[1])}`;
  s += `<path d="${picos} L${f1(W + mx + 200)} ${L.horizonte + 20} L${f1(-mx - 200)} ${L.horizonte + 20} Z" fill="url(#v-lejos)"/>`;
  s += `<path d="M${f1(-mx - 200)} ${L.horizonte} Q${f1(W / 2)} ${L.horizonte - 22} ${f1(W + mx + 200)} ${L.horizonte} L${f1(W + mx + 200)} ${f1(H + myAbajo + 50)} L${f1(-mx - 200)} ${f1(H + myAbajo + 50)} Z" fill="url(#v-suelo)"/>`;
  // El río: se ensancha hacia abajo; ondas que corren
  const centro = curva(L.rio), n = centro.length;
  const ancho = (i) => L.anchoRio[0] + (L.anchoRio[1] - L.anchoRio[0]) * Math.pow(i / (n - 1), 1.3);
  const izq = centro.map(([x, y], i) => `${f1(x - ancho(i) / 2)} ${f1(y)}`), der = centro.map(([x, y], i) => `${f1(x + ancho(i) / 2)} ${f1(y)}`).reverse();
  s += `<path d="M${izq.join(" L")} L${der.join(" L")} Z" fill="url(#v-agua)" stroke="${mezclar(agua[1], "#000000", 0.2)}" stroke-width="1"/>`;
  s += centro.filter((_, i) => i % 5 === 2 && i > 4).map(([x, y], k) => { const w = ancho(centro.findIndex((p) => p[1] === y)) * 0.25;
    return `<path d="M${f1(x - w)} ${f1(y)} q${f1(w / 2)} -3 ${f1(w)} 0 t${f1(w)} 0" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.2" fill="none" class="v-onda" style="animation-delay:-${k * 0.4}s"/>`; }).join("");
  // Cada área en su lugar
  for (const [id, x, y, e] of L.lugares) {
    const area = d.areas.find((a) => a.id === id);
    const cnt = d.conteo[id];
    if (!area || !cnt) continue;
    const tono = cnt.b > cnt.m ? "bueno" : cnt.m > cnt.b ? "malo" : "neutro";
    let dibujo = (OBJ[id] || OBJ.precios)(0, 0, colorTono(tono), P);
    if (id === "deuda") dibujo = `<rect x="-30" y="-2" width="62" height="6" fill="#8a6a4a"/><rect x="-26" y="4" width="4" height="10" fill="#6b5136"/><rect x="20" y="4" width="4" height="10" fill="#6b5136"/>${dibujo}`;
    const flota = id === "comercio" ? ' class="v-barco"' : "";
    const nombre = { estado: "Estado", dinero: "Dinero", precios: "Precios", comercio: "Comercio", social: "Social" }[id] || area.nombre.split(" y ")[0];
    s += `<a href="#/area/${id}" aria-label="${esc(area.nombre)}" class="p-zona"><g transform="translate(${f1(x)} ${f1(y)})"><g${flota}><g transform="scale(${e})">${dibujo}</g></g></g>
      <rect x="${f1(x - 48)}" y="${f1(y - 70 * e / 1.4)}" width="96" height="${f1(70 * e / 1.4 + 40)}" fill="transparent"/>
      ${texto(x, y + 16, nombre, "p-nombre")}<text x="${f1(x)}" y="${f1(y + 31)}" text-anchor="middle" class="p-cuenta-chica"><tspan class="bueno">↗${cnt.b}</tspan>  <tspan class="malo">↘${cnt.m}</tspan></text></a>`;
  }
  // Rótulo del lugar
  s += texto(W / 2, L.horizonte - 54, "el país por áreas", "p-mini");
  return `<svg class="p-svg ${d.real ? (oscuro ? "noche" : "dia") : ""}" viewBox="${f1(-mx)} ${f1(-myArriba)} ${f1(W + 2 * mx)} ${f1(H + myArriba + myAbajo)}" width="${f1(W + 2 * mx)}" height="${f1(H + myArriba + myAbajo)}" role="img" aria-label="Valle de las áreas del país"><defs>${defs}</defs>${s}${cc.adelante ? `<g pointer-events="none">${cc.adelante}</g>` : ""}</svg>`;
}

let actual = null;
window.addEventListener("resize", () => actual?.caja.isConnected && dibujar(actual.caja, actual.d));

function dibujar(caja, d) {
  const marco = caja.parentElement;
  const barra = document.getElementById("barra")?.offsetHeight || 60, asoma = 92;
  const anchoDisp = marco?.clientWidth || innerWidth, altoTotal = Math.max(560, innerHeight), altoUtil = altoTotal - barra - asoma;
  marco.style.marginTop = `${-barra}px`;
  marco.style.height = `${altoTotal}px`;
  const L = disposicion(anchoDisp, altoUtil);
  const escala = Math.min(anchoDisp / L.W, altoUtil / L.H);
  const sobra = Math.max(0, (altoUtil / escala - L.H) / 2);
  const margen = [Math.max(0, (anchoDisp / escala - L.W) / 2), barra / escala + sobra, sobra + asoma / escala];
  caja.style.width = `${L.W + 2 * margen[0]}px`;
  caja.style.height = `${L.H + margen[1] + margen[2]}px`;
  caja.innerHTML = valle(d, L, margen);
  caja.style.zoom = String(escala);
  document.body.classList.toggle("escena-noche", d.real && d.noche === true);
  document.body.classList.toggle("escena-dia", d.real && d.noche === false);
  actual = { caja, d };
}

export async function pantallaValle(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const conteo = {};
  for (const i of visibles) { const t = entendimiento(i).tono; conteo[i.area] ??= { b: 0, m: 0 }; if (t === "bueno") conteo[i.area].b++; if (t === "malo") conteo[i.area].m++; }
  const d = { areas: r.areas, conteo, clima: climaDe(visibles), real: prefs().colores !== "app" };
  const caja = el("div", { class: "escena" });
  const marco = el("div", { class: "marco-escena" }, caja);
  const hoja = hojaDatos(r, visibles, series);
  poner(contenedor, marco, hoja);
  dibujar(caja, d);
  hoja.style.setProperty("--color-suelo", d.colorSuelo);
}
