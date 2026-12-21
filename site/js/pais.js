/* El país que se mira. Argentina y Uruguay tienen la app completa (paisaje, valle, rueda, notas por gobierno) con sus
   propios datos; los demás países muestran el panorama anual del FMI y el Banco Mundial. Cambiar de país recarga la
   app: todo lo que depende del país (carpeta de datos, gobiernos, preferencias) se decide una sola vez al arrancar. */

// Un link compartido puede traer el país (?pais=URY): se adopta y se guarda, como si lo hubieras elegido
const leer = () => {
  try {
    const delLink = new URLSearchParams(location.search).get("pais");
    if (delLink && /^[A-Z]{3}$/.test(delLink)) localStorage.setItem("indices-pais", delLink);
    return localStorage.getItem("indices-pais") || "ARG";
  } catch { return "ARG"; }
};
const CODIGO = leer();

// Uruguay se prende cuando sus datos estén publicados (data/uy/): antes, elegirlo dejaría la app sin datos
const URUGUAY_LISTO = true;

const TODOS = {
  ARG: { codigo: "ARG", nombre: "Argentina", carpeta: "data/", prefs: "AR", gentilicio: "argentino",
    encuesta: "REM del Banco Central", region: ["BRA", "CHL", "URY"],
    fuentes: "INDEC, Banco Central, Economía, Trabajo, ANSES, Educación, UNESCO, FMI, Banco Mundial y UCA",
    fuentesImagen: "Fuentes: INDEC, BCRA, Ministerio de Economía, Secretaría de Trabajo, UCA y FMI.",
    // Quién gobernó cada año (para "mismo mes, distintos años"): el año en que empieza a contar cada uno
    presidencias: [[2002, "Duhalde"], [2003, "Kirchner"], [2008, "Fernández de Kirchner"], [2016, "Macri"], [2020, "Fernández"], [2024, "Milei"]],
    gobiernos: [
      { id: "macri", nombre: "Macri", desde: "2015-12-10", hasta: "2019-12-10" },
      { id: "fernandez", nombre: "Fernández", desde: "2019-12-10", hasta: "2023-12-10" },
      { id: "milei", nombre: "Milei", desde: "2023-12-10", hasta: null },
    ],
    // Para la rueda (los últimos 4 presidentes): los de antes de 2015 no entran en las notas (datos del INDEC intervenido)
    anteriores: [{ id: "cfk", nombre: "Cristina Kirchner", corto: "Cristina", desde: "2011-12-10", hasta: "2015-12-10" }] },
  URY: { codigo: "URY", nombre: "Uruguay", carpeta: "data/uy/", prefs: "UY", gentilicio: "uruguayo", enPrueba: true,
    encuesta: "encuesta de expectativas del Banco Central del Uruguay", region: ["ARG", "BRA", "CHL"],
    fuentes: "INE, Banco Central del Uruguay, BPS, Ministerio del Interior, INEEd, UNESCO, FMI y Banco Mundial",
    fuentesImagen: "Fuentes: INE, Banco Central del Uruguay, BPS y Ministerio del Interior.",
    presidencias: [[2000, "Batlle"], [2005, "Vázquez"], [2010, "Mujica"], [2015, "Vázquez"], [2020, "Lacalle Pou"], [2025, "Orsi"]],
    gobiernos: [
      { id: "vazquez", nombre: "Vázquez", desde: "2015-03-01", hasta: "2020-03-01" },
      { id: "lacalle", nombre: "Lacalle Pou", desde: "2020-03-01", hasta: "2025-03-01" },
      { id: "orsi", nombre: "Orsi", desde: "2025-03-01", hasta: null },
    ],
    anteriores: [{ id: "mujica", nombre: "Mujica", desde: "2010-03-01", hasta: "2015-03-01" }] },
};

export const COMPLETOS = Object.fromEntries(Object.entries(TODOS).filter(([c]) => c !== "URY" || URUGUAY_LISTO));

/** Código del país elegido (ARG, URY, BRA…). */
export const pais = () => CODIGO;
/** Los datos del país con app completa (Argentina si el elegido solo tiene panorama anual). */
export const PAIS = COMPLETOS[CODIGO] || COMPLETOS.ARG;
export const esCompleto = (codigo = CODIGO) => Boolean(COMPLETOS[codigo]);
/** Lo que solo existe para Argentina por ahora: radar de ~390 series, buscador del Estado, inversiones. */
export const esArgentina = PAIS.codigo === "ARG";
/** Ruta de un archivo de datos del país: "resumen.json" → "data/uy/resumen.json". */
export const datosDe = (ruta) => `${PAIS.carpeta}${ruta}`;

export function cambiarPais(codigo) {
  try { localStorage.setItem("indices-pais", codigo); } catch { /* sin almacenamiento: queda el de siempre */ }
  location.hash = "#/";
  location.reload();
}
