/* Cómo anda el robot: el programa que dos veces por día (8:00 y 17:30 de Argentina) busca los datos nuevos en cada
   fuente, los controla y publica la app (.github/workflows/actualizar.yml en GitHub).
   - Las últimas corridas programadas, con su resultado y duración: las consulta en vivo a GitHub, que las publica
     abiertas (y, de las que fallaron, en qué paso).
   - El parte que deja cada país al terminar (data/robot.json): cuándo terminó, qué fuentes fallaron, cuáles tardaron.
     Si una corrida se corta a mitad, el parte queda viejo y se nota.
   - Los datos demorados y los que se completaron con una fuente de relevo. */
import { el, poner, robotDormido } from "../util.js";
import { json } from "../datos.js";
import { COMPLETOS } from "../pais.js";

const REPO = "juanandresotero/indices-argentina";
const RUNS = `https://api.github.com/repos/${REPO}/actions/workflows/actualizar.yml/runs?event=schedule&per_page=10`;
const ZONA = "America/Argentina/Buenos_Aires";
const HORAS_UTC = [11, 20.5]; // las dos corridas programadas (8:00 y 17:30 de Argentina)
const TOPE_MIN = { "Buscar datos nuevos": 25, "Buscar datos nuevos de Uruguay": 15 }; // si un paso llega a su tope, se cortó

const hora = (iso) => new Date(iso).toLocaleString("es-AR", { timeZone: ZONA, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const minutos = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);
const hace = (iso) => {
  const h = (Date.now() - new Date(iso)) / 3600000;
  return h < 1 ? "hace menos de una hora" : h < 48 ? `hace ${Math.round(h)} horas` : `hace ${Math.round(h / 24)} días`;
};

/** La próxima corrida programada (GitHub suele largarla con hasta media hora de atraso). */
function proxima() {
  const ahora = new Date();
  for (let dia = 0; dia < 2; dia++) for (const h of HORAS_UTC) {
    const t = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + dia, Math.floor(h), (h % 1) * 60));
    if (t > ahora) return t;
  }
  return null;
}

let cache = null; // las corridas, una vez por visita (GitHub deja 60 consultas por hora)
async function corridas() {
  if (cache && Date.now() - cache.t < 5 * 60000) return cache.datos;
  const r = await fetch(RUNS, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  const lista = (await r.json()).workflow_runs || [];
  // De las que no salieron bien, en qué paso (las 3 más nuevas, para no gastar consultas)
  await Promise.all(lista.filter((c) => c.status === "completed" && c.conclusion !== "success").slice(0, 3).map(async (c) => {
    try { c.pasos = (await (await fetch(c.jobs_url)).json()).jobs?.flatMap((j) => j.steps) || []; } catch { c.pasos = []; }
  }));
  // Y de las que salieron bien, cuánto tardó cada búsqueda (un paso que llegó a su tope se cortó, aunque figure bien)
  await Promise.all(lista.filter((c) => c.conclusion === "success").slice(0, 2).map(async (c) => {
    try { c.pasos = (await (await fetch(c.jobs_url)).json()).jobs?.flatMap((j) => j.steps) || []; } catch { c.pasos = []; }
  }));
  cache = { t: Date.now(), datos: lista };
  return lista;
}

function filaCorrida(c) {
  const ok = c.conclusion === "success", curso = c.status !== "completed";
  const cortados = (c.pasos || []).filter((p) => TOPE_MIN[p.name] && p.started_at && p.completed_at && minutos(p.started_at, p.completed_at) >= TOPE_MIN[p.name] - 0.5);
  const fallados = (c.pasos || []).filter((p) => p.conclusion === "failure");
  const busquedas = (c.pasos || []).filter((p) => TOPE_MIN[p.name] && p.started_at && p.completed_at);
  const estado = curso ? "corriendo" : ok && !cortados.length ? "bien" : c.conclusion === "cancelled" ? "cancelada" : "con problemas";
  return el("li", { class: `rb-corrida ${curso ? "curso" : ok && !cortados.length ? "bien" : "mal"}` },
    el("span", { class: "rb-icono", "aria-hidden": "true", text: curso ? "…" : ok && !cortados.length ? "✓" : "✗" }),
    el("span", { class: "rb-texto" },
      el("b", { text: `${hora(c.run_started_at || c.created_at)} · ${estado}` }),
      el("small", { text: [curso ? "todavía corriendo" : `tardó ${minutos(c.run_started_at || c.created_at, c.updated_at)} min`,
        ...busquedas.map((p) => `${p.name === "Buscar datos nuevos" ? "Argentina" : "Uruguay"} ${minutos(p.started_at, p.completed_at)} min`)].join(" · ") }),
      ...cortados.map((p) => el("small", { class: "rb-mal", text: `${p.name}: se cortó por tiempo (llegó a su tope de ${TOPE_MIN[p.name]} min).` })),
      ...fallados.map((p) => el("small", { class: "rb-mal", text: `Falló: ${p.name}.` }))));
}

function parte(nombre, p) {
  if (!p) return el("div", { class: "rb-parte" }, el("b", { text: nombre }), el("small", { text: "Todavía no dejó su parte." }));
  const viejo = Date.now() - new Date(p.termino) > 15 * 3600000; // con dos corridas por día, nunca debería pasar de 15 horas
  const errores = Object.entries(p.errores || {}), completados = Object.entries(p.completados || {});
  return el("div", { class: `rb-parte ${viejo ? "mal" : ""}` },
    el("b", { text: nombre }),
    el("small", { text: `Terminó ${hora(p.termino)} (${hace(p.termino)}), en ${Math.max(1, Math.round(p.segundos / 60))} min.` }),
    viejo ? el("small", { class: "rb-mal", text: "Hace más de 15 horas que no termina una corrida: la última se cortó o no corrió." }) : null,
    el("small", { text: errores.length ? `Fuentes que fallaron: ${errores.map(([i]) => i.replaceAll("_", " ")).join(", ")}.` : "Ninguna fuente falló." }),
    completados.length ? el("small", { text: `Completados con una fuente de relevo: ${completados.map(([i, c]) => `${i.replaceAll("_", " ")} (${c.fuente})`).join(", ")}.` }) : null,
    p.lentos?.length ? el("small", { text: `Las que más tardaron: ${p.lentos.map((x) => `${x.id.replaceAll("_", " ")} ${Math.round(x.segundos)} s`).join(", ")}.` }) : null);
}

export async function pantallaRobot(contenedor, r) {
  const dormido = robotDormido(r);
  const demorados = r.indicadores.filter((i) => i.estado.atrasado && !i.solo_comparacion);
  const completados = r.indicadores.filter((i) => i.estado.completado);
  const conError = r.indicadores.filter((i) => i.estado.error);
  const partes = await Promise.all(Object.values(COMPLETOS).map(async (p) => [p.nombre, await json(`${p.carpeta}robot.json`)]));
  const sig = proxima();

  const general = dormido ? { clase: "mal", texto: `No trae datos desde el ${dormido.toLocaleDateString("es-AR")}: lo que ves puede estar viejo.` }
    : demorados.length || conError.length ? { clase: "atencion", texto: `Anda, con ${demorados.length} ${demorados.length === 1 ? "dato demorado" : "datos demorados"}${conError.length ? ` y ${conError.length} con error` : ""}.` }
      : { clase: "bien", texto: "Anda bien: trae los datos y ninguno está demorado." };
  const lista = el("ul", { class: "rb-lista" }, el("li", { class: "rb-cargando", text: "Preguntando a GitHub…" }));

  poner(contenedor,
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Cómo anda el ", el("em", { text: "robot" }))),
    el("p", { class: "nota", text: "Dos veces por día, a las 8:00 y a las 17:30, un programa en GitHub busca los datos nuevos en cada fuente, los controla y publica la app. Acá se ve si lo hizo." }),
    el("p", { class: `rb-general ${general.clase}` }, general.texto),
    sig ? el("p", { class: "rb-sub", text: `Próxima corrida: ${hora(sig.toISOString())} (GitHub a veces la larga con media hora de atraso).` }) : null,
    el("section", { class: "bloque" }, el("h2", { text: "Las últimas corridas" }), lista),
    el("section", { class: "bloque" }, el("h2", { text: "El parte de cada país" }), ...partes.map(([n, p]) => parte(n, p))),
    el("section", { class: "bloque" }, el("h2", { text: demorados.length ? "Datos demorados" : "Ningún dato demorado" }),
      ...demorados.map((i) => el("a", { class: "fuente-dudoso", href: `#/indicador/${i.id}` }, el("b", { text: i.nombre.replace(/ \(.*?\)/g, "") }),
        el("span", { text: i.estado.atraso_motivo || `Debería haber salido un dato nuevo y la fuente no lo publicó (el último es de ${i.estado.ultima_fecha}).` })))),
    completados.length ? el("section", { class: "bloque" }, el("h2", { text: "Completados con otra fuente" }),
      el("p", { class: "sub", text: "La fuente de siempre se atrasó: los últimos días los puso una fuente de relevo (y por eso hoy no se pueden controlar contra ella)." }),
      ...completados.map((i) => el("a", { class: "fuente-dudoso", href: `#/indicador/${i.id}` }, el("b", { text: i.nombre.replace(/ \(.*?\)/g, "") }),
        el("span", { text: `Desde el ${i.estado.completado.desde}: ${i.estado.completado.fuente}.` })))) : null,
    conError.length ? el("section", { class: "bloque" }, el("h2", { text: "Con error en la última corrida" }),
      ...conError.map((i) => el("a", { class: "fuente-dudoso", href: `#/indicador/${i.id}` }, el("b", { text: i.nombre.replace(/ \(.*?\)/g, "") }), el("span", { text: String(i.estado.error).slice(0, 160) })))) : null,
    el("p", { class: "nota" }, "El detalle de cada fuente, en ", el("a", { href: "#/fuentes", text: "¿Se puede creer?" }), "."));

  try {
    const cs = await corridas();
    lista.replaceChildren(...(cs.length ? cs.map(filaCorrida) : [el("li", { text: "Todavía no hay corridas programadas." })]));
  } catch (e) {
    lista.replaceChildren(el("li", { class: "rb-mal", text: `No se pudo consultar a GitHub ahora (${e.message}). Probá en un rato.` }));
  }
}
