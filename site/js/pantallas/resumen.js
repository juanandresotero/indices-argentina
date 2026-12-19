/* Pantalla principal: pulso del país, nota del gobierno, 6 indicadores (2 dinámicos) y zona roja. */
import { el, numero, RANGOS, prefs, guardarPrefs, recortar, css, periodo, $, poner } from "../util.js";
import { tarjeta, registrarFavoritosBase } from "../tarjetas.js";
import { lineaTiempo } from "../graficos.js";
import { calcularPulso, calcularNotas, textoPulso } from "../pulso.js";
import { todasLasSeries } from "../datos.js";
import { senalesRojas } from "./alertas.js";
import { contadores } from "../contadores.js";
import { meandro } from "../forma.js";

export function selectorRango(actual, alElegir, opciones = RANGOS) {
  return el("div", { class: "rango", role: "group", "aria-label": "Período" },
    opciones.map((r) => el("button", { type: "button", "aria-pressed": String(r.id === actual), text: r.id,
      title: r.texto, onclick: () => alElegir(r.id) })));
}

/** Gota con agua: la nota llena la piedra hasta su nivel. */
function gotaNota(nota) {
  const nivel = nota == null ? 0 : Math.max(0, Math.min(10, nota)) / 10;
  const y = 112 - nivel * 96;
  return el("div", { class: "gota" },
    svgGota(y), el("span", { class: "gota-valor", text: nota == null ? "—" : numero(nota, 1) }));
}
function svgGota(y) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 120 124");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <defs><clipPath id="forma-gota"><path d="M60 4C46 28 16 52 16 80c0 24 19 40 44 40s44-16 44-40C104 52 74 28 60 4z"/></clipPath></defs>
    <path d="M60 4C46 28 16 52 16 80c0 24 19 40 44 40s44-16 44-40C104 52 74 28 60 4z" class="gota-borde"/>
    <g clip-path="url(#forma-gota)">
      <path class="gota-agua" d="M-20 ${y}c20-8 40 8 60 0s40-8 60 0 40 8 60 0V130H-20z"/>
      <path class="gota-agua b" d="M-40 ${y + 4}c20 8 40-8 60 0s40 8 60 0 40-8 60 0V130H-40z"/>
    </g>`;
  return svg;
}

export async function pantallaResumen(contenedor, r) {
  const p = prefs();
  const rango = RANGOS.find((x) => x.id === p.rango) || RANGOS[2];
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);

  const cajaPulso = el("section", { class: "bloque pulso" });
  const cajaNota = el("a", { class: "bloque nota", href: "#/nota" });
  const cajaTarjetas = el("section", { class: "seis meandro", "aria-label": "Indicadores principales" });
  const cajaRoja = el("a", { class: "bloque roja-mini", href: "#/alertas/roja" });
  const cajaContadores = el("div", { class: "cargando", text: "contando…" });

  poner(contenedor, 
    el("div", { class: "cabecera-pantalla" },
      el("h1", { class: "titulo-pantalla" }, "¿Cómo viene ", el("em", { text: "el país?" })),
      selectorRango(rango.id, (id) => { const q = prefs(); q.rango = id; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); })),
    cajaContadores,
    el("div", { class: "fila-superior" }, cajaPulso, cajaNota),
    cajaTarjetas, cajaRoja);

  // 6 indicadores: 4 fijos (elegidos por vos) + 2 dinámicos (lo que se está moviendo fuerte)
  const fijos = (p.fijados || r.favoritos.slice(0, 4)).map((id) => visibles.find((i) => i.id === id)).filter(Boolean);
  const dinamicos = [];
  for (const d of r.destacados) {
    if (dinamicos.length === 2) break;
    const ind = visibles.find((i) => i.id === d.indicador);
    if (ind && !fijos.includes(ind) && !dinamicos.some((x) => x.ind === ind)) dinamicos.push({ ind, texto: d.texto.split(": ").slice(1).join(": ") });
  }
  fijos.forEach((ind) => cajaTarjetas.append(tarjeta(ind, { modo: "grande", rangoMeses: rango.meses })));
  dinamicos.forEach(({ ind, texto }) => cajaTarjetas.append(tarjeta(ind, { modo: "grande", rangoMeses: rango.meses, etiqueta: `se mueve: ${texto}` })));
  meandro(cajaTarjetas);

  // Zona roja (adelanto)
  const rojas = senalesRojas(r).slice(0, 3);
  cajaRoja.append(el("span", { class: "rotulo", text: "Zona roja" }),
    el("strong", { text: `${senalesRojas(r).length} señales negativas` }),
    el("ul", {}, rojas.map((s) => el("li", { text: s.texto }))),
    el("span", { class: "ir", text: "ver todas →" }));

  // Pulso y nota (necesitan todas las series)
  cajaPulso.append(el("span", { class: "rotulo", text: "Pulso del país" }), el("div", { class: "cargando", text: "calculando…" }));
  cajaNota.append(el("span", { class: "rotulo", text: "Nota en datos" }), el("div", { class: "cargando", text: "…" }));
  const series = await todasLasSeries(visibles);
  cajaContadores.replaceWith(contadores(visibles, series));
  const calculo = calcularPulso(visibles, series);
  const ultimo = calculo.pulso.at(-1);
  const puntos = recortar(calculo.pulso.map(([m, v]) => [m, v]), Math.max(rango.meses, 3), 400);
  const lienzo = el("canvas", { role: "img", "aria-label": "Pulso del país" });
  cajaPulso.replaceChildren(
    el("span", { class: "rotulo", text: "Pulso del país" }),
    el("p", { class: "pulso-texto" }, el("strong", { text: textoPulso(ultimo?.[1]) }),
      ` · ${periodo(ultimo[0], "mensual")} · combina ${ultimo[2]} indicadores guía`),
    el("div", { class: "lienzo" }, lienzo),
    el("details", { class: "mas" }, el("summary", { text: "¿Cómo se calcula?" }),
      el("p", { text: "Para cada indicador guía (inflación, salario real, actividad, desempleo, pobreza, superávit, reservas, riesgo país, empleo privado, deuda, consumo e informalidad) se mide qué tan bueno es cada mes comparado con su propia historia desde 2016. Cero es su promedio; arriba es mejor de lo habitual. La línea es el promedio de todos." }),
      el("p", { text: "Es un resumen: puede esconder que algunos indicadores mejoran mientras otros empeoran. Para eso están las pantallas de detalle." })));
  lineaTiempo(lienzo, [{ nombre: "Pulso", puntos, color: css("--serie-1"), agua: true }], { unidad: "desvíos", decimales: 2 });

  const pesos = prefs().pesos;
  const notas = calcularNotas(calculo, visibles, pesos);
  const actual = notas.at(-1);
  cajaNota.replaceChildren(
    el("span", { class: "rotulo", text: "Nota en datos" }),
    gotaNota(actual.nota),
    el("p", { class: "nota-quien" }, el("strong", { text: actual.nombre }), ` · ${actual.desglose.length} indicadores`),
    el("p", { class: "nota-otros" }, notas.slice(0, -1).map((n) => el("span", { text: `${n.nombre} ${n.nota == null ? "—" : numero(n.nota, 1)}` }))),
    el("span", { class: "ir", text: "desglose y pesos →" }));
}

/* Panorama básico para países que todavía no tienen datos detallados (Uruguay, etc.). */
export async function panoramaPais(contenedor, codigo, paisesDatos) {
  const nombre = paisesDatos.paises[codigo];
  poner(contenedor, 
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, `${nombre} `, el("em", { text: "en datos anuales" }))),
    el("p", { class: "nota" }, `Por ahora ${nombre} tiene los datos anuales del FMI y del Banco Mundial. La versión completa (mensual, con fuentes locales) se puede sumar como se hizo con Argentina.`));
  const grilla = el("section", { class: "seis" });
  poner(contenedor, grilla);
  const { mini } = await import("../graficos.js");
  for (const ind of paisesDatos.indicadores) {
    const pts = (ind.series[codigo] || []).filter((x) => !x[2]);
    const ult = pts.at(-1);
    const lienzo = el("canvas", { "aria-hidden": "true" });
    grilla.append(el("div", { class: "piedra grande sin-gestos" }, el("div", { class: "contenido" },
      el("span", { class: "nombre", text: ind.nombre }),
      el("span", { class: "valor" }, ult ? numero(ult[1], Math.abs(ult[1]) >= 1000 ? 0 : 1) : "—", el("span", { class: "unidad", text: ind.unidad })),
      el("div", { class: "estado" }, el("span", { class: "fecha", text: ult ? `${ult[0]} · ${ind.fuente}` : "sin datos" })),
      el("div", { class: "mini" }, lienzo))));
    mini(lienzo, pts.map((x) => [`${x[0]}-07-01`, x[1]]));
  }
  $("#a-region")?.remove();
}
