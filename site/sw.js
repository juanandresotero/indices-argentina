/* Modo sin conexión y arranque rápido.
   - La app en sí (pantalla, estilos, programa, y la librería de gráficos): se usa lo guardado de ESTA versión, sin pedirlo
     de nuevo a internet. Cuando se publica una versión nueva cambia VERSION, el teléfono baja todo fresco y se recarga sola.
   - Los datos (carpeta data/): se piden primero a internet, para ver lo último. Si no hay señal, si internet tarda más de
     4 segundos o si GitHub responde con error, se usa la última copia guardada (que no se borra al cambiar de versión). */
const VERSION = "en-numeros-v124";
const BASE = ["./", "index.html", "estilos.css", "glosario.json", "glosario_uy.json", "instrumentos.json", "manifest.webmanifest", "iconos/icono-192.png", "iconos/icono-512.png", "iconos/apple-touch-icon.png",
  "js/analitica.js", "js/voz.js", "js/paralaje.js", "js/app.js", "js/avisos.js", "js/mis_avisos.js", "js/buscador.js", "js/clima.js", "js/comparar.js", "js/contadores.js", "js/cruces.js", "js/datos.js", "js/escenas.js", "js/formas.js", "js/glosario.js", "js/graficos.js", "js/guia.js", "js/iconos.js", "js/liston.js", "js/musica.js", "js/navegacion.js", "js/pais.js", "js/paisaje.js", "js/pantallas/agenda.js", "js/pantallas/ajustes.js", "js/pantallas/sueldo.js", "js/pantallas/avisame.js", "js/pantallas/vecinos.js", "js/pantallas/alertas.js", "js/pantallas/analisis.js", "js/pantallas/fuentes.js", "js/pantallas/futuro.js", "js/pantallas/gobiernos.js", "js/pantallas/hoy.js", "js/pantallas/indicador.js", "js/pantallas/inicio.js", "js/pantallas/inversiones.js", "js/pantallas/jugar.js", "js/pantallas/menus.js", "js/pantallas/nota.js", "js/pantallas/resumen.js", "js/pantallas/semana.js", "js/pantallas/serie.js", "js/pantallas/vuelo.js", "js/pantallas/noticiero.js", "js/pantallas/robot.js", "js/periodo.js", "js/perro.js", "js/piedra.js", "js/pulso.js", "js/ritmo.js", "js/rueda.js", "js/salud.js", "js/tarjetas.js", "js/util.js", "js/valle.js", "js/vinetas.js"];

const DATOS = "en-numeros-datos"; // la copia de los datos: sobrevive a las versiones
// La librería de gráficos viene de internet: se guarda al instalar (si no, la primera vez sin señal no había gráficos)
const EXTERNOS = ["https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js",
  "https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns@3.0.0/dist/chartjs-adapter-date-fns.bundle.min.js"];

self.addEventListener("install", (e) => {
  // "?v=" para que ni el navegador ni GitHub entreguen una copia vieja de algún archivo justo después de publicar
  e.waitUntil(caches.open(VERSION).then(async (c) => {
    await c.addAll(BASE.map((u) => new Request(`${u}${u.includes("?") ? "&" : "?"}v=${VERSION}`, { cache: "reload" })));
    await Promise.all(EXTERNOS.map((u) => fetch(u, { mode: "cors" }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null))); // si falla, se guarda al usarla
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  const quedan = [VERSION, DATOS, "avisos"]; // "avisos": lo que ya se avisó (si se borra, vuelve a avisar lo viejo)
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !quedan.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** Datos: internet primero; si no hay señal, tarda o da error, la última copia guardada. */
async function dato(e, propio) {
  const red = fetch(e.request, propio ? { cache: "no-cache" } : {});
  const seguir = (p) => { try { e.waitUntil(p); } catch { /* el evento ya terminó: igual corre */ } };
  const guardar = (r) => { if (propio && r.ok) { const copia = r.clone(); seguir(caches.open(DATOS).then((c) => c.put(e.request, copia))); } return r; };
  const copia = () => caches.open(DATOS).then((c) => c.match(e.request));
  try {
    const r = await Promise.race([red, new Promise((_, no) => setTimeout(() => no(new Error("tarda")), 4000))]);
    if (r.ok) return guardar(r);
    return (await copia()) || r;
  } catch {
    const g = await copia();
    if (g) { seguir(red.then(guardar).catch(() => null)); return g; } // se muestra la copia y se actualiza por atrás
    return red; // sin copia: hay que esperar a internet
  }
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url), propio = url.origin === location.origin;
  const esDato = (propio && url.pathname.includes("/data/")) || url.hostname === "apis.datos.gob.ar";
  const esApp = (propio && !esDato) || url.hostname.endsWith("jsdelivr.net") || url.hostname.includes("fonts.g");
  if (esApp) {
    // Lo guardado de esta versión; si algo falta, se baja fresco (sin copias viejas del navegador) y se guarda
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const guardado = await c.match(e.request, { ignoreSearch: propio });
      if (guardado) return guardado;
      const r = await fetch(e.request, propio ? { cache: "no-cache" } : {});
      // las respuestas "opacas" (otro sitio, sin poder ver si salió bien) solo se guardan de las tipografías
      if (r.ok || (r.type === "opaque" && url.hostname.includes("fonts.g"))) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  // los datos propios se guardan; las búsquedas en apis.datos.gob.ar no (serían infinitas)
  if (esDato) e.respondWith(dato(e, propio));
});

/* ---------- Avisos de buenas noticias (con la app cerrada) ----------
   Android/Chrome despierta a la app de vez en cuando (lo decide el celular: más o menos una vez por día).
   Si hay un récord bueno nuevo, o 3 o más datos nuevos que vinieron mejor, manda un aviso y pone un numerito en el ícono. */
const ESTADO_AVISOS = "./__estado-avisos__";
async function leerEstado() { const r = await (await caches.open("avisos")).match(ESTADO_AVISOS); return r ? r.json() : null; }
async function guardarEstado(e) { await (await caches.open("avisos")).put(ESTADO_AVISOS, new Response(JSON.stringify(e))); }

async function revisarBuenasNoticias(avisar) {
  const r = await fetch("data/resumen.json", { cache: "no-cache" }).then((x) => x.json());
  const fechas = Object.fromEntries(r.indicadores.map((i) => [i.id, i.estado.ultima_fecha || ""]));
  const records = (r.destacados || []).filter((d) => d.tono === "bueno" && d.peso >= 16).map((d) => d.texto);
  const estado = await leerEstado();
  if (!estado) { await guardarEstado({ fechas, vistos: records }); return 0; } // la primera vez no avisa lo viejo
  // Robot caído: más de 2 días sin traer datos (como robotDormido en util.js). Avisa una sola vez por cada caída.
  const dormido = r.consultado && Date.now() - new Date(r.consultado).getTime() > 48 * 3600e3;
  if (dormido && avisar && estado.robot !== r.consultado) {
    const f = new Date(r.consultado);
    await self.registration.showNotification("El robot de datos no anda", {
      body: `No trae datos nuevos desde el ${f.getDate()}/${f.getMonth() + 1}. Hay que mirar GitHub → Actions.`, icon: "iconos/icono-192.png", tag: "robot", data: { url: "./#/" },
    });
  }
  const nuevosRecords = records.filter((t) => !estado.vistos.includes(t));
  const mejoraron = r.indicadores.filter((i) => !i.solo_comparacion && i.mejor && i.frecuencia !== "diaria" && i.estado.ultima_fecha > (estado.fechas[i.id] || "")
    && i.estado.anterior_valor != null && i.estado.ultimo_valor !== i.estado.anterior_valor && (i.estado.ultimo_valor > i.estado.anterior_valor) === (i.mejor === "sube"));
  const lineas = [...nuevosRecords, ...(mejoraron.length >= 3 ? [`${mejoraron.length} datos nuevos vinieron mejor: ${mejoraron.slice(0, 3).map((i) => i.nombre.replace(/ \(.*?\)/g, "")).join(", ")}`] : [])];
  await guardarEstado({ fechas, vistos: [...new Set([...estado.vistos, ...records])], robot: dormido ? r.consultado : null });
  if (lineas.length && avisar) {
    await self.registration.showNotification("Buenas noticias en los datos", {
      body: lineas.slice(0, 3).join("\n"), icon: "iconos/icono-192.png", badge: "iconos/icono-192.png", tag: "buenas-noticias", data: { url: "./#/novedades" },
    });
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge(lineas.length);
  }
  return lineas.length;
}
self.addEventListener("periodicsync", (e) => {
  if (e.tag === "buenas-noticias") e.waitUntil(revisarBuenasNoticias(true));
  if (e.tag === "mis-avisos") e.waitUntil(revisarMisAvisos());
});

/* ---------- Mis avisos (mis_avisos.js): "avisame cuando…" y "avisame el día que sale" ---------- */
const MIS_AVISOS = "./__mis-avisos__";
const CARPETA = { ARG: "data/", URY: "data/uy/" };
async function revisarMisAvisos() {
  const c = await caches.open("avisos"), r = await c.match(MIS_AVISOS);
  if (!r) return;
  const lista = await r.json(), hoy = new Date();
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const resumenes = {};
  for (const a of lista) {
    if (a.avisado) continue;
    if (a.tipo === "sale" && a.fecha === hoyIso) {
      await self.registration.showNotification(`Hoy sale: ${a.nombre}`, { body: a.hora ? `A las ${a.hora.replace(":00", "")} h (${a.fuente || "fuente oficial"}).` : "Fecha estimada.", icon: "iconos/icono-192.png", tag: `sale-${a.id}`, data: { url: `./${a.href || "#/futuro/agenda"}` } });
      a.avisado = hoyIso;
    }
    if (a.tipo === "umbral") {
      const carpeta = CARPETA[a.pais] || "data/";
      resumenes[carpeta] ??= await fetch(`${carpeta}resumen.json`, { cache: "no-cache" }).then((x) => x.json()).catch(() => null);
      const v = resumenes[carpeta]?.indicadores.find((i) => i.id === a.ind)?.estado?.ultimo_valor;
      if (v != null && (a.condicion === "sube" ? v >= a.valor : v <= a.valor)) { // como cumpleAviso (analitica.js)
        await self.registration.showNotification(`${a.nombre} ${a.condicion === "sube" ? "pasó de" : "bajó de"} ${a.valorTexto}`, { body: `Ahora: ${v}. Lo pediste en Veleta.`, icon: "iconos/icono-192.png", tag: `umbral-${a.id}`, data: { url: `./#/indicador/${a.ind}` } });
        a.avisado = hoyIso;
      }
    }
  }
  await c.put(MIS_AVISOS, new Response(JSON.stringify(lista.filter((a) => !(a.tipo === "sale" && a.fecha < hoyIso)))));
}
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // "?aviso=1": la app deja abrir directo el dato (al abrirla de cero siempre entra al inicio)
  const url = new URL(e.notification.data?.url || "./", self.registration.scope);
  url.searchParams.set("aviso", "1");
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(async (ws) => {
    if (!ws.length) return self.clients.openWindow(url.href);
    try { const c = await ws[0].navigate(url.href); return (c || ws[0]).focus(); } catch { return ws[0].focus(); }
  }));
});
self.addEventListener("message", (e) => {
  if (e.data === "probar-aviso") e.waitUntil(self.registration.showNotification("Así se ven los avisos", { body: "Te voy a avisar cuando haya muy buenas noticias en los datos.", icon: "iconos/icono-192.png", tag: "prueba" }));
  if (e.data === "empezar-avisos") e.waitUntil(revisarBuenasNoticias(false)); // guarda cómo está todo hoy, para avisar solo lo nuevo
});
