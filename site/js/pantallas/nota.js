/* Nota en datos por gobierno: desglose transparente y pesos que elige el usuario. */
import { el, numero, css, prefs, guardarPrefs, periodo, poner } from "../util.js";
import { barras } from "../graficos.js";
import { calcularPulso, calcularNotas, notaDelSol } from "../pulso.js";
import { periodoActual } from "../periodo.js";
import { todasLasSeries } from "../datos.js";

export async function pantallaNota(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const calculo = calcularPulso(visibles, series);
  const cuerpo = el("div");
  poner(contenedor, 
    el("a", { href: "#/", class: "volver", text: "← resumen" }), " ",
    el("a", { href: "#/gobiernos/todos", class: "volver", text: "ver cada indicador por gobierno →" }),
    el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Nota ", el("em", { text: "en datos" }))),
    el("p", { class: "aviso", text: "Ojo: una nota única siempre depende de qué indicadores entran y cuánto pesa cada uno. Por eso acá ves el desglose y podés cambiar los pesos. Tampoco dice cuánto del cambio se debe al gobierno y cuánto al mundo, el clima o la herencia." }),
    cuerpo);

  function dibujar() {
    const pesos = prefs().pesos;
    const notas = calcularNotas(calculo, visibles, pesos), per = periodoActual(), sol = notaDelSol(calculo, visibles, pesos, per);
    cuerpo.replaceChildren(
      // La misma nota que el sol del inicio, con su plazo: para que el número que se toca sea el que se ve
      el("div", { class: "nota-del-sol" }, el("span", { class: "rotulo", text: "La nota que ves en el sol" }),
        el("strong", { text: sol.nota == null ? "—" : numero(sol.nota, 1) }), el("span", { class: "sub", text: sol.rotulo })),
      el("div", { class: "notas-gobiernos" }, notas.map((n) => el("div", { class: `nota-gobierno ${(per.id === "def" && n === notas.at(-1)) || per.gobierno?.id === n.id ? "es-la-del-sol" : ""}` },
        el("span", { class: "rotulo", text: n.hasta ? `${n.nombre} (${n.desde.slice(0, 4)}-${n.hasta.slice(0, 4)})` : `${n.nombre} (desde ${n.desde.slice(0, 4)})` }),
        el("strong", { text: n.nota == null ? "—" : numero(n.nota, 1) }),
        el("span", { class: "sub", text: `${n.desglose.length} indicadores` })))),
      el("p", { class: "nota", text: "Cómo se calcula: cada indicador va de 0 a 10 según cuánto mejoró o empeoró entre que asumió el gobierno y el final (o hoy), medido contra su propia variación histórica. 5 = quedó igual; 10 = mejoró mucho; 0 = empeoró mucho. La nota es el promedio, con los pesos de abajo." }));
    for (const n of notas) {
      if (!n.desglose.length) continue;
      const lienzo = el("canvas", { role: "img", "aria-label": `Desglose ${n.nombre}` });
      cuerpo.append(el("section", { class: "bloque" },
        el("h2", { text: `${n.nombre}: qué sumó y qué restó` }),
        el("div", { class: "lienzo", style: `height:${Math.max(200, n.desglose.length * 24)}px` }, lienzo),
        el("p", { class: "nota", text: `Compara ${periodo(n.desglose[0].desde, "mensual")} con ${periodo(n.desglose[0].hasta, "mensual")} (o el último dato disponible de cada indicador).` })));
      barras(lienzo, n.desglose.map((d) => `${d.nombre.slice(0, 38)}${d.peso !== 1 ? ` (×${d.peso})` : ""}`), n.desglose.map((d) => d.nota),
        n.desglose.map((d) => (d.nota >= 5 ? css("--bueno") : css("--malo"))), { min: 0, max: 10, sufijo: " / 10" });
    }
    cuerpo.append(el("section", { class: "bloque" }, el("h2", { text: "Pesos de cada indicador" }),
      el("p", { class: "nota", text: "0 = no cuenta · 1 = normal · 3 = cuenta triple. Se guarda en este dispositivo." }),
      el("div", { class: "pesos" }, Object.keys(calculo.puntajes).map((id) => {
        const ind = visibles.find((i) => i.id === id);
        const valor = pesos[id] ?? 1;
        const salida = el("output", { text: `×${valor}` });
        const control = el("input", { type: "range", min: "0", max: "3", step: "0.5", value: String(valor), "aria-label": `Peso de ${ind.nombre}` });
        control.addEventListener("change", () => { const q = prefs(); q.pesos[id] = Number(control.value); guardarPrefs(q); dibujar(); });
        control.addEventListener("input", () => { salida.textContent = `×${control.value}`; });
        return el("label", { class: "peso" }, el("span", { text: ind.nombre }), control, salida);
      })),
      el("button", { type: "button", class: "suave", text: "volver a pesos iguales", onclick: () => { const q = prefs(); q.pesos = {}; guardarPrefs(q); dibujar(); } })));
  }
  dibujar();
}
