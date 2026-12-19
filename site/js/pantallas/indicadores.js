/* Lista de todos los indicadores por área, con búsqueda y orden personal. */
import { el, prefs, guardarPrefs, RANGOS, $, poner } from "../util.js";
import { tarjeta, ordenar } from "../tarjetas.js";
import { selectorRango } from "./resumen.js";
import { meandro } from "../forma.js";

export function pantallaIndicadores(contenedor, r) {
  const p = prefs();
  const rango = RANGOS.find((x) => x.id === p.rango) || RANGOS[2];
  const buscador = el("input", { type: "search", class: "buscador", placeholder: "Buscar un indicador…", "aria-label": "Buscar" });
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
    if (!cuerpo.children.length) cuerpo.append(el("div", { class: "vacio", text: mostrarOcultos ? "No hay indicadores ocultos." : "No encontré indicadores con ese texto." }));
  };
  buscador.addEventListener("input", dibujar);
  verOcultos.addEventListener("click", () => {
    verOcultos.setAttribute("aria-pressed", String(verOcultos.getAttribute("aria-pressed") !== "true"));
    dibujar();
  });
  dibujar();
  $(".buscador")?.blur();
}
