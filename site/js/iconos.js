/* Íconos de línea (SVG propios, sin dependencias). */
const TRAZOS = {
  indicadores: '<path d="M4 19V9M9 19V5M14 19v-7M19 19V8"/>',
  alertas: '<path d="M12 4 3 19h18L12 4z"/><path d="M12 10v4M12 16.5v.5"/>',
  analisis: '<circle cx="8" cy="9" r="4"/><circle cx="15" cy="14" r="5"/>',
  futuro: '<path d="M4 17 9 12l3 3 7-8"/><path d="M15 7h4v4"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".6"/><circle cx="4.5" cy="12" r=".6"/><circle cx="4.5" cy="18" r=".6"/>',
  buscar: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  ajustes: '<path d="M10.3 2.8h3.4l.5 2.6 1.8.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.8 2.6.5v3.4l-2.6.5-.8 1.8 1.5 2.2-2.4 2.4-2.2-1.5-1.8.8-.5 2.6h-3.4l-.5-2.6-1.8-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.8-2.6-.5v-3.4l2.6-.5.8-1.8-1.5-2.2 2.4-2.4 2.2 1.5 1.8-.8z"/><circle cx="12" cy="12" r="3.2"/>',
  diario: '<path d="M4 5h12v14H6a2 2 0 0 1-2-2z"/><path d="M16 9h4v8a2 2 0 0 1-2 2H6"/><path d="M7 9h6M7 12.500h6M7 16h4"/>',
  novedades: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  volver: '<path d="M15 5 8 12l7 7"/>',
  inicio: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  roja: '<path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 20h14"/>',
  cruces: '<path d="M5 5l14 14M19 5 5 19"/>',
  radar: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>',
  gobiernos: '<path d="M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10l9-6 9 6z"/>',
  nota: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.6 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  region: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16"/>',
  pronosticos: '<path d="M4 18c3-6 6-9 9-9 2 0 4 1 7 3"/><path d="M4 6h4M4 10h2"/>',
  ia: '<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 4v3M9 12h.01M15 12h.01M9 15h6"/>',
  inversiones: '<path d="M4 18h16"/><path d="M6 15l4-4 3 3 5-6"/><circle cx="18" cy="8" r="1.5"/>',
  estadisticas: '<path d="M4 20V4M4 20h16"/><path d="M8 16l3-4 3 2 4-6"/>',
  compartir: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 12v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6"/>',
  pais: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/>',
};

export function icono(nombre) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icono");
  svg.innerHTML = TRAZOS[nombre] || TRAZOS.chevron;
  return svg;
}
