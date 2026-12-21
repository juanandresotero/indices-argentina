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
    if (ind.frecuencia === "diaria") { // cuánto se movió en 7 días
      const puntos = series[ind.id] || [], ref = referenciaDias(puntos, 7);
      if (!ref || puntos.length < 2) continue;
      const l = lectura(ind, ref[1], e.ultimo_valor, "en 7 días");
      noticias.push({ ind, tipo: "diario", tono: l.tono, simbolo: l.simbolo, titular: `${sinParentesis(ind.nombre)}: ${valor}`, bajada: l.fraseCorta,
        cuando: `al ${dia(e.ultima_fecha)}`, puntaje: peso(ind) * (l.tono === "quieto" ? 0.2 : 0.4 + Math.min(1.5, tamano(ind, ref[1], e.ultimo_valor))) });
      continue;
    }
    const s = salio(ind);
    if (!s || s.fecha < desde || s.fecha > hoy) continue;
    // los que cambian con la época del año (desempleo, pobreza) se comparan con el mismo período del año anterior
    const l = ind.estacional && e.hace_un_anio ? lectura(ind, e.hace_un_anio[1], e.ultimo_valor, "frente a un año antes") : lectura(ind, e.anterior_valor, e.ultimo_valor, "frente al dato anterior");
    noticias.push({ ind, tipo: "nuevo", tono: l.tono, simbolo: l.simbolo, titular: `${sinParentesis(ind.nombre)} de ${periodo(e.ultima_fecha, ind.frecuencia)}: ${valor}`, bajada: l.fraseCorta,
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

const noticia = (n, clase = "") => el("a", { class: `sem-noticia ${n.tono} ${clase}`, href: `#/indicador/${n.ind.id}` },
  el("span", { class: "sem-flecha", text: n.simbolo, "aria-hidden": "true" }),
  el("span", { class: "sem-cuerpo" }, el("b", { text: n.titular }), el("span", { class: "sem-bajada", text: n.bajada }),
    el("span", { class: "sem-cuando", text: n.cuando + (n.nuevo ? " · nuevo para vos" : "") })));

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
  const series = await todasLasSeries(visibles.filter((i) => i.frecuencia === "diaria"));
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
  const [tapa, ...resto] = conNovedad, nuevos = resto.filter((n) => n.tipo === "nuevo"), diarios = resto.filter((n) => n.tipo === "diario");
  const seccion = (titulo, ...hijos) => el("section", { class: "sem-seccion" }, el("h3", { text: titulo }), ...hijos.filter(Boolean));
  poner(contenedor, el("article", { class: "semana" },
    el("header", { class: "sem-cabecera" },
      el("span", { class: "sem-marca", text: "Veleta · el diario de los datos" }),
      el("h2", { text: "La semana" }),
      el("span", { class: "sem-fecha", text: `del ${dia(sumarDias(hoy, -7))} al ${dia(hoy)} de ${hoy.slice(0, 4)}` })),
    el("p", { class: "sem-resumen", text: resumen }),
    aclaracionFiscal(noticias, r),
    el("a", { class: "sem-vuelo", href: "#/noticiero" }, "✈ ", el("b", { text: "Noticiero Veleta" }), " · la semana, el mes y el año, contados en un minuto"),
    tapa && noticia(tapa, "tapa"),
    nuevos.length || iguales.length ? seccion("Salió esta semana", ...nuevos.map((n) => noticia(n)),
      iguales.length ? el("p", { class: "sem-iguales", text: `También ${iguales.length === 1 ? "salió" : "salieron"}, casi sin cambios: ${iguales.map((n) => sinParentesis(n.ind.nombre).toLowerCase()).join(", ")}.` }) : null) : null,
    diarios.length ? seccion("Día a día, en 7 días", ...diarios.map((n) => noticia(n))) : null,
    records.length ? seccion("Récords", ...records.map((d) => el("a", { class: `sem-record ${d.tono}`, href: `#/indicador/${d.indicador}`, text: d.texto }))) : null,
    vienen.length ? seccion("Lo que viene", ...vienen.slice(0, 6).map((i) => el("a", { class: "sem-viene", href: `#/indicador/${i.id}` },
      el("b", { text: sinParentesis(i.nombre) }), el("span", { text: ` · se espera cerca del ${dia(i.estado.proximo_dato)}` }))),
      vienen.length > 6 ? el("p", { class: "sem-iguales", text: `Y ${vienen.length - 6} datos más en los próximos 7 días.` }) : null) : null,
    el("p", { class: "sem-pie", text: "≈ = fecha estimada (la app anota la fecha exacta de cada dato desde que lo ve salir). Tocá una noticia para ver su historia." })));
  marcarVisto(r);
}
