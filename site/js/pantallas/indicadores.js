/* Todos los indicadores por área, como pizarra: renglones con el número grande a la derecha.
   Arriba, un buscador que además busca entre todas las series del Estado. */
import { el, prefs, guardarPrefs, $, poner } from "../util.js";
import { tarjeta, ordenar } from "../tarjetas.js";
import { buscarTodo } from "../buscador.js";

export function pantallaIndicadores(contenedor, r) {
  const p = prefs();
  const buscador = el("input", { type: "search", class: "buscador", placeholder: "Buscar entre todos los índices…", "aria-label": "Buscar" });
  const verOcultos = el("button", { type: "button", class: "enlace", "aria-pressed": "false", text: `ocultos (${p.ocultos.length})` });
  const cuerpo = el("div");
  const externos = el("div");
  const ayuda = p.vioAyudaGestos ? null : el("p", { class: "pista-larga" },
    "Tocá un renglón para verlo a pantalla completa. Deslizalo → para destacarlo, ← para bajarlo; mantenelo apretado para más opciones. ",
    el("button", { type: "button", class: "enlace", text: "entendido", onclick: (e) => { const q = prefs(); q.vioAyudaGestos = true; guardarPrefs(q); e.target.parentElement.remove(); } }));

  poner(contenedor,
    el("h1", { class: "titular" }, "47 datos, ", el("span", { class: "titular-suave", text: "uno por uno." })),
    ayuda,
    el("div", { class: "herramientas" }, buscador, verOcultos),
    cuerpo, externos);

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
      const ordenados = ordenar(inds);
      cuerpo.append(el("section", { class: "seccion area", id: `a-${area.id}` },
        el("h2", { text: area.nombre }),
        el("div", { class: "renglones" }, ordenados.map((ind) => tarjeta(ind, { lista: ordenados })))));
    }
    if (!cuerpo.children.length && !texto) cuerpo.append(el("p", { class: "vacio", text: mostrarOcultos ? "No hay indicadores ocultos." : "Nada para mostrar." }));
    // Más allá de la app: radar y catálogo oficial completo
    if (texto.length >= 2 && !mostrarOcultos) buscarTodo(texto, externos, null);
    else externos.replaceChildren();
  };
  buscador.addEventListener("input", dibujar);
  verOcultos.addEventListener("click", () => {
    verOcultos.setAttribute("aria-pressed", String(verOcultos.getAttribute("aria-pressed") !== "true"));
    dibujar();
  });
  dibujar();
  $(".buscador")?.blur();
}
