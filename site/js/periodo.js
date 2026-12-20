/* El plazo con el que se mira todo: si un dato "mejoró" o "empeoró" se decide comparando el último valor
   contra otro anterior. Opciones de la rueda del inicio (también en Ajustes):
   - Por defecto (de fábrica, como siempre): cada dato contra su dato anterior; los diarios, contra hace un año.
   - Últimos datos: todos contra su dato anterior (también los diarios: contra el día anterior).
   - 1 mes, y de 1 a 12 años.
   Mueve juntos las flechas, los colores, el valle y el clima. */
import { prefs, restarMeses, valorEn } from "./util.js";
import { historia } from "./datos.js";

export const PERIODOS = [
  // "rueda": el nombre corto en inglés para que entre en la rueda (pedido del usuario); el resto de la app sigue en castellano
  { id: "def", corto: "Por defecto", rueda: "Default", cuando: "frente al dato anterior" },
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
function pedir(id) {
  if (pedidas.has(id)) return;
  pedidas.add(id);
  tanda ??= new Set();
  tanda.add(id);
  if (tanda.size === 1) setTimeout(() => {
    const ids = [...tanda]; tanda = null;
    Promise.all(ids.map(async (x) => { historias[x] = (await historia(x).catch(() => null)) || []; }))
      .then(() => window.dispatchEvent(new Event("redibujar")));
  }, 0);
}

const ANTERIOR = (e) => ({ valor: e.anterior_valor, cuando: "frente al dato anterior", rotulo: "vs. anterior" });
const UN_ANIO = (e) => ({ valor: e.hace_un_anio?.[1], cuando: "en un año", rotulo: "en 1 año" });

/** Contra qué valor se compara el dato en el plazo elegido, y cómo se dice ("en un año"). */
export function baseEnPeriodo(ind) {
  const e = ind.estado, per = periodoActual(), diaria = ind.frecuencia === "diaria";
  if (per.id === "def") return diaria ? UN_ANIO(e) : ANTERIOR(e);
  if (per.id === "ult") return ANTERIOR(e);
  // 1 mes: para los datos mensuales (o más lentos) es el dato anterior; para los diarios, hace un mes
  if (per.id === "1m" && !diaria) return ANTERIOR(e);
  if (per.id === "12") return UN_ANIO(e);
  const fecha = restarMeses(e.ultima_fecha, per.meses);
  if (!historias[ind.id]) {
    pedir(ind.id);
    return diaria ? UN_ANIO(e) : ANTERIOR(e); // mientras llega la historia, lo de siempre
  }
  const punto = valorEn(historias[ind.id], fecha);
  return { valor: punto ? punto[1] : null, cuando: per.id === "1m" ? "en un mes" : per.cuando, rotulo: `en ${per.corto}` };
}
