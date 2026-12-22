/* Ajustes, Novedades y Buscar. */
import { activarAvisos, desactivarAvisos, probarAviso } from "../avisos.js";
import { climaDe, climaAutomatico, indicadoresDelClima, CLIMA_BASE, NIVELES, climaManual } from "../clima.js";
import { PERIODOS, periodoActual } from "../periodo.js";
import { el, poner, prefs, guardarPrefs, RANGOS, aviso, periodo, VERSION } from "../util.js";
import { filaMenu } from "./menus.js";
import { tarjeta } from "../tarjetas.js";
import { buscarTodo } from "../buscador.js";
import { guiaPrimeraVez, actualizarAhora } from "../guia.js";
import { icono } from "../iconos.js";
import { pais, COMPLETOS, cambiarPais, esArgentina, PAIS } from "../pais.js";

/* ---------- Tema (claro / oscuro / automático) ---------- */
export function aplicarTema() {
  const t = localStorage.getItem("indices-tema") || "auto";
  if (t === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t === "claro" ? "light" : "dark";
  document.body.classList.toggle("sin-marcas", prefs().ocultarMarcas === true);
}

/** Sección que se abre y se cierra (recuerda si la dejaste abierta mientras cambiás cosas adentro). */
const abiertos = new Set();
const plegable = (id, resumen, ...contenido) => {
  const d = el("details", { class: "plegable", ontoggle: (ev) => (ev.currentTarget.open ? abiertos.add(id) : abiertos.delete(id)) },
    el("summary", {}, resumen, el("span", { class: "pl-flecha", "aria-hidden": "true", text: "›" })), el("div", { class: "pl-cuerpo" }, ...contenido));
  d.open = abiertos.has(id);
  return d;
};
const segmentos = (opciones, actual, alElegir) => el("div", { class: "segmentos" },
  opciones.map(([valor, texto]) => el("button", { type: "button", class: valor === actual ? "activo" : "", text: texto, onclick: () => alElegir(valor) })));
const fila = (titulo, control, sub = "") => { if (control?.getAttribute?.("role") === "switch") control.setAttribute("aria-label", titulo); return filaSola(titulo, control, sub); };
const filaSola = (titulo, control, sub = "") => el("div", { class: "fila-ajuste" },
  el("span", { class: "fa-texto" }, el("span", { class: "fm-titulo", text: titulo }), sub ? el("span", { class: "fm-sub", text: sub }) : null), control);
const interruptor = (activo, alCambiar) => {
  const b = el("button", { type: "button", role: "switch", class: "interruptor", "aria-checked": String(activo) });
  b.addEventListener("click", () => { const v = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", String(v)); alCambiar(v); });
  return b;
};
const grupo = (titulo, filas) => el("section", { class: "grupo" }, el("h2", { class: "g-titulo", text: titulo }), el("div", { class: "lista-menu" }, filas));

export function pantallaAjustes(contenedor, r, paisesDatos) {
  const redibujar = () => { contenedor.replaceChildren(); pantallaAjustes(contenedor, r, paisesDatos); };
  const p = prefs();
  const tema = localStorage.getItem("indices-tema") || "auto";
  const cambiar = (fn, mensaje) => { const q = prefs(); fn(q); guardarPrefs(q); aplicarTema(); if (mensaje) aviso(mensaje); redibujar(); };
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const elegidos = (p.fijados || r.favoritos).slice(0, p.dinamicos === false ? 6 : 4);
  const maximo = p.dinamicos === false ? 6 : 4;

  poner(contenedor,
    grupo("Apariencia", [
      fila("Tema", segmentos([["auto", "Auto"], ["claro", "Claro"], ["oscuro", "Oscuro"]], tema, (v) => { localStorage.setItem("indices-tema", v); aplicarTema(); redibujar(); })),
      fila("Colores del paisaje", segmentos([["reales", "Reales"], ["app", "De la app"]], p.colores || "reales", (v) => cambiar((q) => { q.colores = v; })),
        "reales: cielo celeste si los datos de la semana vienen bien, gris si vienen mal"),
      fila("Movimiento del paisaje", segmentos([["si", "Con el celular"], ["no", "Quieto"]], p.paralaje === false ? "no" : "si", (v) => cambiar((q) => { if (v === "no") q.paralaje = false; else delete q.paralaje; })),
        "con el celular: al inclinarlo, el cielo y las montañas se corren un poco (en la computadora, con el mouse)"),
      fila("Explicaciones", interruptor(p.textosCompletos === true, (v) => cambiar((q) => { q.textosCompletos = v; })), "mostrar los textos completos en vez de ⓘ"),
      esArgentina && fila("Marcas M / C", interruptor(p.ocultarMarcas !== true, (v) => cambiar((q) => { q.ocultarMarcas = !v; })), "M = lo destaca Milei · C = contrapeso"),
    ]),
    (() => {
      const clima = climaDe(visibles), elegidosClima = indicadoresDelClima(), per = periodoActual();
      const iconos = ["☀️", "🌤️", "☁️", "🌧️", "⛈️", "🌪️"];
      const elegido = climaManual() == null ? `${iconos[clima.nivel]} Automático · hoy ${clima.nombre}` : `${iconos[climaManual()]} ${NIVELES[climaManual()].nombre} (a mano)`;
      return grupo("Clima del paisaje", [
        el("div", { class: "fila-ajuste columna" },
          el("span", { class: "fm-titulo", text: "Mirar con un plazo de" }),
          el("span", { class: "fm-sub", text: `si un dato mejoró o empeoró se decide ${per.id === "def" ? "como siempre (contra el dato anterior; los diarios, contra hace un año)" : per.cuando}: cambia las flechas, los colores, el valle y el clima. Es la misma rueda de abajo a la izquierda del inicio.` }),
          el("select", { class: "selector-plazo", "aria-label": "Plazo", onchange: (ev) => cambiar((q) => { q.periodo = ev.target.value; delete q.climaPeriodo; }) },
            PERIODOS.map((x) => { const o = el("option", { value: x.id, text: x.corto }); o.selected = x.id === per.id; return o; }))),
        plegable("clima", el("span", {}, el("span", { class: "fm-titulo", text: "Clima" }), el("span", { class: "pl-valor", text: elegido })),
          el("div", { class: "climas" }, [
            ["auto", "Automático", `hoy: ${climaAutomatico(visibles).nombre}`, "⟳"],
            ...NIVELES.map((n, i) => [i, n.nombre[0].toUpperCase() + n.nombre.slice(1), i === 0 ? "lo mejor" : i === NIVELES.length - 1 ? "lo peor" : "", iconos[i]]),
          ].map(([v, nombre, ref, ic]) => el("button", {
            type: "button", class: `clima-op ${(v === "auto" ? climaManual() == null : climaManual() === v) ? "activo" : ""}`,
            onclick: () => { abiertos.delete("clima"); cambiar((q) => { if (v === "auto") delete q.climaManual; else q.climaManual = v; }); },
          }, el("span", { class: "clima-ic", text: ic }), el("span", { class: "clima-nombre", text: nombre }), ref ? el("span", { class: "clima-ref", text: ref }) : null)))),
        plegable("indicadores", el("span", {}, el("span", { class: "fm-titulo", text: "Datos que se miran" }), el("span", { class: "pl-valor", text: `${elegidosClima.length} · ${clima.bien ?? 0} ${clima.bien === 1 ? "mejoró" : "mejoraron"}, ${clima.mal ?? 0} ${clima.mal === 1 ? "empeoró" : "empeoraron"}` })),
          el("span", { class: "fm-sub", text: "Tocá para sumar o sacar:" }),
          el("div", { class: "chips" }, visibles.map((ind) => el("button", {
            type: "button", class: elegidosClima.includes(ind.id) ? "chip activo" : "chip", text: ind.nombre.replace(/ \(.*?\)/g, ""),
            onclick: () => cambiar((q) => {
              const actual = q.climaIndicadores || CLIMA_BASE;
              q.climaIndicadores = actual.includes(ind.id) ? actual.filter((x) => x !== ind.id) : [...actual, ind.id];
              if (!q.climaIndicadores.length) q.climaIndicadores = CLIMA_BASE;
            }),
          }))),
          el("button", { type: "button", class: "suave", style: "align-self:flex-start;margin-top:8px", text: "volver a los de fábrica", onclick: () => cambiar((q) => { delete q.climaIndicadores; }) })),
      ]);
    })(),
    grupo("Avisos", [
      fila("Avisarme de muy buenas noticias", interruptor(p.avisos === true, async (v) => {
        const q = prefs(); q.avisos = v; guardarPrefs(q);
        aviso(v ? await activarAvisos() : "Avisos apagados");
        if (!v) await desactivarAvisos();
        redibujar();
      }), "un récord bueno, o 3 o más datos nuevos que vinieron mejor"),
      el("div", { class: "fila-ajuste" },
        el("span", { class: "fa-texto" }, el("span", { class: "fm-sub", text: "Android decide cada cuánto revisa (más o menos una vez por día). En iPhone solo se ve al abrir la app." })),
        el("button", { type: "button", class: "suave", text: "probar", onclick: async () => aviso(await probarAviso()) })),
    ]),
    grupo("Tus datos principales", [
      fila("Lugares que se mueven solos", interruptor(p.dinamicos !== false, (v) => cambiar((q) => { q.dinamicos = v; })), "2 de los 6 muestran lo que se está moviendo fuerte"),
      el("div", { class: "fila-ajuste columna" },
        el("span", { class: "fm-titulo", text: `Para el resumen y el menú (${Math.min(elegidos.length, maximo)} de ${maximo})` }),
        el("div", { class: "chips" }, visibles.map((ind) => el("button", {
          type: "button", class: elegidos.includes(ind.id) ? "chip activo" : "chip", text: ind.nombre.replace(/ \(.*?\)/g, ""),
          onclick: () => cambiar((q) => {
            const actual = q.fijados || r.favoritos.slice(0, 6);
            q.fijados = actual.includes(ind.id) ? actual.filter((x) => x !== ind.id) : [...actual.slice(0, maximo), ind.id].slice(-maximo);
          }),
        })))),
    ]),
    grupo("Datos", [
      fila("Período de los gráficos", segmentos(RANGOS.map((x) => [x.id, x.id]), p.rango || "1A", (v) => cambiar((q) => { q.rango = v; }))),
      fila("Contador de mejoras", segmentos([[7, "7 d"], [30, "30 d"], [90, "90 d"], [365, "1 año"], [1095, "3 años"], ["gob", "gestión"]], p.diasContador || 30, (v) => cambiar((q) => { q.diasContador = v; }))),
      filaMenu("#/nota", "nota", "Pesos de la nota", "cuánto cuenta cada indicador"),
      filaMenu("#/fuentes", "fuentes", "¿Se puede creer?", "control de las fuentes"),
      filaMenu("#/robot", "fuentes", "Cómo anda el robot", "si trajo los datos, qué falló y qué está demorado"),
      filaMenu("#/pais", "pais", "País", paisesDatos?.paises[pais()] || COMPLETOS[pais()]?.nombre || "Argentina"),
    ]),
    grupo("App", [
      el("button", { type: "button", class: "fila-menu", onclick: () => { document.getElementById("instalar")?.click(); } },
        el("span", { class: "fm-icono" }, icono("inicio")), el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: "Instalar en el celular" }), el("span", { class: "fm-sub", text: "abre como app, funciona sin señal" }))),
      el("button", { type: "button", class: "fila-menu", onclick: () => guiaPrimeraVez(true) },
        el("span", { class: "fm-icono" }, icono("ia")), el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: "Ver cómo se usa" }))),
      el("button", { type: "button", class: "fila-menu peligro", onclick: () => { if (confirmar()) { localStorage.removeItem("indices-prefs-v1"); localStorage.removeItem("indices-visto"); aviso("Preferencias borradas"); redibujar(); } } },
        el("span", { class: "fm-icono" }, icono("cruces")), el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: "Restablecer preferencias" }), el("span", { class: "fm-sub", text: "destacados, orden, pesos, inicio" }))),
      el("button", { type: "button", class: "fila-menu", onclick: actualizarAhora },
        el("span", { class: "fm-icono" }, icono("futuro")), el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: "Actualizar la app ahora" }), el("span", { class: "fm-sub", text: `tenés la ${VERSION}; baja la última de cero (no borra tus preferencias)` }))),
      el("div", { class: "fila-ajuste columna" },
        el("span", { class: "fm-titulo", text: `Diagnóstico · versión ${VERSION}` }),
        el("span", { class: "fm-sub", text: `Solapa del inicio: ${(() => { try { return sessionStorage.getItem("fluidez"); } catch { return null; } })() || "todavía sin medir (abrila y cerrala en el inicio, y volvé acá)"}.` })),
    ]),
    el("p", { class: "pie-ajustes" }, `Datos del ${new Date(r.generado).toLocaleString("es-AR")}. Fuentes: ${PAIS.fuentes}. Uso personal.`));
}

// Confirmación sin ventanas del navegador: segundo toque dentro de 4 segundos.
let ultimoToque = 0;
function confirmar() {
  const ahora = Date.now();
  if (ahora - ultimoToque < 4000) { ultimoToque = 0; return true; }
  ultimoToque = ahora; aviso("Tocá de nuevo para confirmar"); return false;
}

/* ---------- País ---------- */
export function pantallaPais(contenedor, paisesDatos) {
  const actual = pais();
  // Primero los que tienen la app completa; después los que solo tienen el panorama anual
  const todos = { ...Object.fromEntries(Object.entries(COMPLETOS).map(([c, p]) => [c, p.nombre])), ...(paisesDatos?.paises || {}) };
  const orden = Object.entries(todos).sort(([a], [b]) => Number(!COMPLETOS[a]) - Number(!COMPLETOS[b]));
  poner(contenedor, el("section", { class: "grupo" }, el("div", { class: "lista-menu" },
    orden.map(([codigo, nombre]) => el("button", {
      type: "button", class: `fila-menu ${codigo === actual ? "elegida" : ""}`,
      onclick: () => { if (codigo !== actual) cambiarPais(codigo); else location.hash = "#/"; },
    }, el("span", { class: "fm-icono codigo", text: codigo.slice(0, 2) }),
    el("span", { class: "fm-texto" }, el("span", { class: "fm-titulo", text: nombre }), el("span", { class: "fm-sub", text: COMPLETOS[codigo] ? (COMPLETOS[codigo].enPrueba ? "completo · en prueba" : "completo") : "datos anuales" })),
    codigo === actual ? el("span", { class: "fm-insignia", text: "✓" }) : null)))));
}

/* ---------- Novedades: datos nuevos desde tu última visita ---------- */
const claveVisto = () => (pais() === "ARG" ? "indices-visto" : `indices-visto-${pais()}`);
export function novedades(r) {
  const visto = JSON.parse(localStorage.getItem(claveVisto()) || "null");
  if (!visto) return [];
  return r.indicadores.filter((i) => !i.solo_comparacion && i.frecuencia !== "diaria" && i.estado.ultima_fecha && i.estado.ultima_fecha > (visto[i.id] || ""));
}
export function marcarVisto(r) {
  localStorage.setItem(claveVisto(), JSON.stringify(Object.fromEntries(r.indicadores.map((i) => [i.id, i.estado.ultima_fecha || ""]))));
}
/* ---------- Buscar ---------- */
export function pantallaBuscar(contenedor, r) {
  const entrada = el("input", { type: "search", class: "buscador", placeholder: "Inflación, cemento, Neuquén, turismo…", "aria-label": "Buscar" });
  const resultados = el("div");
  entrada.addEventListener("input", () => buscarTodo(entrada.value, resultados, r.indicadores));
  poner(contenedor, el("div", { class: "caja-buscar" }, icono("buscar"), entrada),
    el("p", { class: "sub", text: esArgentina ? `Busca en los ${r.indicadores.length} de la app, en las ~390 que vigila el radar y en las ~30.000 series del Estado.` : `Busca en los ${r.indicadores.length} datos de ${PAIS.nombre} de la app.` }), resultados);
  setTimeout(() => entrada.focus(), 50);
}
