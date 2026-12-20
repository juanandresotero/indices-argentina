/* Indicadores por gobierno: los tres lado a lado, o uno solo con sus tarjetas. */
import { el, numero, periodo, lectura, valorEn, corteGobierno, GOBIERNOS, css, poner } from "../util.js";
import { todasLasSeries } from "../datos.js";
import { mini } from "../graficos.js";
import { marcaMC } from "../tarjetas.js";
import { subpestanas } from "./alertas.js";

/** Valor al asumir y al irse (o hoy). Si el gobierno empezó antes de los datos, se usa el primer dato. */
export function tramo(puntos, g, frecuencia = "mensual") {
  if (!puntos?.length) return null;
  let ini = valorEn(puntos, corteGobierno(g.desde, frecuencia)), primerDato = false;
  if (!ini && puntos[0][0] < (g.hasta || "9999")) { ini = puntos[0]; primerDato = true; }
  const fin = g.hasta ? valorEn(puntos, corteGobierno(g.hasta, frecuencia)) : puntos.at(-1);
  if (!ini || !fin || ini === fin || fin[0] < ini[0]) return null;
  return { ini, fin, primerDato };
}

export async function pantallaGobiernos(contenedor, r, elegido = "todos") {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  poner(contenedor,
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Por ", el("em", { text: "gobierno" }))),
    subpestanas(elegido, [["todos", "Los tres", "#/gobiernos/todos"], ...GOBIERNOS.map((g) => [g.id, g.nombre, `#/gobiernos/${g.id}`])], true),
    el("p", { class: "nota", text: "Cada indicador comparado entre el último dato al asumir y el último al irse (o hoy). Muestra qué pasó durante cada gestión, no cuánto se debe a ella: también pesan el mundo, el clima, la pandemia y la herencia recibida." }));

  // Lectura de cada indicador en cada gobierno
  const lecturas = {};
  for (const ind of visibles) {
    lecturas[ind.id] = {};
    for (const g of GOBIERNOS) {
      const t = tramo(series[ind.id], g, ind.frecuencia);
      if (t) lecturas[ind.id][g.id] = { ...t, l: lectura(ind, t.ini[1], t.fin[1]) };
    }
  }
  const conteo = (gid) => {
    const c = { bueno: 0, malo: 0, quieto: 0, neutro: 0 };
    for (const ind of visibles) { const x = lecturas[ind.id][gid]; if (x) c[x.l.tono] += 1; }
    return c;
  };

  // Marcador por gobierno
  poner(contenedor, el("div", { class: "marcador-gobiernos" }, GOBIERNOS.filter((g) => elegido === "todos" || g.id === elegido).map((g) => {
    const c = conteo(g.id);
    return el("a", { class: "gob", href: `#/gobiernos/${g.id}` },
      el("span", { class: "rotulo", text: g.hasta ? `${g.nombre} · ${g.desde.slice(0, 4)}-${g.hasta.slice(0, 4)}` : `${g.nombre} · desde ${g.desde.slice(0, 4)}` }),
      el("div", { class: "cuentas" },
        el("span", { class: "bueno" }, el("strong", { text: String(c.bueno) }), " mejoraron"),
        el("span", { class: "malo" }, el("strong", { text: String(c.malo) }), " empeoraron"),
        el("span", { class: "quieto" }, el("strong", { text: String(c.quieto + c.neutro) }), " otros")));
  })));

  if (elegido === "todos") {
    for (const area of r.areas) {
      const inds = visibles.filter((i) => i.area === area.id);
      if (!inds.length) continue;
      poner(contenedor, el("section", { class: "bloque" }, el("h2", { text: area.nombre }),
        el("div", { class: "matriz" },
          el("div", { class: "fila cabecera" }, el("span"), GOBIERNOS.map((g) => el("span", { class: "col", text: g.nombre }))),
          inds.map((ind) => el("div", { class: "fila" },
            el("a", { class: "nombre-fila", href: `#/indicador/${ind.id}` }, ind.nombre, marcaMC(ind)),
            GOBIERNOS.map((g) => {
              const x = lecturas[ind.id][g.id];
              if (!x) return el("span", { class: "celda vacia", text: "sin datos" });
              const c = x.l;
              return el("span", { class: `celda ${c.tono}`, title: `${c.frase} (${periodo(x.ini[0], ind.frecuencia)} → ${periodo(x.fin[0], ind.frecuencia)})` },
                el("span", { class: "simbolo", text: c.simbolo }), cambioCorto(ind, x));
            }))))));
    }
    return;
  }

  // Un solo gobierno: tarjetas con su tramo
  const g = GOBIERNOS.find((x) => x.id === elegido);
  for (const area of r.areas) {
    const inds = visibles.filter((i) => i.area === area.id && lecturas[i.id][g.id]);
    if (!inds.length) continue;
    poner(contenedor, el("section", { class: "area" }, el("h2", { text: area.nombre }),
      el("div", { class: "grilla-piedras" }, inds.map((ind) => {
        const x = lecturas[ind.id][g.id];
        const lienzo = el("canvas", { "aria-hidden": "true" });
        const tarjeta = el("a", { class: `piedra sin-gestos tono-${x.l.tono}`, href: `#/indicador/${ind.id}` }, el("div", { class: "contenido" },
          el("div", { class: "cabeza" }, el("span", { class: "nombre" }, ind.nombre, marcaMC(ind)),
            el("span", { class: `sello ${x.l.tono}` }, el("span", { class: "simbolo", text: x.l.simbolo }), x.l.sello)),
          el("span", { class: "valor" }, `${numero(x.ini[1], ind.decimales ?? 1)} → ${numero(x.fin[1], ind.decimales ?? 1)}`, el("span", { class: "unidad", text: ind.unidad })),
          el("p", { class: `frase ${x.l.tono}`, text: x.l.frase.replace(/\.\s/, ` durante el gobierno de ${g.nombre}. `) }),
          el("div", { class: "estado" }, el("span", { class: "fecha", text: `${periodo(x.ini[0], ind.frecuencia)}${x.primerDato ? " (primer dato)" : ""} → ${periodo(x.fin[0], ind.frecuencia)}` })),
          el("div", { class: "mini" }, lienzo)));
        const pts = series[ind.id].filter((p) => p[0] >= x.ini[0] && p[0] <= x.fin[0]);
        setTimeout(() => mini(lienzo, pts, ind.mejor ? { mejor: ind.mejor } : css("--neutro")), 0);
        return tarjeta;
      }))));
  }
}

function cambioCorto(ind, x) {
  const desde = x.ini[1], hasta = x.fin[1];
  const diff = hasta - desde;
  if (ind.unidad.trim().startsWith("%")) return `${diff >= 0 ? "+" : "−"}${numero(Math.abs(diff), 1)} pts`;
  if (desde > 0 && hasta > 0 && !ind.cambio_absoluto) return `${diff >= 0 ? "+" : "−"}${numero(Math.abs(diff / desde) * 100, 0)}%`;
  return `${diff >= 0 ? "+" : "−"}${numero(Math.abs(diff), 1)}`;
}
