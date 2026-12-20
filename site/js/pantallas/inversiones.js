/* Para pensar inversiones: los instrumentos que hay en Argentina (del Estado primero), qué indicadores mirar
   para cada uno, cuatro escenarios con cuentas a la vista y referentes para escuchar.
   NO son recomendaciones: son datos ordenados para pensar. */
import { PAIS, esArgentina } from "../pais.js";
import { el, numero, poner } from "../util.js";
import { json } from "../datos.js";
import { tarjeta } from "../tarjetas.js";
import { icono } from "../iconos.js";

export const cargarInstrumentos = () => json("instrumentos.json");

const AVISO = "Esto no es una recomendación de inversión: no soy asesor financiero. Son datos públicos ordenados para pensar. Antes de invertir, consultá a un asesor matriculado (CNV) y mirá varias fuentes.";

/* ---------- Escenarios ---------- */
/**
 * Supuestos de los cuatro escenarios a 12 meses, armados con datos de la app.
 * "Realista" = lo que esperan hoy los economistas (inflación) y el mercado (riesgo país, tasa).
 * Los otros mueven esos supuestos para arriba o para abajo. No son pronósticos propios.
 */
export function supuestos(r) {
  const v = (id) => r.indicadores.find((i) => i.id === id)?.estado?.ultimo_valor;
  const inf = v("inflacion_esperada"), rp = v("riesgo_pais"), tasa = v("tasa_plazo_fijo");
  if (inf == null || rp == null || tasa == null) return null;
  const base = { inf, rp, tasa };
  return {
    base,
    escenarios: [
      { id: "muy", nombre: "Muy positivo", tono: "bueno", inf: inf * 0.6, rp: rp * 0.55, dolar: inf * 0.6 * 0.7, texto: "La inflación baja mucho más de lo esperado, el riesgo país cae fuerte y el dólar sube menos que los precios." },
      { id: "pos", nombre: "Positivo", tono: "bueno", inf: inf * 0.8, rp: rp * 0.8, dolar: inf * 0.8 * 0.9, texto: "Las cosas salen algo mejor que lo esperado." },
      { id: "real", nombre: "Realista", tono: "neutro", inf, rp, dolar: inf, texto: "Pasa lo que hoy esperan los economistas (inflación) y el mercado (riesgo país); el dólar acompaña a los precios." },
      { id: "pes", nombre: "Pesimista", tono: "malo", inf: inf * 1.7, rp: rp * 1.7, dolar: inf * 1.7 * 1.5, texto: "Vuelve a subir la inflación, el riesgo país se dispara y el dólar salta más que los precios." },
    ],
  };
}

const real = (nominal, inf) => ((1 + nominal / 100) / (1 + inf / 100) - 1) * 100;
const DURACION = 4; // años: un bono en dólares de plazo medio (los cortos se mueven menos, los largos más)
const TASA_EEUU = 4; // % anual aproximado de los bonos del Tesoro de EE.UU.

/** Resultado aproximado a 12 meses de un tipo de instrumento en un escenario. Devuelve { linea, sub, tono } o null. */
function resultado(tipo, e, base, inst) {
  const spread = inst.tasa_real_supuesta ?? 1;
  switch (tipo) {
    case "tasa_fija_pesos": {
      const r = real(base.tasa, e.inf);
      return { linea: `${r >= 0 ? "+" : ""}${numero(r, 1)}% real`, sub: `cobra ${numero(base.tasa, 1)}% con ${numero(e.inf, 0)}% de inflación`, tono: r >= 0 ? "bueno" : "malo" };
    }
    case "cer":
      return { linea: `+${numero(spread, 1)}% real`, sub: `sigue a la inflación (${numero(e.inf, 0)}%) + ${numero(spread, 1)} puntos`, tono: "bueno" };
    case "dolar": {
      const r = real(e.dolar, e.inf);
      return { linea: `${r >= 0 ? "+" : ""}${numero(r, 1)}% real`, sub: `dólar +${numero(e.dolar, 0)}% contra precios +${numero(e.inf, 0)}%`, tono: r >= 0 ? "bueno" : "malo" };
    }
    case "bonos_usd": {
      const rinde = TASA_EEUU + base.rp / 100, precio = -DURACION * (e.rp - base.rp) / 100, total = rinde + precio;
      return { linea: `${total >= 0 ? "+" : ""}${numero(total, 1)}% en US$`, sub: `riesgo país ${numero(base.rp, 0)} → ${numero(e.rp, 0)}`, tono: total >= 0 ? "bueno" : "malo" };
    }
    case "ons": {
      const rinde = inst.tasa_usd_supuesta ?? 7, precio = -2.5 * (e.rp - base.rp) / 100 * 0.5, total = rinde + precio;
      return { linea: `${total >= 0 ? "+" : ""}${numero(total, 1)}% en US$`, sub: `cupón ~${numero(rinde, 0)}%; el riesgo país pesa menos que en bonos del Estado`, tono: total >= 0 ? "bueno" : "malo" };
    }
    case "acciones": {
      const texto = { muy: "suelen subir fuerte", pos: "suelen subir", real: "sin dirección clara", pes: "suelen caer fuerte" }[e.id];
      return { linea: texto, sub: "muy volátiles: no hay cuenta simple", tono: e.tono };
    }
    case "cedears": {
      const r = real(e.dolar, e.inf);
      return { linea: `dólar ${r >= 0 ? "+" : ""}${numero(r, 1)}% real`, sub: "más lo que hagan las acciones de afuera (no depende de Argentina)", tono: r >= 0 ? "bueno" : "malo" };
    }
    default: return null;
  }
}

function escenariosDe(inst, s) {
  if (!s || !inst.tipo || inst.tipo === "ninguno") return null;
  const filas = s.escenarios.map((e) => {
    const res = resultado(inst.tipo, e, s.base, inst);
    if (!res) return null;
    return el("div", { class: `esc ${e.tono}` },
      el("span", { class: "esc-nombre", text: e.nombre }),
      el("span", { class: `esc-valor t-${res.tono}`, text: res.linea }),
      el("span", { class: "esc-sub", text: res.sub }));
  }).filter(Boolean);
  if (!filas.length) return null;
  return el("section", { class: "bloque" }, el("h2", { text: "Qué podría pasar en 12 meses" }),
    el("div", { class: "escenarios" }, filas),
    el("details", { class: "mas" }, el("summary", { text: "De dónde salen estas cuentas" }),
      el("ul", { class: "lista-pensar" },
        s.escenarios.map((e) => el("li", {}, el("strong", { text: `${e.nombre}: ` }), `${e.texto} Inflación ${numero(e.inf, 0)}%, riesgo país ${numero(e.rp, 0)}, dólar +${numero(e.dolar, 0)}%.`)),
        el("li", { text: `Base de hoy: inflación esperada ${numero(s.base.inf, 1)}% (encuesta del Banco Central a economistas), riesgo país ${numero(s.base.rp, 0)}, tasa de plazo fijo ${numero(s.base.tasa, 1)}% anual.` }),
        inst.tipo === "bonos_usd" ? el("li", { text: `Bonos en dólares: rendimiento ≈ tasa de EE.UU. (~${TASA_EEUU}%) + riesgo país/100; el precio cambia ≈ −${DURACION} × la variación del riesgo país/100 (bono de plazo medio). Los bonos cortos se mueven menos y los largos, más.` }) : null,
        inst.tipo === "cer" ? el("li", { text: `Se supone una tasa real de ${numero(inst.tasa_real_supuesta ?? 1, 1)}% por encima de la inflación; mirá la que paga hoy cada bono o banco.` }) : null),
      el("p", { class: "nota", text: "Son ejercicios de “qué pasaría si”, no pronósticos. No incluyen comisiones ni impuestos." })));
}

/* ---------- Pantallas ---------- */
const GRUPOS = [["estado", "Del Estado (Tesoro y Banco Central)"], ["bancos", "En los bancos"], ["mercado", "En el mercado (empresas)"], ["dolar", "Dólar"]];

export async function pantallaInversiones(contenedor, r) {
  if (!esArgentina) { poner(contenedor, el("p", { class: "vacio", text: `Por ahora esta sección tiene solo instrumentos argentinos. Para ${PAIS.nombre} todavía no está armada.` })); return; }
  const datos = await cargarInstrumentos();
  poner(contenedor, el("p", { class: "aviso fijo", text: AVISO }));
  if (!datos) { poner(contenedor, el("p", { class: "vacio", text: "No se pudo cargar la lista de instrumentos." })); return; }
  for (const [g, titulo] of GRUPOS) {
    const lista = datos.instrumentos.filter((i) => i.grupo === g);
    if (!lista.length) continue;
    poner(contenedor, el("section", { class: "grupo" }, el("h2", { class: "g-titulo", text: titulo }),
      el("div", { class: "lista-menu" }, lista.map((i) => el("a", { class: "fila-menu", href: `#/inversion/${i.id}` },
        el("span", { class: "fm-icono" }, icono(i.icono || "inversiones")),
        el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: i.nombre }), el("span", { class: "fm-sub", text: i.corto })),
        el("span", { class: "fm-chevron" }, icono("chevron")))))));
  }
  poner(contenedor, seccionReferentes(datos, null),
    el("p", { class: "nota", text: `Información revisada el ${datos.revisado}. Las condiciones de cada instrumento cambian: confirmá en la fuente oficial antes de decidir.` }));
}

export async function pantallaInstrumento(contenedor, r, id) {
  const datos = await cargarInstrumentos();
  const inst = datos?.instrumentos.find((i) => i.id === id);
  if (!inst) { poner(contenedor, el("p", { class: "vacio", text: "No encontré ese instrumento." })); return; }
  document.getElementById("titulo").textContent = inst.nombre;
  const s = supuestos(r);
  const dato = (titulo, texto) => texto ? el("p", {}, el("strong", { text: `${titulo}. ` }), texto) : null;
  const indicadores = (inst.indicadores || []).map((iid) => r.indicadores.find((i) => i.id === iid)).filter(Boolean);
  poner(contenedor,
    el("p", { class: "frase-grande", text: inst.que_es }),
    el("section", { class: "bloque" }, el("h2", { text: "Cómo funciona" }),
      dato("Quién lo emite", inst.emisor), dato("Moneda", inst.moneda), dato("Plazo", inst.plazo), dato("Cómo paga", inst.como_paga),
      dato("Mínimo", inst.minimo), dato("Dónde se compra", inst.donde), dato("Riesgos", inst.riesgos),
      inst.fuente ? el("p", { class: "fuente" }, el("a", { href: inst.fuente, target: "_blank", rel: "noopener", text: "Información oficial ↗" })) : null),
    indicadores.length ? el("section", { class: "bloque" }, el("h2", { text: "Qué mirar para entender qué le puede pasar" }),
      inst.por_que ? el("p", { class: "desc", text: inst.por_que }) : null,
      el("div", { class: "lista-menu renglones" }, indicadores.map((i) => tarjeta(i)))) : null,
    escenariosDe(inst, s),
    seccionReferentes(datos, inst.area),
    el("p", { class: "aviso fijo", text: AVISO }));
}

function seccionReferentes(datos, area) {
  const areas = area ? [area] : Object.keys(datos.referentes || {});
  const bloques = areas.map((a) => {
    const gente = (datos.referentes?.[a] || []).slice(0, 5);
    if (!gente.length) return null;
    return el("div", { class: "ref-area" }, el("h3", { text: datos.areas_referentes?.[a] || a }),
      el("ul", { class: "referentes" }, gente.map((p) => el("li", {},
        el("strong", { text: p.nombre }), p.afiliacion ? el("span", { class: "sub", text: ` · ${p.afiliacion}` }) : null,
        p.mirada ? el("span", { class: "ref-mirada", text: p.mirada }) : null,
        p.url ? el("a", { href: p.url, target: "_blank", rel: "noopener", text: p.donde || "escuchar / leer ↗" }) : p.donde ? el("span", { class: "sub", text: p.donde }) : null))));
  }).filter(Boolean);
  if (!bloques.length) return null;
  return el("section", { class: "bloque" }, el("h2", { text: area ? "A quién escuchar sobre esto" : "A quién escuchar (máximo 5 por tema)" }),
    el("p", { class: "nota", text: "Miradas distintas a propósito: hay uno cercano al Gobierno, varios críticos y otros académicos. Hoy en los medios aparecen más críticos que oficialistas. No incluí funcionarios. Ninguno es palabra santa." }),
    ...bloques);
}
