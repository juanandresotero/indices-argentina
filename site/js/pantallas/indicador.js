/* Todo sobre un indicador: gráfico con filtros de fecha, estadísticas del período,
   comparación de fuentes, gobiernos, ficha, números y contador al próximo dato. */
import { el, numero, periodo, cambio, css, valorEn, restarMeses, corteGobierno, RANGOS, GOBIERNOS, diasHasta, prefs, poner, aviso } from "../util.js";
import { PAIS } from "../pais.js";
import { lineaTiempo } from "../graficos.js";
import { serie, historia } from "../datos.js";
import { vistaMismoMes } from "../comparar.js";
import { conGlosario } from "../glosario.js";
import { marcaMC, chipEstado, abrirMenu, entendimiento, sello } from "../tarjetas.js";
import { datoVisual, formaGrande, porAnio } from "../formas.js";

const conSvg = (svg) => { const d = document.createElement("div"); d.className = "svg-caja"; d.innerHTML = svg; return d; };

const REPO = "https://github.com/juanandresotero/indices-argentina/blob/main/";

function variacionAnual(puntos, esPct) {
  const salida = [];
  for (const [f, v] of puntos) {
    const antes = valorEn(puntos, `${Number(f.slice(0, 4)) - 1}${f.slice(4)}`);
    if (!antes || antes[0] < `${Number(f.slice(0, 4)) - 1}${f.slice(4, 7)}`) continue;
    if (esPct) salida.push([f, v - antes[1]]);
    else if (antes[1] > 0 && v > 0) salida.push([f, (v / antes[1] - 1) * 100]);
  }
  return salida;
}

/** La serie en una planilla (CSV con punto y coma y coma decimal: así la abre bien el Excel en castellano). */
async function bajarPlanilla(ind) {
  // Con historia que depende del INDEC intervenido (2007-2015), solo desde que es confiable (como en el resto de la app)
  const confiable = ind.confiable_desde || "0000";
  const puntos = confiable >= "2016" ? await serie(ind.id) : (await historia(ind.id)).filter(([f]) => f >= confiable);
  const filas = [`fecha;${ind.nombre.replace(/;/g, ",")} (${ind.unidad})`, ...puntos.map(([f, v]) => `${f};${String(v).replace(".", ",")}`),
    "", `Fuente;${ind.fuente.replace(/;/g, ",")}`, ...(ind.fuente_alternativa ? [`Nota;${ind.fuente_alternativa.texto.replace(/;/g, ",")}`] : ind.confiable_desde ? [`Nota;Desde ${ind.confiable_desde.slice(0, 4)}: antes dependía de datos del INDEC intervenido (2007-2015)`] : []), `Bajado de Veleta;${new Date().toISOString().slice(0, 10)}`];
  const a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + filas.join("\r\n")], { type: "text/csv;charset=utf-8" })), download: `${ind.id}_${PAIS.codigo.toLowerCase()}.csv` });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  aviso("Bajó la planilla: abrila con Excel o Google Sheets");
}

function bloqueFuente(ind, fuentes) {
  const f = fuentes[ind.fuente_id] || {};
  const crudo = ind.datos_crudos ? (ind.datos_crudos.startsWith("http") ? ind.datos_crudos : REPO + ind.datos_crudos) : null;
  return el("div", { class: "ficha-bloque" },
    el("h4", {}, conGlosario(ind.fuente)),
    el("p", {}, el("strong", { text: "Qué mide. " }), conGlosario(ind.que_mide || ind.descripcion)),
    ind.que_no_mide ? el("p", {}, el("strong", { text: "Qué no mide / qué puede confundir. " }), conGlosario(ind.que_no_mide)) : null,
    f.nombre ? el("p", {}, el("strong", { text: `Confiabilidad: ${f.confiabilidad}. ` }), conGlosario(f.nota)) : null,
    ind.fuente_alternativa ? el("p", { class: "aviso-alternativa" }, el("strong", { text: "Fuente alternativa. " }), ind.fuente_alternativa.texto, " ",
      el("a", { href: "#/fuentes", text: "Ver la calificación de cada fuente" })) : null,
    el("ul", { class: "enlaces" },
      (ind.enlaces || []).map((e) => el("li", {}, el("a", { href: e.url, target: "_blank", rel: "noopener", text: e.texto }))),
      crudo ? el("li", {}, el("a", { href: crudo, target: "_blank", rel: "noopener", text: "Datos crudos, tal como los entrega la fuente" })) : null,
      el("li", {}, el("button", { type: "button", class: "boton-enlace", onclick: () => bajarPlanilla(ind) }, "Bajar la serie en planilla (para Excel)"))));
}

export async function pantallaIndicador(contenedor, r, id) {
  const ind = r.indicadores.find((i) => i.id === id);
  if (!ind) { poner(contenedor, el("div", { class: "vacio", text: "No encontré ese indicador." })); return; }
  const otro = ind.comparar_con ? r.indicadores.find((i) => i.id === ind.comparar_con) : null;
  const puntos = await serie(ind.id);
  const puntosOtro = otro ? await serie(otro.id) : [];
  const esPct = ind.unidad.trim().startsWith("%");
  const estado = {
    // Rango inicial según cada cuánto sale el dato: los semestrales/anuales necesitan años para verse.
    rango: ["semestral", "anual"].includes(ind.frecuencia) ? "10A" : ind.frecuencia === "trimestral" ? "5A"
      : ["1M", "6M"].includes(prefs().rango) ? "2A" : (prefs().rango || "5A"), desde: null, hasta: null,
    vista: "nivel", comparar: Boolean(otro), gobiernos: true,
  };

  const lienzo = el("canvas", { role: "img", "aria-label": `Gráfico de ${ind.nombre}` });
  const estadisticas = el("div", { class: "estadisticas-rango" });
  const leyenda = el("div", { class: "leyenda" });
  const inputDesde = el("input", { type: "date", min: puntos[0]?.[0], max: puntos.at(-1)?.[0], "aria-label": "Desde" });
  const inputHasta = el("input", { type: "date", min: puntos[0]?.[0], max: puntos.at(-1)?.[0], "aria-label": "Hasta" });
  const botonesRango = el("div", { class: "rango" }, [...RANGOS, { id: "Todo", meses: 999 }].map((rg) =>
    el("button", { type: "button", "data-rango": rg.id, text: rg.id, onclick: () => { estado.rango = rg.id; estado.desde = estado.hasta = null; inputDesde.value = inputHasta.value = ""; dibujar(); } })));
  const opciones = el("div", { class: "opciones-vista" },
    el("button", { type: "button", class: "suave", "data-op": "vista", onclick: () => { estado.vista = estado.vista === "nivel" ? "anual" : "nivel"; dibujar(); } }),
    otro ? el("button", { type: "button", class: "suave", "data-op": "comparar", onclick: () => { estado.comparar = !estado.comparar; dibujar(); } }) : null,
    el("button", { type: "button", class: "suave", "data-op": "gobiernos", onclick: () => { estado.gobiernos = !estado.gobiernos; dibujar(); } }));

  [inputDesde, inputHasta].forEach((i) => i.addEventListener("change", () => {
    estado.desde = inputDesde.value || null; estado.hasta = inputHasta.value || null; estado.rango = null; dibujar();
  }));

  function filtrar(pts) {
    if (!pts.length) return pts;
    const fin = estado.hasta || pts.at(-1)[0];
    const rg = RANGOS.find((x) => x.id === estado.rango);
    const inicio = estado.desde || (rg ? restarMeses(pts.at(-1)[0], rg.meses) : "0000");
    const r2 = pts.filter((p) => p[0] >= inicio && p[0] <= fin);
    return r2.length >= 2 ? r2 : pts.filter((p) => p[0] <= fin).slice(-2);
  }

  function dibujar() {
    const anual = estado.vista === "anual";
    const base = anual ? variacionAnual(puntos, esPct) : puntos;
    const visibles = filtrar(base);
    const unidad = anual ? (esPct ? "pts vs. un año antes" : "% vs. un año antes") : ind.unidad;
    // Verde = tramo en que mejoró, coral = en que empeoró (sea subiendo o bajando, según el indicador)
    const series = [{ nombre: ind.fuente.split(" (")[0].split(";")[0], puntos: visibles, color: css("--pastel"), agua: true, frecuencia: ind.frecuencia,
      ...(ind.mejor ? { mejor: ind.mejor, modo: anual ? "signo" : "tendencia" } : {}) }];
    if (otro && estado.comparar && !anual) {
      series.push({ nombre: otro.fuente.split(" - ")[0].split(" (")[0], puntos: filtrar(puntosOtro), color: css("--serie-2"), frecuencia: otro.frecuencia });
    }
    lineaTiempo(lienzo, series, { unidad, decimales: anual ? 1 : (ind.decimales ?? 1), gobiernos: estado.gobiernos, frecuencia: ind.frecuencia });
    leyenda.replaceChildren(
      ...(ind.mejor ? [el("span", {}, el("i", { style: `background:${css("--linea-bueno")}` }), "↗ mejora"), el("span", {}, el("i", { style: `background:${css("--linea-malo")}` }), "↘ empeora")] : []),
      ...(series.length > 1 ? [el("span", {}, el("i", { style: `background:${series[1].color}` }), series[1].nombre)] : []));
    botonesRango.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rango === estado.rango)));
    opciones.querySelector('[data-op="vista"]').textContent = anual ? "ver nivel" : "ver cambio anual";
    opciones.querySelector('[data-op="gobiernos"]').textContent = estado.gobiernos ? "sin franjas de gobierno" : "con franjas de gobierno";
    const bc = opciones.querySelector('[data-op="comparar"]');
    if (bc) { bc.textContent = estado.comparar ? `sin ${otro.fuente.split(" - ")[0].split(" (")[0]}` : `comparar con ${otro.fuente.split(" - ")[0].split(" (")[0]}`; bc.disabled = anual; }
    // Estadísticas del período elegido
    if (visibles.length >= 2) {
      const vals = visibles.map((p) => p[1]);
      const max = visibles.reduce((a, p) => (p[1] > a[1] ? p : a)), min = visibles.reduce((a, p) => (p[1] < a[1] ? p : a));
      const prom = vals.reduce((a, b) => a + b, 0) / vals.length;
      const c = anual ? null : cambio(ind, visibles[0][1], visibles.at(-1)[1]);
      const d = anual ? 1 : (ind.decimales ?? 1);
      estadisticas.replaceChildren(
        dato("En el período", c ? `${c.flecha} ${c.texto}` : "—", c?.tono),
        dato("Máximo", `${numero(max[1], d)}`, null, periodo(max[0], ind.frecuencia)),
        dato("Mínimo", `${numero(min[1], d)}`, null, periodo(min[0], ind.frecuencia)),
        dato("Promedio", numero(prom, d), null, `${visibles.length} datos`));
    }
  }
  const dato = (rotulo, valor, tono, sub) => el("div", { class: "dato" }, el("span", { class: "rotulo", text: rotulo }),
    el("strong", { class: tono ? `cambio ${tono}` : "", text: valor }), sub ? el("span", { class: "sub", text: sub }) : null);

  // Gobiernos
  const filasGob = GOBIERNOS.map((g) => {
    let ini = valorEn(puntos, corteGobierno(g.desde, ind.frecuencia)), acl = "";
    if (!ini && puntos.length && puntos[0][0] < (g.hasta || "9999")) { ini = puntos[0]; acl = ", primer dato"; }
    const fin = g.hasta ? valorEn(puntos, corteGobierno(g.hasta, ind.frecuencia)) : puntos.at(-1);
    if (!ini || !fin || ini === fin) return el("tr", {}, el("td", { text: g.nombre }), el("td", { colspan: "3", class: "sin", text: "sin datos suficientes" }));
    const c = cambio(ind, ini[1], fin[1]);
    return el("tr", {}, el("td", { text: g.hasta ? g.nombre : `${g.nombre} (hoy)` }),
      el("td", { text: `${numero(ini[1], ind.decimales ?? 1)} (${periodo(ini[0], ind.frecuencia)}${acl})` }),
      el("td", { text: `${numero(fin[1], ind.decimales ?? 1)} (${periodo(fin[0], ind.frecuencia)})` }),
      el("td", { class: `cambio ${c.tono}`, text: `${c.flecha} ${c.texto}` }));
  });

  const reglas = (r.reglas_cruce || []).filter((g) => g.a === ind.id || g.b === ind.id);
  const proximo = ind.estado.proximo_dato;
  const dias = proximo ? diasHasta(proximo) : null;

  poner(contenedor, 
    el("a", { href: "#/indicadores", class: "volver", text: "← indicadores" }),
    // El auditor de fuentes no pudo confirmar el último dato: se dice por qué (ver #/fuentes)
    ind.estado.a_confirmar ? el("a", { class: "a-confirmar", href: "#/fuentes" }, el("b", { text: "A confirmar. " }), ind.estado.a_confirmar) : null,
    el("div", { class: "cabecera-indicador" },
      el("div", {},
        el("h1", { class: "titulo-pantalla chico" }, ind.nombre, marcaMC(ind), ind.no_oficial ? el("span", { class: "etiqueta", text: "no oficial" }) : null),
        (() => { const l = entendimiento(ind); return el("div", { class: `valor-con-piedra tono-${l.tono}` },
          el("span", { class: "flecha-grande", "aria-hidden": "true", text: l.simbolo }),
          el("p", { class: "valor-gigante" }, numero(ind.estado.ultimo_valor, ind.decimales ?? 1), el("span", { class: "unidad", text: ind.unidad }))); })(),
        chipEstado(ind),
        (() => { const l = entendimiento(ind); return el("p", { class: `frase-grande ${l.tono}` }, sello(l), " ", l.frase); })(),
        el("p", { class: "desc" }, conGlosario(ind.descripcion))),
      el("div", { class: "lado" },
        dias != null ? el("div", { class: "contador-grande" }, el("span", { class: "rotulo", text: "próximo dato" }),
          el("strong", { text: dias > 0 ? `~${dias} días` : dias === 0 ? "hoy" : `demorado ${-dias} días` }),
          el("span", { class: "sub", text: `estimado ${proximo}` })) : el("div", { class: "contador-grande" }, el("span", { class: "rotulo", text: "se actualiza" }), el("strong", { text: "todos los días" })),
        el("button", { type: "button", class: "suave", text: "opciones ⋯", onclick: () => abrirMenu(ind) }))),
    ...(() => {
      const x = datoVisual(ind, puntos), grande = formaGrande(x);
      return [grande ? el("section", { class: "bloque forma-dato" }, conSvg(grande.svg), el("p", { class: "pie-forma", text: grande.pie })) : null];
    })(),
    ind.extra?.monto_musd ? el("section", { class: "bloque" }, el("h2", { text: "Además, en evaluación" }),
      el("p", { class: "cifra-extra" }, el("strong", { text: `${numero(ind.extra.cantidad, 0)} proyectos` }), ` por US$ ${numero(ind.extra.monto_musd / 1000, 1)} mil millones`),
      el("p", { class: "fuente" }, `Todavía no aprobados: no están sumados arriba. Consultado el ${ind.extra.consultado} en `, el("a", { href: ind.extra.fuente, target: "_blank", rel: "noopener", text: "el portal oficial" }), ".")) : null,
    ind.estado.atrasado ? el("p", { class: "aviso", text: `Dato atrasado: la fuente no publicó lo esperado para un dato ${ind.frecuencia}. Se muestra el último dato bueno.` }) : null,
    el("section", { class: "bloque grafico-grande" },
      el("div", { class: "controles" }, botonesRango, el("div", { class: "fechas" }, "desde ", inputDesde, " hasta ", inputHasta)),
      opciones,
      el("div", { class: "lienzo alto" }, lienzo), leyenda, estadisticas),
    (() => {
      const anios = porAnio(datoVisual(ind, puntos));
      return anios ? el("section", { class: "bloque" }, el("h2", { text: "Año por año" }), conSvg(anios.svg), el("p", { class: "pie-forma", text: anios.pie })) : null;
    })(),
    (() => {
      // Mismo mes en distintos años (con la historia larga, que llega a 2002 si la fuente la tiene)
      const s = el("section", { class: "bloque" }, el("h2", { text: "Mismo mes, distintos años" }), el("p", { class: "cargando", text: "buscando la historia…" }));
      (ind.con_historia === false ? serie(ind.id) : historia(ind.id)).then((larga) => s.lastChild.replaceWith(vistaMismoMes(ind, larga)));
      return s;
    })(),
    el("section", { class: "bloque" }, el("h2", { text: "Con cada gobierno" }),
      el("table", { class: "tabla" }, el("thead", {}, el("tr", {}, el("th"), el("th", { text: "Al asumir" }), el("th", { text: "Al irse / hoy" }), el("th", { text: "Cambio" }))), el("tbody", {}, filasGob)),
      el("p", { class: "nota", text: "Último dato al asumir vs. último al irse. No dice cuánto se debe a cada gobierno: también pesan el mundo, las sequías, la pandemia." })),
    el("section", { class: "bloque" }, el("h2", { text: "Ficha" }),
      bloqueFuente(ind, r.fuentes),
      otro ? el("div", { class: "otra-fuente" }, el("p", { class: "rotulo", text: "segunda fuente para chequear" }), bloqueFuente(otro, r.fuentes)) : null,
      ind.otras_formas ? el("p", {}, el("strong", { text: "Otras formas de medirlo. " }), conGlosario(ind.otras_formas)) : null),
    reglas.length ? el("section", { class: "bloque" }, el("h2", { text: "Se vigila junto con" }),
      el("ul", { class: "reglas" }, reglas.map((g) => el("li", {}, el("a", { href: `#/indicador/${g.a === ind.id ? g.b : g.a}`, text: g.texto }))))) : null,
    el("details", { class: "bloque mas" }, el("summary", { text: "Los números (últimos 36 datos)" }),
      el("table", { class: "tabla" }, el("thead", {}, el("tr", {}, el("th", { text: "Período" }), el("th", { text: ind.unidad }))),
        el("tbody", {}, puntos.slice(-36).reverse().map((p) => el("tr", {}, el("td", { text: periodo(p[0], ind.frecuencia) }), el("td", { text: numero(p[1], ind.decimales ?? 1) })))))));
  dibujar();
}
