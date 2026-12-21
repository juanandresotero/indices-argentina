/* Avisame cuando…: elegís un dato, "pasa de" o "baja de" y un número, y la app te avisa (al abrirla y, si el celular
   lo permite, con una notificación con la app cerrada). Los avisos viven en mis_avisos.js. */
import { el, numero, poner, aviso } from "../util.js";
import { PAIS } from "../pais.js";
import { agregarAviso, leerAvisos, quitarAviso, activarMisAvisos } from "../mis_avisos.js";
import { cumpleAviso } from "../analitica.js";
import { campoElegir, botonesElegir } from "./jugar.js";

const sinParentesis = (ind) => ind.nombre.replace(/ \(.*?\)/g, "");
const conUnidad = (ind, v) => { const n = numero(v, ind.decimales ?? 1), u = ind.unidad.trim();
  return u.startsWith("%") ? `${n}%` : u.toLowerCase().startsWith("índice") ? `${n} (${u})` : `${n} ${u}`; };

export async function pantallaAvisame(contenedor, r) {
  const usables = r.indicadores.filter((i) => !i.solo_comparacion && !i.oculto && i.estado?.ultimo_valor != null);
  const opciones = r.areas.flatMap((a) => usables.filter((i) => i.area === a.id).map((i) => ({ id: i.id, rotulo: sinParentesis(i), grupo: a.nombre })));
  const sel = { ind: usables.some((i) => i.id === "dolar_blue") ? "dolar_blue" : "inflacion_mensual", condicion: "sube", valor: null };
  const ind = () => usables.find((i) => i.id === sel.ind);
  const entrada = el("input", { type: "number", inputmode: "decimal", step: "any", class: "av-numero", "aria-label": "Número" });
  const hoy = el("p", { class: "jg-chico" });
  const lista = el("div");
  const pintarHoy = () => {
    const i = ind(), v = i.estado.ultimo_valor;
    hoy.textContent = `Hoy: ${conUnidad(i, v)}. ${sel.condicion === "sube" ? "Te aviso cuando llegue o pase el número que pongas." : "Te aviso cuando llegue o baje del número que pongas."}`;
  };
  const elegirDato = (id) => { sel.ind = id; const v = ind().estado.ultimo_valor; entrada.value = String(Math.round(v * 100) / 100); pintarHoy(); };
  const crear = async () => {
    const i = ind(), valor = Number(String(entrada.value).replace(",", "."));
    if (!Number.isFinite(valor)) { aviso("Poné un número"); return; }
    if (cumpleAviso(sel.condicion, valor, i.estado.ultimo_valor)) aviso("Ojo: ya se cumple hoy, así que te aviso enseguida");
    await agregarAviso({ tipo: "umbral", pais: PAIS.codigo, ind: i.id, nombre: sinParentesis(i), condicion: sel.condicion, valor, valorTexto: conUnidad(i, valor) });
    aviso(await activarMisAvisos());
    await pintarLista();
  };
  const pintarLista = async () => {
    const mios = (await leerAvisos()).filter((a) => a.pais === PAIS.codigo);
    lista.replaceChildren(el("h2", { text: mios.length ? "Tus avisos" : "Todavía no pediste ningún aviso" }),
      ...mios.map((a) => el("div", { class: "av-item" },
        el("span", {}, el("b", { text: a.tipo === "sale" ? `El día que sale ${a.nombre}` : `${a.nombre} ${a.condicion === "sube" ? "pasa de" : "baja de"} ${a.valorTexto}` }),
          el("small", { text: a.avisado ? ` · ya te avisé (${a.avisado.split("-").reverse().slice(0, 2).join("/")})` : a.tipo === "sale" ? ` · ${a.fecha.split("-").reverse().slice(0, 2).join("/")}` : " · esperando" })),
        el("button", { type: "button", class: "av-quitar", "aria-label": "Borrar este aviso", onclick: async () => { await quitarAviso(a.id); await pintarLista(); } }, "×"))));
  };
  poner(contenedor, el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Avisame ", el("em", { text: "cuando…" }))),
    el("p", { class: "nota", text: "Elegí un dato y un número: la app te avisa cuando lo pase. Lo revisa cada vez que abrís la app y, si el celular lo permite (Android con la app instalada), también con la app cerrada, más o menos una vez por día: no sirve para algo urgente de minutos. Los datos se actualizan dos veces por día." }),
    el("div", { class: "av-form" },
      campoElegir(opciones, sel.ind, elegirDato, { letra: "1", clase: "a", titulo: "El dato" }),
      botonesElegir([{ id: "sube", rotulo: "Pasa de" }, { id: "baja", rotulo: "Baja de" }], sel.condicion, (c) => { sel.condicion = c; pintarHoy(); }, "Condición"),
      el("label", { class: "av-campo" }, el("span", { text: "El número" }), entrada),
      hoy,
      el("button", { type: "button", class: "boton-principal", onclick: crear }, "🔔 Crear aviso")),
    el("section", { class: "bloque" }, lista));
  elegirDato(sel.ind);
  await pintarLista();
}
