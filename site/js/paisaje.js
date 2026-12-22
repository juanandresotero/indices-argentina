/* "El clima del país": el inicio es una ilustración y cada indicador es una parte del dibujo.
   Capas (de atrás para adelante): cielo · sol · nube con rayo · montañas · colina · barrio y árboles · camino con gente · balanza.
   - colina   = pulso del país (el pasado es el suelo; desde "hoy" se abre el amanecer del futuro)
   - sol      = nota en datos (más alto cuanto mejor)            → análisis
   - nube     = riesgo país (crece y se oscurece con más riesgo), con un barómetro adelante
   - rayo     = alertas
   - termómetro = inflación mensual (mercurio contra el pico de la serie)
   - barrio   = salario real (cuantas más ventanas prendidas, más poder de compra)
   - árboles  = actividad (verdes si crece, otoñales y perdiendo hojas si cae)
   - gente    = pobreza (de cada 10; en verde los que salieron desde que asumió el gobierno)
   - balanza  = superávit (monedas del lado a favor o en contra)
   Se diseña en 390 × 700 y se escala. Verde = mejoró, coral = empeoró. */
import { css, valorEn, GOBIERNOS, numero } from "./util.js";
import { trazo, forma, colorTono } from "./formas.js";

export const ANCHO = 390, ALTO = 700;

/**
 * Dónde va cada cosa. En el celu (pantalla vertical) el dibujo es de 390 × 700.
 * En pantallas anchas se arma a lo ancho: el alto es 640 y el ancho acompaña la proporción de la pantalla.
 */
export function disposicion(anchoDisp, altoDisp) {
  const aspecto = anchoDisp / Math.max(altoDisp, 1);
  // La colina (pulso) cruza casi todo el ancho y termina en el futuro. Los objetos van en el terreno
  // de adelante, en una fila fija ("plano"), así nunca tocan la línea aunque cambie mes a mes.
  if (aspecto < 0.95) {
    // Celu: alto fijo de 700 y el ancho acompaña la forma de la pantalla; todo se reparte de borde a borde
    const H = ALTO, W = Math.max(360, Math.round(H * aspecto)), x = (f) => Math.round(W * f), k = W / 390;
    return { modo: "movil", W, H, cieloAlto: 280, pajaros: [x(0.52), 214], sol: [x(0.17), 50, 9], cartel: x(0.2), nube: [x(0.72), 80, 1],
      montes: [360, 384], colina: [x(0.83), 372, 432], plano: 506, almacen: [x(0.05), 540, 1.15], arboles: [x(0.43), 2],
      // Casas con perspectiva, repartidas por todo el lado derecho: [x, base, tamaño] (lejos = más chica y más arriba)
      casas: [[x(0.66), 494, 0.8], [x(0.82), 462, 0.6], [x(0.89), 552, 1.12]], rotCasas: [x(0.66), 516],
      balanza: [x(0.52), 462], camino: [688, 39 / W], gente: [x(0.056), 21 * k], rotPobreza: [x(0.036), 602], notaCorta: true, pancarta: [1, 8] };
  }
  // En la PC el dibujo es más bajo (540) para que al escalarlo los objetos se vean grandes, no perdidos en la pantalla
  const H = 540, W = Math.round(H * Math.min(aspecto, 3)), x = (f) => Math.round(W * f);
  return { modo: "ancho", W, H, cieloAlto: 250, pajaros: [x(0.42), 160], sol: [x(0.08), 50, 6], cartel: x(0.3), nube: [x(0.62), 70, 1],
    montes: [292, 318], colina: [x(0.84), 284, 338], plano: 420, almacen: [x(0.03), 474, 1.3], arboles: [x(0.58), 4],
    casas: [[x(0.42), 432, 1], [x(0.5), 404, 0.72], [x(0.58), 450, 1.1], [x(0.68), 410, 0.78], [x(0.77), 462, 1.3]], rotCasas: [x(0.635), 448],
    balanza: [x(0.86), 372], camino: [522, 36 / W], gente: [x(0.05), 30], rotPobreza: [x(0.05) + 410, 498], notaCorta: false, pancarta: [6, 9] };
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const f1 = (n) => n.toFixed(1);
const texto = (x, y, t, clase, ancla = "start") => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${ancla}" class="${clase}">${esc(t)}</text>`;
const enlace = (href, nombre, contenido) => `<a href="${href}" aria-label="${esc(nombre)}" class="p-zona">${contenido}</a>`;
const anidar = (svg, x, y, w, h) => svg.replace(/<svg [^>]*?viewBox="([^"]+)"[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="$1">`);
const norm = (v, vs) => { const min = Math.min(...vs), max = Math.max(...vs); return max > min ? (v - min) / (max - min) : 0.5; };
/** Rótulo: nombre chico + valor con flecha de color. */
const rotulo = (x, y, nombre, d, ancla = "start") => d
  ? texto(x, y, nombre, "p-nombre", ancla) + texto(x, y + 17, `${d.valor}${d.unidadCorta ? ` ${d.unidadCorta}` : ""} ${d.simbolo}`, `p-valor ${d.tono}`, ancla)
  : "";
const valorDe = (d) => `${d.valor}${d.unidadCorta ? ` ${d.unidadCorta}` : ""} ${d.simbolo}`;
/** Color del tono, oscurecido para leerse sobre fondos claros (telas, carteles, chanchito). */
const tonoSobreClaro = (tono) => tono === "neutro" ? "#3a3340" : mezclar(colorTono(tono), "#000000", tono === "bueno" ? 0.5 : 0.4);
/** Con un plazo elegido en la rueda, el número grande es cuánto se movió; sin plazo, el valor de hoy. */
const grande = (d, x) => (d.plazo ? `${x.delta} ${x.simbolo}` : valorDe(x));
const sombra = (x, y, rx, ry = rx * 0.22) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#000" opacity=".16"/>`;
/** Contorno suave de una nube hecha de bolas [x, y, r]: el borde más lejano en cada dirección desde el centro,
    con la base aplanada (las nubes de tormenta y de buen tiempo tienen la panza chata) y suavizado. */
function contornoNube(bolas, cx, cy, base, panza = 0) {
  // panza: cuánto se curva hacia abajo la base en el medio (0 = chata); con muchas nubes chatas a la misma altura, sus
  // bases se alineaban en una línea recta que cruzaba el cielo
  const xMin = Math.min(...bolas.map(([x, , r]) => x - r)), xMax = Math.max(...bolas.map(([x, , r]) => x + r));
  const piso = (x) => { const t = (2 * (x - xMin)) / (xMax - xMin || 1) - 1; return base + panza * Math.max(0, 1 - t * t); };
  const N = 96, pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
    let lejos = 0;
    for (const [x, y, r] of bolas) { // intersección del rayo con cada círculo: la más lejana
      const ox = x - cx, oy = y - cy, b = ox * ux + oy * uy, c = ox * ox + oy * oy - r * r, d = b * b - c;
      if (d >= 0) lejos = Math.max(lejos, b + Math.sqrt(d));
    }
    const px = cx + ux * lejos;
    pts.push([px, Math.min(cy + uy * lejos, piso(px))]);
  }
  // Catmull-Rom cerrado → curvas Bézier
  let dd = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
    dd += ` C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return dd + "Z";
}

/** El pulso del país sin texto: solo un latido (sin dibujo detrás), verde si el pulso mejoró en el plazo de la rueda,
    coral si empeoró, gris si quedó igual, con "pulso" chico al costado. (cx, cy) = centro; va pegado debajo de la línea. */
function emblemaPulso(cx, cy, tono, oscuro) {
  const col = tono === "bueno" ? colorTono("bueno") : tono === "malo" ? colorTono("malo") : (oscuro ? "#aab2bf" : "#7d8794");
  const latido = `M${f1(cx - 30)} ${f1(cy)} h14 l4 -9 l5 17 l5 -21 l4 13 h${f1(28)}`;
  return `<g class="p-emblema-pulso">
    <path d="${latido}" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="${oscuro ? 0.25 : 0.7}"/>
    <path d="${latido}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="${f1(cx + 34)}" y="${f1(cy + 4)}" class="p-chico" fill="${col}">pulso</text></g>`;
}

/** Mezcla dos colores hex (t = 0 → a, 1 → b). */
export function mezclar(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
export const esOscuro = () => { const n = parseInt(css("--fondo").slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 100; };

/**
 * Colores "reales": cielo, montañas, pasto y tierra. El cielo va de celeste despejado (los datos de la semana
 * vienen bien) a gris cubierto (vienen mal). De noche, de azul estrellado a gris nublado.
 */
export function coloresReales(puntaje, oscuro) {
  const p = Math.max(0, Math.min(1, puntaje));
  if (oscuro) return {
    cieloArriba: mezclar("#24282e", "#0b1d3a", p), cieloAbajo: mezclar("#454b53", "#2a4a72", p),
    lejos: ["#3c4556", "#2b3342"], cerca: ["#2f4038", "#26332d"], suelo: ["#44522f", "#2f3a22"], camino: ["#5e4f39", "#4a3e2d"], estrellas: p,
  };
  const gris = 1 - p;
  return {
    cieloArriba: mezclar("#3d9be0", "#8d98a3", gris), cieloAbajo: mezclar("#cbe9fb", "#d4d8dc", gris),
    lejos: [mezclar("#7f95b6", "#8f97a2", gris * 0.6), mezclar("#b4c3d8", "#b9bec5", gris * 0.6)], cerca: [mezclar("#6f9a83", "#7f8f86", gris * 0.5), mezclar("#9cbfa6", "#a3ada6", gris * 0.5)],
    suelo: [mezclar("#a8bb6c", "#9aa48a", gris * 0.45), mezclar("#7d9450", "#76806a", gris * 0.45)], camino: ["#d3b98d", "#b89a6c"], estrellas: 0,
  };
}

export function paisaje(d, L = disposicion(ANCHO, ALTO), margen = [0, 0, 0]) {
  const [mx, myArriba, myAbajo = myArriba] = margen;
  const k = d.claves, W = L.W, H = L.H;
  // Cada objeto anota dónde está parado (la altura de su base) y su dibujo: así el perrito del inicio (js/perro.js)
  // queda tapado cuando pasa por detrás de algo y se ve entero cuando pasa por delante.
  d.tapas = [];
  const tapar = (base, svg) => d.tapas.push({ base, svg });
  // En colores reales, el día y la noche los deciden los datos: bien = de día, mal = de noche. En colores de la app, el tema.
  const oscuro = d.real ? (d.clima?.nivel ?? 2) >= 3 : esOscuro();
  d.noche = oscuro;
  const nivel = d.clima?.nivel ?? 2; // 0 despejado … 5 tornado
  const R = d.real ? coloresReales([1, 0.78, 0.48, 0.32, 0.16, 0.04][nivel], oscuro) : null;
  const C = {
    fondo: css("--fondo"), sup: css("--superficie"), sup2: css("--superficie-2"), tinta: css("--tinta"), tinta2: css("--tinta-2"),
    bueno: css("--linea-bueno"), malo: css("--linea-malo"), neutro: css("--neutro"), lila: css("--pastel"),
    arena: css("--arena"), arenaSuave: css("--arena-suave"), cielo: css("--cielo"), cieloSuave: css("--cielo-suave"),
  };
  // En colores reales el dibujo no depende del tema del teléfono: paredes, trazos y tintas según sea de día o de noche
  if (d.real) Object.assign(C, oscuro
    ? { fondo: "#111714", sup: "#d8d2c4", sup2: "#3a4038", tinta: "#eef3ec", tinta2: "#2c332e", bueno: "#5fb07c", malo: "#c45f49", lila: "#bba8f0", arena: "#e0b85a", arenaSuave: "#5a4c2c", cielo: "#8fc4ef", cieloSuave: "#2a4058" }
    : { fondo: "#f3f1e8", sup: "#ffffff", sup2: "#e6e2d6", tinta: "#1f2a24", tinta2: "#4f5c54", bueno: "#1a6e42", malo: "#de7356", lila: "#6f55d6", arena: "#a8790a", arenaSuave: "#f5ebcc", cielo: "#2f7cc4", cieloSuave: "#dde9f6" });
  const luzVentana = oscuro ? "#ffd27a" : "#f2b84b";
  const montana = R ? R.lejos : [mezclar(C.lila, C.fondo, oscuro ? 0.55 : 0.35), mezclar(C.lila, C.fondo, 0.85)];
  const montana2 = R ? R.cerca : [mezclar(C.cielo, C.fondo, oscuro ? 0.6 : 0.45), mezclar(C.cielo, C.fondo, 0.9)];
  const sueloC = R ? [R.suelo[0], R.suelo[1], mezclar(R.suelo[1], C.fondo, 0.45)] : [mezclar(C.sup2, C.arenaSuave, 0.35), C.sup2, mezclar(C.sup2, C.fondo, 0.5)];
  d.colorSuelo = sueloC[2]; // la hoja de abajo toma este color: es el mismo suelo
  const defs = `<linearGradient id="p-montana" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${montana[0]}"/><stop offset="1" stop-color="${montana[1]}"/></linearGradient>
    <linearGradient id="p-montana2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${montana2[0]}"/><stop offset="1" stop-color="${montana2[1]}"/></linearGradient>
    <linearGradient id="p-suelo" gradientUnits="userSpaceOnUse" x1="0" y1="${L.colina[1] - 20}" x2="0" y2="${f1(H + myAbajo)}"><stop offset="0" stop-color="${sueloC[0]}"/><stop offset=".5" stop-color="${sueloC[1]}"/><stop offset="1" stop-color="${sueloC[2]}"/></linearGradient>
    <linearGradient id="p-futuro" gradientUnits="userSpaceOnUse" x1="${L.colina[0]}" y1="0" x2="${W + 330}" y2="0"><stop offset="0" stop-color="${C.lila}" stop-opacity=".55"/><stop offset="1" stop-color="${C.lila}" stop-opacity="0"/></linearGradient>
    <radialGradient id="p-halo"><stop offset="0" stop-color="${C.arenaSuave}" stop-opacity=".9"/><stop offset="1" stop-color="${C.arenaSuave}" stop-opacity="0"/></radialGradient>
    <radialGradient id="p-sol" cx=".38" cy=".35"><stop offset="0" stop-color="#fff6d8"/><stop offset=".6" stop-color="${mezclar(C.arenaSuave, C.arena, 0.35)}"/><stop offset="1" stop-color="${mezclar(C.arenaSuave, C.arena, 0.7)}"/></radialGradient>
    <radialGradient id="p-lomo-nube" cx=".42" cy=".42" r=".6"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <radialGradient id="p-panza-nube" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#0d1420" stop-opacity=".45"/><stop offset=".55" stop-color="#0d1420" stop-opacity=".22"/><stop offset="1" stop-color="#0d1420" stop-opacity="0"/></radialGradient>
    <linearGradient id="p-nube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${oscuro ? mezclar(C.sup2, "#ffffff", 0.12) : "#ffffff"}"/><stop offset="1" stop-color="${mezclar(C.sup2, C.tinta2, 0.25)}"/></linearGradient>
    <linearGradient id="p-vidrio" x1="0" x2="1"><stop offset="0" stop-color="${C.sup}" stop-opacity=".95"/><stop offset=".5" stop-color="${C.sup}" stop-opacity=".7"/><stop offset="1" stop-color="${C.sup2}" stop-opacity=".95"/></linearGradient>
    <linearGradient id="p-camino" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R ? R.camino[0] : mezclar(C.arenaSuave, C.sup2, 0.3)}"/><stop offset="1" stop-color="${R ? R.camino[1] : mezclar(C.arenaSuave, C.fondo, 0.4)}"/></linearGradient>`;
  let atras = "", medio = "", frente = "", defsExtra = "";

  // ---------- Cielo y clima (pieza compartida) ----------
  const cc = cieloYClima({ W, H, mx, nivel, oscuro, R, cieloAlto: L.cieloAlto, montes: L.montes, baseTornado: L.colina[1] - 2, pajaros: L.pajaros, tinta2: C.tinta2,
    cieloArriba: R ? R.cieloArriba : css("--pastel-suave"), cieloAbajo: R ? R.cieloAbajo : C.fondo });
  atras += cc.atras; defsExtra += cc.defs;
  const lluviaAdelante = cc.adelante;

  const brillo = oscuro ? "#cfdcff" : "#fff6d6"; // la luz que cae: sol cálido de día, luna fría de noche
  const solX = L.sol[0], solY = L.sol[1] + (10 - (d.notaNum ?? 5)) * L.sol[2];
  // ---------- Sol = nota ----------
  if (d.notaNum != null) {
    const sx = L.sol[0], sy = L.sol[1] + (10 - d.notaNum) * L.sol[2], r = 31;
    const rayos = Array.from({ length: 16 }, (_, i) => {
      const a = (i * 22.5) * Math.PI / 180, largo = i % 2 ? 9 : 15, ancho = 0.11;
      const p = (rr, da) => `${f1(sx + rr * Math.cos(a + da))} ${f1(sy + rr * Math.sin(a + da))}`;
      return `<path d="M${p(r + 5, -ancho)} L${p(r + 5 + largo, 0)} L${p(r + 5, ancho)} Z"/>`;
    }).join("");
    atras += enlace("#/nota", "Nota en datos", `<circle cx="${sx}" cy="${sy}" r="78" fill="url(#p-halo)"/>
      <g fill="${mezclar(C.arenaSuave, C.arena, 0.55)}" class="p-rayos" style="transform-origin:${sx}px ${sy}px">${rayos}</g>
      <circle cx="${sx}" cy="${sy}" r="${r}" fill="url(#p-sol)"/><circle cx="${sx}" cy="${sy}" r="${r}" fill="none" stroke="${C.arena}" stroke-opacity=".35"/>
      ${(() => { // la flecha va adentro del sol, debajo del número: "↗ subió" / "↘ bajó"
        const mov = d.tonoNota === "bueno" ? "↗ mejoró" : d.tonoNota === "malo" ? "↘ empeoró" : "";
        return mov ? `${texto(sx, sy + 3, d.nota, "p-nota sol", "middle")}<text x="${sx}" y="${f1(sy + 17)}" text-anchor="middle" class="p-sol-mov" fill="${tonoSobreClaro(d.tonoNota)}">${mov}</text>`
          : texto(sx, sy + 8, d.nota, "p-nota sol", "middle"); })()}
      <path id="p-arco-sol" d="M${f1(sx - r - 26)} ${f1(sy)} A${r + 26} ${r + 26} 0 0 0 ${f1(sx + r + 26)} ${f1(sy)}" fill="none"/>
      <text class="p-arco"><textPath href="#p-arco-sol" startOffset="50%" text-anchor="middle">${d.etiquetaPlazo || (d.personal?.pesos ? "NOTA CON TUS PESOS" : d.plazo ? "NOTA DEL PERÍODO" : "NOTA DE GESTIÓN")}</textPath></text>
      ${d.avisoPlazo ? d.avisoPlazo.map((l, k) => texto(8, sy + r + 44 + k * 11, l, "p-chico", "start")).join("") : ""}`);
    // Lo que está a tu medida en este aparato (pesos de la nota o clima elegido a mano): se dice, y lleva a Ajustes
    // para volver a lo de fábrica. Si no, una captura de este teléfono y otra de la computadora no coincidirían.
    if (d.personal?.lineas.length) {
      const y0 = sy + r + 44 + (d.avisoPlazo?.length || 0) * 11 + (d.avisoPlazo ? 6 : 0);
      atras += enlace("#/ajustes", "A tu medida en este aparato: tocá para volver a lo de fábrica",
        `${d.personal.lineas.map((l, k) => texto(8, y0 + k * 11, l, "p-chico p-personal", "start")).join("")}${texto(8, y0 + d.personal.lineas.length * 11, "tocá para volver a fábrica", "p-chico p-personal-link", "start")}`);
    }
  }
  // Sin nota (un gobierno sin datos comparables, como Cristina Kirchner con el INDEC intervenido): un sol apagado que
  // dice el nombre del gobierno y por qué no hay nota, en vez de no dibujar nada
  else if (d.etiquetaPlazo) {
    const sx = L.sol[0], sy = L.sol[1] + 5 * L.sol[2], r = 28;
    atras += enlace("#/nota", "Nota: sin datos comparables", `<circle cx="${sx}" cy="${sy}" r="${r}" fill="${oscuro ? "#5b6170" : "#e9e4d4"}" opacity=".85" stroke="${C.tinta2}" stroke-dasharray="3 4"/>
      <text x="${sx}" y="${f1(sy + 5)}" text-anchor="middle" class="p-chico">sin nota</text>
      ${texto(8, sy + r + 16, d.etiquetaPlazo, "p-chico", "start")}
      ${(d.avisoPlazo || []).map((l, n) => texto(8, sy + r + 30 + n * 11, l, "p-chico", "start")).join("")}`);
  }

  // ---------- Balance del período, arriba ----------
  // ---------- Nube = riesgo país, rayo = alertas ----------
  const rp = k.riesgo_pais;
  if (rp) {
    const s = (0.82 + 0.5 * Math.min(1, rp.valorNum / 2500)) * L.nube[2], cx = L.nube[0], cy = L.nube[1];
    const bolas = [[-44, 14, 22], [-20, -6, 30], [12, -16, 32], [40, -2, 26], [56, 16, 18], [-4, 18, 28], [28, 20, 24]];
    // Si el riesgo país empeoró, la nube se oscurece y tira rayos; si mejoró, queda más clara
    // Un solo contorno que envuelve todas las bolas (antes eran círculos sueltos, cada uno con su degradé y su brillo,
    // y se notaban): se recorre la nube en 96 direcciones desde el centro, se toma el borde más lejano y se suaviza
    const nube = `<path d="${contornoNube(bolas.map(([dx, dy, rr]) => [cx + dx * s, cy + dy * s, rr * s]), cx + 6 * s, cy + 6 * s, cy + 40 * s)}"/>`;
    const rayos = rp.tono === "malo" ? [[-46, 0], [50, 0.9]].map(([dx, demora]) => { const bx = cx + dx * s, by = cy + 22 * s;
      return `<path d="M${f1(bx)} ${f1(by)} l-9 22 h9 l-11 28 l26 -36 h-11 l9 -16 z" fill="#ffe27a" stroke="#fff3b0" stroke-width="1" class="p-rayo-nube" style="animation-delay:${demora}s"/>`; }).join("") : "";
    // Color propio según cómo viene el riesgo (no según el cielo): clara si mejoró, gris si quedó igual, pizarra si
    // empeoró; con un borde que la recorta sobre cualquier cielo (de día, de noche o con tormenta)
    const claro = rp.tono !== "malo", relleno = rp.tono === "bueno" ? "#fbf8ef" : rp.tono === "malo" ? "#76808e" : "#dde1e6";
    const tinta = claro ? "#25303c" : "#ffffff", borde = claro ? "rgba(37,48,60,.22)" : "rgba(255,255,255,.6)";
    // El medidor es parte de la nube: un arco de verde a rojo con una aguja que marca dónde está hoy el riesgo dentro de
    // toda su historia (abajo = el más bajo que tuvo; arriba a la derecha = el más alto)
    const hist = rp.todos.map((p) => p[1]).concat(rp.valorNum), lo = Math.min(...hist), hi = Math.max(...hist);
    const t = hi > lo ? (rp.valorNum - lo) / (hi - lo) : 0.5, mx = cx + 8 * s, gy = cy + 6 * s, gr = 27 * s;
    const punto = (ang, r) => [mx + r * Math.cos((ang * Math.PI) / 180), gy + r * Math.sin((ang * Math.PI) / 180)];
    const tramos = ["#2f8f5b", "#8cbf4f", "#e0c33a", "#e3893a", "#d1603d"].map((col, k) => {
      const a0 = 180 + k * 36 + 2, a1 = a0 + 32, [x0, y0] = punto(a0, gr), [x1, y1] = punto(a1, gr);
      return `<path d="M${f1(x0)} ${f1(y0)} A${f1(gr)} ${f1(gr)} 0 0 1 ${f1(x1)} ${f1(y1)}" stroke="${col}" stroke-width="${f1(4.2 * s)}" fill="none" stroke-linecap="round"/>`; }).join("");
    const [ax, ay] = punto(180 + 180 * t, gr * 0.86);
    // Debajo, solo el número y cuánto se movió (en puntos) con su flecha
    const dif = rp.base == null ? null : rp.valorNum - rp.base;
    const mov = dif == null ? "sin datos" : `${rp.simbolo} ${dif >= 0 ? "+" : "−"}${numero(Math.abs(dif), 0)}`;
    const colMov = claro ? tonoSobreClaro(rp.tono) : rp.tono === "malo" ? "#ffd2c4" : "#d4f6dd";
    atras += enlace(`#/indicador/${rp.id}`, `Riesgo país: ${rp.valor} puntos`, `${rayos}<g transform="translate(0 6)" fill="#000" opacity=".14">${nube}</g>
      <g fill="${relleno}">${nube}</g>
      <clipPath id="p-nube-forma">${nube}</clipPath><g clip-path="url(#p-nube-forma)">
        <ellipse cx="${f1(cx + 6 * s)}" cy="${f1(cy + 40 * s)}" rx="${f1(80 * s)}" ry="${f1(30 * s)}" fill="url(#p-panza-nube)" opacity="${claro ? 0.35 : 0.6}"/>
        <ellipse cx="${f1(cx - 4 * s)}" cy="${f1(cy - 16 * s)}" rx="${f1(56 * s)}" ry="${f1(26 * s)}" fill="url(#p-lomo-nube)" opacity="${claro ? 0.8 : 0.35}"/>
      </g>
      <g fill="none" stroke="${borde}" stroke-width="1.4">${nube}</g>
      <g class="p-medidor-nube">${tramos}
        <path d="M${f1(mx)} ${f1(gy)} L${f1(ax)} ${f1(ay)}" stroke="${claro ? "#25303c" : "#ffffff"}" stroke-width="${f1(2.2 * s)}" stroke-linecap="round"/>
        <circle cx="${f1(mx)}" cy="${f1(gy)}" r="${f1(3.2 * s)}" fill="${claro ? "#25303c" : "#ffffff"}"/></g>
      <text x="${f1(mx)}" y="${f1(gy + 17 * s)}" text-anchor="middle" class="p-nube-v" fill="${tinta}">${esc(rp.valor)}</text>
      <text x="${f1(mx)}" y="${f1(gy + 28 * s)}" text-anchor="middle" class="p-nube-c" fill="${colMov}">${esc(mov)}</text>`);
  }

  // Para el paralaje (js/paralaje.js) el fondo va en capas aparte, que se corren al inclinar el teléfono: el cielo (con
  // el sol y la nube del riesgo país) y las montañas. Lo de adelante queda quieto, como el marco de una ventana.
  const capaCielo = atras;
  atras = "";
  // ---------- Montañas al fondo (decorado, sin datos) ----------
  // Cordillera continua de borde a borde (en pantallas anchas también)
  const lejos = cordillera({ x0: -900, x1: W + 900, y0: L.montes[0], alto: 100, semilla: 11 });
  const cerca = cordillera({ x0: -900, x1: W + 900, y0: L.montes[1], alto: 46, semilla: 5, picos: false, suave: true });
  const fondoMontes = cordillera({ x0: -900, x1: W + 900, y0: L.montes[0] - 8, alto: 175, semilla: 9 });
  const cieloBajo = R ? R.cieloAbajo : C.fondo;
  atras += `<path d="${fondoMontes.d}" fill="${mezclar(montana[0], cieloBajo, 0.58)}"/><path d="${fondoMontes.sombras}" fill="${mezclar(montana[1], cieloBajo, 0.35)}" opacity=".5"/>
    <path d="${fondoMontes.nieves}" fill="#fff" opacity="${oscuro ? 0.18 : 0.55}"/>
    <rect x="-900" y="${L.montes[0] - 120}" width="${W + 1800}" height="130" fill="url(#p-bruma-alta)"/>
    <path d="${lejos.d}" fill="url(#p-montana)" stroke-linejoin="round"/><path d="${lejos.sombras}" fill="#1b2140" opacity="${oscuro ? 0.32 : 0.24}"/>
    <path d="${lejos.nieves}" fill="#fff" opacity="${oscuro ? 0.35 : 0.8}"/>
    <defs><linearGradient id="p-bruma-alta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cieloBajo}" stop-opacity="0"/><stop offset="1" stop-color="${cieloBajo}" stop-opacity=".45"/></linearGradient>
    <linearGradient id="p-bruma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${oscuro ? "#0c1224" : "#ffffff"}" stop-opacity="0"/><stop offset="1" stop-color="${oscuro ? "#0c1224" : "#ffffff"}" stop-opacity="${oscuro ? 0.4 : 0.3}"/></linearGradient></defs>
    <rect x="-900" y="${L.montes[0] - 50}" width="${W + 1800}" height="76" fill="url(#p-bruma)"/>
    <path d="${cerca.d}" fill="url(#p-montana2)" stroke-linejoin="round"/>`;

  const capaMontes = atras;
  atras = "";
  // ---------- Colina = pulso del país; futuro = amanecer ----------
  const [hoyX, yArriba, yAbajo] = L.colina;
  const t = trazo(d.pulso.map((p) => p[1]), "sube", 0, hoyX, yArriba, yAbajo, 3.2);
  const [hx, hy] = t.ultimo;
  d.cresta = t.xy; d.hoy = [hx, hy];
  const suelo = (x) => {
    if (x >= hx) return hy;
    const xy = t.xy; const i = xy.findIndex((p) => p[0] >= x); if (i <= 0) return xy[0][1];
    const [a, b] = [xy[i - 1], xy[i]]; return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  };
  medio += `<path d="M-900 ${H + 400} L-900 ${f1(t.xy[0][1])} L${t.xy.map((p) => p.map(f1).join(" ")).join(" L")} L${W + 900} ${f1(hy)} L${W + 900} ${H + 400} Z" fill="url(#p-suelo)"/>`;
  // ---------- Vida del suelo (decorado, va detrás de todo): loma suave, pasto, flores de día o luciérnagas de noche, arbustos y piedras ----------
  {
    const az = ((sem) => () => (sem = (sem * 9301 + 49297) % 233280) / 233280)(31);
    const pastoOsc = mezclar(sueloC[1], "#000000", 0.22), pastoClaro = mezclar(sueloC[0], "#ffffff", 0.14);
    const yb = L.colina[2] + 46, yCamino = (x) => L.camino[0] - x * L.camino[1];
    // Chacras al fondo, en perspectiva (fugan hacia el centro), separadas por cortinas de árboles
    let vida = "";
    { const vx = W * 0.55, vy = L.colina[1] - 90, bruma = oscuro ? "#0c1224" : "#ffffff", filas = [[L.colina[2] + 14, L.colina[2] + 26], [L.colina[2] + 26, L.colina[2] + 46]];
      const tonosChacra = [mezclar(sueloC[0], "#e3c66e", 0.4), mezclar(sueloC[0], "#ffffff", 0.08), mezclar(sueloC[0], "#000000", 0.08), mezclar(sueloC[0], "#b08a5a", 0.35), mezclar(sueloC[0], "#c9d86a", 0.3)];
      const enX = (x, y, y0) => vx + ((x - vx) * (y - vy)) / (y0 - vy);
      for (const [fi, [ya, yb2]] of filas.entries()) {
        let x = -mx - 80 - az() * 40;
        while (x < W + mx + 80) { const w = 46 + az() * 80, c = tonosChacra[Math.floor(az() * tonosChacra.length)], surcos = az() < 0.5;
          const pts = [[enX(x, ya, yb2), ya], [enX(x + w, ya, yb2), ya], [x + w, yb2], [x, yb2]].map((q) => q.map(f1).join(" ")).join(" L");
          // la fila de atrás casi se funde con el pasto (sin borde recto que cruce la pantalla); la de adelante se ve más
          vida += `<path d="M${pts} Z" fill="${mezclar(c, bruma, 0.3 - fi * 0.1)}" opacity="${fi ? 0.62 : 0.34}"/>${surcos ? `<path d="M${pts} Z" fill="url(#p-surcos)" opacity="${f1(fi ? 0.3 : 0.16)}"/>` : ""}`;
          x += w; }
        vida += `<path d="M${-mx - 80} ${yb2} ${Array.from({ length: 44 }, (_, q) => { const xx = -mx - 80 + ((W + 2 * mx + 160) * (q + 1)) / 44; return `Q${f1(xx - 4)} ${f1(yb2 - 2.5 - az() * 3)} ${f1(xx)} ${yb2}`; }).join(" ")}" fill="${mezclar(pastoOsc, bruma, 0.2 - fi * 0.08)}" opacity=".75"/>`;
      } }
    // Lomas suaves, con el borde de arriba tomado por la luz
    const lomaA = `M-900 ${yb} Q${f1(W * 0.3)} ${yb - 28} ${f1(W * 0.62)} ${yb - 4} T${W + 900} ${yb - 12}`, lomaB = `M-900 ${yb + 70} Q${f1(W * 0.45)} ${yb + 40} ${f1(W * 0.8)} ${yb + 66} T${W + 900} ${yb + 60}`;
    vida += `<path d="${lomaA} L${W + 900} ${yb + 90} L-900 ${yb + 64} Z" fill="${pastoClaro}" opacity=".42"/><path d="${lomaA}" fill="none" stroke="${brillo}" stroke-opacity="${oscuro ? 0.14 : 0.45}" stroke-width="1.6"/>
      <path d="${lomaB} L${W + 900} ${yb + 130} L-900 ${yb + 130} Z" fill="${pastoOsc}" opacity=".18"/><path d="${lomaB}" fill="none" stroke="${brillo}" stroke-opacity="${oscuro ? 0.1 : 0.32}" stroke-width="1.4"/>`;
    for (let i = 0; i < 5; i++) { // arbustos
      const x = -mx + (W + 2 * mx) * az(), tope = yCamino(x) - 34, y = yb + (tope - yb) * az(), k = 0.7 + 0.6 * az();
      vida += `<ellipse cx="${f1(x)}" cy="${f1(y + 1)}" rx="${f1(13 * k)}" ry="${f1(3 * k)}" fill="#000" opacity=".14"/>
        <circle cx="${f1(x - 6 * k)}" cy="${f1(y - 5 * k)}" r="${f1(6 * k)}" fill="${pastoOsc}"/><circle cx="${f1(x + 5 * k)}" cy="${f1(y - 6 * k)}" r="${f1(7 * k)}" fill="${mezclar(pastoOsc, sueloC[0], 0.25)}"/>
        <circle cx="${f1(x)}" cy="${f1(y - 9 * k)}" r="${f1(6 * k)}" fill="${mezclar(pastoOsc, sueloC[0], 0.4)}"/><circle cx="${f1(x - 2 * k)}" cy="${f1(y - 11 * k)}" r="${f1(2.2 * k)}" fill="#ffffff" opacity=".12"/>`;
    }
    for (let i = 0; i < 44; i++) { // matas de pasto, más grandes cuanto más cerca
      const x = -mx + (W + 2 * mx) * az(), tope = yCamino(x) - 26, y = yb - 14 + (tope - yb + 14) * az(), h = 4 + 5 * Math.max(0, (y - yb) / Math.max(1, tope - yb));
      vida += `<path d="M${f1(x - h * 0.6)} ${f1(y)} l${f1(h * 0.3)} ${f1(-h)} l${f1(h * 0.2)} ${f1(h * 0.75)} l${f1(h * 0.25)} ${f1(-h * 1.1)} l${f1(h * 0.2)} ${f1(h * 1.05)} l${f1(h * 0.3)} ${f1(-h * 0.8)} l${f1(h * 0.1)} ${f1(h * 0.8)} z" fill="${az() < 0.6 ? pastoOsc : pastoClaro}"/>`;
    }
    for (let i = 0; i < 16; i++) { // pasto del lado de acá del camino
      const x = -mx + (W + 2 * mx) * az(), y = yCamino(x) + 30 + (H + myAbajo - yCamino(x) - 40) * az(), h = 8 + 4 * az();
      vida += `<path d="M${f1(x - h * 0.6)} ${f1(y)} l${f1(h * 0.3)} ${f1(-h)} l${f1(h * 0.2)} ${f1(h * 0.75)} l${f1(h * 0.25)} ${f1(-h * 1.1)} l${f1(h * 0.2)} ${f1(h * 1.05)} l${f1(h * 0.3)} ${f1(-h * 0.8)} l${f1(h * 0.1)} ${f1(h * 0.8)} z" fill="${az() < 0.6 ? pastoOsc : pastoClaro}"/>`;
    }
    for (let i = 0; i < 20; i++) {
      const x = -mx + (W + 2 * mx) * az(), tope = yCamino(x) - 24, y = yb + (tope - yb) * az();
      vida += oscuro ? `<circle cx="${f1(x)}" cy="${f1(y - 12)}" r="1.6" fill="#fff3a0" class="v-luciernaga" style="animation-delay:-${f1(az() * 3)}s"/>`
        : `<path d="M${f1(x)} ${f1(y)} v-5" stroke="${pastoOsc}" stroke-width=".8"/><circle cx="${f1(x)}" cy="${f1(y - 5)}" r="2" fill="${["#ffffff", "#f6c945", "#f29bb8", "#ffffff"][i % 4]}"/><circle cx="${f1(x)}" cy="${f1(y - 5)}" r=".8" fill="#d9952f"/>`;
    }
    for (let i = 0; i < 7; i++) { // piedras
      const x = -mx + (W + 2 * mx) * az(), tope = yCamino(x) - 24, y = yb + (tope - yb) * az(), k = 0.7 + az();
      vida += `<path d="M${f1(x - 5 * k)} ${f1(y)} l${f1(1.5 * k)} ${f1(-3.5 * k)} l${f1(3.5 * k)} ${f1(-1.5 * k)} l${f1(3 * k)} ${f1(2 * k)} l${f1(2 * k)} ${f1(3 * k)} z" fill="${oscuro ? "#6e6a63" : "#a8a398"}" stroke="${oscuro ? "#2a2723" : "#5f5a52"}" stroke-width=".7" stroke-linejoin="round"/>
        <path d="M${f1(x - 3.5 * k)} ${f1(y - 3.5 * k)} l${f1(3.5 * k)} ${f1(-1.5 * k)} l${f1(1 * k)} ${f1(3 * k)} z" fill="#ffffff" opacity=".25"/>`;
    }
    medio += vida;
  }
  medio += enlace("#/s/futuro", "Futuro", `<path d="M${hx} ${hy} L${W + 330} ${hy - 170} L${W + 330} ${hy + 60} Z" fill="url(#p-futuro)"/>
    <path d="M${hx} ${hy} L${W + 330} ${hy - 60}" stroke="${C.lila}" stroke-width="2" stroke-dasharray="3 5" fill="none"/>
    <path d="M${hx} ${hy} L${W + 330} ${hy - 130}" stroke="${C.lila}" stroke-width="1" stroke-dasharray="2 6" fill="none" opacity=".6"/>
    ${hx + 14 > W - 80 ? texto(W + Math.min(mx, 14) - 4, hy - 20, "futuro ✦", "p-futuro grande", "end") : texto(hx + 56, hy - 20, "futuro ✦", "p-futuro grande", "start")}`);
  medio += enlace("#/pulso", "Pulso del país", `<path d="M${t.xy.map((p) => p.map(f1).join(" ")).join(" L")}" stroke="${R && !oscuro ? "#ffffff" : C.fondo}" stroke-width="9" fill="none" stroke-linejoin="round" opacity="${R ? 0.65 : 0.5}"/>${t.svg}
    ${(() => { // pegado debajo de la línea, a unos dos tercios de su largo (antes de la etiqueta de HOY)
      const p = t.xy[Math.max(0, Math.round(t.xy.length * 0.62))] || [hx - 120, hy];
      return emblemaPulso(Math.min(p[0], hx - 140), p[1] + 30, d.tonoPulso, oscuro); })()}`);
  medio += `<circle cx="${hx}" cy="${hy}" r="9" fill="${C.lila}" opacity=".25"/><circle cx="${hx}" cy="${hy}" r="5" fill="${C.fondo}" stroke="${C.tinta}" stroke-width="2"/>${(() => { // etiqueta "HOY · fecha" con un piquito que señala el punto de la línea
    const w = d.hoyFecha ? 86 : 40, x0 = Math.min(hx - w / 2, W - w - 4), y0 = hy + 13;
    return `<path d="M${f1(hx - 5)} ${y0} L${hx} ${f1(hy + 6)} L${f1(hx + 5)} ${y0} Z" fill="#20262c"/><rect x="${f1(x0)}" y="${y0}" width="${w}" height="19" rx="9.5" fill="#20262c" stroke="${C.lila}" stroke-width="1.2"/>
      <text x="${f1(x0 + w / 2)}" y="${y0 + 13}" text-anchor="middle" class="p-hoy"><tspan class="h">HOY</tspan>${d.hoyFecha ? `<tspan dx="5">${esc(d.hoyFecha)}</tspan>` : ""}</text>`; })()}`;

  // ---------- Balance = cartel de madera en la colina: una flecha a "mejoraron", otra a "empeoraron" ----------
  {
    const cx = L.cartel, gy = suelo(cx) + 2, madera = "#b98a56", maderaOsc = "#7d5a35";
    const tabla = (y, der, color, txt) => {
      const x0 = der ? cx - 4 : cx - 54, x1 = der ? cx + 50 : cx + 4, punta = der ? `L${x1 + 8} ${y + 8} L${x1} ${y + 16}` : `L${x0 - 8} ${y + 8} L${x0} ${y + 16}`;
      const pintura = color === "bueno" ? "#1f7a49" : "#c0533b";
      return `<path d="M${der ? x0 : x1} ${y} L${der ? x1 : x0} ${y} ${punta} L${der ? x0 : x1} ${y + 16} Z" fill="${pintura}" stroke="${maderaOsc}" stroke-width="1.1" stroke-linejoin="round"/>
        ${texto(der ? cx + 23 : cx - 25, y + 12.5, txt, `p-cartel ${color}`, "middle")}`;
    };
    const posteBalance = `<rect x="${cx - 2.5}" y="${f1(gy - 62)}" width="5" height="62" fill="${maderaOsc}"/><rect x="${cx}" y="${f1(gy - 62)}" width="2.5" height="62" fill="#000" opacity=".28"/><rect x="${cx - 2.5}" y="${f1(gy - 62)}" width="1" height="62" fill="${madera}" opacity=".8"/>
      ${tabla(gy - 60, true, "bueno", `↗ ${d.buenos}`)}${tabla(gy - 40, false, "malo", `↘ ${d.malos}`)}`;
    tapar(gy, posteBalance);
    medio += enlace("#/balance", "Balance: mejoras y caídas", `${sombra(cx, gy + 1, 10)}${posteBalance}
      ${texto(cx, gy - 68, `balance de ${d.total} datos`, "p-mini", "middle")}`);
  }

  // ---------- Almacén = inflación mensual: toldo verde si bajó, coral si subió; pizarra con el dato y los últimos meses ----------
  const inf = k.inflacion_mensual;
  if (inf) {
    const [x, gy, escala = 1] = L.almacen, col = colorTono(inf.tono), w = 58, h = 38, pared = oscuro ? "#cdbf9f" : "#efe2c2";
    const rayas = Array.from({ length: 7 }, (_, i) => `<path d="M${f1(x + i * (w + 8) / 7 - 4)} ${f1(gy - h)} h${f1((w + 8) / 7)} v9 q${f1(-(w + 8) / 14)} 5 ${f1(-(w + 8) / 7)} 0 z" fill="${i % 2 ? "#ffffff" : col}" stroke="${mezclar(col, "#000000", 0.3)}" stroke-width=".6"/>`).join("");
    const ult = inf.puntos.slice(-6).map((p) => p[1]), mx = Math.max(...ult, 0.1);
    const px = x + w + 10, py = gy - (d.pizarra ? 44 : 34);
    const barras = ult.map((v, i) => { const bh = Math.max(1.5, (v / mx) * 10); return `<rect x="${f1(px + 4 + i * 4.6)}" y="${f1(py + 27 - bh)}" width="3" height="${f1(bh)}" fill="${i === ult.length - 1 ? col : "#e8eee9"}" opacity="${i === ult.length - 1 ? 1 : 0.7}"/>`; }).join("");
    const tienda = `<g transform="translate(${x} ${gy}) scale(${escala}) translate(${-x} ${-gy})">${sombra(x + w / 2 + 8, gy + 1, w * 0.75)}
      <path d="M${x + w} ${f1(gy - h - 13)} l7 -4 V${f1(gy - 4)} L${x + w} ${gy} Z" fill="${mezclar(pared, "#3a2a18", 0.42)}" stroke="${C.tinta2}" stroke-width=".9" stroke-linejoin="round"/>
      <rect x="${x}" y="${f1(gy - h)}" width="${w}" height="${h}" fill="${pared}" stroke="${C.tinta2}" stroke-width="1.1"/>
      <rect x="${x}" y="${f1(gy - h)}" width="${w}" height="${h}" fill="url(#p-pared-luz)"/>
      <rect x="${x - 3}" y="${f1(gy - h - 13)}" width="${w + 6}" height="13" fill="${mezclar(pared, "#7a5a3a", 0.35)}" stroke="${C.tinta2}" stroke-width="1"/>
      <text x="${f1(x + w / 2)}" y="${f1(gy - h - 3.5)}" text-anchor="middle" class="p-letrero">ALMACÉN</text>
      <rect x="${x}" y="${f1(gy - h + 9)}" width="${w}" height="5" fill="#000" opacity=".14"/>${rayas}
      <rect x="${x + 7}" y="${f1(gy - h + 14)}" width="18" height="14" fill="${oscuro ? "#ffd27a" : "#bfe0f0"}" stroke="${C.tinta2}" stroke-width=".8"/>
      <path d="M${x + 9} ${f1(gy - h + 27)} l9 -12 h3 l-9 12 z" fill="#ffffff" opacity=".35"/>
      <path d="M${x + 9} ${f1(gy - h + 21)} h14 M${x + 9} ${f1(gy - h + 25)} h14" stroke="${mezclar(col, "#000000", 0.2)}" stroke-width="2"/>
      <rect x="${x + 33}" y="${f1(gy - 20)}" width="13" height="20" fill="${mezclar(pared, "#5a3d22", 0.6)}"/>
      <g class="p-pizarra"><path d="M${f1(px + 2)} ${f1(gy)} L${f1(px + 9)} ${f1(py)} M${f1(px + 30)} ${f1(gy)} L${f1(px + 23)} ${f1(py)}" stroke="#7a5a3a" stroke-width="2"/>
      <rect x="${f1(px - 2)}" y="${f1(py - 6)}" width="${d.pizarra ? 52 : 40}" height="${d.pizarra ? 47 : 36}" rx="2" fill="#26302b" stroke="#7a5a3a" stroke-width="2"/>
      ${d.pizarra ? `<text x="${f1(px + 24)}" y="${f1(py + 37)}" text-anchor="middle" class="p-tiza-chica">${esc(d.pizarra.chico)}</text>` : ""}
      <text x="${f1(px + (d.pizarra ? 24 : 18))}" y="${f1(py + 1.5)}" text-anchor="middle" class="p-tiza-chica">${d.pizarra ? esc(d.pizarra.titulo) : "inflación"}</text>
      <text x="${f1(px + (d.pizarra ? 24 : 18))}" y="${f1(py + 13)}" text-anchor="middle" class="p-tiza">${d.pizarra ? `${esc(d.pizarra.grande)}<tspan dx="1" fill="${d.pizarra.tono === "bueno" ? "#9be3b4" : d.pizarra.tono === "malo" ? "#ffb4a2" : "#e8e4d8"}">${d.pizarra.simbolo}</tspan>` : `${esc(inf.valor)}%${inf.simbolo}`}</text>${barras}</g></g>`;
    tapar(gy, tienda);
    medio += enlace(`#/indicador/${inf.id}`, "Inflación del mes", tienda);
  }

  // ---------- Barrio = salario real (ventanas prendidas = poder de compra) ----------
  const sal = k.salario_real;
  if (sal) {
    const ventanas = L.casas.length * 2, prendidas = Math.max(1, Math.round(norm(sal.valorNum, sal.todos.map((p) => p[1])) * ventanas));
    const modelos = [[38, 30, mezclar(C.arenaSuave, C.sup, 0.3), "#c97b5a"], [46, 40, C.sup, mezclar(C.lila, C.tinta2, 0.3)], [34, 28, mezclar(C.cieloSuave, C.sup, 0.3), "#8a6f5a"],
      [42, 34, mezclar(C.lila, C.sup, 0.75), "#b5695a"], [36, 46, mezclar(C.arenaSuave, C.sup, 0.6), mezclar(C.cielo, C.tinta2, 0.35)]];
    // De atrás para adelante (las más lejanas primero), para que las cercanas tapen a las lejanas
    const casas = L.casas.map(([x, base, e], i) => ({ x, base, e, m: modelos[i % modelos.length] })).sort((a, b) => a.base - b.base);
    let n = 0, dibujo = "";
    const geo = [];
    for (const { x, base, e, m: [w0, h0, pared, techo] } of casas) {
      const w = w0 * e, h = h0 * e, gy = base, techoH = w * 0.42, v = 9 * e;
      dibujo += sombra(x + w / 2, gy + 1, w * 0.62);
      const desdeCasa = dibujo.length;
      geo.push({ x, w, gy, h, chx: x + w * 0.68 + 3 * e, chy: gy - h - techoH * 0.9 });
      dibujo += `<path d="M${f1(x + w)} ${f1(gy - h)} l${f1(9 * e)} ${f1(-5 * e)} V${f1(gy - 5 * e)} L${f1(x + w)} ${f1(gy)} Z" fill="${mezclar(pared, "#1c1a26", 0.4)}" stroke="${C.tinta2}" stroke-width=".9" stroke-linejoin="round"/>
        <path d="M${f1(x + w / 2)} ${f1(gy - h - techoH)} l${f1(9 * e)} ${f1(-5 * e)} L${f1(x + w + 4 * e + 9 * e)} ${f1(gy - h - 5 * e)} L${f1(x + w + 4 * e)} ${f1(gy - h)} Z" fill="${mezclar(techo, "#000000", 0.35)}" stroke="${C.tinta2}" stroke-width=".9" stroke-linejoin="round"/>
        <rect x="${f1(x)}" y="${f1(gy - h)}" width="${f1(w)}" height="${f1(h)}" fill="${pared}" stroke="${C.tinta2}" stroke-width="1.1"/>
        <rect x="${f1(x)}" y="${f1(gy - h)}" width="${f1(w)}" height="${f1(h)}" fill="url(#p-pared-luz)"/>
        <rect x="${f1(x + w * 0.68)}" y="${f1(gy - h - techoH * 0.9)}" width="${f1(6 * e)}" height="${f1(techoH * 0.7)}" fill="${techo}" stroke="${C.tinta2}" stroke-width="1"/>
        <path d="M${f1(x - 4 * e)} ${f1(gy - h)} L${f1(x + w / 2)} ${f1(gy - h - techoH)} L${f1(x + w + 4 * e)} ${f1(gy - h)} Z" fill="${techo}" stroke="${C.tinta2}" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M${f1(x + w / 2)} ${f1(gy - h - techoH)} L${f1(x + w + 4 * e)} ${f1(gy - h)} L${f1(x + w / 2)} ${f1(gy - h)} Z" fill="#000" opacity=".16"/>
        <path d="M${f1(x - 3 * e)} ${f1(gy - h - 1)} L${f1(x + w / 2)} ${f1(gy - h - techoH + 1)}" stroke="${brillo}" stroke-opacity="${oscuro ? 0.2 : 0.55}" stroke-width="1.2"/>
        <rect x="${f1(x + w / 2 - 4 * e)}" y="${f1(gy - 13 * e)}" width="${f1(8 * e)}" height="${f1(13 * e)}" rx="1.5" fill="${mezclar(techo, C.tinta, 0.35)}"/>`;
      for (const fx of [0.12, 0.64]) {
        const on = n < prendidas; n++;
        const vx = x + w * fx, vy = gy - h + 6 * e;
        dibujo += `${on ? `<rect x="${f1(vx - 3)}" y="${f1(vy - 3)}" width="${f1(v + 6)}" height="${f1(v + 6)}" rx="4" fill="${luzVentana}" opacity=".35"/>` : ""}
          <rect x="${f1(vx)}" y="${f1(vy)}" width="${f1(v)}" height="${f1(v)}" rx="1.2" fill="${on ? luzVentana : mezclar(C.tinta2, C.fondo, 0.5)}" stroke="${C.tinta2}" stroke-width=".8"/>
          <path d="M${f1(vx + v / 2)} ${f1(vy)} v${f1(v)} M${f1(vx)} ${f1(vy + v / 2)} h${f1(v)}" stroke="${C.tinta2}" stroke-width=".6"/>`;
      }
      tapar(gy, dibujo.slice(desdeCasa));
    }
    // Humo de las chimeneas (si hay salario, se cocina) y ropa colgada al sol
    dibujo += geo.map((c, i) => [0, 1, 2].map((j) => `<circle cx="${f1(c.chx)}" cy="${f1(c.chy - 2)}" r="${f1(2.2 + j)}" fill="${oscuro ? "#8b8f99" : "#ffffff"}" class="p-humo-ch" style="animation-delay:-${f1(i * 0.7 + j * 1.1)}s"/>`).join("")).join("");
    const ord = [...geo].sort((a, b) => a.x - b.x), par = ord.findIndex((a, i) => ord[i + 1] && ord[i + 1].x - (a.x + a.w) > 14 && ord[i + 1].x - (a.x + a.w) < 140);
    if (par >= 0) { const a = ord[par], b = ord[par + 1], x1 = a.x + a.w, y1 = a.gy - a.h * 0.55, x2 = b.x, y2 = b.gy - b.h * 0.55, mx2 = (x1 + x2) / 2, my2 = (y1 + y2) / 2 + 6;
      dibujo += `<path d="M${f1(x1)} ${f1(y1)} Q${f1(mx2)} ${f1(my2 + 6)} ${f1(x2)} ${f1(y2)}" stroke="${C.tinta2}" stroke-width=".7" fill="none"/>`
        + [0.3, 0.5, 0.7].map((t, j) => { const px = x1 + (x2 - x1) * t, py = (1 - t) * (1 - t) * y1 + 2 * t * (1 - t) * (my2 + 6) + t * t * y2;
          return `<g class="p-ropa" style="transform-origin:${f1(px)}px ${f1(py)}px;animation-delay:-${j * 0.6}s"><rect x="${f1(px - 3)}" y="${f1(py)}" width="6" height="${j === 1 ? 9 : 7}" rx="1" fill="${["#f29bb8", "#7fc0e8", "#f6c945"][j]}"/></g>`; }).join(""); }
    const cw = 84, ry = L.rotCasas[1], rx = Math.min(L.rotCasas[0], W - cw - 44), poste = rx - 6;
    const cartel = `<rect x="${f1(poste - 1.5)}" y="${f1(ry - 22)}" width="3" height="62" fill="#7a5a3a"/><rect x="${f1(poste)}" y="${f1(ry - 22)}" width="${cw + 8}" height="3" fill="#7a5a3a"/>
      <path d="M${f1(rx + 8)} ${f1(ry - 19)} v5 M${f1(rx + cw - 8)} ${f1(ry - 19)} v5" stroke="#5b5048" stroke-width="1"/>
      <rect x="${f1(rx)}" y="${f1(ry - 14)}" width="${cw}" height="${d.plazo ? 43 : 34}" rx="3" fill="#ffffff" stroke="${C.tinta2}" stroke-width=".8"/>
      ${d.plazo ? `<text x="${f1(rx + cw / 2)}" y="${f1(ry + 24)}" text-anchor="middle" class="p-chico-claro">${d.hoyTexto || "hoy"} ${esc(valorDe(sal))}</text>` : ""}
      <rect x="${f1(rx)}" y="${f1(ry - 14)}" width="${cw}" height="11" rx="3" fill="#3a3340"/><rect x="${f1(rx)}" y="${f1(ry - 7)}" width="${cw}" height="4" fill="#3a3340"/>
      <text x="${f1(rx + cw / 2)}" y="${f1(ry - 6)}" text-anchor="middle" class="p-cartel-n">SALARIO REAL</text>
      <text x="${f1(rx + cw / 2)}" y="${f1(ry + 13)}" text-anchor="middle" class="p-cartel-v" fill="${tonoSobreClaro(sal.tono)}">${esc(grande(d, sal))}</text>`;
    tapar(ry + 40, cartel);
    medio += enlace(`#/indicador/${sal.id}`, "Salario real", `${dibujo}${cartel}`);
  }

  // ---------- Árboles = actividad (otoñales y perdiendo hojas si cae) ----------
  const act = k.emae;
  if (act) {
    const crece = 0.6 + 0.4 * norm(act.valorNum, act.todos.map((p) => p[1]));
    const base = act.tono === "malo" ? C.malo : act.tono === "bueno" ? C.bueno : C.neutro;
    const claro = mezclar(base, "#ffffff", 0.3), oscuroC = mezclar(base, "#000000", 0.25), tronco = mezclar(C.arena, C.tinta2, 0.35);
    let dibujo = "";
    const a0 = L.arboles[0];
    for (const [x, esc0] of [[a0, 1], [a0 + 24, 0.72], [a0 + 58, 0.9], [a0 + 86, 0.66]].slice(0, L.arboles[1])) {
      const gy = suelo(x) + 3, s = esc0 * crece, alto = 34 * s; // apoyados en la colina del pulso
      dibujo += sombra(x, gy + 1, 20 * s);
      const desdeArbol = dibujo.length;
      dibujo += `<path d="M${x - 3} ${gy} q2 ${f1(-alto / 2)} 1 ${f1(-alto)} h4 q-1 ${f1(alto / 2)} 1 ${f1(alto)} z" fill="${tronco}"/>
        <path d="M${x} ${f1(gy - alto * 0.6)} l-9 -9 M${x + 1} ${f1(gy - alto * 0.75)} l8 -8" stroke="${tronco}" stroke-width="2.2" stroke-linecap="round"/>`;
      const cy = gy - alto - 14 * s;
      dibujo += [[0, 0, 18], [-14, 6, 13], [14, 5, 14], [-6, -12, 13], [8, -11, 12]].map(([dx, dy, rr], j) =>
        `<circle cx="${f1(x + dx * s)}" cy="${f1(cy + dy * s)}" r="${f1(rr * s)}" fill="${j % 2 ? oscuroC : base}"/>`).join("");
      dibujo += `<circle cx="${f1(x - 6 * s)}" cy="${f1(cy - 6 * s)}" r="${f1(7 * s)}" fill="${claro}" opacity=".7"/>`
        + [[9, 8, 9], [-3, 12, 8], [16, 1, 6]].map(([dx, dy, rr]) => `<circle cx="${f1(x + dx * s)}" cy="${f1(cy + dy * s)}" r="${f1(rr * s)}" fill="#0f2414" opacity=".2"/>`).join("")
        + [[-11, -7, 6], [-2, -15, 5], [-15, 3, 4], [5, -9, 3.5]].map(([dx, dy, rr]) => `<circle cx="${f1(x + dx * s)}" cy="${f1(cy + dy * s)}" r="${f1(rr * s)}" fill="${brillo}" opacity="${oscuro ? 0.08 : 0.22}"/>`).join("")
        + `<path d="M${x + 1} ${gy} q1 ${f1(-alto / 2)} 0 ${f1(-alto)} h2 q-1 ${f1(alto / 2)} 1 ${f1(alto)} z" fill="#000" opacity=".22"/>`;
      tapar(gy, dibujo.slice(desdeArbol));
      if (act.tono === "malo") dibujo += [[16, 26], [-20, 34], [26, 40]].map(([dx, dy], j) => `<path d="M${f1(x + dx * s)} ${f1(cy + dy * s)} q3 -3 6 0 q-3 3 -6 0" fill="${base}" class="p-hoja" style="animation-delay:-${j}s"/>`).join("");
    }
    const xs = [a0, a0 + 24, a0 + 58, a0 + 86].slice(0, L.arboles[1]), xi = xs[0], xd = xs.at(-1), mid = (xi + xd) / 2;
    const copaY = (x) => suelo(x) + 3 - 34 * crece - 14 * crece - 18 * crece, tw = 96, th = d.plazo ? 40 : 30, ty = Math.min(copaY(xi), copaY(xd)) - th - 14;
    const tela = `<path d="M${f1(xi)} ${f1(copaY(xi))} Q${f1((xi + mid - tw / 2) / 2)} ${f1(ty)} ${f1(mid - tw / 2)} ${f1(ty + 2)} M${f1(xd)} ${f1(copaY(xd))} Q${f1((xd + mid + tw / 2) / 2)} ${f1(ty)} ${f1(mid + tw / 2)} ${f1(ty + 2)}" stroke="${C.tinta2}" stroke-width=".9" fill="none"/>
      <g class="p-tela"><path d="M${f1(mid - tw / 2)} ${f1(ty)} q${tw / 2} 5 ${tw} 0 v${th} q${-tw / 4} -4 ${-tw / 2} 0 t${-tw / 2} 0 z" fill="#fff4dc" stroke="#cdb98d"/>
      <text x="${f1(mid)}" y="${f1(ty + 12)}" text-anchor="middle" class="p-tela-n">ACTIVIDAD</text>
      <text x="${f1(mid)}" y="${f1(ty + 25)}" text-anchor="middle" class="p-tela-v" fill="${tonoSobreClaro(act.tono)}">${esc(grande(d, act))}</text>
      ${d.plazo ? `<text x="${f1(mid)}" y="${f1(ty + 35)}" text-anchor="middle" class="p-chico-claro">${d.hoyTexto || "hoy"} ${esc(valorDe(act))}</text>` : ""}</g>`;
    medio += enlace(`#/indicador/${act.id}`, "Actividad económica", `${dibujo}${tela}`);
  }

  // ---------- Camino en primer plano, con la gente = pobreza ----------
  const camino = (x) => L.camino[0] - x * L.camino[1];
  frente += `<path d="M-900 ${f1(camino(-900) + 18)} L${W + 900} ${f1(camino(W + 900) + 18)} L${W + 900} ${f1(camino(W + 900) - 16)} L-900 ${f1(camino(-900) - 16)} Z" fill="url(#p-camino)"/>
    <path d="M-900 ${f1(camino(-900))} L${W + 900} ${f1(camino(W + 900))}" stroke="${C.fondo}" stroke-width="2" stroke-dasharray="12 10" opacity=".6"/>`;
  { // pastito y piedritas en los bordes del camino
    const az = ((sem) => () => (sem = (sem * 9301 + 49297) % 233280) / 233280)(17), verde = mezclar(sueloC[1], "#000000", 0.25);
    let borde = "";
    for (let x = -mx; x < W + mx; x += 12 + az() * 22) {
      const y = camino(x) + (az() < 0.55 ? -15 : 19), h = 4 + az() * 4;
      borde += az() < 0.82 ? `<path d="M${f1(x - 3)} ${f1(y)} l1.5 ${f1(-h)} l1 ${f1(h * 0.7)} l1.5 ${f1(-h * 1.1)} l1 ${f1(h)} l1.5 ${f1(-h * 0.8)} l.5 ${f1(h * 0.8)} z" fill="${verde}"/>`
        : `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="2.6" ry="1.6" fill="${oscuro ? "#6e6a63" : "#b3ad9f"}" stroke="#5f5a52" stroke-width=".5"/>`;
    }
    frente += borde;
  }
  const pob = k.pobreza;
  if (pob) {
    const g = d.gobierno || GOBIERNOS.at(-1), antesP = valorEn(pob.todos, g.desde) || pob.todos[0];
    const hoy10 = Math.round(pob.valorNum / 10), antes10 = antesP ? Math.round(antesP[1] / 10) : hoy10;
    const alturas = [1, 0.86, 0.94, 0.7, 1.02, 0.9, 0.62, 0.96, 0.84, 1];
    let gente = "";
    for (let i = 0; i < 10; i++) {
      const cx = L.gente[0] + i * L.gente[1], gy = camino(cx) + 6, h = 30 * alturas[i];
      let color = mezclar(C.tinta2, C.fondo, 0.35);
      if (i < Math.min(hoy10, antes10)) color = C.malo;
      else if (i < Math.max(hoy10, antes10)) color = hoy10 < antes10 ? C.bueno : C.malo;
      const paso = i % 2 ? 1 : -1;
      const desdePersona = gente.length;
      gente += `${sombra(cx, gy + 1, 7)}<g fill="${color}" stroke="${color}" stroke-linecap="round">
        <circle cx="${cx}" cy="${f1(gy - h)}" r="${f1(h * 0.16)}" stroke="none"/>
        <path d="M${f1(cx - h * 0.17)} ${f1(gy - h * 0.38)} v${f1(-h * 0.26)} a${f1(h * 0.17)} ${f1(h * 0.17)} 0 0 1 ${f1(h * 0.34)} 0 v${f1(h * 0.26)} z" stroke="none"/>
        <path d="M${f1(cx - 2)} ${f1(gy - h * 0.38)} l${-3 * paso} ${f1(h * 0.38)} M${f1(cx + 2)} ${f1(gy - h * 0.38)} l${3 * paso} ${f1(h * 0.38)}" stroke-width="${f1(h * 0.1)}" fill="none"/>
        <path d="M${f1(cx - h * 0.17)} ${f1(gy - h * 0.6)} l${-4 * paso} ${f1(h * 0.2)} M${f1(cx + h * 0.17)} ${f1(gy - h * 0.6)} l${4 * paso} ${f1(h * 0.2)}" stroke-width="${f1(h * 0.08)}" fill="none"/></g>`;
      tapar(gy, gente.slice(desdePersona));
    }
    const nota = L.notaCorta && hoy10 < antes10 ? `en verde: ${antes10 - hoy10} de cada 10 salió desde ${g.nombre}` : hoy10 < antes10 ? `en verde: ${antes10 - hoy10} de cada 10 salieron desde que asumió ${g.nombre}` : hoy10 > antes10 ? `${hoy10 - antes10} de cada 10 más que al asumir ${g.nombre}` : `igual que al asumir ${g.nombre}`;
    const notaCorta = hoy10 < antes10 ? `en verde: ${antes10 - hoy10} de cada 10 salió desde ${g.nombre}` : hoy10 > antes10 ? `${hoy10 - antes10} de cada 10 más que con ${g.nombre} al asumir` : `igual que al asumir ${g.nombre}`;
    const [i1, i2] = L.pancarta, m1 = L.gente[0] + i1 * L.gente[1], m2 = L.gente[0] + i2 * L.gente[1], pw = Math.max(m2 - m1 + 24, 168), px = (m1 + m2) / 2 - pw / 2;
    const cabezas = Math.min(...Array.from({ length: 10 }, (_, i) => camino(L.gente[0] + i * L.gente[1]) + 6 - 30 * alturas[i])), ph = 42, pyB = cabezas - 10, pyA = pyB - ph;
    const mano = (cx) => camino(cx) + 6 - 30 * 0.55;
    const pancarta = `${[m1, m2].map((cx) => `<line x1="${f1(cx + 3)}" y1="${f1(mano(cx))}" x2="${f1(cx + 3)}" y2="${f1(pyA + 4)}" stroke="#7a5a3a" stroke-width="2"/>`).join("")}
      <path d="M${f1(px)} ${f1(pyA)} q${f1(pw / 2)} 4 ${f1(pw)} 0 v${ph} q${f1(-pw / 2)} 5 ${f1(-pw)} 0 z" fill="#fff4dc" stroke="#cdb98d"/>
      <text x="${f1(px + pw / 2)}" y="${f1(pyA + 14)}" text-anchor="middle" class="p-pancarta"><tspan fill="#3a3340">POBREZA</tspan><tspan dx="8" fill="${tonoSobreClaro(pob.tono)}">${esc(d.plazo ? `${pob.delta} ${pob.simbolo}` : `${pob.valor}% ${pob.simbolo}`)}</tspan></text>
      <text x="${f1(px + pw / 2)}" y="${f1(pyA + 26)}" text-anchor="middle" class="p-pancarta-2">${d.plazo ? `${d.hoyTexto || "hoy"} ${esc(pob.valor)}% · ` : ""}${hoy10} de cada 10 personas</text>
      <text x="${f1(px + pw / 2)}" y="${f1(pyA + 37)}" text-anchor="middle" class="p-pancarta-3">${esc(notaCorta)}</text>`;
    tapar(Math.min(camino(m1), camino(m2)) + 6, pancarta);
    frente += enlace(`#/indicador/${pob.id}`, "Pobreza", `<rect x="${L.gente[0] - 14}" y="${f1(pyA)}" width="${10 * L.gente[1] + 10}" height="${f1(camino(L.gente[0]) - pyA + 10)}" fill="transparent"/>${gente}${pancarta}`);
  }

  // ---------- Alertas = un auto que frena y no llega a parar, encima de la gente; el número va en un triángulo de emergencia ----------
  if (d.rojas) {
    const ax = L.gente[0] + 10 * L.gente[1] + 44, ay = camino(ax) + 7, rojo = C.malo, oscuroAuto = mezclar(C.malo, "#000000", 0.35);
    frente += enlace("#/s/alertas", `Alertas: ${d.rojas}`, `
      <path d="M${f1(ax + 8)} ${f1(ay + 1)} l70 -4 M${f1(ax - 14)} ${f1(ay + 1)} l70 -4" stroke="#1c1c1c" stroke-width="2.4" opacity=".45" stroke-linecap="round" class="p-frenada"/>
      <g class="p-auto"><g class="p-cabeceo" style="transform-origin:${f1(ax - 12)}px ${f1(ay)}px">
      <path d="M${f1(ax - 50)} ${f1(ay - 10)} L${f1(ax - 22)} ${f1(ay - 16)} L${f1(ax - 22)} ${f1(ay - 2)} Z" fill="#ffe7a3" opacity=".5" class="p-faros"/>
      ${sombra(ax, ay + 1, 24)}
      <path d="M${f1(ax - 22)} ${f1(ay - 4)} v-9 q0 -4 4 -5 l7 -1 l6 -8 q2 -2 5 -2 h12 q3 0 5 3 l5 7 q6 1 6 5 v10 z" fill="${rojo}" stroke="${oscuroAuto}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M${f1(ax - 4)} ${f1(ay - 17)} l4 -6 h8 l4 6 z" fill="${oscuro ? "#9fc3e0" : "#d6ecf8"}" stroke="${oscuroAuto}" stroke-width=".8"/>
      <circle cx="${f1(ax - 12)}" cy="${f1(ay - 3)}" r="4.6" fill="#2b2b2b"/><circle cx="${f1(ax + 14)}" cy="${f1(ay - 3)}" r="4.6" fill="#2b2b2b"/>
      <circle cx="${f1(ax - 12)}" cy="${f1(ay - 3)}" r="1.8" fill="#bbb"/><circle cx="${f1(ax + 14)}" cy="${f1(ay - 3)}" r="1.8" fill="#bbb"/>
      <rect x="${f1(ax - 22)}" y="${f1(ay - 12)}" width="3" height="3" rx="1" fill="#ffe7a3"/>
      <rect x="${f1(ax - 14)}" y="${f1(ay - 33)}" width="36" height="10" rx="2" fill="#fff4d6" stroke="${oscuroAuto}" stroke-width=".8"/>
      <text x="${f1(ax + 4)}" y="${f1(ay - 25.6)}" text-anchor="middle" class="p-techo">ALERTAS</text>
      <rect x="${f1(ax)}" y="${f1(ay - 37)}" width="8" height="4" rx="1.5" fill="#ff5a3c" class="p-baliza"/></g>
      <g fill="#cfcfcf" class="p-humo-rueda"><circle cx="${f1(ax + 20)}" cy="${f1(ay - 4)}" r="4"/><circle cx="${f1(ax + 27)}" cy="${f1(ay - 8)}" r="5"/><circle cx="${f1(ax + 35)}" cy="${f1(ay - 6)}" r="3.5"/></g></g>
      <g class="p-triangulo"><path d="M${f1(ax)} ${f1(ay - 86)} L${f1(ax + 20)} ${f1(ay - 52)} L${f1(ax - 20)} ${f1(ay - 52)} Z" fill="#fff4d6" stroke="${rojo}" stroke-width="4" stroke-linejoin="round"/>
      ${texto(ax, ay - 58, String(d.rojas), "p-alertas", "middle")}</g>
`);
  }

  // ---------- Un gato sentado al borde del camino (decorado). Con movimiento, js/perro.js lo cambia por uno que juega con el perrito ----------
  { const gx = L.gente[0] + 10 * L.gente[1] + 110, gy = camino(gx) + 4, pelo = "#e2924a", raya = "#b3682a";
    if (gx < W - 20) { const gato = `<g class="gato-fijo">${sombra(gx + 1, gy + 1, 9)}
      <path d="M${f1(gx + 6)} ${f1(gy - 1)} q9 0 7 -9" stroke="${pelo}" stroke-width="2.4" fill="none" stroke-linecap="round" class="p-cola"/>
      <path d="M${f1(gx - 6)} ${f1(gy)} q-1 -11 5 -13 q8 0 8 13 z" fill="${pelo}" stroke="${raya}" stroke-width=".7" stroke-linejoin="round"/>
      <path d="M${f1(gx + 2)} ${f1(gy - 9)} l3 1 M${f1(gx + 2.5)} ${f1(gy - 6)} l3 .8 M${f1(gx + 2.5)} ${f1(gy - 3)} l2.6 .6" stroke="${raya}" stroke-width="1" stroke-linecap="round"/>
      <circle cx="${f1(gx - 1.5)}" cy="${f1(gy - 15.5)}" r="4.8" fill="${pelo}" stroke="${raya}" stroke-width=".7"/>
      <path d="M${f1(gx - 5.6)} ${f1(gy - 18)} l.6 -5 l3.4 3.2 z M${f1(gx - 0.2)} ${f1(gy - 19.8)} l3 -3.6 l1.2 4.8 z" fill="${pelo}" stroke="${raya}" stroke-width=".7" stroke-linejoin="round"/>
      <circle cx="${f1(gx - 3.4)}" cy="${f1(gy - 16)}" r=".8" fill="#2b2118"/><circle cx="${f1(gx + 0.2)}" cy="${f1(gy - 16)}" r=".8" fill="#2b2118"/>
      <path d="M${f1(gx - 2.4)} ${f1(gy - 14)} l.8 .8 l.8 -.8 M${f1(gx - 5)} ${f1(gy - 14)} h-3.4 M${f1(gx + 2)} ${f1(gy - 14)} h3.4" stroke="#2b2118" stroke-width=".5" fill="none"/></g>`; frente += gato; } }

  // ---------- Chanchito alcancía = superávit: con superávit le entran monedas por la ranura; con déficit se le escapan ----------
  const sup = k.resultado_financiero;
  if (sup) {
    const [x, y] = L.balanza, base = y + 52, aFavor = sup.valorNum >= 0;
    const rosa = oscuro ? "#d98ea0" : "#f4b3c2", rosaOsc = mezclar(rosa, "#000000", 0.25);
    const moneda = (mx2, my, clase = "") => `<g class="${clase}"><ellipse cx="${f1(mx2)}" cy="${f1(my)}" rx="5.5" ry="5.5" fill="#f2c94c" stroke="#b8862b" stroke-width="1"/><text x="${f1(mx2)}" y="${f1(my + 2.6)}" text-anchor="middle" class="p-moneda">$</text></g>`;
    const chancho = `${sombra(x, base + 1, 30)}
      <path d="M${f1(x + 28)} ${f1(base - 22)} q8 -4 6 -10 q-1 -4 -4 -1" fill="none" stroke="${rosaOsc}" stroke-width="2" stroke-linecap="round"/>
      <rect x="${f1(x - 18)}" y="${f1(base - 9)}" width="7" height="9" rx="2" fill="${rosaOsc}"/><rect x="${f1(x + 12)}" y="${f1(base - 9)}" width="7" height="9" rx="2" fill="${rosaOsc}"/>
      <ellipse cx="${f1(x)}" cy="${f1(base - 22)}" rx="30" ry="20" fill="${rosa}" stroke="${rosaOsc}" stroke-width="1.2"/>
      <ellipse cx="${f1(x + 5)}" cy="${f1(base - 14)}" rx="23" ry="9" fill="#5a1a2a" opacity=".14"/><ellipse cx="${f1(x - 9)}" cy="${f1(base - 33)}" rx="13" ry="5" fill="#ffffff" opacity=".4"/>
      <path d="M${f1(x - 22)} ${f1(base - 38)} l4 -9 l6 7 z" fill="${rosa}" stroke="${rosaOsc}" stroke-width="1"/>
      <ellipse cx="${f1(x - 30)}" cy="${f1(base - 22)}" rx="6" ry="7" fill="${mezclar(rosa, "#000000", 0.08)}" stroke="${rosaOsc}" stroke-width="1"/>
      <circle cx="${f1(x - 31.5)}" cy="${f1(base - 24)}" r="1.2" fill="${rosaOsc}"/><circle cx="${f1(x - 28.5)}" cy="${f1(base - 24)}" r="1.2" fill="${rosaOsc}"/>
      <circle cx="${f1(x - 17)}" cy="${f1(base - 29)}" r="1.8" fill="#2b2b2b"/>
      <rect x="${f1(x - 6)}" y="${f1(base - 42.5)}" width="12" height="2.6" rx="1.3" fill="${rosaOsc}"/>`;
    const monedas = aFavor
      ? moneda(x, base - 58, "p-moneda-entra") + moneda(x + 14, base - 50, "p-moneda-entra dos")
      : `<path d="M${f1(x + 4)} ${f1(base - 3)} l3 4 l-2 3" stroke="${rosaOsc}" stroke-width="1.2" fill="none"/>` + moneda(x + 6, base + 4, "p-moneda-sale") + moneda(x + 20, base + 2, "p-moneda-sale dos");
    const pintado = `<path id="p-lomo" d="M${f1(x - 18)} ${f1(base - 26)} Q${f1(x + 4)} ${f1(base - 42)} ${f1(x + 26)} ${f1(base - 26)}" fill="none"/>
      <text class="p-lomo" fill="${mezclar(rosa, "#3a1020", 0.7)}"><textPath href="#p-lomo" startOffset="50%" text-anchor="middle">${sup.valorNum < 0 ? "DÉFICIT" : "SUPERÁVIT"}</textPath></text>
      <text x="${f1(x + 5)}" y="${f1(base - 13)}" text-anchor="middle" class="p-panza" fill="${tonoSobreClaro(sup.tono)}">${esc(d.plazo ? `${sup.delta} ${sup.simbolo}` : valorDe(sup))}</text>`;
    tapar(base, chancho + pintado);
    frente += enlace(`#/indicador/${sup.id}`, "Superávit", `${chancho}${pintado}${monedas}`);
  }


  // ---------- La luz que cae sobre todo: halo desde el sol (la nota) y, si está despejado, rayos ----------
  { const ancho = W + 2 * mx, alto = H + myArriba + myAbajo;
    defsExtra += `<linearGradient id="p-rayo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${brillo}" stop-opacity=".3"/><stop offset="1" stop-color="${brillo}" stop-opacity="0"/></linearGradient>
      <linearGradient id="p-pared-luz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="${oscuro ? 0.04 : 0.18}"/><stop offset=".6" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity=".1"/></linearGradient>
      <pattern id="p-surcos" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><rect width="5" height="1.3" fill="#000" opacity=".2"/></pattern>`;
    // (el halo grande va en la capa de encima, en CSS: un rectángulo del tamaño de la escena acá adentro, junto con esa
    // capa, trababa el dibujo en pantallas de mucha densidad)
    d.luz = { x: (solX + mx) / ancho, y: (solY + myArriba) / alto, color: brillo, fuerza: oscuro ? 0.16 : 0.34 };
    frente += `<g pointer-events="none">`
      + (nivel <= 1 && !oscuro ? [[0.06, 0.2, 0.55], [0.26, 0.42, 0.8], [0.5, 0.62, 0.62], [0.76, 0.86, 0.5]].map(([a, b, l]) =>
        `<path d="M${f1(solX - 8)} ${f1(solY)} L${f1(solX + 8)} ${f1(solY)} L${f1(-mx + ancho * b)} ${f1(H * l)} L${f1(-mx + ancho * a)} ${f1(H * l)} Z" fill="url(#p-rayo)" opacity=".5"/>`).join("") : "")
      + "</g>"; }

  // El dibujo ocupa exactamente la pantalla: el margen extiende cielo y suelo hacia los bordes (sin depender de desbordes)
  const clase = `p-svg ${d.real ? (oscuro ? "noche" : "dia") : ""}`, marco = `viewBox="${f1(-mx)} ${f1(-myArriba)} ${f1(W + 2 * mx)} ${f1(H + myArriba + myAbajo)}" width="${f1(W + 2 * mx)}" height="${f1(H + myArriba + myAbajo)}"`;
  return capas(clase, marco, `<defs>${defs}${defsExtra}</defs>${atras}${medio}${frente}${lluviaAdelante ? `<g pointer-events="none">${lluviaAdelante}</g>` : ""}`,
    [[capaCielo, 1], [capaMontes, 0.5]], "Paisaje: cómo viene el país");
}

/** El dibujo en capas, para el paralaje: primero el de adelante (el que tiene los degradés y lo que se toca, y el que
    buscan el perrito y el reloj de las animaciones), y detrás, en .p-fondo, cada capa del fondo con su profundidad
    (1 = lo más lejano, se corre más). Todas con el mismo encuadre, así coinciden exactas cuando están quietas. */
export function capas(clase, marco, adelante, fondos, nombre) {
  return `<svg class="${clase} p-adelante" ${marco} role="img" aria-label="${nombre}">${adelante}</svg>`
    + `<div class="p-fondo">${fondos.map(([contenido, prof]) => `<svg class="${clase} p-capa" ${marco} data-prof="${prof}" aria-hidden="false" focusable="false">${contenido}</svg>`).join("")}</div>`;
}

/**
 * Cielo y clima, compartidos por los paisajes (inicio y valle de las áreas):
 * despejado con pájaros · sol con nubes · gris · lluvia · tormenta · tornado. Devuelve { atras, defs, adelante }.
 */
export function cieloYClima({ W, H, mx, nivel, oscuro, R, cieloAlto, montes, baseTornado, pajaros, tinta2, cieloArriba, cieloAbajo }) {
  let atras = "", defsExtra = "", adelante = "";
  defsExtra += `<linearGradient id="p-cielo-real" gradientUnits="userSpaceOnUse" x1="0" y1="-300" x2="0" y2="${montes[0] + 40}"><stop offset="0" stop-color="${cieloArriba}"/><stop offset="1" stop-color="${cieloAbajo}"/></linearGradient>`;
  // ---------- Cielo: en colores reales, celeste o gris según cómo vienen los datos ----------
  atras += `<rect x="-900" y="-400" width="${W + 1800}" height="${montes[0] + 460}" fill="url(#p-cielo-real)"/>`;
  if (oscuro && (!R || R.estrellas > 0.15)) {
    let semilla = 7; const azar = () => ((semilla = (semilla * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < Math.round(38 * (R ? R.estrellas : 1) * W / ANCHO); i++) atras += `<circle cx="${f1(azar() * W)}" cy="${f1(azar() * cieloAlto)}" r="${f1(0.5 + azar() * 1.1)}" fill="#fff" opacity="${f1(0.25 + azar() * 0.5)}"/>`;

  }

  // ---------- Clima: despejado con pájaros · sol con nubes · gris · lluvia · tormenta · tornado ----------
  let semillaNubes = 31; const azar = () => ((semillaNubes = (semillaNubes * 9301 + 49297) % 233280) / 233280);
  // Las nubes, con el oficio del resto del dibujo: volumen (la luz viene de arriba: lomo claro, panza oscura y los
  // bultos de arriba iluminados), profundidad (las lejanas más chicas, claras y con menos contraste) y viento (se
  // corren despacio, cada una a su ritmo). Un degradé por color de nube.
  const degrades = new Map();
  const degrade = (color) => {
    if (!degrades.has(color)) {
      const id = `p-nube-${degrades.size}`;
      degrades.set(color, id);
      defsExtra += `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mezclar(color, "#ffffff", oscuro ? 0.16 : 0.46)}"/>`
        + `<stop offset=".55" stop-color="${color}"/><stop offset="1" stop-color="${mezclar(color, "#000000", oscuro ? 0.32 : 0.2)}"/></linearGradient>`;
    }
    return degrades.get(color);
  };
  // Cada nube distinta: entre 5 y 8 bultos de tamaño y altura al azar, en un solo contorno suave con la panza chata
  const nube = (nx, ny, sz, color, op) => {
    const n = 5 + Math.floor(azar() * 4), largo = (70 + azar() * 60) * sz, bolas = [];
    for (let k = 0; k < n; k++) { const f = k / (n - 1), r = (9 + azar() * 13) * sz * (0.7 + 0.55 * Math.sin(Math.PI * f));
      bolas.push([nx - largo / 2 + largo * f, ny - r * (0.35 + azar() * 0.45), r]); }
    // La panza: casi chata pero curva, y a una altura un poco distinta en cada nube
    const base = ny + (4 + azar() * 5) * sz, panza = (3 + azar() * 4) * sz, luz = bolas.map(([x, y, r]) => [x - r * 0.08, y - r * 0.2, r * 0.72]);
    const viento = `--s:${f1(28 + azar() * 26)}s;--d:${f1((azar() < 0.5 ? -1 : 1) * (6 + azar() * 12))}px`;
    return `<g class="p-nube-mov" style="${viento}"><g opacity="${f1(op)}">
      <path d="${contornoNube(bolas, nx, ny - 4 * sz, base, panza)}" fill="url(#${degrade(color)})"/>
      <path d="${contornoNube(luz, nx, ny - 7 * sz, base - 6 * sz, panza * 0.6)}" fill="${mezclar(color, "#ffffff", oscuro ? 0.24 : 0.6)}" opacity="${oscuro ? 0.28 : 0.5}"/></g></g>`;
  };
  // El techo de nubes de un día cubierto: una capa continua de borde ondulado (las panzas de las nubes), con su
  // degradé y una línea de luz en las panzas. Con mal tiempo van dos: una lejana más clara y otra cercana más oscura.
  const techo = (color, y, amp, op, luzBorde) => {
    // El borde sube y baja en ondas grandes e irregulares (si no, se ve una franja recta de lado a lado)
    const fase = azar() * 6.28, fase2 = azar() * 6.28, alto = (xx) => y + amp * 1.6 * Math.sin(xx / 150 + fase) + amp * 0.8 * Math.sin(xx / 57 + fase2);
    let x = x0 - 80, d = `M${f1(x)} -600 L${f1(x)} ${f1(alto(x))}`, borde = `M${f1(x)} ${f1(alto(x))}`, yAnt = alto(x);
    while (x < x0 + ancho + 80) {
      const w = 34 + azar() * 72, h = amp * (0.45 + azar() * 0.9), y2 = alto(x + w);
      const tramo = ` Q${f1(x + w / 2)} ${f1(Math.max(yAnt, y2) + h * 1.5)} ${f1(x + w)} ${f1(y2)}`;
      d += tramo; borde += tramo; x += w; yAnt = y2;
    }
    const id = `p-techo-${degrades.size}-${Math.round(y)}`;
    defsExtra += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="-300" x2="0" y2="${f1(y + amp * 1.6)}">`
      + `<stop offset="0" stop-color="${mezclar(color, "#000000", oscuro ? 0.35 : 0.22)}"/><stop offset=".72" stop-color="${color}"/>`
      + `<stop offset="1" stop-color="${mezclar(color, "#ffffff", oscuro ? 0.12 : 0.32)}"/></linearGradient>`;
    return `<g class="p-nube-mov p-techo" style="--s:${f1(60 + azar() * 30)}s;--d:${f1(14 + azar() * 10)}px" opacity="${f1(op)}"><path d="${d} L${f1(x)} -600 Z" fill="url(#${id})"/>`
      + `<path d="${borde}" fill="none" stroke="${mezclar(color, "#ffffff", oscuro ? 0.2 : 0.55)}" stroke-width="2.2" stroke-linecap="round" opacity="${f1(luzBorde)}"/></g>`;
  };
  const ancho = W + 2 * mx, x0 = -mx;
  if (nivel === 1) [0.3, 0.58, 0.95].forEach((f, i) => { atras += nube(x0 + f * ancho, 52 + i * 34, 0.9 + (i % 2) * 0.3, "#ffffff", oscuro ? 0.3 : 0.9); });
  let alturaTecho = 0;
  if (nivel >= 2) {
    const gris = oscuro ? ["#5a626d", "#454c56", "#30353c"][Math.min(2, nivel - 2) | 0] : ["#b3bcc6", "#97a1ac", "#7b848e"][Math.min(2, nivel - 2) | 0];
    // Con lluvia o peor, el techo cubre el cielo: más bajo y más cargado cuanto peor el tiempo. Nublado sin lluvia: solo nubes sueltas.
    // (alto: que se vea cielo; antes el techo bajaba hasta la mitad y la parte de arriba era todo gris)
    if (nivel >= 3) {
      alturaTecho = -14 + nivel * 4;
      atras += techo(mezclar(gris, oscuro ? "#000000" : "#ffffff", 0.24), alturaTecho - 14, 6 + nivel * 1.5, 0.6, 0.5);
      atras += techo(gris, alturaTecho + 2, 7 + nivel * 1.5, 0.85, 0.42);
    }
    // Nubes sueltas de tamaños distintos: las de más abajo, más cerca (más grandes y con más contraste). Con techo, una
    // parte cuelga de su borde y lo corta (así no queda una línea pareja)
    const cantidad = Math.round((nivel >= 3 ? 1 + nivel : 5) * Math.max(1, ancho / ANCHO)), arriba = nivel >= 3 ? alturaTecho + 14 : 18, rango = nivel >= 3 ? 46 + nivel * 6 : 100;
    const lista = Array.from({ length: cantidad }, (_, i) => ({ x: x0 + ((i + 0.15 + azar() * 0.7) / cantidad) * ancho, y: arriba + azar() * rango }))
      .sort((a, b) => a.y - b.y);
    for (const c of lista) {
      const prof = (c.y - arriba) / rango; // 0 lejos, 1 cerca
      atras += nube(c.x, c.y, 0.75 + prof * 0.75 + azar() * 0.3, mezclar(gris, oscuro ? "#000000" : "#ffffff", 0.3 * (1 - prof) - (oscuro ? 0 : 0.08 * prof)), 0.72 + prof * 0.26);
    }
  }
  if (nivel >= 3) { // lluvia (más fuerte en tormenta y tornado): gotas de distinto largo y brillo, en capas con distinta velocidad
    const gota = oscuro ? "#b7c7d8" : "#6d8aa3", fuerte = nivel >= 4;
    const capa = (id, tw, th, cant, largo, grosor, op, seg, semilla) => {
      let r = semilla; const az = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      let gotas = "";
      for (let i = 0; i < cant; i++) {
        const gx = az() * tw, gy0 = az() * th, l = largo * (0.5 + az()), o = op * (0.4 + az() * 0.6);
        for (const oy of [0, -th]) gotas += `<line x1="${f1(gx)}" y1="${f1(gy0 + oy)}" x2="${f1(gx - l * 0.18)}" y2="${f1(gy0 + oy + l)}" stroke-opacity="${f1(o)}"/>`;
      }
      defsExtra += `<pattern id="${id}" width="${tw}" height="${th}" patternUnits="userSpaceOnUse"><g stroke="${gota}" stroke-width="${grosor}" stroke-linecap="round">${gotas}</g></pattern>`;
      return `<rect x="${f1(x0 - 200)}" y="-600" width="${f1(ancho + 400)}" height="${H + 1200}" fill="url(#${id})" class="p-lluvia" style="--dx:${f1(-th * 0.18)}px;--dy:${th}px;animation-duration:${seg}s"/>`;
    };
    atras += capa("p-ll1", 90, 160, fuerte ? 22 : 14, 9, 0.8, 0.45, 1.6, 11) + capa("p-ll2", 130, 220, fuerte ? 18 : 10, 15, 1.1, 0.6, 0.95, 23);
    adelante = capa("p-ll3", 170, 300, fuerte ? 12 : 6, 24, 1.4, fuerte ? 0.55 : 0.4, 0.6, 37);
  }
  if (nivel >= 4) atras += `<rect x="${f1(x0)}" y="-400" width="${f1(ancho)}" height="${montes[1] + 440}" fill="#fff" class="p-relampago"/>`;
  if (nivel === 5) { // tornado: nube de pared que gira, embudo con volumen y bandas que rotan, polvo y escombros en la base
    const tx = x0 + ancho * 0.6, ty0 = 92, ty1 = baseTornado, alto = ty1 - ty0;
    const base = oscuro ? ["#3a3f46", "#5d646d", "#8a929b"] : ["#4d545c", "#737b84", "#a3abb3"];
    defsExtra += `<linearGradient id="p-embudo" x1="0" x2="1"><stop offset="0" stop-color="${base[0]}" stop-opacity=".95"/><stop offset=".45" stop-color="${base[2]}" stop-opacity=".9"/><stop offset="1" stop-color="${base[0]}" stop-opacity=".95"/></linearGradient>
      <radialGradient id="p-polvo"><stop offset="0" stop-color="#9c7e5a" stop-opacity=".8"/><stop offset="1" stop-color="#9c7e5a" stop-opacity="0"/></radialGradient>`;
    // Embudo en S: ancho arriba, finito abajo
    const ancho0 = 62, punta = 5, curva = 14;
    const izq = [], der = [];
    for (let k = 0; k <= 10; k++) { const f = k / 10, y = ty0 + alto * f, w = punta + (ancho0 - punta) * Math.pow(1 - f, 1.6), cx2 = tx + Math.sin(f * Math.PI * 1.3) * curva; izq.push(`${f1(cx2 - w)} ${f1(y)}`); der.unshift(`${f1(cx2 + w)} ${f1(y)}`); }
    const bandas = Array.from({ length: 9 }, (_, k) => { const f = (k + 0.5) / 9, y = ty0 + alto * f, w = punta + (ancho0 - punta) * Math.pow(1 - f, 1.6), cx2 = tx + Math.sin(f * Math.PI * 1.3) * curva;
      return `<ellipse cx="${f1(cx2)}" cy="${f1(y)}" rx="${f1(w)}" ry="${f1(Math.max(1.5, w * 0.16))}" fill="none" stroke="${base[2]}" stroke-width="1.3" stroke-dasharray="${f1(w * 0.9)} ${f1(w * 0.5)}" class="p-banda" style="animation-duration:${f1(0.5 + f * 0.6)}s"/>`; }).join("");
    const escombros = Array.from({ length: 10 }, (_, k) => `<rect x="${f1(tx + 22 + (k % 3) * 6)}" y="${f1(ty1 - 6 - (k % 4) * 5)}" width="${f1(2 + (k % 3))}" height="${f1(2 + (k % 2))}" fill="${k % 2 ? "#6b5136" : base[0]}" class="p-escombro" style="animation-delay:-${f1(k * 0.17)}s"/>`).join("");
    atras += `<g class="p-tornado" style="transform-origin:${f1(tx)}px ${f1(ty1)}px">
      <ellipse cx="${f1(tx)}" cy="${f1(ty0 - 4)}" rx="${ancho0 + 36}" ry="20" fill="${base[0]}" opacity=".9"/><ellipse cx="${f1(tx + 20)}" cy="${f1(ty0 - 14)}" rx="${ancho0 + 10}" ry="16" fill="${base[1]}" opacity=".7" class="p-pared"/>
      <path d="M${izq.join(" L")} L${der.join(" L")} Z" fill="url(#p-embudo)"/>${bandas}
      <ellipse cx="${f1(tx + 4)}" cy="${f1(ty1)}" rx="40" ry="11" fill="url(#p-polvo)" class="p-polvo"/>
      <g style="transform-origin:${f1(tx + 4)}px ${f1(ty1 - 8)}px" class="p-giro">${escombros}</g></g>`;
  }
  // Pájaros: muchos si está despejado, algunos con nubes, ninguno con mal tiempo
  if (nivel <= 1) {
    const bandada = nivel === 0 ? [[0, 0, 1], [28, -14, 0.8], [-20, 18, 0.7], [56, 8, 0.9], [84, -6, 0.7]] : [[0, 0, 0.9], [28, -14, 0.7], [-20, 18, 0.6]];
    atras += `<g fill="none" stroke="${tinta2}" stroke-width="1.5" stroke-linecap="round" opacity=".7">${bandada.map(([dx, dy, k2], i) => `<path class="p-pajaro" style="animation-delay:-${i * 0.4}s" d="M${f1(pajaros[0] + dx)} ${f1(pajaros[1] + dy)} q${f1(5 * k2)} ${f1(-5 * k2)} ${f1(10 * k2)} 0 q${f1(5 * k2)} ${f1(-5 * k2)} ${f1(10 * k2)} 0"/>`).join("")}</g>`;
  }

  return { atras, defs: defsExtra, adelante };
}

/** Sol chico para el botón de navegación: 6 rayos, uno por dato clave, verdes o corales. */
export function solChico(tonos) {
  const rayos = tonos.map((t, i) => { const a = (i * 60 - 90) * Math.PI / 180;
    return `<line x1="${f1(28 + 15 * Math.cos(a))}" y1="${f1(28 + 15 * Math.sin(a))}" x2="${f1(28 + 23 * Math.cos(a))}" y2="${f1(28 + 23 * Math.sin(a))}" stroke="${colorTono(t)}" stroke-width="4.5" stroke-linecap="round"/>`; }).join("");
  return `${rayos}<circle cx="28" cy="28" r="10" fill="${css("--arena")}" opacity=".85"/>`;
}

/** Cordillera de borde a borde (inicio y valle): cada pico tiene su cara en sombra, y nieve si es alto. */
export function cordillera({ x0, x1, y0, alto, semilla, picos = true, suave = false }) {
  let azar = semilla; const r = () => ((azar = (azar * 9301 + 49297) % 233280) / 233280);
  let x = x0, d = `M${f1(x0)} ${y0 + 80} L${f1(x0)} ${y0}`, nieves = "", sombras = "";
  while (x < x1) {
    const ancho = 50 + r() * 70, a = alto * (0.35 + 0.65 * r()), px = x + ancho * (0.35 + 0.3 * r()), py = y0 - a;
    if (suave) d += ` Q${f1(px)} ${f1(py - a * 0.5)} ${f1(x + ancho)} ${f1(y0 - a * 0.25 * r())}`;
    else {
      const fin = y0 - a * 0.15 * r();
      d += ` L${f1(px - ancho * 0.12)} ${f1(py + a * 0.18)} L${f1(px)} ${f1(py)} L${f1(px + ancho * 0.2)} ${f1(py + a * 0.3)} L${f1(x + ancho)} ${f1(fin)}`;
      sombras += `M${f1(px)} ${f1(py)} L${f1(px + ancho * 0.2)} ${f1(py + a * 0.3)} L${f1(x + ancho)} ${f1(fin)} L${f1(x + ancho)} ${y0 + 80} L${f1(px + ancho * 0.1)} ${y0 + 80} L${f1(px - ancho * 0.02)} ${f1(py + a * 0.45)} Z `;
      if (picos && a > alto * 0.7) nieves += `M${f1(px)} ${f1(py)} l-${f1(a * 0.14)} ${f1(a * 0.2)} l${f1(a * 0.06)} -${f1(a * 0.03)} l${f1(a * 0.05)} ${f1(a * 0.05)} l${f1(a * 0.05)} -${f1(a * 0.06)} l${f1(a * 0.07)} ${f1(a * 0.04)} z `;
    }
    x += ancho;
  }
  return { d: `${d} L${f1(x1)} ${y0 + 80} Z`, nieves, sombras };
}
