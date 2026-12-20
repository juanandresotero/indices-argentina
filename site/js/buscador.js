/* Buscador universal: indicadores de la app, series del radar (~390) y catálogo oficial completo (~30.000, en vivo). */
import { esArgentina } from "./pais.js";
import { el } from "./util.js";
import { json } from "./datos.js";

const FRECUENCIA = { "R/P1D": "diaria", "R/P1M": "mensual", "R/P3M": "trimestral", "R/P6M": "semestral", "R/P1Y": "anual" };
let pedido = 0;

const fila = (href, nombre, meta) => el("a", { class: "resultado", href },
  el("span", { class: "res-nombre", text: nombre }), meta ? el("span", { class: "res-meta", text: meta }) : null);

/** Dibuja resultados en 'destino'. indicadores: lista de la app (o null para no incluirlos). */
export async function buscarTodo(texto, destino, indicadores = null) {
  const mio = ++pedido;
  texto = texto.trim().toLowerCase();
  destino.replaceChildren();
  if (texto.length < 2) return;
  const palabras = texto.split(/\s+/);
  const coincide = (t) => palabras.every((w) => t.toLowerCase().includes(w));

  if (indicadores) {
    const propios = indicadores.filter((i) => !i.solo_comparacion && coincide(`${i.nombre} ${i.descripcion} ${i.fuente}`));
    destino.append(el("section", { class: "resultados" }, el("h3", { text: `En la app (${propios.length})` }),
      propios.length ? propios.map((i) => fila(`#/indicador/${i.id}`, i.nombre, i.fuente)) : el("p", { class: "nota", text: "Ninguno con ese texto." })));
  }
  if (!esArgentina) return; // el radar y el buscador de series del Estado son de Argentina
  const radar = ((await json("data/catalogo_radar.json")) || []).filter((s) => coincide(`${s.nombre} ${s.conjunto} ${s.tema}`)).slice(0, 25);
  if (mio !== pedido) return;
  destino.append(el("section", { class: "resultados" }, el("h3", { text: `Vigiladas por el radar (${radar.length})` }),
    radar.length ? radar.map((s) => fila(`#/serie/${encodeURIComponent(s.id)}`, s.nombre, [s.conjunto, s.fuente, s.frecuencia].filter(Boolean).join(" · ")))
      : el("p", { class: "nota", text: "Ninguna con ese texto." })));

  const cajaTodo = el("section", { class: "resultados" }, el("h3", { text: "Catálogo oficial completo" }), el("p", { class: "cargando", text: "buscando en las ~30.000 series del Estado…" }));
  destino.append(cajaTodo);
  if (texto.length < 3) { cajaTodo.lastChild.textContent = "Escribí al menos 3 letras para buscar en el catálogo completo."; return; }
  await new Promise((ok) => setTimeout(ok, 350)); // esperar a que termine de escribir
  if (mio !== pedido) return;
  try {
    const d = await fetch(`https://apis.datos.gob.ar/series/api/search/?q=${encodeURIComponent(texto)}&limit=25`).then((x) => x.json());
    if (mio !== pedido) return;
    const lista = d.data.map((x) => fila(`#/serie/${encodeURIComponent(x.field.id)}`, x.field.description || x.field.title,
      [x.dataset.title, x.dataset.source || x.dataset.publisher?.name, `${FRECUENCIA[x.field.frequency] || ""} hasta ${(x.field.time_index_end || "").slice(0, 7)}`].filter(Boolean).join(" · ")));
    cajaTodo.lastChild.replaceWith(lista.length ? el("div", {}, lista) : el("p", { class: "nota", text: "No hay series con ese texto." }));
  } catch {
    cajaTodo.lastChild.textContent = "El catálogo oficial no respondió. Probá de nuevo en un rato.";
  }
}
