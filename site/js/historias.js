/* Historias: cada indicador a pantalla completa, como las historias del celular.
   Tocar a la derecha = siguiente · a la izquierda = anterior · deslizar hacia abajo o ✕ = cerrar. */
import { el, numero, periodo, css, recortar } from "./util.js";
import { mini } from "./graficos.js";
import { serie } from "./datos.js";
import { entendimiento, marcaMC } from "./tarjetas.js";

let abierta = null;

export function abrirHistorias(lista, inicio = 0) {
  cerrar();
  let i = inicio;
  const capa = el("div", { class: "historia", role: "dialog", "aria-label": "Indicadores en pantalla completa" });
  const barras = el("div", { class: "historia-barras" }, lista.map(() => el("span")));
  const cuerpo = el("div", { class: "historia-cuerpo" });
  capa.append(barras, el("button", { type: "button", class: "historia-cerrar", "aria-label": "Cerrar", text: "✕", onclick: cerrar }), cuerpo,
    el("button", { type: "button", class: "zona izq", "aria-label": "Anterior", onclick: () => mover(-1) }),
    el("button", { type: "button", class: "zona der", "aria-label": "Siguiente", onclick: () => mover(1) }));

  function mover(paso) {
    const nuevo = i + paso;
    if (nuevo < 0) return;
    if (nuevo >= lista.length) { cerrar(); return; }
    i = nuevo; dibujar(paso);
  }
  function dibujar(paso = 0) {
    const ind = lista[i];
    const l = entendimiento(ind);
    const e = ind.estado;
    capa.className = `historia tono-${l.tono}`;
    barras.querySelectorAll("span").forEach((b, k) => b.classList.toggle("vista", k <= i));
    const lienzo = el("canvas", { "aria-hidden": "true" });
    cuerpo.replaceChildren(
      el("span", { class: "h-area", text: `${i + 1} de ${lista.length}` }),
      el("h2", { class: "h-nombre" }, ind.nombre, marcaMC(ind)),
      el("p", { class: "h-valor" }, numero(e.ultimo_valor, ind.decimales ?? 1), el("span", { class: "h-unidad", text: ind.unidad })),
      el("p", { class: "h-sello" }, el("span", { class: "h-flecha", text: l.simbolo }), l.sello),
      el("p", { class: "h-frase", text: l.fraseCorta }),
      el("div", { class: "h-grafico" }, lienzo),
      el("p", { class: "h-meta" }, `${e.ultima_fecha ? periodo(e.ultima_fecha, ind.frecuencia) : "sin datos"} · ${ind.fuente}`, e.atrasado ? " · dato atrasado" : ""),
      el("a", { class: "h-todo", href: `#/indicador/${ind.id}`, onclick: () => cerrar(), text: "ver todo sobre este dato →" }));
    cuerpo.classList.remove("entra-der", "entra-izq"); void cuerpo.offsetWidth;
    if (paso) cuerpo.classList.add(paso > 0 ? "entra-der" : "entra-izq");
    serie(ind.id).then((pts) => mini(lienzo, recortar(pts, 60), l.tono === "malo" ? css("--malo") : css("--serie-1")));
  }

  // Deslizar: abajo cierra; izquierda/derecha cambia
  let x0 = 0, y0 = 0;
  capa.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  capa.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) cerrar();
    else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) mover(dx < 0 ? 1 : -1);
  });
  const teclas = (e) => { if (e.key === "Escape") cerrar(); if (e.key === "ArrowRight") mover(1); if (e.key === "ArrowLeft") mover(-1); };
  document.addEventListener("keydown", teclas);
  abierta = { capa, teclas };
  document.body.append(capa);
  document.body.classList.add("sin-scroll");
  dibujar();
}

export function cerrar() {
  if (!abierta) return;
  document.removeEventListener("keydown", abierta.teclas);
  abierta.capa.remove();
  abierta = null;
  document.body.classList.remove("sin-scroll");
}
