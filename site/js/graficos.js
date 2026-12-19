/* Gráficos. La línea del dato nunca se suaviza (sería inventar valores): lo orgánico va alrededor. */
import { css, numero, periodo, GOBIERNOS, MESES } from "./util.js";

const graficos = new Map(); // lienzo -> Chart, para poder destruirlos al cambiar de pantalla

export function destruirTodos() {
  for (const g of graficos.values()) g.destroy();
  graficos.clear();
}

const hex = (c) => (c && c.startsWith("#") && c.length === 7 ? c : "#0086a0");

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
  const g = new Chart(lienzo, {
    type: "line",
    data: {
      datasets: series.map((s) => ({
        label: s.nombre,
        data: s.puntos.map((p) => ({ x: new Date(p[0] + "T12:00:00").getTime(), y: p[1], f: p[0] })),
        borderColor: s.color, backgroundColor: s.agua ? rellenoAgua(s.color) : s.color,
        fill: s.agua ? "start" : false, borderWidth: s.grosor || 2, tension: 0,
        pointRadius: s.puntos.length < 40 ? 3 : 0, pointHoverRadius: 5,
        pointBackgroundColor: s.color, pointBorderColor: css("--fondo"), pointBorderWidth: 1.5, spanGaps: true,
        _frecuencia: s.frecuencia || frecuencia,
      })),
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

export function mini(lienzo, puntos, color = css("--serie-1")) {
  graficos.get(lienzo)?.destroy();
  const g = new Chart(lienzo, {
    type: "line",
    data: { datasets: [{ data: puntos.map((p) => ({ x: new Date(p[0]).getTime(), y: p[1] })),
      borderColor: color, backgroundColor: rellenoAgua(color, "55"), fill: "start", borderWidth: 1.6, pointRadius: 0, tension: 0 }] },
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
