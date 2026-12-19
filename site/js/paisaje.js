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
import { css, valorEn, GOBIERNOS } from "./util.js";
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
    return { modo: "movil", W, H, cieloAlto: 280, pajaros: [x(0.46), 170], sol: [x(0.17), 50, 9], balance: x(0.52), nube: [x(0.76), 120, 1],
      montes: [360, 384], colina: [x(0.83), 372, 432], plano: 506, termo: [x(0.08), 184, 92], casas: x(0.5), nCasas: 3, separacion: k, arboles: [x(0.5), 2],
      balanza: [x(0.2), 458], camino: [688, 39 / W], gente: [x(0.056), 21 * k], rotPobreza: [x(0.036), 584], notaCorta: true };
  }
  // En la PC el dibujo es más bajo (540) para que al escalarlo los objetos se vean grandes, no perdidos en la pantalla
  const H = 540, W = Math.round(H * Math.min(aspecto, 3)), x = (f) => Math.round(W * f);
  return { modo: "ancho", W, H, cieloAlto: 250, pajaros: [x(0.36), 120], sol: [x(0.08), 50, 6], balance: x(0.47), nube: [x(0.76), 96, 1],
    montes: [292, 318], colina: [x(0.84), 284, 338], plano: 420, termo: [x(0.16), 120, 96], casas: x(0.34), nCasas: 5, separacion: 1.22, arboles: [x(0.6), 4],
    balanza: [x(0.16), 372], camino: [522, 36 / W], gente: [x(0.05), 30], rotPobreza: [x(0.05) + 318, 498], notaCorta: false };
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
const sombra = (x, y, rx, ry = rx * 0.22) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#000" opacity=".16"/>`;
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
  const k = d.claves, oscuro = esOscuro(), W = L.W, H = L.H;
  const nivel = d.clima?.nivel ?? 2; // 0 despejado … 5 tornado
  const R = d.real ? coloresReales([1, 0.78, 0.48, 0.32, 0.16, 0.04][nivel], oscuro) : null;
  const C = {
    fondo: css("--fondo"), sup: css("--superficie"), sup2: css("--superficie-2"), tinta: css("--tinta"), tinta2: css("--tinta-2"),
    bueno: css("--linea-bueno"), malo: css("--linea-malo"), neutro: css("--neutro"), lila: css("--pastel"),
    arena: css("--arena"), arenaSuave: css("--arena-suave"), cielo: css("--cielo"), cieloSuave: css("--cielo-suave"),
  };
  const luzVentana = oscuro ? "#ffd27a" : "#f2b84b";
  const montana = R ? R.lejos : [mezclar(C.lila, C.fondo, oscuro ? 0.55 : 0.35), mezclar(C.lila, C.fondo, 0.85)];
  const montana2 = R ? R.cerca : [mezclar(C.cielo, C.fondo, oscuro ? 0.6 : 0.45), mezclar(C.cielo, C.fondo, 0.9)];
  const sueloC = R ? [R.suelo[0], R.suelo[1], mezclar(R.suelo[1], C.fondo, 0.45)] : [mezclar(C.sup2, C.arenaSuave, 0.35), C.sup2, mezclar(C.sup2, C.fondo, 0.5)];
  d.colorSuelo = sueloC[2]; // la hoja de abajo toma este color: es el mismo suelo
  const defs = `<linearGradient id="p-cielo-real" gradientUnits="userSpaceOnUse" x1="0" y1="-300" x2="0" y2="${L.montes[0] + 40}"><stop offset="0" stop-color="${R ? R.cieloArriba : css("--pastel-suave")}"/><stop offset="1" stop-color="${R ? R.cieloAbajo : C.fondo}"/></linearGradient>
    <linearGradient id="p-montana" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${montana[0]}"/><stop offset="1" stop-color="${montana[1]}"/></linearGradient>
    <linearGradient id="p-montana2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${montana2[0]}"/><stop offset="1" stop-color="${montana2[1]}"/></linearGradient>
    <linearGradient id="p-suelo" gradientUnits="userSpaceOnUse" x1="0" y1="${L.colina[1] - 20}" x2="0" y2="${f1(H + myAbajo)}"><stop offset="0" stop-color="${sueloC[0]}"/><stop offset=".5" stop-color="${sueloC[1]}"/><stop offset="1" stop-color="${sueloC[2]}"/></linearGradient>
    <linearGradient id="p-futuro" gradientUnits="userSpaceOnUse" x1="${L.colina[0]}" y1="0" x2="${W + 330}" y2="0"><stop offset="0" stop-color="${C.lila}" stop-opacity=".55"/><stop offset="1" stop-color="${C.lila}" stop-opacity="0"/></linearGradient>
    <radialGradient id="p-halo"><stop offset="0" stop-color="${C.arenaSuave}" stop-opacity=".9"/><stop offset="1" stop-color="${C.arenaSuave}" stop-opacity="0"/></radialGradient>
    <radialGradient id="p-sol" cx=".38" cy=".35"><stop offset="0" stop-color="#fff6d8"/><stop offset=".6" stop-color="${mezclar(C.arenaSuave, C.arena, 0.35)}"/><stop offset="1" stop-color="${mezclar(C.arenaSuave, C.arena, 0.7)}"/></radialGradient>
    <linearGradient id="p-nube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${oscuro ? mezclar(C.sup2, "#ffffff", 0.12) : "#ffffff"}"/><stop offset="1" stop-color="${mezclar(C.sup2, C.tinta2, 0.25)}"/></linearGradient>
    <linearGradient id="p-vidrio" x1="0" x2="1"><stop offset="0" stop-color="${C.sup}" stop-opacity=".95"/><stop offset=".5" stop-color="${C.sup}" stop-opacity=".7"/><stop offset="1" stop-color="${C.sup2}" stop-opacity=".95"/></linearGradient>
    <linearGradient id="p-camino" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R ? R.camino[0] : mezclar(C.arenaSuave, C.sup2, 0.3)}"/><stop offset="1" stop-color="${R ? R.camino[1] : mezclar(C.arenaSuave, C.fondo, 0.4)}"/></linearGradient>`;
  let atras = "", medio = "", frente = "", defsExtra = "";

  // ---------- Cielo: en colores reales, celeste o gris según cómo vienen los datos ----------
  atras += `<rect x="-900" y="-400" width="${W + 1800}" height="${L.montes[0] + 460}" fill="url(#p-cielo-real)"/>`;
  if (oscuro && (!R || R.estrellas > 0.15)) {
    let semilla = 7; const azar = () => ((semilla = (semilla * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < Math.round(38 * (R ? R.estrellas : 1) * W / ANCHO); i++) atras += `<circle cx="${f1(azar() * W)}" cy="${f1(azar() * L.cieloAlto)}" r="${f1(0.5 + azar() * 1.1)}" fill="#fff" opacity="${f1(0.25 + azar() * 0.5)}"/>`;

  }

  // ---------- Clima: despejado con pájaros · sol con nubes · gris · lluvia · tormenta · tornado ----------
  const nube = (nx, ny, sz, color, op) => `<g fill="${color}" opacity="${f1(op)}"><ellipse cx="${f1(nx)}" cy="${f1(ny)}" rx="${f1(46 * sz)}" ry="${f1(13 * sz)}"/><ellipse cx="${f1(nx - 16 * sz)}" cy="${f1(ny - 8 * sz)}" rx="${f1(22 * sz)}" ry="${f1(14 * sz)}"/><ellipse cx="${f1(nx + 14 * sz)}" cy="${f1(ny - 10 * sz)}" rx="${f1(26 * sz)}" ry="${f1(16 * sz)}"/></g>`;
  const ancho = W + 2 * mx, x0 = -mx;
  if (nivel === 1) [0.3, 0.58, 0.95].forEach((f, i) => { atras += nube(x0 + f * ancho, 52 + i * 34, 0.9 + (i % 2) * 0.3, "#ffffff", oscuro ? 0.25 : 0.85); });
  if (nivel >= 2) {
    const gris = oscuro ? ["#4e555f", "#3b4149", "#2a2e34"][Math.min(2, nivel - 2) | 0] : ["#a7b0ba", "#8b949e", "#6d757e"][Math.min(2, nivel - 2) | 0];
    const cantidad = Math.round((4 + nivel * 2) * Math.max(1, ancho / ANCHO));
    for (let i = 0; i < cantidad; i++) atras += nube(x0 + ((i * 0.37 + 0.11) % 1) * ancho, 20 + ((i * 53) % (90 + nivel * 20)), 0.8 + ((i * 29) % 10) / 12, gris, 0.55 + nivel * 0.07);
  }
  if (nivel >= 3) { // lluvia (más fuerte en tormenta y tornado)
    defsExtra += `<pattern id="p-lluvia" width="14" height="28" patternUnits="userSpaceOnUse"><line x1="11" y1="0" x2="6" y2="${nivel >= 4 ? 14 : 9}" stroke="${oscuro ? "#9fb3c8" : "#5f7a92"}" stroke-width="1.2" stroke-linecap="round" opacity="${nivel >= 4 ? 0.75 : 0.5}"/></pattern>`;
    atras += `<rect x="${f1(x0)}" y="-400" width="${f1(ancho)}" height="${L.montes[1] + 440}" fill="url(#p-lluvia)" class="p-lluvia"/>`;
  }
  if (nivel >= 4) atras += `<rect x="${f1(x0)}" y="-400" width="${f1(ancho)}" height="${L.montes[1] + 440}" fill="#fff" class="p-relampago"/>`;
  if (nivel === 5) { // tornado sobre las lomas
    const tx = x0 + ancho * 0.58, ty0 = 100, ty1 = L.montes[1] + 10;
    const embudo = `M${f1(tx - 46)} ${ty0} Q${f1(tx - 20)} ${f1((ty0 + ty1) / 2)} ${f1(tx - 4)} ${ty1} L${f1(tx + 6)} ${ty1} Q${f1(tx + 22)} ${f1((ty0 + ty1) / 2)} ${f1(tx + 46)} ${ty0} Z`;
    atras += `<g class="p-tornado" style="transform-origin:${f1(tx)}px ${ty1}px"><path d="${embudo}" fill="${oscuro ? "#5b626c" : "#7d858f"}" opacity=".85"/>
      ${[0.2, 0.4, 0.6, 0.8].map((f) => { const y = ty0 + (ty1 - ty0) * f, w = 46 * (1 - f) + 6; return `<path d="M${f1(tx - w)} ${f1(y)} q${f1(w)} 6 ${f1(2 * w)} 0" stroke="${oscuro ? "#8a929c" : "#5c636b"}" fill="none" stroke-width="1.4"/>`; }).join("")}</g>`;
  }
  // Pájaros: muchos si está despejado, algunos con nubes, ninguno con mal tiempo
  if (nivel <= 1) {
    const pajaros = nivel === 0 ? [[0, 0, 1], [28, -14, 0.8], [-20, 18, 0.7], [56, 8, 0.9], [84, -6, 0.7]] : [[0, 0, 0.9], [28, -14, 0.7], [-20, 18, 0.6]];
    atras += `<g fill="none" stroke="${C.tinta2}" stroke-width="1.5" stroke-linecap="round" opacity=".7">${pajaros.map(([dx, dy, k2], i) => `<path class="p-pajaro" style="animation-delay:-${i * 0.4}s" d="M${f1(L.pajaros[0] + dx)} ${f1(L.pajaros[1] + dy)} q${f1(5 * k2)} ${f1(-5 * k2)} ${f1(10 * k2)} 0 q${f1(5 * k2)} ${f1(-5 * k2)} ${f1(10 * k2)} 0"/>`).join("")}</g>`;
  }

  // ---------- Sol = nota ----------
  if (d.notaNum != null) {
    const sx = L.sol[0], sy = L.sol[1] + (10 - d.notaNum) * L.sol[2], r = 31;
    const rayos = Array.from({ length: 16 }, (_, i) => {
      const a = (i * 22.5) * Math.PI / 180, largo = i % 2 ? 9 : 15, ancho = 0.11;
      const p = (rr, da) => `${f1(sx + rr * Math.cos(a + da))} ${f1(sy + rr * Math.sin(a + da))}`;
      return `<path d="M${p(r + 5, -ancho)} L${p(r + 5 + largo, 0)} L${p(r + 5, ancho)} Z"/>`;
    }).join("");
    atras += enlace("#/s/analisis", "Nota en datos y análisis", `<circle cx="${sx}" cy="${sy}" r="78" fill="url(#p-halo)"/>
      <g fill="${mezclar(C.arenaSuave, C.arena, 0.55)}" class="p-rayos" style="transform-origin:${sx}px ${sy}px">${rayos}</g>
      <circle cx="${sx}" cy="${sy}" r="${r}" fill="url(#p-sol)"/><circle cx="${sx}" cy="${sy}" r="${r}" fill="none" stroke="${C.arena}" stroke-opacity=".35"/>
      ${texto(sx, sy + 7, d.nota, `p-nota ${d.tonoNota}`, "middle")}${texto(sx, sy + 20, "NOTA", "p-mini oscuro", "middle")}
      ${texto(sx, sy + r + 34, d.gobierno ? `nota de ${d.gobierno} · análisis ›` : "análisis ›", "p-chico", "middle")}`);
  }

  // ---------- Balance del período, arriba ----------
  const bx0 = L.balance;
  // Un botón, sin números: el detalle (cuántos mejoraron y empeoraron, y por qué el cielo está así) está adentro
  atras += enlace("#/balance", "Balance: mejoras y caídas", `<circle cx="${bx0}" cy="44" r="21" fill="${C.sup}" stroke="${C.tinta2}" stroke-opacity=".4"/>
    <path d="M${bx0 - 12} ${50} l9 -11 M${bx0 - 3} ${39} h-6 M${bx0 - 3} ${39} v6" stroke="${C.bueno}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M${bx0 + 3} ${38} l9 11 M${bx0 + 12} ${49} h-6 M${bx0 + 12} ${49} v-6" stroke="${C.malo}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${texto(bx0 - 6, 88, `↗${d.buenos}`, "p-cuenta bueno", "end")}${texto(bx0 + 6, 88, `↘${d.malos}`, "p-cuenta malo", "start")}
    ${texto(bx0, 103, `balance · ${d.dias} días`, "p-mini", "middle")}`);

  // ---------- Nube = riesgo país, rayo = alertas ----------
  const rp = k.riesgo_pais;
  if (rp) {
    const s = (0.82 + 0.5 * Math.min(1, rp.valorNum / 2500)) * L.nube[2], cx = L.nube[0], cy = L.nube[1];
    const bolas = [[-44, 14, 22], [-20, -6, 30], [12, -16, 32], [40, -2, 26], [56, 16, 18], [-4, 18, 28], [28, 20, 24]];
    const oscura = Math.min(0.6, rp.valorNum / 3000);
    const nube = bolas.map(([dx, dy, rr]) => `<circle cx="${f1(cx + dx * s)}" cy="${f1(cy + dy * s)}" r="${f1(rr * s)}"/>`).join("");
    let rayo = "";
    if (d.rojas) {
      const bx = cx + 30 * s, by = cy + 36 * s;
      rayo = enlace("#/s/alertas", "Alertas", `<path d="M${f1(bx)} ${f1(by)} l-13 34 h13 l-15 40 l36 -50 h-15 l13 -24 z" fill="${C.malo}" stroke="${mezclar(C.malo, "#ffffff", 0.4)}" stroke-width="1.2" class="p-brillo"/>
        <circle cx="${f1(bx + 34)}" cy="${f1(by + 82)}" r="16" fill="${css("--rojo-suave")}" stroke="${C.malo}" stroke-width="2" class="p-late"/>
        ${texto(bx + 34, by + 87, String(d.rojas), "p-alertas", "middle")}${texto(bx + 34, by + 112, "ALERTAS", "p-mini", "middle")}`);
    }
    atras += rayo + enlace(`#/indicador/${rp.id}`, "Riesgo país", `<g transform="translate(0 6)" fill="#000" opacity=".12">${nube}</g>
      <g fill="url(#p-nube)">${nube}</g><g fill="${C.tinta2}" opacity="${f1(oscura)}">${nube}</g>
      <circle cx="${cx}" cy="${cy + 4}" r="27" fill="${C.sup}" stroke="${mezclar(C.arena, C.tinta2, 0.3)}" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy + 4}" r="22" fill="none" stroke="${C.sup2}" stroke-width="1"/>
      ${anidar(forma(rp, 60, 32), cx - 21, cy - 10, 42, 23)}
      ${rotulo(cx - 40, cy + 54 * s + 6, "riesgo país", rp, "middle")}`);
  }

  // ---------- Montañas al fondo (decorado, sin datos) ----------
  // Cordillera continua de borde a borde (en pantallas anchas también)
  const cordillera = (y0, picos, alto, semilla, suave) => {
    let azar = semilla; const r = () => ((azar = (azar * 9301 + 49297) % 233280) / 233280);
    let x = -900, d = `M-900 ${y0 + 80} L-900 ${y0}`, nieves = "";
    while (x < W + 900) {
      const ancho = 50 + r() * 70, a = alto * (0.35 + 0.65 * r()), px = x + ancho * (0.35 + 0.3 * r()), py = y0 - a;
      if (suave) d += ` Q${f1(px)} ${f1(py - a * 0.5)} ${f1(x + ancho)} ${f1(y0 - a * 0.25 * r())}`;
      else {
        d += ` L${f1(px - ancho * 0.12)} ${f1(py + a * 0.18)} L${f1(px)} ${f1(py)} L${f1(px + ancho * 0.2)} ${f1(py + a * 0.3)} L${f1(x + ancho)} ${f1(y0 - a * 0.15 * r())}`;
        if (picos && a > alto * 0.7) nieves += `M${f1(px)} ${f1(py)} l-${f1(a * 0.14)} ${f1(a * 0.2)} l${f1(a * 0.06)} -${f1(a * 0.03)} l${f1(a * 0.05)} ${f1(a * 0.05)} l${f1(a * 0.05)} -${f1(a * 0.06)} l${f1(a * 0.07)} ${f1(a * 0.04)} z `;
      }
      x += ancho;
    }
    return { d: `${d} L${W + 900} ${y0 + 80} Z`, nieves };
  };
  const lejos = cordillera(L.montes[0], true, 100, 11), cerca = cordillera(L.montes[1], false, 46, 5, true);
  atras += `<path d="${lejos.d}" fill="url(#p-montana)" stroke-linejoin="round"/><path d="${lejos.nieves}" fill="#fff" opacity="${oscuro ? 0.35 : 0.8}"/>
    <path d="${cerca.d}" fill="url(#p-montana2)" stroke-linejoin="round"/>`;

  // ---------- Colina = pulso del país; futuro = amanecer ----------
  const [hoyX, yArriba, yAbajo] = L.colina;
  const t = trazo(d.pulso.map((p) => p[1]), "sube", 0, hoyX, yArriba, yAbajo, 3.2);
  const [hx, hy] = t.ultimo;
  const suelo = (x) => {
    if (x >= hx) return hy;
    const xy = t.xy; const i = xy.findIndex((p) => p[0] >= x); if (i <= 0) return xy[0][1];
    const [a, b] = [xy[i - 1], xy[i]]; return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  };
  medio += `<path d="M-900 ${H + 400} L-900 ${f1(t.xy[0][1])} L${t.xy.map((p) => p.map(f1).join(" ")).join(" L")} L${W + 900} ${f1(hy)} L${W + 900} ${H + 400} Z" fill="url(#p-suelo)"/>`;
  medio += enlace("#/s/futuro", "Futuro", `<path d="M${hx} ${hy} L${W + 330} ${hy - 170} L${W + 330} ${hy + 60} Z" fill="url(#p-futuro)"/>
    <path d="M${hx} ${hy} L${W + 330} ${hy - 60}" stroke="${C.lila}" stroke-width="2" stroke-dasharray="3 5" fill="none"/>
    <path d="M${hx} ${hy} L${W + 330} ${hy - 130}" stroke="${C.lila}" stroke-width="1" stroke-dasharray="2 6" fill="none" opacity=".6"/>
    ${texto(Math.min(hx + 40, W - 8), hy - 52, "futuro ✦", "p-futuro", hx + 40 > W - 90 ? "end" : "start")}${texto(Math.min(hx + 40, W - 8), hy - 38, "lo que se espera ›", "p-chico", hx + 40 > W - 90 ? "end" : "start")}`);
  medio += enlace("#/pulso", "Pulso del país", `<path d="M${t.xy.map((p) => p.map(f1).join(" ")).join(" L")}" stroke="${R && !oscuro ? "#ffffff" : C.fondo}" stroke-width="9" fill="none" stroke-linejoin="round" opacity="${R ? 0.65 : 0.5}"/>${t.svg}
    ${texto(10, yArriba - 14, `pulso del país · ${d.textoPulso}`, "p-chico")}`);
  medio += `<circle cx="${hx}" cy="${hy}" r="9" fill="${C.lila}" opacity=".25"/><circle cx="${hx}" cy="${hy}" r="5" fill="${C.fondo}" stroke="${C.tinta}" stroke-width="2"/>${texto(hx, hy + 20, "hoy", "p-hoy", "middle")}`;

  // ---------- Termómetro = inflación mensual ----------
  const inf = k.inflacion_mensual;
  if (inf) {
    // Arriba, en el cielo, como el termómetro de una estación del tiempo
    const x = L.termo[0], top = L.termo[1], alto = L.termo[2], gy = top + alto, tubo = 12;
    const maxHist = Math.max(...inf.todos.map((p) => p[1]), inf.valorNum);
    const merc = Math.max(5, (inf.valorNum / maxHist) * (alto - 34));
    const col = colorTono(inf.tono);
    const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => { const y = gy - 22 - f * (alto - 34);
      return `<line x1="${x + tubo / 2 + 2}" x2="${x + tubo / 2 + (f % 0.5 === 0 ? 9 : 6)}" y1="${f1(y)}" y2="${f1(y)}" stroke="${C.tinta2}" stroke-width="1.2"/>${f % 0.5 === 0 ? texto(x + tubo / 2 + 11, y + 3, `${Math.round(maxHist * f)}%`, "p-escala") : ""}`; }).join("");
    medio += enlace(`#/indicador/${inf.id}`, "Inflación mensual", `
      <rect x="${x - tubo / 2}" y="${top}" width="${tubo}" height="${alto - 10}" rx="${tubo / 2}" fill="url(#p-vidrio)" stroke="${C.tinta2}" stroke-width="1.4"/>
      <rect x="${x - 2.6}" y="${f1(gy - 18 - merc)}" width="5.2" height="${f1(merc + 6)}" rx="2.6" fill="${col}"/>
      <circle cx="${x}" cy="${gy - 10}" r="12" fill="${col}" stroke="${C.tinta2}" stroke-width="1.4"/>
      <circle cx="${x - 4}" cy="${gy - 14}" r="3.2" fill="#fff" opacity=".55"/><rect x="${x - 4.2}" y="${top + 8}" width="2" height="${alto - 40}" rx="1" fill="#fff" opacity=".5"/>
      ${marcas}${rotulo(Math.max(8, x - 14), gy + 24, L.modo === "movil" ? "inflación" : "inflación del mes", inf)}`);
  }

  // ---------- Barrio = salario real (ventanas prendidas = poder de compra) ----------
  const sal = k.salario_real;
  if (sal) {
    const ventanas = L.nCasas * 2, prendidas = Math.max(1, Math.round(norm(sal.valorNum, sal.todos.map((p) => p[1])) * ventanas));
    const c0 = L.casas;
    const modelos = [[0, 38, 30, mezclar(C.arenaSuave, C.sup, 0.3), "#c97b5a"], [40, 46, 40, C.sup, mezclar(C.lila, C.tinta2, 0.3)], [84, 34, 28, mezclar(C.cieloSuave, C.sup, 0.3), "#8a6f5a"],
      [122, 42, 34, mezclar(C.lila, C.sup, 0.75), "#b5695a"], [168, 36, 46, mezclar(C.arenaSuave, C.sup, 0.6), mezclar(C.cielo, C.tinta2, 0.35)]];
    const casas = modelos.slice(0, L.nCasas).map(([dx, ...resto]) => [c0 + dx * L.separacion, ...resto]);
    let n = 0, dibujo = "";
    for (const [x, w, h, pared, techo] of casas) {
      const gy = L.plano + 3, techoH = w * 0.42;
      dibujo += sombra(x + w / 2, gy + 1, w * 0.62);
      dibujo += `<rect x="${x}" y="${f1(gy - h)}" width="${w}" height="${h}" fill="${pared}" stroke="${C.tinta2}" stroke-width="1.1"/>
        <rect x="${x + w * 0.68}" y="${f1(gy - h - techoH * 0.9)}" width="6" height="${f1(techoH * 0.7)}" fill="${techo}" stroke="${C.tinta2}" stroke-width="1"/>
        <path d="M${x - 4} ${f1(gy - h)} L${x + w / 2} ${f1(gy - h - techoH)} L${x + w + 4} ${f1(gy - h)} Z" fill="${techo}" stroke="${C.tinta2}" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M${x + 4} ${f1(gy - h - 3)} L${x + w / 2} ${f1(gy - h - techoH + 4)} L${x + w - 4} ${f1(gy - h - 3)}" stroke="#fff" stroke-opacity=".25" fill="none"/>
        <rect x="${f1(x + w / 2 - 4)}" y="${f1(gy - 13)}" width="8" height="13" rx="1.5" fill="${mezclar(techo, C.tinta, 0.35)}"/>`;
      for (const fx of [0.12, 0.64]) {
        const on = n < prendidas; n++;
        const vx = x + w * fx, vy = gy - h + 6;
        dibujo += `${on ? `<rect x="${f1(vx - 3)}" y="${f1(vy - 3)}" width="15" height="15" rx="4" fill="${luzVentana}" opacity=".35"/>` : ""}
          <rect x="${f1(vx)}" y="${f1(vy)}" width="9" height="9" rx="1.2" fill="${on ? luzVentana : mezclar(C.tinta2, C.fondo, 0.5)}" stroke="${C.tinta2}" stroke-width=".8"/>
          <path d="M${f1(vx + 4.5)} ${f1(vy)} v9 M${f1(vx)} ${f1(vy + 4.5)} h9" stroke="${C.tinta2}" stroke-width=".6"/>`;
      }
    }
    medio += enlace(`#/indicador/${sal.id}`, "Salario real", `${dibujo}${rotulo(c0, L.plano + 22, "salario real", sal)}
      ${texto(c0, L.plano + 53, `luz en ${prendidas} de ${ventanas} ventanas`, "p-chico")}`);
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
      dibujo += `<path d="M${x - 3} ${gy} q2 ${f1(-alto / 2)} 1 ${f1(-alto)} h4 q-1 ${f1(alto / 2)} 1 ${f1(alto)} z" fill="${tronco}"/>
        <path d="M${x} ${f1(gy - alto * 0.6)} l-9 -9 M${x + 1} ${f1(gy - alto * 0.75)} l8 -8" stroke="${tronco}" stroke-width="2.2" stroke-linecap="round"/>`;
      const cy = gy - alto - 14 * s;
      dibujo += [[0, 0, 18], [-14, 6, 13], [14, 5, 14], [-6, -12, 13], [8, -11, 12]].map(([dx, dy, rr], j) =>
        `<circle cx="${f1(x + dx * s)}" cy="${f1(cy + dy * s)}" r="${f1(rr * s)}" fill="${j % 2 ? oscuroC : base}"/>`).join("");
      dibujo += `<circle cx="${f1(x - 6 * s)}" cy="${f1(cy - 6 * s)}" r="${f1(7 * s)}" fill="${claro}" opacity=".7"/>`;
      if (act.tono === "malo") dibujo += [[16, 26], [-20, 34], [26, 40]].map(([dx, dy], j) => `<path d="M${f1(x + dx * s)} ${f1(cy + dy * s)} q3 -3 6 0 q-3 3 -6 0" fill="${base}" class="p-hoja" style="animation-delay:-${j}s"/>`).join("");
    }
    medio += enlace(`#/indicador/${act.id}`, "Actividad económica", `${dibujo}${rotulo(a0 + (L.arboles[1] > 2 ? 40 : 12), Math.min(...[a0, a0 + 24, a0 + 58, a0 + 86].slice(0, L.arboles[1]).map((x) => suelo(x))) - 72 * crece - 26, "actividad", act, "middle")}`);
  }

  // ---------- Camino en primer plano, con la gente = pobreza ----------
  const camino = (x) => L.camino[0] - x * L.camino[1];
  frente += `<path d="M-900 ${f1(camino(-900) + 18)} L${W + 900} ${f1(camino(W + 900) + 18)} L${W + 900} ${f1(camino(W + 900) - 16)} L-900 ${f1(camino(-900) - 16)} Z" fill="url(#p-camino)"/>
    <path d="M-900 ${f1(camino(-900))} L${W + 900} ${f1(camino(W + 900))}" stroke="${C.fondo}" stroke-width="2" stroke-dasharray="12 10" opacity=".6"/>`;
  const pob = k.pobreza;
  if (pob) {
    const g = GOBIERNOS.at(-1), antesP = valorEn(pob.todos, g.desde) || pob.todos[0];
    const hoy10 = Math.round(pob.valorNum / 10), antes10 = antesP ? Math.round(antesP[1] / 10) : hoy10;
    const alturas = [1, 0.86, 0.94, 0.7, 1.02, 0.9, 0.62, 0.96, 0.84, 1];
    let gente = "";
    for (let i = 0; i < 10; i++) {
      const cx = L.gente[0] + i * L.gente[1], gy = camino(cx) + 6, h = 30 * alturas[i];
      let color = mezclar(C.tinta2, C.fondo, 0.35);
      if (i < Math.min(hoy10, antes10)) color = C.malo;
      else if (i < Math.max(hoy10, antes10)) color = hoy10 < antes10 ? C.bueno : C.malo;
      const paso = i % 2 ? 1 : -1;
      gente += `${sombra(cx, gy + 1, 7)}<g fill="${color}" stroke="${color}" stroke-linecap="round">
        <circle cx="${cx}" cy="${f1(gy - h)}" r="${f1(h * 0.16)}" stroke="none"/>
        <path d="M${f1(cx - h * 0.17)} ${f1(gy - h * 0.38)} v${f1(-h * 0.26)} a${f1(h * 0.17)} ${f1(h * 0.17)} 0 0 1 ${f1(h * 0.34)} 0 v${f1(h * 0.26)} z" stroke="none"/>
        <path d="M${f1(cx - 2)} ${f1(gy - h * 0.38)} l${-3 * paso} ${f1(h * 0.38)} M${f1(cx + 2)} ${f1(gy - h * 0.38)} l${3 * paso} ${f1(h * 0.38)}" stroke-width="${f1(h * 0.1)}" fill="none"/>
        <path d="M${f1(cx - h * 0.17)} ${f1(gy - h * 0.6)} l${-4 * paso} ${f1(h * 0.2)} M${f1(cx + h * 0.17)} ${f1(gy - h * 0.6)} l${4 * paso} ${f1(h * 0.2)}" stroke-width="${f1(h * 0.08)}" fill="none"/></g>`;
    }
    const nota = L.notaCorta && hoy10 < antes10 ? `en verde: ${antes10 - hoy10} de cada 10 salió desde ${g.nombre}` : hoy10 < antes10 ? `en verde: ${antes10 - hoy10} de cada 10 salieron desde que asumió ${g.nombre}` : hoy10 > antes10 ? `${hoy10 - antes10} de cada 10 más que al asumir ${g.nombre}` : `igual que al asumir ${g.nombre}`;
    frente += enlace(`#/indicador/${pob.id}`, "Pobreza", `<rect x="${L.gente[0] - 14}" y="${f1(camino(L.gente[0] + 5 * L.gente[1]) - 46)}" width="${10 * L.gente[1] + 10}" height="52" fill="transparent"/>${gente}
      ${texto(L.rotPobreza[0], L.rotPobreza[1], "pobreza", "p-nombre")}${texto(L.rotPobreza[0], L.rotPobreza[1] + 17, `${pob.valor}% ${pob.simbolo} · ${hoy10} de cada 10 personas`, `p-valor ${pob.tono}`)}${texto(L.rotPobreza[0], L.rotPobreza[1] + 31, nota, "p-chico")}`);
  }

  // ---------- Balanza = superávit (monedas del lado que pesa) ----------
  const sup = k.resultado_financiero;
  if (sup) {
    const [x, y] = L.balanza, vs = sup.puntos24.map((p) => p[1]), m = Math.max(...vs.map(Math.abs), Math.abs(sup.valorNum), 1e-9);
    const aFavor = sup.valorNum >= 0, ang = Math.max(-14, Math.min(14, (Math.abs(sup.valorNum) / m) * 14)) * (aFavor ? 1 : -1);
    const col = aFavor === (sup.mejor !== "baja") ? C.bueno : C.malo, metal = mezclar(C.arena, C.tinta2, 0.25);
    const monedas = (px) => [0, 1, 2].map((j) => `<ellipse cx="${px}" cy="${y + 12 - j * 3.4}" rx="7" ry="2.6" fill="${mezclar(C.arena, "#ffffff", 0.2)}" stroke="${metal}" stroke-width=".8"/>`).join("");
    const platillo = (px, conMonedas) => `<line x1="${px}" y1="${y}" x2="${px - 10}" y2="${y + 16}" stroke="${metal}"/><line x1="${px}" y1="${y}" x2="${px + 10}" y2="${y + 16}" stroke="${metal}"/>
      ${conMonedas ? monedas(px) : ""}<path d="M${px - 15} ${y + 16} a15 6 0 0 0 30 0 z" fill="${conMonedas ? col : C.sup2}" stroke="${metal}" stroke-width="1"/>`;
    frente += enlace(`#/indicador/${sup.id}`, "Superávit", `${sombra(x, y + 62, 30)}
      <path d="M${x - 22} ${y + 62} h44 l-6 -8 h-32 z" fill="${metal}"/><rect x="${x - 2.5}" y="${y}" width="5" height="56" fill="${metal}"/>
      <g transform="rotate(${f1(ang)} ${x} ${y})"><line x1="${x - 44}" y1="${y}" x2="${x + 44}" y2="${y}" stroke="${metal}" stroke-width="3.5" stroke-linecap="round"/>
        <g transform="rotate(${f1(-ang)} ${x - 44} ${y})">${platillo(x - 44, !aFavor)}</g><g transform="rotate(${f1(-ang)} ${x + 44} ${y})">${platillo(x + 44, aFavor)}</g></g>
      <circle cx="${x}" cy="${y}" r="5" fill="${metal}"/><circle cx="${x}" cy="${y}" r="2" fill="${C.sup}"/>
      ${texto(x - 44, y + 40, "en contra", "p-escala", "middle")}${texto(x + 44, y + 40, "a favor", "p-escala", "middle")}
      ${rotulo(x, y + 80, "superávit", sup, "middle")}`);
  }

  // El dibujo ocupa exactamente la pantalla: el margen extiende cielo y suelo hacia los bordes (sin depender de desbordes)
  return `<svg class="p-svg" viewBox="${f1(-mx)} ${f1(-myArriba)} ${f1(W + 2 * mx)} ${f1(H + myArriba + myAbajo)}" width="${f1(W + 2 * mx)}" height="${f1(H + myArriba + myAbajo)}" role="img" aria-label="Paisaje: cómo viene el país"><defs>${defs}${defsExtra}</defs>${atras}${medio}${frente}</svg>`;
}

/** Sol chico para el botón de navegación: 6 rayos, uno por dato clave, verdes o corales. */
export function solChico(tonos) {
  const rayos = tonos.map((t, i) => { const a = (i * 60 - 90) * Math.PI / 180;
    return `<line x1="${f1(28 + 15 * Math.cos(a))}" y1="${f1(28 + 15 * Math.sin(a))}" x2="${f1(28 + 23 * Math.cos(a))}" y2="${f1(28 + 23 * Math.sin(a))}" stroke="${colorTono(t)}" stroke-width="4.5" stroke-linecap="round"/>`; }).join("");
  return `${rayos}<circle cx="28" cy="28" r="10" fill="${css("--arena")}" opacity=".85"/>`;
}
