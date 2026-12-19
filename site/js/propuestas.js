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
    };
  });
  const n = actual.nota;
  const d = {
    nota: n == null ? "—" : numero(n, 1), notaNum: n ?? 0, tonoNota: n == null ? "quieto" : n >= 5.5 ? "bueno" : n <= 4.5 ? "malo" : "neutro",
    gobierno: actual.nombre, otras: notas.slice(0, -1).map((x) => `${x.nombre} ${x.nota == null ? "—" : numero(x.nota, 1)}`).join(" · "),
    pulso: recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
    dias, buenos: g.bueno.length, malos: g.malo.length, seis,
  };
  const bloque = (letra, titulo, sub, html) => `<section class="opcion-mock"><h2><span class="letra">${letra}</span>${titulo}<span>${sub}</span></h2>${html}</section>`;
  document.getElementById("tira").innerHTML =
    bloque("A", "Flotante", "nada encerrado: números y líneas sueltos", opcionA(d)) +
    bloque("B", "Burbujas", "cada dato es una burbuja", opcionB(d)) +
    bloque("C", "Anillo", "la nota al centro, los datos alrededor", opcionC(d));
  // En el celu, cada teléfono ocupa el ancho de la pantalla
  if (innerWidth < 460) document.querySelectorAll(".telefono").forEach((t) => { t.style.zoom = String((innerWidth - 28) / 390); });
}
iniciar();
