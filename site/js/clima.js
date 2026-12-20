/* El clima de la app: sale de los indicadores más importantes (los elegís en Ajustes → Clima).
   Cada uno suma 1 si mejoró, 0 si empeoró y ½ si no cambió; el promedio da el clima.
   "Mejoró" se mide en el plazo que elige la rueda del inicio (js/periodo.js). */
import { prefs } from "./util.js";
import { entendimiento } from "./tarjetas.js";
import { periodoActual } from "./periodo.js";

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

/** Clima elegido a mano (Ajustes → Clima): null = automático, si no el número de nivel (0 mejor … 5 peor). */
export const climaManual = () => (Number.isInteger(prefs().climaManual) ? prefs().climaManual : null);
const PUNTAJE_DE_NIVEL = [0.95, 0.75, 0.56, 0.42, 0.27, 0.1];

export function climaDe(visibles) {
  const auto = climaAutomatico(visibles), manual = climaManual();
  if (manual == null) return auto;
  const n = NIVELES[manual];
  return { ...auto, puntaje: PUNTAJE_DE_NIVEL[manual], nivel: manual, nombre: n.nombre, manual: true,
    texto: `clima ${n.nombre} (elegido a mano; según los datos sería ${auto.nombre})` };
}

export function climaAutomatico(visibles) {
  const ids = indicadoresDelClima();
  return climaDeLista(ids.map((id) => visibles.find((i) => i.id === id)).filter(Boolean), "datos clave");
}

/** El clima propio del valle (la solapa "El país por áreas"): mira TODOS los indicadores, en el plazo de la rueda.
    Los que no tienen un "mejor" (ni subir ni bajar es bueno) no cuentan. No usa el clima elegido a mano. */
export function climaDeTodos(visibles) {
  return climaDeLista(visibles.filter((i) => entendimiento(i).tono !== "neutro"), "datos");
}

function climaDeLista(lista, nombreLista) {
  const per = periodoActual();
  const detalle = lista.map((ind) => ({ ind, l: entendimiento(ind) })).filter((x) => !x.l.sinDatos).map(({ ind, l }) => ({ ind, tono: l.tono }));
  const puntos = detalle.map((x) => (x.tono === "bueno" ? 1 : x.tono === "malo" ? 0 : 0.5));
  const puntaje = puntos.length ? puntos.reduce((a, b) => a + b, 0) / puntos.length : 0.5;
  const nivelIdx = NIVELES.findIndex((n) => puntaje >= n.desde);
  const nivel = NIVELES[nivelIdx];
  const bien = detalle.filter((x) => x.tono === "bueno").length, mal = detalle.filter((x) => x.tono === "malo").length;
  return { puntaje, nivel: nivelIdx, nombre: nivel.nombre, detalle, bien, mal,
    texto: `clima ${nivel.nombre}: de ${detalle.length} ${nombreLista}, ${bien} ${bien === 1 ? "mejoró" : "mejoraron"} y ${mal} ${mal === 1 ? "empeoró" : "empeoraron"} ${per.cuando}` };
}
