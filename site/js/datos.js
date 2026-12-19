/* Carga de datos (una sola vez por sesión). */

const cache = {};

export async function json(ruta) {
  if (!(ruta in cache)) cache[ruta] = fetch(ruta, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return cache[ruta];
}

export const resumen = () => json("data/resumen.json");
export const radar = () => json("data/radar.json");
export const paises = () => json("data/paises.json");
export const ia = () => json("data/ia.json");
export const serie = async (id) => (await json(`data/series/${id}.json`)) || [];

/** Todas las series visibles (para el pulso y las estadísticas cruzadas). */
export async function todasLasSeries(indicadores) {
  const pares = await Promise.all(indicadores.map(async (i) => [i.id, await serie(i.id)]));
  return Object.fromEntries(pares);
}
