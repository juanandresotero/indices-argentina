import { pantallaInversiones } from "./inversiones.js";
/* Futuro: pronósticos oficiales (FMI, consenso de economistas), lectura de IA y datos para pensar inversiones. */
import { PAIS, esArgentina } from "../pais.js";
import { el, numero, periodo, cambio, poner } from "../util.js";
import { paises as cargarPaises, ia as cargarIa, radar as cargarRadar } from "../datos.js";
import { subpestanas } from "./alertas.js";
import { conGlosario } from "../glosario.js";

export async function pantallaFuturo(contenedor, r, sub = "pronosticos") {
  poner(contenedor, 
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Hacia ", el("em", { text: "adelante" }))),
    // La lectura con IA y las inversiones son solo de Argentina por ahora: en los demás países no aparecen
    subpestanas(sub, [["pronosticos", "Pronósticos", "#/futuro/pronosticos"], ...(esArgentina ? [["ia", "Lectura con IA", "#/futuro/ia"], ["inversiones", "Para pensar inversiones", "#/futuro/inversiones"]] : [])]));
  if (sub === "ia" && esArgentina) await lecturaIa(contenedor);
  else if (sub === "inversiones" && esArgentina) await inversiones(contenedor, r);
  else await pronosticos(contenedor, r);
}

/* ---------- Pronósticos ---------- */
async function pronosticos(contenedor, r) {
  const p = await cargarPaises();
  const rem = r.indicadores.find((i) => i.id === "inflacion_esperada");
  poner(contenedor, el("p", { class: "nota" }, conGlosario(`Lo que pronostican el FMI (World Economic Outlook) y los economistas que encuesta el Banco Central (${esArgentina ? "REM" : "encuesta de expectativas"}). Son pronósticos: se equivocan seguido${esArgentina ? ", sobre todo en Argentina" : ""}. Sirven para saber qué espera el consenso, no para saber qué va a pasar.`)));
  if (rem) {
    poner(contenedor, el("section", { class: "bloque destacado-futuro" },
      el("span", { class: "rotulo", text: "Inflación que esperan los economistas, próximos 12 meses" }),
      el("strong", { class: "valor-gigante", text: `${numero(rem.estado.ultimo_valor, 1)}%` }),
      el("span", { class: "sub" }, conGlosario(`${PAIS.encuesta} · ${periodo(rem.estado.ultima_fecha, "mensual")}`))));
  }
  if (!p) return;
  const anioActual = new Date().getFullYear();
  const anios = [0, 1, 2, 3, 4, 5].map((k) => anioActual + k);
  const filas = p.indicadores.filter((i) => i.fuente.startsWith("FMI")).map((ind) => {
    const serie = ind.series[PAIS.codigo] || [];
    const ultimoReal = serie.filter((x) => !x[2]).at(-1);
    return el("tr", {}, el("td", { text: ind.nombre }),
      el("td", { class: "real", text: ultimoReal ? `${numero(ultimoReal[1], Math.abs(ultimoReal[1]) >= 1000 ? 0 : 1)} (${ultimoReal[0]})` : "—" }),
      ...anios.map((a) => {
        const v = serie.find((x) => x[0] === a);
        return el("td", { class: v?.[2] ? "proy" : "", text: v ? numero(v[1], Math.abs(v[1]) >= 1000 ? 0 : 1) : "—" });
      }));
  });
  poner(contenedor, el("section", { class: "bloque" },
    el("h2", { text: `${PAIS.nombre} según el FMI, a 1-5 años` }),
    el("div", { class: "tabla-scroll" }, el("table", { class: "tabla" },
      el("thead", {}, el("tr", {}, el("th", { text: "Indicador" }), el("th", { text: "Último real" }), ...anios.map((a) => el("th", { text: String(a) })))),
      el("tbody", {}, filas))),
    el("p", { class: "nota" }, conGlosario(`FMI, World Economic Outlook, edición ${p.edicion_fmi || "—"}. En cursiva: pronósticos. Se revisan en abril y octubre.`))));

  // Ranking regional de crecimiento esperado
  const crec = p.indicadores.find((i) => i.id === "crecimiento");
  if (crec) {
    const ranking = Object.entries(p.paises).map(([c, nombre]) => {
      const proy = (crec.series[c] || []).filter((x) => x[2] && x[0] > anioActual - 1 && x[0] <= anioActual + 4);
      const prom = proy.length ? proy.reduce((a, x) => a + x[1], 0) / proy.length : null;
      return { nombre, prom, arg: c === PAIS.codigo };
    }).filter((x) => x.prom != null).sort((a, b) => b.prom - a.prom);
    poner(contenedor, el("section", { class: "bloque" },
      el("h2", { text: "Quién crecería más en la región (próximos 5 años, según el FMI)" }),
      el("ol", { class: "ranking" }, ranking.map((x) => el("li", { class: x.arg ? "arg" : "" }, el("span", { text: x.nombre }), el("strong", { text: `${numero(x.prom, 1)}% por año` }))))));
  }
}

/* ---------- Lectura con IA ---------- */
async function lecturaIa(contenedor) {
  const ia = await cargarIa();
  if (!ia) {
    poner(contenedor, el("div", { class: "vacio" },
      el("strong", { text: "La lectura con IA está lista pero apagada." }),
      el("p", { text: "Para prenderla hace falta una clave de la API de Claude (se crea en console.anthropic.com y cuesta unos pocos dólares por mes). Una vez cargada como secreto ANTHROPIC_API_KEY en el repositorio de GitHub, la app genera sola una lectura nueva cada día, cruzando todos los datos." }),
      el("p", { text: "Va a estar siempre marcada como “opinión de IA”: puede equivocarse con mucha seguridad. Los datos de las otras pantallas no dependen de ella." })));
    return;
  }
  poner(contenedor, 
    el("p", { class: "aviso ia", text: `Opinión de IA (${ia.modelo}), generada el ${ia.generado.slice(0, 10)} con los datos de la app. Puede equivocarse: chequeá siempre contra los datos y sus fuentes.` }),
    ...ia.secciones.map((s) => el("section", { class: "bloque lectura" }, el("h2", { text: s.titulo }), ...s.parrafos.map((t) => el("p", {}, conGlosario(t))))));
}

/* ---------- Para pensar inversiones (datos, no recomendaciones) ---------- */
async function inversiones(contenedor, r) {
  const por = Object.fromEntries(r.indicadores.map((i) => [i.id, i]));
  const v = (id) => por[id]?.estado?.ultimo_valor;
  const p = await cargarPaises();
  const rd = await cargarRadar();
  await pantallaInversiones(contenedor, r);
  poner(contenedor, el("h2", { class: "separado", text: "El panorama hoy" }));

  const tarjetas = [];
  // Tasa real esperada
  if (v("tasa_plazo_fijo") != null && v("inflacion_esperada") != null) {
    const tasa = v("tasa_plazo_fijo"), inf = v("inflacion_esperada");
    const efectiva = ((1 + tasa / 1200) ** 12 - 1) * 100; // renovándolo todo el año: 22,7% nominal son 25,2% efectivos
    const real = ((1 + efectiva / 100) / (1 + inf / 100) - 1) * 100;
    tarjetas.push(pieza("Plazo fijo contra inflación esperada",
      `${numero(real, 1)}% real anual`, real >= 0 ? "bueno" : "malo",
      `Un plazo fijo paga ${numero(tasa, 1)}% anual (${numero(efectiva, 1)}% si se renueva todo el año) y los economistas esperan ${numero(inf, 1)}% de inflación en 12 meses. Si se cumple, ${real >= 0 ? "le ganaría" : "perdería contra"} la inflación por ${numero(Math.abs(real), 1)} puntos. Los instrumentos que ajustan por inflación (CER) protegen de que la inflación sea mayor a la esperada; los de tasa fija ganan si es menor.`));
  }
  // Dólar contra precios
  const dol = por.dolar_oficial, infA = v("inflacion_interanual");
  if (dol?.estado?.hace_un_anio && infA != null) {
    const subaDolar = (dol.estado.ultimo_valor / dol.estado.hace_un_anio[1] - 1) * 100;
    const realDolar = ((1 + subaDolar / 100) / (1 + infA / 100) - 1) * 100;
    tarjetas.push(pieza(esArgentina ? "Dólar oficial contra precios (último año)" : "Dólar contra precios (último año)", `${realDolar >= 0 ? "+" : ""}${numero(realDolar, 1)}% real`, null,
      `El dólar oficial subió ${numero(subaDolar, 1)}% y los precios ${numero(infA, 1)}%. ${realDolar < 0 ? "El dólar se abarató en términos reales: comprar dólares cuesta menos que hace un año medido en lo que compran los pesos." : "El dólar se encareció en términos reales."}`));
  }
  // Riesgo país
  const rp = por.riesgo_pais;
  if (rp?.estado?.hace_un_anio) {
    const c = cambio(rp, rp.estado.hace_un_anio[1], rp.estado.ultimo_valor);
    tarjetas.push(pieza("Riesgo país", `${numero(rp.estado.ultimo_valor, 0)} puntos`, c?.tono,
      `${c.texto} en un año. Cuando el riesgo país baja, suben los precios de los bonos en dólares (y al revés). En ${numero(rp.estado.ultimo_valor, 0)} puntos, los bonos argentinos pagan unos ${numero(rp.estado.ultimo_valor / 100, 1)} puntos más que los de EE.UU.: más rendimiento a cambio de más riesgo de default.`));
  }
  // Sectores que crecen
  const sectores = ["industria", "construccion", "exportaciones", "ventas_supermercados", "consumo", "inversion"].map((id) => por[id]).filter(Boolean)
    .map((ind) => ({ ind, c: cambio(ind, ind.estado.hace_un_anio?.[1], ind.estado.ultimo_valor) })).filter((x) => x.c);
  const senales = (rd?.avisos || []).map((a) => a.texto);
  tarjetas.push(pieza("Dónde se ve movimiento en los datos", null, null,
    [...sectores.map((x) => `${x.c.flecha} ${x.ind.nombre.replace(/ \(.*\)/, "")}: ${x.c.texto} en un año`), ...senales.slice(0, 2).map((t) => `≋ ${t}`)],
    "Que un sector crezca no garantiza que sus acciones o activos suban: el mercado suele anticiparlo."));
  // Región
  const crec = p?.indicadores.find((i) => i.id === "crecimiento");
  if (crec) {
    const anio = new Date().getFullYear();
    const prom = (c) => { const x = (crec.series[c] || []).filter((y) => y[2] && y[0] >= anio && y[0] <= anio + 4); return x.length ? x.reduce((a, y) => a + y[1], 0) / x.length : null; };
    const lista = Object.entries(p.paises).map(([c, n]) => [n, prom(c)]).filter((x) => x[1] != null).sort((a, b) => b[1] - a[1]).slice(0, 5);
    tarjetas.push(pieza("Crecimiento esperado a 5 años (FMI)", null, null, lista.map(([n, x]) => `${n}: ${numero(x, 1)}% por año`),
      "Pronósticos del FMI: se revisan dos veces por año y se equivocan seguido."));
  }
  poner(contenedor, el("div", { class: "grilla-piedras" }, tarjetas));

  if (!esArgentina) return; // la tabla habla de instrumentos argentinos (CER, letras, bonos en dólares)
  poner(contenedor, el("section", { class: "bloque" }, el("h2", { text: "Cómo le va a cada tipo de instrumento según el escenario" }),
    el("div", { class: "tabla-scroll" }, el("table", { class: "tabla" },
      el("thead", {}, el("tr", {}, el("th", { text: "Si pasa esto…" }), el("th", { text: "Suele favorecer" }), el("th", { text: "Suele perjudicar" }))),
      el("tbody", {}, [
        ["La inflación baja más de lo esperado", "Tasa fija en pesos (plazo fijo, letras a tasa fija)", "Bonos que ajustan por inflación (CER)"],
        ["La inflación sube o sorprende para arriba", "Bonos CER, activos reales", "Tasa fija en pesos, efectivo en pesos"],
        ["Baja el riesgo país", "Bonos en dólares, acciones argentinas", "Quien quedó afuera esperando"],
        ["Devaluación fuerte", "Dólares, bonos en dólares, exportadoras", "Activos en pesos, importadoras"],
        ["La economía crece con fuerza", "Acciones de empresas ligadas al consumo y la construcción", "Instrumentos muy conservadores (rinden menos que el resto)"],
      ].map((f) => el("tr", {}, f.map((t) => el("td", { text: t }))))))),
    el("p", { class: "nota", text: "Son tendencias generales, con muchas excepciones. Los precios de mercado ya reflejan lo que los inversores esperan: se gana o se pierde según lo que pase respecto de esas expectativas." })));
}

function pieza(titulo, valor, tono, texto, nota) {
  return el("article", { class: "piedra sin-gestos pensar" }, el("div", { class: "contenido" },
    el("span", { class: "nombre", text: titulo }),
    valor ? el("span", { class: `valor ${tono ? `cambio ${tono}` : ""}`, text: valor }) : null,
    Array.isArray(texto) ? el("ul", { class: "lista-pensar" }, texto.map((t) => el("li", {}, conGlosario(t)))) : el("p", {}, conGlosario(texto)),
    nota ? el("p", { class: "nota", text: nota }) : null));
}
