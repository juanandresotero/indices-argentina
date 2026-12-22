/* Regla de este dibujo (la misma de la tapa): CADA PIEZA ES UN DATO. Cada área tiene tantas piezas como indicadores:
   gajos del globo, moñitos del barrilete, columnas, tirantes del puente, personas de la carrera, frutas, gente del picnic, contenedores.
   Verde = mejoró · coral = empeoró · gris = quedó igual o no tiene un "mejor". */
/* Lugar 2: "el valle de las áreas". La pantalla de Datos es un valle con un río y cada área del país es un lugar:
   comercio = barco en el río (que baja hacia el mundo) · deuda = ancla en el muelle · dinero = banco · Estado = balanza ·
   precios = almacén · actividad = fábrica · social = gente en la plaza · bolsillo = casas · educación = escuela. Mismo cielo y clima que el inicio. */
import { el, css, prefs, poner } from "./util.js";
import { cieloYClima, coloresReales, mezclar, esOscuro, cordillera, capas } from "./paisaje.js";
import { paralaje } from "./paralaje.js";
import { OBJ } from "./escenas.js";
import { colorTono } from "./formas.js";
import { entendimiento } from "./tarjetas.js";
import { todasLasSeries } from "./datos.js";
import { climaDeTodos } from "./clima.js";
import { hojaDatos } from "./pantallas/inicio.js";
import { PAIS } from "./pais.js";

/** La bandera del país en el mástil del Estado: Argentina con sus tres franjas y el sol; Uruguay con sus nueve franjas
    y el sol en el cantón blanco. x, y = esquina de arriba (pegada al mástil); an, al = tamaño. */
function banderaEstado(x, y, an, al) {
  const r = (x0, y0, w, h, c) => `<path d="M${f1(x0)} ${f1(y0)} h${f1(w)} v${f1(h)} h${f1(-w)} z" fill="${c}"/>`;
  if (PAIS.codigo === "URY") {
    const fr = al / 9;
    return Array.from({ length: 9 }, (_, i) => r(x, y + i * fr, an, fr + 0.05, i % 2 ? "#2f5fa8" : "#ffffff")).join("")
      + r(x, y, an * 0.42, fr * 5, "#ffffff") + `<circle cx="${f1(x + an * 0.21)}" cy="${f1(y + fr * 2.5)}" r="${f1(fr * 1.5)}" fill="#f2b51b"/>`;
  }
  return ["#74acdf", "#ffffff", "#74acdf"].map((c, i) => r(x, y + (i * al) / 3, an, al / 3, c)).join("")
    + `<circle cx="${f1(x + an / 2)}" cy="${f1(y + al / 2)}" r="${f1(al * 0.1)}" fill="#f6b40e"/>`;
}

const f1 = (n) => n.toFixed(1);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const texto = (x, y, t, clase, ancla = "middle") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${ancla}" class="${clase}">${esc(t)}</text>`;

/** Dónde va cada cosa (celu vertical o PC a lo ancho): cielo con globo y barrilete, loma con la casa de gobierno,
    río con puente y puerto, camino de tierra con la carrera, árbol frutal sobre la colina y picnic en el pasto. */
function disposicion(anchoDisp, altoDisp) {
  const aspecto = anchoDisp / Math.max(altoDisp, 1);
  if (aspecto < 0.95) {
    const H = 700, W = Math.max(360, Math.round(H * aspecto)), x = (f) => W * f;
    return { W, H, modo: "movil", e: 1.28, horizonte: 300, montes: [262, 292], cieloAlto: 230, pajaros: [x(0.45), 200],
      rio: [[0.6, 296], [0.64, 360], [0.6, 430], [0.68, 505], [0.78, 590], [0.86, 720]].map(([f, y]) => [x(f), y]), anchoRio: [8, 200],
      globo: [x(0.2), 108], barrilete: [x(0.8), 92], chico: [x(0.9), 486], gobierno: [x(0.2), 392], loma: [x(0.2), 396, x(0.26)],
      arbol: [x(0.42), 380], puente: [x(0.48), x(0.76), 432],
      caminoA: [[-0.08, 730], [0.06, 650], [0.2, 566], [0.34, 494], [0.48, 434]], caminoB: [[0.76, 432], [0.86, 392], [0.9, 322]], anchoCamino: [4, 34],
      meta: 0.62, corredores: [0.12, 0.26, 0.4, 0.82], picnic: [x(0.37), 650], puerto: [x(0.86), 566], barco: [x(0.7), 640],
      molino: [x(0.29), 332], vacas: [[x(0.68), 344], [x(0.73), 352]], arbolitos: [[x(0.05), 456], [x(0.95), 428]] };
  }
  const H = 540, W = Math.round(H * Math.min(aspecto, 3)), x = (f) => W * f;
  return { W, H, modo: "ancho", e: 1.3, horizonte: 228, montes: [196, 222], cieloAlto: 170, pajaros: [x(0.4), 120],
    rio: [[0.52, 224], [0.56, 285], [0.52, 340], [0.6, 410], [0.72, 470], [0.84, 580]].map(([f, y]) => [x(f), y]), anchoRio: [10, 260],
    globo: [x(0.22), 86], barrilete: [x(0.76), 60], chico: [x(0.93), 310], gobierno: [x(0.12), 306], loma: [x(0.12), 310, x(0.13)],
    arbol: [x(0.33), 270], puente: [x(0.47), x(0.64), 288],
    caminoA: [[-0.04, 580], [0.08, 480], [0.22, 392], [0.36, 326], [0.47, 290]], caminoB: [[0.64, 288], [0.72, 262], [0.76, 232]], anchoCamino: [4, 40],
    meta: 0.6, corredores: [0.12, 0.26, 0.4, 0.8], picnic: [x(0.24), 470], puerto: [x(0.86), 420], barco: [x(0.73), 440],
    molino: [x(0.04), 262], vacas: [[x(0.66), 252], [x(0.84), 262], [x(0.9), 250]], arbolitos: [[x(0.03), 338], [x(0.97), 304], [x(0.5), 506]] };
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
  // Para el paralaje (js/paralaje.js): el cielo y las dos cordilleras del fondo van en capas aparte, que se corren al
  // inclinar el teléfono; el valle queda quieto
  const capaCielo = cc.atras;
  let s = "";
  // Montañas lejanas y el valle
  // Tres planos de montaña, cada uno más claro cuanto más lejos (el aire los aclara): cordillera del fondo, sierra y faldeo
  const cieloBajo = R ? R.cieloAbajo : P.fondo;
  const fondo = cordillera({ x0: -mx - 200, x1: W + mx + 200, y0: L.montes[0] + 10, alto: L.montes[1] - L.montes[0] + 118, semilla: 9 });
  s += `<path d="${fondo.d}" fill="${mezclar(lejos[0], cieloBajo, 0.55)}"/><path d="${fondo.sombras}" fill="${mezclar(lejos[1], cieloBajo, 0.4)}" opacity=".45"/><path d="${fondo.nieves}" fill="#fff" opacity="${oscuro ? 0.22 : 0.6}"/>`;
  const sierra = cordillera({ x0: -mx - 200, x1: W + mx + 200, y0: L.montes[1] + 12, alto: L.montes[1] - L.montes[0] + 84, semilla: 4 });
  s += `<path d="${sierra.d}" fill="url(#v-lejos)"/><path d="${sierra.sombras}" fill="#1b2140" opacity="${oscuro ? 0.32 : 0.26}"/><path d="${sierra.nieves}" fill="#fff" opacity="${oscuro ? 0.3 : 0.85}"/>`;
  const capaMontes = s;
  s = "";
  const faldeo = cordillera({ x0: -mx - 200, x1: W + mx + 200, y0: L.horizonte + 4, alto: 34, semilla: 3, picos: false, suave: true });
  defs += `<linearGradient id="v-faldeo" gradientUnits="userSpaceOnUse" x1="0" y1="${L.horizonte - 34}" x2="0" y2="${L.horizonte + 4}"><stop offset="0" stop-color="${mezclar(suelo[0], lejos[1], 0.55)}"/><stop offset="1" stop-color="${mezclar(suelo[0], lejos[1], 0.25)}"/></linearGradient>`;
  s += `<path d="${faldeo.d}" fill="url(#v-faldeo)"/>
    <defs><linearGradient id="v-bruma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${oscuro ? "#0c1224" : "#ffffff"}" stop-opacity="0"/><stop offset="1" stop-color="${oscuro ? "#0c1224" : "#ffffff"}" stop-opacity="${oscuro ? 0.4 : 0.32}"/></linearGradient></defs>
    <rect x="${f1(-mx - 200)}" y="${L.horizonte - 62}" width="${f1(W + 2 * mx + 400)}" height="70" fill="url(#v-bruma)"/>`;
  s += `<path d="M${f1(-mx - 200)} ${L.horizonte} Q${f1(W / 2)} ${L.horizonte - 22} ${f1(W + mx + 200)} ${L.horizonte} L${f1(W + mx + 200)} ${f1(H + myAbajo + 50)} L${f1(-mx - 200)} ${f1(H + myAbajo + 50)} Z" fill="url(#v-suelo)"/>`;
  const azar = ((semilla) => () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280)(7);
  const pasto = mezclar(suelo[0], "#000000", 0.18), pastoClaro = mezclar(suelo[0], "#ffffff", 0.1);
  const brillo = oscuro ? "#cfdcff" : "#fff6d6"; // la luz que cae: sol cálido de día, luna fría de noche
  // Chacras al fondo, en perspectiva (fugan hacia el río): trigo, pasto, arado, separadas por cortinas de árboles
  { const vx = L.rio[0][0], vy = L.horizonte - 60, hz = L.horizonte, filas = [[hz + 3, hz + 16], [hz + 16, hz + 34], [hz + 34, hz + 58]];
    const tonosChacra = [mezclar(suelo[0], "#e3c66e", 0.45), mezclar(suelo[0], "#ffffff", 0.08), mezclar(suelo[0], "#000000", 0.1), mezclar(suelo[0], "#b08a5a", 0.4), mezclar(suelo[0], "#c9d86a", 0.3)];
    const enX = (x, y, y0) => vx + ((x - vx) * (y - vy)) / (y0 - vy); // dónde cae la línea x (medida en y0) a la altura y
    const bruma = oscuro ? "#0c1224" : "#ffffff";
    for (const [fi, [ya, yb]] of filas.entries()) {
      let x = -mx - 60 - azar() * 40;
      while (x < W + mx + 60) { const w = 40 + azar() * 70, c = tonosChacra[Math.floor(azar() * tonosChacra.length)], surcos = azar() < 0.55;
        const pts = [[enX(x, ya, yb), ya], [enX(x + w, ya, yb), ya], [x + w, yb], [x, yb]];
        s += `<path d="M${pts.map((q) => q.map(f1).join(" ")).join(" L")} Z" fill="${mezclar(c, bruma, 0.28 - fi * 0.08)}"${surcos ? "" : ` stroke="${mezclar(pasto, bruma, 0.3)}" stroke-width=".8"`}/>`;
        if (surcos) s += `<path d="M${pts.map((q) => q.map(f1).join(" ")).join(" L")} Z" fill="url(#v-surcos)" opacity="${f1(0.5 - fi * 0.1)}"/>`;
        x += w; }
      // cortina de árboles entre fila y fila
      s += `<path d="M${f1(-mx - 60)} ${f1(yb)} ` + Array.from({ length: 40 }, (_, k) => { const xx = -mx - 60 + ((W + 2 * mx + 120) * (k + 1)) / 40; return `Q${f1(xx - 4)} ${f1(yb - 3 - azar() * 3)} ${f1(xx)} ${f1(yb)}`; }).join(" ") + `" fill="${mezclar(pasto, bruma, 0.22 - fi * 0.08)}" opacity=".8"/>`;
    }
    defs += `<pattern id="v-surcos" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><rect width="5" height="1.4" fill="#000" opacity=".22"/></pattern>`;
    // Lomas en dos planos: degradé propio y el borde de arriba tomado por la luz
    const loma = (y, amp, fase, id, arriba, abajo) => {
      const pts = Array.from({ length: 9 }, (_, k) => [-mx - 80 + ((W + 2 * mx + 160) * k) / 8, y + Math.sin(k * 1.3 + fase) * amp]);
      const suave = curva(pts, 8).map((q) => q.map(f1).join(" ")).join(" L");
      defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(y - amp)}" x2="0" y2="${f1(y + 120)}"><stop offset="0" stop-color="${arriba}"/><stop offset="1" stop-color="${abajo}"/></linearGradient>`;
      return `<path d="M${suave} L${f1(W + mx + 80)} ${f1(H + myAbajo + 60)} L${f1(-mx - 80)} ${f1(H + myAbajo + 60)} Z" fill="url(#${id})"/><path d="M${suave}" fill="none" stroke="${brillo}" stroke-opacity="${oscuro ? 0.16 : 0.42}" stroke-width="1.6"/>`;
    };
    s += loma(L.horizonte + 74, 9, 0.4, "v-loma1", mezclar(suelo[0], "#ffffff", 0.1), mezclar(suelo[0], suelo[1], 0.5));
    s += loma(H - 150, 13, 2.2, "v-loma2", mezclar(suelo[0], "#000000", 0.02), mezclar(suelo[1], "#000000", 0.12));
  }
  // Lomas suaves en el medio (dan profundidad) y la loma de la casa de gobierno
  const [lmx, lmy, lmw] = L.loma;
  s += `<path d="M${f1(-mx - 40)} ${f1(L.horizonte + 46)} Q${f1(W * 0.25)} ${f1(L.horizonte + 6)} ${f1(W * 0.52)} ${f1(L.horizonte + 34)} T${f1(W + mx + 40)} ${f1(L.horizonte + 30)} L${f1(W + mx + 40)} ${f1(L.horizonte + 80)} L${f1(-mx - 40)} ${f1(L.horizonte + 80)} Z" fill="${pastoClaro}" opacity=".55"/>
    <path d="M${f1(lmx - lmw)} ${f1(lmy + 18)} C${f1(lmx - lmw * 0.6)} ${f1(lmy - 30)} ${f1(lmx + lmw * 0.5)} ${f1(lmy - 34)} ${f1(lmx + lmw * 1.2)} ${f1(lmy + 18)} Z" fill="${pastoClaro}"/>`;
  // Álamos lejanos sobre el horizonte
  for (let k = 0; k < 14; k++) { const ax = (W * (k + 0.3 * azar())) / 13, ay = L.horizonte + 8 + 10 * azar(), h = 14 + 10 * azar();
    if (Math.abs(ax - L.rio[0][0]) < 22) continue;
    s += `<rect x="${f1(ax - 0.6)}" y="${f1(ay - 3)}" width="1.2" height="4" fill="${pasto}"/><ellipse cx="${f1(ax)}" cy="${f1(ay - 3 - h / 2)}" rx="${f1(h * 0.18)}" ry="${f1(h / 2)}" fill="${mezclar(pasto, P.fondo, 0.25)}"/>`; }
  // El río: se ensancha hacia abajo, con orillas de arena y juncos
  const centro = curva(L.rio), n = centro.length;
  const ancho = (i) => L.anchoRio[0] + (L.anchoRio[1] - L.anchoRio[0]) * Math.pow(i / (n - 1), 1.3);
  const borde = (extra) => { const izq = centro.map(([x, y], i) => `${f1(x - ancho(i) / 2 - extra(i))} ${f1(y)}`), der = centro.map(([x, y], i) => `${f1(x + ancho(i) / 2 + extra(i))} ${f1(y)}`).reverse(); return `M${izq.join(" L")} L${der.join(" L")} Z`; };
  // Matas de pasto (antes del río y del camino, que las tapan)
  let matas = "";
  for (let k = 0; k < 46; k++) { const y = L.horizonte + 40 + (H - L.horizonte - 30) * Math.pow(azar(), 0.8), x = W * azar(), t = (y - L.horizonte) / (H - L.horizonte), h = 3 + 6 * t;
    matas += `<path d="M${f1(x - h * 0.6)} ${f1(y)} l${f1(h * 0.3)} ${f1(-h)} l${f1(h * 0.2)} ${f1(h * 0.75)} l${f1(h * 0.25)} ${f1(-h * 1.1)} l${f1(h * 0.2)} ${f1(h * 1.05)} l${f1(h * 0.3)} ${f1(-h * 0.8)} l${f1(h * 0.1)} ${f1(h * 0.8)} z" fill="${k % 3 ? pasto : pastoClaro}"/>`; }
  s += matas;
  s += `<path d="${borde((i) => 3 + (i / n) * 10)}" fill="${oscuro ? "#5b5a48" : "#e3d3a6"}"/>`;
  s += `<path d="${borde(() => 0)}" fill="url(#v-agua)"/>`;
  s += `<path d="${borde((i) => -ancho(i) * 0.3)}" fill="${oscuro ? "#9fc6ff" : "#ffffff"}" opacity="${oscuro ? 0.1 : 0.2}"/>`; // el cielo reflejado en el medio
  s += `<path d="${borde(() => 0)}" fill="none" stroke="#0d2233" stroke-opacity=".28" stroke-width="1.4"/>`;            // la orilla hace sombra en el agua
  s += centro.filter((_, i) => i % 3 === 1 && i > 3).map(([x, y], k) => { const w = ancho(centro.findIndex((p) => p[1] === y)); const dx = (azar() - 0.5) * w * 0.6;
    return `<path d="M${f1(x + dx - 2)} ${f1(y)} h4" stroke="${brillo}" stroke-opacity="${f1(0.5 + azar() * 0.4)}" stroke-width="1" stroke-linecap="round"/>`; }).join("");
  s += centro.filter((_, i) => i % 5 === 2 && i > 4).map(([x, y], k) => { const w = ancho(centro.findIndex((p) => p[1] === y)) * 0.25;
    return `<path d="M${f1(x - w)} ${f1(y)} q${f1(w / 2)} -3 ${f1(w)} 0 t${f1(w)} 0" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.2" fill="none" class="v-onda" style="animation-delay:-${k * 0.4}s"/>`; }).join("");
  s += [0.5, 0.62, 0.74].map((f) => { const i = Math.round(f * (n - 1)), [x, y] = centro[i], xb = x - ancho(i) / 2 - 2;
    return [0, 4, 8].map((dx) => `<path d="M${f1(xb + dx - 6)} ${f1(y + 4)} q-1 -9 ${f1(1 + dx * 0.2)} -14" stroke="${pasto}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`).join(""); }).join("");

  // ---------- Cada área en su lugar, cada una con su propio cartel ----------
  const tonoDe = (id) => { const c = d.conteo[id]; return !c ? "neutro" : c.b > c.m ? "bueno" : c.m > c.b ? "malo" : "neutro"; };
  const col = (id) => colorTono(tonoDe(id));
  // Lo que vuela (globo, barrilete) no va en gris cuando está parejo: va en color arena
  const colVuelo = (id) => (tonoDe(id) === "neutro" ? "#d9a94a" : col(id));
  const area = (id) => d.areas.find((a) => a.id === id);
  const cnt = (id) => d.conteo[id] || { b: 0, m: 0 };
  const verde = colorTono("bueno"), coral = colorTono("malo"), verdeOsc = mezclar(verde, "#000000", 0.5), coralOsc = mezclar(coral, "#000000", 0.4);
  // La regla del valle (la misma de la tapa): cada pieza del dibujo es un dato. Una por indicador del área:
  // verde si mejoró, coral si empeoró, gris si quedó igual o si no tiene un "mejor".
  const ORDEN_TONO = { bueno: 0, malo: 2 };
  const piezas = (id) => [...(d.tonos?.[id] || [])].sort((a, b) => (ORDEN_TONO[a] ?? 1) - (ORDEN_TONO[b] ?? 1));
  const gris = oscuro ? "#8d919b" : "#b4b8c2";
  const colorPieza = (t) => (t === "bueno" ? verde : t === "malo" ? coral : gris);
  const parte = (id) => { const c = cnt(id); return c.b + c.m ? c.b / (c.b + c.m) : 0.5; }; // 1 = todo mejoró · 0 = todo empeoró
  /** Las cuentas ↗ mejoraron · ↘ empeoraron, con colores que se leen sobre fondo claro u oscuro. */
  // Un solo número por área: los que mejoraron menos los que empeoraron ("+1" verde, "−2" coral, "=" gris), grande
  // al lado del nombre (antes eran dos cuentas, ↗3 ↘2, que había que restar a ojo)
  const neto = (id) => { const c = cnt(id); return c.b - c.m; };
  const netoTexto = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "=");
  const netoColor = (n, claro) => (n > 0 ? (claro ? verdeOsc : "#c8f5d4") : n < 0 ? (claro ? coralOsc : "#ffd0c2") : (claro ? "#5b6270" : "#e6e8ec"));
  const flechas = (id, claro, dx0 = 0) => { const n = neto(id); return `<tspan dx="${dx0}" class="v-neto" fill="${netoColor(n, claro)}">${netoTexto(n)}</tspan>`; };
  const zona = (id, contenido, caja) => area(id) ? `<a href="#/area/${id}" aria-label="${esc(area(id).nombre)}" class="p-zona">${caja ? `<rect x="${f1(caja[0])}" y="${f1(caja[1])}" width="${f1(caja[2])}" height="${f1(caja[3])}" fill="transparent"/>` : ""}${contenido}</a>` : "";
  const sombraV = (x, y, rx) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx * 0.2)}" fill="#000" opacity=".16"/>`;
  const trazo = P.tinta2, e = L.e;
  const profundidad = (y) => 0.55 + 0.6 * Math.max(0, Math.min(1, (y - L.horizonte) / (H - L.horizonte)));
  const persona = (px, py, color, k = 1) => `<ellipse cx="${f1(px + 1.5 * k)}" cy="${f1(py - 4.6 * k)}" rx="${f1(5 * k)}" ry="${f1(1.3 * k)}" fill="#000" opacity=".16"/>
    <g fill="${color}"><circle cx="${f1(px)}" cy="${f1(py - 15 * k)}" r="${f1(3 * k)}"/><path d="M${f1(px - 3.2 * k)} ${f1(py - 5 * k)} v${f1(-5 * k)} a${f1(3.2 * k)} ${f1(3.2 * k)} 0 0 1 ${f1(6.4 * k)} 0 v${f1(5 * k)} z"/></g>
    <path d="M${f1(px + 0.4 * k)} ${f1(py - 5 * k)} V${f1(py - 13.1 * k)} A${f1(3.2 * k)} ${f1(3.2 * k)} 0 0 1 ${f1(px + 3.2 * k)} ${f1(py - 10 * k)} V${f1(py - 5 * k)} Z M${f1(px + 0.6 * k)} ${f1(py - 12.1 * k)} A${f1(3 * k)} ${f1(3 * k)} 0 0 0 ${f1(px + 0.6 * k)} ${f1(py - 17.9 * k)} A${f1(4.4 * k)} ${f1(4.4 * k)} 0 0 1 ${f1(px + 0.6 * k)} ${f1(py - 12.1 * k)} Z" fill="#000" opacity=".2"/>
    <circle cx="${f1(px - 1.1 * k)}" cy="${f1(py - 16.1 * k)}" r="${f1(0.95 * k)}" fill="#fff" opacity=".45"/>`;

  // Camino de tierra: sube desde abajo hasta el puente y sigue del otro lado hacia el horizonte
  const cinta = (pts, anchoEn) => { const a = [], b = [];
    pts.forEach(([x, y], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, w = anchoEn(y) / 2;
      a.push(`${f1(x - (dy / l) * w)} ${f1(y + (dx / l) * w)}`); b.push(`${f1(x + (dy / l) * w)} ${f1(y - (dx / l) * w)}`); });
    return `M${a.join(" L")} L${b.reverse().join(" L")} Z`; };
  const anchoCamino = (y) => L.anchoCamino[0] + (L.anchoCamino[1] - L.anchoCamino[0]) * Math.max(0, (y - L.horizonte) / (H - L.horizonte));
  const tierra = oscuro ? "#6e604c" : "#d7c39a", tierraOsc = mezclar(tierra, "#000000", 0.22);
  const caminoA = curva(L.caminoA.map(([f, y]) => [W * f, y]), 10), caminoB = curva(L.caminoB.map(([f, y]) => [W * f, y]), 8);
  for (const c of [caminoA, caminoB]) s += `<path d="${cinta(c, (y) => anchoCamino(y) + 3)}" fill="${tierraOsc}"/><path d="${cinta(c, anchoCamino)}" fill="${tierra}"/>`;
  // postes de alambrado al costado del camino
  s += caminoA.filter((_, i) => i % 6 === 3).map(([x, y]) => { const k = profundidad(y), xx = x + anchoCamino(y) / 2 + 8 * k;
    return `<rect x="${f1(xx - 1 * k)}" y="${f1(y - 12 * k)}" width="${f1(2 * k)}" height="${f1(12 * k)}" fill="#8a6a4a"/>`; }).join("");
  const enCamino = (t) => caminoA[Math.round(t * (caminoA.length - 1))];
  // Flores de día, luciérnagas de noche
  for (let k = 0; k < 18; k++) { const x = W * azar(), y = L.horizonte + 120 + (H - L.horizonte - 130) * azar();
    s += oscuro ? `<circle cx="${f1(x)}" cy="${f1(y - 14)}" r="1.6" fill="#fff3a0" class="v-luciernaga" style="animation-delay:-${f1(azar() * 3)}s"/>`
      : `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.8" fill="${["#ffffff", "#f6c945", "#f29bb8"][k % 3]}"/>`; }

  // Arbolitos sueltos (decorado)
  s += (L.arbolitos || []).map(([ax, ay]) => { const k = profundidad(ay) * e, copa = mezclar(suelo[0], "#2f6b3a", 0.62);
    return `${sombraV(ax, ay + 1, 12 * k)}<path d="M${f1(ax - 1.8 * k)} ${f1(ay)} l${f1(0.6 * k)} ${f1(-13 * k)} h${f1(2.4 * k)} l${f1(0.6 * k)} ${f1(13 * k)} z" fill="#7a5a3a"/>
      <circle cx="${f1(ax)}" cy="${f1(ay - 21 * k)}" r="${f1(11 * k)}" fill="${copa}"/><circle cx="${f1(ax - 7 * k)}" cy="${f1(ay - 15 * k)}" r="${f1(7 * k)}" fill="${mezclar(copa, "#000000", 0.14)}"/>
      <circle cx="${f1(ax + 7 * k)}" cy="${f1(ay - 16 * k)}" r="${f1(7.5 * k)}" fill="${mezclar(copa, "#000000", 0.07)}"/><circle cx="${f1(ax - 3 * k)}" cy="${f1(ay - 25 * k)}" r="${f1(4 * k)}" fill="#ffffff" opacity=".13"/>`; }).join("");
  // ---------- Vida del valle (decorado, sin datos) ----------
  { const [mlx, mly] = L.molino, k = profundidad(mly) * 1.1;
    s += `<path d="M${f1(mlx - 7 * k)} ${f1(mly)} L${f1(mlx - 1.5 * k)} ${f1(mly - 34 * k)} L${f1(mlx + 1.5 * k)} ${f1(mly - 34 * k)} L${f1(mlx + 7 * k)} ${f1(mly)}" fill="none" stroke="${mezclar(trazo, P.fondo, 0.2)}" stroke-width="1.2"/>
      <path d="M${f1(mlx - 5 * k)} ${f1(mly - 10 * k)} L${f1(mlx + 5 * k)} ${f1(mly - 10 * k)} M${f1(mlx - 3 * k)} ${f1(mly - 22 * k)} L${f1(mlx + 3 * k)} ${f1(mly - 22 * k)}" stroke="${mezclar(trazo, P.fondo, 0.2)}" stroke-width=".8"/>
      <g class="v-molino" style="transform-origin:${f1(mlx)}px ${f1(mly - 36 * k)}px">${Array.from({ length: 8 }, (_, i) => `<path d="M${f1(mlx)} ${f1(mly - 36 * k)} l${f1(12 * k * Math.cos((i * Math.PI) / 4))} ${f1(12 * k * Math.sin((i * Math.PI) / 4))}" stroke="${mezclar(P.sup, trazo, 0.25)}" stroke-width="${f1(2.6 * k)}"/>`).join("")}</g>
      <circle cx="${f1(mlx)}" cy="${f1(mly - 36 * k)}" r="${f1(1.8 * k)}" fill="${trazo}"/><path d="M${f1(mlx)} ${f1(mly - 36 * k)} l${f1(9 * k)} ${f1(1 * k)} l0 ${f1(-4 * k)} z" fill="${mezclar(P.sup, trazo, 0.25)}"/>`;
    // Vacas pastando en el campo lejano
    s += L.vacas.map(([vx, vy], i) => { const kv = profundidad(vy) * 1.1, cuerpo = i % 2 ? "#f2ece0" : "#6b4a34";
      return `<g class="v-vaca" style="animation-delay:-${i * 1.3}s"><ellipse cx="${f1(vx)}" cy="${f1(vy - 6 * kv)}" rx="${f1(8 * kv)}" ry="${f1(4.5 * kv)}" fill="${cuerpo}"/>
        ${i % 2 ? `<circle cx="${f1(vx - 2 * kv)}" cy="${f1(vy - 7 * kv)}" r="${f1(2 * kv)}" fill="#3a2a20"/>` : `<circle cx="${f1(vx + 2 * kv)}" cy="${f1(vy - 6 * kv)}" r="${f1(2 * kv)}" fill="#f2ece0"/>`}
        <path d="M${f1(vx - 6 * kv)} ${f1(vy - 3 * kv)} v${f1(4 * kv)} M${f1(vx - 3 * kv)} ${f1(vy - 3 * kv)} v${f1(4 * kv)} M${f1(vx + 3 * kv)} ${f1(vy - 3 * kv)} v${f1(4 * kv)} M${f1(vx + 6 * kv)} ${f1(vy - 3 * kv)} v${f1(4 * kv)}" stroke="${cuerpo === "#f2ece0" ? "#8c7f70" : "#4a3020"}" stroke-width="${f1(1.4 * kv)}"/>
        <ellipse cx="${f1(vx + 9 * kv)}" cy="${f1(vy - 3 * kv)}" rx="${f1(3 * kv)}" ry="${f1(2.4 * kv)}" fill="${cuerpo}"/></g>`; }).join("");
    // Escuela (educación) al final del camino que sale del puente: una ventana por dato (verde si mejoró, coral si
    // empeoró, gris si quedó igual), campana en la torre y la bandera; el cartel con el número del área al costado.
    { const ps = piezas("educacion");
      if (ps.length) {
        const [fx, ey] = L.caminoB.at(-1), ex = W * fx + 6, k = profundidad(ey) * e, an = 50 * k, al = 24 * k;
        const pared = oscuro ? "#d9cfbd" : "#f3ead8", techo = "#c97b5a", borde = "#8a6a4a", paso = an / (ps.length + 1);
        const ventanas = ps.map((t, i) => `<rect x="${f1(ex - an / 2 + paso * (i + 1) - 3 * k)}" y="${f1(ey - al + 5 * k)}" width="${f1(6 * k)}" height="${f1(6.5 * k)}" fill="${colorPieza(t)}" stroke="${borde}" stroke-width=".5"/>`).join("");
        // El cartel va abajo de la escuela, en una línea: arriba lo tapaba la cola del barrilete de precios
        const cw = 88, ch = 20, cx0 = Math.max(4, Math.min(W - cw - 4, ex - cw / 2)), cy0 = ey + 5;
        s += zona("educacion", `${sombraV(ex, ey + 1, an * 0.6)}
          <path d="M${f1(ex - an / 2 - 4 * k)} ${f1(ey - al)} L${f1(ex)} ${f1(ey - al - 13 * k)} L${f1(ex + an / 2 + 4 * k)} ${f1(ey - al)} Z" fill="${techo}" stroke="${borde}" stroke-width=".6" stroke-linejoin="round"/>
          <rect x="${f1(ex - 5 * k)}" y="${f1(ey - al - 21 * k)}" width="${f1(10 * k)}" height="${f1(12 * k)}" fill="${pared}" stroke="${borde}" stroke-width=".5"/>
          <path d="M${f1(ex - 7 * k)} ${f1(ey - al - 21 * k)} L${f1(ex)} ${f1(ey - al - 28 * k)} L${f1(ex + 7 * k)} ${f1(ey - al - 21 * k)} Z" fill="${techo}" stroke="${borde}" stroke-width=".5"/>
          <g class="v-campana" style="transform-origin:${f1(ex)}px ${f1(ey - al - 19 * k)}px"><path d="M${f1(ex - 2.6 * k)} ${f1(ey - al - 12 * k)} q0 -6 ${f1(2.6 * k)} -6.5 q${f1(2.6 * k)} .5 ${f1(2.6 * k)} 6.5 z" fill="#e2b34a" stroke="${borde}" stroke-width=".4"/></g>
          <rect x="${f1(ex - an / 2)}" y="${f1(ey - al)}" width="${f1(an)}" height="${f1(al)}" fill="${pared}" stroke="${borde}" stroke-width=".6"/>
          <rect x="${f1(ex - an / 2)}" y="${f1(ey - al)}" width="${f1(an)}" height="${f1(2 * k)}" fill="#000" opacity=".12"/>${ventanas}
          <rect x="${f1(ex - 3.5 * k)}" y="${f1(ey - 9 * k)}" width="${f1(7 * k)}" height="${f1(9 * k)}" fill="#7a5a3a"/>
          <path d="M${f1(ex + an / 2 + 7 * k)} ${f1(ey)} V${f1(ey - al - 26 * k)}" stroke="#6b5136" stroke-width="${f1(1.2 * k)}"/>
          <g class="v-bandera" style="transform-origin:${f1(ex + an / 2 + 7 * k)}px ${f1(ey - al - 26 * k)}px">${banderaEstado(ex + an / 2 + 7 * k, ey - al - 26 * k, 12 * k, 8 * k)}</g>
          <rect x="${f1(cx0)}" y="${f1(cy0)}" width="${cw}" height="${ch}" rx="4" fill="#fbf6e9" stroke="${borde}"/>
          <text x="${f1(cx0 + cw / 2)}" y="${f1(cy0 + 14)}" text-anchor="middle" class="v-dialogo v-dialogo-chico" fill="#5a3a22">EDUCACIÓN${flechas("educacion", true, 5)}</text>`,
          [Math.min(cx0, ex - an / 2) - 2, ey - al - 30 * k, Math.max(cx0 + cw, ex + an / 2 + 20 * k) - Math.min(cx0, ex - an / 2) + 4, al + 30 * k + ch + 8]);
      }
    }
    // Patos que bajan con el río y un velerito
    s += [0.42, 0.46, 0.5].map((f, j) => { const i = Math.round(f * (n - 1)), [x, y] = centro[i], w = ancho(i);
      return `<g class="v-pato" style="animation-delay:-${j * 2}s"><ellipse cx="${f1(x - w * 0.15 + j * 7)}" cy="${f1(y + j * 4)}" rx="4" ry="2.4" fill="#f4f1e6"/><circle cx="${f1(x - w * 0.15 + j * 7 + 3.5)}" cy="${f1(y + j * 4 - 2.5)}" r="1.8" fill="#3f7a4a"/><path d="M${f1(x - w * 0.15 + j * 7 + 5)} ${f1(y + j * 4 - 2.5)} l2.4 .6 l-2.4 .6 z" fill="#f2a93b"/></g>`; }).join("");
    { const i = Math.round(0.3 * (n - 1)), [x, y] = centro[i];
      s += `<g class="v-velero"><path d="M${f1(x - 7)} ${f1(y)} h14 l-3 3 h-8 z" fill="#7a5a3a"/><path d="M${f1(x)} ${f1(y - 1)} v-14 l9 12 z" fill="#ffffff"/><path d="M${f1(x - 1)} ${f1(y - 13)} l-6 11 h6 z" fill="${P.lila}"/></g>`; }
    // Pescador sentado en la orilla, con la caña al agua
    { const i = Math.round(0.62 * (n - 1)), [x, y] = centro[i], xb = x - ancho(i) / 2 - 10, k2 = profundidad(y) * e;
      s += `<g fill="#4a6fa5"><circle cx="${f1(xb)}" cy="${f1(y - 15 * k2)}" r="${f1(3 * k2)}" fill="#e8b48a"/><path d="M${f1(xb - 4 * k2)} ${f1(y - 17 * k2)} h${f1(8 * k2)} l-1 -3 h${f1(-6 * k2)} z" fill="#c9a35a"/>
        <path d="M${f1(xb - 3.5 * k2)} ${f1(y - 2 * k2)} v${f1(-8 * k2)} a${f1(3.5 * k2)} ${f1(3.5 * k2)} 0 0 1 ${f1(7 * k2)} 0 v${f1(8 * k2)} z"/></g>
        <path d="M${f1(xb + 2 * k2)} ${f1(y - 9 * k2)} L${f1(xb + 34 * k2)} ${f1(y - 34 * k2)}" stroke="#6b4b2a" stroke-width="1.3"/>
        <path d="M${f1(xb + 34 * k2)} ${f1(y - 34 * k2)} Q${f1(xb + 40 * k2)} ${f1(y - 14 * k2)} ${f1(xb + 42 * k2)} ${f1(y + 4)}" stroke="#ffffff" stroke-opacity=".7" stroke-width=".6" fill="none"/>
        <circle cx="${f1(xb + 42 * k2)}" cy="${f1(y + 4)}" r="1.8" fill="#e0533b" class="v-boya"/><rect x="${f1(xb - 12 * k2)}" y="${f1(y - 6 * k2)}" width="${f1(7 * k2)}" height="${f1(5 * k2)}" rx="1" fill="#a77b4b"/>`; }
  }

  // Globo aerostático (dinero y confianza): cada gajo es un dato. Sube con los que mejoraron; los que empeoraron son bolsas de lastre.
  const [gx, gy0] = L.globo, pg = piezas("dinero"), sg = parte("dinero"), gy = gy0 - 12 + (1 - sg) * 58, gr = (20 + 6 * sg) * e * 1.3;
  const cg = colVuelo("dinero"), canasta = [gx + gr * 0.32, gy + gr * 1.74], bx0 = canasta[0] + 18, by = canasta[1] + 8, bw = 112;
  const globoD = `M${f1(gx - gr)} ${f1(gy)} a${f1(gr)} ${f1(gr * 1.1)} 0 1 1 ${f1(2 * gr)} 0 q0 ${f1(gr * 0.6)} ${f1(-gr * 0.55)} ${f1(gr * 1.05)} h${f1(-gr * 0.9)} q${f1(-gr * 0.55)} ${f1(-gr * 0.45)} ${f1(-gr * 0.55)} ${f1(-gr * 1.05)} z`;
  const gajos = pg.length ? pg : ["neutro"], cima = `${f1(gx)} ${f1(gy - gr * 1.15)}`, pie = `${f1(gx)} ${f1(gy + gr * 1.1)}`;
  const bordeGajo = (j) => f1(gx + (-1 + (2 * j) / gajos.length) * gr * 2.1); // cada borde de gajo es un arco de la cima al pie
  const dibujoGajos = gajos.map((t, i) => `<path d="M${cima} Q${bordeGajo(i)} ${f1(gy)} ${pie} Q${bordeGajo(i + 1)} ${f1(gy)} ${cima} Z" fill="${t === "bueno" || t === "malo" ? colorPieza(t) : "#ead9ad"}" stroke="#ffffff" stroke-opacity=".75" stroke-width="1"/>`).join("");
  const lastre = pg.filter((t) => t === "malo").map((_, i, todos) => { const x = gx + (i - (todos.length - 1) / 2) * gr * 0.3;
    return `<path d="M${f1(x)} ${f1(gy + gr * 1.93)} v${f1(gr * 0.14)}" stroke="${trazo}" stroke-width=".8"/><ellipse cx="${f1(x)}" cy="${f1(gy + gr * 2.17)}" rx="${f1(gr * 0.1)}" ry="${f1(gr * 0.13)}" fill="${coral}" stroke="${coralOsc}" stroke-width=".7"/>`; }).join("");
  s += zona("dinero", `<g class="v-globo">
    <clipPath id="v-globo-recorte"><path d="${globoD}"/></clipPath>
    <g clip-path="url(#v-globo-recorte)"><rect x="${f1(gx - gr)}" y="${f1(gy - gr * 1.2)}" width="${f1(2 * gr)}" height="${f1(gr * 2.4)}" fill="#ead9ad"/>${dibujoGajos}
      <rect x="${f1(gx - gr)}" y="${f1(gy + gr * 0.42)}" width="${f1(2 * gr)}" height="${f1(gr * 0.16)}" fill="#ffffff" opacity=".55"/>
      <ellipse cx="${f1(gx - gr * 0.42)}" cy="${f1(gy - gr * 0.5)}" rx="${f1(gr * 0.28)}" ry="${f1(gr * 0.5)}" fill="#ffffff" opacity=".22"/>
      <ellipse cx="${f1(gx + gr * 0.7)}" cy="${f1(gy + gr * 0.2)}" rx="${f1(gr * 0.5)}" ry="${f1(gr * 1.1)}" fill="#000000" opacity=".1"/></g>
    <path d="${globoD}" fill="none" stroke="#5b4a33" stroke-width="1.2"/>${lastre}
    <path d="M${f1(gx - gr * 0.45)} ${f1(gy + gr * 1.05)} l${f1(gr * 0.15)} ${f1(gr * 0.5)} M${f1(gx + gr * 0.45)} ${f1(gy + gr * 1.05)} l${f1(-gr * 0.15)} ${f1(gr * 0.5)}" stroke="${trazo}" stroke-width="1"/>
    <rect x="${f1(gx - gr * 0.32)}" y="${f1(gy + gr * 1.55)}" width="${f1(gr * 0.64)}" height="${f1(gr * 0.38)}" rx="2" fill="#a77b4b" stroke="#6b4b2a"/>
    <path d="M${f1(gx - gr * 0.32)} ${f1(gy + gr * 1.68)} h${f1(gr * 0.64)} M${f1(gx - gr * 0.32)} ${f1(gy + gr * 1.8)} h${f1(gr * 0.64)} M${f1(gx - gr * 0.1)} ${f1(gy + gr * 1.55)} v${f1(gr * 0.38)} M${f1(gx + gr * 0.12)} ${f1(gy + gr * 1.55)} v${f1(gr * 0.38)}" stroke="#6b4b2a" stroke-width=".6" opacity=".7"/>
    <circle cx="${f1(gx - gr * 0.08)}" cy="${f1(gy + gr * 1.48)}" r="${f1(gr * 0.09)}" fill="#e8b48a"/><circle cx="${f1(gx + gr * 0.14)}" cy="${f1(gy + gr * 1.47)}" r="${f1(gr * 0.08)}" fill="#c98a5e"/>
    ${sg >= 0.5 ? `<path d="M${f1(gx - 3)} ${f1(gy + gr * 1.05)} q3 ${f1(-9 * e)} 6 0 z" fill="#ffb347" class="v-llama"/>` : ""}
    <path d="M${f1(canasta[0])} ${f1(canasta[1])} Q${f1(canasta[0] + 10)} ${f1(by + 6)} ${f1(bx0)} ${f1(by)}" stroke="${trazo}" stroke-width=".9" fill="none"/>
    <g class="v-tela"><path d="M${f1(bx0)} ${f1(by - 10)} q${bw / 4} -5 ${bw / 2} 0 t${bw / 2} 0 l-7 10 l7 10 q${-bw / 4} 5 ${-bw / 2} 0 t${-bw / 2} 0 z" fill="#fff4dc" stroke="#cdb98d"/>
    <text x="${f1(bx0 + bw / 2 - 3)}" y="${f1(by + 3.5)}" text-anchor="middle" class="v-t"><tspan fill="#4a3a24">CONFIANZA</tspan>${flechas("dinero", true, 7)}</text></g></g>`,
    [gx - gr - 6, gy - gr * 1.2, bx0 + bw - gx + gr + 10, gr * 3.4]);

  // Barrilete (precios y dólar): "por las nubes" si empeoran. Las cuentas van en el barrilete y el nombre en los moñitos de la cola
  const [kx, ky0] = L.barrilete, [chx, chy] = L.chico, pk = piezas("precios"), ky = ky0 + 40 - (1 - parte("precios")) * 58, cp = colVuelo("precios");
  const tonoMono = (i) => (pk.length ? pk[Math.min(pk.length - 1, Math.floor((i * pk.length) / 7))] : "neutro"); // 7 letras para repartir entre los datos
  const ks = 31 * e, cola0 = ky + ks * 1.3, c = cnt("precios");
  const letras = [..."PRECIOS"].map((l, i) => { const bx = kx + Math.sin(i * 0.9) * 6, byy = cola0 + 14 + i * 15, t = tonoMono(i), claro = t !== "bueno" && t !== "malo";
    return `<rect x="${f1(bx - 7)}" y="${f1(byy - 7.5)}" width="14" height="14" rx="3" fill="${claro ? "#ffffff" : colorPieza(t)}" transform="rotate(${i % 2 ? 8 : -8} ${f1(bx)} ${f1(byy)})"/><text x="${f1(bx)}" y="${f1(byy + 3.8)}" text-anchor="middle" class="v-letra" fill="${claro ? "#3a3340" : "#ffffff"}">${l}</text>`; });
  const colaD = `M${f1(kx)} ${f1(cola0)} ` + [..."PRECIOS"].map((_, i) => `L${f1(kx + Math.sin(i * 0.9) * 6)} ${f1(cola0 + 14 + i * 15)}`).join(" ");
  s += zona("precios", `<path d="M${f1(kx)} ${f1(cola0)} Q${f1((kx + chx) / 2 - 40)} ${f1((ky + chy) / 2 + 50)} ${f1(chx - 9)} ${f1(chy - 26 * e)}" fill="none" stroke="${trazo}" stroke-width=".9"/>
    <g class="v-barrilete" style="transform-origin:${f1(kx)}px ${f1(cola0)}px"><path d="M${f1(kx)} ${f1(ky - ks)} L${f1(kx + ks * 0.85)} ${f1(ky)} L${f1(kx)} ${f1(cola0)} L${f1(kx - ks * 0.85)} ${f1(ky)} Z" fill="${cp}" stroke="${mezclar(cp, "#000000", 0.3)}"/>
    <path d="M${f1(kx)} ${f1(ky - ks)} L${f1(kx - ks * 0.85)} ${f1(ky)} L${f1(kx)} ${f1(ky)} Z M${f1(kx)} ${f1(ky)} L${f1(kx + ks * 0.85)} ${f1(ky)} L${f1(kx)} ${f1(cola0)} Z" fill="#ffffff" opacity=".25"/>
    <path d="M${f1(kx)} ${f1(ky - ks)} V${f1(cola0)} M${f1(kx - ks * 0.85)} ${f1(ky)} H${f1(kx + ks * 0.85)}" stroke="#ffffff" stroke-opacity=".55" stroke-width="1"/>
    <text x="${f1(kx)}" y="${f1(ky + ks * 0.22)}" text-anchor="middle" class="v-num-k v-neto-k" fill="#ffffff">${netoTexto(c.b - c.m)}</text>
    <path d="${colaD}" fill="none" stroke="${trazo}" stroke-width=".9"/>${letras.join("")}</g>
    ${persona(chx, chy, "#4a6fa5", 1.6 * profundidad(chy) * e)}<path d="M${f1(chx - 2.5)} ${f1(chy - 7 * profundidad(chy) * e)} L${f1(chx - 4)} ${f1(chy + 1)} M${f1(chx + 2.5)} ${f1(chy - 7 * profundidad(chy) * e)} L${f1(chx + 4)} ${f1(chy + 1)}" stroke="#4a6fa5" stroke-width="${f1(2.4 * profundidad(chy) * e)}" stroke-linecap="round"/><line x1="${f1(chx - 2)}" y1="${f1(chy - 16 * e)}" x2="${f1(chx - 9)}" y2="${f1(chy - 26 * e)}" stroke="${trazo}" stroke-width="1.4"/>`,
    [kx - ks - 8, ky - ks - 6, ks * 2 + 16, ks * 2.3 + 120]);

  // Casa de gobierno (Estado), sola en la loma: cada columna es un dato. Entera y con capitel verde si mejoró; partida y rajada si empeoró.
  { const [gbx, gby] = L.gobierno, gw = 70 * e, gh = 38 * e, fr = 10 * e, ft = 15 * e, rosa = oscuro ? "#c99a9a" : "#f0bcbc", rosaOsc = mezclar(rosa, "#5a3d22", 0.35), top = gby - gh;
    const pe = piezas("estado"), cols = pe.length > 1 ? pe : [...pe, "neutro", "neutro"].slice(0, 2), paso = (gw * 0.8) / (cols.length - 1), ancho = Math.min(6.5 * e, paso * 0.5), marmol = mezclar(rosa, "#ffffff", 0.6);
    const columna = (t, i) => { const x = gbx - gw * 0.4 + i * paso, y1 = gby - 6, rota = t === "malo", alto = (y1 - top - 1) * (rota ? 0.6 : 1), y0 = y1 - alto;
      return `<rect x="${f1(x - ancho / 2)}" y="${f1(y0)}" width="${f1(ancho)}" height="${f1(alto)}" fill="${marmol}" stroke="${rosaOsc}" stroke-width=".5"/>
        <rect x="${f1(x + ancho * 0.12)}" y="${f1(y0)}" width="${f1(ancho * 0.38)}" height="${f1(alto)}" fill="${rosaOsc}" opacity=".4"/><rect x="${f1(x - ancho * 0.38)}" y="${f1(y0)}" width="${f1(ancho * 0.16)}" height="${f1(alto)}" fill="#fff" opacity=".6"/>
        ${rota ? `<path d="M${f1(x - ancho / 2)} ${f1(y0 + 0.5)} l${f1(ancho * 0.3)} ${f1(-2.4 * e)} l${f1(ancho * 0.25)} ${f1(2.8 * e)} l${f1(ancho * 0.45)} ${f1(-1.8 * e)} v${f1(1.9 * e)} z" fill="${marmol}" stroke="${rosaOsc}" stroke-width=".5"/>
          <path d="M${f1(x + 0.5)} ${f1(y0 + 1)} l${f1(-1.4 * e)} ${f1(alto * 0.3)} l${f1(1.8 * e)} ${f1(alto * 0.25)}" stroke="${coralOsc}" stroke-width="1" fill="none"/>
          <path d="M${f1(x + ancho * 0.7)} ${f1(y1)} l${f1(1.5 * e)} ${f1(-2.4 * e)} l${f1(2 * e)} ${f1(2.4 * e)} z" fill="${marmol}" stroke="${rosaOsc}" stroke-width=".5"/>`
          : `<rect x="${f1(x - ancho / 2 - 1)}" y="${f1(y0)}" width="${f1(ancho + 2)}" height="${f1(2.6 * e)}" fill="${t === "bueno" ? verde : marmol}" stroke="${rosaOsc}" stroke-width=".4"/>`}
        <rect x="${f1(x - ancho / 2 - 1)}" y="${f1(y1 - 2.8 * e)}" width="${f1(ancho + 2)}" height="${f1(2.8 * e)}" fill="${t === "bueno" || t === "malo" ? colorPieza(t) : marmol}" stroke="${rosaOsc}" stroke-width=".4"/>`; };
    const fondoE = 13 * e, subeE = 6 * e, costado = mezclar(rosa, "#2a1a14", 0.5), dx = gbx + gw / 2; // el costado: se va hacia atrás y un poco arriba
    s += zona("estado", `${sombraV(gbx + fondoE * 0.6, gby + 4, gw * 0.85)}
      <path d="M${f1(dx)} ${f1(top)} l${f1(fondoE)} ${f1(-subeE)} V${f1(gby - 6 - subeE)} L${f1(dx)} ${f1(gby - 6)} Z" fill="${costado}" stroke="${trazo}" stroke-width=".7" stroke-linejoin="round"/>
      ${[0.3, 0.68].map((f) => `<path d="M${f1(dx + fondoE * f - 1.6 * e)} ${f1(top - subeE * f + 9 * e)} v${f1(11 * e)} h${f1(3.2 * e)} v${f1(-11 * e - 1.4 * e)} z" fill="${mezclar(rosa, "#1c120a", 0.82)}"/>`).join("")}
      <path d="M${f1(dx + 3)} ${f1(top - fr)} l${f1(fondoE)} ${f1(-subeE)} V${f1(top - subeE)} L${f1(dx + 3)} ${f1(top)} Z" fill="${mezclar(rosa, "#2a1a14", 0.36)}" stroke="${trazo}" stroke-width=".7" stroke-linejoin="round"/>
      <path d="M${f1(gbx)} ${f1(top - fr - ft)} l${f1(fondoE)} ${f1(-subeE)} L${f1(dx + 5 + fondoE)} ${f1(top - fr - subeE)} L${f1(dx + 5)} ${f1(top - fr)} Z" fill="${mezclar(rosa, "#2a1a14", 0.28)}" stroke="${trazo}" stroke-width=".7" stroke-linejoin="round"/>
      <rect x="${f1(gbx - gw / 2 - 10)}" y="${f1(gby + 0.5)}" width="${f1(gw + 20)}" height="3.5" fill="${mezclar(rosaOsc, "#000000", 0.18)}"/>
      <rect x="${f1(gbx - gw / 2 - 6)}" y="${f1(gby - 3)}" width="${f1(gw + 12)}" height="4" fill="${rosaOsc}"/><rect x="${f1(gbx - gw / 2 - 2)}" y="${f1(gby - 6)}" width="${f1(gw + 4)}" height="3.5" fill="${mezclar(rosa, "#ffffff", 0.25)}"/>
      <rect x="${f1(gbx - gw / 2)}" y="${f1(top)}" width="${f1(gw)}" height="${f1(gh - 6)}" fill="${mezclar(rosa, "#3a2a18", 0.45)}" stroke="${trazo}" stroke-width=".8"/>
      <path d="M${f1(gbx - 5 * e)} ${f1(gby - 6)} v${f1(-13 * e)} a${f1(5 * e)} ${f1(5 * e)} 0 0 1 ${f1(10 * e)} 0 v${f1(13 * e)} z" fill="${mezclar(rosa, "#1c120a", 0.8)}"/>
      <rect x="${f1(gbx - gw / 2)}" y="${f1(top)}" width="${f1(gw)}" height="${f1(6 * e)}" fill="#000" opacity=".22"/>
      ${cols.map(columna).join("")}
      <rect x="${f1(gbx - gw / 2 - 3)}" y="${f1(top - fr)}" width="${f1(gw + 6)}" height="${f1(fr)}" fill="${mezclar(rosa, "#ffffff", 0.3)}" stroke="${trazo}" stroke-width=".8"/>
      <rect x="${f1(gbx - gw / 2 - 3)}" y="${f1(top - 2)}" width="${f1(gw + 6)}" height="2" fill="#000" opacity=".16"/>
      <text x="${f1(gbx)}" y="${f1(top - fr / 2 + 3.2)}" text-anchor="middle" class="v-t"><tspan fill="${mezclar(rosa, "#2a1a10", 0.8)}">ESTADO</tspan>${flechas("estado", true, 6)}</text>
      <path d="M${f1(gbx - gw / 2 - 5)} ${f1(top - fr)} L${f1(gbx)} ${f1(top - fr - ft)} L${f1(gbx + gw / 2 + 5)} ${f1(top - fr)} Z" fill="${rosa}" stroke="${trazo}" stroke-width=".8" stroke-linejoin="round"/>
      <circle cx="${f1(gbx)}" cy="${f1(top - fr - ft * 0.45)}" r="${f1(3.2 * e)}" fill="#f6c945" stroke="${rosaOsc}" stroke-width=".6"/>
      <line x1="${f1(gbx)}" y1="${f1(top - fr - ft)}" x2="${f1(gbx)}" y2="${f1(top - fr - ft - 22 * e)}" stroke="${trazo}" stroke-width="1.2"/>
      <g class="v-bandera" style="transform-origin:${f1(gbx)}px ${f1(top - fr - ft - 18 * e)}px">${banderaEstado(gbx, top - fr - ft - 22 * e, 17 * e, 12 * e)}</g>
      ${[-1, 1].map((sg2) => `<circle cx="${f1(gbx + sg2 * (gw / 2 + 12))}" cy="${f1(gby - 7)}" r="${f1(7 * e)}" fill="${pasto}"/><circle cx="${f1(gbx + sg2 * (gw / 2 + 18))}" cy="${f1(gby - 4)}" r="${f1(5 * e)}" fill="${mezclar(pasto, "#000000", 0.15)}"/>`).join("")}`,
      [gbx - gw / 2 - 20, top - fr - ft - 26 * e, gw + 40, gh + fr + ft + 30 * e]); }

  // Puente (deuda), con autos cruzando y un cartel de ruta arriba
  const [px0, px1, py] = L.puente, cDeuda = col("deuda");
  const pCentro = (px0 + px1) / 2, tA = px0 + (px1 - px0) * 0.18, tB = px1 - (px1 - px0) * 0.18, cd = cnt("deuda"), panelW = Math.max(tB - tA + 18, 78);
  s += zona("deuda", `${sombraV(pCentro, py + 8, (px1 - px0) / 2)}
${[tA, tB].map((tx) => `<rect x="${f1(tx - 4)}" y="${py + 2}" width="8" height="13" fill="#4f483f"/><rect x="${f1(tx)}" y="${py + 2}" width="4" height="13" fill="#000" opacity=".25"/><ellipse cx="${f1(tx)}" cy="${py + 15}" rx="8" ry="2" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width=".9"/>`).join("")}
    <path d="M${f1(px0)} ${py + 3.4} L${f1(px1)} ${py + 3.4}" stroke="#4d4033" stroke-width="2.4"/>
    <path d="M${f1(px0)} ${py} L${f1(px1)} ${py}" stroke="#8a7560" stroke-width="5"/><path d="M${f1(px0)} ${py - 2} L${f1(px1)} ${py - 2}" stroke="#c9b79c" stroke-width="1" opacity=".8"/>
    <path d="M${f1(px0)} ${py - 6.4} L${f1(px1)} ${py - 6.4}" stroke="#5b4f43" stroke-width="1"/>
    ${Array.from({ length: 12 }, (_, k) => `<line x1="${f1(px0 + ((px1 - px0) * (k + 0.5)) / 12)}" y1="${py - 2}" x2="${f1(px0 + ((px1 - px0) * (k + 0.5)) / 12)}" y2="${py - 6}" stroke="#7d6a55" stroke-width="1"/>`).join("")}
${[tA, tB].map((tx) => `<rect x="${f1(tx - 3)}" y="${py - 34}" width="6" height="36" fill="#857b6f"/><rect x="${f1(tx + 0.4)}" y="${py - 34}" width="2.6" height="36" fill="#3f3a34" opacity=".55"/><rect x="${f1(tx - 4)}" y="${py - 37}" width="8" height="3.5" rx="1" fill="#5b544b"/>`).join("")}
    <path d="M${f1(px0)} ${py - 2} Q${f1(tA)} ${py - 36} ${f1(tA)} ${py - 34} Q${f1(pCentro)} ${py - 6} ${f1(tB)} ${py - 34} Q${f1(tB)} ${py - 36} ${f1(px1)} ${py - 2}" fill="none" stroke="${oscuro ? "#b9b2a4" : "#5b544b"}" stroke-width="2.2"/>
    ${(() => { const pd = piezas("deuda"), tirantes = pd.length ? pd : ["neutro"]; // cada tirante es un dato; los que empeoraron están cortados
      return tirantes.map((t, k) => { const xx = tA + ((tB - tA) * (k + 1)) / (tirantes.length + 1), u = (xx - tA) / (tB - tA), yy = py - 34 + 28 * (1 - Math.pow(2 * u - 1, 2)), corte = yy + (py - yy) * 0.45;
        return t === "malo" ? `<line x1="${f1(xx)}" y1="${f1(yy)}" x2="${f1(xx)}" y2="${f1(corte)}" stroke="${coral}" stroke-width="1.8"/><path d="M${f1(xx)} ${f1(corte)} q2.5 3 -1 6.5" stroke="${coral}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
          : `<line x1="${f1(xx)}" y1="${f1(yy)}" x2="${f1(xx)}" y2="${py}" stroke="${colorPieza(t)}" stroke-width="1.8"/>`; }).join(""); })()}
    <g class="v-auto" style="--recorrido:${f1(px1 - px0 - 16)}px"><rect x="${f1(px0 + 2)}" y="${py - 7}" width="11" height="5" rx="2" fill="#e8b04a"/></g>
    <g class="v-auto dos" style="--recorrido:${f1(px1 - px0 - 16)}px"><rect x="${f1(px0 + 2)}" y="${py - 7}" width="11" height="5" rx="2" fill="#5f9fd9"/></g>
    <line x1="${f1(tA)}" y1="${py - 34}" x2="${f1(tA)}" y2="${py - 40}" stroke="#6f665c" stroke-width="2"/><line x1="${f1(tB)}" y1="${py - 34}" x2="${f1(tB)}" y2="${py - 40}" stroke="#6f665c" stroke-width="2"/>
    <rect x="${f1(pCentro - panelW / 2)}" y="${py - 66}" width="${f1(panelW)}" height="26" rx="3" fill="#2c6a47"/><rect x="${f1(pCentro - panelW / 2 + 2)}" y="${py - 64}" width="${f1(panelW - 4)}" height="22" rx="2" fill="none" stroke="#ffffff" stroke-width="1"/>
    <text x="${f1(pCentro)}" y="${py - 48.5}" text-anchor="middle" class="v-ruta" fill="#ffffff">DEUDA<tspan dx="7" class="v-neto" fill="${netoColor(cd.b - cd.m, false)}">${netoTexto(cd.b - cd.m)}</tspan></text>`,
    [px0, py - 70, px1 - px0, 78]);

  // Carrera por el camino (actividad): una persona por dato. Las que mejoraron corren adelante, cerca de la llegada;
  // las que quedaron igual caminan; las que empeoraron se quedaron sentadas atrás.
  const pa = piezas("actividad");
  const corredor = (t, cx, cy, k, i) => t === "bueno"
    ? `<g class="v-corre" style="animation-delay:-${i * 0.25}s" fill="${verde}" stroke="${verde}"><circle cx="${f1(cx + 2 * k)}" cy="${f1(cy - 15 * k)}" r="${f1(3 * k)}" stroke="none"/>
      <path d="M${f1(cx)} ${f1(cy - 11 * k)} l${f1(2 * k)} ${f1(6 * k)}" stroke-width="${f1(3.4 * k)}" stroke-linecap="round"/>
      <path d="M${f1(cx + 2 * k)} ${f1(cy - 5 * k)} l${f1(-5 * k)} ${f1(5 * k)} M${f1(cx + 2 * k)} ${f1(cy - 5 * k)} l${f1(5 * k)} ${f1(4 * k)}" stroke-width="${f1(1.8 * k)}" stroke-linecap="round" fill="none"/>
      <path d="M${f1(cx)} ${f1(cy - 9 * k)} l${f1(-4 * k)} ${f1(2 * k)} M${f1(cx + 1 * k)} ${f1(cy - 9 * k)} l${f1(4 * k)} ${f1(-2 * k)}" stroke-width="${f1(1.5 * k)}" stroke-linecap="round" fill="none"/></g>`
    // Empeoró: sentado en el piso, abrazado a las rodillas y con la cabeza gacha (mismo trazo que el que corre)
    : t === "malo" ? `<g fill="${coral}" stroke="${coral}" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="${f1(cx + 2 * k)}" cy="${f1(cy + 0.5 * k)}" rx="${f1(6 * k)}" ry="${f1(1.4 * k)}" fill="#000" stroke="none" opacity=".16"/>
      <circle cx="${f1(cx + 1.2 * k)}" cy="${f1(cy - 10.6 * k)}" r="${f1(2.9 * k)}" stroke="none"/>
      <path d="M${f1(cx - 1.4 * k)} ${f1(cy - 1.2 * k)} L${f1(cx - 0.6 * k)} ${f1(cy - 7.6 * k)}" stroke-width="${f1(3.4 * k)}" fill="none"/>
      <path d="M${f1(cx - 1.4 * k)} ${f1(cy - 1.2 * k)} L${f1(cx + 3.4 * k)} ${f1(cy - 5 * k)} L${f1(cx + 5.6 * k)} ${f1(cy)}" stroke-width="${f1(1.9 * k)}" fill="none"/>
      <path d="M${f1(cx - 0.6 * k)} ${f1(cy - 6.4 * k)} L${f1(cx + 3.6 * k)} ${f1(cy - 4.4 * k)}" stroke-width="${f1(1.5 * k)}" fill="none"/></g>`
    // Quedó igual: camina erguido, sin apuro
    : `<g class="v-camina" style="animation-delay:-${i * 0.3}s" fill="${gris}" stroke="${gris}" stroke-linecap="round">
      <circle cx="${f1(cx)}" cy="${f1(cy - 15.5 * k)}" r="${f1(3 * k)}" stroke="none"/>
      <path d="M${f1(cx)} ${f1(cy - 11.8 * k)} L${f1(cx)} ${f1(cy - 5.4 * k)}" stroke-width="${f1(3.4 * k)}" fill="none"/>
      <path d="M${f1(cx)} ${f1(cy - 5.4 * k)} L${f1(cx - 2.4 * k)} ${f1(cy)} M${f1(cx)} ${f1(cy - 5.4 * k)} L${f1(cx + 2.2 * k)} ${f1(cy)}" stroke-width="${f1(1.8 * k)}" fill="none"/>
      <path d="M${f1(cx)} ${f1(cy - 10.4 * k)} L${f1(cx - 2.2 * k)} ${f1(cy - 6.4 * k)} M${f1(cx)} ${f1(cy - 10.4 * k)} L${f1(cx + 2 * k)} ${f1(cy - 6.6 * k)}" stroke-width="${f1(1.4 * k)}" fill="none"/></g>`;
  { const [mxx, myy] = enCamino(L.meta), k = profundidad(myy), bw2 = 100, bh = 24, x0 = mxx - bw2 / 2, techo = myy - 44 * k - bh;
    const cuadros = Array.from({ length: 20 }, (_, i) => `<rect x="${f1(x0 + i * 5)}" y="${f1(techo)}" width="5" height="4" fill="${i % 2 ? "#ffffff" : "#2b2a33"}"/><rect x="${f1(x0 + i * 5)}" y="${f1(techo + 4)}" width="5" height="4" fill="${i % 2 ? "#2b2a33" : "#ffffff"}"/>`).join("");
    const [dgx, dgy] = enCamino(0.1), kd = profundidad(dgy) * e;
    const perro = `<g class="v-perro"><ellipse cx="${f1(dgx)}" cy="${f1(dgy - 5 * kd)}" rx="${f1(6 * kd)}" ry="${f1(3 * kd)}" fill="#b07a45"/><circle cx="${f1(dgx + 6 * kd)}" cy="${f1(dgy - 8 * kd)}" r="${f1(2.6 * kd)}" fill="#b07a45"/>
      <path d="M${f1(dgx + 7 * kd)} ${f1(dgy - 10 * kd)} l1 -3 l1.5 2.5 z" fill="#7a5230"/><path d="M${f1(dgx - 6 * kd)} ${f1(dgy - 6 * kd)} q-4 -5 -2 -7" stroke="#b07a45" stroke-width="${f1(1.6 * kd)}" fill="none" class="v-cola"/>
      <path d="M${f1(dgx - 4 * kd)} ${f1(dgy - 3 * kd)} l-2 ${f1(3 * kd)} M${f1(dgx + 4 * kd)} ${f1(dgy - 3 * kd)} l2 ${f1(3 * kd)}" stroke="#7a5230" stroke-width="${f1(1.6 * kd)}" stroke-linecap="round"/></g>`;
    const fila = [...(pa.length ? pa : ["neutro"])].reverse(); // de atrás (los que empeoraron) hacia la llegada (los que mejoraron)
    s += zona("actividad", perro + fila.map((t, i) => { const [cx, cy] = enCamino(0.15 + (0.42 * i) / Math.max(1, fila.length - 1)); return corredor(t, cx + (i % 2 ? 5 : -5), cy, 1.25 * profundidad(cy) * e, i); }).join("")
      + `<rect x="${f1(x0 + 2)}" y="${f1(techo)}" width="2.4" height="${f1(myy - techo)}" fill="#8a8f98"/><rect x="${f1(x0 + bw2 - 4.4)}" y="${f1(techo)}" width="2.4" height="${f1(myy - techo)}" fill="#8a8f98"/>
      <rect x="${f1(x0)}" y="${f1(techo)}" width="${bw2}" height="${bh}" rx="2" fill="#ffffff" stroke="#2b2a33" stroke-width=".8"/>${cuadros}
      <text x="${f1(mxx)}" y="${f1(techo + 19)}" text-anchor="middle" class="v-t"><tspan fill="#2b2a33">ACTIVIDAD</tspan>${flechas("actividad", true, 7)}</text>`,
      [x0, techo - 4, bw2, myy - techo + 30]); }

  // Árbol frutal (bolsillo), al fondo sobre la colina: cada fruta es un dato. Madura en la copa si mejoró;
  // caída en el suelo si empeoró; verde y chiquita si quedó igual. Su cajón lleva el nombre.
  { const [ax, ay] = L.arbol, e = L.e * 0.8, pb = piezas("bolsillo"), copa = 34 * e, verdeCopa = mezclar(suelo[0], "#2f6b3a", 0.55);
    const lugares = [[-0.42, -0.15], [0.38, -0.3], [0.02, 0.2], [-0.12, -0.55], [0.52, 0.12], [-0.56, 0.28], [0.2, -0.08], [0.3, 0.42], [-0.3, 0.45]];
    const suelos = [[-44, 13], [46, 15], [-58, 17], [60, 13], [-38, 23], [40, 24]]; // a los costados del cajón, bien a la vista
    let fr = "", caidas = "", enCopa = 0, enSuelo = 0;
    for (const t of pb) {
      if (t === "malo") { const [dx, dy] = suelos[enSuelo++ % suelos.length];
        caidas += `<ellipse cx="${f1(ax + dx * e)}" cy="${f1(ay + dy)}" rx="${f1(4.2 * e)}" ry="${f1(3.6 * e)}" fill="${coral}" stroke="${coralOsc}" stroke-width=".7"/><path d="M${f1(ax + dx * e - 1)} ${f1(ay + dy - 3.4 * e)} l1.5 -2.5" stroke="#6b4b2a" stroke-width="1"/>`;
      } else { const [fx, fy] = lugares[enCopa++ % lugares.length], madura = t === "bueno";
        fr += `<circle cx="${f1(ax + fx * copa)}" cy="${f1(ay - 58 * e + fy * copa)}" r="${f1((madura ? 4.6 : 2.8) * e)}" fill="${madura ? verde : mezclar(verdeCopa, "#ffffff", 0.45)}" stroke="${madura ? verdeOsc : mezclar(verdeCopa, "#000000", 0.2)}" stroke-width=".7"/>${madura ? `<circle cx="${f1(ax + fx * copa - 1.4 * e)}" cy="${f1(ay - 58 * e + fy * copa - 1.4 * e)}" r="${f1(1.2 * e)}" fill="#ffffff" opacity=".6"/>` : ""}`; }
    }
    const cx0 = ax - 30, cy0 = ay - 6, cw = 60, ch = 24;
    s += zona("bolsillo", `${sombraV(ax, ay + 1, copa)}<path d="M${f1(ax - 5 * e)} ${ay} q2 ${f1(-20 * e)} 1 ${f1(-36 * e)} h${f1(8 * e)} q-1 ${f1(16 * e)} 1 ${f1(36 * e)} z" fill="#7a5a3a"/>
      <circle cx="${f1(ax)}" cy="${f1(ay - 58 * e)}" r="${f1(copa)}" fill="${verdeCopa}"/><circle cx="${f1(ax - copa * 0.55)}" cy="${f1(ay - 46 * e)}" r="${f1(copa * 0.6)}" fill="${mezclar(verdeCopa, "#000000", 0.12)}"/>
      <circle cx="${f1(ax + copa * 0.55)}" cy="${f1(ay - 48 * e)}" r="${f1(copa * 0.58)}" fill="${mezclar(verdeCopa, "#000000", 0.06)}"/>
      <path d="M${f1(ax + 1.5 * e)} ${ay} q1 ${f1(-18 * e)} 0 ${f1(-34 * e)} h${f1(2.5 * e)} q-1 ${f1(16 * e)} 1 ${f1(34 * e)} z" fill="#000" opacity=".25"/>
      ${[[0.5, 0.25, 0.42], [0.2, 0.52, 0.36], [0.72, -0.1, 0.3]].map(([fx, fy, fr2]) => `<circle cx="${f1(ax + fx * copa)}" cy="${f1(ay - 58 * e + fy * copa)}" r="${f1(copa * fr2)}" fill="#0f2a14" opacity=".22"/>`).join("")}
      ${[[-0.45, -0.45, 0.3], [-0.05, -0.68, 0.26], [-0.7, -0.05, 0.24], [0.3, -0.5, 0.22], [-0.25, -0.15, 0.2]].map(([fx, fy, fr2]) => `<circle cx="${f1(ax + fx * copa)}" cy="${f1(ay - 58 * e + fy * copa)}" r="${f1(copa * fr2)}" fill="${brillo}" opacity=".17"/>`).join("")}
      ${fr}${caidas}
      <rect x="${f1(cx0)}" y="${f1(cy0)}" width="${cw}" height="${ch}" rx="2" fill="#a9773f" stroke="#6b4b2a"/>
      <line x1="${f1(cx0)}" y1="${f1(cy0 + ch / 2)}" x2="${f1(cx0 + cw)}" y2="${f1(cy0 + ch / 2)}" stroke="#6b4b2a" stroke-width=".6" opacity=".6"/>
      <text x="${f1(ax)}" y="${f1(cy0 + 10)}" text-anchor="middle" class="v-sello" fill="#fff1d6">BOLSILLO</text>
      <text x="${f1(ax)}" y="${f1(cy0 + 21)}" text-anchor="middle" class="v-t">${flechas("bolsillo", false)}</text>`,
      [ax - copa - 6, ay - 58 * e - copa, 2 * copa + 12, copa * 2 + 34]); }

  // Picnic (social): una persona por dato, sentadas alrededor del mantel. Verde si le fue mejor, coral si le fue peor, gris si quedó igual.
  { const [pkx, pky] = L.picnic, cs = col("social"), k = profundidad(pky) * e, bw3 = 92, bh3 = 24, ps = piezas("social"), gente = ps.length ? ps : ["neutro"];
    const sentadas = gente.map((t, i) => { const a = Math.PI * (1 - (i + 0.5) / gente.length); return { t, x: pkx + Math.cos(a) * 38 * k, y: pky - Math.sin(a) * 10 * k + 3, k: k * (1.35 - 0.3 * Math.sin(a)) }; }).sort((a, b) => a.y - b.y);
    const byy = pky - 50 * k - bh3;
    s += zona("social", `<ellipse cx="${f1(pkx)}" cy="${f1(pky)}" rx="${f1(30 * k)}" ry="${f1(9 * k)}" fill="url(#v-mantel)" stroke="#c0433b" stroke-width=".6"/>
      <rect x="${f1(pkx - 5 * k)}" y="${f1(pky - 6 * k)}" width="${f1(10 * k)}" height="${f1(7 * k)}" rx="1.5" fill="#a77b4b"/><path d="M${f1(pkx - 4 * k)} ${f1(pky - 6 * k)} q${f1(4 * k)} ${f1(-6 * k)} ${f1(8 * k)} 0" stroke="#6b4b2a" fill="none"/>
      ${sentadas.map((g) => persona(g.x, g.y, colorPieza(g.t), g.k)).join("")}
      <path d="M${f1(pkx - bw3 / 2 + 10)} ${f1(byy)} h${bw3 - 20} q10 0 10 10 v${bh3 - 20} q0 10 -10 10 h${f1(-(bw3 / 2 - 10) + 4)} l-10 9 l2 -9 h${f1(-(bw3 / 2 - 10) + 4 - 2)} q-10 0 -10 -10 v${-(bh3 - 20)} q0 -10 10 -10 z" fill="#ffffff" stroke="${mezclar(cs, "#000000", 0.2)}" stroke-width="1"/>
      <text x="${f1(pkx)}" y="${f1(byy + 16.5)}" text-anchor="middle" class="v-dialogo" fill="#2b2a33">SOCIAL${flechas("social", true, 6)}</text>`,
      [pkx - bw3 / 2, byy - 2, bw3, pky - byy + 12]); }

  // Faroles (seguridad) a la izquierda del camino: uno por dato. Prendido, con su charco de luz, si mejoró;
  // apagado, torcido y con el vidrio roto si empeoró; a media luz si quedó igual. El primero lleva el cartel.
  { const ps = piezas("seguridad");
    if (ps.length) {
      // Después de la llegada de la carrera (actividad), entre la meta y el puente, del lado del río: fuera de la zona
      // de los corredores y del cartel de la llegada
      const tramo = [0.76, 0.85, 0.93, 0.99].slice(0, Math.min(4, ps.length));
      const pos = tramo.map((t, i) => { const [x, y] = enCamino(t), k = profundidad(y) * e;
        return { x: x + anchoCamino(y) / 2 + 9 * k, y, k, t: ps[i] }; });
      const farol = ({ x, y, k, t }) => {
        const roto = t === "malo", luz = t === "bueno" ? 1 : t === "malo" ? 0 : 0.45, alto = 40 * k, gira = roto ? 7 : 0;
        const vidrio = luz ? mezclar("#fff2b0", "#ffcf5a", 1 - luz) : "#3c4350";
        return `${luz ? `<ellipse cx="${f1(x + 6 * k)}" cy="${f1(y + 1)}" rx="${f1(16 * k)}" ry="${f1(4.5 * k)}" fill="#ffe9a3" opacity="${f1((oscuro ? 0.5 : 0.28) * luz)}"/>` : ""}
          ${sombraV(x + 2 * k, y + 1, 5 * k)}
          <g transform="rotate(${gira} ${f1(x)} ${f1(y)})">
            <rect x="${f1(x - 1.3 * k)}" y="${f1(y - alto)}" width="${f1(2.6 * k)}" height="${f1(alto)}" fill="#2f3540"/><rect x="${f1(x - 1.3 * k)}" y="${f1(y - alto)}" width="${f1(0.9 * k)}" height="${f1(alto)}" fill="#fff" opacity=".18"/>
            <rect x="${f1(x - 3 * k)}" y="${f1(y - 3 * k)}" width="${f1(6 * k)}" height="${f1(3 * k)}" rx="${f1(k)}" fill="#2f3540"/>
            <path d="M${f1(x)} ${f1(y - alto + 2 * k)} q${f1(5 * k)} ${f1(-4 * k)} ${f1(10 * k)} 0" stroke="#2f3540" stroke-width="${f1(1.6 * k)}" fill="none"/>
            ${luz && oscuro ? `<circle cx="${f1(x + 10 * k)}" cy="${f1(y - alto + 7 * k)}" r="${f1(9 * k)}" fill="#ffe08a" opacity="${f1(0.35 * luz)}"/>` : ""}
            <path d="M${f1(x + 7 * k)} ${f1(y - alto + 2 * k)} h${f1(6 * k)} l${f1(1.5 * k)} ${f1(7 * k)} h${f1(-9 * k)} z" fill="${vidrio}" stroke="#2f3540" stroke-width="${f1(0.9 * k)}"/>
            ${roto ? `<path d="M${f1(x + 8.5 * k)} ${f1(y - alto + 4 * k)} l${f1(2 * k)} ${f1(2 * k)} l${f1(-1 * k)} ${f1(2 * k)} l${f1(2.5 * k)} ${f1(1.5 * k)}" stroke="#aab2bf" stroke-width="${f1(0.6 * k)}" fill="none"/>` : ""}
            <path d="M${f1(x + 6.5 * k)} ${f1(y - alto + 2 * k)} h${f1(7 * k)} l${f1(-1 * k)} ${f1(-2 * k)} h${f1(-5 * k)} z" fill="#2f3540"/>
          </g>${roto ? `<path d="M${f1(x + 9 * k)} ${f1(y - 0.5)} l${f1(1.5 * k)} ${f1(-1.2 * k)} l${f1(1 * k)} ${f1(1 * k)} M${f1(x + 13 * k)} ${f1(y)} l${f1(1.2 * k)} ${f1(-1 * k)}" stroke="#aab2bf" stroke-width="${f1(0.6 * k)}"/>` : ""}`;
      };
      // El cartel cuelga del primer farol, a su derecha (hacia el río), siempre adentro de la pantalla
      const p0 = pos[0], cw = 74, ch = 26, cx0 = Math.max(4, Math.min(W - cw - 4, p0.x + 16 * p0.k)), cy0 = p0.y - 30 * p0.k - ch / 2;
      const cartel = `<path d="M${f1(p0.x + 1.3 * p0.k)} ${f1(cy0 + ch / 2)} H${f1(cx0)}" stroke="#2f3540" stroke-width="1.2"/>
        <rect x="${f1(cx0)}" y="${f1(cy0)}" width="${cw}" height="${ch}" rx="4" fill="#2f3540" stroke="#1d222a"/>
        <text x="${f1(cx0 + cw / 2)}" y="${f1(cy0 + 11)}" text-anchor="middle" class="v-dialogo" fill="#ffe9a3">SEGURIDAD</text>
        <text x="${f1(cx0 + cw / 2)}" y="${f1(cy0 + 22)}" text-anchor="middle" class="v-t">${flechas("seguridad", false)}</text>`;
      const xs = pos.map((p) => p.x), ys = pos.map((p) => p.y);
      s += zona("seguridad", [...pos].sort((a, b) => a.y - b.y).map(farol).join("") + cartel,
        [Math.min(cx0, ...xs) - 4, cy0 - 4, Math.max(...xs) + 20 - Math.min(cx0, ...xs), Math.max(...ys) - cy0 + 8]);
    }
  }

  // Puerto (comercio): muelle, grúa, contenedores y el barco con su nombre pintado en el casco
  const [ptx, pty] = L.puerto, [bcx, bcy] = L.barco, esb = 1.7 * e;
  s += zona("comercio", `<rect x="${f1(ptx - 34 * e)}" y="${f1(pty - 6)}" width="${f1(60 * e)}" height="8" fill="#8a6a4a"/>${[0, 1, 2].map((k) => `<rect x="${f1(ptx - 30 * e + k * 22 * e)}" y="${f1(pty + 2)}" width="3" height="10" fill="#6b5136"/>`).join("")}
    <rect x="${f1(ptx - 34 * e)}" y="${f1(pty - 6)}" width="${f1(60 * e)}" height="2.2" fill="#fff" opacity=".25"/><rect x="${f1(ptx - 34 * e)}" y="${f1(pty - 1)}" width="${f1(60 * e)}" height="3" fill="#000" opacity=".22"/>
    ${[["#9aa0a8", 0, 0], ["#7f8791", 14, 0], ["#b0b5bc", 7, -9]].map(([cc, dx, dy]) => { const x = ptx - 26 * e + dx * e, y = pty - 6 - 9 * e + dy * e, w = 13 * e, h = 9 * e, q = 2.4 * e;
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${cc}" stroke="${trazo}" stroke-width=".6"/><path d="M${f1(x)} ${f1(y)} l${f1(q)} ${f1(-q)} h${f1(w)} l${f1(-q)} ${f1(q)} z" fill="${mezclar(cc, "#ffffff", 0.4)}" stroke="${trazo}" stroke-width=".5" stroke-linejoin="round"/>
        <path d="M${f1(x + w)} ${f1(y)} l${f1(q)} ${f1(-q)} v${f1(h)} l${f1(-q)} ${f1(q)} z" fill="${mezclar(cc, "#000000", 0.35)}" stroke="${trazo}" stroke-width=".5" stroke-linejoin="round"/><path d="M${f1(x + w / 3)} ${f1(y)} v${f1(h)} M${f1(x + (2 * w) / 3)} ${f1(y)} v${f1(h)}" stroke="#000" stroke-opacity=".18" stroke-width=".6"/>`; }).join("")}
    <path d="M${f1(ptx + 12 * e)} ${f1(pty - 6)} v${f1(-46 * e)}" stroke="#e0a43a" stroke-width="${f1(2.4 * e)}" fill="none"/>
    <g class="v-grua" style="transform-origin:${f1(ptx + 12 * e)}px ${f1(pty - 52 * e)}px"><path d="M${f1(ptx + 18 * e)} ${f1(pty - 52 * e)} h${f1(-36 * e)} M${f1(ptx - 12 * e)} ${f1(pty - 52 * e)} v${f1(14 * e)}" stroke="#e0a43a" stroke-width="${f1(2.4 * e)}" fill="none"/>
    <rect x="${f1(ptx - 16 * e)}" y="${f1(pty - 38 * e)}" width="${f1(9 * e)}" height="${f1(6 * e)}" fill="${gris}" stroke="${trazo}" stroke-width=".5"/></g>
    <g transform="translate(${f1(bcx)} ${f1(bcy)})"><g class="v-barco"><g transform="scale(${esb})">${(() => { const cargas = piezas("comercio"), cajas = cargas.length ? cargas : ["neutro"]; // cada contenedor es un dato
      return `<ellipse cx="0" cy="0" rx="34" ry="6" fill="#000" opacity=".2"/>
        <path d="M-32 -16 h64 l-8 14 h-48 z" fill="${mezclar(P.cielo, P.tinta2, 0.2)}" stroke="${P.tinta2}" stroke-linejoin="round"/>
        <path d="M-26.200 -5 h52.400 l-1.700 3 h-49 z" fill="#8f2f24"/><path d="M-26.600 -5.700 h53.200" stroke="#ffffff" stroke-width=".8" opacity=".75"/>
        <path d="M-31 -14.800 h62" stroke="#ffffff" stroke-width="1.200" opacity=".35"/><path d="M12 -16 h20 l-8 14 h-6 z" fill="#000" opacity=".16"/>
        ${cajas.map((t, i) => { const x = -27 + (i % 3) * 14, y = -27 - Math.floor(i / 3) * 11, cc = colorPieza(t); return `<rect x="${x}" y="${y}" width="13" height="11" fill="${cc}" stroke="${P.tinta2}" stroke-width=".7"/>
          <path d="M${x} ${y} l2.600 -2.600 h13 l-2.600 2.600 z" fill="${mezclar(cc, "#ffffff", 0.35)}" stroke="${P.tinta2}" stroke-width=".5" stroke-linejoin="round"/><path d="M${x + 13} ${y} l2.600 -2.600 v11 l-2.600 2.600 z" fill="${mezclar(cc, "#000000", 0.32)}" stroke="${P.tinta2}" stroke-width=".5" stroke-linejoin="round"/>
          <path d="M${x + 4.3} ${y} v11 M${x + 8.7} ${y} v11" stroke="#000" stroke-opacity=".18" stroke-width=".6"/>`; }).join("")}
        <path d="M17 -38 h12 v22 h-12 z" fill="${P.sup}" stroke="${P.tinta2}"/><path d="M25 -38 h4 v22 h-4 z" fill="#000" opacity=".16"/>
        <path d="M18.500 -35.500 h9 v3 h-9 z M18.500 -30 h9 v2.400 h-9 z" fill="#3c6f96"/><path d="M15.500 -38 h15" stroke="${P.tinta2}" stroke-width="1.400" stroke-linecap="round"/>
        <path d="M20 -38 v-8 h5.500 v8 z" fill="#c4553b" stroke="${P.tinta2}" stroke-width=".7"/><path d="M20 -43.500 h5.500" stroke="#fff" stroke-width="1.300"/>
        <g fill="#e9e6df" opacity=".7"><circle cx="24" cy="-50" r="2.600"/><circle cx="28" cy="-54.500" r="3.400"/><circle cx="33.500" cy="-58" r="4.200"/></g>`; })()}</g>
    <text x="0" y="${f1(-8.2 * esb)}" text-anchor="middle" class="v-casco"><tspan fill="#ffffff">COMERCIO</tspan>${flechas("comercio", false, 7)}</text></g></g>`,
    [Math.min(ptx - 40, bcx - 70), pty - 70 * e, 160 * e, 120 * e]);
  { const x0 = -mx, ancho2 = W + 2 * mx;
    defs += `<radialGradient id="v-luz" gradientUnits="userSpaceOnUse" cx="${f1(W * 0.12)}" cy="${f1(-myArriba * 0.4)}" r="${f1(Math.max(ancho2, H) * 0.95)}">
      <stop offset="0" stop-color="${brillo}" stop-opacity="${oscuro ? 0.22 : 0.42}"/><stop offset=".45" stop-color="${brillo}" stop-opacity="${oscuro ? 0.06 : 0.12}"/><stop offset="1" stop-color="${brillo}" stop-opacity="0"/></radialGradient>
      <linearGradient id="v-rayo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${brillo}" stop-opacity=".34"/><stop offset="1" stop-color="${brillo}" stop-opacity="0"/></linearGradient>`;
    s += `<g pointer-events="none"><rect x="${f1(x0)}" y="${f1(-myArriba)}" width="${f1(ancho2)}" height="${f1(H + myArriba + myAbajo)}" fill="url(#v-luz)"/>`;
    if (nivel <= 1 && !oscuro) s += [[-0.06, 0.1, 0.5], [0.16, 0.34, 0.75], [0.42, 0.56, 0.6], [0.7, 0.8, 0.45]].map(([a, b, l]) =>
      `<path d="M${f1(W * 0.1 - 6)} ${f1(-myArriba)} L${f1(W * 0.1 + 6)} ${f1(-myArriba)} L${f1(x0 + ancho2 * b)} ${f1(H * l)} L${f1(x0 + ancho2 * a)} ${f1(H * l)} Z" fill="url(#v-rayo)" opacity=".55"/>`).join("");
    s += "</g>"; }
  defs += `<pattern id="v-mantel" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#ffffff"/><rect width="3" height="3" fill="#e0533b"/><rect x="3" y="3" width="3" height="3" fill="#e0533b"/></pattern>`;

  const clase = `p-svg ${d.real ? (oscuro ? "noche" : "dia") : ""}`, marco = `viewBox="${f1(-mx)} ${f1(-myArriba)} ${f1(W + 2 * mx)} ${f1(H + myArriba + myAbajo)}" width="${f1(W + 2 * mx)}" height="${f1(H + myArriba + myAbajo)}"`;
  return capas(clase, marco, `<defs>${defs}</defs>${s}${cc.adelante ? `<g pointer-events="none">${cc.adelante}</g>` : ""}`, [[capaCielo, 1], [capaMontes, 0.5]], "Valle de las áreas del país");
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
  paralaje(caja);
  caja.style.zoom = String(escala);
  document.body.classList.toggle("escena-noche", d.real && d.noche === true);
  document.body.classList.toggle("escena-dia", d.real && d.noche === false);
  actual = { caja, d };
}

function datosDelValle(r, visibles) {
  const conteo = {};
  const tonos = {}; // el tono de cada indicador, por área: en el dibujo, cada pieza es uno
  for (const i of visibles) { const t = entendimiento(i).tono; conteo[i.area] ??= { b: 0, m: 0 }; (tonos[i.area] ??= []).push(t); if (t === "bueno") conteo[i.area].b++; if (t === "malo") conteo[i.area].m++; }
  return { areas: r.areas, conteo, tonos, clima: climaDeTodos(visibles), real: prefs().colores !== "app" };
}

/** El granulado de ilustración que lleva el valle encima: se arma una sola vez, en una imagen chiquita que se repite
    (es una capa quieta: no le cuesta nada al teléfono cuando el dibujo se mueve). */
let grano = false;
export function ponerGrano() {
  if (grano) return; grano = true;
  const c = document.createElement("canvas"); c.width = c.height = 96;
  const ctx = c.getContext("2d"), img = ctx.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() * 16; }
  ctx.putImageData(img, 0, 0);
  document.documentElement.style.setProperty("--grano", `url(${c.toDataURL()})`);
}

/** Dibuja el valle adentro de una caja (por ejemplo, la hoja "Todos los datos" del inicio), ocupándola entera. */
export function dibujarValleEn(caja, r, [arriba, abajo] = [0, 0]) {
  ponerGrano();
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const d = datosDelValle(r, visibles);
  // arriba/abajo: lo que tapan el título y los botones; ahí sigue el cielo o el suelo, pero no van cosas importantes
  const w = caja.clientWidth || innerWidth, h = caja.clientHeight || innerHeight * 0.7, hu = Math.max(320, h - arriba - abajo);
  const L = disposicion(w, hu), escala = Math.min(w / L.W, hu / L.H), sobra = Math.max(0, (hu / escala - L.H) / 2);
  const margen = [Math.max(0, (w / escala - L.W) / 2), arriba / escala + sobra, abajo / escala + sobra];
  const lienzo = el("div", { class: "escena" });
  lienzo.style.width = `${L.W + 2 * margen[0]}px`;
  lienzo.style.height = `${L.H + margen[1] + margen[2]}px`;
  lienzo.style.zoom = String(escala);
  lienzo.innerHTML = valle(d, L, margen);
  caja.replaceChildren(lienzo);
  paralaje(lienzo);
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
