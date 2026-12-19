/* Página de prueba: tres inicios sin cajas con los datos reales, para elegir uno. */
import { resumen, todasLasSeries } from "./datos.js";
import { calcularPulso, calcularNotas, textoPulso } from "./pulso.js";
import { clasificar } from "./contadores.js";
import { seisDelInicio } from "./pantallas/inicio.js";
import { entendimiento } from "./tarjetas.js";
import { cambio, numero, recortar, css, prefs } from "./util.js";
import { coloresPorTramo } from "./graficos.js";
import { aplicarTema } from "./pantallas/ajustes.js";
import { icono } from "./iconos.js";
import { senalesRojas } from "./pantallas/alertas.js";

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const svgIcono = (n) => icono(n).outerHTML;

/** Línea de datos en SVG, cada tramo verde (mejoró) o coral (empeoró). Con relleno suave opcional. */
function linea(puntos, mejor, w, h, { grosor = 2, relleno = false } = {}) {
  if (puntos.length < 2) return "";
  const vs = puntos.map((p) => p[1]);
  const min = Math.min(...vs), max = Math.max(...vs), r = max - min || 1;
  const xy = vs.map((v, i) => [(i / (vs.length - 1)) * w, h - 3 - ((v - min) / r) * (h - 6)]);
  const colores = mejor ? coloresPorTramo(vs, mejor, { ventana: Math.max(1, Math.round(vs.length / 10)) }) : vs.slice(1).map(() => css("--neutro"));
  let trazos = "";
  for (let i = 0; i < colores.length;) {
    let j = i;
    while (j + 1 < colores.length && colores[j + 1] === colores[i]) j++;
    const pts = xy.slice(i, j + 2).map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    trazos += `<polyline points="${pts}" fill="none" stroke="${colores[i]}" stroke-width="${grosor}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    i = j + 1;
  }
  // Relleno que se desvanece hacia abajo (sin borde recto visible)
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  const area = relleno ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${css("--neutro")}" stop-opacity=".22"/><stop offset="1" stop-color="${css("--neutro")}" stop-opacity="0"/></linearGradient></defs>`
    + `<polygon points="0,${h} ${xy.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")} ${w},${h}" fill="url(#${id})"/>` : "";
  return `<svg class="sl" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${area}${trazos}</svg>`;
}

function menu(activo = "inicio") {
  const tabs = [["inicio", "Inicio"], ["indicadores", "Datos"], ["alertas", "Alertas"], ["analisis", "Análisis"], ["futuro", "Futuro"]];
  return `<nav class="menu-suelto">${tabs.map(([id, n]) => `<a class="${id === activo ? "activo" : ""}" href="index.html#/${id === "inicio" ? "" : `s/${id}`}">${svgIcono(id)}${id === "alertas" ? '<span class="badge">29</span>' : ""}${n}</a>`).join("")}</nav>`;
}
const tope = () => `<div class="tope"><strong>Argentina</strong><span class="iconos">${svgIcono("buscar")}${svgIcono("novedades")}${svgIcono("ajustes")}</span></div>`;

/* ---------- Opción A: flotante ---------- */
function opcionA(d) {
  return `<div class="telefono a-fondo">${tope()}<div class="a-cuerpo">
    <a class="a-nota" href="index.html#/nota" style="text-decoration:none;color:inherit">
      <span class="grande t-${d.tonoNota}">${d.nota}<small>/10</small></span>
      <span class="lado"><b>Nota en datos</b>${esc(d.gobierno)}<br>${esc(d.otras)}</span></a>
    <a class="a-pulso" href="index.html#/pulso" style="display:block">${linea(d.pulso, "sube", 390, 74, { grosor: 2.4, relleno: true })}
      <span class="etq">pulso del país<b>${esc(d.textoPulso)}</b></span></a>
    <p class="a-frase">En ${d.dias} días <span class="b">↗ ${d.buenos}</span> mejoraron y <span class="m">↘ ${d.malos}</span> empeoraron.</p>
    <div class="a-lista">${d.seis.map((x) => `<a class="a-item" href="index.html#/indicador/${x.id}">
      <span class="n">${esc(x.nombre)}</span>
      <span class="v">${x.valor}<span class="u"> ${esc(x.unidadCorta)}</span></span>
      <span class="c t-${x.tono}">${x.simbolo} ${esc(x.cambio)}</span>${linea(x.puntos, x.mejor, 160, 26)}</a>`).join("")}</div>
  </div>${menu()}</div>`;
}

/* ---------- Opción B: burbujas ---------- */
const LUGARES = [[305, 95, 62], [300, 235, 58], [80, 330, 64], [215, 352, 62], [105, 478, 58], [275, 482, 66]];
function opcionB(d) {
  const nota = `<a class="burbuja-d nota" href="index.html#/nota" style="left:${140 - 105}px;top:${140 - 105}px;width:210px;height:210px;--p:${d.notaNum * 10};--color-nota:${css(d.tonoNota === "malo" ? "--linea-malo" : d.tonoNota === "bueno" ? "--linea-bueno" : "--neutro")};animation-delay:-1s">
    <span class="adentro"><span class="n">NOTA EN DATOS</span><span class="v t-${d.tonoNota}">${d.nota}</span><span class="n">${esc(d.gobierno)}</span></span></a>`;
  const resto = d.seis.map((x, i) => {
    const [cx, cy, r] = LUGARES[i];
    return `<a class="burbuja-d ${x.tono}" href="index.html#/indicador/${x.id}" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px;animation-delay:-${i * 0.9}s">
      <span class="n">${esc(x.nombre)}</span><span class="v" style="font-size:${(r / 62) * 1.55}rem">${x.valor}</span><span class="c t-${x.tono}">${x.simbolo} ${esc(x.cambio)}</span></a>`;
  }).join("");
  return `<div class="telefono">${tope()}<div class="b-campo">${nota}${resto}</div>
    <div class="b-pie"><div class="frase"><span>pulso: <b>${esc(d.textoPulso)}</b></span><span><b class="t-bueno">↗${d.buenos}</b> · <b class="t-malo">↘${d.malos}</b> en ${d.dias} días</span></div>
    ${linea(d.pulso, "sube", 346, 40, { grosor: 2.2, relleno: true })}</div>${menu()}</div>`;
}

/* ---------- Opción C: anillo ---------- */
function opcionC(d) {
  const cx = 195, cy = 180, r = 74, filas = [cy - 118, cy, cy + 118];
  const punto = (ang, rr) => [cx + rr * Math.sin(ang), cy - rr * Math.cos(ang)];
  let gajos = "", lineas = "", etiquetas = "";
  d.seis.forEach((x, i) => {
    const a0 = (i * 60 + 3) * Math.PI / 180, a1 = ((i + 1) * 60 - 3) * Math.PI / 180, med = (i * 60 + 30) * Math.PI / 180;
    const [x0, y0] = punto(a0, r), [x1, y1] = punto(a1, r);
    const color = css(x.tono === "bueno" ? "--linea-bueno" : x.tono === "malo" ? "--linea-malo" : "--neutro");
    gajos += `<a href="index.html#/indicador/${x.id}"><path class="gajo" d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${color}" stroke-width="22" stroke-linecap="butt"/></a>`;
    const [mx, my] = punto(med, r + 16);
    const der = i < 3;
    const ex = der ? 286 : 104, ey = der ? filas[i] : filas[5 - i];
    lineas += `<polyline points="${mx.toFixed(1)},${my.toFixed(1)} ${ex},${ey.toFixed(1)}" fill="none" stroke="${css("--linea").replace(/[\d.]+\)$/, ".35)")}" stroke-width="1" stroke-dasharray="2 3"/>`;
    etiquetas += `<a class="c-etq ${der ? "der" : "izq"}" href="index.html#/indicador/${x.id}" style="top:${ey.toFixed(0)}px">
      <span class="n">${esc(x.nombre)}</span><span class="v">${x.valor}</span><span class="c t-${x.tono}">${x.simbolo} ${esc(x.cambio)}</span></a>`;
  });
  // Pista de fondo del anillo
  const pista = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${css("--superficie-2")}" stroke-width="10"/>`;
  return `<div class="telefono">${tope()}<div class="c-cuerpo">
    <p class="c-titulo">cómo viene el país</p>
    <div class="c-rueda"><svg viewBox="0 0 390 360">${pista}${lineas}${gajos}</svg>
      <a class="c-centro" href="index.html#/nota" style="text-decoration:none;color:inherit"><span class="v t-${d.tonoNota}">${d.nota}</span><small>nota en datos<br>${esc(d.gobierno)}</small></a>
      ${etiquetas}</div>
    <div class="c-balance"><span><b class="t-bueno">↗${d.buenos}</b>mejoraron</span><span><b class="t-malo">↘${d.malos}</b>empeoraron</span><span style="align-self:center">${d.dias} días</span></div>
    <a class="c-pulso" href="index.html#/pulso" style="display:block">${linea(d.pulso, "sube", 390, 92, { grosor: 2.4, relleno: true })}<span class="etq">pulso del país<b>${esc(d.textoPulso)}</b></span></a>
  </div>${menu()}</div>`;
}


/* =====================================================================
   D · MEZCLA: una escena. El anillo es el "hoy", las alertas salen del anillo,
   la línea del país sigue hacia el futuro, y todos los datos viven en una hoja que se sube.
   Cada tipo de dato tiene su propia forma (personas, medidor, ritmo, balanza, porción, línea).
   ===================================================================== */
const colorTono = (t) => css(t === "bueno" ? "--linea-bueno" : t === "malo" ? "--linea-malo" : "--neutro");

/** Qué forma le corresponde a cada dato, según qué mide. */
export function formaDe(x) {
  const fijas = { inflacion_mensual: "ritmo", riesgo_pais: "medidor", brecha: "medidor" };
  if (fijas[x.id]) return fijas[x.id];
  const u = x.unidad.trim();
  if (/^% de (personas|la poblaci|los asalariados)/.test(u)) return "personas";
  if (/^% de la deuda|^% del PBI/.test(u)) return "porcion";
  if (/^(billones de \$ de hoy|miles de millones de US\$)/.test(u) && x.puntos.some((p) => p[1] < 0) || /resultado|saldo|cuenta_corriente/.test(x.id)) return "balanza";
  return "linea";
}

/** Dibujo propio de cada dato (SVG chico, w×h). */
function forma(x, w = 80, h = 30) {
  const tipo = formaDe(x), c = colorTono(x.tono), gris = css("--superficie-2"), vs = x.puntos.map((p) => p[1]);
  if (tipo === "ritmo") { // barras mes a mes: cada barra verde si mejoró frente a la anterior
    const ult = vs.slice(w > 200 ? -24 : -12), max = Math.max(...ult, 0.1), bw = w / ult.length;
    return `<svg class="forma" viewBox="0 0 ${w} ${h}">${ult.map((v, i) => {
      const bh = Math.max(2, (v / max) * (h - 2)), mejoro = i > 0 && ((v < ult[i - 1]) === (x.mejor === "baja"));
      const col = i === 0 ? css("--neutro") : css(mejoro ? "--linea-bueno" : "--linea-malo");
      return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(bw - 2.5).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${col}" opacity="${i === ult.length - 1 ? 1 : 0.5}"/>`;
    }).join("")}</svg>`;
  }
  if (tipo === "medidor") { // velocímetro contra el máximo de los últimos años
    const max = Math.max(...vs, x.valorNum) * 1.05, f = Math.min(1, x.valorNum / max), a = Math.PI * (1 - f);
    const nx = 30 + 20 * Math.cos(a), ny = 28 - 20 * Math.sin(a);
    return `<svg class="forma" viewBox="0 0 60 32" style="width:60px"><path d="M6 28 A24 24 0 0 1 54 28" fill="none" stroke="${gris}" stroke-width="6" stroke-linecap="round" pathLength="100"/>
      <path d="M6 28 A24 24 0 0 1 54 28" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100"/>
      <line x1="30" y1="28" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${css("--tinta")}" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="28" r="2.6" fill="${css("--tinta")}"/></svg>`;
  }
  if (tipo === "personas") { // 10 personas: cuántas de cada 10
    const llenas = x.valorNum / 10;
    return `<svg class="forma" viewBox="0 0 ${w} 22">${Array.from({ length: 10 }, (_, i) => {
      const op = i + 1 <= llenas ? 1 : i < llenas ? 0.45 : 1, col = i < llenas ? c : gris, cx = i * (w / 10) + w / 20;
      return `<g fill="${col}" opacity="${op}"><circle cx="${cx.toFixed(1)}" cy="5" r="3"/><path d="M${(cx - 3.6).toFixed(1)} 21 v-6 a3.6 3.6 0 0 1 7.2 0 v6 z"/></g>`;
    }).join("")}</svg>`;
  }
  if (tipo === "porcion") { // qué parte del total
    const f = Math.min(1, x.valorNum / 100);
    return `<svg class="forma" viewBox="0 0 32 32" style="width:32px"><circle cx="16" cy="16" r="12" fill="none" stroke="${gris}" stroke-width="6"/>
      <circle cx="16" cy="16" r="12" fill="none" stroke="${c}" stroke-width="6" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100" transform="rotate(-90 16 16)"/></svg>`;
  }
  if (tipo === "balanza") { // a favor o en contra, alrededor de cero
    const ult = vs.slice(-12), m = Math.max(...ult.map(Math.abs), Math.abs(x.valorNum), 0.01), mitad = w / 2;
    const largo = (x.valorNum / m) * (mitad - 4), bueno = (x.valorNum > 0) === (x.mejor !== "baja");
    return `<svg class="forma" viewBox="0 0 ${w} 18"><line x1="4" y1="9" x2="${w - 4}" y2="9" stroke="${gris}" stroke-width="6" stroke-linecap="round"/>
      <line x1="${mitad}" y1="9" x2="${(mitad + largo).toFixed(1)}" y2="9" stroke="${css(bueno ? "--linea-bueno" : "--linea-malo")}" stroke-width="6" stroke-linecap="round"/>
      <line x1="${mitad}" y1="1" x2="${mitad}" y2="17" stroke="${css("--tinta-2")}" stroke-width="1.5"/></svg>`;
  }
  return linea(x.puntos, x.mejor, w, h);
}

/** Trazo con tramos verdes/corales dentro de una caja de coordenadas; devuelve el SVG y el último punto. */
function trazo(vs, mejor, x0, x1, y0, y1, grosor = 2.4) {
  const min = Math.min(...vs), max = Math.max(...vs), r = max - min || 1;
  const xy = vs.map((v, i) => [x0 + (i / (vs.length - 1)) * (x1 - x0), y1 - ((v - min) / r) * (y1 - y0)]);
  const colores = coloresPorTramo(vs, mejor, { ventana: Math.max(1, Math.round(vs.length / 10)) });
  let out = "";
  for (let i = 0; i < colores.length;) {
    let j = i; while (j + 1 < colores.length && colores[j + 1] === colores[i]) j++;
    out += `<polyline points="${xy.slice(i, j + 2).map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${colores[i]}" stroke-width="${grosor}" stroke-linejoin="round" stroke-linecap="round"/>`;
    i = j + 1;
  }
  return { svg: out, ultimo: xy.at(-1), xy };
}

function etiquetaD(x, lado, y) {
  return `<a class="d-etq ${lado}" href="index.html#/indicador/${x.id}" style="top:${y}px">
    <span class="d-forma">${forma(x)}</span>
    <span class="n">${esc(x.nombre)}</span>
    <span class="v">${x.valor}<small> ${esc(x.unidadCorta)}</small></span>
    <span class="c t-${x.tono}">${x.simbolo} ${esc(x.cambio)}</span></a>`;
}

function opcionD(d) {
  const cx = 195, cy = 268, r = 56, filas = [cy - 134, cy, cy + 134];
  const punto = (ang, rr) => [cx + rr * Math.sin(ang), cy - rr * Math.cos(ang)];
  let gajos = "", etiquetas = "";
  d.seis.forEach((x, i) => {
    const a0 = (i * 60 + 3) * Math.PI / 180, a1 = ((i + 1) * 60 - 3) * Math.PI / 180;
    const [x0, y0] = punto(a0, r), [x1, y1] = punto(a1, r);
    gajos += `<a href="index.html#/indicador/${x.id}"><path class="gajo" d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${colorTono(x.tono)}" stroke-width="18"/></a>`;
    const der = i < 3;
    etiquetas += etiquetaD(x, der ? "der" : "izq", der ? filas[i] : filas[5 - i]);
  });
  // Alertas: salen del anillo, arriba, como una gota coral que late
  const alerta = `<a class="d-alerta" href="index.html#/s/alertas" style="left:${cx}px;top:${cy - r - 44}px"><b>${d.rojas}</b><span>alertas</span></a>
    <svg class="d-hilo" style="left:${cx - 1}px;top:${cy - r - 22}px" width="2" height="12"><line x1="1" y1="0" x2="1" y2="12" stroke="${css("--malo")}" stroke-width="2" stroke-dasharray="2 2"/></svg>`;
  // Pulso + futuro: la línea del pasado llega a "hoy" y sigue como un abanico de lo posible
  const H = 120, hoyX = 262;
  const t = trazo(d.pulso.map((p) => p[1]), "sube", 14, hoyX, 30, 92);
  const [hx, hy] = t.ultimo;
  const futuro = `<defs><linearGradient id="dfut" x1="0" x2="1"><stop offset="0" stop-color="${css("--pastel")}" stop-opacity=".45"/><stop offset="1" stop-color="${css("--pastel")}" stop-opacity=".04"/></linearGradient></defs>
    <a href="index.html#/s/futuro"><path d="M${hx} ${hy} L390 ${hy - 44} L390 ${hy + 44} Z" fill="url(#dfut)"/>
    <path d="M${hx} ${hy} L390 ${hy - 6}" stroke="${css("--pastel")}" stroke-width="2" stroke-dasharray="3 5" fill="none"/>
    <text x="${hx + 30}" y="${hy - 26}" class="d-fut-txt">futuro ✦</text></a>`;
  const pasado = `<a href="index.html#/pulso"><rect x="0" y="0" width="${hx}" height="${H}" fill="transparent"/>${t.svg}</a>`;
  const hoy = `<circle cx="${hx}" cy="${hy}" r="5" fill="${css("--fondo")}" stroke="${css("--tinta")}" stroke-width="2"/><text x="${hx}" y="${hy + 20}" text-anchor="middle" class="d-hoy">hoy</text>`;
  // Áreas para la hoja de datos
  const areas = d.areas.map((a) => `<a class="d-area" href="index.html#/area/${a.id}"><span class="d-area-forma">${a.mini}</span><span class="n">${esc(a.nombre)}</span>
    <span class="d-prop"><i style="width:${a.pb}%;background:${css("--linea-bueno")}"></i><i style="width:${a.pm}%;background:${css("--linea-malo")}"></i></span><span class="cuenta">${a.n}</span></a>`).join("");
  return `<div class="telefono d-escena">${tope()}
    <p class="d-sobre">cómo viene el país</p>
    <svg class="d-rueda" viewBox="0 0 390 520"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${css("--superficie-2")}" stroke-width="8"/>${gajos}</svg>
    <a class="d-centro" href="index.html#/s/analisis" style="top:${cy}px"><span class="v t-${d.tonoNota}">${d.nota}</span><small>nota · ${esc(d.gobierno)}</small><em>análisis ›</em></a>
    ${alerta}${etiquetas}
    <p class="d-balance" style="top:${cy + 196}px">en ${d.dias} días <b class="t-bueno">↗ ${d.buenos}</b> mejoraron · <b class="t-malo">↘ ${d.malos}</b> empeoraron</p>
    <div class="d-linea" style="top:${cy + 224}px"><span class="d-linea-txt">pulso del país · <b>${esc(d.textoPulso)}</b></span>
      <svg viewBox="0 0 390 ${H}" width="390" height="${H}">${futuro}${pasado}${hoy}</svg></div>
    <div class="d-hoja" onclick="this.classList.toggle('abierta')"><span class="asa"></span>
      <p class="d-hoja-t"><b>Todos los datos</b> <span>${d.total} · ${d.areas.length} áreas</span></p>
      <div class="d-areas">${areas}</div></div>
  </div>`;
}

/* D2: adentro de un dato. La navegación es un botón-anillo (el mismo anillo del inicio, en chico)
   que abre un abanico con las secciones. */
function opcionD2(d) {
  const x = d.inflacion;
  const grande = forma({ ...x, puntos: x.puntos24 }, 340, 120).replace('class="forma"', 'class="forma grande"');
  const mini = d.seis.map((s, i) => {
    const a0 = (i * 60 + 4) * Math.PI / 180, a1 = ((i + 1) * 60 - 4) * Math.PI / 180, rr = 16;
    const p = (a) => [28 + rr * Math.sin(a), 28 - rr * Math.cos(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${rr} ${rr} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${colorTono(s.tono)}" stroke-width="6"/>`;
  }).join("");
  const destinos = [["inicio", "Inicio", "#/"], ["indicadores", "Datos", "#/s/indicadores"], ["alertas", "Alertas", "#/s/alertas"], ["analisis", "Análisis", "#/s/analisis"], ["futuro", "Futuro", "#/s/futuro"]];
  const abanico = destinos.map(([ic, n, h], i) => {
    const ang = (-70 + i * 35) * Math.PI / 180, R = 108;
    return `<a class="d-pet ${ic === "alertas" ? "rojo" : ""}" href="index.html${h}" style="left:${(195 + R * Math.sin(ang)).toFixed(0)}px;top:${(712 - R * Math.cos(ang)).toFixed(0)}px">${svgIcono(ic)}<span>${n}</span>${ic === "alertas" ? `<b>${d.rojas}</b>` : ""}</a>`;
  }).join("");
  return `<div class="telefono d-escena">
    <div class="tope"><span class="d-volver">${svgIcono("volver")} <small>Precios</small></span><span class="iconos">${svgIcono("buscar")}</span></div>
    <div class="d2-cuerpo">
      <p class="d2-nombre">${esc(x.nombre)}</p>
      <p class="d2-valor t-${x.tono}">${x.simbolo}<span>${x.valor}</span><small>%</small></p>
      <p class="d2-frase">${esc(x.frase)}</p>
      <div class="d2-forma">${grande}<p class="d2-pie">cada barra es un mes · <span class="t-bueno">verde</span> si bajó frente al anterior, <span class="t-malo">coral</span> si subió</p></div>
    </div>
    <div class="d-velo"></div>${abanico}
    <button class="d-orbe" type="button" aria-label="Menú"><svg viewBox="0 0 56 56">${mini}</svg></button>
  </div>`;
}

async function iniciar() {
  aplicarTema();
  const r = await resumen();
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const notas = calcularNotas(calculo, visibles, prefs().pesos);
  const actual = notas.at(-1);
  const dias = prefs().diasContador || 30;
  const g = clasificar(visibles, series, dias);
  const { fijos, extra } = seisDelInicio(r);
  const seis = [...fijos, ...extra].map((ind) => {
    const lec = entendimiento(ind);
    const base = ind.frecuencia === "diaria" ? ind.estado.hace_un_anio?.[1] : ind.estado.anterior_valor;
    const c = cambio(ind, base, ind.estado.ultimo_valor);
    return {
      id: ind.id, nombre: ind.nombre.replace(/ \(.*?\)/g, ""), valor: numero(ind.estado.ultimo_valor, ind.decimales ?? 1),
      unidadCorta: ind.unidad.length <= 8 ? ind.unidad : "", tono: lec.tono, simbolo: lec.simbolo,
      cambio: c ? c.texto.replace(/ (billones|miles|millones).*$/, "") : lec.sello, mejor: ind.mejor, puntos: recortar(series[ind.id] || [], 12),
      unidad: ind.unidad, valorNum: ind.estado.ultimo_valor, puntos24: recortar(series[ind.id] || [], 24), frase: lec.fraseCorta,
    };
  });
  // Por área: cuántos mejoraron y empeoraron, y una forma chica del dato más representativo
  const areas = r.areas.map((a) => {
    const inds = visibles.filter((i) => i.area === a.id);
    const tonos = inds.map((i) => entendimiento(i).tono);
    const n = inds.length || 1;
    return { id: a.id, nombre: a.nombre, n: inds.length, pb: (tonos.filter((t) => t === "bueno").length / n) * 100, pm: (tonos.filter((t) => t === "malo").length / n) * 100,
      mini: linea(recortar(series[inds[0]?.id] || [], 24), inds[0]?.mejor, 40, 16) };
  }).filter((a) => a.n);
  const infl = visibles.find((i) => i.id === "inflacion_mensual");
  const lecI = entendimiento(infl);
  const n = actual.nota;
  const d = {
    nota: n == null ? "—" : numero(n, 1), notaNum: n ?? 0, tonoNota: n == null ? "quieto" : n >= 5.5 ? "bueno" : n <= 4.5 ? "malo" : "neutro",
    gobierno: actual.nombre, otras: notas.slice(0, -1).map((x) => `${x.nombre} ${x.nota == null ? "—" : numero(x.nota, 1)}`).join(" · "),
    pulso: recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
    dias, buenos: g.bueno.length, malos: g.malo.length, seis,
    areas, total: visibles.length, rojas: senalesRojas(r).length,
    inflacion: { id: infl.id, nombre: infl.nombre, valor: numero(infl.estado.ultimo_valor, 1), valorNum: infl.estado.ultimo_valor, unidad: infl.unidad, mejor: infl.mejor,
      tono: lecI.tono, simbolo: lecI.simbolo, frase: lecI.fraseCorta, puntos: recortar(series[infl.id], 24), puntos24: recortar(series[infl.id], 24) },
  };
  const bloque = (letra, titulo, sub, html) => `<section class="opcion-mock"><h2><span class="letra">${letra}</span>${titulo}<span>${sub}</span></h2>${html}</section>`;
  document.getElementById("tira").innerHTML =
    bloque("D", "Mezcla", "el inicio como una escena", opcionD(d)) +
    bloque("D", "Adentro de un dato", "el menú es el anillo en chico", opcionD2(d)) +
    bloque("A", "Flotante", "nada encerrado: números y líneas sueltos", opcionA(d)) +
    bloque("B", "Burbujas", "cada dato es una burbuja", opcionB(d)) +
    bloque("C", "Anillo", "la nota al centro, los datos alrededor", opcionC(d));
  // En el celu, cada teléfono ocupa el ancho de la pantalla
  if (innerWidth < 460) document.querySelectorAll(".telefono").forEach((t) => { t.style.zoom = String((innerWidth - 28) / 390); });
}
iniciar();
