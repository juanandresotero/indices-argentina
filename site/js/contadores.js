/* Contadores: cuántos indicadores mejoraron, empeoraron o quedaron igual en los últimos N días. */
import { el, lectura, referenciaDias, prefs, guardarPrefs, periodo } from "./util.js";

const OPCIONES = [7, 30, 90, 180, 365];

/** Clasifica todos los indicadores comparando cada uno con su valor de hace N días (desde su último dato). */
export function clasificar(indicadores, series, dias) {
  const grupos = { bueno: [], malo: [], quieto: [], neutro: [] };
  for (const ind of indicadores) {
    const pts = series[ind.id];
    if (!pts?.length) continue;
    const ref = referenciaDias(pts, dias);
    if (!ref) continue;
    const l = lectura(ind, ref[1], pts.at(-1)[1]);
    grupos[l.tono].push({ ind, l, desde: ref[0], hasta: pts.at(-1)[0] });
  }
  return grupos;
}

export function contadores(indicadores, series) {
  const caja = el("section", { class: "contadores", "aria-label": "Cuántos mejoraron y cuántos empeoraron" });
  let dias = prefs().diasContador || 30;
  const entrada = el("input", { type: "number", min: "1", max: "3650", value: String(dias), "aria-label": "Días", class: "dias" });
  const botones = el("div", { class: "rango" }, OPCIONES.map((n) => el("button", { type: "button", "data-dias": String(n), text: `${n} d`,
    onclick: () => { dias = n; entrada.value = String(n); dibujar(); } })));
  entrada.addEventListener("change", () => { dias = Math.max(1, Math.min(3650, Number(entrada.value) || 30)); dibujar(); });
  const cuerpo = el("div");
  caja.append(cuerpo, el("div", { class: "controles-contador" }, botones, el("label", { class: "sub" }, "o ", entrada, " días")));

  function dibujar() {
    const q = prefs(); q.diasContador = dias; guardarPrefs(q);
    botones.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.dias) === dias)));
    const g = clasificar(indicadores, series, dias);
    const total = g.bueno.length + g.malo.length;
    const balance = total ? g.bueno.length / total : 0.5;
    const lista = (grupo) => el("ul", {}, grupo.map((x) => el("li", {},
      el("a", { href: `#/indicador/${x.ind.id}`, text: x.l.frase }),
      el("span", { class: "sub", text: ` (${periodo(x.desde, x.ind.frecuencia)} → ${periodo(x.hasta, x.ind.frecuencia)})` }))));
    cuerpo.replaceChildren(
      el("div", { class: "marcador" },
        el("div", { class: "cifra bueno" }, el("strong", { text: String(g.bueno.length) }), el("span", { text: "↗ mejoraron" })),
        el("div", { class: "cifra malo" }, el("strong", { text: String(g.malo.length) }), el("span", { text: "↘ empeoraron" })),
        el("div", { class: "cifra quieto" }, el("strong", { text: String(g.quieto.length) }), el("span", { text: "≈ sin cambios" })),
        el("div", { class: "cifra neutro" }, el("strong", { text: String(g.neutro.length) }), el("span", { text: "○ ni bueno ni malo" }))),
      // Barra de agua: proporción de mejoras sobre el total que se movió
      el("div", { class: "balanza", role: "img", "aria-label": `${Math.round(balance * 100)}% de los que se movieron mejoraron` },
        el("span", { class: "agua-buena", style: `width:${balance * 100}%` })),
      el("p", { class: "sub", text: `En ${dias} días · cada indicador comparado con su valor de hace ${dias} días (o su dato anterior, si sale cada más tiempo).` }),
      el("details", { class: "mas" }, el("summary", { text: "ver cuáles" }),
        el("h4", { class: "bueno-t", text: "Mejoraron" }), lista(g.bueno),
        el("h4", { class: "malo-t", text: "Empeoraron" }), lista(g.malo),
        el("h4", { text: "Sin cambios" }), lista(g.quieto),
        el("h4", { text: "Se movieron, pero no es bueno ni malo por sí solo" }), lista(g.neutro)));
  }
  dibujar();
  return caja;
}
