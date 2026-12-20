/* Pulso del país y nota por gobierno.

PULSO: para cada indicador guía se calcula qué tan bueno es cada mes comparado con su propia
historia desde 2016 (puntaje z: 0 = su promedio; +1 = un desvío mejor de lo normal). Si para el
indicador "mejor" es que baje (inflación, desempleo), se da vuelta el signo. El pulso es el
promedio de esos puntajes: una sola línea que dice si el conjunto está mejor o peor que lo habitual.

NOTA: para cada gobierno, cuánto se movió cada indicador (en desvíos) entre que asumió y el final
(o hoy). Cada indicador va de 0 a 10 (5 = quedó igual; 10 = mejoró 2 desvíos o más). La nota es el
promedio ponderado con los pesos que elige el usuario. Es transparente: se muestra el desglose.
*/
import { GOBIERNOS, valorEn, restarMeses } from "./util.js";

export const GUIAS = [
  "inflacion_mensual", "salario_real", "emae", "desempleo", "pobreza", "resultado_financiero",
  "reservas", "riesgo_pais", "asalariados_privados", "deuda_pbi", "consumo", "informalidad",
];

const MESES_VIGENCIA = { diaria: 1, mensual: 2, trimestral: 4, semestral: 7, anual: 13 };

function mesesEntre(desde, hasta) {
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}

function grillaMensual(desde, hasta) {
  const salida = [];
  let [a, m] = desde.split("-").map(Number);
  const [af, mf] = hasta.split("-").map(Number);
  while (a < af || (a === af && m <= mf)) {
    salida.push(`${a}-${String(m).padStart(2, "0")}-01`);
    m += 1; if (m === 13) { m = 1; a += 1; }
  }
  return salida;
}

/** Lleva una serie a una grilla mensual: último valor conocido, si no es demasiado viejo. */
function aMensual(puntos, frecuencia, grilla, reales) {
  const porMes = new Map();
  for (const [f, v] of puntos) porMes.set(f.slice(0, 7), v); // en series diarias queda el último del mes
  const ordenados = [...porMes.entries()].sort();
  reales?.push(...ordenados.map(([m]) => `${m}-01`)); // los meses con dato de verdad (los demás se completan con el último)
  const salida = new Map();
  let j = -1;
  for (const mes of grilla) {
    while (j + 1 < ordenados.length && ordenados[j + 1][0] <= mes.slice(0, 7)) j++;
    if (j >= 0 && mesesEntre(ordenados[j][0] + "-01", mes) < MESES_VIGENCIA[frecuencia]) salida.set(mes, ordenados[j][1]);
  }
  return salida;
}

function media(v) { return v.reduce((a, b) => a + b, 0) / v.length; }
function desvio(v) { const m = media(v); return Math.sqrt(media(v.map((x) => (x - m) ** 2))) || 1; }

/** Devuelve { grilla, puntajes: {id: Map(mes -> z)}, pulso: [[mes, valor, cantidad]] } */
export function calcularPulso(indicadores, series) {
  const guias = GUIAS.map((id) => indicadores.find((i) => i.id === id)).filter((i) => i && series[i.id]?.length);
  const fin = guias.map((i) => series[i.id].at(-1)[0]).sort().at(-1);
  const grilla = grillaMensual("2016-01-01", fin);
  const puntajes = {}, ultimoReal = {};
  for (const ind of guias) {
    const reales = [];
    const mensual = aMensual(series[ind.id], ind.frecuencia, grilla, reales);
    ultimoReal[ind.id] = reales.filter((m) => mensual.has(m)).at(-1);
    const valores = [...mensual.values()];
    if (valores.length < 12) continue;
    const m = media(valores), d = desvio(valores), signo = ind.mejor === "baja" ? -1 : 1;
    puntajes[ind.id] = new Map([...mensual].map(([mes, v]) => [mes, signo * (v - m) / d]));
  }
  const pulso = [];
  for (const mes of grilla) {
    const zs = Object.values(puntajes).map((p) => p.get(mes)).filter((z) => z != null);
    if (zs.length >= 6) pulso.push([mes, media(zs), zs.length]);
  }
  return { grilla, puntajes, pulso, guias, ultimoReal };
}

/** Nota 0-10 por gobierno, con desglose por indicador. pesos: {id: 0..3} (por defecto 1).
    Cada gobierno se mide desde el mes ANTERIOR a que asumió (el mes de la asunción ya es en parte suyo: la inflación de
    dic-2023 no es "la que recibió") hasta el mes anterior a que se fue, o hasta el último dato real de cada indicador. */
export function calcularNotas(calculo, indicadores, pesos = {}, gobiernos = GOBIERNOS) {
  const { puntajes, ultimoReal = {} } = calculo;
  return gobiernos.map((g) => {
    const desglose = [];
    for (const [id, mapa] of Object.entries(puntajes)) {
      const meses = [...mapa.keys()].sort();
      const pares = meses.map((m) => [m, mapa.get(m)]);
      const finMes = g.hasta ? restarMeses(g.hasta.slice(0, 7) + "-01", 1) : (ultimoReal[id] || meses.at(-1));
      const desdeMes = g.meses ? restarMeses(finMes, g.meses) : restarMeses(g.desde.slice(0, 7) + "-01", 1);
      // Si el gobierno empezó antes de los datos (Macri, dic-2015), se usa el primer dato disponible.
      const inicio = valorEn(pares, desdeMes) || (!g.meses && pares[0] && (!g.hasta || pares[0][0] < g.hasta) ? pares[0] : null);
      const fin = valorEn(pares, finMes);
      if (!inicio || !fin || inicio[0] === fin[0]) continue;
      const delta = Math.max(-2, Math.min(2, fin[1] - inicio[1]));
      const peso = pesos[id] ?? 1;
      const ind = indicadores.find((i) => i.id === id);
      desglose.push({ id, nombre: ind?.nombre || id, delta, nota: 5 + delta * 2.5, peso, desde: inicio[0], hasta: fin[0] });
    }
    const totalPeso = desglose.reduce((a, d) => a + d.peso, 0);
    const nota = totalPeso ? desglose.reduce((a, d) => a + d.nota * d.peso, 0) / totalPeso : null;
    return { ...g, nota, desglose: desglose.sort((a, b) => b.delta - a.delta) };
  });
}

/** La misma nota, pero para los últimos N meses (lo que marca la rueda), no para un gobierno: cada indicador se mide
    desde su último dato real hacia atrás (así no entra como "quedó igual" un mes que todavía no salió). */
/** La nota que muestra el sol del inicio, según el plazo de la rueda (UNA sola cuenta para el sol, la imagen para
    compartir y "Nota en datos": si no, mostraban números distintos). per = periodoActual(). */
export function notaDelSol(calculo, indicadores, pesos, per) {
  if (per.id === "def") return { ...calcularNotas(calculo, indicadores, pesos).at(-1), rotulo: "Nota de gestión del gobierno actual" };
  if (per.gobierno) return { ...calcularNotas(calculo, indicadores, pesos, [per.gobierno])[0], rotulo: `Nota de ${per.corto}` };
  return { ...notaDelPeriodo(calculo, indicadores, pesos, per.meses), rotulo: `Nota del período elegido en la rueda (${per.corto})` };
}

export function notaDelPeriodo(calculo, indicadores, pesos, meses) {
  return calcularNotas(calculo, indicadores, pesos, [{ id: "periodo", nombre: "período", meses, hasta: null }])[0];
}

export function textoPulso(valor) {
  if (valor == null) return "sin datos";
  if (valor > 0.6) return "muy por encima de lo habitual";
  if (valor > 0.2) return "mejor que lo habitual";
  if (valor > -0.2) return "en su promedio";
  if (valor > -0.6) return "peor que lo habitual";
  return "muy por debajo de lo habitual";
}
