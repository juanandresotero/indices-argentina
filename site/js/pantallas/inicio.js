/* Inicio: todo lo importante en una pantalla, sin bajar. De acá se desprende el resto de la app. */
import { el, numero, prefs, RANGOS, css, periodo, recortar, poner } from "../util.js";
import { mosaico, registrarFavoritosBase } from "../tarjetas.js";
import { lineaTiempo, mini } from "../graficos.js";
import { calcularPulso, calcularNotas, textoPulso } from "../pulso.js";
import { todasLasSeries } from "../datos.js";
import { clasificar, contadores } from "../contadores.js";
import { info } from "../glosario.js";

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

/** Medidor curvo de la nota (0 a 10), con un puntito por cada gobierno anterior. */
function medidor(nota, anteriores) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 120 66");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("medidor");
  const arco = "M10 60 A50 50 0 0 1 110 60";
  const punto = (n) => { const a = Math.PI * (1 - n / 10); return [60 + 50 * Math.cos(a), 60 - 50 * Math.sin(a)]; };
  let html = `<path d="${arco}" class="m-pista" pathLength="100"/>`;
  if (nota != null) html += `<path d="${arco}" class="m-valor-arco" pathLength="100" stroke-dasharray="${Math.max(0.5, nota * 10)} 100"/>`;
  for (const a of anteriores) if (a.nota != null) { const [x, y] = punto(a.nota); html += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" class="m-otro"><title>${a.nombre}: ${numero(a.nota, 1)}</title></circle>`; }
  svg.innerHTML = html;
  return svg;
}
const tonoNota = (n) => (n == null ? "quieto" : n >= 5.5 ? "bueno" : n <= 4.5 ? "malo" : "neutro");

export async function pantallaInicio(contenedor, r) {
  const p = prefs();
  const rango = RANGOS.find((x) => x.id === p.rango) || RANGOS[2];
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  registrarFavoritosBase(r.favoritos);
  const { fijos, extra } = seisDelInicio(r);

  const tNota = el("a", { class: "h-nota", href: "#/nota" }, el("span", { class: "p-rotulo", text: "Nota en datos" }), el("span", { class: "p-cargando", text: "…" }));
  const tPulso = el("a", { class: "h-pulso", href: "#/pulso" }, el("span", { class: "p-rotulo", text: "Pulso del país" }), el("span", { class: "p-cargando", text: "…" }));
  const tBalance = el("a", { class: "h-balance", href: "#/balance" }, el("span", { class: "p-cargando", text: "contando…" }));

  poner(contenedor, el("div", { class: "inicio" },
    el("section", { class: "hero" }, tNota, tPulso, tBalance),
    el("div", { class: "mosaicos" },
      fijos.map((ind) => mosaico(ind, { rangoMeses: rango.meses })),
      extra.map((ind) => mosaico(ind, { rangoMeses: rango.meses, etiqueta: "se mueve" })))));

  // Lo que necesita todas las series
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const notas = calcularNotas(calculo, visibles, prefs().pesos);
  const actual = notas.at(-1);
  tNota.classList.add(`tono-${tonoNota(actual.nota)}`);
  tNota.replaceChildren(
    el("span", { class: "p-rotulo" }, "Nota en datos", info("Promedio de cómo cambió cada indicador guía desde que asumió el gobierno (5 = igual, 10 = mejoró mucho). Los puntitos son los gobiernos anteriores. Tocá para ver el desglose y cambiar los pesos.")),
    el("span", { class: "h-medidor" }, medidor(actual.nota, notas.slice(0, -1)),
      el("span", { class: "h-nota-numero" }, actual.nota == null ? "—" : numero(actual.nota, 1), el("small", { text: "/10" }))),
    el("span", { class: "p-pie", text: `${actual.nombre} · ${notas.slice(0, -1).map((n) => `${n.nombre} ${n.nota == null ? "—" : numero(n.nota, 1)}`).join(" · ")}` }));
  const ultimo = calculo.pulso.at(-1);
  const lienzo = el("canvas", { "aria-hidden": "true" });
  tPulso.replaceChildren(
    el("span", { class: "p-rotulo" }, "Pulso del país", info("Una sola línea que promedia 12 indicadores guía, cada uno comparado con su propia historia desde 2016. Verde donde viene mejorando, coral donde empeora.")),
    el("span", { class: "p-medio", text: textoPulso(ultimo?.[1]) }),
    el("div", { class: "p-mini" }, lienzo));
  mini(lienzo, recortar(calculo.pulso.map(([m, v]) => [m, v]), 36), { mejor: "sube" });

  const dias = prefs().diasContador || 30;
  const g = clasificar(visibles, series, dias);
  const total = g.bueno.length + g.malo.length || 1;
  tBalance.replaceChildren(
    el("span", { class: "b-texto", text: `${dias} días` }),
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
    lineaTiempo(lienzo, [{ nombre: "Pulso", puntos: recortar(calculo.pulso.map(([m, v]) => [m, v]), meses, 400), color: css("--pastel"), mejor: "sube", agua: true }], { unidad: "desvíos", decimales: 2 });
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
