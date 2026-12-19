/* "Mismo mes, distintos años": el mismo dato en el mismo mes (o trimestre, o semestre) de cada año,
   desde 2002 si la fuente lo tiene. Verde si mejoró frente al año anterior, coral si empeoró. */
import { el, numero, MESES } from "./util.js";

// Primer año (aproximado) de cada presidencia, para marcar dónde cambia el gobierno
const PRESIDENCIAS = [[2002, "Duhalde"], [2003, "Kirchner"], [2008, "Fernández de Kirchner"], [2016, "Macri"], [2020, "Fernández"], [2024, "Milei"]];

function opcionesDePeriodo(frecuencia) {
  if (frecuencia === "trimestral") return [1, 4, 7, 10].map((m, i) => [m, `${i + 1}º trim.`]);
  if (frecuencia === "semestral") return [[1, "1er sem."], [7, "2º sem."]];
  if (frecuencia === "anual") return [];
  return MESES.map((m, i) => [i + 1, m]);
}

/** Para cada año, el dato de ese mes (o del trimestre/semestre que empieza en ese mes). */
export function valoresPorAnio(puntos, mes, frecuencia) {
  const salida = new Map();
  for (const [f, v] of puntos) {
    const a = Number(f.slice(0, 4)), m = Number(f.slice(5, 7));
    const coincide = frecuencia === "anual" ? true
      : frecuencia === "trimestral" ? Math.floor((m - 1) / 3) === Math.floor((mes - 1) / 3)
      : frecuencia === "semestral" ? (m <= 6) === (mes <= 6)
      : m === mes;
    if (coincide) salida.set(a, [f, v]); // si hay varios en el mes, queda el último
  }
  return [...salida.entries()].sort((x, y) => x[0] - y[0]);
}

export function vistaMismoMes(ind, puntos) {
  const opciones = opcionesDePeriodo(ind.frecuencia);
  let mes = Number((puntos.at(-1)?.[0] || "2000-01").slice(5, 7));
  if (ind.frecuencia === "trimestral") mes = Math.floor((mes - 1) / 3) * 3 + 1;
  if (ind.frecuencia === "semestral") mes = mes <= 6 ? 1 : 7;
  const caja = el("div", { class: "mismo-mes" });
  const selector = opciones.length ? el("div", { class: "selector suave meses" }) : null;
  const d = ind.decimales ?? 1;
  // 2007-2015: INDEC intervenido. Afecta sus datos y todo lo que se ajusta por inflación ("de hoy", "real").
  const intervenido = ind.fuente_id === "indec" || /INDEC/.test(ind.fuente || "") || /de hoy|real/i.test(`${ind.unidad} ${ind.nombre}`);

  function dibujar() {
    selector?.replaceChildren(...opciones.map(([m, t]) => el("button", { type: "button", "aria-pressed": String(m === mes), text: t, onclick: () => { mes = m; dibujar(); } })));
    const filas = valoresPorAnio(puntos, mes, ind.frecuencia);
    if (filas.length < 2) { caja.replaceChildren(el("p", { class: "nota", text: "No hay suficientes años con ese dato." })); return; }
    const max = Math.max(...filas.map(([, p]) => Math.abs(p[1])), 1e-9);
    const hayNegativos = filas.some(([, p]) => p[1] < 0);
    const nodos = [];
    filas.forEach(([anio, p], i) => {
      const pres = PRESIDENCIAS.find(([a]) => a === anio);
      if (pres && i > 0) nodos.push(el("div", { class: "mm-gobierno", text: pres[1] }));
      else if (i === 0) nodos.push(el("div", { class: "mm-gobierno", text: [...PRESIDENCIAS].reverse().find(([a]) => a <= anio)?.[1] || "" }));
      let tono = "neutro";
      if (i > 0 && ind.mejor && p[1] !== filas[i - 1][1][1]) tono = (p[1] > filas[i - 1][1][1]) === (ind.mejor === "sube") ? "bueno" : "malo";
      const dudoso = intervenido && anio >= 2007 && anio <= 2015;
      const ancho = (Math.abs(p[1]) / max) * (hayNegativos ? 50 : 100);
      const barra = el("span", { class: "mm-pista" }, el("i", {
        class: `mm-barra ${tono}`,
        style: hayNegativos ? `width:${ancho}%;${p[1] < 0 ? `right:50%` : `left:50%`}` : `width:${ancho}%`,
      }));
      nodos.push(el("div", { class: `mm-fila ${dudoso ? "dudoso" : ""} ${i === filas.length - 1 ? "ultima" : ""}`, title: p[0] },
        el("span", { class: "mm-anio", text: `${anio}${dudoso ? "*" : ""}` }), barra,
        el("span", { class: `mm-valor t-${tono}`, text: numero(p[1], Math.abs(p[1]) >= 1000 ? 0 : d) })));
    });
    const hayDudosos = intervenido && filas.some(([a]) => a >= 2007 && a <= 2015);
    caja.replaceChildren(...[...nodos,
      hayDudosos ? el("p", { class: "nota", text: "* 2007-2015: el INDEC estuvo intervenido y sus estadísticas de esos años no son confiables. Afecta a la inflación, la pobreza y a todo lo que se ajusta por inflación (salarios y jubilaciones \"reales\" se ven más altos de lo que fueron)." }) : null,
      el("p", { class: "nota", text: `${filas[0][0]}–${filas.at(-1)[0]} · verde si mejoró frente al mismo mes del año anterior, coral si empeoró.` })].filter(Boolean));
  }
  dibujar();
  return el("div", {}, selector, caja);
}
