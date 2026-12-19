/* "El clima del país": el inicio es un solo paisaje y cada indicador es una parte del dibujo.
   - terreno  = pulso del país (el pasado es el suelo; desde "hoy" se abre el amanecer del futuro)
   - sol      = nota en datos (más alto cuanto mejor)          → análisis
   - nube     = riesgo país (más grande y oscura con más riesgo), con un barómetro adentro
   - rayo     = alertas
   - termómetro = inflación mensual
   - casa     = salario real (la ventana se enciende con más poder de compra)
   - árbol    = actividad (verde si crece, otoñal si cae)
   - gente    = pobreza (de cada 10; en verde los que salieron desde que asumió el gobierno)
   - balanza  = superávit (se inclina a favor o en contra)
   Todo se diseña en 390 × 600 y se escala. Verde = mejoró, coral = empeoró. */
import { css, numero, valorEn, GOBIERNOS } from "./util.js";
import { trazo, forma, colorTono } from "./formas.js";

export const ANCHO = 390, ALTO = 600;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const texto = (x, y, t, clase, ancla = "start") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${ancla}" class="${clase}">${esc(t)}</text>`;
const enlace = (href, nombre, contenido) => `<a href="${href}" aria-label="${esc(nombre)}" class="p-zona">${contenido}</a>`;
/** Mete un SVG chico (de formas.js) adentro del paisaje, en x,y con ancho w. */
const anidar = (svg, x, y, w, h) => svg.replace(/<svg [^>]*?viewBox="([^"]+)"[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="$1">`);
const norm = (v, vs) => { const min = Math.min(...vs), max = Math.max(...vs); return max > min ? (v - min) / (max - min) : 0.5; };
const etiqueta = (x, y, nombre, d, ancla = "start") => d
  ? texto(x, y, nombre, "p-nombre", ancla) + texto(x, y + 16, `${d.valor}${d.unidadCorta ? ` ${d.unidadCorta}` : ""} ${d.simbolo}`, `p-valor ${d.tono}`, ancla)
  : "";

export function paisaje(d) {
  const k = d.claves;
  const bueno = css("--linea-bueno"), malo = css("--linea-malo"), gris = css("--superficie-2"), tinta = css("--tinta"), tinta2 = css("--tinta-2");
  const lila = css("--pastel"), arena = css("--arena"), arenaSuave = css("--arena-suave"), fondo = css("--fondo");
  let svg = `<defs>
    <linearGradient id="p-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${css("--pastel-suave")}"/><stop offset="1" stop-color="${fondo}" stop-opacity="0"/></linearGradient>
    <linearGradient id="p-suelo" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="${ALTO}"><stop offset="0" stop-color="${gris}"/><stop offset="1" stop-color="${fondo}"/></linearGradient>
    <linearGradient id="p-futuro" gradientUnits="userSpaceOnUse" x1="268" y1="0" x2="${ANCHO + 330}" y2="0"><stop offset="0" stop-color="${lila}" stop-opacity=".5"/><stop offset="1" stop-color="${lila}" stop-opacity=".04"/></linearGradient>
    <radialGradient id="p-sol"><stop offset="0" stop-color="${arenaSuave}"/><stop offset="1" stop-color="${arena}" stop-opacity=".55"/></radialGradient></defs>
    `; // el cielo es el fondo de la pantalla entera (sin bordes rectos)

  // Terreno = pulso del país
  const hoyX = 268, yArriba = 255, yAbajo = 330;
  const t = trazo(d.pulso.map((p) => p[1]), "sube", 0, hoyX, yArriba, yAbajo, 3);
  const [hx, hy] = t.ultimo;
  const suelo = (x) => {
    if (x >= hx) return hy;
    const xy = t.xy; let i = xy.findIndex((p) => p[0] >= x); if (i <= 0) return xy[0][1];
    const [a, b] = [xy[i - 1], xy[i]]; return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  };
  // El suelo sigue más allá de los bordes, para que en pantallas anchas no se vea cortado
  svg += `<path d="M-900 ${ALTO} L-900 ${t.xy[0][1].toFixed(1)} L${t.xy.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join(" L")} L${ANCHO + 900} ${hy.toFixed(1)} L${ANCHO + 900} ${ALTO} Z" fill="url(#p-suelo)"/>`;
  // Futuro: amanecer en abanico desde hoy (incierto: no es un pronóstico)
  svg += enlace("#/s/futuro", "Futuro", `<path d="M${hx} ${hy} L${ANCHO + 330} ${hy - 150} L${ANCHO + 330} ${hy + 70} Z" fill="url(#p-futuro)"/>
    <path d="M${hx} ${hy} L${ANCHO + 330} ${hy - 50}" stroke="${lila}" stroke-width="2" stroke-dasharray="3 5" fill="none"/>${texto(hx + 34, hy - 40, "futuro ✦", "p-futuro")}`);
  svg += enlace("#/pulso", "Pulso del país", `<rect x="0" y="${yArriba - 10}" width="${hx}" height="${yAbajo - yArriba + 20}" fill="transparent"/>${t.svg}`);
  svg += `<circle cx="${hx}" cy="${hy}" r="5" fill="${fondo}" stroke="${tinta}" stroke-width="2"/>${texto(hx, hy + 19, "hoy", "p-hoy", "middle")}`;
  svg += texto(14, yAbajo + 22, `pulso del país: ${d.textoPulso}`, "p-chico");

  // Sol = nota (más alto cuanto mejor)
  if (d.notaNum != null) {
    const sy = 46 + (10 - d.notaNum) * 12, sx = 96, r = 30;
    const rayos = Array.from({ length: 12 }, (_, i) => { const a = (i * 30) * Math.PI / 180;
      return `<line x1="${(sx + (r + 5) * Math.cos(a)).toFixed(1)}" y1="${(sy + (r + 5) * Math.sin(a)).toFixed(1)}" x2="${(sx + (r + 13) * Math.cos(a)).toFixed(1)}" y2="${(sy + (r + 13) * Math.sin(a)).toFixed(1)}" stroke="${arena}" stroke-width="3" stroke-linecap="round"/>`; }).join("");
    svg += enlace("#/s/analisis", "Nota en datos y análisis", `${rayos}<circle cx="${sx}" cy="${sy}" r="${r}" fill="url(#p-sol)"/>
      ${texto(sx, sy + 6, d.nota, `p-nota ${d.tonoNota}`, "middle")}${texto(sx, sy + 19, "nota", "p-mini", "middle")}`);
  }

  // Nube = riesgo país, con barómetro adentro; el rayo son las alertas
  const rp = k.riesgo_pais;
  if (rp) {
    const s = 0.8 + 0.55 * Math.min(1, rp.valorNum / 2500), cx = 288, cy = 88;
    const bolas = [[-36, 10, 22], [-12, -8, 30], [20, -2, 27], [42, 12, 19], [0, 16, 26]];
    const oscura = Math.min(0.55, rp.valorNum / 3200);
    const nube = bolas.map(([dx, dy, rr]) => `<circle cx="${(cx + dx * s).toFixed(1)}" cy="${(cy + dy * s).toFixed(1)}" r="${(rr * s).toFixed(1)}"/>`).join("");
    svg += enlace(`#/indicador/${rp.id}`, "Riesgo país", `<g fill="${css("--superficie")}">${nube}</g><g fill="${tinta2}" opacity="${oscura.toFixed(2)}">${nube}</g>
      ${anidar(forma(rp, 60, 32), cx - 30, cy - 14, 60, 32)}${etiqueta(cx - 22, cy + 44 * s + 8, "riesgo país", rp, "middle")}`);
    if (d.rojas) {
      const by = cy + 30 * s;
      const rx = cx + 44 * s;
      svg += enlace("#/s/alertas", "Alertas", `<path d="M${rx} ${by} l-10 26 h11 l-12 30 l27 -38 h-12 l10 -18 z" fill="${malo}"/>
        <circle cx="${rx + 22}" cy="${by + 62}" r="15" fill="${css("--rojo-suave")}" stroke="${malo}" stroke-width="2" class="p-late"/>
        ${texto(rx + 22, by + 67, String(d.rojas), "p-alertas", "middle")}${texto(rx + 22, by + 90, "alertas", "p-mini", "middle")}`);
    }
  }

  // Termómetro = inflación mensual
  const inf = k.inflacion_mensual;
  if (inf) {
    const x = 30, gy = suelo(x) - 4, alto = 118, top = gy - alto;
    const maxHist = Math.max(...inf.todos.map((p) => p[1]), inf.valorNum);
    const merc = Math.max(4, (inf.valorNum / maxHist) * (alto - 26));
    svg += enlace(`#/indicador/${inf.id}`, "Inflación mensual", `<rect x="${x - 7}" y="${top}" width="14" height="${alto - 6}" rx="7" fill="${css("--superficie")}" stroke="${tinta2}" stroke-width="1.5"/>
      <rect x="${x - 3}" y="${(gy - 14 - merc).toFixed(1)}" width="6" height="${merc.toFixed(1)}" rx="3" fill="${colorTono(inf.tono)}"/>
      <circle cx="${x}" cy="${gy - 8}" r="11" fill="${colorTono(inf.tono)}" stroke="${tinta2}" stroke-width="1.5"/>
      ${[0.25, 0.5, 0.75].map((f) => `<line x1="${x + 7}" x2="${x + 12}" y1="${(top + f * (alto - 20)).toFixed(1)}" y2="${(top + f * (alto - 20)).toFixed(1)}" stroke="${tinta2}" stroke-width="1.2"/>`).join("")}
      ${etiqueta(x + 18, top + 12, "inflación", inf)}`);
  }

  // Casa = salario real (la ventana se enciende con más poder de compra)
  const sal = k.salario_real;
  if (sal) {
    const x = 112, gy = suelo(x + 22) + 2, luz = 0.25 + 0.75 * norm(sal.valorNum, sal.todos.map((p) => p[1]));
    svg += enlace(`#/indicador/${sal.id}`, "Salario real", `<path d="M${x} ${gy} v-30 l22 -20 l22 20 v30 z" fill="${css("--superficie")}" stroke="${tinta2}" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="${x + 9}" y="${gy - 24}" width="12" height="11" rx="2" fill="${colorTono(sal.tono)}" opacity="${luz.toFixed(2)}"/>
      <rect x="${x + 26}" y="${gy - 18}" width="9" height="18" rx="1.5" fill="${gris}"/>
      ${etiqueta(x + 4, gy - 64, "salario real", sal)}`);
  }

  // Árbol = actividad (verde si crece, otoñal si cae)
  const act = k.emae;
  if (act) {
    const x = 214, gy = suelo(x) + 2, copa = 16 + 12 * norm(act.valorNum, act.todos.map((p) => p[1]));
    const c = act.tono === "malo" ? malo : act.tono === "bueno" ? bueno : css("--neutro");
    svg += enlace(`#/indicador/${act.id}`, "Actividad económica", `<rect x="${x - 3}" y="${gy - 30}" width="6" height="30" rx="2" fill="${arena}"/>
      <circle cx="${x}" cy="${(gy - 30 - copa * 0.6).toFixed(1)}" r="${copa.toFixed(1)}" fill="${c}" opacity=".85"/>
      <circle cx="${(x - copa * 0.6).toFixed(1)}" cy="${(gy - 26 - copa * 0.2).toFixed(1)}" r="${(copa * 0.62).toFixed(1)}" fill="${c}" opacity=".7"/>
      ${etiqueta(x + 6, gy - 48 - copa * 1.6, "actividad", act, "middle")}`);
  }

  // Gente = pobreza (de cada 10; verde los que salieron desde que asumió el gobierno)
  const pob = k.pobreza;
  if (pob) {
    const g = GOBIERNOS.at(-1), antesP = valorEn(pob.todos, g.desde) || pob.todos[0];
    const hoy10 = Math.round(pob.valorNum / 10), antes10 = antesP ? Math.round(antesP[1] / 10) : hoy10;
    const base = 440;
    let gente = "";
    for (let i = 0; i < 10; i++) {
      const cx = 30 + i * 19;
      let color = gris;
      if (i < Math.min(hoy10, antes10)) color = malo;
      else if (i < Math.max(hoy10, antes10)) color = hoy10 < antes10 ? bueno : malo;
      gente += `<g fill="${color}"><circle cx="${cx}" cy="${base - 22}" r="5"/><path d="M${cx - 6} ${base} v-9 a6 6 0 0 1 12 0 v9 z"/></g>`;
    }
    const nota = hoy10 < antes10 ? `en verde: ${antes10 - hoy10} de cada 10 salieron desde que asumió ${g.nombre}` : hoy10 > antes10 ? `${hoy10 - antes10} de cada 10 más que al asumir ${g.nombre}` : `igual que al asumir ${g.nombre}`;
    svg += enlace(`#/indicador/${pob.id}`, "Pobreza", `<rect x="18" y="${base - 34}" width="196" height="40" fill="transparent"/>${gente}
      ${texto(22, base + 22, "pobreza", "p-nombre")}${texto(22, base + 40, `${pob.valor}% ${pob.simbolo} · ${hoy10} de cada 10`, `p-valor ${pob.tono}`)}${texto(22, base + 56, nota, "p-chico")}`);
  }

  // Balanza = superávit (se inclina a favor o en contra)
  const sup = k.resultado_financiero;
  if (sup) {
    const x = 306, y = 412, vs = sup.puntos24.map((p) => p[1]), m = Math.max(...vs.map(Math.abs), Math.abs(sup.valorNum), 1e-9);
    const ang = Math.max(-16, Math.min(16, (sup.valorNum / m) * 16)), aFavor = sup.valorNum >= 0;
    const c = aFavor === (sup.mejor !== "baja") ? bueno : malo;
    svg += enlace(`#/indicador/${sup.id}`, "Superávit", `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 32}" stroke="${tinta2}" stroke-width="2.5"/><path d="M${x - 14} ${y + 34} h28" stroke="${tinta2}" stroke-width="3" stroke-linecap="round"/>
      <g transform="rotate(${(-ang).toFixed(1)} ${x} ${y})"><line x1="${x - 38}" y1="${y}" x2="${x + 38}" y2="${y}" stroke="${tinta}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M${x - 50} ${y + 12} a12 6 0 0 0 24 0 z" fill="${aFavor ? gris : c}"/><path d="M${x + 26} ${y + 12} a12 6 0 0 0 24 0 z" fill="${aFavor ? c : gris}"/>
      <line x1="${x - 38}" y1="${y}" x2="${x - 45}" y2="${y + 12}" stroke="${tinta2}"/><line x1="${x - 38}" y1="${y}" x2="${x - 31}" y2="${y + 12}" stroke="${tinta2}"/>
      <line x1="${x + 38}" y1="${y}" x2="${x + 31}" y2="${y + 12}" stroke="${tinta2}"/><line x1="${x + 38}" y1="${y}" x2="${x + 45}" y2="${y + 12}" stroke="${tinta2}"/></g>
      ${etiqueta(x, y + 56, "superávit", sup, "middle")}`);
  }

  // Balance del período, arriba
  svg += enlace("#/balance", "Mejoras y caídas", `${texto(ANCHO / 2 + 18, 22, `en ${d.dias} días`, "p-chico", "middle")}
    ${texto(ANCHO / 2 - 6, 40, `↗ ${d.buenos}`, "p-cuenta bueno", "end")}${texto(ANCHO / 2 + 42, 40, `↘ ${d.malos}`, "p-cuenta malo", "start")}`);

  return `<svg class="p-svg" viewBox="0 0 ${ANCHO} ${ALTO}" width="${ANCHO}" height="${ALTO}" role="img" aria-label="Paisaje: cómo viene el país">${svg}</svg>`;
}

/** Sol chico para el botón de navegación: 6 rayos, uno por dato clave, verdes o corales. */
export function solChico(tonos) {
  const rayos = tonos.map((t, i) => { const a = (i * 60 - 90) * Math.PI / 180;
    return `<line x1="${(28 + 15 * Math.cos(a)).toFixed(1)}" y1="${(28 + 15 * Math.sin(a)).toFixed(1)}" x2="${(28 + 23 * Math.cos(a)).toFixed(1)}" y2="${(28 + 23 * Math.sin(a)).toFixed(1)}" stroke="${colorTono(t)}" stroke-width="4.5" stroke-linecap="round"/>`; }).join("");
  return `${rayos}<circle cx="28" cy="28" r="10" fill="${css("--arena")}" opacity=".85"/>`;
}
