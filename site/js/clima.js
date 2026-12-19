/* El clima de la app: sale de los indicadores más importantes (los elegís en Ajustes → Clima).
   Cada uno suma 1 si mejoró, 0 si empeoró y ½ si no cambió; el promedio da el clima.
   "Mejoró" se mide contra el período elegido: el dato anterior, hace 1, 2 o 5 años, o desde que asumió el gobierno. */
import { prefs, lectura, restarMeses, valorEn, GOBIERNOS } from "./util.js";
import { entendimiento } from "./tarjetas.js";
import { historia } from "./datos.js";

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

/** Contra qué se compara cada dato para decidir si mejoró. */
export const PERIODOS_CLIMA = [
  { id: "ultimo", nombre: "Último dato", frase: "frente a su dato anterior" },
  { id: "1", nombre: "1 año", frase: "frente a hace 1 año", meses: 12 },
  { id: "2", nombre: "2 años", frase: "frente a hace 2 años", meses: 24 },
  { id: "5", nombre: "5 años", frase: "frente a hace 5 años", meses: 60 },
  { id: "gobierno", nombre: "Desde que asumió", frase: `desde que asumió ${GOBIERNOS.at(-1).nombre}` },
];
export const periodoClima = () => PERIODOS_CLIMA.find((x) => x.id === prefs().climaPeriodo) || PERIODOS_CLIMA[0];

// Historias largas de los datos del clima: se bajan una sola vez, solo si el período las necesita, y al llegar se redibuja
const historias = {}, pedidas = new Set();
function pedirHistorias(ids) {
  const faltan = ids.filter((id) => !pedidas.has(id));
  if (!faltan.length) return;
  faltan.forEach((id) => pedidas.add(id));
  Promise.all(faltan.map(async (id) => { historias[id] = (await historia(id).catch(() => null)) || []; }))
    .then(() => window.dispatchEvent(new Event("redibujar")));
}

/** Tono de un dato según el período del clima (si falta la base, usa el dato anterior). */
function tonoEnPeriodo(ind, per) {
  if (per.id === "ultimo") return entendimiento(ind).tono;
  const e = ind.estado;
  let base = null;
  if (per.id === "1") base = e.hace_un_anio?.[1];
  else {
    const fecha = per.id === "gobierno" ? GOBIERNOS.at(-1).desde : restarMeses(e.ultima_fecha, per.meses);
    base = historias[ind.id] ? valorEn(historias[ind.id], fecha)?.[1] : null;
  }
  return base == null ? entendimiento(ind).tono : lectura(ind, base, e.ultimo_valor).tono;
}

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
  const ids = indicadoresDelClima(), per = periodoClima();
  if (per.id !== "ultimo" && per.id !== "1") pedirHistorias(ids);
  const detalle = ids.map((id) => visibles.find((i) => i.id === id)).filter(Boolean).map((ind) => ({ ind, tono: tonoEnPeriodo(ind, per) }));
  const puntos = detalle.map((x) => (x.tono === "bueno" ? 1 : x.tono === "malo" ? 0 : 0.5));
  const puntaje = puntos.length ? puntos.reduce((a, b) => a + b, 0) / puntos.length : 0.5;
  const nivelIdx = NIVELES.findIndex((n) => puntaje >= n.desde);
  const nivel = NIVELES[nivelIdx];
  const bien = detalle.filter((x) => x.tono === "bueno").length, mal = detalle.filter((x) => x.tono === "malo").length;
  return { puntaje, nivel: nivelIdx, nombre: nivel.nombre, detalle, bien, mal,
    texto: `clima ${nivel.nombre}: de ${detalle.length} datos clave, ${bien} ${bien === 1 ? "mejoró" : "mejoraron"} y ${mal} ${mal === 1 ? "empeoró" : "empeoraron"} ${per.frase}` };
}
