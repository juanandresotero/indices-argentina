/* Cualquier serie del catálogo oficial (datos.gob.ar), leída en vivo: gráfico, período y fuente.
   No tiene la ficha revisada de los indicadores principales: se avisa. */
import { el, numero, periodo, css, restarMeses, RANGOS, lectura, poner } from "../util.js";
import { lineaTiempo } from "../graficos.js";
import { piedra } from "../forma.js";
import { conGlosario } from "../glosario.js";

const FRECUENCIAS = { "R/P1D": "diaria", "R/P1M": "mensual", "R/P3M": "trimestral", "R/P6M": "semestral", "R/P1Y": "anual" };

export async function pantallaSerie(contenedor, id) {
  poner(contenedor, el("a", { href: "#/indicadores", class: "volver", text: "← buscar" }), el("p", { class: "cargando", text: "trayendo la serie del catálogo oficial…" }));
  let d;
  try {
    const url = `https://apis.datos.gob.ar/series/api/series/?ids=${encodeURIComponent(id)}&format=json&limit=1000&start_date=2010-01-01&metadata=full`;
    d = await fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  } catch {
    contenedor.lastChild.textContent = "No se pudo traer la serie (el servicio de datos del gobierno no respondió). Probá más tarde.";
    return;
  }
  contenedor.lastChild.remove();
  const meta = d.meta?.[1] || {};
  const campo = meta.field || {}, conjunto = meta.dataset || {};
  const frecuencia = FRECUENCIAS[campo.frequency] || "mensual";
  const puntos = d.data.filter((p) => p[1] != null).map((p) => [p[0], p[1]]);
  const unidad = campo.units || "";
  const nominal = /pesos/i.test(unidad) && !/constante/i.test(unidad);
  const ind = { id, nombre: campo.description || id, unidad, frecuencia, decimales: Math.abs(puntos.at(-1)?.[1] ?? 0) >= 100 ? 0 : 2, mejor: null };
  const ult = puntos.at(-1), ant = puntos.at(-2);
  const l = lectura(ind, ant?.[1], ult?.[1], "frente al dato anterior");
  let rango = frecuencia === "mensual" || frecuencia === "diaria" ? "5A" : "10A";
  const lienzo = el("canvas", { role: "img", "aria-label": `Gráfico de ${ind.nombre}` });
  const botones = el("div", { class: "rango" }, [...RANGOS, { id: "Todo" }].map((rg) =>
    el("button", { type: "button", "data-rango": rg.id, text: rg.id, onclick: () => { rango = rg.id; dibujar(); } })));

  function dibujar() {
    const rg = RANGOS.find((x) => x.id === rango);
    const desde = rg && ult ? restarMeses(ult[0], rg.meses) : "0000";
    const visibles = puntos.filter((p) => p[0] >= desde);
    lineaTiempo(lienzo, [{ nombre: ind.nombre, puntos: visibles.length > 1 ? visibles : puntos.slice(-2), color: css("--serie-1"), agua: true, frecuencia }],
      { unidad, decimales: ind.decimales, frecuencia });
    botones.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rango === rango)));
  }

  poner(contenedor,
    el("h1", { class: "titulo-pantalla chico", text: ind.nombre }),
    el("p", { class: "sub" }, conGlosario(`${conjunto.title || ""} · ${conjunto.source || conjunto.publisher?.name || "datos.gob.ar"}`)),
    ult ? el("div", { class: `valor-con-piedra tono-${l.tono}` },
      el("span", { class: "piedra-forma", style: `clip-path:${piedra(id)}` }, el("span", { class: "simbolo", text: l.simbolo })),
      el("p", { class: "valor-gigante" }, numero(ult[1], ind.decimales), el("span", { class: "unidad", text: unidad }))) : null,
    ult ? el("p", { class: "frase-grande" }, `${l.fraseCorta} Dato de ${periodo(ult[0], frecuencia)}.`) : el("p", { class: "vacio", text: "Esta serie no tiene datos desde 2010." }),
    el("p", { class: "aviso", text: "Serie del catálogo oficial, leída en vivo. No tiene la ficha revisada de los indicadores principales: la app no sabe si que suba es bueno o malo." }),
    nominal ? el("p", { class: "aviso", text: "Está en pesos corrientes: con inflación, casi siempre sube. No sirve para comparar años sin descontar la inflación." }) : null,
    el("section", { class: "bloque grafico-grande" }, botones, el("div", { class: "lienzo alto" }, lienzo)),
    el("section", { class: "bloque" }, el("h2", { text: "De dónde sale" }),
      campo.description ? el("p", {}, conGlosario(campo.description)) : null,
      conjunto.description ? el("p", { class: "nota" }, conGlosario(conjunto.description.slice(0, 500))) : null,
      el("ul", { class: "enlaces" },
        el("li", {}, el("a", { href: `https://apis.datos.gob.ar/series/api/series/?ids=${encodeURIComponent(id)}&format=csv&limit=1000`, target: "_blank", rel: "noopener", text: "Datos crudos (CSV)" })),
        conjunto.landingPage ? el("li", {}, el("a", { href: conjunto.landingPage, target: "_blank", rel: "noopener", text: "Página del conjunto de datos" })) : null)));
  if (puntos.length) dibujar();
}
