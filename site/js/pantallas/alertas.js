/* Alertas: zona roja (lo negativo), contradicciones (datos que se contradicen) y radar. */
import { el, numero, periodo, cambio, lectura, css, poner, prefs, guardarPrefs } from "../util.js";
import { mini } from "../graficos.js";
import { radar as cargarRadar } from "../datos.js";
import { conGlosario } from "../glosario.js";
import { tarjeta } from "../tarjetas.js";

/** Todo lo negativo: destacados malos + indicadores que empeoraron en el último año. */
export function senalesRojas(r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const salida = r.destacados.filter((d) => d.tono === "malo").map((d) => ({ id: d.indicador, texto: d.texto, peso: d.peso + 10 }));
  const meses = (a, b) => { const [a1, m1] = a.split("-").map(Number), [a2, m2] = b.split("-").map(Number); return (a2 - a1) * 12 + (m2 - m1); };
  for (const ind of visibles) {
    const e = ind.estado, h = e.hace_un_anio;
    if (!h || !e.ultima_fecha) continue;
    const distancia = meses(h[0], e.ultima_fecha);
    if (distancia < 11 || distancia > 13) continue; // "en un año" tiene que ser un año
    const c = cambio(ind, h[1], e.ultimo_valor);
    if (!c || lectura(ind, h[1], e.ultimo_valor).tono !== "malo" || salida.some((s) => s.id === ind.id)) continue;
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
  else await radar(contenedor, r);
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

async function radar(contenedor, r) {
  const rd = await cargarRadar();
  // Récords y rachas de los indicadores de la app: buenos y malos, ordenados por importancia
  const filtro = prefs().radarFiltro || "ambos";
  const marcas = (r.destacados || []).filter((d) => (d.tipo === "extremo" || d.tipo === "racha") && (d.tono === "bueno" || d.tono === "malo"))
    .filter((d) => filtro === "ambos" || (filtro === "buenos" ? d.tono === "bueno" : d.tono === "malo"))
    .sort((a, b) => b.peso - a.peso || (a.tipo === "extremo" ? -1 : 1));
  const elegir = (v) => { const q = prefs(); q.radarFiltro = v; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); };
  poner(contenedor,
    el("div", { class: "segmentos radar-filtro" }, [["ambos", "Ambos"], ["buenos", "Buenos"], ["malos", "Malos"]].map(([v, t]) =>
      el("button", { type: "button", class: v === filtro ? "activo" : "", text: t, onclick: () => elegir(v) }))),
    el("section", { class: "bloque" }, el("h2", { text: "Récords y rachas de los indicadores" }),
      marcas.length ? el("ul", { class: "marcas-radar" }, marcas.map((d) => el("li", { class: d.tono },
        el("a", { href: `#/indicador/${d.indicador}` },
          el("span", { class: "mr-icono", text: d.tono === "bueno" ? "↗" : "↘" }),
          el("span", { class: "mr-texto" }, el("span", { class: "mr-tipo", text: `${d.tipo === "extremo" ? "récord" : "racha"} · ${d.tono === "bueno" ? "bueno" : "malo"}` }), d.texto)))))
        : el("p", { class: "vacio", text: "Nada de este tipo por ahora." })));
  if (filtro !== "ambos" || !rd?.avisos?.length) return; // las señales automáticas no saben si son buenas o malas: solo en "Ambos"
  poner(contenedor, el("h2", { class: "separado", text: "Señales automáticas de otras series del Estado" }), el("p", { class: "nota", text: `Vigila ${rd.revisadas} series oficiales y avisa solo si algo se sale de lo normal: récords de 5 años o más, o saltos muy fuera de lo habitual. Son detecciones automáticas, sin revisión humana.` }));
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
