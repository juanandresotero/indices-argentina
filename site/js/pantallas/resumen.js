/* Panorama de países con datos anuales (Uruguay, Brasil, etc.). */
import { el, numero, poner } from "../util.js";
import { mini } from "../graficos.js";

/* Panorama básico para países que todavía no tienen datos detallados (Uruguay, etc.). */
export async function panoramaPais(contenedor, codigo, paisesDatos) {
  const nombre = paisesDatos.paises[codigo];
  poner(contenedor,
    el("h1", { class: "titular" }, nombre, el("span", { class: "titular-suave", text: " en datos anuales" })),
    el("p", { class: "bajada", text: `Por ahora ${nombre} tiene los datos anuales del FMI y del Banco Mundial. La versión completa (mensual, con fuentes locales) se puede sumar como se hizo con Argentina.` }));
  const lista = el("div", { class: "renglones" });
  poner(contenedor, lista);
  for (const ind of paisesDatos.indicadores) {
    const pts = (ind.series[codigo] || []).filter((x) => !x[2]);
    const ult = pts.at(-1);
    const lienzo = el("canvas", { "aria-hidden": "true" });
    lista.append(el("div", { class: "renglon grande sin-gestos tono-quieto" }, el("div", { class: "contenido" },
      el("span", { class: "r-flecha", text: "·" }),
      el("div", { class: "r-texto" }, el("span", { class: "r-nombre", text: ind.nombre }), el("span", { class: "r-frase", text: ind.fuente }),
        el("div", { class: "r-mini" }, lienzo)),
      el("div", { class: "r-numero" }, el("span", { class: "r-valor", text: ult ? numero(ult[1], Math.abs(ult[1]) >= 1000 ? 0 : 1) : "—" }),
        el("span", { class: "r-unidad", text: ind.unidad }), el("span", { class: "r-fecha", text: ult ? String(ult[0]) : "sin datos" })))));
    mini(lienzo, pts.map((x) => [`${x[0]}-07-01`, x[1]]));
  }
}
