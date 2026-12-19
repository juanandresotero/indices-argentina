/* Glosario: cualquier organismo o sigla nombrada se puede tocar para ver qué es. */
import { el, $ } from "./util.js";

let glosario = {};
let patron = null;

export async function cargarGlosario() {
  glosario = await fetch("glosario.json").then((r) => r.json()).catch(() => ({}));
  const terminos = Object.keys(glosario).sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  patron = terminos.length ? new RegExp(`(^|[^\\p{L}])(${terminos.join("|")})(?![\\p{L}])`, "gu") : null;
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".termino");
    if (t) { e.preventDefault(); e.stopPropagation(); abrir(t.dataset.termino, t); return; }
    if (!e.target.closest(".burbuja")) cerrar();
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
  cerrar();
  const g = entrada(termino);
  if (!g) return;
  const b = el("div", { class: "burbuja", role: "dialog", "aria-label": g.nombre },
    el("strong", { text: g.nombre }),
    el("p", { text: g.texto }),
    g.url ? el("a", { href: g.url, target: "_blank", rel: "noopener", text: "Sitio oficial ↗" }) : null,
    el("button", { class: "cerrar", type: "button", "aria-label": "Cerrar", text: "×", onclick: cerrar }));
  document.body.append(b);
  const r = ancla.getBoundingClientRect();
  const ancho = Math.min(320, window.innerWidth - 24);
  b.style.width = `${ancho}px`;
  b.style.left = `${Math.max(12, Math.min(r.left + window.scrollX, window.scrollX + window.innerWidth - ancho - 12))}px`;
  b.style.top = `${r.bottom + window.scrollY + 8}px`;
}
