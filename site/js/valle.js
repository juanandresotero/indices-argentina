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

/** Dónde va cada cosa (celu vertical o PC a lo ancho). Un pueblo-puerto junto al río. */
function disposicion(anchoDisp, altoDisp) {
  const aspecto = anchoDisp / Math.max(altoDisp, 1);
  if (aspecto < 0.95) {
    const H = 700, W = Math.max(360, Math.round(H * aspecto)), x = (f) => W * f;
    return { W, H, modo: "movil", horizonte: 300, montes: [262, 292], cieloAlto: 230, pajaros: [x(0.3), 140],
      rio: [[0.6, 296], [0.64, 360], [0.6, 425], [0.68, 505], [0.8, 590], [0.88, 720]].map(([f, y]) => [x(f), y]), anchoRio: [8, 190],
      puente: [x(0.47), x(0.8), 362], fabrica: [x(0.86), 452], campos: [x(0.72), x(1.05), 392, 430],
      calle: [x(0.02), x(0.56), 462], banco: x(0.1), gobierno: x(0.28), almacen: x(0.46), plaza: [x(0.25), 548], barrio: [x(0.08), 640],
      puerto: [x(0.5), 662], barco: [x(0.76), 612] };
  }
  const H = 540, W = Math.round(H * Math.min(aspecto, 3)), x = (f) => W * f;
  return { W, H, modo: "ancho", horizonte: 228, montes: [196, 222], cieloAlto: 170, pajaros: [x(0.3), 100],
    rio: [[0.52, 224], [0.56, 285], [0.52, 340], [0.6, 410], [0.72, 470], [0.84, 580]].map(([f, y]) => [x(f), y]), anchoRio: [10, 260],
    puente: [x(0.47), x(0.64), 288], fabrica: [x(0.82), 350], campos: [x(0.66), x(1.05), 300, 335],
    calle: [x(0.06), x(0.46), 352], banco: x(0.12), gobierno: x(0.24), almacen: x(0.37), plaza: [x(0.2), 430], barrio: [x(0.06), 510],
    puerto: [x(0.56), 498], barco: [x(0.74), 452] };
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
  // ---------- Cada área en su lugar, con contexto ----------
  const tonoDe = (id) => { const c = d.conteo[id]; return !c ? "neutro" : c.b > c.m ? "bueno" : c.m > c.b ? "malo" : "neutro"; };
  const col = (id) => colorTono(tonoDe(id));
  const area = (id) => d.areas.find((a) => a.id === id);
  const rot = (id, x, y, nombre) => { const c = d.conteo[id] || { b: 0, m: 0 };
    return texto(x, y, nombre, "p-nombre") + `<text x="${f1(x)}" y="${f1(y + 15)}" text-anchor="middle" class="p-cuenta-chica"><tspan class="bueno">↗${c.b}</tspan>  <tspan class="malo">↘${c.m}</tspan></text>`; };
  const zona = (id, contenido, caja) => area(id) ? `<a href="#/area/${id}" aria-label="${esc(area(id).nombre)}" class="p-zona">${caja ? `<rect x="${f1(caja[0])}" y="${f1(caja[1])}" width="${f1(caja[2])}" height="${f1(caja[3])}" fill="transparent"/>` : ""}${contenido}</a>` : "";
  const sombraV = (x, y, rx) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx * 0.2)}" fill="#000" opacity=".16"/>`;
  const muro = oscuro ? "#cdbf9f" : "#efe2c2", trazo = P.tinta2, e = L.modo === "movil" ? 1.12 : 1.25;

  // Campos sembrados detrás de la fábrica (actividad)
  const [cx0, cx1, cy0, cy1] = L.campos;
  for (let k = 0; k < 4; k++) {
    const y0 = cy0 + (k * (cy1 - cy0)) / 4, y1 = y0 + (cy1 - cy0) / 4;
    s += `<path d="M${f1(cx0 + k * 6)} ${f1(y1)} L${f1(cx1)} ${f1(y1)} L${f1(cx1)} ${f1(y0)} L${f1(cx0 + k * 6 + 10)} ${f1(y0)} Z" fill="${k % 2 ? mezclar(suelo[0], "#c9a64a", 0.35) : mezclar(suelo[0], col("actividad"), 0.25)}" opacity=".85"/>`;
  }
  // Puente (deuda): lo que nos financia para cruzar; los tirantes se pintan verde o coral
  const [px0, px1, py] = L.puente, cDeuda = col("deuda");
  const pCentro = (px0 + px1) / 2, tA = px0 + (px1 - px0) * 0.18, tB = px1 - (px1 - px0) * 0.18;
  s += zona("deuda", `${sombraV(pCentro, py + 8, (px1 - px0) / 2)}
    <path d="M${f1(px0)} ${py} L${f1(px1)} ${py}" stroke="#7d6a55" stroke-width="5"/>
    <path d="M${f1(px0)} ${py + 3} L${f1(px1)} ${py + 3}" stroke="${mezclar("#7d6a55", "#000000", 0.3)}" stroke-width="1.5"/>
    <rect x="${f1(tA - 2.5)}" y="${py - 34}" width="5" height="36" fill="#6f665c"/><rect x="${f1(tB - 2.5)}" y="${py - 34}" width="5" height="36" fill="#6f665c"/>
    <path d="M${f1(px0)} ${py - 2} Q${f1(tA)} ${py - 36} ${f1(tA)} ${py - 34} Q${f1(pCentro)} ${py - 6} ${f1(tB)} ${py - 34} Q${f1(tB)} ${py - 36} ${f1(px1)} ${py - 2}" fill="none" stroke="${cDeuda}" stroke-width="2.2"/>
    ${Array.from({ length: 9 }, (_, k) => { const xx = tA + ((tB - tA) * (k + 1)) / 10, t = (xx - tA) / (tB - tA), yy = py - 34 + 28 * (1 - Math.pow(2 * t - 1, 2)); return `<line x1="${f1(xx)}" y1="${f1(yy)}" x2="${f1(xx)}" y2="${py}" stroke="${cDeuda}" stroke-width="1"/>`; }).join("")}
    <g class="v-auto" style="--recorrido:${f1(px1 - px0 - 16)}px"><rect x="${f1(px0 + 2)}" y="${py - 7}" width="11" height="5" rx="2" fill="#e8b04a"/><rect x="${f1(px0 + 4)}" y="${py - 10}" width="6" height="3" rx="1" fill="#e8b04a"/></g>
    <g class="v-auto dos" style="--recorrido:${f1(px1 - px0 - 16)}px"><rect x="${f1(px0 + 2)}" y="${py - 7}" width="11" height="5" rx="2" fill="#5f9fd9"/><rect x="${f1(px0 + 5)}" y="${py - 10}" width="6" height="3" rx="1" fill="#5f9fd9"/></g>
    ${rot("deuda", pCentro, py - 44, "Deuda")}`, [px0, py - 62, px1 - px0, 70]);
  // Fábrica (actividad)
  const [fx, fy] = L.fabrica;
  s += zona("actividad", `<g transform="translate(${f1(fx)} ${f1(fy)}) scale(${1.35 * e})">${OBJ.actividad(0, 0, col("actividad"), P)}</g>${rot("actividad", fx, fy + 18, "Actividad")}`, [fx - 50, fy - 80, 100, 110]);
  // Calle del pueblo: vereda y los edificios uno al lado del otro
  const [vx0, vx1, vy] = L.calle;
  // Horizonte de ciudad detrás de la calle (le da profundidad); de noche, ventanas prendidas
  {
    let semilla = 5; const az = () => ((semilla = (semilla * 9301 + 49297) % 233280) / 233280);
    const fondoEd = mezclar(lejos[0], P.fondo, oscuro ? 0.25 : 0.1), luz = oscuro ? "#ffd27a" : "#dbe9f2";
    for (let xx = vx0 - 10; xx < vx1 + 10;) {
      const w = 14 + az() * 16, h = 26 + az() * 46 * e, top = vy - 40 * e - h;
      s += `<rect x="${f1(xx)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h + 40 * e)}" fill="${fondoEd}"/>`;
      for (let fy = top + 5; fy < vy - 44 * e; fy += 7) for (let fx = xx + 3; fx < xx + w - 4; fx += 6) if (az() < (oscuro ? 0.45 : 0.3)) s += `<rect x="${f1(fx)}" y="${f1(fy)}" width="2.4" height="3" fill="${luz}" opacity="${oscuro ? 0.9 : 0.6}"/>`;
      xx += w + 2 + az() * 6;
    }
  }
  // Camino del pueblo al puente
  s += `<path d="M${f1(vx1 - 10)} ${vy + 6} Q${f1((vx1 + L.puente[0]) / 2)} ${f1((vy + L.puente[2]) / 2 + 10)} ${f1(L.puente[0] + 4)} ${L.puente[2] + 3}" stroke="${mezclar(P.sup2, "#9a8f80", 0.5)}" stroke-width="${f1(7 * e)}" fill="none" stroke-linecap="round" opacity=".85"/>`;
  s += `<rect x="${f1(vx0)}" y="${vy}" width="${f1(vx1 - vx0)}" height="7" fill="${mezclar(P.sup2, "#9a8f80", 0.4)}"/><rect x="${f1(vx0)}" y="${vy + 7}" width="${f1(vx1 - vx0)}" height="3" fill="${mezclar(P.sup2, "#000000", 0.15)}"/>`;
  // Faroles en la vereda (de noche alumbran) y árboles en las puntas
  const farol = (fx) => `<rect x="${f1(fx - 1)}" y="${f1(vy - 30 * e)}" width="2" height="${f1(30 * e)}" fill="#3d3f42"/><rect x="${f1(fx - 3.5)}" y="${f1(vy - 34 * e)}" width="7" height="5" rx="1.5" fill="${oscuro ? "#ffe39a" : "#e8e2c8"}"/>${oscuro ? `<circle cx="${f1(fx)}" cy="${f1(vy - 30 * e)}" r="${f1(14 * e)}" fill="#ffd27a" opacity=".22"/>` : ""}`;
  s += [L.banco + 34 * e, L.gobierno + 40 * e, L.almacen + 38 * e].map(farol).join("");
  const arbolito = (tx, ty, k2) => `<rect x="${f1(tx - 1.5)}" y="${f1(ty - 14 * k2)}" width="3" height="${f1(14 * k2)}" fill="#7a5a3a"/><circle cx="${f1(tx)}" cy="${f1(ty - 18 * k2)}" r="${f1(9 * k2)}" fill="${mezclar(suelo[0], "#2f6b3a", 0.55)}"/><circle cx="${f1(tx - 3 * k2)}" cy="${f1(ty - 21 * k2)}" r="${f1(4 * k2)}" fill="#ffffff" opacity=".15"/>`;
  s += arbolito(vx0 + 4, vy, e) + arbolito(vx1 + 6, vy + 4, e * 0.9);

  // Banco (dinero y confianza): columnas y frontón
  const bx = L.banco, bw = 56 * e, bh = 44 * e;
  s += zona("dinero", `<rect x="${f1(bx - bw / 2)}" y="${f1(vy - bh)}" width="${f1(bw)}" height="${f1(bh)}" fill="${muro}" stroke="${trazo}"/>
    <path d="M${f1(bx - bw / 2 - 4)} ${f1(vy - bh)} L${f1(bx)} ${f1(vy - bh - 18 * e)} L${f1(bx + bw / 2 + 4)} ${f1(vy - bh)} Z" fill="${mezclar(muro, "#7a5a3a", 0.2)}" stroke="${trazo}"/>
    ${[-0.33, -0.11, 0.11, 0.33].map((f) => `<rect x="${f1(bx + f * bw - 3 * e)}" y="${f1(vy - bh + 6)}" width="${f1(6 * e)}" height="${f1(bh - 10)}" fill="#ffffff" stroke="${trazo}" stroke-width=".6"/>`).join("")}
    <circle cx="${f1(bx)}" cy="${f1(vy - bh - 7 * e)}" r="${f1(4 * e)}" fill="${col("dinero")}"/>
    <text x="${f1(bx)}" y="${f1(vy - bh + 5)}" text-anchor="middle" class="p-letrero">BANCO</text>${rot("dinero", bx, vy + 24, "Dinero")}`, [bx - bw / 2, vy - bh - 20, bw, bh + 50]);
  // Casa de gobierno (Estado): rosada, con bandera y balcón
  const gx = L.gobierno, gw = 64 * e, gh = 52 * e, rosa = oscuro ? "#c99a9a" : "#f0bcbc";
  s += zona("estado", `<rect x="${f1(gx - gw / 2)}" y="${f1(vy - gh)}" width="${f1(gw)}" height="${f1(gh)}" fill="${rosa}" stroke="${trazo}"/>
    <rect x="${f1(gx - 9 * e)}" y="${f1(vy - gh - 14 * e)}" width="${f1(18 * e)}" height="${f1(14 * e)}" fill="${rosa}" stroke="${trazo}"/>
    <line x1="${f1(gx)}" y1="${f1(vy - gh - 14 * e)}" x2="${f1(gx)}" y2="${f1(vy - gh - 34 * e)}" stroke="${trazo}" stroke-width="1.2"/>
    <path d="M${f1(gx)} ${f1(vy - gh - 34 * e)} h${f1(16 * e)} v${f1(4 * e)} h${f1(-16 * e)} z" fill="#74acdf"/><path d="M${f1(gx)} ${f1(vy - gh - 30 * e)} h${f1(16 * e)} v${f1(4 * e)} h${f1(-16 * e)} z" fill="#ffffff"/><path d="M${f1(gx)} ${f1(vy - gh - 26 * e)} h${f1(16 * e)} v${f1(4 * e)} h${f1(-16 * e)} z" fill="#74acdf"/>
    ${[-0.36, -0.18, 0, 0.18, 0.36].map((f) => `<rect x="${f1(gx + f * gw - 3.5 * e)}" y="${f1(vy - gh + 9 * e)}" width="${f1(7 * e)}" height="${f1(10 * e)}" rx="2" fill="${oscuro ? "#ffd27a" : "#dbe9f2"}" stroke="${trazo}" stroke-width=".6"/>`).join("")}
    <rect x="${f1(gx - 6 * e)}" y="${f1(vy - 16 * e)}" width="${f1(12 * e)}" height="${f1(16 * e)}" fill="${mezclar(rosa, "#5a3d22", 0.6)}"/>
    <rect x="${f1(gx - gw / 2)}" y="${f1(vy - gh + 25 * e)}" width="${f1(gw)}" height="${f1(4 * e)}" fill="${col("estado")}"/>${rot("estado", gx, vy + 24, "Estado")}`, [gx - gw / 2, vy - gh - 36, gw, gh + 66]);
  // Almacén (precios)
  const ax = L.almacen;
  s += zona("precios", `<g transform="translate(${f1(ax)} ${f1(vy)}) scale(${1.25 * e})">${OBJ.precios(0, 0, col("precios"), P)}</g>${rot("precios", ax, vy + 24, "Precios")}`, [ax - 40, vy - 60, 90, 90]);
  // Plaza (social): gente, un árbol y un banco de plaza
  const [plx, ply] = L.plaza;
  s += zona("social", `<ellipse cx="${f1(plx)}" cy="${f1(ply + 2)}" rx="${f1(70 * e)}" ry="${f1(12 * e)}" fill="${mezclar(P.sup2, "#b8a98f", 0.5)}" opacity=".8"/>
    <rect x="${f1(plx - 58 * e)}" y="${f1(ply - 28 * e)}" width="${f1(4 * e)}" height="${f1(28 * e)}" fill="#7a5a3a"/><circle cx="${f1(plx - 56 * e)}" cy="${f1(ply - 34 * e)}" r="${f1(13 * e)}" fill="${mezclar(suelo[0], "#2f6b3a", 0.5)}"/>
    <rect x="${f1(plx + 34 * e)}" y="${f1(ply - 9 * e)}" width="${f1(22 * e)}" height="${f1(3 * e)}" fill="#7a5a3a"/><rect x="${f1(plx + 36 * e)}" y="${f1(ply - 6 * e)}" width="${f1(2 * e)}" height="${f1(6 * e)}" fill="#5a3d22"/><rect x="${f1(plx + 52 * e)}" y="${f1(ply - 6 * e)}" width="${f1(2 * e)}" height="${f1(6 * e)}" fill="#5a3d22"/>
    <g transform="translate(${f1(plx - 8)} ${f1(ply)}) scale(${1.2 * e})"><g class="v-gente">${OBJ.social(0, 0, col("social"), P)}</g></g>${rot("social", plx, ply + 20, "Social")}`, [plx - 75 * e, ply - 50 * e, 150 * e, 80 * e]);
  // Barrio (bolsillo): tres casas desparejas
  const [brx, bry] = L.barrio;
  s += zona("bolsillo", [[0, 0, 1], [48, -10, 0.8], [92, 4, 1.05]].map(([dx, dy, k2]) => `<g transform="translate(${f1(brx + 22 * e + dx * e)} ${f1(bry + dy)}) scale(${1.15 * k2 * e})">${OBJ.bolsillo(0, 0, col("bolsillo"), P)}</g>`).join("")
    + rot("bolsillo", brx + 70 * e, bry + 20, "Bolsillo"), [brx, bry - 60, 150 * e, 90]);
  // Puerto (comercio): muelle, grúa, contenedores y el barco
  const [ptx, pty] = L.puerto, [bcx, bcy] = L.barco;
  s += zona("comercio", `<rect x="${f1(ptx - 8)}" y="${f1(pty - 6)}" width="${f1(70 * e)}" height="${f1(8)}" fill="#8a6a4a"/>${[0, 1, 2].map((k) => `<rect x="${f1(ptx + k * 22 * e)}" y="${f1(pty + 2)}" width="3" height="10" fill="#6b5136"/>`).join("")}
    ${[["#c0533b", 0, 0], ["#2f7cc4", 14, 0], ["#e0b85a", 7, -9]].map(([cc, dx, dy]) => `<rect x="${f1(ptx + 4 + dx * e)}" y="${f1(pty - 15 + dy * e)}" width="${f1(13 * e)}" height="${f1(9 * e)}" fill="${cc}" stroke="${trazo}" stroke-width=".6"/>`).join("")}
    <path d="M${f1(ptx + 46 * e)} ${f1(pty - 6)} v${f1(-46 * e)}" stroke="#e0a43a" stroke-width="${f1(2.4 * e)}" fill="none"/>
    <g class="v-grua" style="transform-origin:${f1(ptx + 46 * e)}px ${f1(pty - 52 * e)}px"><path d="M${f1(ptx + 40 * e)} ${f1(pty - 52 * e)} h${f1(36 * e)} M${f1(ptx + 70 * e)} ${f1(pty - 52 * e)} v${f1(14 * e)}" stroke="#e0a43a" stroke-width="${f1(2.4 * e)}" fill="none"/>
    <rect x="${f1(ptx + 66 * e)}" y="${f1(pty - 38 * e)}" width="${f1(9 * e)}" height="${f1(6 * e)}" fill="${col("comercio")}"/></g>
    <g transform="translate(${f1(bcx)} ${f1(bcy)})"><g class="v-barco"><g transform="scale(${1.7 * e})">${OBJ.comercio(0, 0, col("comercio"), P)}</g></g></g>
    ${rot("comercio", bcx, bcy + 22, "Comercio")}`, [ptx - 10, pty - 70 * e, bcx - ptx + 70 * e, 100 * e]);

  // Rótulo del lugar
  s += texto(W / 2, L.horizonte - 40, "el país por áreas", "p-mini");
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

function datosDelValle(r, visibles) {
  const conteo = {};
  for (const i of visibles) { const t = entendimiento(i).tono; conteo[i.area] ??= { b: 0, m: 0 }; if (t === "bueno") conteo[i.area].b++; if (t === "malo") conteo[i.area].m++; }
  return { areas: r.areas, conteo, clima: climaDe(visibles), real: prefs().colores !== "app" };
}

/** Dibuja el valle adentro de una caja (por ejemplo, la hoja "Todos los datos" del inicio), ocupándola entera. */
export function dibujarValleEn(caja, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const d = datosDelValle(r, visibles);
  const w = caja.clientWidth || innerWidth, h = caja.clientHeight || innerHeight * 0.7;
  const L = disposicion(w, h), escala = Math.min(w / L.W, h / L.H);
  const margen = [Math.max(0, (w / escala - L.W) / 2), Math.max(0, (h / escala - L.H) / 2), Math.max(0, (h / escala - L.H) / 2)];
  const lienzo = el("div", { class: "escena" });
  lienzo.style.width = `${L.W + 2 * margen[0]}px`;
  lienzo.style.height = `${L.H + margen[1] + margen[2]}px`;
  lienzo.style.zoom = String(escala);
  lienzo.innerHTML = valle(d, L, margen);
  caja.replaceChildren(lienzo);
}

export async function pantallaValle(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const d = datosDelValle(r, visibles);
  const caja = el("div", { class: "escena" });
  const marco = el("div", { class: "marco-escena" }, caja);
  const hoja = hojaDatos(r, visibles, series);
  poner(contenedor, marco, hoja);
  dibujar(caja, d);
  hoja.style.setProperty("--color-suelo", d.colorSuelo);
}
