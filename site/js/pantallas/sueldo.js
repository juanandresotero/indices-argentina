/* ¿Mi sueldo le ganó a la inflación? Cuánto cobrabas en un mes y cuánto cobrás ahora: si ganaste o perdiste poder de
   compra, cuánto tendrías que cobrar para quedar igual, y cómo te fue al lado del salario promedio, la jubilación
   mínima y los docentes en el mismo tiempo. Los montos no se guardan ni salen del teléfono. */
import { el, numero, poner, valorEn, periodo, MESES } from "../util.js";
import { PAIS } from "../pais.js";
import { serie } from "../datos.js";
import { campoElegir } from "./jugar.js";
import * as A from "../analitica.js";

const COMPARAR = [["salario_real", "Salario promedio en blanco"], ["jubilacion_minima_real", "Jubilación mínima"], ["salario_docente_real", "Docentes"]];
const leerMonto = (t) => Number(String(t).replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""));

export async function pantallaSueldo(contenedor, r) {
  const infl = await serie("inflacion_mensual");
  if (infl.length < 13) { poner(contenedor, el("p", { class: "vacio", text: "Faltan datos de inflación." })); return; }
  const meses = infl.slice(0, -1).map(([f]) => f.slice(0, 7));
  const opciones = meses.map((m) => ({ id: m, rotulo: `${MESES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`, grupo: m.slice(0, 4) })).reverse();
  const sel = { mes: meses.at(-12) || meses[0] }; // de entrada, hace un año justo
  const antes = el("input", { type: "text", inputmode: "numeric", class: "av-numero", placeholder: "Ej.: 800.000", "aria-label": "Cuánto cobrabas" });
  const ahora = el("input", { type: "text", inputmode: "numeric", class: "av-numero", placeholder: "Ej.: 1.100.000", "aria-label": "Cuánto cobrás ahora" });
  const salida = el("div", { class: "su-salida" });
  const comparables = (await Promise.all(COMPARAR.map(async ([id, nombre]) => {
    const ind = r.indicadores.find((i) => i.id === id);
    return ind ? { id, nombre, ind, pts: await serie(id) } : null;
  }))).filter(Boolean);

  const calcular = () => {
    const a = leerMonto(antes.value), b = leerMonto(ahora.value), inf = A.inflacionDesde(infl, sel.mes);
    salida.replaceChildren();
    if (!inf) return;
    const hasta = periodo(`${inf.hasta}-01`, "mensual"), desde = periodo(`${sel.mes}-01`, "mensual");
    if (!(a > 0) || !(b > 0)) {
      poner(salida, el("p", { class: "jg-texto" }, `Desde ${desde} hasta ${hasta}, los precios subieron `, el("b", { text: `${numero(inf.pct, 1)}%` }), ". Poné los dos sueldos para ver cómo te fue."));
      return;
    }
    const real = A.real((b / a - 1) * 100, inf.pct), empate = a * (1 + inf.pct / 100), gano = real >= 0;
    const barras = [{ nombre: "Vos", pct: real, vos: true }];
    for (const c of comparables) {
      const ini = valorEn(c.pts, `${sel.mes}-31`), fin = c.pts.at(-1);
      if (ini && fin && fin[0] > ini[0]) barras.push({ nombre: c.nombre, pct: (fin[1] / ini[1] - 1) * 100, nota: `hasta ${periodo(fin[0], c.ind.frecuencia)}`, href: `#/indicador/${c.id}` });
    }
    const maximo = Math.max(...barras.map((x) => Math.abs(x.pct)), 1);
    poner(salida,
      el("div", { class: `su-veredicto ${gano ? "bueno" : "malo"}` },
        el("small", { text: Math.abs(real) < 0.5 ? "Quedaste igual" : gano ? "Le ganaste a la inflación" : "Te ganó la inflación" }),
        el("b", { text: `${real >= 0 ? "+" : "−"}${numero(Math.abs(real), 1)}%` }),
        el("span", { text: `de poder de compra desde ${desde}` })),
      el("p", { class: "jg-texto" }, `Los precios subieron ${numero(inf.pct, 1)}% de ${desde} a ${hasta} y tu sueldo ${numero((b / a - 1) * 100, 1)}%. Para quedar igual, hoy tendrías que cobrar `, el("b", { text: `$${numero(empate, 0)}` }), "."),
      el("section", { class: "bloque" }, el("h2", { text: "Al lado de otros, en el mismo tiempo" }),
        el("div", { class: "su-barras" }, barras.map((x) => el(x.href ? "a" : "div", { class: `su-fila${x.vos ? " vos" : ""}`, href: x.href || null },
          el("span", { class: "su-nombre" }, x.nombre, x.nota ? el("small", { text: ` ${x.nota}` }) : null),
          el("span", { class: "su-eje" }, el("i", { class: x.pct >= 0 ? "bueno" : "malo", style: `width:${(Math.abs(x.pct) / maximo) * 50}%;${x.pct >= 0 ? "left:50%" : `right:50%`}` })),
          el("span", { class: "su-pct", text: `${x.pct >= 0 ? "+" : "−"}${numero(Math.abs(x.pct), 1)}%` })))),
        el("p", { class: "jg-chico", text: "Cuánto ganó o perdió cada uno contra la inflación desde el mismo mes (los promedios llegan hasta su último dato publicado)." })));
  };
  antes.addEventListener("input", calcular); ahora.addEventListener("input", calcular);
  poner(contenedor, el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "¿Mi sueldo le ganó a la ", el("em", { text: "inflación?" }))),
    el("p", { class: "nota", text: `Elegí un mes, poné cuánto cobrabas entonces y cuánto cobrás ahora (los dos en bruto o los dos en mano). La cuenta usa la inflación oficial mes a mes${PAIS.codigo === "ARG" ? " del INDEC" : " del INE"}. Los montos no se guardan ni salen de tu teléfono.` }),
    el("div", { class: "av-form" },
      campoElegir(opciones, sel.mes, (m) => { sel.mes = m; calcular(); }, { letra: "1", clase: "a", titulo: "El mes del sueldo viejo" }),
      el("label", { class: "av-campo" }, el("span", { text: "Cuánto cobrabas ese mes ($)" }), antes),
      el("label", { class: "av-campo" }, el("span", { text: "Cuánto cobrás ahora ($)" }), ahora)),
    salida);
  calcular();
}
