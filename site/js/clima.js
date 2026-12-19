/* El clima de la app: sale de los indicadores más importantes (los elegís en Ajustes → Clima).
   Cada uno suma 1 si su último movimiento fue para bien, 0 si fue para mal y ½ si no cambió; el promedio da el clima. */
import { prefs } from "./util.js";
import { entendimiento } from "./tarjetas.js";

/** De fábrica: los datos que están en el dibujo + reservas y desempleo. */
export const CLIMA_BASE = ["inflacion_mensual", "riesgo_pais", "pobreza", "salario_real", "emae", "resultado_financiero", "reservas", "desempleo"];

export const NIVELES = [
  { id: "despejado", nombre: "despejado", desde: 0.85, texto: "sol, sin nubes y con pájaros: casi todo viene bien" },
  { id: "nubes", nombre: "sol con nubes", desde: 0.65, texto: "la mayoría viene bien" },
  { id: "gris", nombre: "gris", desde: 0.5, texto: "mitad y mitad" },
  { id: "lluvia", nombre: "lluvioso", desde: 0.35, texto: "más datos vienen mal que bien" },
  { id: "tormenta", nombre: "tormenta", desde: 0.2, texto: "casi todo viene mal" },
  { id: "tornado", nombre: "tornado", desde: -1, texto: "todo viene mal" },
];

export const indicadoresDelClima = () => prefs().climaIndicadores || CLIMA_BASE;

export function climaDe(visibles) {
  const ids = indicadoresDelClima();
  const detalle = ids.map((id) => visibles.find((i) => i.id === id)).filter(Boolean).map((ind) => ({ ind, tono: entendimiento(ind).tono }));
  const puntos = detalle.map((x) => (x.tono === "bueno" ? 1 : x.tono === "malo" ? 0 : 0.5));
  const puntaje = puntos.length ? puntos.reduce((a, b) => a + b, 0) / puntos.length : 0.5;
  const nivelIdx = NIVELES.findIndex((n) => puntaje >= n.desde);
  const nivel = NIVELES[nivelIdx];
  const bien = detalle.filter((x) => x.tono === "bueno").length, mal = detalle.filter((x) => x.tono === "malo").length;
  return { puntaje, nivel: nivelIdx, nombre: nivel.nombre, detalle, bien, mal,
    texto: `clima ${nivel.nombre}: de ${detalle.length} datos clave, ${bien} mejoraron y ${mal} empeoraron` };
}
