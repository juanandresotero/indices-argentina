/* Glosario: cualquier organismo o sigla nombrada se puede tocar para ver qué es. */
import { el, $ } from "./util.js";
import { esArgentina } from "./pais.js";

let glosario = {};
let patron = null;

export async function cargarGlosario() {
  glosario = await fetch("glosario.json").then((r) => r.json()).catch(() => ({}));
  // Fuera de Argentina: sin los términos argentinos (INDEC, BCRA, REM…) y con los propios del país (INE, BCU, BPS…)
  if (!esArgentina) {
    const propio = await fetch("glosario_uy.json").then((r) => r.json()).catch(() => ({}));
    for (const t of propio.quitar || []) delete glosario[t];
    Object.assign(glosario, propio.terminos || {});
  }
  const terminos = Object.keys(glosario).sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  patron = terminos.length ? new RegExp(`(^|[^\\p{L}])(${terminos.join("|")})(?![\\p{L}])`, "gu") : null;
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".termino");
    if (t) { e.preventDefault(); e.stopPropagation(); abrir(t.dataset.termino, t); return; }
    if (!e.target.closest(".burbuja, .info")) cerrar();
  });
}

function entrada(termino) {
  let g = glosario[termino];
  if (g?.alias) g = glosario[g.alias];
  return g;
}

/** Convierte un texto en nodos, con los términos conocidos como botones tocables. */
export function conGlosario(texto) {
  if (!patron || !texto) return [texto];
  const nodos = [];
  let ultimo = 0;
  for (const m of texto.matchAll(patron)) {
    const inicio = m.index + m[1].length;
    nodos.push(texto.slice(ultimo, inicio));
    nodos.push(el("button", { class: "termino", type: "button", "data-termino": m[2], text: m[2] }));
    ultimo = inicio + m[2].length;
  }
  nodos.push(texto.slice(ultimo));
  return nodos;
}

function cerrar() { $(".burbuja")?.remove(); }

function abrir(termino, ancla) {
  const g = entrada(termino);
  if (g) mostrarBurbuja(ancla, g.nombre, g.texto, g.url);
}

/** Burbuja de explicación junto a un elemento (glosario y botones ⓘ). */
export function mostrarBurbuja(ancla, titulo, texto, url = null) {
  cerrar();
  const b = el("div", { class: "burbuja", role: "dialog", "aria-label": titulo || "Explicación" },
    titulo ? el("strong", { text: titulo }) : null,
    el("p", {}, ...conGlosario(texto)),
    url ? el("a", { href: url, target: "_blank", rel: "noopener", text: "Sitio oficial ↗" }) : null,
    el("button", { class: "cerrar", type: "button", "aria-label": "Cerrar", text: "×", onclick: cerrar }));
  document.body.append(b);
  const r = ancla.getBoundingClientRect();
  const ancho = Math.min(320, window.innerWidth - 24);
  b.style.width = `${ancho}px`;
  b.style.left = `${Math.max(12, Math.min(r.left + window.scrollX - ancho / 2 + r.width / 2, window.scrollX + window.innerWidth - ancho - 12))}px`;
  const abajo = r.bottom + window.scrollY + 8;
  b.style.top = `${abajo}px`;
  // Si no entra abajo, se muestra arriba
  requestAnimationFrame(() => { if (r.bottom + b.offsetHeight + 16 > window.innerHeight) b.style.top = `${r.top + window.scrollY - b.offsetHeight - 8}px`; });
}

/** Botón ⓘ: el texto aparece solo si lo pedís. */
export function info(texto, titulo = null) {
  return el("button", { type: "button", class: "info", "aria-label": "Más información", text: "i",
    onclick: (e) => { e.preventDefault(); e.stopPropagation(); mostrarBurbuja(e.currentTarget, titulo, texto); } });
}
