/* Escenas de cada sección, en el mismo idioma que el paisaje del inicio. Cada tema tiene su lugar y su dibujo;
   todo se toca. Se diseñan en 390 × 250 y se estiran a lo ancho con más cielo y más suelo a los costados.
   - Datos:     las 8 áreas del país, cada una con su objeto (termómetro, banco, balanza, ancla, fábrica, barco, gente, casa)
   - Alertas:   una tormenta (rayo = zona roja, veleta con vientos cruzados = contradicciones, antena = radar)
   - Análisis:  un observatorio (telescopio, tres edificios de gobierno, sol con la nota, línea del pulso, globo de la región)
   - Futuro:    el amanecer (caminos al horizonte = pronósticos, planta que crece = inversiones) */
import { PAIS, esArgentina } from "./pais.js";
import { el, css, prefs, numero } from "./util.js";
import { mezclar, esOscuro, coloresReales } from "./paisaje.js";
import { colorTono } from "./formas.js";

const ANCHO = 390, ALTO = 250;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const f1 = (n) => n.toFixed(1);
const texto = (x, y, t, clase, ancla = "middle") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${ancla}" class="${clase}">${esc(t)}</text>`;
const enlace = (href, nombre, contenido) => `<a href="${href}" aria-label="${esc(nombre)}" class="p-zona">${contenido}</a>`;
const sombra = (x, y, rx) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx * 0.22)}" fill="#000" opacity=".16"/>`;

function paleta(puntaje, tormenta = false) {
  const oscuro = esOscuro(), real = prefs().colores !== "app";
  const p = tormenta ? Math.min(puntaje, 0.25) : puntaje;
  const R = real ? coloresReales(p, oscuro) : null;
  return {
    oscuro, R,
    cieloArriba: R ? R.cieloArriba : css("--pastel-suave"), cieloAbajo: R ? R.cieloAbajo : css("--fondo"),
    suelo: R ? R.suelo : [mezclar(css("--superficie-2"), css("--arena-suave"), 0.35), css("--superficie-2")],
    lejos: R ? R.lejos : [mezclar(css("--pastel"), css("--fondo"), 0.55), mezclar(css("--pastel"), css("--fondo"), 0.85)],
    fondo: css("--fondo"), sup: css("--superficie"), sup2: css("--superficie-2"), tinta: css("--tinta"), tinta2: css("--tinta-2"),
    lila: css("--pastel"), arena: css("--arena"), arenaSuave: css("--arena-suave"), cielo: css("--cielo"), malo: css("--linea-malo"), bueno: css("--linea-bueno"),
  };
}

/** Fondo común: cielo, lomas lejanas y suelo; todo se extiende a los costados. */
function fondo(P, id, { horizonte = 170, lomas = true } = {}) {
  let s = `<defs><linearGradient id="${id}-c" gradientUnits="userSpaceOnUse" x1="0" y1="-40" x2="0" y2="${horizonte}"><stop offset="0" stop-color="${P.cieloArriba}"/><stop offset="1" stop-color="${P.cieloAbajo}"/></linearGradient>
    <linearGradient id="${id}-s" gradientUnits="userSpaceOnUse" x1="0" y1="${horizonte}" x2="0" y2="${ALTO + 30}"><stop offset="0" stop-color="${P.suelo[0]}"/><stop offset="1" stop-color="${mezclar(P.suelo[1], P.fondo, 0.55)}"/></linearGradient></defs>
    <rect x="-900" y="-60" width="${ANCHO + 1800}" height="${horizonte + 80}" fill="url(#${id}-c)"/>`;
  if (lomas) {
    let d = `M-900 ${horizonte + 10}`;
    for (let x = -900; x < ANCHO + 900; x += 70) d += ` Q${x + 35} ${horizonte - 28 - ((Math.abs(x) * 7) % 22)} ${x + 70} ${horizonte - 2}`;
    s += `<path d="${d} L${ANCHO + 900} ${horizonte + 20} L-900 ${horizonte + 20} Z" fill="${P.lejos[0]}" opacity=".85"/>`;
  }
  s += `<path d="M-900 ${horizonte} Q${ANCHO / 2} ${horizonte - 16} ${ANCHO + 900} ${horizonte} L${ANCHO + 900} ${ALTO + 60} L-900 ${ALTO + 60} Z" fill="url(#${id}-s)"/>`;
  if (P.oscuro && (!P.R || P.R.estrellas > 0.2)) {
    let semilla = 3; const r = () => ((semilla = (semilla * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 40; i++) s += `<circle cx="${f1(-300 + r() * (ANCHO + 600))}" cy="${f1(r() * (horizonte - 50))}" r="${f1(0.5 + r())}" fill="#fff" opacity="${f1(0.3 + r() * 0.5)}"/>`;
  }
  return s;
}

/** Rótulo bajo cada objeto: nombre + cuenta de mejoras/caídas. */
const rotuloArea = (x, y, nombre, b, m) => texto(x, y, nombre, "p-nombre") +
  `<text x="${x}" y="${y + 15}" text-anchor="middle" class="p-cuenta-chica"><tspan class="bueno">↗${b}</tspan>  <tspan class="malo">↘${m}</tspan></text>`;

/* ---------- Objetos de cada área (dibujados alrededor de x, con base en y) ---------- */
export const OBJ = {
  // Precios = el almacén del barrio (el mismo del inicio): toldo verde/coral y pizarra
  precios: (x, y, c, P) => `${sombra(x, y, 30)}<rect x="${x - 26}" y="${y - 30}" width="40" height="30" fill="${P.oscuro ? "#cdbf9f" : "#efe2c2"}" stroke="${P.tinta2}"/>
    <rect x="${x - 28}" y="${y - 39}" width="44" height="9" fill="#a9896a" stroke="${P.tinta2}" stroke-width=".8"/>
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M${x - 29 + i * 9.2} ${y - 30} h9.2 v6 q-4.6 3 -9.2 0 z" fill="${i % 2 ? "#ffffff" : c}" stroke="${P.tinta2}" stroke-width=".5"/>`).join("")}
    <rect x="${x - 21}" y="${y - 19}" width="12" height="9" fill="${P.oscuro ? "#ffd27a" : "#bfe0f0"}" stroke="${P.tinta2}" stroke-width=".6"/><rect x="${x - 2}" y="${y - 15}" width="9" height="15" fill="#7a5a3a"/>
    <rect x="${x + 18}" y="${y - 22}" width="16" height="17" rx="1" fill="#26302b" stroke="#7a5a3a" stroke-width="1.3"/><path d="M${x + 20} ${y} l3 -5 M${x + 32} ${y} l-3 -5" stroke="#7a5a3a" stroke-width="1.3"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${x + 21 + i * 3}" y="${y - 10 - i * 1.5}" width="2" height="${3 + i * 1.5}" fill="${i === 3 ? c : "#e8eee9"}"/>`).join("")}`,
  dinero: (x, y, c, P) => `${sombra(x, y, 26)}<path d="M${x - 26} ${y - 34} L${x} ${y - 50} L${x + 26} ${y - 34} Z" fill="${mezclar(P.arena, P.sup, 0.3)}" stroke="${P.tinta2}"/>
    ${[-18, -6, 6, 18].map((d) => `<rect x="${x + d - 3}" y="${y - 32}" width="6" height="26" fill="${P.sup}" stroke="${P.tinta2}" stroke-width=".8"/>`).join("")}
    <rect x="${x - 26}" y="${y - 6}" width="52" height="6" fill="${mezclar(P.arena, P.sup, 0.3)}" stroke="${P.tinta2}"/><circle cx="${x}" cy="${y - 41}" r="4" fill="${c}"/>`,
  estado: (x, y, c, P) => { const m = mezclar(P.arena, P.tinta2, 0.25);
    return `${sombra(x, y, 18)}<rect x="${x - 2}" y="${y - 46}" width="4" height="44" fill="${m}"/><path d="M${x - 14} ${y} h28 l-4 -5 h-20 z" fill="${m}"/>
    <g transform="rotate(-8 ${x} ${y - 44})"><line x1="${x - 30}" y1="${y - 44}" x2="${x + 30}" y2="${y - 44}" stroke="${m}" stroke-width="3" stroke-linecap="round"/>
    <path d="M${x - 40} ${y - 32} a10 5 0 0 0 20 0 z" fill="${P.sup2}" stroke="${m}"/><path d="M${x + 20} ${y - 32} a10 5 0 0 0 20 0 z" fill="${c}" stroke="${m}"/>
    <line x1="${x - 30}" y1="${y - 44}" x2="${x - 36}" y2="${y - 32}" stroke="${m}"/><line x1="${x - 30}" y1="${y - 44}" x2="${x - 24}" y2="${y - 32}" stroke="${m}"/>
    <line x1="${x + 30}" y1="${y - 44}" x2="${x + 24}" y2="${y - 32}" stroke="${m}"/><line x1="${x + 30}" y1="${y - 44}" x2="${x + 36}" y2="${y - 32}" stroke="${m}"/></g>`; },
  deuda: (x, y, c, P) => `${sombra(x, y, 16)}<g fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round"><circle cx="${x}" cy="${y - 48}" r="5"/><line x1="${x}" y1="${y - 43}" x2="${x}" y2="${y - 6}"/>
    <line x1="${x - 11}" y1="${y - 34}" x2="${x + 11}" y2="${y - 34}"/><path d="M${x - 18} ${y - 18} q4 14 18 12 q14 2 18 -12"/></g>
    <path d="M${x - 22} ${y - 20} l6 -3 l0 7 z M${x + 22} ${y - 20} l-6 -3 l0 7 z" fill="${c}"/>`,
  actividad: (x, y, c, P) => `${sombra(x, y, 28)}<path d="M${x - 28} ${y} v-24 l12 -8 v8 l12 -8 v8 l12 -8 v8 h4 v-22 h8 v46 z" fill="${P.sup}" stroke="${P.tinta2}" stroke-linejoin="round"/>
    ${[-20, -8, 4].map((d) => `<rect x="${x + d}" y="${y - 14}" width="6" height="6" fill="${c}" opacity=".85"/>`).join("")}
    <g fill="${P.tinta2}" opacity=".35" class="p-humo"><circle cx="${x + 24}" cy="${y - 52}" r="5"/><circle cx="${x + 30}" cy="${y - 60}" r="6"/><circle cx="${x + 38}" cy="${y - 66}" r="7"/></g>`,
  comercio: (x, y, c, P) => `${sombra(x, y, 30)}<path d="M${x - 32} ${y - 16} h64 l-8 14 h-48 z" fill="${mezclar(P.cielo, P.tinta2, 0.2)}" stroke="${P.tinta2}" stroke-linejoin="round"/>
    ${[[-22, P.malo], [-8, P.arena], [6, c], [-15, P.lila], [-1, P.cielo]].map(([d, col], i) => `<rect x="${x + d}" y="${y - (i > 2 ? 38 : 27)}" width="13" height="11" fill="${col}" stroke="${P.tinta2}" stroke-width=".7"/>`).join("")}
    <rect x="${x + 20}" y="${y - 34}" width="7" height="18" fill="${P.sup}" stroke="${P.tinta2}"/>`,
  social: (x, y, c, P) => [[-16, 0.9, c], [-4, 1, P.tinta2], [8, 0.8, c], [20, 0.95, P.tinta2]].map(([d, h, col]) => {
    const cx = x + d, alto = 34 * h;
    return `${sombra(cx, y, 6)}<g fill="${col}"><circle cx="${cx}" cy="${f1(y - alto)}" r="${f1(alto * 0.15)}"/><path d="M${f1(cx - alto * 0.17)} ${y} v${f1(-alto * 0.62)} a${f1(alto * 0.17)} ${f1(alto * 0.17)} 0 0 1 ${f1(alto * 0.34)} 0 v${f1(alto * 0.62)} z"/></g>`;
  }).join(""),
  educacion: (x, y, c, P) => `${sombra(x, y, 26)}<path d="M${x - 27} ${y - 26} L${x} ${y - 42} L${x + 27} ${y - 26} Z" fill="#c97b5a" stroke="${P.tinta2}" stroke-linejoin="round"/>
    <rect x="${x - 5}" y="${y - 52}" width="10" height="12" fill="${P.sup}" stroke="${P.tinta2}"/><path d="M${x - 7} ${y - 52} L${x} ${y - 59} L${x + 7} ${y - 52} Z" fill="#c97b5a" stroke="${P.tinta2}"/>
    <circle cx="${x}" cy="${y - 45}" r="2.4" fill="#e2b34a"/><rect x="${x - 22}" y="${y - 26}" width="44" height="26" fill="${P.sup}" stroke="${P.tinta2}"/>
    ${[-17, -7, 9].map((d) => `<rect x="${x + d}" y="${y - 21}" width="7" height="7" fill="${c}" opacity=".9"/>`).join("")}<rect x="${x - 3}" y="${y - 11}" width="7" height="11" fill="${P.tinta2}"/>`,
  bolsillo: (x, y, c, P) => `${sombra(x, y, 22)}<rect x="${x - 18}" y="${y - 28}" width="36" height="28" fill="${P.sup}" stroke="${P.tinta2}"/>
    <path d="M${x - 22} ${y - 28} L${x} ${y - 46} L${x + 22} ${y - 28} Z" fill="#c97b5a" stroke="${P.tinta2}" stroke-linejoin="round"/>
    <rect x="${x - 12}" y="${y - 22}" width="9" height="9" fill="${c}" opacity=".9"/><rect x="${x + 3}" y="${y - 22}" width="9" height="9" fill="${c}" opacity=".9"/><rect x="${x - 3}" y="${y - 11}" width="7" height="11" fill="${P.tinta2}"/>`,
};

/* ---------- Escenas ---------- */
export function escenaDatos(r, conteo, puntaje) {
  const P = paleta(puntaje);
  const areas = r.areas.filter((a) => conteo[a.id]);
  const filas = [areas.slice(0, 4), areas.slice(4, 8)];
  let s = fondo(P, "ed", { horizonte: 92 });
  s += `<path d="M-900 168 Q${ANCHO / 2} 150 ${ANCHO + 900} 168 L${ANCHO + 900} ${ALTO + 60} L-900 ${ALTO + 60} Z" fill="${mezclar(P.suelo[1], P.fondo, 0.25)}" opacity=".55"/>`;
  filas.forEach((fila, f) => fila.forEach((a, i) => {
    const x = 50 + i * 97, y = f ? 200 : 116, cnt = conteo[a.id];
    const tono = cnt.b > cnt.m ? "bueno" : cnt.m > cnt.b ? "malo" : "neutro";
    const dibujo = (OBJ[a.id] || OBJ.precios)(x, y, colorTono(tono), P);
    s += enlace(`#/area/${a.id}`, a.nombre, `<rect x="${x - 46}" y="${y - 66}" width="92" height="104" fill="transparent"/>${dibujo}${rotuloArea(x, y + 16, a.nombre.split(" y ")[0].split(" ")[0], cnt.b, cnt.m)}`);
  }));
  return s;
}

export function escenaAlertas(n, puntaje) {
  const P = paleta(puntaje, true);
  let s = fondo(P, "ea", { horizonte: 178 });
  const nube = (x, y, k, op = 1) => `<g fill="${P.oscuro ? "#4b525c" : "#8d96a1"}" opacity="${op}">${[[-30, 8, 20], [-10, -6, 26], [16, -2, 24], [36, 10, 16], [4, 12, 22]].map(([dx, dy, rr]) => `<circle cx="${f1(x + dx * k)}" cy="${f1(y + dy * k)}" r="${f1(rr * k)}"/>`).join("")}</g>`;
  s += nube(60, 40, 1.1, 0.85) + nube(330, 36, 1.2, 0.85);
  // Rayo = zona roja
  s += enlace("#/alertas/roja", "Zona roja", `${nube(110, 58, 1.3)}<path d="M112 78 l-14 34 h14 l-16 42 l38 -54 h-16 l13 -22 z" fill="${P.malo}" class="p-brillo"/>
    ${texto(110, 196, "zona roja", "p-nombre")}${texto(110, 214, `${n.rojas} señales`, "p-valor malo")}`);
  // Veleta con vientos cruzados = contradicciones
  s += enlace("#/alertas/cruces", "Datos que se contradicen", `${sombra(212, 176, 12)}<line x1="212" y1="176" x2="212" y2="96" stroke="${P.tinta2}" stroke-width="2.5"/>
    <g class="p-veleta" style="transform-origin:212px 104px"><path d="M188 104 h48 M236 104 l-10 -6 v12 z M188 104 l-8 -8 M188 104 l-8 8" stroke="${P.tinta}" stroke-width="2.5" fill="${P.tinta}" stroke-linejoin="round"/></g>
    <g fill="none" stroke="${P.lila}" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M160 80 q20 -10 40 0 t40 0"/><path d="M262 132 q-20 10 -40 0 t-40 0"/></g>
    ${texto(212, 196, "se contradicen", "p-nombre")}${texto(212, 214, `${n.cruces} casos`, "p-valor")}`);
  // Antena = radar
  s += enlace("#/alertas/radar", "Radar", `${sombra(312, 176, 14)}<path d="M302 176 l10 -64 l10 64 M305 156 h14 M307 136 h10" stroke="${P.tinta2}" stroke-width="2" fill="none"/>
    <circle cx="312" cy="108" r="5" fill="${P.lila}"/><g fill="none" stroke="${P.lila}" stroke-width="2" class="p-ondas"><path d="M300 96 a17 17 0 0 1 24 0"/><path d="M293 88 a27 27 0 0 1 38 0"/><path d="M286 80 a37 37 0 0 1 52 0"/></g>
    ${texto(312, 196, "radar", "p-nombre")}${texto(312, 214, `${n.radar} avisos`, "p-valor")}`);
  return s;
}

export function escenaAnalisis(notas, puntaje, pulso) {
  const P = paleta(puntaje);
  let s = fondo(P, "en", { horizonte: 168 });
  // Sol con la nota actual
  const actual = notas.at(-1);
  s += enlace("#/nota", "Nota en datos", `<circle cx="58" cy="54" r="36" fill="#ffe7a3" opacity=".22"/><circle cx="58" cy="54" r="22" fill="#f6d98a" stroke="#d9a93f" stroke-opacity=".5"/>
    ${texto(58, 61, actual?.nota == null ? "—" : numero(actual.nota, 1), "p-nota sol")}${texto(58, 98, "nota en datos", "p-nombre")}`);
  // Línea del pulso cruzando el cielo
  if (pulso?.length > 1) {
    const vs = pulso.map((p) => p[1]), min = Math.min(...vs), max = Math.max(...vs) || 1;
    const pts = vs.map((v, i) => `${f1(120 + (i / (vs.length - 1)) * 250)},${f1(90 - ((v - min) / (max - min || 1)) * 50)}`).join(" ");
    s += enlace("#/pulso", "Pulso del país", `<polyline points="${pts}" fill="none" stroke="${P.lila}" stroke-width="2.4" stroke-linejoin="round"/>${texto(250, 34, "pulso del país", "p-nombre")}`);
  }
  // Tres edificios de gobierno: la altura es su nota
  const base = 172;
  s += enlace("#/gobiernos/todos", "Por gobierno", notas.map((g, i) => {
    const x = 122 + i * 48, h = 26 + (g.nota ?? 5) * 6, col = colorTono(g.nota == null ? "neutro" : g.nota >= 5.5 ? "bueno" : g.nota <= 4.5 ? "malo" : "neutro");
    return `${sombra(x + 14, base, 18)}<rect x="${x}" y="${base - h}" width="28" height="${h}" fill="${P.sup}" stroke="${P.tinta2}"/><rect x="${x}" y="${base - h}" width="28" height="6" fill="${col}"/>
      ${[0, 1, 2].map((k) => `<rect x="${x + 5 + k * 7}" y="${base - h + 12}" width="4" height="${h - 18}" fill="${P.sup2}"/>`).join("")}${texto(x + 14, base + 14, g.nombre.split(" ")[0], "p-mini")}
      ${texto(x + 14, base - h - 6, g.nota == null ? "—" : numero(g.nota, 1), "p-mini")}`;
  }).join("") + texto(170, 214, "por gobierno", "p-nombre"));
  // Telescopio = estadísticas cruzadas
  s += enlace("#/analisis/cruces", "Estadísticas cruzadas", `${sombra(286, 172, 16)}<path d="M276 172 l10 -26 l10 26 M286 146 v-6" stroke="${P.tinta2}" stroke-width="2.2" fill="none"/>
    <g transform="rotate(-28 286 138)"><rect x="268" y="132" width="40" height="12" rx="3" fill="${P.sup}" stroke="${P.tinta2}"/><rect x="306" y="129" width="8" height="18" rx="2" fill="${P.lila}"/></g>
    ${texto(286, 196, "cruces", "p-nombre")}${texto(286, 210, "qué se mueve junto", "p-chico")}`);
  // Globo = región
  s += enlace("#/analisis/region", `${PAIS.nombre} y la región`, `${sombra(352, 172, 14)}<line x1="352" y1="172" x2="352" y2="156" stroke="${P.tinta2}" stroke-width="2"/><circle cx="352" cy="140" r="16" fill="${mezclar(P.cielo, P.sup, 0.4)}" stroke="${P.tinta2}"/>
    <path d="M340 132 q8 4 6 12 q-2 6 6 10 M356 126 q6 6 2 12 q8 2 6 10" stroke="${P.tinta2}" fill="none" stroke-width="1"/>${texto(352, 196, "región", "p-nombre")}`);
  return s;
}

export function escenaFuturo(puntaje) {
  const P = paleta(puntaje);
  let s = fondo(P, "ef", { horizonte: 150, lomas: false });
  // Amanecer en el horizonte
  s += `<circle cx="210" cy="150" r="70" fill="#ffd98a" opacity=".18"/><circle cx="210" cy="150" r="46" fill="#ffe7a3" opacity=".35"/><circle cx="210" cy="150" r="28" fill="#f6c96a"/>
    <rect x="-900" y="150" width="${ANCHO + 1800}" height="${ALTO}" fill="url(#ef-s)"/>`;
  // Caminos al horizonte = pronósticos
  s += enlace("#/futuro/pronosticos", "Pronósticos", `<path d="M40 ${ALTO + 10} L200 152 L220 152 L150 ${ALTO + 10} Z" fill="${mezclar(P.arenaSuave, P.sup2, 0.3)}" opacity=".9"/>
    <path d="M95 ${ALTO + 10} L210 152" stroke="${P.fondo}" stroke-width="2" stroke-dasharray="8 8" opacity=".7"/>
    <path d="M160 ${ALTO + 10} L218 152 L232 152 L280 ${ALTO + 10} Z" fill="${mezclar(P.arenaSuave, P.sup2, 0.5)}" opacity=".6"/>
    ${texto(118, 196, "pronósticos", "p-nombre")}${texto(118, 210, "FMI y economistas", "p-chico")}`);
  // Planta que crece con monedas = inversiones
  if (esArgentina) s += enlace("#/futuro/inversiones", "Para pensar inversiones", `${sombra(258, 214, 16)}
    ${[0, 1, 2].map((k) => `<ellipse cx="258" cy="${212 - k * 4}" rx="11" ry="3.6" fill="${mezclar(P.arena, "#ffffff", 0.2)}" stroke="${mezclar(P.arena, P.tinta2, 0.3)}" stroke-width=".8"/>`).join("")}
    <path d="M258 202 q-2 -20 0 -34" stroke="${P.bueno}" stroke-width="3" fill="none"/><path d="M258 182 q-16 -4 -18 -16 q14 0 18 12" fill="${P.bueno}"/><path d="M258 174 q14 -6 18 -18 q-14 2 -18 14" fill="${P.bueno}"/>
    ${texto(258, 234, "inversiones", "p-nombre")}`);
  return s;
}

/** Escena chica de un área: su objeto en grande, en su paisaje, con cuántos mejoraron y empeoraron. */
export function escenaArea(area, cnt, puntaje) {
  const P = paleta(puntaje);
  const tono = cnt.b > cnt.m ? "bueno" : cnt.m > cnt.b ? "malo" : "neutro";
  let s = fondo(P, "ex", { horizonte: 150 });
  const dibujo = (OBJ[area.id] || OBJ.precios)(0, 0, colorTono(tono), P);
  s += `<g transform="translate(112 176) scale(1.8)">${dibujo}</g>`;
  const palabras = area.nombre.split(" "), corte = Math.ceil(palabras.length / 2);
  const lineas = area.nombre.length > 16 ? [palabras.slice(0, corte).join(" "), palabras.slice(corte).join(" ")] : [area.nombre];
  s += lineas.map((l, i) => texto(208, 104 + i * 20, l, "p-titulo-escena", "start")).join("") + `
    <text x="208" y="${108 + lineas.length * 20 + 8}" class="p-cuenta"><tspan class="bueno">↗ ${cnt.b}</tspan>  <tspan class="malo">↘ ${cnt.m}</tspan></text>
    ${texto(208, 108 + lineas.length * 20 + 26, "mejoraron · empeoraron", "p-chico", "start")}`;
  return s;
}

/** Pone una escena en pantalla: ocupa todo el ancho y se completa con cielo y suelo a los costados. */
export function montarEscena(contenedor, contenidoSvg, etiqueta) {
  const caja = el("div", { class: "escena-seccion" });
  contenedor.prepend(caja);
  const dibujar = () => {
    const ancho = ultimo || caja.clientWidth || innerWidth;
    const k = Math.min(ancho / ANCHO, ancho > 700 ? 1.3 : 1.5);
    const extra = Math.max(0, (ancho / k - ANCHO) / 2);
    caja.innerHTML = `<svg class="p-svg" viewBox="${f1(-extra)} 0 ${f1(ANCHO + 2 * extra)} ${ALTO}" width="${ancho}" height="${f1(ALTO * k)}" role="img" aria-label="${esc(etiqueta)}">${contenidoSvg}</svg>`;
  };
  let ultimo = 0;
  const alCambiar = () => { if (caja.clientWidth !== ultimo) { ultimo = caja.clientWidth; dibujar(); } };
  alCambiar();
  new ResizeObserver(alCambiar).observe(caja);
  return caja;
}
