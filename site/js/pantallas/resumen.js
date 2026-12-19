/* Portada: se lee como la tapa de un diario de datos.
   Titular (cuántos mejoraron/empeoraron) · lo principal · el pulso · la nota · titulares · en rojo. */
import { el, numero, RANGOS, prefs, guardarPrefs, recortar, css, periodo, poner } from "../util.js";
import { tarjeta, registrarFavoritosBase } from "../tarjetas.js";
import { lineaTiempo, mini } from "../graficos.js";
import { calcularPulso, calcularNotas, textoPulso } from "../pulso.js";
import { todasLasSeries } from "../datos.js";
import { senalesRojas } from "./alertas.js";
import { contadores } from "../contadores.js";

/** Selector de período como texto corrido: "1M · 6M · 1A …" */
export function selectorRango(actual, alElegir, opciones = RANGOS) {
  return el("div", { class: "rango", role: "group", "aria-label": "Período" },
    opciones.map((r) => el("button", { type: "button", "aria-pressed": String(r.id === actual), text: r.id,
      title: r.texto, onclick: () => alElegir(r.id) })));
}

export async function pantallaResumen(contenedor, r) {
  const p = prefs();
  const rango = RANGOS.find((x) => x.id === p.rango) || RANGOS[2];
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);
  const hoy = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Lo principal: 4 elegidos por vos + 2 que se están moviendo fuerte
  const fijos = (p.fijados || r.favoritos.slice(0, 4)).map((id) => visibles.find((i) => i.id === id)).filter(Boolean);
  const dinamicos = [];
  for (const d of r.destacados) {
    if (dinamicos.length === 2) break;
    const ind = visibles.find((i) => i.id === d.indicador);
    if (ind && !fijos.includes(ind) && !dinamicos.includes(ind)) dinamicos.push(ind);
  }
  const principales = [...fijos, ...dinamicos];

  const cajaTitular = el("div", { class: "cargando", text: "contando…" });
  const cajaPulso = el("section", { class: "seccion pulso" });
  const cajaNota = el("a", { class: "seccion nota-portada", href: "#/nota" });
  const rojas = senalesRojas(r);

  poner(contenedor,
    el("p", { class: "fecha-portada", text: hoy }),
    cajaTitular,
    el("section", { class: "seccion" },
      el("div", { class: "encabezado-seccion" }, el("h2", { text: "Lo principal" }),
        el("span", { class: "pista", text: "tocá uno: se abren a pantalla completa" })),
      el("div", { class: "renglones" }, principales.map((ind, i) => tarjeta(ind, { modo: "grande", lista: principales, etiqueta: i >= fijos.length ? "se está moviendo" : null })))),
    el("div", { class: "fila-portada" }, cajaPulso, cajaNota),
    el("section", { class: "seccion" },
      el("h2", { text: "Titulares" }),
      el("ol", { class: "titulares" }, r.destacados.slice(0, 6).map((d) => el("li", { class: d.tono },
        el("a", { href: `#/indicador/${d.indicador}` }, el("span", { class: "t-marca", text: d.tono === "bueno" ? "↗" : d.tono === "malo" ? "↘" : "•" }), d.texto))))),
    el("a", { class: "seccion en-rojo", href: "#/alertas/roja" },
      el("h2", {}, "En rojo ", el("span", { class: "cuenta-roja", text: String(rojas.length) })),
      el("ul", {}, rojas.slice(0, 3).map((s) => el("li", { text: s.texto }))),
      el("span", { class: "ir", text: "ver todo lo que empeora →" })));

  // Pulso, nota y titular necesitan todas las series
  cajaPulso.append(el("h2", { text: "El pulso" }), el("p", { class: "cargando", text: "calculando…" }));
  const series = await todasLasSeries(visibles);
  cajaTitular.replaceWith(contadores(visibles, series));

  const calculo = calcularPulso(visibles, series);
  const ultimo = calculo.pulso.at(-1);
  const puntos = recortar(calculo.pulso.map(([m, v]) => [m, v]), Math.max(rango.meses, 3), 400);
  const lienzo = el("canvas", { role: "img", "aria-label": "Pulso del país" });
  cajaPulso.replaceChildren(
    el("div", { class: "encabezado-seccion" }, el("h2", { text: "El pulso" }),
      selectorRango(rango.id, (id) => { const q = prefs(); q.rango = id; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); })),
    el("p", { class: "pulso-frase" }, "El conjunto está ", el("strong", { text: textoPulso(ultimo?.[1]) }), "."),
    el("div", { class: "lienzo" }, lienzo),
    el("p", { class: "nota" }, `${periodo(ultimo[0], "mensual")} · promedio de ${ultimo[2]} indicadores guía, cada uno contra su propia historia desde 2016. Cero = lo habitual.`),
    el("details", { class: "mas" }, el("summary", { text: "cómo se calcula" }),
      el("p", { text: "Para cada indicador guía (inflación, salario real, actividad, desempleo, pobreza, superávit, reservas, riesgo país, empleo privado, deuda, consumo e informalidad) se mide qué tan bueno es cada mes comparado con su propia historia. La línea es el promedio de todos. Puede esconder que algunos mejoran mientras otros empeoran." })));
  lineaTiempo(lienzo, [{ nombre: "Pulso", puntos, color: css("--serie-1"), agua: true }], { unidad: "desvíos", decimales: 2 });

  const notas = calcularNotas(calculo, visibles, prefs().pesos);
  const actual = notas.at(-1);
  cajaNota.append(
    el("h2", { text: "Nota en datos" }),
    el("p", { class: "nota-grande" }, el("span", { text: actual.nota == null ? "—" : numero(actual.nota, 1) }), el("small", { text: "/10" })),
    el("p", { class: "nota-quien", text: `${actual.nombre}, con ${actual.desglose.length} indicadores` }),
    el("p", { class: "nota-otros" }, notas.slice(0, -1).map((n) => el("span", {}, `${n.nombre} `, el("strong", { text: n.nota == null ? "—" : numero(n.nota, 1) })))),
    el("span", { class: "ir", text: "ver desglose y cambiar pesos →" }));
}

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
