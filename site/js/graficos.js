/* Gráficos. La línea del dato nunca se suaviza (sería inventar valores): lo orgánico va alrededor. */
import { css, numero, periodo, GOBIERNOS, MESES } from "./util.js";

const graficos = new Map(); // lienzo -> Chart, para poder destruirlos al cambiar de pantalla

export function destruirTodos() {
  for (const g of graficos.values()) g.destroy();
  graficos.clear();
}

const hex = (c) => (c && c.startsWith("#") && c.length === 7 ? c : "#888888");

/** Relleno tipo agua: degradé que se aclara hacia el fondo. */
export function rellenoAgua(color, fuerza = "44") {
  return (contexto) => {
    const { ctx, chartArea } = contexto.chart;
    if (!chartArea) return "transparent";
    const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    g.addColorStop(0, hex(color) + fuerza);
    g.addColorStop(1, hex(color) + "00");
    return g;
  };
}

/**
 * Color por tramo según si el cambio fue bueno o malo (no según si sube o baja).
 * mejor: "sube" | "baja". modo "tendencia": mira hacia dónde va la línea (suavizado para que
 * no parpadee mes a mes); modo "signo": arriba de cero es bueno si mejor = "sube".
 * Devuelve un color por tramo (entre el punto i y el i+1).
 */
export function coloresPorTramo(valores, mejor, { modo = "tendencia", ventana = null } = {}) {
  const bueno = css("--linea-bueno"), malo = css("--linea-malo"), neutro = css("--neutro");
  const n = valores.length;
  if (!mejor || n < 2) return Array(Math.max(n - 1, 0)).fill(neutro);
  if (modo === "signo") {
    return valores.slice(1).map((v, i) => {
      const m = (valores[i] + v) / 2;
      return m === 0 ? neutro : (m > 0) === (mejor === "sube") ? bueno : malo;
    });
  }
  const w = ventana || Math.max(1, Math.round(n / 30));
  const prom = (a, b) => { let t = 0, k = 0; for (let j = Math.max(0, a); j <= Math.min(n - 1, b); j++) { t += valores[j]; k++; } return t / k; };
  const rango = Math.max(...valores) - Math.min(...valores) || 1;
  const salida = [];
  let ultimo = neutro;
  for (let i = 0; i < n - 1; i++) {
    const t = prom(i + 1, i + w) - prom(i - w + 1, i);
    if (Math.abs(t) > rango * 0.002) ultimo = (t > 0) === (mejor === "sube") ? bueno : malo;
    salida.push(ultimo);
  }
  // Los primeros tramos sin dirección toman la del primero que la tiene
  const primero = salida.find((c) => c !== neutro) || neutro;
  for (let i = 0; i < salida.length && salida[i] === neutro; i++) salida[i] = primero;
  return salida;
}

/** Franjas de gobierno con bordes que se desvanecen. */
const pluginGobiernos = {
  id: "gobiernos",
  beforeDatasetsDraw(chart, _a, opciones) {
    if (!opciones?.activo) return;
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

function tooltipBase() {
  return {
    backgroundColor: css("--fondo"), titleColor: css("--tinta"), bodyColor: css("--tinta"),
    borderColor: css("--piedra-borde"), borderWidth: 1, padding: 10, cornerRadius: 14,
  };
}

/**
 * Gráfico de línea temporal.
 * series: [{nombre, puntos:[[fecha, valor]], color, agua, frecuencia}]
 */
export function lineaTiempo(lienzo, series, { unidad = "", decimales = 1, gobiernos = true, frecuencia = "mensual", cero = true } = {}) {
  graficos.get(lienzo)?.destroy();
  if (!window.Chart) return null; // sin la librería de gráficos (no cargó): la pantalla sigue, sin el gráfico
  const g = new Chart(lienzo, {
    type: "line",
    data: {
      datasets: series.map((s) => {
        const tramos = s.mejor !== undefined ? coloresPorTramo(s.puntos.map((p) => p[1]), s.mejor, { modo: s.modo }) : null;
        const colorPunto = (c) => (tramos ? tramos[Math.max(0, Math.min(tramos.length - 1, c.dataIndex - 1))] : s.color);
        return {
          label: s.nombre,
          data: s.puntos.map((p) => ({ x: new Date(p[0] + "T12:00:00").getTime(), y: p[1], f: p[0] })),
          borderColor: tramos ? css("--neutro") : s.color,
          segment: tramos ? { borderColor: (c) => tramos[c.p0DataIndex] } : undefined,
          backgroundColor: s.agua ? rellenoAgua(tramos ? css("--neutro") : s.color, tramos ? "22" : "44") : s.color,
          fill: s.agua ? "start" : false, borderWidth: s.grosor || (tramos ? 2.4 : 2), tension: 0,
          pointRadius: s.puntos.length < 40 ? 3 : 0, pointHoverRadius: 5,
          pointBackgroundColor: colorPunto, pointHoverBackgroundColor: colorPunto, pointBorderColor: css("--fondo"), pointBorderWidth: 1.5, spanGaps: true,
          _frecuencia: s.frecuencia || frecuencia,
        };
      }),
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 500, easing: "easeOutQuart" }, normalized: true,
      interaction: { mode: "nearest", axis: "x", intersect: false },
      plugins: {
        legend: { display: false },
        gobiernos: { activo: gobiernos },
        tooltip: {
          ...tooltipBase(), displayColors: series.length > 1,
          callbacks: {
            title: (items) => periodo(items[0].raw.f, items[0].dataset._frecuencia),
            label: (item) => `${series.length > 1 ? item.dataset.label + ": " : ""}${numero(item.raw.y, decimales)} ${unidad}`,
          },
        },
      },
      scales: {
        x: { type: "time", grid: { display: false }, border: { display: false },
          ticks: { color: css("--tinta-2"), maxRotation: 0, autoSkipPadding: 22, font: { size: 11 },
            callback: (v) => { const d = new Date(v); return `${MESES[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`; } } },
        y: {
          grid: { color: (c) => (cero && c.tick.value === 0 ? css("--tinta-2") : css("--grilla")), drawTicks: false },
          border: { display: false },
          ticks: { color: css("--tinta-2"), font: { size: 11 }, maxTicksLimit: 5, padding: 6,
            callback: (v) => numero(v, Math.abs(v) < 1 && decimales > 1 ? 2 : Math.abs(v) < 10 && decimales > 0 ? 1 : 0) },
        },
      },
    },
    plugins: [pluginGobiernos],
  });
  graficos.set(lienzo, g);
  return g;
}

/**
 * Mini curva. Segundo argumento: un color fijo, o { mejor } para pintar cada tramo
 * de verde (mejoró) o coral (empeoró).
 */
export function mini(lienzo, puntos, opcion = css("--neutro")) {
  graficos.get(lienzo)?.destroy();
  if (!window.Chart) return null; // sin la librería de gráficos: la pantalla sigue, sin el gráfico
  const semantico = typeof opcion === "object" && opcion !== null;
  const tramos = semantico ? coloresPorTramo(puntos.map((p) => p[1]), opcion.mejor, { ventana: Math.max(1, Math.round(puntos.length / 10)) }) : null;
  const final = tramos?.at(-1) || (semantico ? css("--neutro") : opcion);
  const g = new Chart(lienzo, {
    type: "line",
    data: { datasets: [{ data: puntos.map((p) => ({ x: new Date(p[0]).getTime(), y: p[1] })),
      borderColor: final, segment: tramos ? { borderColor: (c) => tramos[c.p0DataIndex] } : undefined,
      backgroundColor: rellenoAgua(final, "40"), fill: "start", borderWidth: 1.8, pointRadius: 0, tension: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, events: [],
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: { x: { type: "time", display: false }, y: { display: false } },
    },
  });
  graficos.set(lienzo, g);
  return g;
}

/** Gráfico anual por país (FMI/Banco Mundial), con pronósticos punteados. */
export function lineaAnual(lienzo, conjuntos, { unidad = "", ultimoReal } = {}) {
  graficos.get(lienzo)?.destroy();
  if (!window.Chart) return null; // sin la librería de gráficos (no cargó): la pantalla sigue, sin el gráfico
  const g = new Chart(lienzo, {
    type: "line",
    data: { datasets: conjuntos.map((d) => ({
      label: d.nombre, data: d.puntos.map((x) => ({ x: x[0], y: x[1], proyectado: x[2] })),
      borderColor: d.color, backgroundColor: d.color, borderWidth: d.grosor || 2, tension: 0,
      pointRadius: 2.5, pointHoverRadius: 5, pointBorderColor: css("--fondo"), pointBorderWidth: 1,
      segment: { borderDash: (s) => (s.p1.raw?.proyectado ? [5, 5] : undefined) },
    })) },
    plugins: [{
      id: "pronostico",
      beforeDatasetsDraw(chart) {
        if (ultimoReal == null) return;
        const { ctx, chartArea: a, scales: { x } } = chart;
        const x0 = x.getPixelForValue(ultimoReal + 0.5);
        if (x0 >= a.right) return;
        const grad = ctx.createLinearGradient(x0, 0, a.right, 0);
        grad.addColorStop(0, "transparent"); grad.addColorStop(0.15, css("--banda")); grad.addColorStop(1, css("--banda"));
        ctx.save(); ctx.fillStyle = grad; ctx.fillRect(x0, a.top, a.right - x0, a.bottom - a.top);
        ctx.fillStyle = css("--tinta-2"); ctx.font = "italic 11px Fraunces, Georgia, serif";
        ctx.fillText("pronóstico", x0 + 10, a.top + 12); ctx.restore();
      },
    }],
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { ...tooltipBase(), callbacks: {
          title: (items) => `${items[0].raw.x}${items[0].raw.proyectado ? " (pronóstico)" : ""}`,
          label: (item) => `${item.dataset.label}: ${numero(item.raw.y, Math.abs(item.raw.y) >= 1000 ? 0 : 1)} ${unidad}`,
        } },
      },
      scales: {
        x: { type: "linear", grid: { display: false }, border: { display: false },
          ticks: { stepSize: 2, color: css("--tinta-2"), callback: (v) => String(v), font: { size: 11 } } },
        y: { grid: { color: (c) => (c.tick.value === 0 ? css("--tinta-2") : css("--grilla")), drawTicks: false }, border: { display: false },
          ticks: { color: css("--tinta-2"), font: { size: 11 }, maxTicksLimit: 6, padding: 6, callback: (v) => numero(v, Math.abs(v) >= 100 ? 0 : 1) } },
      },
    },
  });
  graficos.set(lienzo, g);
  return g;
}

/** Barras horizontales (ranking de cambios, desglose de la nota). */
export function barras(lienzo, etiquetas, valores, colores, { sufijo = "", min, max } = {}) {
  graficos.get(lienzo)?.destroy();
  if (!window.Chart) return null; // sin la librería de gráficos (no cargó): la pantalla sigue, sin el gráfico
  const g = new Chart(lienzo, {
    type: "bar",
    data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: colores, borderRadius: 8, borderSkipped: false, barThickness: 14 }] },
    options: {
      indexAxis: "y", responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
      plugins: { legend: { display: false }, tooltip: { ...tooltipBase(), callbacks: { label: (i) => `${numero(i.raw, 1)}${sufijo}` } } },
      scales: {
        x: { min, max, grid: { color: (c) => (c.tick.value === 0 ? css("--tinta-2") : css("--grilla")), drawTicks: false }, border: { display: false },
          ticks: { color: css("--tinta-2"), font: { size: 10 } } },
        y: { grid: { display: false }, border: { display: false }, ticks: { color: css("--tinta"), font: { size: 11 } } },
      },
    },
  });
  graficos.set(lienzo, g);
  return g;
}
