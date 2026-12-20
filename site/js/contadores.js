/* Contadores: cuántos indicadores mejoraron, empeoraron o quedaron igual en los últimos N días.
   Se presentan como el título de la portada, no como una caja. */
import { el, lectura, referenciaDias, prefs, guardarPrefs, periodo, cuandoSalio, valorEn, corteGobierno, GOBIERNOS } from "./util.js";

// Ventanas: días, o "gob" = desde que asumió el gobierno actual (contra el mes anterior a asumir)
const OPCIONES = [[7, "7 días"], [30, "30 días"], [90, "90 días"], [365, "1 año"], [730, "2 años"], [1095, "3 años"], [1825, "5 años"], ["gob", "desde que asumió"]];
const gobierno = () => GOBIERNOS.at(-1);
/** Cómo se dice la ventana en una frase: "En los últimos 30 días", "En el último año", "Desde que asumió Milei". */
export function ventanaEnPalabras(dias) {
  if (dias === "gob") return `Desde que asumió ${gobierno().nombre}`;
  if (dias === 365) return "En el último año";
  if (dias > 365) return `En los últimos ${Math.round(dias / 365)} años`;
  return `En los últimos ${dias} días`;
}

/** Clasifica los indicadores que tuvieron dato nuevo en los últimos N días, comparando cada uno con su valor de hace
    N días (desde su último dato). Un dato que salió hace tres meses no es "de los últimos 7 días". */
export function clasificar(indicadores, series, dias) {
  const grupos = { bueno: [], malo: [], quieto: [], neutro: [] };
  const desdeGob = dias === "gob";
  const desde = desdeGob ? "" : new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);
  for (const ind of indicadores) {
    const pts = series[ind.id];
    if (!pts?.length) continue;
    if (!desdeGob && ind.frecuencia !== "diaria") { const s = cuandoSalio(ind); if (!s || s.fecha < desde) continue; }
    const ref = desdeGob ? valorEn(pts, corteGobierno(gobierno().desde, ind.frecuencia)) : referenciaDias(pts, dias);
    if (!ref) continue;
    const l = lectura(ind, ref[1], pts.at(-1)[1]);
    grupos[l.tono].push({ ind, l, desde: ref[0], hasta: pts.at(-1)[0] });
  }
  return grupos;
}

export function contadores(indicadores, series) {
  const caja = el("section", { class: "titular-portada", "aria-label": "Cuántos mejoraron y cuántos empeoraron" });
  let dias = prefs().diasContador || 30;
  const dibujar = () => {
    const q = prefs(); q.diasContador = dias; guardarPrefs(q);
    const g = clasificar(indicadores, series, dias);
    const total = g.bueno.length + g.malo.length || 1;
    const lista = (grupo) => el("ul", {}, grupo.map((x) => el("li", {},
      el("a", { href: `#/indicador/${x.ind.id}`, text: x.l.frase }),
      el("span", { class: "sub", text: ` (${periodo(x.desde, x.ind.frecuencia)} → ${periodo(x.hasta, x.ind.frecuencia)})` }))));
    caja.replaceChildren(
      el("p", { class: "antetitulo" }, ventanaEnPalabras(dias)),
      el("div", { class: "dias-elegir", role: "group", "aria-label": "Plazo del balance" }, OPCIONES.map(([n, texto]) => el("button", { type: "button", class: n === dias ? "elegido" : "", text: texto, onclick: () => { dias = n; dibujar(); } }))),
      el("h1", { class: "titular" },
        el("span", { class: "cifra-bueno", text: String(g.bueno.length) }), " datos mejoraron y ",
        el("span", { class: "cifra-malo", text: String(g.malo.length) }), " empeoraron."),
      // Una sola barra de proporción, sin caja: verde lo que mejoró, coral lo que empeoró
      el("div", { class: "proporcion", role: "img", "aria-label": `${Math.round((g.bueno.length / total) * 100)}% de los que se movieron mejoraron` },
        el("span", { class: "p-bueno", style: `flex:${g.bueno.length || 0.001}` }), el("span", { class: "p-malo", style: `flex:${g.malo.length || 0.001}` })),
      el("p", { class: "bajada" }, `${g.quieto.length} quedaron igual y ${g.neutro.length} se movieron sin que eso sea bueno o malo por sí solo. ${dias === "gob" ? `Cada dato se compara con el último que salió antes de que asumiera ${gobierno().nombre}.` : `Cada dato se compara con su valor de hace ${dias} días (o con el anterior, si sale cada más tiempo)${dias >= 365 ? "" : "; cuentan solo los que tuvieron un dato nuevo en ese plazo"}.`}`),
      el("details", { class: "mas" }, el("summary", { text: "ver cuáles" }),
        el("h4", { class: "bueno-t", text: "Mejoraron" }), lista(g.bueno),
        el("h4", { class: "malo-t", text: "Empeoraron" }), lista(g.malo),
        el("h4", { text: "Sin cambios" }), lista(g.quieto),
        el("h4", { text: "Se movieron, sin ser bueno ni malo por sí solo" }), lista(g.neutro)));
  };
  dibujar();
  return caja;
}
