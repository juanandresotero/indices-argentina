/* Modo sin conexión y arranque rápido.
   - La app en sí (pantalla, estilos, programa): se usa lo guardado de ESTA versión, sin pedirlo de nuevo a internet.
     Cuando se publica una versión nueva cambia VERSION, el teléfono baja todo fresco y la app se recarga sola.
   - Los datos (carpeta data/): siempre se piden primero a internet, para ver lo último; lo guardado es solo por si no hay señal. */
const VERSION = "en-numeros-v74";
const BASE = ["./", "index.html", "estilos.css", "glosario.json", "instrumentos.json", "manifest.webmanifest", "iconos/icono-192.png", "iconos/icono-512.png", "iconos/apple-touch-icon.png",
  "js/app.js", "js/avisos.js", "js/buscador.js", "js/clima.js", "js/comparar.js", "js/contadores.js", "js/datos.js", "js/escenas.js", "js/formas.js", "js/glosario.js", "js/graficos.js", "js/guia.js", "js/iconos.js", "js/navegacion.js", "js/paisaje.js", "js/pantallas/ajustes.js", "js/pantallas/alertas.js", "js/pantallas/analisis.js", "js/pantallas/futuro.js", "js/pantallas/gobiernos.js", "js/pantallas/hoy.js", "js/pantallas/indicador.js", "js/pantallas/inicio.js", "js/pantallas/inversiones.js", "js/pantallas/menus.js", "js/pantallas/nota.js", "js/pantallas/resumen.js", "js/pantallas/semana.js", "js/pantallas/serie.js", "js/periodo.js", "js/perro.js", "js/piedra.js", "js/pulso.js", "js/rueda.js", "js/tarjetas.js", "js/util.js", "js/valle.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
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
      if (r.ok || r.type === "opaque") c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  e.respondWith(fetch(e.request, propio ? { cache: "no-cache" } : {}).then((r) => {
    if (r.ok && esDato) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request)));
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
  const nuevosRecords = records.filter((t) => !estado.vistos.includes(t));
  const mejoraron = r.indicadores.filter((i) => !i.solo_comparacion && i.mejor && i.frecuencia !== "diaria" && i.estado.ultima_fecha > (estado.fechas[i.id] || "")
    && i.estado.anterior_valor != null && i.estado.ultimo_valor !== i.estado.anterior_valor && (i.estado.ultimo_valor > i.estado.anterior_valor) === (i.mejor === "sube"));
  const lineas = [...nuevosRecords, ...(mejoraron.length >= 3 ? [`${mejoraron.length} datos nuevos vinieron mejor: ${mejoraron.slice(0, 3).map((i) => i.nombre.replace(/ \(.*?\)/g, "")).join(", ")}`] : [])];
  await guardarEstado({ fechas, vistos: [...new Set([...estado.vistos, ...records])] });
  if (lineas.length && avisar) {
    await self.registration.showNotification("Buenas noticias en los datos", {
      body: lineas.slice(0, 3).join("\n"), icon: "iconos/icono-192.png", "iconos/icono-512.png", "iconos/apple-touch-icon.png", badge: "iconos/icono-192.png", tag: "buenas-noticias", data: { url: "./#/novedades" },
    });
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge(lineas.length);
  }
  return lineas.length;
}
self.addEventListener("periodicsync", (e) => { if (e.tag === "buenas-noticias") e.waitUntil(revisarBuenasNoticias(true)); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || "./";
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((ws) => (ws.length ? ws[0].focus() : self.clients.openWindow(url))));
});
self.addEventListener("message", (e) => {
  if (e.data === "probar-aviso") e.waitUntil(self.registration.showNotification("Así se ven los avisos", { body: "Te voy a avisar cuando haya muy buenas noticias en los datos.", icon: "iconos/icono-192.png", "iconos/icono-512.png", "iconos/apple-touch-icon.png", tag: "prueba" }));
  if (e.data === "empezar-avisos") e.waitUntil(revisarBuenasNoticias(false)); // guarda cómo está todo hoy, para avisar solo lo nuevo
});
