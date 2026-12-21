/* "La semana": el diario de la app. Qué pasó en los últimos 7 días con los datos, de más a menos protagonista:
   - los que salieron esta semana (con la fecha real que anota el proceso diario; si no la hay, una estimada, marcada con ≈),
   - cómo se movieron en 7 días los que cambian todos los días (dólar, riesgo país, reservas…),
   - qué récords quedaron, y qué datos se esperan para los próximos días.
   Se abre con la campanita de arriba (que también avisa con un número si hay datos nuevos desde la última visita). */
import { el, lectura, referenciaDias, numero, periodo, poner, MESES, cuandoSalio } from "../util.js";
import { todasLasSeries } from "../datos.js";
import { indicadoresDelClima } from "../clima.js";
import { GUIAS } from "../pulso.js";
import { novedades, marcarVisto } from "./ajustes.js";
import { vineta } from "../vinetas.js";
import { semanaDelAnio } from "../salud.js";
import { PAIS } from "../pais.js";

const dia = (f) => { const [, m, d] = f.split("-").map(Number); return `${d} ${MESES[m - 1]}`; };
const sumarDias = (f, n) => { const d = new Date(`${f}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const sinParentesis = (t) => t.replace(/ \(.*?\)/g, "");
/** La unidad, corta, para un titular ("8,3%", "50.251 millones de US$"; los índices van sin unidad). */
const unidadCorta = (u) => (/^%/.test(u) ? "%" : /^(índice|Gini)/i.test(u) ? "" : ` ${u}`);

export const salio = cuandoSalio;

/** Arma las noticias de la semana que termina en `hoy` (AAAA-MM-DD). Devuelve { noticias, vienen, records }. */
export function noticiasDeLaSemana(r, series, hoy) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion), desde = sumarDias(hoy, -7);
  // Protagonismo: los que definen el clima y el pulso pesan más; y pesa cuánto se movió el dato
  const importantes = [...indicadoresDelClima(), ...GUIAS, ...(r.favoritos || [])];
  const peso = (ind) => { const n = importantes.indexOf(ind.id); return n < 0 ? 1 : 3 - Math.min(1.5, n / 8); };
  const tamano = (ind, a, b) => (a == null || b == null ? 0 : ind.unidad.trim().startsWith("%") ? Math.abs(b - a) / 2 : a !== 0 ? Math.abs((b - a) / a) * 10 : 0);
  const noticias = [];
  for (const ind of visibles) {
    const e = ind.estado;
    if (e.ultimo_valor == null) continue;
    const valor = `${numero(e.ultimo_valor, ind.decimales ?? 1)}${unidadCorta(ind.unidad)}`;
    // Por separado, para el diario: el nombre, el número y su unidad (la unidad va más chica abajo del número)
    const partes = { nombre: sinParentesis(ind.nombre), num: `${numero(e.ultimo_valor, ind.decimales ?? 1)}${unidadCorta(ind.unidad) === "%" ? "%" : ""}`,
      uni: unidadCorta(ind.unidad) === "%" ? "" : unidadCorta(ind.unidad).trim() };
    if (ind.frecuencia === "diaria") { // cuánto se movió en 7 días
      const puntos = series[ind.id] || [], ref = referenciaDias(puntos, 7);
      if (!ref || puntos.length < 2) continue;
      const l = lectura(ind, ref[1], e.ultimo_valor, "en 7 días");
      noticias.push({ ...partes, sube: l.direccion === "sube", ind, tipo: "diario", tono: l.tono, simbolo: l.simbolo, titular: `${sinParentesis(ind.nombre)}: ${valor}`, bajada: l.fraseCorta,
        cuando: `al ${dia(e.ultima_fecha)}`, puntaje: peso(ind) * (l.tono === "quieto" ? 0.2 : 0.4 + Math.min(1.5, tamano(ind, ref[1], e.ultimo_valor))) });
      continue;
    }
    const s = salio(ind);
    if (!s || s.fecha < desde || s.fecha > hoy) continue;
    // los que cambian con la época del año (desempleo, pobreza) se comparan con el mismo período del año anterior
    const l = ind.estacional && e.hace_un_anio ? lectura(ind, e.hace_un_anio[1], e.ultimo_valor, "frente a un año antes") : lectura(ind, e.anterior_valor, e.ultimo_valor, "frente al dato anterior");
    noticias.push({ ...partes, per: periodo(e.ultima_fecha, ind.frecuencia), sube: l.direccion === "sube", ind, tipo: "nuevo", tono: l.tono, simbolo: l.simbolo, titular: `${sinParentesis(ind.nombre)} de ${periodo(e.ultima_fecha, ind.frecuencia)}: ${valor}`, bajada: l.fraseCorta,
      cuando: `salió ${s.real ? "el" : "≈"} ${dia(s.fecha)}`, puntaje: peso(ind) * (l.tono === "quieto" ? 0.5 : 1 + Math.min(1.5, tamano(ind, e.anterior_valor, e.ultimo_valor))) });
  }
  noticias.sort((a, b) => b.puntaje - a.puntaje);
  // Lo que viene: datos que se esperan en los próximos 7 días
  const vienen = visibles.filter((i) => i.estado.proximo_dato && i.estado.proximo_dato >= hoy && i.estado.proximo_dato <= sumarDias(hoy, 7))
    .sort((a, b) => a.estado.proximo_dato.localeCompare(b.estado.proximo_dato));
  // Récords: solo los de los datos que fueron noticia esta semana
  const enNoticias = new Set(noticias.map((n) => n.ind.id));
  const records = (r.destacados || []).filter((d) => d.tipo === "extremo" && enNoticias.has(d.indicador));
  return { noticias, vienen, records };
}

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const COLOR = { bueno: "#1a6e42", malo: "#c4553b", neutro: "#8a8f98", quieto: "#8a8f98" };
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** Una línea chiquita con los últimos datos de la serie (el último punto, del color de la noticia). */
function linea(puntos, tono, ancho = 92, alto = 30) {
  const p = (puntos || []).slice(-24);
  if (p.length < 3) return null;
  const vs = p.map((q) => q[1]), lo = Math.min(...vs), hi = Math.max(...vs), r = hi - lo || 1;
  const X = (i) => 2 + (i / (p.length - 1)) * (ancho - 6), Y = (v) => alto - 3 - ((v - lo) / r) * (alto - 7);
  const svg = el("span", { class: "sem-linea", "aria-hidden": "true" });
  svg.innerHTML = `<svg ${NS} viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}"><path d="${p.map((q, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join(" ")}"
    fill="none" stroke="#8a7d6c" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(p.length - 1).toFixed(1)}" cy="${Y(vs.at(-1)).toFixed(1)}" r="3.2" fill="${COLOR[tono]}"/></svg>`;
  return svg;
}

/** El número, grande y del color de la noticia, con la unidad chica abajo. */
const cifra = (n) => el("span", { class: "sem-cifra", style: `color:${COLOR[n.tono]}` }, el("b", { text: n.num }), n.uni ? el("small", { text: n.uni }) : null);

/** Una fila del diario: la flecha, el dato con su período, el número a la derecha y abajo qué significa. */
const noticia = (n) => el("a", { class: `sem-noticia ${n.tono}`, href: `#/indicador/${n.ind.id}` },
  el("span", { class: "sem-flecha", text: n.simbolo, "aria-hidden": "true" }),
  el("span", { class: "sem-cuerpo" },
    el("span", { class: "sem-fila" }, el("span", { class: "sem-nombre" }, el("b", { text: n.nombre }), n.per ? el("small", { text: n.per }) : null), cifra(n)),
    el("span", { class: "sem-bajada", text: n.bajada }),
    el("span", { class: "sem-cuando", text: n.cuando + (n.nuevo ? " · nuevo para vos" : "") })));

/** La noticia de tapa: el dibujo del dato, el titular grande y la línea de su historia. */
const tapa = (n, puntos) => el("a", { class: `sem-tapa ${n.tono}`, href: `#/indicador/${n.ind.id}` },
  el("span", { class: "sem-tapa-dibujo", "aria-hidden": "true" }, (() => { const d = el("span"); d.innerHTML = vineta(n.ind, n.sube, n.tono); return d; })()),
  el("span", { class: "sem-tapa-texto" },
    el("span", { class: "sem-volanta", text: "La noticia de la semana" }),
    el("span", { class: "sem-tapa-titulo" }, n.nombre, n.per ? el("small", { text: ` de ${n.per}` }) : null),
    el("span", { class: "sem-tapa-fila" }, cifra(n), linea(puntos, n.tono, 120, 40)),
    el("span", { class: "sem-bajada", text: n.bajada }),
    el("span", { class: "sem-cuando", text: n.cuando })));

/** Un dato del mercado (los que cambian todos los días), en una tarjetita. */
const ficha = (n, puntos) => el("a", { class: `sem-ficha ${n.tono}`, href: `#/indicador/${n.ind.id}` },
  el("span", { class: "sem-ficha-nombre", text: n.nombre }), cifra(n),
  el("span", { class: "sem-ficha-cambio" }, el("i", { text: n.simbolo }), n.bajada.split(". ")[0].replace(/ en 7 días$/, "")),
  linea(puntos, n.tono, 120, 26));

/** La balanza de la semana: cuántos datos mejoraron, cuántos empeoraron y cuántos quedaron iguales. */
function balanza(buenas, malas, iguales, texto) {
  const total = buenas + malas + iguales || 1, ancho = (k) => `${(k / total) * 100}%`;
  return el("div", { class: "sem-balanza" },
    el("div", { class: "sem-barra", role: "img", "aria-label": texto },
      buenas ? el("i", { class: "bueno", style: `width:${ancho(buenas)}` }) : null, iguales ? el("i", { class: "igual", style: `width:${ancho(iguales)}` }) : null,
      malas ? el("i", { class: "malo", style: `width:${ancho(malas)}` }) : null),
    el("div", { class: "sem-balanza-rotulos" }, el("span", { class: "bueno", text: `↗ ${buenas} mejoraron` }), iguales ? el("span", { text: `${iguales} ${iguales === 1 ? "igual" : "iguales"}` }) : null,
      el("span", { class: "malo", text: `${malas} empeoraron ↘` })),
    el("p", { class: "sem-resumen", text: texto }));
}

/** Lo que viene, como hojas de almanaque. */
const almanaque = (i) => {
  const f = new Date(`${i.estado.proximo_dato}T12:00:00`);
  return el("a", { class: "sem-hoja", href: `#/indicador/${i.id}` },
    el("span", { class: "sem-hoja-mes", text: MESES[f.getMonth()] }), el("b", { text: String(f.getDate()) }), el("span", { class: "sem-hoja-dia", text: DIAS[f.getDay()] }),
    el("span", { class: "sem-hoja-dato", text: sinParentesis(i.nombre) + (i.estado.proximo_oficial ? "" : " ≈") }));
};

/** La veleta del nombre del diario. */
function veleta() {
  const v = el("span", { class: "sem-veleta", "aria-hidden": "true" });
  v.innerHTML = `<svg ${NS} viewBox="0 0 60 40" width="54" height="36"><path d="M30 14 V38 M22 38 h16" stroke="#2b2620" stroke-width="2.4" stroke-linecap="round"/>
    <g class="sem-veleta-flecha"><path d="M10 12 H48" stroke="#2b2620" stroke-width="2.6" stroke-linecap="round"/><path d="M48 5 L58 12 L48 19 Z" fill="#2b2620"/>
    <path d="M10 12 L4 6 M10 12 L4 18 M15 12 L9 6 M15 12 L9 18" stroke="#2b2620" stroke-width="2" stroke-linecap="round"/></g><circle cx="30" cy="12" r="3" fill="#b8862b"/></svg>`;
  return v;
}

/** Si salieron el resultado primario y el total y van para lados distintos, se aclara que no se contradicen:
    total = primario − intereses (los intereses explican la diferencia). */
function aclaracionFiscal(noticias, r) {
  const n = (id) => noticias.find((x) => x.ind.id === id), prim = n("resultado_primario"), tot = n("resultado_financiero");
  if (!prim || !tot || prim.tono === tot.tono || prim.tono === "quieto" || tot.tono === "quieto") return null;
  const int = r.indicadores.find((i) => i.id === "intereses_deuda")?.estado;
  const subieron = int?.ultimo_valor != null && int.anterior_valor != null && int.ultimo_valor > int.anterior_valor;
  return el("p", { class: "sem-aclaracion" }, el("b", { text: "¿Se contradicen los dos resultados fiscales? " }),
    `No. El total es el primario menos los intereses de la deuda${subieron ? ", y los intereses subieron más de lo que mejoró el primario" : ""}: por eso uno ${prim.tono === "bueno" ? "mejora" : "empeora"} y el otro ${tot.tono === "bueno" ? "mejora" : "empeora"}.`);
}

export async function pantallaSemana(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const generado = new Date(r.generado), hoy = Number.isNaN(generado.getTime()) ? new Date().toISOString().slice(0, 10)
    : `${generado.getFullYear()}-${String(generado.getMonth() + 1).padStart(2, "0")}-${String(generado.getDate()).padStart(2, "0")}`;
  const { noticias, vienen, records } = noticiasDeLaSemana(r, series, hoy);
  const sinVer = new Set(novedades(r).map((i) => i.id));
  for (const n of noticias) n.nuevo = n.tipo === "nuevo" && sinVer.has(n.ind.id);
  const buenas = noticias.filter((n) => n.tono === "bueno").length, malas = noticias.filter((n) => n.tono === "malo").length;
  const resumen = !noticias.length ? "Semana tranquila: no hubo movimientos para contar."
    : buenas > malas ? `Semana con más buenas que malas: ${buenas} mejoraron y ${malas} empeoraron.`
      : malas > buenas ? `Semana con más malas que buenas: ${malas} empeoraron y ${buenas} mejoraron.` : `Semana pareja: ${buenas} mejoraron y ${malas} empeoraron.`;
  // Los que salieron prácticamente iguales no son noticia: se cuentan en un renglón
  const conNovedad = noticias.filter((n) => n.tono !== "quieto"), iguales = noticias.filter((n) => n.tono === "quieto" && n.tipo === "nuevo");
  const [principal, ...resto] = conNovedad, nuevos = resto.filter((n) => n.tipo === "nuevo"), diarios = resto.filter((n) => n.tipo === "diario");
  const seccion = (titulo, clase, ...hijos) => el("section", { class: `sem-seccion ${clase || ""}` }, el("h3", { text: titulo }), ...hijos.filter(Boolean));
  const desde = sumarDias(hoy, -7), [a, m, d] = hoy.split("-").map(Number);
  poner(contenedor, el("article", { class: "semana" },
    el("header", { class: "sem-cabecera" },
      el("span", { class: "sem-marca", text: "Veleta · el diario de los datos" }),
      el("h2", {}, veleta(), "La semana"),
      el("span", { class: "sem-fecha" }, el("span", { text: `Edición ${semanaDelAnio(new Date(`${hoy}T12:00:00`)).numero}` }),
        el("span", { text: desde.slice(0, 7) === hoy.slice(0, 7) ? `${Number(desde.slice(8))} al ${d} de ${MESES_LARGOS[m - 1]}` : `${dia(desde)} al ${dia(hoy)}` }),
        el("span", { text: `${PAIS.nombre} · ${a}` }))),
    balanza(buenas, malas, iguales.length, resumen),
    aclaracionFiscal(noticias, r),
    principal && tapa(principal, series[principal.ind.id]),
    el("a", { class: "sem-tele", href: "#/noticiero" }, el("span", { class: "sem-tele-play", text: "▶", "aria-hidden": "true" }),
      el("span", {}, el("b", { text: "Noticiero Veleta" }), el("small", { text: "La semana, el mes y el año, contados en un minuto" }))),
    nuevos.length || iguales.length ? seccion("Salió esta semana", "", ...nuevos.map((n) => noticia(n)),
      iguales.length ? el("p", { class: "sem-iguales", text: `También ${iguales.length === 1 ? "salió" : "salieron"}, casi sin cambios: ${iguales.map((n) => n.nombre.toLowerCase()).join(", ")}.` }) : null) : null,
    diarios.length ? seccion("El mercado, en 7 días", "sem-mercado", el("div", { class: "sem-fichas" }, diarios.map((n) => ficha(n, (series[n.ind.id] || []).slice(-60))))) : null,
    records.length ? seccion("Récords", "", ...records.map((x) => el("a", { class: `sem-record ${x.tono}`, href: `#/indicador/${x.indicador}` },
      el("i", { text: x.tono === "bueno" ? "★" : x.tono === "malo" ? "▼" : "•", "aria-hidden": "true" }), el("span", { text: x.texto })))) : null,
    vienen.length ? seccion("Lo que viene", "", el("div", { class: "sem-almanaque" }, vienen.slice(0, 6).map(almanaque)),
      vienen.length > 6 ? el("p", { class: "sem-iguales", text: vienen.length === 7 ? "Y 1 dato más en los próximos 7 días." : `Y ${vienen.length - 6} datos más en los próximos 7 días.` }) : null) : null,
    el("p", { class: "sem-pie", text: "≈ = fecha estimada (la app anota la fecha exacta de cada dato desde que lo ve salir). Tocá una noticia para ver su historia." })));
  marcarVisto(r);
}
