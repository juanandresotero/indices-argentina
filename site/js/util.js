/* Herramientas comunes: armar nodos, formatear, preferencias guardadas en el dispositivo. */
import { PAIS } from "./pais.js";

/** Versión de la app (va junto con la de sw.js). Se ve en Ajustes → App. */
/** Si el robot de GitHub lleva más de 2 días sin traer datos (4 corridas seguidas fallidas o sin correr), la fecha
 *  de la última vez que anduvo; si anda bien, null. Lo mismo mira sw.js para avisar con la app cerrada. */
export function robotDormido(r, ahora = Date.now()) {
  const f = r?.consultado ? new Date(r.consultado) : null;
  return f && !Number.isNaN(f.getTime()) && ahora - f.getTime() > 48 * 3600e3 ? f : null;
}

export const VERSION = "v119";
export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** Los gobiernos del país que se mira (los de Argentina o los de Uruguay: ver pais.js). */
export const GOBIERNOS = PAIS.gobiernos;
export const RANGOS = [
  { id: "1M", meses: 1, texto: "1 mes" }, { id: "6M", meses: 6, texto: "6 meses" },
  { id: "1A", meses: 12, texto: "1 año" }, { id: "2A", meses: 24, texto: "2 años" },
  { id: "5A", meses: 60, texto: "5 años" }, { id: "10A", meses: 120, texto: "10 años" },
];

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const css = (nombre) => getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();

export function el(tag, attrs = {}, ...hijos) {
  const nodo = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") nodo.className = v;
    else if (k === "text") nodo.textContent = v;
    else if (k.startsWith("on")) nodo.addEventListener(k.slice(2), v);
    else nodo.setAttribute(k, v);
  }
  for (const h of hijos.flat()) if (h != null && h !== false) nodo.append(h.nodeType ? h : document.createTextNode(h));
  return nodo;
}

// Un formateador por cantidad de decimales, armado una sola vez (armarlo en cada número era de lo más lento de la app)
const formatos = {};
export function numero(valor, decimales = 1) {
  if (valor == null || Number.isNaN(valor)) return "—";
  if (Math.abs(valor) < 0.5 * 10 ** -decimales) valor = 0; // sin "-0,0"
  return (formatos[decimales] ??= new Intl.NumberFormat("es-AR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })).format(valor);
}

export function periodo(fecha, frecuencia) {
  const [a, m, d] = fecha.split("-").map(Number);
  if (frecuencia === "diaria") return `${d} ${MESES[m - 1]} ${a}`;
  if (frecuencia === "trimestral") return `${Math.floor((m - 1) / 3) + 1}º trim. ${a}`;
  if (frecuencia === "semestral") return `${m <= 6 ? "1er" : "2º"} sem. ${a}`;
  if (frecuencia === "anual") return String(a);
  return `${MESES[m - 1]} ${a}`;
}

export const esPorcentaje = (ind) => ind.unidad.trim().startsWith("%");

/** Cambio entre dos valores: texto, flecha, tono (bueno/malo/neutro) y palabra. */
export function cambio(ind, desde, hasta) {
  if (desde == null || hasta == null) return null;
  const diff = hasta - desde;
  const signo = diff >= 0 ? "+" : "−";
  let texto;
  // Cuántos decimales hacen falta para que un cambio chico no se lea "0,0" (hasta 3)
  const conDecimales = (v, d) => { while (d < 3 && v !== 0 && v < 0.5 * 10 ** -d) d++; return numero(v, d); };
  if (esPorcentaje(ind)) texto = `${signo}${conDecimales(Math.abs(diff), 1)} pts`;
  else if (desde > 0 && hasta > 0 && !ind.cambio_absoluto) texto = `${signo}${conDecimales(Math.abs(diff / desde) * 100, 1)}%`;
  else texto = `${signo}${conDecimales(Math.abs(diff), ind.decimales ?? 1)} ${ind.unidad}`;
  const direccion = diff > 0 ? "sube" : diff < 0 ? "baja" : null;
  let tono = "neutro";
  if (direccion && ind.mejor) tono = direccion === ind.mejor ? "bueno" : "malo";
  return {
    texto, tono, direccion,
    flecha: direccion === "sube" ? "↗" : direccion === "baja" ? "↘" : "≈",
    palabra: tono === "bueno" ? "mejoró" : tono === "malo" ? "empeoró" : "",
  };
}

/** Último punto con fecha <= fecha dada. */
export function valorEn(puntos, fecha) {
  let ultimo = null;
  for (const p of puntos) { if (p[0] <= fecha) ultimo = p; else break; }
  return ultimo;
}

export function restarMeses(fechaIso, meses) {
  const [a, m, d] = fechaIso.slice(0, 10).split("-").map(Number);
  const total = a * 12 + (m - 1) - meses, anio = Math.floor(total / 12), mes = total - anio * 12 + 1;
  const dia = Math.min(d, new Date(Date.UTC(anio, mes, 0)).getUTCDate()); // el 31 menos un mes es el 30 (o el 28), no el 1 del mes siguiente
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** La fecha de corte para medir a un gobierno: el último período que es entero del anterior. Los datos mensuales
    (o más lentos) del mes en que asumió ya son en parte del nuevo (p.ej. la inflación de dic-2023), así que se usa el
    mes anterior; los diarios, el día anterior. */
export function corteGobierno(fecha, frecuencia) {
  if (frecuencia === "diaria") { const d = new Date(`${fecha}T12:00:00`); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); }
  const d = new Date(`${fecha.slice(0, 7)}-01T12:00:00`); d.setDate(0); return d.toISOString().slice(0, 10);
}

/** Cuándo salió el último dato: la fecha real si el proceso diario la anotó; si no, una estimada (próximo dato menos un
    período). { fecha, real } o null (los diarios salen todos los días). */
const DIAS_DEL_PERIODO = { mensual: 31, trimestral: 92, semestral: 184, anual: 366 }; // los de scripts/calidad.py
export function cuandoSalio(ind) {
  const e = ind.estado;
  if (e.publicado) return { fecha: e.publicado, real: true };
  if (!e.proximo_dato || !DIAS_DEL_PERIODO[ind.frecuencia]) return null;
  const d = new Date(`${e.proximo_dato}T12:00:00`); d.setDate(d.getDate() - DIAS_DEL_PERIODO[ind.frecuencia]);
  return { fecha: d.toISOString().slice(0, 10), real: false };
}

/** Recorta una serie a los últimos N meses (contados desde su último dato) y la aliviana si es muy larga. */
export function recortar(puntos, meses, maximo = 700) {
  if (!puntos.length) return puntos;
  const corte = restarMeses(puntos[puntos.length - 1][0], meses);
  let r = puntos.filter((p) => p[0] >= corte);
  if (r.length < 2) r = puntos.slice(-2);
  if (r.length > maximo) { const paso = Math.ceil(r.length / maximo); r = r.filter((_, i) => i % paso === 0 || i === r.length - 1); }
  return r;
}

export function diasHasta(fechaIso) {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  return Math.round((new Date(fechaIso + "T00:00:00") - hoy) / 86400000);
}

/* ---------- Preferencias del usuario (en este dispositivo) ---------- */
const CLAVE = "indices-prefs-v1";
const BASE = { destacados: [], prioridad: {}, ocultos: [], fijados: null, contador: [], seguidos: {}, pesos: {}, rango: "1A" };

export function prefs(pais = PAIS.prefs) {
  try {
    const todo = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    return { ...BASE, ...(todo[pais] || {}) };
  } catch { return { ...BASE }; }
}
export function guardarPrefs(p, pais = PAIS.prefs) {
  const todo = JSON.parse(localStorage.getItem(CLAVE) || "{}");
  todo[pais] = p;
  localStorage.setItem(CLAVE, JSON.stringify(todo));
}

/* ---------- Avisos breves ---------- */
export function aviso(texto) {
  const t = el("div", { class: "brindis", role: "status", text: texto });
  document.body.append(t);
  setTimeout(() => t.classList.add("ido"), 2200);
  setTimeout(() => t.remove(), 2800);
}

/** Agrega nodos a un contenedor ignorando los vacíos (null/false), que si no se verían como texto. */
export function poner(contenedor, ...nodos) {
  contenedor.append(...nodos.flat().filter((n) => n != null && n !== false));
}

/**
 * Lo que la app "entiende" de un cambio: sello simbólico + frase simple.
 * Devuelve { tono: "bueno"|"malo"|"neutro"|"quieto", simbolo, sello, frase, direccion }.
 */
export function lectura(ind, desde, hasta, cuando = "") {
  // sinDatos: no cuenta en el clima, el balance ni los contadores (no es lo mismo que "quedó igual")
  if (desde == null || hasta == null) return { tono: "quieto", sinDatos: true, simbolo: "·", sello: "sin datos", frase: "Todavía no hay datos para comparar.", fraseCorta: "Todavía no hay datos para comparar.", direccion: null };
  const diff = hasta - desde;
  const relativo = desde !== 0 ? Math.abs(diff / desde) : Math.abs(diff);
  const quieto = esPorcentaje(ind) ? Math.abs(diff) < 0.15 : relativo < 0.003;
  if (quieto) {
    const f = `Prácticamente igual${cuando ? ` ${cuando}` : ""}: no plantea novedad.`;
    return { tono: "quieto", simbolo: "≈", sello: "sin cambios", frase: f, fraseCorta: f, direccion: null };
  }
  const c = cambio(ind, desde, hasta);
  const sujeto = ind.nombre.replace(/ \(.*?\)/g, "").replace(/, en pesos de hoy|en pesos de hoy/i, "").trim();
  const verbo = c.direccion === "sube" ? "subió" : "bajó";
  const significado = ind.lectura?.[c.direccion] || "";
  const juicio = c.tono === "bueno" ? "" : c.tono === "malo" ? "" : " Por sí solo no es bueno ni malo.";
  return {
    tono: c.tono, direccion: c.direccion,
    simbolo: c.direccion === "sube" ? "↗" : "↘",
    sello: c.tono === "bueno" ? "mejoró" : c.tono === "malo" ? "empeoró" : (c.direccion === "sube" ? "subió" : "bajó"),
    frase: `${sujeto} ${verbo} ${c.texto.replace(/^[+−]/, "")}${cuando ? ` ${cuando}` : ""}. ${significado}${juicio}`.trim(),
    // Versión sin el nombre, para cuando el nombre ya está escrito al lado
    fraseCorta: `${verbo[0].toUpperCase()}${verbo.slice(1)} ${c.texto.replace(/^[+−]/, "")}${cuando ? ` ${cuando}` : ""}. ${significado}${juicio}`.trim(),
  };
}

/** Valor de referencia "hace N días", contado desde el último dato de cada serie. */
export function referenciaDias(puntos, dias) {
  if (!puntos?.length) return null;
  const ultimo = puntos[puntos.length - 1];
  const d = new Date(ultimo[0] + "T12:00:00");
  d.setDate(d.getDate() - dias);
  const ref = valorEn(puntos, d.toISOString().slice(0, 10));
  if (ref && ref !== ultimo) return ref;
  return puntos.length > 1 ? puntos[puntos.length - 2] : null; // si no hay nada más viejo en la ventana, el dato anterior
}
