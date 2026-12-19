/* Inicio: todo lo importante en una pantalla, sin bajar. De acá se desprende el resto de la app. */
import { el, numero, prefs, RANGOS, css, periodo, recortar, poner } from "../util.js";
import { mosaico, registrarFavoritosBase } from "../tarjetas.js";
import { lineaTiempo, mini } from "../graficos.js";
import { calcularPulso, calcularNotas, textoPulso } from "../pulso.js";
import { todasLasSeries } from "../datos.js";
import { senalesRojas } from "./alertas.js";
import { clasificar, contadores } from "../contadores.js";
import { info } from "../glosario.js";
import { icono } from "../iconos.js";

/** Los 6 del inicio: los que elegiste (o los de fábrica), con 2 lugares para lo que se está moviendo si está activado. */
export function seisDelInicio(r) {
  const p = prefs();
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const dinamicos = p.dinamicos !== false;
  const base = p.fijados || r.favoritos;
  const fijos = base.slice(0, dinamicos ? 4 : 6).map((id) => visibles.find((i) => i.id === id)).filter(Boolean);
  const extra = [];
  if (dinamicos) for (const d of r.destacados) {
    if (extra.length === 2) break;
    const ind = visibles.find((i) => i.id === d.indicador);
    if (ind && !fijos.includes(ind) && !extra.includes(ind)) extra.push(ind);
  }
  return { fijos, extra };
}

export async function pantallaInicio(contenedor, r) {
  const p = prefs();
  const rango = RANGOS.find((x) => x.id === p.rango) || RANGOS[2];
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);
  const { fijos, extra } = seisDelInicio(r);
  const rojas = senalesRojas(r).length;

  const tNota = el("a", { class: "panel panel-nota", href: "#/nota" }, el("span", { class: "p-rotulo", text: "Nota en datos" }), el("span", { class: "p-cargando", text: "…" }));
  const tPulso = el("a", { class: "panel panel-pulso", href: "#/pulso" }, el("span", { class: "p-rotulo", text: "Pulso del país" }), el("span", { class: "p-cargando", text: "…" }));
  const tBalance = el("a", { class: "panel panel-balance", href: "#/balance" }, el("span", { class: "p-cargando", text: "contando…" }));
  const menu = (hash, ic, nombre, insignia = null, clase = "") => el("a", { class: `acceso ${clase}`, href: hash },
    el("span", { class: "a-icono" }, icono(ic), insignia ? el("span", { class: "insignia", text: String(insignia) }) : null),
    el("span", { class: "a-nombre", text: nombre }));

  poner(contenedor, el("div", { class: "inicio" },
    el("div", { class: "fila-paneles" }, tNota, tPulso),
    tBalance,
    el("div", { class: "mosaicos" },
      fijos.map((ind) => mosaico(ind, { rangoMeses: rango.meses })),
      extra.map((ind) => mosaico(ind, { rangoMeses: rango.meses, etiqueta: "se mueve" }))),
    el("nav", { class: "accesos", "aria-label": "Secciones" },
      menu("#/s/indicadores", "indicadores", "Indicadores", visibles.length),
      menu("#/s/alertas", "alertas", "Alertas", rojas, "rojo"),
      menu("#/s/analisis", "analisis", "Análisis"),
      menu("#/s/futuro", "futuro", "Futuro"))));

  // Lo que necesita todas las series
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const notas = calcularNotas(calculo, visibles, prefs().pesos);
  const actual = notas.at(-1);
  tNota.replaceChildren(
    el("span", { class: "p-rotulo" }, "Nota en datos", info("Promedio de cómo cambió cada indicador guía desde que asumió el gobierno (5 = igual, 10 = mejoró mucho). Tocá para ver el desglose y cambiar los pesos.")),
    el("span", { class: "p-grande" }, actual.nota == null ? "—" : numero(actual.nota, 1), el("small", { text: "/10" })),
    el("span", { class: "p-pie", text: `${actual.nombre} · ${notas.slice(0, -1).map((n) => `${n.nombre} ${n.nota == null ? "—" : numero(n.nota, 1)}`).join(" · ")}` }));
  const ultimo = calculo.pulso.at(-1);
  const lienzo = el("canvas", { "aria-hidden": "true" });
  tPulso.replaceChildren(
    el("span", { class: "p-rotulo" }, "Pulso del país", info("Una sola línea que promedia 12 indicadores guía, cada uno comparado con su propia historia desde 2016. Arriba de cero = mejor que lo habitual.")),
    el("span", { class: "p-medio", text: textoPulso(ultimo?.[1]) }),
    el("div", { class: "p-mini" }, lienzo));
  mini(lienzo, recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), css("--serie-1"));

  const dias = prefs().diasContador || 30;
  const g = clasificar(visibles, series, dias);
  const total = g.bueno.length + g.malo.length || 1;
  tBalance.replaceChildren(
    el("span", { class: "b-texto" }, `En ${dias} días`),
    el("span", { class: "b-cifra bueno" }, el("strong", { text: String(g.bueno.length) }), " mejoraron"),
    el("span", { class: "b-cifra malo" }, el("strong", { text: String(g.malo.length) }), " empeoraron"),
    el("span", { class: "b-barra" }, el("span", { class: "b-bueno", style: `width:${(g.bueno.length / total) * 100}%` })),
    el("span", { class: "b-ir", "aria-hidden": "true", text: "›" }));
}

/* Pantallas de detalle que salen del inicio */
export async function pantallaPulso(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const ultimo = calculo.pulso.at(-1);
  let meses = 60;
  const lienzo = el("canvas", { role: "img", "aria-label": "Pulso del país" });
  const botones = el("div", { class: "segmentos" }, [12, 36, 60, 120].map((m) => el("button", { type: "button", "data-m": String(m), text: m < 12 ? `${m}m` : `${m / 12} ${m === 12 ? "año" : "años"}`,
    onclick: () => { meses = m; dibujar(); } })));
  const dibujar = () => {
    botones.querySelectorAll("button").forEach((b) => b.classList.toggle("activo", Number(b.dataset.m) === meses));
    lineaTiempo(lienzo, [{ nombre: "Pulso", puntos: recortar(calculo.pulso.map(([m, v]) => [m, v]), meses, 400), color: css("--serie-1"), agua: true }], { unidad: "desvíos", decimales: 2 });
  };
  poner(contenedor,
    el("div", { class: "cabeza-dato" }, el("span", { class: "cd-valor", text: textoPulso(ultimo?.[1]) }),
      info("Para cada indicador guía (inflación, salario real, actividad, desempleo, pobreza, superávit, reservas, riesgo país, empleo privado, deuda, consumo e informalidad) se mide qué tan bueno es cada mes comparado con su propia historia desde 2016. La línea es el promedio. Puede esconder que unos mejoran mientras otros empeoran.")),
    el("p", { class: "sub", text: `${periodo(ultimo[0], "mensual")} · ${ultimo[2]} indicadores` }),
    el("section", { class: "grupo" }, botones, el("div", { class: "lienzo alto" }, lienzo)));
  dibujar();
}

export async function pantallaBalance(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  poner(contenedor, contadores(visibles, series));
}
