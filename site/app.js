/* Argentina en números — arma la página a partir de data/resumen.json y data/series/*.json */
"use strict";

const REPO = "https://github.com/juanandresotero/indices-argentina/blob/main/";
const GOBIERNOS = [
  { nombre: "Macri", desde: "2015-12-10", hasta: "2019-12-10" },
  { nombre: "Fernández", desde: "2019-12-10", hasta: "2023-12-10" },
  { nombre: "Milei", desde: "2023-12-10", hasta: null },
];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const estado = { resumen: null, porId: {}, series: {}, graficos: [], anios: 10 };

/* ---------- utilidades ---------- */
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const css = (nombre) => getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
function el(tag, attrs = {}, ...hijos) {
  const nodo = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") nodo.className = v;
    else if (k === "text") nodo.textContent = v;
    else nodo.setAttribute(k, v);
  }
  for (const h of hijos.flat()) if (h != null) nodo.append(h.nodeType ? h : document.createTextNode(h));
  return nodo;
}
function numero(valor, decimales = 1) {
  if (valor == null || Number.isNaN(valor)) return "—";
  return valor.toLocaleString("es-AR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}
function periodo(fecha, frecuencia) {
  const [a, m, d] = fecha.split("-").map(Number);
  if (frecuencia === "diaria") return `${d} ${MESES[m - 1]} ${a}`;
  if (frecuencia === "trimestral") return `${Math.floor((m - 1) / 3) + 1}º trim. ${a}`;
  if (frecuencia === "semestral") return `${m <= 6 ? "1er" : "2º"} sem. ${a}`;
  if (frecuencia === "anual") return String(a);
  return `${MESES[m - 1]} ${a}`;
}
const esPorcentaje = (ind) => ind.unidad.trim().startsWith("%");

/** Describe un cambio entre dos valores: texto, flecha y tono (bueno/malo/neutro). */
function cambio(ind, desde, hasta) {
  if (desde == null || hasta == null) return null;
  const diff = hasta - desde;
  const signo = diff >= 0 ? "+" : "−";
  let texto;
  if (esPorcentaje(ind)) texto = `${signo}${numero(Math.abs(diff), 1)} pts`;
  else if (desde > 0 && hasta > 0 && !ind.cambio_absoluto) texto = `${signo}${numero(Math.abs(diff / desde) * 100, 1)}%`;
  else texto = `${signo}${numero(Math.abs(diff), ind.decimales ?? 1)} ${ind.unidad}`;
  const direccion = diff > 0 ? "sube" : diff < 0 ? "baja" : null;
  let tono = "neutro";
  if (direccion && ind.mejor) tono = direccion === ind.mejor ? "bueno" : "malo";
  const flecha = direccion === "sube" ? "↗" : direccion === "baja" ? "↘" : "≈";
  const palabra = tono === "bueno" ? "mejoró" : tono === "malo" ? "empeoró" : "";
  return { texto, tono, flecha, palabra };
}
function valorEn(puntos, fecha) {
  let ultimo = null;
  for (const p of puntos) { if (p[0] <= fecha) ultimo = p; else break; }
  return ultimo;
}
function cargarSerie(id) {
  if (!estado.series[id]) estado.series[id] = fetch(`data/series/${id}.json`).then((r) => (r.ok ? r.json() : []));
  return estado.series[id];
}
function enlaceCrudo(ind) {
  if (!ind.datos_crudos) return null;
  return ind.datos_crudos.startsWith("http") ? ind.datos_crudos : REPO + ind.datos_crudos;
}
const fuenteCorta = (ind) => ind.fuente.split(" (")[0].split(";")[0].split(" - ")[0];
function comparacionBase(ind) {
  const e = ind.estado;
  const anual = ind.frecuencia === "diaria";
  return { valor: anual ? e.hace_un_anio?.[1] : e.anterior_valor, rotulo: anual ? "en un año" : "vs. anterior" };
}
function marcaMC(ind) {
  if (!ind.lo_destaca) return null;
  const m = ind.lo_destaca === "M";
  return el("span", { class: `marca ${m ? "m" : "c"}`, title: m ? "Lo destaca Milei" : "Contrapeso", text: ind.lo_destaca });
}
function chipEstado(ind) {
  const e = ind.estado;
  const base = comparacionBase(ind);
  const c = cambio(ind, base.valor, e.ultimo_valor);
  return el("div", { class: "estado" },
    c ? el("span", { class: `cambio ${c.tono}`, title: c.palabra || null }, `${c.flecha} ${c.texto} ${base.rotulo}`) : null,
    el("span", { class: "fecha", text: e.ultima_fecha ? periodo(e.ultima_fecha, ind.frecuencia) : "sin datos" }),
    e.atrasado ? el("span", { class: "aviso-mini", title: "La fuente no publicó lo esperado", text: "atrasado" }) : null);
}

/* ---------- encabezado, favoritos, destacados ---------- */
function pintarEncabezado(r) {
  const fecha = new Date(r.generado);
  $("#actualizado").textContent =
    `Actualizado ${fecha.toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}, ` +
    `${fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
}

async function pintarFavoritos(r) {
  const caja = $("#favoritos");
  const pendientes = [];
  for (const id of r.favoritos) {
    const ind = estado.porId[id];
    if (!ind) continue;
    const lienzo = el("canvas", { "aria-hidden": "true" });
    caja.append(el("a", { class: "tarjeta", href: `#g-${id}` },
      el("span", { class: "nombre" }, ind.nombre, marcaMC(ind)),
      el("span", { class: "valor" }, numero(ind.estado.ultimo_valor, ind.decimales ?? 1), el("span", { class: "unidad", text: ind.unidad })),
      chipEstado(ind),
      el("div", { class: "mini" }, lienzo)));
    pendientes.push(cargarSerie(id).then((p) => miniGrafico(lienzo, p)));
  }
  await Promise.all(pendientes);
}

function pintarDestacados(r) {
  const lista = $("#destacados");
  const iconos = { bueno: "↗", malo: "↘", alerta: "≋", neutro: "≈" };
  const palabras = { bueno: "Mejora", malo: "Empeora", alerta: "Atención", neutro: "Dato" };
  r.destacados.forEach((d, i) => {
    lista.append(el("li", { class: d.tono, hidden: i >= 6 ? "" : null },
      el("span", { class: "icono", "aria-label": palabras[d.tono], text: iconos[d.tono] }),
      el("a", { href: `#g-${d.indicador}`, class: "texto-destacado", text: d.texto })));
  });
  if (r.destacados.length > 6) {
    const boton = el("button", { class: "ver-mas", text: `ver los ${r.destacados.length}` });
    boton.addEventListener("click", () => {
      lista.querySelectorAll("li[hidden]").forEach((li) => li.removeAttribute("hidden"));
      boton.remove();
    });
    lista.after(boton);
  }
}

/* ---------- tarjetas de indicadores ---------- */
function bloqueFuente(ind, fuentes) {
  const f = fuentes[ind.fuente_id] || {};
  const enlaces = (ind.enlaces || []).map((e) => el("li", {}, el("a", { href: e.url, target: "_blank", rel: "noopener", text: e.texto })));
  const crudo = enlaceCrudo(ind);
  if (crudo) enlaces.push(el("li", {}, el("a", { href: crudo, target: "_blank", rel: "noopener", text: "Datos crudos, tal como los entrega la fuente" })));
  return [
    el("h4", { text: ind.fuente }),
    el("p", {}, el("strong", { text: "Qué mide. " }), ind.que_mide || ind.descripcion),
    ind.que_no_mide ? el("p", {}, el("strong", { text: "Qué no mide / qué puede confundir. " }), ind.que_no_mide) : null,
    f.nombre ? el("p", {}, el("strong", { text: `Confiabilidad: ${f.confiabilidad}. ` }), f.nota) : null,
    enlaces.length ? el("ul", { class: "enlaces" }, enlaces) : null,
  ];
}

function tablaGobiernos(ind, puntos) {
  if (!puntos.length) return null;
  const filas = GOBIERNOS.map((g) => {
    let ini = valorEn(puntos, g.desde);
    let aclaracion = "";
    if (!ini && puntos[0][0] < (g.hasta || "9999")) { ini = puntos[0]; aclaracion = ", primer dato"; }
    const fin = g.hasta ? valorEn(puntos, g.hasta) : puntos[puntos.length - 1];
    if (!ini || !fin || ini === fin) {
      return el("tr", {}, el("td", { text: g.nombre }), el("td", { colspan: "3", class: "sin", text: "sin datos suficientes" }));
    }
    const c = cambio(ind, ini[1], fin[1]);
    return el("tr", {},
      el("td", { text: g.hasta ? g.nombre : `${g.nombre} (hoy)` }),
      el("td", { text: `${numero(ini[1], ind.decimales ?? 1)} (${periodo(ini[0], ind.frecuencia)}${aclaracion})` }),
      el("td", { text: `${numero(fin[1], ind.decimales ?? 1)} (${periodo(fin[0], ind.frecuencia)})` }),
      el("td", { class: `cambio ${c.tono}`, text: `${c.flecha} ${c.texto}` }));
  });
  return el("details", { class: "subtabla" },
    el("summary", { text: "Con cada gobierno" }),
    el("table", {},
      el("thead", {}, el("tr", {}, el("th", { text: "" }), el("th", { text: "Al asumir" }), el("th", { text: "Al irse / hoy" }), el("th", { text: "Cambio" }))),
      el("tbody", {}, filas)),
    el("p", { class: "nota", text: "Último dato al asumir vs. último al irse. No dice cuánto se debe a cada gobierno: también pesan el mundo, las sequías, la pandemia." }));
}

function tablaDatos(ind, puntos) {
  return el("details", { class: "subtabla" },
    el("summary", { text: "Los números" }),
    el("table", {},
      el("thead", {}, el("tr", {}, el("th", { text: "Período" }), el("th", { text: ind.unidad }))),
      el("tbody", {}, puntos.slice(-24).reverse().map((p) =>
        el("tr", {}, el("td", { text: periodo(p[0], ind.frecuencia) }), el("td", { text: numero(p[1], ind.decimales ?? 1) }))))));
}

function enlaceFuente(ind) {
  return ind.enlaces?.[0] ? el("a", { href: ind.enlaces[0].url, target: "_blank", rel: "noopener", text: `${fuenteCorta(ind)} ↗` }) : fuenteCorta(ind);
}

function tarjetaIndicador(ind, fuentes) {
  const e = ind.estado;
  const otro = ind.comparar_con ? estado.porId[ind.comparar_con] : null;
  const lienzo = el("canvas", { role: "img", "aria-label": `Gráfico de ${ind.nombre}` });
  const mas = el("details", { class: "mas" },
    el("summary", { text: "Entender este dato" }),
    el("p", { text: ind.descripcion }),
    e.atrasado ? el("p", { class: "aviso", text: `Dato atrasado: la fuente no publicó lo esperado para un dato ${ind.frecuencia}. Se muestra el último dato bueno.` }) : null,
    e.error ? el("p", { class: "error", text: `No se pudo actualizar hoy (${e.error}). Se muestra lo guardado.` }) : null,
    bloqueFuente(ind, fuentes),
    otro ? el("div", { class: "otra-fuente" }, bloqueFuente(otro, fuentes)) : null,
    ind.otras_formas ? el("p", {}, el("strong", { text: "Otras formas de medirlo. " }), ind.otras_formas) : null);
  const caja = el("article", { class: "grafico", id: `g-${ind.id}` },
    el("h3", {}, ind.nombre, marcaMC(ind), ind.no_oficial ? el("span", { class: "etiqueta", text: "no oficial" }) : null),
    el("p", { class: "valor-linea" }, numero(e.ultimo_valor, ind.decimales ?? 1), el("span", { class: "unidad", text: ind.unidad })),
    chipEstado(ind),
    el("div", { class: "lienzo" }, lienzo),
    el("div", { class: "leyenda", hidden: "" }),
    el("p", { class: "fuente" }, enlaceFuente(ind), otro ? " · " : null, otro ? enlaceFuente(otro) : null,
      ` · confiabilidad ${(fuentes[ind.fuente_id] || {}).confiabilidad || "—"}`),
    mas);
  caja._indicador = ind;
  caja._lienzo = lienzo;
  return caja;
}

async function completarTarjeta(caja) {
  if (caja._completa) return;
  caja._completa = true;
  const ind = caja._indicador;
  const otro = ind.comparar_con ? estado.porId[ind.comparar_con] : null;
  const puntos = await cargarSerie(ind.id);
  const puntosOtro = otro ? await cargarSerie(otro.id) : null;
  const series = [{ nombre: fuenteCorta(ind), puntos, color: css("--serie-1"), agua: true }];
  if (otro && puntosOtro?.length) {
    series.push({ nombre: fuenteCorta(otro), puntos: puntosOtro, color: css("--serie-2") });
    const leyenda = $(".leyenda", caja);
    leyenda.hidden = false;
    leyenda.replaceChildren(...series.map((s) => el("span", {}, el("i", { style: `background:${s.color}` }), s.nombre)));
  }
  if (!puntos.length) {
    caja._lienzo.parentElement.replaceChildren(el("div", { class: "sin-datos", text: "Todavía no hay datos." }));
  } else {
    graficoPrincipal(caja._lienzo, ind, series);
  }
  const mas = $(".mas", caja);
  mas.append(tablaGobiernos(ind, puntos) || "", tablaDatos(ind, puntos));
}

function pintarAreas(r) {
  const contenedor = $("#areas");
  const saltos = $("#saltos");
  const observador = new IntersectionObserver((entradas) => {
    for (const en of entradas) if (en.isIntersecting) { observador.unobserve(en.target); completarTarjeta(en.target); }
  }, { rootMargin: "400px" });
  for (const area of r.areas) {
    const inds = r.indicadores.filter((i) => i.area === area.id && !i.solo_comparacion);
    if (!inds.length) continue;
    saltos.append(el("a", { href: `#a-${area.id}`, text: area.nombre }));
    const grilla = el("div", { class: "grilla" });
    for (const ind of inds) {
      const tarjeta = tarjetaIndicador(ind, r.fuentes);
      grilla.append(tarjeta);
      observador.observe(tarjeta);
    }
    contenedor.append(el("section", { class: "area", id: `a-${area.id}` }, el("h2", { text: area.nombre }), grilla));
  }
}

/* ---------- gráficos ---------- */
// Franjas de gobierno con bordes que se desvanecen (sin cortes rectos duros).
const pluginGobiernos = {
  id: "gobiernos",
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x } } = chart;
    ctx.save();
    GOBIERNOS.forEach((g, i) => {
      const x0 = Math.max(x.getPixelForValue(new Date(g.desde).getTime()), a.left);
      const x1 = Math.min(g.hasta ? x.getPixelForValue(new Date(g.hasta).getTime()) : a.right, a.right);
      if (x1 <= a.left || x0 >= a.right) return;
      if (i % 2 === 1) {
        const grad = ctx.createLinearGradient(x0, 0, x1, 0);
        const banda = css("--banda");
        grad.addColorStop(0, "transparent"); grad.addColorStop(0.08, banda);
        grad.addColorStop(0.92, banda); grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(x0, a.top, x1 - x0, a.bottom - a.top);
      }
      if (x1 - x0 > 46) {
        ctx.fillStyle = css("--tinta-2");
        ctx.font = "italic 11px Fraunces, Georgia, serif";
        ctx.fillText(g.nombre, x0 + 6, a.top + 12);
      }
    });
    ctx.restore();
  },
};

function recortar(puntos, anios) {
  if (!puntos.length) return puntos;
  const corte = new Date(puntos[puntos.length - 1][0]);
  corte.setFullYear(corte.getFullYear() - anios);
  const corteIso = corte.toISOString().slice(0, 10);
  let r = puntos.filter((p) => p[0] >= corteIso);
  if (r.length > 700) { const paso = Math.ceil(r.length / 700); r = r.filter((_, i) => i % paso === 0 || i === r.length - 1); }
  return r;
}

/** Relleno tipo agua bajo la línea: degradé que se aclara hacia el fondo. */
function rellenoAgua(color) {
  return (contexto) => {
    const { ctx, chartArea } = contexto.chart;
    if (!chartArea) return "transparent";
    const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    g.addColorStop(0, color + "40");
    g.addColorStop(1, color + "00");
    return g;
  };
}
const hex = (c) => (c.startsWith("#") && c.length === 7 ? c : "#1f6a74");

function graficoPrincipal(lienzo, ind, series) {
  const decimales = ind.decimales ?? 1;
  const conjuntos = () => series.map((s) => ({
    label: s.nombre,
    data: recortar(s.puntos, estado.anios).map((p) => ({ x: new Date(p[0] + "T12:00:00").getTime(), y: p[1], f: p[0] })),
    borderColor: s.color, backgroundColor: s.agua ? rellenoAgua(hex(s.color)) : s.color,
    fill: s.agua ? "start" : false, borderWidth: 2, tension: 0, // la línea del dato NO se suaviza: sería inventar valores
    pointRadius: s.puntos.length < 60 ? 3 : 0, pointHoverRadius: 5,
    pointBackgroundColor: s.color, pointBorderColor: css("--fondo"), pointBorderWidth: 1.5, spanGaps: true,
  }));
  const grafico = new Chart(lienzo, {
    type: "line",
    data: { datasets: conjuntos() },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, normalized: true,
      interaction: { mode: "nearest", axis: "x", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: css("--fondo"), titleColor: css("--tinta"), bodyColor: css("--tinta"),
          borderColor: css("--piedra-borde"), borderWidth: 1, padding: 10, cornerRadius: 12,
          displayColors: series.length > 1,
          callbacks: {
            title: (items) => periodo(items[0].raw.f, items[0].datasetIndex === 1 ? estado.porId[ind.comparar_con].frecuencia : ind.frecuencia),
            label: (item) => `${series.length > 1 ? item.dataset.label + ": " : ""}${numero(item.raw.y, decimales)} ${ind.unidad}`,
          },
        },
      },
      scales: {
        x: {
          type: "time", grid: { display: false }, border: { display: false },
          ticks: { color: css("--tinta-2"), maxRotation: 0, autoSkipPadding: 22, font: { size: 11 } },
        },
        y: {
          grid: { color: (c) => (c.tick.value === 0 ? css("--tinta-2") : css("--grilla")), drawTicks: false },
          border: { display: false },
          ticks: { color: css("--tinta-2"), font: { size: 11 }, maxTicksLimit: 5, padding: 6,
            callback: (v) => numero(v, Math.abs(v) < 10 && decimales > 0 ? 1 : 0) },
        },
      },
    },
    plugins: [pluginGobiernos],
  });
  grafico._recalcular = () => { grafico.data.datasets = conjuntos(); grafico.update("none"); };
  estado.graficos.push(grafico);
}

function miniGrafico(lienzo, puntos) {
  const color = hex(css("--serie-1"));
  new Chart(lienzo, {
    type: "line",
    data: { datasets: [{ data: recortar(puntos, 10).map((p) => ({ x: new Date(p[0]).getTime(), y: p[1] })),
      borderColor: color, backgroundColor: rellenoAgua(color), fill: "start", borderWidth: 1.6, pointRadius: 0, tension: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, events: [],
      layout: { padding: 0 },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: { x: { type: "time", display: false }, y: { display: false } },
    },
  });
}

function prepararPeriodos() {
  document.querySelectorAll(".periodos button").forEach((b) => {
    b.addEventListener("click", () => {
      estado.anios = Number(b.dataset.anios);
      document.querySelectorAll(".periodos button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      estado.graficos.forEach((g) => g._recalcular());
    });
  });
}

/* ---------- Señales cruzadas ---------- */
function pintarCruces(r) {
  const lista = r.contradicciones || [];
  if (!lista.length) return;
  $("#cruces-caja").hidden = false;
  for (const c of lista) {
    const a = estado.porId[c.a], b = estado.porId[c.b];
    $("#cruces").append(el("li", {},
      el("strong", { text: c.texto }),
      el("span", { class: "nota" }, "Último año · ",
        el("a", { href: `#g-${c.a}`, text: a?.nombre || c.a }), " y ", el("a", { href: `#g-${c.b}`, text: b?.nombre || c.b })),
      el("details", {}, el("summary", { text: "¿Cómo puede ser?" }), el("p", { text: c.explicacion }))));
  }
}

/* ---------- Radar ---------- */
function pintarRadar(rd) {
  if (!rd || !rd.avisos?.length) return;
  $("#radar-caja").hidden = false;
  $("#radar-nota").textContent = `Vigila ${rd.revisadas} series oficiales y avisa solo si algo se sale de lo normal: récords de 5 años o más, o saltos muy fuera de lo habitual.`;
  const caja = $("#radar");
  for (const a of rd.avisos) {
    const lienzo = el("canvas", { "aria-hidden": "true" });
    caja.append(el("article", { class: "senal" },
      el("span", { class: "tipo", text: `${a.tipo} · ${periodo(a.ultima_fecha, a.frecuencia)}` }),
      el("p", { text: a.texto }),
      el("p", { class: "fuente" }, el("a", { href: a.enlace, target: "_blank", rel: "noopener", text: `${(a.fuente || "datos.gob.ar").split(" (")[0]} ↗` })),
      el("span", { class: "sin-revisar", text: "detectado automáticamente, sin revisar" }),
      el("div", { class: "mini" }, lienzo)));
    miniGrafico(lienzo, a.puntos);
  }
  if (rd.otros?.length) {
    $("#radar-caja").append(el("details", { class: "radar-otros" },
      el("summary", { text: `otras ${rd.total_avisos - rd.avisos.length} señales más débiles` }),
      el("ul", {}, rd.otros.map((o) => el("li", {}, el("a", { href: o.enlace, target: "_blank", rel: "noopener", text: o.texto }))))));
  }
}

/* ---------- Países ---------- */
const comparacion = { datos: null, indicador: "crecimiento", elegidos: ["BRA", "CHL", "URY"], grafico: null };

function colorPais(i) { return css(`--pais-${i + 1}`); }

function pintarPaises(p) {
  if (!p) { $("#a-paises").hidden = true; return; }
  comparacion.datos = p;
  $("#saltos").append(el("a", { href: "#a-paises", text: "Región" }));
  const botonesInd = $("#paises-indicadores");
  for (const ind of p.indicadores) {
    const b = el("button", { "aria-pressed": String(ind.id === comparacion.indicador), text: ind.nombre });
    b.addEventListener("click", () => {
      comparacion.indicador = ind.id;
      botonesInd.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      dibujarPaises();
    });
    botonesInd.append(b);
  }
  const botonesPais = $("#paises-lista");
  for (const [codigo, nombre] of Object.entries(p.paises)) {
    if (codigo === "ARG") continue;
    const b = el("button", { "aria-pressed": String(comparacion.elegidos.includes(codigo)), "data-pais": codigo }, el("i"), nombre);
    b.addEventListener("click", () => {
      const ya = comparacion.elegidos.includes(codigo);
      if (ya) comparacion.elegidos = comparacion.elegidos.filter((c) => c !== codigo);
      else {
        comparacion.elegidos.push(codigo);
        if (comparacion.elegidos.length > 3) comparacion.elegidos.shift(); // máximo 3 para que los colores se distingan
      }
      dibujarPaises();
    });
    botonesPais.append(b);
  }
  dibujarPaises();
}

function dibujarPaises() {
  const p = comparacion.datos;
  const ind = p.indicadores.find((i) => i.id === comparacion.indicador);
  const codigos = ["ARG", ...comparacion.elegidos];
  // Color fijo por lugar en la lista elegida: Argentina siempre el primero.
  $("#paises-lista").querySelectorAll("button").forEach((b) => {
    const pos = codigos.indexOf(b.dataset.pais);
    b.setAttribute("aria-pressed", String(pos > 0));
    b.querySelector("i").style.background = pos > 0 ? colorPais(pos) : "transparent";
  });
  const conjuntos = codigos.map((c, i) => {
    const ultimoRealPais = Math.max(...(ind.series[c] || []).filter((x) => !x[2]).map((x) => x[0]));
    const puntos = (ind.series[c] || []).filter((x) => x[0] >= 2010 && x[0] <= ultimoRealPais + 3);
    return {
      label: p.paises[c], data: puntos.map((x) => ({ x: x[0], y: x[1], proyectado: x[2] })),
      borderColor: colorPais(i), backgroundColor: colorPais(i), borderWidth: c === "ARG" ? 3 : 2, tension: 0,
      pointRadius: 2.5, pointHoverRadius: 5, pointBorderColor: css("--fondo"), pointBorderWidth: 1,
      segment: { borderDash: (s) => (s.p1.raw?.proyectado ? [5, 5] : undefined) },
    };
  });
  const ultimoReal = Math.max(...conjuntos.flatMap((d) => d.data.filter((x) => !x.proyectado).map((x) => x.x)));
  $("#pais-titulo").textContent = `${ind.nombre} · ${ind.unidad}`;
  $("#pais-leyenda").replaceChildren(...conjuntos.map((d) => el("span", {}, el("i", { style: `background:${d.borderColor}` }), d.label)),
    el("span", {}, "- - - pronóstico del FMI"));
  $("#pais-fuente").textContent = `${ind.fuente}${ind.fuente.startsWith("FMI") && p.edicion_fmi ? ` · edición ${p.edicion_fmi}` : ""}`;
  const mas = $("#pais-mas");
  mas.replaceChildren(el("summary", { text: "Entender este dato" }), el("p", { text: ind.explicacion }),
    el("p", { text: "Las líneas punteadas son pronósticos del FMI, no datos reales. Cada país mide con sus propios métodos: las comparaciones son aproximadas." }),
    el("details", { class: "subtabla" }, el("summary", { text: "Los números" }),
      el("table", {}, el("thead", {}, el("tr", {}, el("th", { text: "Año" }), ...codigos.map((c) => el("th", { text: p.paises[c] })))),
        el("tbody", {}, [...new Set(conjuntos.flatMap((d) => d.data.map((x) => x.x)))].sort().reverse().slice(0, 12).map((anio) =>
          el("tr", {}, el("td", { text: String(anio) }), ...conjuntos.map((d) => {
            const v = d.data.find((x) => x.x === anio);
            return el("td", { text: v ? `${numero(v.y, Math.abs(v.y) >= 1000 ? 0 : 1)}${v.proyectado ? "*" : ""}` : "—" });
          })))))));
  if (comparacion.grafico) comparacion.grafico.destroy();
  comparacion.grafico = new Chart($("#pais-lienzo"), {
    type: "line", data: { datasets: conjuntos },
    plugins: [{
      id: "pronostico",
      beforeDatasetsDraw(chart) {
        const { ctx, chartArea: a, scales: { x } } = chart;
        const x0 = x.getPixelForValue(ultimoReal + 0.5);
        if (x0 >= a.right) return;
        const g = ctx.createLinearGradient(x0, 0, a.right, 0);
        g.addColorStop(0, "transparent"); g.addColorStop(0.15, css("--banda")); g.addColorStop(1, css("--banda"));
        ctx.save(); ctx.fillStyle = g; ctx.fillRect(x0, a.top, a.right - x0, a.bottom - a.top);
        ctx.fillStyle = css("--tinta-2"); ctx.font = "italic 11px Fraunces, Georgia, serif";
        ctx.fillText("pronóstico", x0 + 10, a.top + 12); ctx.restore();
      },
    }],
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: css("--fondo"), titleColor: css("--tinta"), bodyColor: css("--tinta"),
          borderColor: css("--piedra-borde"), borderWidth: 1, padding: 10, cornerRadius: 12,
          callbacks: {
            title: (items) => `${items[0].raw.x}${items[0].raw.proyectado ? " (pronóstico)" : ""}`,
            label: (item) => `${item.dataset.label}: ${numero(item.raw.y, Math.abs(item.raw.y) >= 1000 ? 0 : 1)} ${ind.unidad}`,
          },
        },
      },
      scales: {
        x: { type: "linear", grid: { display: false }, border: { display: false },
          ticks: { stepSize: 2, color: css("--tinta-2"), callback: (v) => String(v), font: { size: 11 } } },
        y: { grid: { color: (c) => (c.tick.value === 0 ? css("--tinta-2") : css("--grilla")), drawTicks: false }, border: { display: false },
          ticks: { color: css("--tinta-2"), font: { size: 11 }, maxTicksLimit: 6, padding: 6, callback: (v) => numero(v, Math.abs(v) >= 100 ? 0 : 1) } },
      },
    },
  });
}

/* ---------- inicio ---------- */
async function iniciar() {
  try {
    const r = await fetch("data/resumen.json", { cache: "no-cache" }).then((x) => x.json());
    estado.resumen = r;
    r.indicadores.forEach((i) => (estado.porId[i.id] = i));
    pintarEncabezado(r);
    pintarDestacados(r);
    pintarCruces(r);
    fetch("data/radar.json", { cache: "no-cache" }).then((x) => (x.ok ? x.json() : null)).then(pintarRadar).catch(() => {});
    fetch("data/paises.json", { cache: "no-cache" }).then((x) => (x.ok ? x.json() : null)).then(pintarPaises).catch(() => {});
    prepararPeriodos();
    pintarAreas(r);
    await pintarFavoritos(r);
    for (const caja of document.querySelectorAll(".grafico")) await completarTarjeta(caja);
  } catch (e) {
    $("#actualizado").textContent = "No se pudieron cargar los datos. Probá recargar la página.";
    console.error(e);
  }
}
iniciar();
