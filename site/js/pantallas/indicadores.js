/* Lista de todos los indicadores por área, con búsqueda y orden personal. */
import { el, prefs, guardarPrefs, RANGOS, $, poner } from "../util.js";
import { tarjeta, ordenar } from "../tarjetas.js";
import { selectorRango } from "./resumen.js";
import { meandro } from "../forma.js";
import { json } from "../datos.js";

export function pantallaIndicadores(contenedor, r) {
  const p = prefs();
  const rango = RANGOS.find((x) => x.id === p.rango) || RANGOS[2];
  const buscador = el("input", { type: "search", class: "buscador", placeholder: "Buscar entre todos los índices…", "aria-label": "Buscar" });
  const verOcultos = el("button", { type: "button", class: "suave", "aria-pressed": "false", text: `ocultos (${p.ocultos.length})` });
  const cuerpo = el("div");
  const ayuda = p.vioAyudaGestos ? null : el("div", { class: "ayuda-gestos" },
    el("strong", { text: "Tocá y deslizá las piedras" }),
    el("p", { text: "→ derecha: destacar (va primero) · ← izquierda: bajar prioridad · mantener apretado: menú (fijar en el resumen, contador al próximo dato, seguir desde hoy, ocultar…)" }),
    el("button", { type: "button", class: "suave", text: "entendido", onclick: (e) => { const q = prefs(); q.vioAyudaGestos = true; guardarPrefs(q); e.target.parentElement.remove(); } }));

  poner(contenedor, 
    el("div", { class: "cabecera-pantalla" },
      el("h1", { class: "titulo-pantalla" }, "Todos los ", el("em", { text: "indicadores" })),
      selectorRango(rango.id, (id) => { const q = prefs(); q.rango = id; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); })),
    ayuda,
    el("div", { class: "herramientas" }, buscador, verOcultos),
    cuerpo);

  const dibujar = () => {
    const texto = buscador.value.trim().toLowerCase();
    const mostrarOcultos = verOcultos.getAttribute("aria-pressed") === "true";
    const q = prefs();
    cuerpo.replaceChildren();
    for (const area of r.areas) {
      let inds = r.indicadores.filter((i) => i.area === area.id && !i.solo_comparacion);
      inds = inds.filter((i) => (mostrarOcultos ? q.ocultos.includes(i.id) : !q.ocultos.includes(i.id)));
      if (texto) inds = inds.filter((i) => `${i.nombre} ${i.descripcion} ${i.fuente}`.toLowerCase().includes(texto));
      if (!inds.length) continue;
      cuerpo.append(el("section", { class: "area", id: `a-${area.id}` },
        el("h2", { text: area.nombre }),
        el("div", { class: "meandro" }, ordenar(inds).map((ind) => tarjeta(ind, { rangoMeses: rango.meses })))));
    }
    cuerpo.querySelectorAll(".meandro").forEach(meandro);
    if (texto.length >= 2 && !mostrarOcultos) buscarMas(texto);
    else if (!cuerpo.children.length) cuerpo.append(el("div", { class: "vacio", text: mostrarOcultos ? "No hay indicadores ocultos." : "No encontré indicadores con ese texto." }));
  };

  /* Más allá de la app: las ~390 series del radar y el catálogo oficial completo (búsqueda en vivo). */
  let pedido = 0;
  async function buscarMas(texto) {
    const mio = ++pedido;
    const fila = (s) => el("a", { class: "resultado", href: `#/serie/${encodeURIComponent(s.id)}` },
      el("span", { class: "res-nombre", text: s.nombre }),
      el("span", { class: "res-meta", text: [s.conjunto, s.fuente, s.frecuencia].filter(Boolean).join(" · ") }));
    const palabras = texto.split(/\s+/);
    const radar = ((await json("data/catalogo_radar.json")) || [])
      .filter((s) => palabras.every((w) => `${s.nombre} ${s.conjunto} ${s.tema}`.toLowerCase().includes(w))).slice(0, 25);
    if (mio !== pedido) return;
    const cajaRadar = el("section", { class: "area resultados" }, el("h2", { text: `Vigiladas por el radar (${radar.length})` }),
      radar.length ? el("div", {}, radar.map(fila)) : el("p", { class: "nota", text: "Ninguna con ese texto." }));
    const cajaTodo = el("section", { class: "area resultados" }, el("h2", { text: "Catálogo oficial completo" }), el("p", { class: "cargando", text: "buscando en las ~30.000 series del Estado…" }));
    cuerpo.append(cajaRadar, cajaTodo);
    if (texto.length < 3) { cajaTodo.lastChild.textContent = "Escribí al menos 3 letras para buscar en el catálogo completo."; return; }
    await new Promise((ok) => setTimeout(ok, 350)); // esperar a que termine de escribir
    if (mio !== pedido) return;
    try {
      const d = await fetch(`https://apis.datos.gob.ar/series/api/search/?q=${encodeURIComponent(texto)}&limit=25`).then((x) => x.json());
      if (mio !== pedido) return;
      const frec = { "R/P1D": "diaria", "R/P1M": "mensual", "R/P3M": "trimestral", "R/P6M": "semestral", "R/P1Y": "anual" };
      const lista = d.data.map((x) => ({ id: x.field.id, nombre: x.field.description || x.field.title, conjunto: x.dataset.title,
        fuente: x.dataset.source || x.dataset.publisher?.name, frecuencia: `${frec[x.field.frequency] || ""} hasta ${(x.field.time_index_end || "").slice(0, 7)}` }));
      cajaTodo.lastChild.replaceWith(lista.length ? el("div", {}, lista.map(fila)) : el("p", { class: "nota", text: "No hay series con ese texto." }));
    } catch {
      cajaTodo.lastChild.textContent = "El catálogo oficial no respondió. Probá de nuevo en un rato.";
    }
  }
  buscador.addEventListener("input", dibujar);
  verOcultos.addEventListener("click", () => {
    verOcultos.setAttribute("aria-pressed", String(verOcultos.getAttribute("aria-pressed") !== "true"));
    dibujar();
  });
  dibujar();
  $(".buscador")?.blur();
}
