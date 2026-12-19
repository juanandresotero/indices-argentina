/* El plazo con el que se mira todo: si un dato "mejoró" o "empeoró" se decide comparando el último valor
   contra el de hace 1 mes, 1 año, 2 años, desde que asumió el gobierno, 5 o 10 años.
   Lo eligen la rueda del inicio y Ajustes; mueve juntos las flechas, los colores, el valle y el clima. */
import { prefs, restarMeses, valorEn, GOBIERNOS } from "./util.js";
import { historia } from "./datos.js";

const gob = GOBIERNOS.at(-1);
export const PERIODOS = [
  { id: "1m", corto: "1 mes", cuando: "frente al dato anterior", meses: 1 },
  { id: "12", corto: "1 año", cuando: "en un año", meses: 12 },
  { id: "24", corto: "2 años", cuando: "en 2 años", meses: 24 },
  { id: "gob", corto: `desde ${gob.nombre}`, cuando: `desde que asumió ${gob.nombre}`, desde: gob.desde },
  { id: "60", corto: "5 años", cuando: "en 5 años", meses: 60 },
  { id: "120", corto: "10 años", cuando: "en 10 años", meses: 120 },
];
// Nombres viejos de la preferencia del clima (antes era solo para el cielo)
const VIEJOS = { ultimo: "1m", 1: "12", 2: "24", 5: "60", gobierno: "gob" };

export function periodoActual() {
  const p = prefs(), id = p.periodo ?? VIEJOS[p.climaPeriodo] ?? "1m";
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

/** Contra qué valor se compara el dato en el plazo elegido, y cómo se dice ("en un año"). */
export function baseEnPeriodo(ind) {
  const e = ind.estado, per = periodoActual(), diaria = ind.frecuencia === "diaria";
  // 1 mes: para los datos mensuales (o más lentos) es el dato anterior; para los diarios, hace un mes
  if (per.id === "1m" && !diaria) return { valor: e.anterior_valor, cuando: per.cuando, rotulo: "vs. anterior" };
  if (per.id === "12") return { valor: e.hace_un_anio?.[1], cuando: per.cuando, rotulo: "en un año" };
  const fecha = per.desde || restarMeses(e.ultima_fecha, per.meses);
  if (!historias[ind.id]) {
    pedir(ind.id);
    // Mientras llega la historia, se usa lo de siempre
    return diaria ? { valor: e.hace_un_anio?.[1], cuando: "en un año", rotulo: "en un año" } : { valor: e.anterior_valor, cuando: "frente al dato anterior", rotulo: "vs. anterior" };
  }
  const punto = valorEn(historias[ind.id], fecha);
  return { valor: punto ? punto[1] : null, cuando: per.id === "1m" ? "en un mes" : per.cuando, rotulo: per.id === "1m" ? "en un mes" : per.corto };
}
