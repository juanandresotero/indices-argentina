/* Carga de datos (una sola vez por sesión). Cada país con app completa tiene su carpeta (pais.js). */
import { datosDe, esArgentina, COMPLETOS } from "./pais.js";

const cache = {};

export async function json(ruta) {
  // Lo que falló no se recuerda: la próxima vez se vuelve a pedir (antes, un corte dejaba esa pantalla rota toda la sesión)
  if (!(ruta in cache)) cache[ruta] = fetch(ruta, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((v) => { if (v == null) delete cache[ruta]; return v; });
  return cache[ruta];
}

/** Un país nuevo arranca "en prueba" (pais.js) y sale solo cuando su auditor lo dice (scripts/auditoria.py:
 *  suficientes controles y ninguna fuente en rojo). Sin señal, queda como estaba. */
export async function revisarPrueba() {
  await Promise.all(Object.values(COMPLETOS).filter((p) => p.enPrueba).map(async (p) => {
    const a = await json(`${p.carpeta}auditoria.json`);
    if (a?.en_prueba === false) p.enPrueba = false;
  }));
}

export const resumen = () => json(datosDe("resumen.json"));
/** El Noticiero Veleta: las ediciones al aire de cada programa (las arma scripts/noticiero.py). */
export const noticiero = () => json(datosDe("noticiero.json"));
export const radar = async () => (esArgentina ? json(datosDe("radar.json")) : null); // el radar vigila series argentinas
export const paises = () => json("data/paises.json");
export const serie = async (id) => (await json(datosDe(`series/${id}.json`))) || [];

/** Historia larga (un dato por mes desde 2002) si existe; si no, la serie normal. */
export const historia = async (id) => (await json(datosDe(`historia/${id}.json`))) || serie(id);

/** Todas las series visibles (para el pulso y las estadísticas cruzadas). */
export async function todasLasSeries(indicadores) {
  const pares = await Promise.all(indicadores.map(async (i) => [i.id, await serie(i.id)]));
  return Object.fromEntries(pares);
}
