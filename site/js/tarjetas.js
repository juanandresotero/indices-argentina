/* Renglones de indicadores, con gestos:
   - deslizar a la derecha  → destacar (o quitar el destacado)
   - deslizar a la izquierda → bajar prioridad (se va al fondo)
   - mantener apretado      → menú con todas las opciones */
import { el, numero, periodo, cambio, prefs, guardarPrefs, aviso, diasHasta, recortar, css, lectura } from "./util.js";
import { mini } from "./graficos.js";
import { serie } from "./datos.js";
import { info } from "./glosario.js";
import { forma, datoVisual } from "./formas.js";
import { baseEnPeriodo, valorFinal, datoFinalDelGobierno } from "./periodo.js";

let alCambiar = () => {};
export function alCambiarPrefs(fn) { alCambiar = fn; }

/** Contra qué se compara: lo decide el plazo elegido con la rueda (1 mes, 1 año, 2 años…). */
const comparacionBase = (ind) => baseEnPeriodo(ind);

export function marcaMC(ind) {
  if (!ind.lo_destaca) return null;
  const m = ind.lo_destaca === "M";
  return el("span", { class: `marca ${m ? "m" : "c"}`, title: m ? "Lo destaca Milei" : "Contrapeso", text: ind.lo_destaca });
}

export function chipEstado(ind) {
  const e = ind.estado;
  const base = comparacionBase(ind);
  const fin = valorFinal(ind), c = cambio(ind, base.valor, fin), l = lectura(ind, base.valor, fin);
  return el("div", { class: "estado" },
    c ? (l.tono === "quieto" ? el("span", { class: "cambio quieto" }, `≈ sin cambios ${base.rotulo}`)
      : el("span", { class: `cambio ${l.tono}`, title: l.sello || null }, `${c.flecha} ${c.texto} ${base.rotulo}`)) : null,
    el("span", { class: "fecha", text: e.ultima_fecha ? periodo(e.ultima_fecha, ind.frecuencia) : "sin datos" }),
    ind.fuente_no_oficial ? el("span", { class: "aviso-mini", title: "El dato no lo publica el Estado: viene de un índice privado o de un sitio comunitario que junta cotizaciones de los medios.", text: "fuente no oficial" }) : null,
    e.atrasado ? el("span", { class: "aviso-mini", title: "La fuente no publicó lo esperado", text: "atrasado" }) : null,
    e.a_confirmar ? el("span", { class: "aviso-mini confirmar", title: e.a_confirmar, text: "a confirmar" }) : null);
}

/** Lo que la app entiende del último movimiento: sello simbólico + frase simple. */
export function entendimiento(ind) {
  const base = comparacionBase(ind);
  return lectura(ind, base.valor, valorFinal(ind), base.cuando);
}

export function sello(l) {
  return el("span", { class: `sello ${l.tono}`, title: l.frase }, el("span", { class: "simbolo", text: l.simbolo }), l.sello);
}

/** Cuenta regresiva al próximo dato o seguimiento desde que se marcó. */
function extras(ind, p) {
  const nodos = [];
  if (p.contador.includes(ind.id) && ind.estado.proximo_dato) {
    const d = diasHasta(ind.estado.proximo_dato);
    nodos.push(el("span", { class: "contador", title: `Fecha estimada: ${ind.estado.proximo_dato}` },
      d > 0 ? `próximo dato en ~${d} días` : d === 0 ? "próximo dato: hoy" : `próximo dato demorado ${-d} días`));
  }
  const s = p.seguidos[ind.id];
  if (s) {
    const c = cambio(ind, s.valor, ind.estado.ultimo_valor);
    if (c) nodos.push(el("span", { class: `seguido ${c.tono}` }, `${c.flecha} ${c.texto} desde que lo seguís`));
  }
  return nodos.length ? el("div", { class: "extras" }, nodos) : null;
}

/** Renglón compacto: flecha de color, nombre, fecha, número. La frase explicativa va en el botón ⓘ. */
export function tarjeta(ind, { etiqueta = null } = {}) {
  const p = prefs();
  const fin = datoFinalDelGobierno(ind), lec = entendimiento(ind);
  const destacado = p.destacados.includes(ind.id);
  const nodo = el("a", {
    class: `renglon tono-${lec.tono} ${destacado ? "destacada" : ""}`,
    href: `#/indicador/${ind.id}`, "data-id": ind.id, "aria-label": `${ind.nombre}: ${lec.frase}`,
  },
  el("span", { class: "fondo-gesto derecha", text: destacado ? "quitar ★" : "★ destacar" }),
  el("span", { class: "fondo-gesto izquierda", text: "bajar ↓" }),
  el("div", { class: "contenido" },
    el("span", { class: "r-forma", "aria-hidden": "true" }),
    el("div", { class: "r-texto" },
      el("span", { class: "r-nombre" }, destacado ? el("span", { class: "estrella", text: "★ " }) : null, ind.nombre, marcaMC(ind)),
      el("span", { class: "r-fecha" }, etiqueta ? el("span", { class: "etiqueta-dinamica", text: `${etiqueta} · ` }) : null,
        // Con un gobierno que ya terminó, el dato con el que terminó (no el de hoy)
        fin ? `al final: ${periodo(fin[0], ind.frecuencia)}` : ind.estado.ultima_fecha ? periodo(ind.estado.ultima_fecha, ind.frecuencia) : "sin datos",
        ind.estado.atrasado ? el("span", { class: "aviso-mini", text: "atrasado" }) : null),
      extras(ind, p)),
    el("div", { class: "r-numero" },
      el("span", { class: "r-valor", text: numero(fin ? fin[1] : ind.estado.ultimo_valor, ind.decimales ?? 1) }),
      el("span", { class: "r-unidad", text: ind.unidad }),
      el("span", { class: `r-cambio t-${lec.tono}`, text: `${lec.simbolo} ${lec.sello}` })),
    info(lec.frase, lec.sello[0].toUpperCase() + lec.sello.slice(1))));
  // La forma propia del dato (personas, medidor, ritmo…) llega cuando carga su serie
  serie(ind.id).then((pts) => { nodo.querySelector(".r-forma").innerHTML = forma(datoVisual(ind, pts), 64, 26); });
  activarGestos(nodo, ind);
  return nodo;
}

/** Mosaico para el inicio: nombre corto, número, cambio y una mini curva. */
export function mosaico(ind, { rangoMeses = 12, etiqueta = null } = {}) {
  const lec = entendimiento(ind);
  const lienzo = el("canvas", { "aria-hidden": "true" });
  const base = comparacionBase(ind);
  const c = cambio(ind, base.valor, valorFinal(ind));
  const nodo = el("a", { class: `mosaico tono-${lec.tono}`, href: `#/indicador/${ind.id}`, "aria-label": `${ind.nombre}: ${lec.frase}` },
    el("span", { class: "m-nombre", text: ind.nombre.replace(/ \(.*?\)/g, "") }),
    el("span", { class: "m-valor" }, numero(ind.estado.ultimo_valor, ind.decimales ?? 1), el("span", { class: "m-unidad", text: ind.unidad.length <= 6 ? ` ${ind.unidad}` : "" })),
    el("span", { class: "m-cambio" }, `${lec.simbolo} ${c ? c.texto.replace(/ (billones|miles|millones).*$/, "") : lec.sello}`),
    etiqueta ? el("span", { class: "m-etiqueta", text: etiqueta }) : null,
    el("span", { class: "m-marca", "aria-hidden": "true", text: lec.simbolo }),
    el("div", { class: "m-mini" }, lienzo));
  serie(ind.id).then((pts) => mini(lienzo, recortar(pts, rangoMeses), ind.mejor ? { mejor: ind.mejor } : css("--neutro")));
  nodo.addEventListener("contextmenu", (e) => { e.preventDefault(); abrirMenu(ind); });
  return nodo;
}

/* ---------- Gestos ---------- */
function activarGestos(nodo, ind) {
  let x0 = 0, y0 = 0, dx = 0, arrastrando = false, temporizador = null, menuAbierto = false, puntero = null;
  const contenido = nodo.querySelector(".contenido");

  nodo.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; arrastrando = false; menuAbierto = false; puntero = e.pointerId;
    temporizador = setTimeout(() => { menuAbierto = true; navigator.vibrate?.(15); abrirMenu(ind); }, 520);
  });
  nodo.addEventListener("pointermove", (e) => {
    if (e.pointerId !== puntero) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (Math.abs(mx) > 8 || Math.abs(my) > 8) clearTimeout(temporizador);
    if (!arrastrando && Math.abs(mx) > 14 && Math.abs(mx) > Math.abs(my) * 1.4) {
      arrastrando = true; nodo.setPointerCapture(e.pointerId); nodo.classList.add("arrastrando");
    }
    if (arrastrando) {
      dx = Math.max(-140, Math.min(140, mx));
      contenido.style.transform = `translateX(${dx}px) rotate(${dx / 60}deg)`;
      nodo.classList.toggle("hacia-derecha", dx > 30);
      nodo.classList.toggle("hacia-izquierda", dx < -30);
    }
  });
  const soltar = () => {
    clearTimeout(temporizador);
    if (arrastrando) {
      if (dx > 90) alternarDestacado(ind);
      else if (dx < -90) bajarPrioridad(ind);
      contenido.style.transform = "";
      nodo.classList.remove("arrastrando", "hacia-derecha", "hacia-izquierda");
    }
    puntero = null;
  };
  nodo.addEventListener("pointerup", soltar);
  nodo.addEventListener("pointercancel", soltar);
  // Que un arrastre o un mantener-apretado no abran el detalle por accidente.
  nodo.addEventListener("click", (e) => { if (arrastrando || menuAbierto) { e.preventDefault(); arrastrando = false; menuAbierto = false; } });
  nodo.addEventListener("contextmenu", (e) => { e.preventDefault(); abrirMenu(ind); });
}

/* ---------- Acciones ---------- */
function actualizar(fn, mensaje) {
  const p = prefs(); fn(p); guardarPrefs(p);
  if (mensaje) aviso(mensaje);
  alCambiar();
}

export function alternarDestacado(ind) {
  actualizar((p) => {
    p.destacados = p.destacados.includes(ind.id) ? p.destacados.filter((x) => x !== ind.id) : [ind.id, ...p.destacados];
  }, prefs().destacados.includes(ind.id) ? `Quitaste el destacado de ${ind.nombre}` : `★ ${ind.nombre} destacado: va primero`);
}
export function bajarPrioridad(ind) {
  actualizar((p) => { p.prioridad[ind.id] = (p.prioridad[ind.id] || 0) - 1; p.destacados = p.destacados.filter((x) => x !== ind.id); },
    `${ind.nombre} bajó de prioridad`);
}
function subirPrioridad(ind) {
  actualizar((p) => { p.prioridad[ind.id] = (p.prioridad[ind.id] || 0) + 1; }, `${ind.nombre} subió de prioridad`);
}
function alternar(lista, ind, si, no) {
  actualizar((p) => { p[lista] = p[lista].includes(ind.id) ? p[lista].filter((x) => x !== ind.id) : [...p[lista], ind.id]; },
    prefs()[lista].includes(ind.id) ? no : si);
}
function fijarEnResumen(ind, favoritosBase) {
  actualizar((p) => {
    const actuales = p.fijados || favoritosBase.slice(0, 4);
    p.fijados = actuales.includes(ind.id) ? actuales.filter((x) => x !== ind.id) : [ind.id, ...actuales].slice(0, 4);
  }, "Resumen actualizado");
}
function seguir(ind) {
  actualizar((p) => {
    if (p.seguidos[ind.id]) delete p.seguidos[ind.id];
    else p.seguidos[ind.id] = { valor: ind.estado.ultimo_valor, fecha: ind.estado.ultima_fecha };
  }, prefs().seguidos[ind.id] ? `Dejaste de seguir ${ind.nombre}` : `Siguiendo ${ind.nombre}: vas a ver cuánto cambia desde hoy`);
}
async function copiar(ind) {
  const texto = `${ind.nombre}: ${numero(ind.estado.ultimo_valor, ind.decimales ?? 1)} ${ind.unidad} (${periodo(ind.estado.ultima_fecha, ind.frecuencia)}). Fuente: ${ind.fuente}.`;
  try { await navigator.clipboard.writeText(texto); aviso("Copiado, con su fuente"); } catch { aviso(texto); }
}

let favoritosBaseGlobal = [];
export function registrarFavoritosBase(f) { favoritosBaseGlobal = f; }

export function abrirMenu(ind) {
  document.querySelector(".hoja")?.remove();
  const p = prefs();
  const fijados = p.fijados || favoritosBaseGlobal.slice(0, 4);
  const opcion = (icono, texto, fn) => el("button", { type: "button", class: "opcion", onclick: () => { cerrarHoja(); fn(); } },
    el("span", { class: "icono-op", text: icono }), texto);
  const hoja = el("div", { class: "hoja", role: "dialog", "aria-label": `Opciones de ${ind.nombre}` },
    el("div", { class: "hoja-cuerpo" },
      el("span", { class: "asa" }),
      el("h3", { text: ind.nombre }),
      opcion("★", p.destacados.includes(ind.id) ? "Quitar destacado" : "Destacar (va primero)", () => alternarDestacado(ind)),
      opcion("⇡", "Subir prioridad", () => subirPrioridad(ind)),
      opcion("⇣", "Bajar prioridad", () => bajarPrioridad(ind)),
      opcion("◈", fijados.includes(ind.id) ? "Sacar del resumen" : "Fijar en el resumen", () => fijarEnResumen(ind, favoritosBaseGlobal)),
      ind.estado.proximo_dato ? opcion("⏳", p.contador.includes(ind.id) ? "Quitar contador" : "Contador al próximo dato", () => alternar("contador", ind, "Contador activado", "Contador quitado")) : null,
      opcion("◎", p.seguidos[ind.id] ? "Dejar de seguir" : "Seguir desde hoy (ver cuánto cambia)", () => seguir(ind)),
      opcion("⌀", p.ocultos.includes(ind.id) ? "Volver a mostrar" : "Ocultar de la lista", () => alternar("ocultos", ind, "Oculto (se puede volver a mostrar desde Indicadores)", "Visible otra vez")),
      opcion("⎘", "Copiar el dato con su fuente", () => copiar(ind)),
      opcion("→", "Ver todo sobre este indicador", () => { location.hash = `#/indicador/${ind.id}`; }),
      el("button", { type: "button", class: "opcion cancelar", onclick: cerrarHoja, text: "Cerrar" })));
  hoja.addEventListener("click", (e) => { if (e.target === hoja) cerrarHoja(); });
  document.body.append(hoja);
  requestAnimationFrame(() => hoja.classList.add("abierta"));
}
function cerrarHoja() {
  const h = document.querySelector(".hoja");
  if (!h) return;
  h.classList.remove("abierta");
  setTimeout(() => h.remove(), 250);
}

/** Ordena indicadores según destacados y prioridad del usuario. */
export function ordenar(indicadores) {
  const p = prefs();
  return [...indicadores].sort((a, b) => {
    const da = p.destacados.indexOf(a.id), db = p.destacados.indexOf(b.id);
    if ((da >= 0) !== (db >= 0)) return da >= 0 ? -1 : 1;
    if (da >= 0 && db >= 0) return da - db;
    return (p.prioridad[b.id] || 0) - (p.prioridad[a.id] || 0);
  });
}
