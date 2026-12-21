/* Argentina y Uruguay, lado a lado. Solo se compara lo que se puede comparar: el nivel cuando los dos miden lo mismo
   con el mismo criterio (inflación, riesgo país, desempleo, gasto en educación de UNESCO, desigualdad); cuánto cambió
   cuando cada uno usa su propio índice o su propia moneda (actividad, salarios, empleo, reservas, exportaciones,
   deuda); y lo que no se puede comparar se dice por qué. */
import { el, numero, poner, css } from "../util.js";
import { PAIS, COMPLETOS } from "../pais.js";
import { json } from "../datos.js";
import { lineaTiempo } from "../graficos.js";
import * as A from "../analitica.js";

const NIVEL = ["inflacion_mensual", "inflacion_interanual", "inflacion_esperada", "riesgo_pais", "desempleo", "gasto_educacion_pbi", "gini"];
const CAMBIO = ["emae", "industria", "salario_real", "salario_docente_real", "empleo_registrado", "reservas", "exportaciones", "deuda_total"];
const NO = [
  ["Pobreza", "cada país la mide con su propia canasta y su propia línea de ingresos: un 30% de acá no es un 30% de allá."],
  ["Trabajo en negro", "en Argentina se cuenta sobre los asalariados; en Uruguay, sobre todos los ocupados."],
  ["Tasas de empleo y de actividad", "Argentina las calcula sobre toda la población; Uruguay, sobre la que está en edad de trabajar."],
];
const ACLARA = {
  riesgo_pais: "Argentina: el EMBI de JP Morgan; Uruguay: el UBI de República AFAP. Miden lo mismo (cuánto más pagan los bonos del país que los de Estados Unidos), con métodos parecidos.",
  desempleo: "Los dos siguen la definición internacional (OIT). Argentina mide solo las ciudades; Uruguay, todo el país.",
  gini: "Argentina mide solo las ciudades; Uruguay, todo el país.",
  gasto_educacion_pbi: "La misma fuente (UNESCO) y el mismo criterio para los dos.",
  salario_docente_real: "Argentina: maestro de grado con 10 años de antigüedad (CGECSE); Uruguay: índice de la ANEP (INEEd).",
};
const PLAZOS = [{ id: "12", rotulo: "Último año", en: "del último año", meses: 12 }, { id: "60", rotulo: "Últimos 5 años", en: "de los últimos 5 años", meses: 60 },
  { id: "todo", rotulo: "Desde 2016", en: "desde 2016", meses: null }];
const COLOR = { ARG: "#5aa9e6", URY: "#e0a92a" };
let plazoElegido = "12";

const sinParentesis = (n) => n.replace(/ \(.*?\)/g, "");
function desde(puntos, meses) {
  if (!meses || !puntos.length) return puntos;
  const d = new Date(`${puntos.at(-1)[0]}T12:00:00`); d.setMonth(d.getMonth() - meses);
  const corte = d.toISOString().slice(0, 10);
  return puntos.filter((p) => p[0] >= corte);
}

export async function pantallaVecinos(contenedor) {
  const yo = PAIS.codigo === "URY" ? COMPLETOS.URY : COMPLETOS.ARG, otro = yo.codigo === "URY" ? COMPLETOS.ARG : COMPLETOS.URY;
  const [ry, ro] = await Promise.all([json(`${yo.carpeta}resumen.json`), json(`${otro.carpeta}resumen.json`)]);
  if (!ry || !ro) { poner(contenedor, el("p", { class: "vacio", text: "No se pudieron cargar los datos de los dos países." })); return; }
  const ind = (r, id) => r.indicadores.find((i) => i.id === id);
  const serieDe = (p, id) => json(`${p.carpeta}series/${id}.json`).then((x) => x || []);
  const cuerpo = el("div");
  const selector = el("div", { class: "selector jg-plazos", role: "group", "aria-label": "Plazo" });
  const pintarSelector = () => selector.replaceChildren(...PLAZOS.map((p) => el("button", { type: "button", "aria-pressed": String(p.id === plazoElegido),
    onclick: () => { plazoElegido = p.id; pintarSelector(); dibujar(); } }, p.rotulo)));
  poner(contenedor, el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, `${yo.nombre} y `, el("em", { text: otro.nombre }))),
    el("p", { class: "nota", text: "Lo que se puede comparar, lado a lado. Cuando los dos países miden lo mismo con el mismo criterio, se compara el nivel (el promedio del plazo). Cuando cada uno usa su propio índice o su propia moneda, se compara cuánto cambió en el plazo. Lo que no se puede comparar, se dice por qué." }),
    selector, cuerpo);
  pintarSelector();

  let vuelta = 0; // dos toques rápidos: solo dibuja el último (antes se duplicaba la pantalla)
  const dibujar = async () => {
    const mia = ++vuelta, plazo = PLAZOS.find((p) => p.id === plazoElegido);
    const marcador = { [yo.codigo]: 0, [otro.codigo]: 0, "=": 0 };
    const tarjetas = [];
    for (const [id, modo] of [...NIVEL.map((id) => [id, "nivel"]), ...CAMBIO.map((id) => [id, "cambio"])]) {
      const iy = ind(ry, id), io = ind(ro, id);
      if (!iy || !io) continue;
      let [sy, so] = (await Promise.all([serieDe(yo, id), serieDe(otro, id)])).map((s) => desde(s, plazo.meses));
      // Los dos desde la misma fecha (si una serie arranca después, la otra se recorta igual)
      const comun = [sy[0]?.[0], so[0]?.[0]].sort().at(-1);
      [sy, so] = [sy, so].map((s) => s.filter((p) => p[0] >= comun));
      if (sy.length < 2 || so.length < 2) continue;
      const medida = (s) => (modo === "nivel" ? s.reduce((a, p) => a + p[1], 0) / s.length
        : A.mejoraPorAnio({ ini: s[0][1], fin: s.at(-1)[1], anios: 1, mejor: "sube", enPuntos: false }));
      const vy = medida(sy), vo = medida(so), mejor = iy.mejor;
      // Quién está mejor: en nivel, el de menos inflación o desempleo (o más gasto); en cambio, el que más mejoró
      const signo = mejor === "baja" ? -1 : 1;
      const gana = !mejor ? null : A.ganador(signo * vy, signo * vo, modo === "nivel" ? 0.03 : 0.1);
      if (gana) marcador[gana === "A" ? yo.codigo : gana === "B" ? otro.codigo : "="] += 1;
      const ganador = gana === "A" ? yo : gana === "B" ? otro : null;
      const pct = iy.unidad.trim().startsWith("%");
      const texto = (v) => (modo === "nivel" ? `${numero(v, iy.decimales ?? 1)}${pct ? "%" : ` ${iy.unidad}`}` : `${v >= 0 ? "+" : "−"}${numero(Math.abs(v) * 100, 1)}%`);
      const lienzo = el("canvas", { "aria-label": `${sinParentesis(iy.nombre)}: ${yo.nombre} y ${otro.nombre}` });
      tarjetas.push(el("section", { class: "bloque vc-tarjeta" },
        el("h2", { text: sinParentesis(iy.nombre) }),
        el("p", { class: "jg-chico", text: modo === "nivel" ? `Promedio ${plazo.en}` : `Cuánto cambió ${plazo.meses ? plazo.en.replace(/^de(l)? /, (m, l) => (l ? "en el " : "en ")) : "desde 2016"} (cada uno con su propio índice)` }),
        el("div", { class: "vc-numeros" }, ...[[yo, vy], [otro, vo]].map(([p, v]) => el("div", { class: `vc-pais${ganador === p ? " gana" : ""}` },
          el("span", { class: `mp-bandera bandera-${p.codigo}` }), el("small", { text: p.nombre }), el("b", { text: texto(v) }), ganador === p ? el("i", { text: "mejor" }) : null))),
        el("div", { class: "jg-leyenda" }, ...[yo, otro].map((p) => el("span", {}, el("i", { style: `background:${COLOR[p.codigo]}` }), p.nombre))),
        el("div", { class: "grafico vc-grafico" }, lienzo),
        ACLARA[id] ? el("p", { class: "jg-chico", text: ACLARA[id] }) : null));
      const linea = (s) => (modo === "cambio" ? s.map(([f, v]) => [f, (v / s[0][1]) * 100]) : s);
      setTimeout(() => lineaTiempo(lienzo, [
        { nombre: yo.nombre, puntos: linea(sy), color: COLOR[yo.codigo] },
        { nombre: otro.nombre, puntos: linea(so), color: COLOR[otro.codigo] }],
        { unidad: modo === "cambio" ? "(inicio = 100)" : iy.unidad, decimales: modo === "cambio" ? 0 : iy.decimales ?? 1, gobiernos: false, frecuencia: iy.frecuencia }), 0);
    }
    if (mia !== vuelta) return;
    cuerpo.replaceChildren();
    poner(cuerpo, el("div", { class: "jg-marcador" },
      el("div", { class: "jg-equipo vc-a" }, el("b", { text: String(marcador[yo.codigo]) }), el("span", { text: `mejor ${yo.nombre}` })),
      el("div", { class: "jg-equipo empate" }, el("b", { text: String(marcador["="]) }), el("span", { text: "parejos" })),
      el("div", { class: "jg-equipo vc-b" }, el("b", { text: String(marcador[otro.codigo]) }), el("span", { text: `mejor ${otro.nombre}` }))),
      el("p", { class: "jg-chico", text: "Cuenta solo los datos donde uno es mejor que el otro (no el dólar). Ser mejor no dice por qué: cada país arranca de una historia distinta." }),
      ...tarjetas,
      el("section", { class: "bloque" }, el("h2", { text: "Lo que no se puede comparar" }),
        ...NO.map(([n, t]) => el("p", { class: "jg-texto" }, el("b", { text: `${n}: ` }), t))));
  };
  await dibujar();
}
