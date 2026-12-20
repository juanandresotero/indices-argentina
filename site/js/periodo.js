/* El plazo con el que se mira todo: si un dato "mejoró" o "empeoró" se decide comparando el último valor
   contra otro anterior. Opciones de la rueda del inicio (también en Ajustes):
   - Por defecto (de fábrica, como siempre): cada dato contra su dato anterior; los diarios, contra hace un año.
   - Últimos datos: todos contra su dato anterior (también los diarios: contra el día anterior).
   - 1 mes, y de 1 a 12 años.
   Mueve juntos las flechas, los colores, el valle y el clima. */
import { prefs, restarMeses, valorEn, periodo } from "./util.js";
import { historia, serie } from "./datos.js";

export const PERIODOS = [
  // "rueda": el nombre corto en inglés para que entre en la rueda (pedido del usuario); el resto de la app sigue en castellano
  { id: "def", corto: "Por defecto", rueda: "Default", cuando: "frente al dato anterior (los diarios, frente a hace un año)" },
  { id: "ult", corto: "Últimos datos", rueda: "Latest", cuando: "frente al dato anterior", meses: 1 },
  { id: "1m", corto: "1 mes", rueda: "1 month", cuando: "frente al dato anterior", meses: 1 },
  ...Array.from({ length: 12 }, (_, i) => ({ id: String(12 * (i + 1)), corto: i ? `${i + 1} años` : "1 año", rueda: i ? `${i + 1} years` : "1 year", cuando: i ? `en ${i + 1} años` : "en un año", meses: 12 * (i + 1) })),
];
// Nombres viejos (antes el plazo era solo para el clima, y hubo un "desde que asumió")
const VIEJOS = { ultimo: "ult", 1: "12", 2: "24", 5: "60", gobierno: "36", gob: "36" };

export function periodoActual() {
  const p = prefs(), id = VIEJOS[p.periodo] ?? p.periodo ?? VIEJOS[p.climaPeriodo] ?? "def";
  return PERIODOS.find((x) => x.id === id) || PERIODOS[0];
}

// Historias largas (un dato por mes desde 2002): se bajan solo si el plazo las necesita, todas juntas, y al llegar se redibuja
const historias = {}, pedidas = new Set();
let tanda = null;
// Los diarios: la serie diaria (desde 2016) y, para más atrás, la historia larga (que tiene un solo dato por mes:
// usarla para "hace un mes" daba una base de hasta 49 días atrás y podía dar vuelta la flecha).
async function traer(id, diaria, conHistoria) {
  const larga = (await (conHistoria === false ? serie(id) : historia(id)).catch(() => null)) || [];
  if (!diaria) return larga;
  const diario = (await serie(id).catch(() => null)) || [];
  return diario.length ? [...larga.filter((p) => p[0] < diario[0][0]), ...diario] : larga;
}
function pedir(id, diaria, conHistoria) {
  if (pedidas.has(id)) return;
  pedidas.add(id);
  tanda ??= new Map();
  tanda.set(id, [diaria, conHistoria]);
  if (tanda.size === 1) setTimeout(() => {
    const lista = [...tanda]; tanda = null;
    Promise.all(lista.map(async ([x, [d, h]]) => { historias[x] = await traer(x, d, h); }))
      .then(() => window.dispatchEvent(new Event("redibujar")));
  }, 0);
}
const mesesEntre = (a, b) => { const [a1, m1] = a.split("-").map(Number), [a2, m2] = b.split("-").map(Number); return (a2 - a1) * 12 + (m2 - m1); };

const ANTERIOR = (e) => ({ valor: e.anterior_valor, cuando: "frente al dato anterior", rotulo: "vs. anterior" });
// "Hace un año" a veces es más (series que pasaron de anuales a trimestrales): entonces se dice desde cuándo
const UN_ANIO = (e, ind) => {
  const h = e.hace_un_anio;
  if (h && e.ultima_fecha && mesesEntre(h[0], e.ultima_fecha) > 14) { const desde = periodo(h[0], ind.frecuencia); return { valor: h[1], cuando: `desde ${desde}`, rotulo: `vs. ${desde}` }; }
  return { valor: h?.[1], cuando: "en un año", rotulo: "en 1 año" };
};

/** Contra qué valor se compara el dato en el plazo elegido, y cómo se dice ("en un año"). */
export function baseEnPeriodo(ind) {
  const e = ind.estado, per = periodoActual(), diaria = ind.frecuencia === "diaria";
  // Por defecto, los diarios y los que cambian con la época del año (desempleo, pobreza: vienen sin desestacionalizar)
  // se comparan contra hace un año; el resto, contra su dato anterior
  if (per.id === "def") return diaria || ind.estacional ? UN_ANIO(e, ind) : ANTERIOR(e);
  if (per.id === "ult") return ANTERIOR(e);
  // 1 mes: para los datos mensuales (o más lentos) es el dato anterior; para los diarios, hace un mes
  if (per.id === "1m" && !diaria) return ANTERIOR(e);
  if (per.id === "12") return UN_ANIO(e, ind);
  const fecha = restarMeses(e.ultima_fecha, per.meses);
  if (!historias[ind.id]) {
    pedir(ind.id, diaria, ind.con_historia);
    return diaria ? UN_ANIO(e, ind) : ANTERIOR(e); // mientras llega la historia, lo de siempre
  }
  // Comparar contra la historia de 2007-2015 sería comparar contra datos del INDEC intervenido (precios, pobreza, empleo):
  // en esos indicadores, mejor decir que no hay con qué
  if (ind.confiable_desde && fecha < ind.confiable_desde) return { valor: null, cuando: per.cuando, rotulo: `sin datos confiables de hace ${per.corto}` };
  const punto = valorEn(historias[ind.id], fecha);
  return { valor: punto ? punto[1] : null, cuando: per.id === "1m" ? "en un mes" : per.cuando, rotulo: `en ${per.corto}` };
}
