/* Formas propias de cada tipo de dato. Es el "idioma visual" de la app:
   - ritmo:    barras mes a mes (inflación mensual)
   - medidor:  velocímetro contra su máximo histórico (riesgo país, brecha)
   - personas: de cada 10 / de cada 100 personas (pobreza, desempleo, informalidad…)
   - porcion:  qué parte de un total (porcentajes de la deuda)
   - balanza:  a favor o en contra, alrededor de cero (superávit, saldo comercial)
   - linea:    el resto (índices y niveles)
   Verde = mejoró, coral = empeoró, gris = sin juicio. Todo SVG en texto, con colores ya resueltos
   (así sirve igual en la pantalla y en la imagen para compartir). */
import { css, numero, recortar, cambio, valorEn, GOBIERNOS } from "./util.js";
import { coloresPorTramo } from "./graficos.js";
import { entendimiento } from "./tarjetas.js";
import { baseEnPeriodo, valorFinal } from "./periodo.js";

const NS = 'xmlns="http://www.w3.org/2000/svg"';
export const colorTono = (t) => css(t === "bueno" ? "--linea-bueno" : t === "malo" ? "--linea-malo" : "--neutro");
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Todo lo que hace falta para dibujar un dato. */
export function datoVisual(ind, puntos = []) {
  const lec = entendimiento(ind);
  const b = baseEnPeriodo(ind), base = b.valor;
  // Con un gobierno que ya terminó, el valor que se muestra es el del final de ese gobierno
  const fin = valorFinal(ind) ?? ind.estado.ultimo_valor, c = cambio(ind, base, fin);
  return {
    id: ind.id, ind, nombre: ind.nombre.replace(/ \(.*?\)/g, ""), unidad: ind.unidad, mejor: ind.mejor,
    valor: numero(fin, ind.decimales ?? 1), valorNum: fin, base,
    unidadCorta: ind.unidad.length <= 8 ? ind.unidad : "", tono: lec.tono, simbolo: lec.simbolo, frase: lec.fraseCorta,
    cambio: c ? c.texto.replace(/ (billones|miles|millones).*$/, "") : lec.sello,
    delta: c ? c.texto.replace(/ (billones|miles de millones|millones|miles)( de .*)?$/, "") : "s/d",
    // Cuánto se movió en el plazo de la rueda, para escribirlo en el dibujo ("−120 pts en 1 año")
    variacion: c ? `${c.texto.replace(/ (billones|miles de millones|millones|miles)( de .*)?$/, " $1")} ${b.rotulo}` : `sin datos ${b.rotulo}`,
    puntos: recortar(puntos, 12), puntos24: recortar(puntos, 24), todos: puntos,
  };
}

/** Qué forma le corresponde a cada dato, según qué mide. */
export function formaDe(x) {
  const fijas = { inflacion_mensual: "ritmo", riesgo_pais: "medidor", brecha: "medidor" };
  if (fijas[x.id]) return fijas[x.id];
  const u = x.unidad.trim();
  if (/^% de (personas|la poblaci|los asalariados)/.test(u)) return "personas";
  if (/^% de la deuda|^% del PBI/.test(u)) return "porcion";
  if (/resultado|saldo|cuenta_corriente/.test(x.id) || (x.puntos.some((p) => p[1] < 0) && x.puntos.some((p) => p[1] > 0))) return "balanza";
  return "linea";
}

/** Línea con tramos verdes/corales dentro de un rectángulo de coordenadas. */
export function trazo(vs, mejor, x0, x1, y0, y1, grosor = 2.2) {
  if (vs.length < 2) return { svg: "", ultimo: [x1, (y0 + y1) / 2] };
  const min = Math.min(...vs), max = Math.max(...vs), r = max - min || 1;
  const xy = vs.map((v, i) => [x0 + (i / (vs.length - 1)) * (x1 - x0), y1 - ((v - min) / r) * (y1 - y0)]);
  const colores = mejor ? coloresPorTramo(vs, mejor, { ventana: Math.max(1, Math.round(vs.length / 10)) }) : vs.slice(1).map(() => css("--pastel"));
  let svg = "";
  for (let i = 0; i < colores.length;) {
    let j = i; while (j + 1 < colores.length && colores[j + 1] === colores[i]) j++;
    svg += `<polyline points="${xy.slice(i, j + 2).map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${colores[i]}" stroke-width="${grosor}" stroke-linejoin="round" stroke-linecap="round"/>`;
    i = j + 1;
  }
  return { svg, ultimo: xy.at(-1), xy };
}

/** Dibujo chico de un dato (para listas, el inicio y la imagen para compartir). */
export function forma(x, w = 80, h = 30) {
  const tipo = formaDe(x), c = colorTono(x.tono), gris = css("--superficie-2"), vs = x.puntos.map((p) => p[1]);
  if (tipo === "ritmo" && vs.length) {
    const ult = vs.slice(w > 200 ? -24 : -12), max = Math.max(...ult, 0.1), bw = w / ult.length;
    return `<svg ${NS} class="forma" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${ult.map((v, i) => {
      const bh = Math.max(2, (v / max) * (h - 2)), mejoro = i > 0 && ((v < ult[i - 1]) === (x.mejor === "baja"));
      const col = i === 0 ? css("--neutro") : css(mejoro ? "--linea-bueno" : "--linea-malo");
      return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${Math.max(1, bw - 2.5).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${col}" opacity="${i === ult.length - 1 ? 1 : 0.55}"/>`;
    }).join("")}</svg>`;
  }
  if (tipo === "medidor" && vs.length) {
    const max = Math.max(...x.todos.map((p) => p[1]).slice(-1500), x.valorNum) * 1.05, f = Math.min(1, x.valorNum / max), a = Math.PI * (1 - f);
    const nx = 30 + 20 * Math.cos(a), ny = 28 - 20 * Math.sin(a);
    return `<svg ${NS} class="forma" viewBox="0 0 60 32" width="60" height="32" style="width:${(60 * h) / 32}px"><path d="M6 28 A24 24 0 0 1 54 28" fill="none" stroke="${gris}" stroke-width="6" stroke-linecap="round"/>
      <path d="M6 28 A24 24 0 0 1 54 28" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100"/>
      <line x1="30" y1="28" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${css("--tinta")}" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="28" r="2.6" fill="${css("--tinta")}"/></svg>`;
  }
  if (tipo === "personas") {
    const llenas = x.valorNum / 10;
    return `<svg ${NS} class="forma" viewBox="0 0 ${w} 22" width="${w}" height="22">${Array.from({ length: 10 }, (_, i) => {
      const op = i + 1 <= llenas ? 1 : i < llenas ? 0.45 : 1, col = i < llenas ? c : gris, cx = i * (w / 10) + w / 20;
      return `<g fill="${col}" opacity="${op}"><circle cx="${cx.toFixed(1)}" cy="5" r="3"/><path d="M${(cx - 3.6).toFixed(1)} 21 v-6 a3.6 3.6 0 0 1 7.2 0 v6 z"/></g>`;
    }).join("")}</svg>`;
  }
  if (tipo === "porcion") {
    const f = Math.min(1, x.valorNum / 100);
    return `<svg ${NS} class="forma" viewBox="0 0 32 32" width="32" height="32" style="width:${h}px"><circle cx="16" cy="16" r="12" fill="none" stroke="${gris}" stroke-width="6"/>
      <circle cx="16" cy="16" r="12" fill="none" stroke="${c}" stroke-width="6" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100" transform="rotate(-90 16 16)"/></svg>`;
  }
  if (tipo === "balanza") {
    const ult = vs.slice(-12), m = Math.max(...ult.map(Math.abs), Math.abs(x.valorNum), 0.01), mitad = w / 2;
    const largo = (x.valorNum / m) * (mitad - 4), bueno = (x.valorNum > 0) === (x.mejor !== "baja");
    return `<svg ${NS} class="forma" viewBox="0 0 ${w} 18" width="${w}" height="18"><line x1="4" y1="9" x2="${w - 4}" y2="9" stroke="${gris}" stroke-width="6" stroke-linecap="round"/>
      <line x1="${mitad}" y1="9" x2="${(mitad + largo).toFixed(1)}" y2="9" stroke="${css(bueno ? "--linea-bueno" : "--linea-malo")}" stroke-width="6" stroke-linecap="round"/>
      <line x1="${mitad}" y1="1" x2="${mitad}" y2="17" stroke="${css("--tinta-2")}" stroke-width="1.5"/></svg>`;
  }
  const t = trazo(vs, x.mejor, 1, w - 1, 3, h - 3, 2);
  return `<svg ${NS} class="forma" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${t.svg}</svg>`;
}

/** Valor al inicio del gobierno actual (para comparar "cuando asumió" vs "hoy"). */
function alAsumir(puntos) {
  const g = GOBIERNOS.at(-1);
  return { gobierno: g.nombre, punto: valorEn(puntos, g.desde) || puntos[0] };
}

/**
 * Dibujo grande para el detalle de un dato. Devuelve { svg, pie } o null si su forma es la línea
 * (que ya está en el gráfico de abajo).
 */
export function formaGrande(x) {
  const tipo = formaDe(x), gris = css("--superficie-2"), bueno = css("--linea-bueno"), malo = css("--linea-malo");
  if (tipo === "personas") {
    // 100 personas. Coral: siguen afectadas. Verde: salieron desde que asumió el gobierno. Coral fuerte: entraron.
    const { gobierno, punto } = alAsumir(x.todos);
    const hoy = Math.round(x.valorNum), antes = punto ? Math.round(punto[1]) : hoy;
    const malaEsAlta = x.mejor !== "sube";
    let svg = `<svg ${NS} class="forma-grande" viewBox="0 0 300 168">`;
    for (let i = 0; i < 100; i++) {
      const fila = Math.floor(i / 20), col = i % 20, cx = 8 + col * 14.6, cy = 10 + fila * 32;
      let color = gris, op = 1;
      if (i < Math.min(hoy, antes)) color = malaEsAlta ? malo : bueno;
      else if (i < Math.max(hoy, antes)) { color = (hoy < antes) === malaEsAlta ? bueno : malo; op = hoy < antes ? 1 : 0.6; }
      svg += `<g fill="${color}" opacity="${op}"><circle cx="${cx.toFixed(1)}" cy="${cy}" r="4.2"/><path d="M${(cx - 5).toFixed(1)} ${cy + 20} v-8 a5 5 0 0 1 10 0 v8 z"/></g>`;
    }
    svg += "</svg>";
    const dif = antes - hoy;
    const pie = dif === 0 ? `De cada 100 personas, ${hoy}. Igual que cuando asumió ${gobierno}.`
      : `De cada 100 personas, ${hoy}. Cuando asumió ${gobierno} eran ${antes}: ${Math.abs(dif)} ${dif > 0 ? "menos (en verde)" : "más (en coral claro)"}.`;
    return { svg, pie };
  }
  if (tipo === "ritmo") {
    return { svg: forma({ ...x, puntos: x.puntos24 }, 320, 110).replace('class="forma"', 'class="forma-grande"'),
      pie: "Cada barra es un mes: verde si mejoró frente al mes anterior, coral si empeoró." };
  }
  if (tipo === "medidor") {
    const hist = x.todos.map((p) => p[1]), max = Math.max(...hist), min = Math.min(...hist);
    const f = Math.min(1, x.valorNum / (max * 1.05)), a = Math.PI * (1 - f);
    const svg = `<svg ${NS} class="forma-grande" viewBox="0 0 240 132"><path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="${gris}" stroke-width="18" stroke-linecap="round"/>
      <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="${colorTono(x.tono)}" stroke-width="18" stroke-linecap="round" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100"/>
      <line x1="120" y1="120" x2="${(120 + 82 * Math.cos(a)).toFixed(1)}" y2="${(120 - 82 * Math.sin(a)).toFixed(1)}" stroke="${css("--tinta")}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="120" cy="120" r="7" fill="${css("--tinta")}"/></svg>`;
    return { svg, pie: `La aguja contra el máximo de los datos que hay (${numero(max, 0)}); el mínimo fue ${numero(min, 0)}.` };
  }
  if (tipo === "porcion") {
    const f = Math.min(1, x.valorNum / 100);
    const svg = `<svg ${NS} class="forma-grande" viewBox="0 0 140 140" style="max-width:180px"><circle cx="70" cy="70" r="54" fill="none" stroke="${gris}" stroke-width="22"/>
      <circle cx="70" cy="70" r="54" fill="none" stroke="${colorTono(x.tono)}" stroke-width="22" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100" transform="rotate(-90 70 70)"/></svg>`;
    return { svg, pie: `${x.valor}% del total.` };
  }
  if (tipo === "balanza") {
    const ult = x.puntos24.slice(-24), m = Math.max(...ult.map((p) => Math.abs(p[1])), 0.01), bw = 300 / ult.length;
    const svg = `<svg ${NS} class="forma-grande" viewBox="0 0 300 120"><line x1="0" y1="60" x2="300" y2="60" stroke="${css("--tinta-2")}" stroke-width="1"/>${ult.map((p, i) => {
      const hgt = (Math.abs(p[1]) / m) * 54, arriba = p[1] >= 0, ok = arriba === (x.mejor !== "baja");
      return `<rect x="${(i * bw + 1).toFixed(1)}" y="${arriba ? 60 - hgt : 60}" width="${(bw - 3).toFixed(1)}" height="${Math.max(1, hgt).toFixed(1)}" rx="2" fill="${ok ? bueno : malo}" opacity="${i === ult.length - 1 ? 1 : 0.6}"/>`;
    }).join("")}</svg>`;
    return { svg, pie: "Cada barra es un período: arriba de la línea, a favor; abajo, en contra." };
  }
  return null;
}

/**
 * Año por año: el último dato de cada año (para tasas interanuales o sumas de 12 meses es el total del año).
 * Barras con el número arriba, como para mostrarle a alguien.
 */
export function porAnio(x, anios = 6) {
  const porAnioMap = new Map();
  for (const p of x.todos) porAnioMap.set(p[0].slice(0, 4), p);
  const filas = [...porAnioMap.entries()].slice(-anios);
  if (filas.length < 3) return null;
  const vals = filas.map(([, p]) => p[1]), max = Math.max(...vals.map(Math.abs), 0.0001);
  const W = 320, H = 170, bw = W / filas.length, d = x.ind.decimales ?? 1;
  const ultimoAnio = filas.at(-1)[0], ultimaFecha = filas.at(-1)[1][0];
  let svg = `<svg ${NS} class="forma-grande anios" viewBox="0 0 ${W} ${H}">`;
  filas.forEach(([anio, p], i) => {
    const hgt = Math.max(3, (Math.abs(p[1]) / max) * (H - 54));
    let color = css("--neutro");
    if (i > 0 && x.mejor) color = ((p[1] > vals[i - 1]) === (x.mejor === "sube")) ? css("--linea-bueno") : css("--linea-malo");
    const bx = i * bw + 6, y = H - 22 - hgt;
    svg += `<rect x="${bx.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 12).toFixed(1)}" height="${hgt.toFixed(1)}" rx="8" fill="${color}" opacity="${i === filas.length - 1 ? 1 : 0.75}"/>`;
    svg += `<text x="${(bx + (bw - 12) / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" class="t-valor">${esc(numero(p[1], Math.abs(p[1]) >= 100 ? 0 : d))}</text>`;
    svg += `<text x="${(bx + (bw - 12) / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle" class="t-anio">${anio}</text>`;
  });
  svg += "</svg>";
  const mesUlt = Number(ultimaFecha.slice(5, 7));
  return { svg, pie: `Último dato de cada año${mesUlt < 12 && ultimoAnio === ultimaFecha.slice(0, 4) ? ` (${ultimoAnio}: hasta el último dato publicado)` : ""}. Verde si mejoró frente al año anterior, coral si empeoró.` };
}

/** Anillo de los 6 datos principales (chico, para el botón de navegación y la imagen para compartir). */
export function anillo(tonos, { r = 16, grosor = 6, centro = 28 } = {}) {
  const p = (a) => [centro + r * Math.sin(a), centro - r * Math.cos(a)];
  const paso = 360 / Math.max(tonos.length, 1);
  return tonos.map((t, i) => {
    const a0 = (i * paso + 4) * Math.PI / 180, a1 = ((i + 1) * paso - 4) * Math.PI / 180;
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${colorTono(t)}" stroke-width="${grosor}"/>`;
  }).join("");
}
