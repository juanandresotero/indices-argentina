/* Herramientas comunes: armar nodos, formatear, preferencias guardadas en el dispositivo. */

/** Versión de la app (va junto con la de sw.js). Se ve en Ajustes → App. */
export const VERSION = "v72";
export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const GOBIERNOS = [
  { id: "macri", nombre: "Macri", desde: "2015-12-10", hasta: "2019-12-10" },
  { id: "fernandez", nombre: "Fernández", desde: "2019-12-10", hasta: "2023-12-10" },
  { id: "milei", nombre: "Milei", desde: "2023-12-10", hasta: null },
];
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
  if (esPorcentaje(ind)) texto = `${signo}${numero(Math.abs(diff), 1)} pts`;
  else if (desde > 0 && hasta > 0 && !ind.cambio_absoluto) texto = `${signo}${numero(Math.abs(diff / desde) * 100, 1)}%`;
  else texto = `${signo}${numero(Math.abs(diff), ind.decimales ?? 1)} ${ind.unidad}`;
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
  const d = new Date(fechaIso + "T12:00:00");
  d.setMonth(d.getMonth() - meses);
  return d.toISOString().slice(0, 10);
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

export function prefs(pais = "AR") {
  try {
    const todo = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    return { ...BASE, ...(todo[pais] || {}) };
  } catch { return { ...BASE }; }
}
export function guardarPrefs(p, pais = "AR") {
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
  if (desde == null || hasta == null) return { tono: "quieto", simbolo: "·", sello: "sin datos", frase: "Todavía no hay datos para comparar.", fraseCorta: "Todavía no hay datos para comparar.", direccion: null };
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
