/* Calendario de datos: qué sale y cuándo. Fechas oficiales del calendario del INDEC (scripts/calendario.py) y, para
   el resto, la fecha estimada por la app según cuándo salió el último. Con cuenta regresiva, lo que sería "normal"
   (fuera de eso es noticia), lo que salió esta semana, avisos para el día que sale y todo al calendario del teléfono. */
import { el, numero, periodo, poner, lectura, MESES, aviso } from "../util.js";
import { PAIS, datosDe, esArgentina } from "../pais.js";
import { json, serie } from "../datos.js";
import { vineta } from "../vinetas.js";
import { agregarAviso, leerAvisos, quitarAviso, activarMisAvisos } from "../mis_avisos.js";
import * as A from "../analitica.js";

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const ZONA = { ARG: "America/Argentina/Buenos_Aires", URY: "America/Montevideo" };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = (f) => new Date(`${f}T12:00:00`);
const diasEntre = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
const sinParentesis = (ind) => ind.nombre.replace(/ \(.*?\)/g, "");
/** 1,5% · 152,2 (índice 2004=100) · 472 miles de millones de US$ */
const conUnidad = (ind, v) => { const n = numero(v, ind.decimales ?? 1), u = ind.unidad.trim();
  return u.startsWith("%") ? `${n}%` : u.toLowerCase().startsWith("índice") ? `${n} (${u})` : `${n} ${u}`; };

/** "Diciembre de 2026" del título oficial ("Índice de precios al consumidor (IPC). Cobertura nacional. Diciembre de 2026"). */
const periodoDelTitulo = (t) => (t.split(". ").at(-1) || "").replace(/^./, (c) => c.toLowerCase());

/** El período que trae la próxima publicación de un dato (el siguiente al último que tiene). */
function proximoPeriodo(ind) {
  const f = ind.estado?.ultima_fecha;
  if (!f) return "";
  const d = deIso(f), meses = { mensual: 1, trimestral: 3, semestral: 6, anual: 12 }[ind.frecuencia] || 1;
  d.setMonth(d.getMonth() + meses);
  return periodo(iso(d), ind.frecuencia);
}

/** Todo lo que viene: las publicaciones oficiales y, para los datos que no figuran ahí, la fecha estimada. */
export function armarAgenda(r, publicaciones, hoy = iso(new Date())) {
  const vis = r.indicadores.filter((i) => !i.solo_comparacion && !i.oculto && i.frecuencia !== "diaria");
  const porId = Object.fromEntries(vis.map((i) => [i.id, i]));
  const eventos = [], conFecha = new Set();
  for (const p of publicaciones || []) {
    if (p.fecha < hoy) continue;
    // Solo los datos para los que trae un período nuevo (si ya lo tenemos, no es lo que viene)
    const inds = p.ids.map((id) => porId[id]).filter((i) => i && (!p.periodo || (i.estado?.ultima_fecha || "") < p.periodo));
    if (!inds.length) continue;
    eventos.push({ fecha: p.fecha, hora: p.hora, oficial: true, inds, fuente: p.fuente, periodo: periodoDelTitulo(p.titulo) });
    inds.forEach((i) => conFecha.add(i.id));
  }
  for (const i of vis) {
    const f = i.estado?.proximo_dato;
    if (conFecha.has(i.id) || !f || f < hoy) continue;
    eventos.push({ fecha: f, hora: i.estado.proximo_hora || null, oficial: Boolean(i.estado.proximo_oficial), inds: [i], fuente: i.fuente.split(" (")[0], periodo: proximoPeriodo(i) });
  }
  return eventos.sort((a, b) => (a.fecha + (a.hora || "99")).localeCompare(b.fecha + (b.hora || "99")));
}

const nombreEvento = (ev) => {
  const n = ev.inds.map(sinParentesis);
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} y ${n.at(-1).replace(/^./, (c) => c.toLowerCase())}`;
};
const cuandoTexto = (fecha, hoy) => {
  const d = diasEntre(hoy, fecha);
  return d === 0 ? "hoy" : d === 1 ? "mañana" : d < 7 ? `este ${DIAS[deIso(fecha).getDay()]}` : `en ${d} días`;
};
const fechaLarga = (f) => { const d = deIso(f); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };

/** Cuenta regresiva que se actualiza sola (se apaga cuando la pantalla deja de verse). */
function cuentaRegresiva(ev) {
  const nodo = el("b", { class: "ag-cuenta" });
  const destino = new Date(`${ev.fecha}T${ev.hora || "12:00"}:00-03:00`); // Argentina y Uruguay: UTC−3 todo el año
  const pintar = () => {
    const ms = destino - Date.now();
    if (!nodo.isConnected && nodo.dataset.listo) return clearInterval(reloj);
    nodo.dataset.listo = "1";
    if (!ev.hora) { const d = diasEntre(iso(new Date()), ev.fecha); nodo.textContent = d <= 0 ? "Sale hoy (más o menos)" : `Faltan ${d} ${d === 1 ? "día" : "días"} (fecha estimada)`; return; }
    if (ms <= 0) { nodo.textContent = "Ya salió: la app lo trae en la próxima actualización"; return clearInterval(reloj); }
    const dd = Math.floor(ms / 864e5), hh = Math.floor((ms % 864e5) / 36e5), mm = Math.floor((ms % 36e5) / 6e4);
    nodo.textContent = dd ? `Faltan ${dd} ${dd === 1 ? "día" : "días"} y ${hh} h` : hh ? `Faltan ${hh} h ${mm} min` : `Faltan ${mm} min`;
  };
  const reloj = setInterval(pintar, 30000);
  pintar();
  return nodo;
}

/** Link para sumarlo al calendario de Google (en Android abre la app de calendario). */
/** Inicio y fin (30 min) de una publicación como fechas de verdad: hora local (UTC−3) y en UTC. */
function horario(ev) {
  const inicio = new Date(`${ev.fecha}T${ev.hora}:00-03:00`), fin = new Date(inicio.getTime() + 30 * 6e4);
  const local = (d) => new Date(d.getTime() - 3 * 36e5).toISOString().replace(/[-:]/g, "").slice(0, 15); // AAAAMMDDTHHMMSS en UTC−3
  const utc = (d) => `${d.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  return { local: [local(inicio), local(fin)], utc: [utc(inicio), utc(fin)] };
}

function linkCalendario(ev) {
  const ymd = ev.fecha.replaceAll("-", "");
  let fechas;
  if (ev.hora) fechas = horario(ev).local.join("/");
  else { const d = deIso(ev.fecha); d.setDate(d.getDate() + 1); fechas = `${ymd}/${iso(d).replaceAll("-", "")}`; }
  const texto = `${PAIS.nombre}: sale ${nombreEvento(ev).toLowerCase()}${ev.periodo ? ` (${ev.periodo})` : ""}${ev.oficial ? "" : " — fecha estimada"}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(texto)}&dates=${fechas}&ctz=${ZONA[PAIS.codigo]}&details=${encodeURIComponent("Desde Veleta. " + (ev.oficial ? `Fecha oficial (${ev.fuente}).` : "Fecha estimada por la app según cuándo salió el último dato."))}`;
}

/** Archivo .ics con todo lo que viene (se abre con la app de calendario del teléfono). */
function archivoIcs(eventos) {
  const lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Veleta//Calendario de datos//ES", "CALSCALE:GREGORIAN"];
  const esc = (t) => t.replace(/[,;\\]/g, (c) => `\\${c}`);
  for (const ev of eventos) {
    const ymd = ev.fecha.replaceAll("-", ""), uid = `${ymd}-${ev.inds.map((i) => i.id).join("-")}-${PAIS.codigo}@veleta`;
    lineas.push("BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`);
    if (ev.hora) { const h = horario(ev).utc; lineas.push(`DTSTART:${h[0]}`, `DTEND:${h[1]}`); }
    else lineas.push(`DTSTART;VALUE=DATE:${ymd}`);
    lineas.push(`SUMMARY:${esc(`${PAIS.nombre}: sale ${nombreEvento(ev).toLowerCase()}${ev.periodo ? ` (${ev.periodo})` : ""}${ev.oficial ? "" : " (fecha estimada)"}`)}`,
      `DESCRIPTION:${esc(ev.oficial ? `Fecha oficial (${ev.fuente}). Desde Veleta.` : "Fecha estimada por Veleta según cuándo salió el último dato.")}`, "END:VEVENT");
  }
  lineas.push("END:VCALENDAR");
  return new Blob([lineas.join("\r\n")], { type: "text/calendar" });
}

function botonAviso(ev, avisos, alCambiar) {
  const id = `sale-${PAIS.codigo}-${ev.fecha}-${ev.inds[0].id}`;
  const ya = avisos.find((a) => a.clave === id);
  return el("button", { type: "button", class: `ag-boton${ya ? " activo" : ""}`, "aria-pressed": String(Boolean(ya)),
    onclick: async () => {
      if (ya) { await quitarAviso(ya.id); aviso("Listo, no te aviso"); }
      else {
        await agregarAviso({ clave: id, tipo: "sale", pais: PAIS.codigo, fecha: ev.fecha, hora: ev.hora, fuente: ev.fuente, nombre: `${nombreEvento(ev).toLowerCase()}${ev.periodo ? ` (${ev.periodo})` : ""}`, href: `#/indicador/${ev.inds[0].id}` });
        aviso(await activarMisAvisos());
      }
      alCambiar();
    } }, ya ? "🔔 Te aviso" : "🔔 Avisame");
}

export async function pantallaAgenda(contenedor, r) {
  const cal = esArgentina ? await json(datosDe("calendario.json")) : null;
  const hoy = iso(new Date());
  const eventos = armarAgenda(r, cal?.publicaciones, hoy);
  const cuerpo = el("div");
  poner(contenedor, el("div", { class: "cabecera-pantalla" }, el("h1", { class: "titulo-pantalla" }, "Lo que ", el("em", { text: "viene" }))),
    el("p", { class: "nota", text: `Cuándo sale cada dato. ${esArgentina ? "Las fechas del INDEC son las de su calendario oficial, con la hora. " : ""}Las demás las estima la app según cuándo salió el último dato: pueden correrse unos días. Podés pedir que te avise el día que sale, o sumarlo al calendario del teléfono.` }),
    cuerpo);
  let vuelta = 0;
  const dibujar = async () => {
    const mia = ++vuelta, avisos = await leerAvisos();
    if (mia !== vuelta) return;
    cuerpo.replaceChildren();
    if (!eventos.length) { poner(cuerpo, el("p", { class: "vacio", text: "No hay fechas anunciadas por ahora." })); return; }

    // 1. Lo próximo, en grande
    const prox = eventos[0], ind = prox.inds[0], pts = await serie(ind.id);
    if (mia !== vuelta) return;
    const r1 = A.rangoEsperable(pts.map((p) => p[1])), rango = r1 && { bajo: pts.at(-1)[1] - 2 * r1.desvio, alto: pts.at(-1)[1] + 2 * r1.desvio };
    const l = pts.length > 1 ? lectura(ind, pts.at(-2)[1], pts.at(-1)[1]) : null;
    const dec = ind.decimales ?? 1;
    poner(cuerpo, el("section", { class: "ag-proximo" },
      el("div", { class: "ag-vineta activa", "aria-hidden": "true" }),
      el("span", { class: "ag-etiqueta", text: `Lo próximo · ${cuandoTexto(prox.fecha, hoy)}` }),
      el("h2", { text: nombreEvento(prox) }),
      el("p", { class: "ag-cuando" }, `${fechaLarga(prox.fecha)}${prox.hora ? `, ${prox.hora.replace(":00", "")} h` : ""}`, prox.periodo ? ` · dato de ${prox.periodo}` : "",
        el("span", { class: `ag-sello ${prox.oficial ? "oficial" : ""}`, text: prox.oficial ? `fecha oficial ${prox.fuente}` : "fecha estimada" })),
      cuentaRegresiva(prox),
      pts.length ? el("p", { class: "ag-texto" }, `El último: `, el("b", { text: conUnidad(ind, pts.at(-1)[1]) }), ` (${periodo(pts.at(-1)[0], ind.frecuencia)}).`,
        rango ? ` Lo normal sería que el próximo caiga entre ${numero(rango.bajo, dec)} y ${conUnidad(ind, rango.alto)} (lo que suele moverse de un dato al siguiente, en 19 de cada 20 casos). Fuera de eso, es una sorpresa.` : "") : null,
      el("div", { class: "ag-acciones" }, botonAviso(prox, avisos, dibujar), el("a", { class: "ag-boton", href: linkCalendario(prox), target: "_blank", rel: "noopener" }, "📅 A mi calendario"),
        el("a", { class: "ag-boton suave", href: `#/indicador/${ind.id}` }, "Ver el dato"))));
    const v = cuerpo.querySelector(".ag-vineta");
    v.innerHTML = vineta(ind, l?.direccion === "sube", l?.tono || "neutro");

    // 2. Los próximos 14 días, de un vistazo
    const porDia = {};
    eventos.forEach((ev) => (porDia[ev.fecha] ??= []).push(ev));
    const tira = el("div", { class: "ag-tira", role: "group", "aria-label": "Próximos 14 días" });
    for (let k = 0; k < 14; k++) {
      const d = deIso(hoy); d.setDate(d.getDate() + k);
      const f = iso(d), n = (porDia[f] || []).length;
      tira.append(el("button", { type: "button", class: `ag-dia${n ? " con" : ""}${k === 0 ? " hoy" : ""}`, disabled: n ? null : "",
        "aria-label": `${fechaLarga(f)}: ${n ? `${n} ${n === 1 ? "dato" : "datos"}` : "nada"}`,
        onclick: () => cuerpo.querySelector(`[data-dia="${f}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }) },
        el("small", { text: k === 0 ? "hoy" : DIAS[d.getDay()].slice(0, 3) }), el("b", { text: String(d.getDate()) }),
        el("span", { class: "ag-puntos" }, ...Array.from({ length: Math.min(n, 3) }, () => el("i")))));
    }
    poner(cuerpo, tira);

    // 3. La agenda, día por día (60 días)
    const limite = iso(new Date(Date.now() + 60 * 864e5));
    for (const [f, evs] of Object.entries(porDia).filter(([f]) => f <= limite)) {
      poner(cuerpo, el("section", { class: "ag-grupo", "data-dia": f },
        el("h3", {}, fechaLarga(f).replace(/^./, (c) => c.toUpperCase()), el("span", { text: ` · ${cuandoTexto(f, hoy)}` })),
        ...evs.map((ev) => {
          const i0 = ev.inds[0], ul = i0.estado?.ultimo_valor;
          return el("article", { class: "ag-item" },
            el("div", { class: "ag-item-texto" },
              el("a", { class: "ag-item-nombre", href: `#/indicador/${i0.id}`, text: nombreEvento(ev) }),
              el("span", { class: "ag-item-meta" }, `${ev.periodo ? `${ev.periodo} · ` : ""}${ev.hora ? `${ev.hora.replace(":00", "")} h · ` : ""}`,
                el("span", { class: `ag-sello ${ev.oficial ? "oficial" : ""}`, text: ev.oficial ? `oficial ${ev.fuente}` : "estimada" })),
              ul != null ? el("span", { class: "ag-item-ultimo", text: `último: ${conUnidad(i0, ul)}, ${periodo(i0.estado.ultima_fecha, i0.frecuencia)}` }) : null),
            el("div", { class: "ag-item-botones" }, botonAviso(ev, avisos, dibujar),
              el("a", { class: "ag-boton chico", href: linkCalendario(ev), target: "_blank", rel: "noopener", "aria-label": "Agregar a mi calendario" }, "📅")));
        })));
    }
    const masAdelante = eventos.filter((ev) => ev.fecha > limite);
    if (masAdelante.length) poner(cuerpo, el("p", { class: "jg-chico", text: `Más adelante: ${masAdelante.map((ev) => `${nombreEvento(ev).toLowerCase()} (${deIso(ev.fecha).getDate()} ${MESES[deIso(ev.fecha).getMonth()]})`).join(", ")}.` }));

    // 4. Lo que salió esta semana
    const salieron = r.indicadores.filter((i) => !i.solo_comparacion && i.estado?.publicado && diasEntre(i.estado.publicado, hoy) <= 7)
      .sort((a, b) => b.estado.publicado.localeCompare(a.estado.publicado));
    if (salieron.length) {
      poner(cuerpo, el("section", { class: "bloque" }, el("h2", { text: "Salió en los últimos 7 días" }),
        ...salieron.map((i) => {
          const e = i.estado, x = lectura(i, e.anterior_valor, e.ultimo_valor);
          return el("a", { class: `ag-salio ${x.tono}`, href: `#/indicador/${i.id}` },
            el("span", { class: "ag-salio-dia", text: diasEntre(e.publicado, hoy) === 0 ? "hoy" : fechaLarga(e.publicado).split(" ").slice(0, 2).join(" ") }),
            el("b", { text: sinParentesis(i) }),
            el("span", { text: `${conUnidad(i, e.ultimo_valor)}, ${periodo(e.ultima_fecha, i.frecuencia)}` }),
            el("span", { class: "ag-salio-sello", text: `${x.simbolo} ${x.sello}` }));
        })));
    }

    // 5. Demorados: ya deberían haber salido
    const demorados = r.indicadores.filter((i) => !i.solo_comparacion && !i.oculto && i.estado?.atrasado);
    if (demorados.length) poner(cuerpo, el("section", { class: "bloque" }, el("h2", { text: "Demorados" }),
      ...demorados.map((i) => el("p", { class: "jg-texto" }, el("b", { text: `${sinParentesis(i)}: ` }), i.estado.atraso_motivo || "ya debería haber salido, según su ritmo de siempre."))));
    const enEstosDias = r.indicadores.filter((i) => !i.solo_comparacion && !i.oculto && i.frecuencia !== "diaria" && !i.estado?.atrasado && i.estado?.proximo_dato && i.estado.proximo_dato < hoy);
    if (enEstosDias.length) poner(cuerpo, el("p", { class: "jg-chico", text: `Deberían salir en estos días (su fecha estimada ya pasó): ${enEstosDias.map(sinParentesis).join(", ")}.` }));

    // 6. Todo al calendario del teléfono
    poner(cuerpo, el("div", { class: "ag-pie" },
      el("button", { type: "button", class: "boton-principal", onclick: () => {
        const a = el("a", { href: URL.createObjectURL(archivoIcs(eventos)), download: `veleta-${PAIS.codigo.toLowerCase()}-calendario.ics` });
        document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        aviso("Bajó el archivo: abrilo y el teléfono lo suma a tu calendario");
      } }, "📅 Todo a mi calendario"),
      cal ? el("p", { class: "jg-chico" }, "Fuente de las fechas oficiales: ", el("a", { href: cal.fuente, target: "_blank", rel: "noopener", text: "calendario del INDEC" }), ".") : null));
  };
  await dibujar();
}
