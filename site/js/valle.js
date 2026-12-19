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

/** Dónde va cada cosa (celu vertical o PC a lo ancho): cielo con globo y barrilete, loma con la casa de gobierno,
    río con puente y puerto, camino con corredores, árbol frutal y picnic en el pasto. */
function disposicion(anchoDisp, altoDisp) {
  const aspecto = anchoDisp / Math.max(altoDisp, 1);
  if (aspecto < 0.95) {
    const H = 700, W = Math.max(360, Math.round(H * aspecto)), x = (f) => W * f;
    return { W, H, modo: "movil", e: 1.15, horizonte: 300, montes: [262, 292], cieloAlto: 230, pajaros: [x(0.45), 200],
      rio: [[0.6, 296], [0.64, 360], [0.6, 430], [0.68, 505], [0.78, 590], [0.86, 720]].map(([f, y]) => [x(f), y]), anchoRio: [8, 200],
      globo: [x(0.24), 112], barrilete: [x(0.8), 104], chico: [x(0.9), 372], gobierno: [x(0.2), 372],
      puente: [x(0.48), x(0.76), 432], camino: [x(0.0), x(0.52), 512, 478], arbol: [x(0.4), 384], picnic: [x(0.28), 622],
      puerto: [x(0.84), 566], barco: [x(0.7), 640] };
  }
  const H = 540, W = Math.round(H * Math.min(aspecto, 3)), x = (f) => W * f;
  return { W, H, modo: "ancho", e: 1.3, horizonte: 228, montes: [196, 222], cieloAlto: 170, pajaros: [x(0.4), 120],
    rio: [[0.52, 224], [0.56, 285], [0.52, 340], [0.6, 410], [0.72, 470], [0.84, 580]].map(([f, y]) => [x(f), y]), anchoRio: [10, 260],
    globo: [x(0.24), 92], barrilete: [x(0.78), 76], chico: [x(0.86), 290], gobierno: [x(0.13), 290],
    puente: [x(0.47), x(0.64), 288], camino: [x(0.2), x(0.44), 396, 356], arbol: [x(0.34), 268], picnic: [x(0.2), 440],
    puerto: [x(0.86), 420], barco: [x(0.73), 440] };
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
  const fondoRot = oscuro ? "rgba(18,22,34,.78)" : "rgba(255,255,255,.88)", tintaRot = oscuro ? "#eef0f6" : "#2b2a33";
  const rot = (id, x, y, nombre, piquito = "arriba") => { const c = d.conteo[id] || { b: 0, m: 0 }, tot = Math.max(c.b + c.m, 1);
    const w = Math.max(76, nombre.length * 7 + 22), x0 = x - w / 2, y0 = y - 12, h = 32, b0 = x0 + 26, b1 = x0 + w - 26, bw = b1 - b0;
    const pico = piquito === "arriba" ? `M${f1(x - 5)} ${f1(y0)} L${f1(x)} ${f1(y0 - 6)} L${f1(x + 5)} ${f1(y0)} Z` : `M${f1(x - 5)} ${f1(y0 + h)} L${f1(x)} ${f1(y0 + h + 6)} L${f1(x + 5)} ${f1(y0 + h)} Z`;
    return `<g class="v-rotulo"><path d="${pico}" fill="${fondoRot}"/><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(w)}" height="${h}" rx="9" fill="${fondoRot}"/>
      <text x="${f1(x)}" y="${f1(y0 + 13)}" text-anchor="middle" class="v-rot-n" fill="${tintaRot}">${esc(nombre)}</text>
      <rect x="${f1(b0)}" y="${f1(y0 + 19)}" width="${f1(bw)}" height="5" rx="2.5" fill="${tintaRot}" opacity=".18"/>
      ${c.b ? `<rect x="${f1(b0)}" y="${f1(y0 + 19)}" width="${f1((bw * c.b) / tot)}" height="5" rx="2.5" fill="${colorTono("bueno")}"/>` : ""}
      ${c.m ? `<rect x="${f1(b1 - (bw * c.m) / tot)}" y="${f1(y0 + 19)}" width="${f1((bw * c.m) / tot)}" height="5" rx="2.5" fill="${colorTono("malo")}"/>` : ""}
      <text x="${f1(x0 + 8)}" y="${f1(y0 + 25)}" class="v-rot-c" fill="${tintaRot}">↗${c.b}</text><text x="${f1(x0 + w - 8)}" y="${f1(y0 + 25)}" text-anchor="end" class="v-rot-c" fill="${tintaRot}">↘${c.m}</text></g>`; };
  const zona = (id, contenido, caja) => area(id) ? `<a href="#/area/${id}" aria-label="${esc(area(id).nombre)}" class="p-zona">${caja ? `<rect x="${f1(caja[0])}" y="${f1(caja[1])}" width="${f1(caja[2])}" height="${f1(caja[3])}" fill="transparent"/>` : ""}${contenido}</a>` : "";
  const sombraV = (x, y, rx) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx * 0.2)}" fill="#000" opacity=".16"/>`;
  const trazo = P.tinta2, e = L.e;
  const persona = (px, py, color, k = 1) => `<g fill="${color}"><circle cx="${f1(px)}" cy="${f1(py - 15 * k)}" r="${f1(3 * k)}"/><path d="M${f1(px - 3.2 * k)} ${f1(py - 5 * k)} v${f1(-5 * k)} a${f1(3.2 * k)} ${f1(3.2 * k)} 0 0 1 ${f1(6.4 * k)} 0 v${f1(5 * k)} z"/></g>`;

  // Globo aerostático (dinero y confianza): alto e inflado si hay confianza; bajo y flojo si no
  const [gx, gy0] = L.globo, tg = tonoDe("dinero"), gy = gy0 + (tg === "bueno" ? -12 : tg === "malo" ? 46 : 16), gr = (tg === "malo" ? 20 : 26) * e;
  const cg = col("dinero");
  s += zona("dinero", `<g class="v-globo">
    <path d="M${f1(gx - gr)} ${f1(gy)} a${f1(gr)} ${f1(gr * 1.1)} 0 1 1 ${f1(2 * gr)} 0 q0 ${f1(gr * 0.6)} ${f1(-gr * 0.55)} ${f1(gr * 1.05)} h${f1(-gr * 0.9)} q${f1(-gr * 0.55)} ${f1(-gr * 0.45)} ${f1(-gr * 0.55)} ${f1(-gr * 1.05)} z" fill="${cg}" stroke="${mezclar(cg, "#000000", 0.3)}"/>
    <path d="M${f1(gx)} ${f1(gy - gr * 1.1)} q${f1(-gr * 0.45)} ${f1(gr)} 0 ${f1(gr * 2.15)} M${f1(gx)} ${f1(gy - gr * 1.1)} q${f1(gr * 0.45)} ${f1(gr)} 0 ${f1(gr * 2.15)}" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="${f1(3 * e)}"/>
    <path d="M${f1(gx - gr * 0.45)} ${f1(gy + gr * 1.05)} l${f1(gr * 0.15)} ${f1(gr * 0.5)} M${f1(gx + gr * 0.45)} ${f1(gy + gr * 1.05)} l${f1(-gr * 0.15)} ${f1(gr * 0.5)}" stroke="${trazo}" stroke-width="1"/>
    <rect x="${f1(gx - gr * 0.32)}" y="${f1(gy + gr * 1.55)}" width="${f1(gr * 0.64)}" height="${f1(gr * 0.38)}" rx="2" fill="#a77b4b" stroke="#6b4b2a"/>
    ${tg !== "malo" ? `<path d="M${f1(gx - 3)} ${f1(gy + gr * 1.05)} q3 ${f1(-9 * e)} 6 0 z" fill="#ffb347" class="v-llama"/>` : ""}</g>
    ${rot("dinero", gx, gy + gr * 2.3, "Confianza")}`, [gx - gr - 6, gy - gr * 1.2, 2 * gr + 12, gr * 3.4]);

  // Barrilete (precios y dólar): "por las nubes" si empeoran; más bajo y tranquilo si mejoran
  const [kx, ky0] = L.barrilete, [chx, chy] = L.chico, tp = tonoDe("precios"), ky = ky0 + (tp === "malo" ? -26 : tp === "bueno" ? 40 : 10), cp = col("precios");
  const ks = 16 * e;
  s += zona("precios", `<path d="M${f1(kx)} ${f1(ky + ks * 1.3)} Q${f1((kx + chx) / 2 - 30)} ${f1((ky + chy) / 2 + 40)} ${f1(chx - 9)} ${f1(chy - 26 * e)}" fill="none" stroke="${trazo}" stroke-width=".9"/>
    <g class="v-barrilete" style="transform-origin:${f1(kx)}px ${f1(ky + ks * 1.3)}px"><path d="M${f1(kx)} ${f1(ky - ks)} L${f1(kx + ks * 0.8)} ${f1(ky)} L${f1(kx)} ${f1(ky + ks * 1.3)} L${f1(kx - ks * 0.8)} ${f1(ky)} Z" fill="${cp}" stroke="${mezclar(cp, "#000000", 0.3)}"/>
    <path d="M${f1(kx)} ${f1(ky - ks)} V${f1(ky + ks * 1.3)} M${f1(kx - ks * 0.8)} ${f1(ky)} H${f1(kx + ks * 0.8)}" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.2"/>
    <path d="M${f1(kx)} ${f1(ky + ks * 1.3)} q-8 10 -2 20 q6 10 -2 20" fill="none" stroke="${trazo}" stroke-width=".9"/>
    ${[0, 1, 2].map((k) => `<path d="M${f1(kx - 4 + (k % 2) * 2)} ${f1(ky + ks * 1.3 + 8 + k * 11)} l4 -2 l0 4 z" fill="${k % 2 ? "#ffffff" : cp}"/>`).join("")}</g>
    ${persona(chx, chy, "#e0a43a", 1.6 * e)}<line x1="${f1(chx - 2)}" y1="${f1(chy - 16 * e)}" x2="${f1(chx - 9)}" y2="${f1(chy - 26 * e)}" stroke="${trazo}" stroke-width="1.4"/>
    ${rot("precios", kx, ky - ks - 30, "Precios", "abajo")}`, [kx - ks - 8, ky - ks - 34, ks * 2 + 16, ks * 3 + 40]);

  // Casa de gobierno (Estado), sola en la loma, con su bandera
  const [gbx, gby] = L.gobierno, gw = 60 * e, gh = 44 * e, rosa = oscuro ? "#c99a9a" : "#f0bcbc";
  s += zona("estado", `<ellipse cx="${f1(gbx)}" cy="${f1(gby + 4)}" rx="${f1(gw * 0.9)}" ry="${f1(10 * e)}" fill="${mezclar(suelo[0], "#ffffff", 0.08)}"/>
    <rect x="${f1(gbx - gw / 2)}" y="${f1(gby - gh)}" width="${f1(gw)}" height="${f1(gh)}" fill="${rosa}" stroke="${trazo}"/>
    <rect x="${f1(gbx - 9 * e)}" y="${f1(gby - gh - 14 * e)}" width="${f1(18 * e)}" height="${f1(14 * e)}" fill="${rosa}" stroke="${trazo}"/>
    <line x1="${f1(gbx)}" y1="${f1(gby - gh - 14 * e)}" x2="${f1(gbx)}" y2="${f1(gby - gh - 36 * e)}" stroke="${trazo}" stroke-width="1.2"/>
    <g class="v-bandera" style="transform-origin:${f1(gbx)}px ${f1(gby - gh - 32 * e)}px"><path d="M${f1(gbx)} ${f1(gby - gh - 36 * e)} h${f1(17 * e)} v${f1(4 * e)} h${f1(-17 * e)} z" fill="#74acdf"/><path d="M${f1(gbx)} ${f1(gby - gh - 32 * e)} h${f1(17 * e)} v${f1(4 * e)} h${f1(-17 * e)} z" fill="#ffffff"/><path d="M${f1(gbx)} ${f1(gby - gh - 28 * e)} h${f1(17 * e)} v${f1(4 * e)} h${f1(-17 * e)} z" fill="#74acdf"/></g>
    ${[-0.33, -0.11, 0.11, 0.33].map((f) => `<rect x="${f1(gbx + f * gw - 3.5 * e)}" y="${f1(gby - gh + 8 * e)}" width="${f1(7 * e)}" height="${f1(10 * e)}" rx="2" fill="${oscuro ? "#ffd27a" : "#dbe9f2"}" stroke="${trazo}" stroke-width=".6"/>`).join("")}
    <rect x="${f1(gbx - 6 * e)}" y="${f1(gby - 15 * e)}" width="${f1(12 * e)}" height="${f1(15 * e)}" fill="${mezclar(rosa, "#5a3d22", 0.6)}"/>
    <rect x="${f1(gbx - gw / 2)}" y="${f1(gby - gh + 22 * e)}" width="${f1(gw)}" height="${f1(4 * e)}" fill="${col("estado")}"/>${rot("estado", gbx, gby + 22, "Estado")}`, [gbx - gw / 2, gby - gh - 40, gw, gh + 70]);

  // Puente (deuda), con autos cruzando
  const [px0, px1, py] = L.puente, cDeuda = col("deuda");
  const pCentro = (px0 + px1) / 2, tA = px0 + (px1 - px0) * 0.18, tB = px1 - (px1 - px0) * 0.18;
  s += zona("deuda", `${sombraV(pCentro, py + 8, (px1 - px0) / 2)}
    <path d="M${f1(px0)} ${py} L${f1(px1)} ${py}" stroke="#7d6a55" stroke-width="5"/>
    <rect x="${f1(tA - 2.5)}" y="${py - 34}" width="5" height="36" fill="#6f665c"/><rect x="${f1(tB - 2.5)}" y="${py - 34}" width="5" height="36" fill="#6f665c"/>
    <path d="M${f1(px0)} ${py - 2} Q${f1(tA)} ${py - 36} ${f1(tA)} ${py - 34} Q${f1(pCentro)} ${py - 6} ${f1(tB)} ${py - 34} Q${f1(tB)} ${py - 36} ${f1(px1)} ${py - 2}" fill="none" stroke="${cDeuda}" stroke-width="2.2"/>
    ${Array.from({ length: 9 }, (_, k) => { const xx = tA + ((tB - tA) * (k + 1)) / 10, t = (xx - tA) / (tB - tA), yy = py - 34 + 28 * (1 - Math.pow(2 * t - 1, 2)); return `<line x1="${f1(xx)}" y1="${f1(yy)}" x2="${f1(xx)}" y2="${py}" stroke="${cDeuda}" stroke-width="1"/>`; }).join("")}
    <g class="v-auto" style="--recorrido:${f1(px1 - px0 - 16)}px"><rect x="${f1(px0 + 2)}" y="${py - 7}" width="11" height="5" rx="2" fill="#e8b04a"/></g>
    <g class="v-auto dos" style="--recorrido:${f1(px1 - px0 - 16)}px"><rect x="${f1(px0 + 2)}" y="${py - 7}" width="11" height="5" rx="2" fill="#5f9fd9"/></g>
    ${rot("deuda", pCentro, py - 58, "Deuda", "abajo")}`, [px0, py - 62, px1 - px0, 70]);

  // Camino junto al río con gente corriendo (actividad): corren si crece, caminan cansados si cae
  const [cmx0, cmx1, cmy0, cmy1] = L.camino, ta = tonoDe("actividad"), ca = col("actividad");
  s += `<path d="M${f1(cmx0 - 20)} ${cmy0} Q${f1((cmx0 + cmx1) / 2)} ${f1((cmy0 + cmy1) / 2 + 6)} ${f1(cmx1)} ${cmy1}" stroke="${mezclar(P.sup2, "#b8a98f", 0.55)}" stroke-width="${f1(9 * e)}" fill="none" stroke-linecap="round"/>`;
  const corredor = (cx, cy, k, i) => ta === "malo"
    ? `<g class="v-camina" style="animation-delay:-${i * 0.3}s">${persona(cx, cy, ca, k)}</g>`
    : `<g class="v-corre" style="animation-delay:-${i * 0.25}s" fill="${ca}" stroke="${ca}"><circle cx="${f1(cx + 2 * k)}" cy="${f1(cy - 15 * k)}" r="${f1(3 * k)}" stroke="none"/>
      <path d="M${f1(cx)} ${f1(cy - 11 * k)} l${f1(2 * k)} ${f1(6 * k)}" stroke-width="${f1(3.4 * k)}" stroke-linecap="round"/>
      <path d="M${f1(cx + 2 * k)} ${f1(cy - 5 * k)} l${f1(-5 * k)} ${f1(5 * k)} M${f1(cx + 2 * k)} ${f1(cy - 5 * k)} l${f1(5 * k)} ${f1(4 * k)}" stroke-width="${f1(1.8 * k)}" stroke-linecap="round" fill="none"/>
      <path d="M${f1(cx)} ${f1(cy - 9 * k)} l${f1(-4 * k)} ${f1(2 * k)} M${f1(cx + 1 * k)} ${f1(cy - 9 * k)} l${f1(4 * k)} ${f1(-2 * k)}" stroke-width="${f1(1.5 * k)}" stroke-linecap="round" fill="none"/></g>`;
  const pasos = [0.15, 0.35, 0.55, 0.75];
  s += zona("actividad", pasos.map((t, i) => { const cx = cmx0 + (cmx1 - cmx0) * t, cy = cmy0 + (cmy1 - cmy0) * t - 2; return corredor(cx, cy, 1.15 * e * (0.9 + (i % 2) * 0.15), i); }).join("")
    + rot("actividad", (cmx0 + cmx1) / 2, (cmy0 + cmy1) / 2 + 26, "Actividad"), [cmx0, Math.min(cmy0, cmy1) - 30, cmx1 - cmx0, 60]);

  {
  // Árbol frutal (bolsillo): muchas frutas si alcanza; pocas, y alguna en el suelo, si no
  const [ax, ay] = L.arbol, e = L.e * 0.72, tb = tonoDe("bolsillo"), frutas = tb === "bueno" ? 10 : tb === "malo" ? 3 : 6, copa = 34 * e;
  const verdeCopa = mezclar(suelo[0], "#2f6b3a", 0.55);
  let fr = "";
  for (let k = 0; k < frutas; k++) { const a = k * 2.4, rr = copa * (0.35 + (k % 3) * 0.18); fr += `<circle cx="${f1(ax + Math.cos(a) * rr)}" cy="${f1(ay - 58 * e + Math.sin(a) * rr * 0.75)}" r="${f1(3.4 * e)}" fill="#e0533b" stroke="#9e2f1f" stroke-width=".6"/>`; }
  const caidas = tb === "malo" ? `<circle cx="${f1(ax + 22 * e)}" cy="${f1(ay - 2)}" r="${f1(3.4 * e)}" fill="#b5542f"/><circle cx="${f1(ax - 18 * e)}" cy="${f1(ay - 1)}" r="${f1(3.4 * e)}" fill="#b5542f"/>` : "";
  s += zona("bolsillo", `${sombraV(ax, ay + 1, copa)}<path d="M${f1(ax - 5 * e)} ${ay} q2 ${f1(-20 * e)} 1 ${f1(-36 * e)} h${f1(8 * e)} q-1 ${f1(16 * e)} 1 ${f1(36 * e)} z" fill="#7a5a3a"/>
    <circle cx="${f1(ax)}" cy="${f1(ay - 58 * e)}" r="${f1(copa)}" fill="${verdeCopa}"/><circle cx="${f1(ax - copa * 0.55)}" cy="${f1(ay - 46 * e)}" r="${f1(copa * 0.6)}" fill="${mezclar(verdeCopa, "#000000", 0.12)}"/>
    <circle cx="${f1(ax + copa * 0.55)}" cy="${f1(ay - 48 * e)}" r="${f1(copa * 0.58)}" fill="${mezclar(verdeCopa, "#000000", 0.06)}"/><circle cx="${f1(ax - copa * 0.3)}" cy="${f1(ay - 70 * e)}" r="${f1(copa * 0.3)}" fill="#ffffff" opacity=".12"/>
    ${fr}${caidas}${rot("bolsillo", ax, ay + 24, "Bolsillo")}`, [ax - copa - 6, ay - 58 * e - copa, 2 * copa + 12, copa * 2 + 60]);

  }
  // Picnic (social): una familia en el pasto
  const [pkx, pky] = L.picnic, cs = col("social");
  s += zona("social", `<ellipse cx="${f1(pkx)}" cy="${f1(pky)}" rx="${f1(30 * e)}" ry="${f1(8 * e)}" fill="#ffffff"/>
    ${[-2, -1, 0, 1, 2].map((k) => `<line x1="${f1(pkx + k * 11 * e)}" y1="${f1(pky - 7 * e)}" x2="${f1(pkx + k * 11 * e)}" y2="${f1(pky + 7 * e)}" stroke="#e0533b" stroke-width="${f1(3 * e)}" opacity=".7"/>`).join("")}
    ${persona(pkx - 20 * e, pky + 2, cs, 1.5 * e)}${persona(pkx + 18 * e, pky + 2, mezclar(cs, "#000000", 0.15), 1.6 * e)}${persona(pkx - 4 * e, pky + 4, cs, 1 * e)}
    <rect x="${f1(pkx + 2 * e)}" y="${f1(pky - 8 * e)}" width="${f1(9 * e)}" height="${f1(6 * e)}" rx="1.5" fill="#a77b4b"/>${rot("social", pkx, pky + 22, "Social")}`, [pkx - 40 * e, pky - 30 * e, 80 * e, 60 * e]);

  // Puerto (comercio): muelle, grúa, contenedores y el barco
  const [ptx, pty] = L.puerto, [bcx, bcy] = L.barco;
  s += zona("comercio", `<rect x="${f1(ptx - 34 * e)}" y="${f1(pty - 6)}" width="${f1(60 * e)}" height="8" fill="#8a6a4a"/>${[0, 1, 2].map((k) => `<rect x="${f1(ptx - 30 * e + k * 22 * e)}" y="${f1(pty + 2)}" width="3" height="10" fill="#6b5136"/>`).join("")}
    ${[["#c0533b", 0, 0], ["#2f7cc4", 14, 0], ["#e0b85a", 7, -9]].map(([cc, dx, dy]) => `<rect x="${f1(ptx - 26 * e + dx * e)}" y="${f1(pty - 15 + dy * e)}" width="${f1(13 * e)}" height="${f1(9 * e)}" fill="${cc}" stroke="${trazo}" stroke-width=".6"/>`).join("")}
    <path d="M${f1(ptx + 12 * e)} ${f1(pty - 6)} v${f1(-46 * e)}" stroke="#e0a43a" stroke-width="${f1(2.4 * e)}" fill="none"/>
    <g class="v-grua" style="transform-origin:${f1(ptx + 12 * e)}px ${f1(pty - 52 * e)}px"><path d="M${f1(ptx + 18 * e)} ${f1(pty - 52 * e)} h${f1(-36 * e)} M${f1(ptx - 12 * e)} ${f1(pty - 52 * e)} v${f1(14 * e)}" stroke="#e0a43a" stroke-width="${f1(2.4 * e)}" fill="none"/>
    <rect x="${f1(ptx - 16 * e)}" y="${f1(pty - 38 * e)}" width="${f1(9 * e)}" height="${f1(6 * e)}" fill="${col("comercio")}"/></g>
    <g transform="translate(${f1(bcx)} ${f1(bcy)})"><g class="v-barco"><g transform="scale(${1.7 * e})">${OBJ.comercio(0, 0, col("comercio"), P)}</g></g></g>
    ${rot("comercio", bcx, bcy + 24, "Comercio")}`, [Math.min(ptx - 40, bcx - 50), pty - 70 * e, 140 * e, 120 * e]);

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
