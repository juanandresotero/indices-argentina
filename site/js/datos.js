/* Carga de datos (una sola vez por sesión). Cada país con app completa tiene su carpeta (pais.js). */
import { datosDe, esArgentina } from "./pais.js";

const cache = {};

export async function json(ruta) {
  // Lo que falló no se recuerda: la próxima vez se vuelve a pedir (antes, un corte dejaba esa pantalla rota toda la sesión)
  if (!(ruta in cache)) cache[ruta] = fetch(ruta, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((v) => { if (v == null) delete cache[ruta]; return v; });
  return cache[ruta];
}

export const resumen = () => json(datosDe("resumen.json"));
export const radar = async () => (esArgentina ? json(datosDe("radar.json")) : null); // el radar vigila series argentinas
export const paises = () => json("data/paises.json");
export const ia = async () => (esArgentina ? json(datosDe("ia.json")) : null);
export const serie = async (id) => (await json(datosDe(`series/${id}.json`))) || [];

/** Historia larga (un dato por mes desde 2002) si existe; si no, la serie normal. */
export const historia = async (id) => (await json(datosDe(`historia/${id}.json`))) || serie(id);

/** Todas las series visibles (para el pulso y las estadísticas cruzadas). */
export async function todasLasSeries(indicadores) {
  const pares = await Promise.all(indicadores.map(async (i) => [i.id, await serie(i.id)]));
  return Object.fromEntries(pares);
}
