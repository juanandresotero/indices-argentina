/* El país que se mira. Argentina y Uruguay tienen la app completa (paisaje, valle, rueda, notas por gobierno) con sus
   propios datos; los demás países muestran el panorama anual del FMI y el Banco Mundial. Cambiar de país recarga la
   app: todo lo que depende del país (carpeta de datos, gobiernos, preferencias) se decide una sola vez al arrancar. */

const leer = () => { try { return localStorage.getItem("indices-pais") || "ARG"; } catch { return "ARG"; } };
const CODIGO = leer();

// Uruguay se prende cuando sus datos estén publicados (data/uy/): antes, elegirlo dejaría la app sin datos
const URUGUAY_LISTO = false;

const TODOS = {
  ARG: { nombre: "Argentina", carpeta: "data/", prefs: "AR", gentilicio: "argentino",
    gobiernos: [
      { id: "macri", nombre: "Macri", desde: "2015-12-10", hasta: "2019-12-10" },
      { id: "fernandez", nombre: "Fernández", desde: "2019-12-10", hasta: "2023-12-10" },
      { id: "milei", nombre: "Milei", desde: "2023-12-10", hasta: null },
    ] },
  URY: { nombre: "Uruguay", carpeta: "data/uy/", prefs: "UY", gentilicio: "uruguayo", enPrueba: true,
    gobiernos: [
      { id: "vazquez", nombre: "Vázquez", desde: "2015-03-01", hasta: "2020-03-01" },
      { id: "lacalle", nombre: "Lacalle Pou", desde: "2020-03-01", hasta: "2025-03-01" },
      { id: "orsi", nombre: "Orsi", desde: "2025-03-01", hasta: null },
    ] },
};

export const COMPLETOS = Object.fromEntries(Object.entries(TODOS).filter(([c]) => c !== "URY" || URUGUAY_LISTO));

/** Código del país elegido (ARG, URY, BRA…). */
export const pais = () => CODIGO;
/** Los datos del país con app completa (Argentina si el elegido solo tiene panorama anual). */
export const PAIS = COMPLETOS[CODIGO] || COMPLETOS.ARG;
export const esCompleto = (codigo = CODIGO) => Boolean(COMPLETOS[codigo]);
/** Ruta de un archivo de datos del país: "resumen.json" → "data/uy/resumen.json". */
export const datosDe = (ruta) => `${PAIS.carpeta}${ruta}`;

export function cambiarPais(codigo) {
  try { localStorage.setItem("indices-pais", codigo); } catch { /* sin almacenamiento: queda el de siempre */ }
  location.hash = "#/";
  location.reload();
}
