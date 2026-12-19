/* Alertas: zona roja (lo negativo), contradicciones (datos que se contradicen) y radar. */
import { el, numero, periodo, cambio, css, poner } from "../util.js";
import { mini } from "../graficos.js";
import { radar as cargarRadar } from "../datos.js";
import { conGlosario } from "../glosario.js";
import { tarjeta } from "../tarjetas.js";

/** Todo lo negativo: destacados malos + indicadores que empeoraron en el último año. */
export function senalesRojas(r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const salida = r.destacados.filter((d) => d.tono === "malo").map((d) => ({ id: d.indicador, texto: d.texto, peso: d.peso + 10 }));
  for (const ind of visibles) {
    const e = ind.estado;
    const base = e.hace_un_anio?.[1];
    const c = cambio(ind, base, e.ultimo_valor);
    if (!c || c.tono !== "malo" || salida.some((s) => s.id === ind.id)) continue;
    salida.push({ id: ind.id, texto: `${ind.nombre}: ${c.texto} en un año`, peso: 1 });
  }
  return salida.sort((a, b) => b.peso - a.peso);
}

export function subpestanas(actual, opciones, mostrar = false) {
  if (!mostrar) return null; // la navegación la hacen los menús de la app
  return el("nav", { class: "subpestanas" }, opciones.map(([id, texto, ruta]) =>
    el("a", { href: ruta, class: id === actual ? "activa" : "", "aria-current": id === actual ? "page" : null, text: texto })));
}

export async function pantallaAlertas(contenedor, r, sub = "roja") {
  poner(contenedor, 
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Lo que ", el("em", { text: "preocupa" }))),
    subpestanas(sub, [["roja", "Zona roja", "#/alertas/roja"], ["cruces", "Contradicciones", "#/alertas/cruces"], ["radar", "Radar", "#/alertas/radar"]]));
  if (sub === "roja") zonaRoja(contenedor, r);
  else if (sub === "cruces") contradicciones(contenedor, r);
  else await radar(contenedor);
}

function zonaRoja(contenedor, r) {
  const rojas = senalesRojas(r);
  const ids = [...new Set(rojas.map((s) => s.id))];
  const visibles = r.indicadores.filter((i) => ids.includes(i.id));
  poner(contenedor, 
    el("section", { class: "zona-roja" },
      el("p", { class: "nota", text: "Todo lo que hoy empeora o está en niveles malos. Mostrarlo no es pesimismo: es la otra mitad de la foto." }),
      el("ul", { class: "lista-roja" }, rojas.map((s, i) => el("li", { hidden: i >= 8 ? "" : null }, el("a", { href: `#/indicador/${s.id}`, text: s.texto })))),
      rojas.length > 8 ? el("button", { type: "button", class: "suave", text: `ver las ${rojas.length}`, onclick: (e) => {
        e.target.previousElementSibling.querySelectorAll("li[hidden]").forEach((li) => li.removeAttribute("hidden")); e.target.remove(); } }) : null,
      el("h2", { class: "separado", text: "Los indicadores en rojo" }),
      el("div", { class: "renglones" }, visibles.map((ind) => tarjeta(ind, { lista: visibles })))));
}

function contradicciones(contenedor, r) {
  const lista = r.contradicciones || [];
  poner(contenedor, el("p", { class: "nota", text: "Cuando dos datos relacionados cuentan historias opuestas en el último año. En Análisis podés cambiar el período." }));
  if (!lista.length) {
    poner(contenedor, el("div", { class: "vacio" }, el("strong", { text: "Hoy no hay datos que se contradigan en el último año." }),
      el("p", { text: `La app revisa ${r.reglas_cruce?.length || 0} pares de indicadores relacionados. Por ejemplo: si la economía crece pero cae el empleo en blanco, o si baja la inflación pero el salario pierde igual.` })));
  }
  const porId = Object.fromEntries(r.indicadores.map((i) => [i.id, i]));
  poner(contenedor, el("ul", { class: "cruces" }, lista.map((c) => el("li", {},
    el("strong", { text: c.texto }),
    el("span", { class: "nota" }, el("a", { href: `#/indicador/${c.a}`, text: porId[c.a]?.nombre }), " · ", el("a", { href: `#/indicador/${c.b}`, text: porId[c.b]?.nombre })),
    el("p", {}, conGlosario(c.explicacion))))));
  poner(contenedor, el("details", { class: "mas" }, el("summary", { text: "Todas las relaciones que se vigilan" }),
    el("ul", { class: "reglas" }, (r.reglas_cruce || []).map((g) => el("li", { text: g.texto })))));
}

async function radar(contenedor) {
  const rd = await cargarRadar();
  if (!rd?.avisos?.length) { poner(contenedor, el("div", { class: "vacio", text: "El radar no encontró nada fuera de lo normal hoy." })); return; }
  poner(contenedor, el("p", { class: "nota", text: `Vigila ${rd.revisadas} series oficiales y avisa solo si algo se sale de lo normal: récords de 5 años o más, o saltos muy fuera de lo habitual. Son detecciones automáticas, sin revisión humana.` }));
  const caja = el("div", { class: "grilla-piedras" });
  for (const a of rd.avisos) {
    const lienzo = el("canvas", { "aria-hidden": "true" });
    caja.append(el("article", { class: "piedra senal sin-gestos" }, el("div", { class: "contenido" },
      el("span", { class: "tipo", text: `${a.tipo} · ${periodo(a.ultima_fecha, a.frecuencia)}` }),
      el("p", { class: "texto-senal" }, conGlosario(a.texto)),
      el("p", { class: "fuente" }, conGlosario(a.fuente), " · ", el("a", { href: a.enlace, target: "_blank", rel: "noopener", text: "datos ↗" })),
      el("div", { class: "mini" }, lienzo))));
    mini(lienzo, a.puntos, css("--pastel")); // el radar no sabe si subir es bueno o malo: color neutro
  }
  poner(contenedor, caja);
  if (rd.otros?.length) {
    poner(contenedor, el("details", { class: "mas" }, el("summary", { text: `otras ${rd.total_avisos - rd.avisos.length} señales más débiles` }),
      el("ul", {}, rd.otros.map((o) => el("li", {}, el("a", { href: o.enlace, target: "_blank", rel: "noopener", text: o.texto }))))));
  }
  poner(contenedor, el("p", { class: "nota", text: `Actualizado: ${numero(rd.revisadas, 0)} series revisadas.` }));
}
