/* Modo sin conexión: la app abre aunque no haya señal, con lo último guardado.
   Todo (archivos de la app y datos) se pide primero a la red, así cada cambio se ve enseguida;
   lo guardado solo se usa si no hay señal. Al instalar, se baja todo de nuevo (sin copias viejas del navegador). */
const VERSION = "en-numeros-v41";
const BASE = ["./", "index.html", "estilos.css", "glosario.json", "manifest.webmanifest",
  "js/app.js", "js/util.js", "js/datos.js", "js/graficos.js", "js/glosario.js", "js/tarjetas.js", "js/buscador.js", "js/iconos.js",
  "js/pulso.js", "js/contadores.js", "js/guia.js", "js/formas.js", "js/navegacion.js", "js/pantallas/hoy.js", "js/comparar.js", "js/paisaje.js", "js/pantallas/inversiones.js", "js/escenas.js", "js/clima.js", "js/avisos.js", "js/valle.js", "instrumentos.json",
  "js/pantallas/resumen.js", "js/pantallas/inicio.js", "js/pantallas/menus.js", "js/pantallas/ajustes.js", "js/pantallas/indicador.js", "js/pantallas/alertas.js",
  "js/pantallas/analisis.js", "js/pantallas/futuro.js", "js/pantallas/nota.js", "js/pantallas/gobiernos.js", "js/pantallas/serie.js",
  "iconos/icono-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const guardable = url.origin === location.origin || url.hostname.endsWith("jsdelivr.net") || url.hostname.includes("fonts.g") || url.hostname === "apis.datos.gob.ar";
  e.respondWith(fetch(e.request, url.origin === location.origin ? { cache: "no-cache" } : {}).then((r) => {
    if (r.ok && guardable) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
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
      body: lineas.slice(0, 3).join("\n"), icon: "iconos/icono-192.png", badge: "iconos/icono-192.png", tag: "buenas-noticias", data: { url: "./#/novedades" },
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
  if (e.data === "probar-aviso") e.waitUntil(self.registration.showNotification("Así se ven los avisos", { body: "Te voy a avisar cuando haya muy buenas noticias en los datos.", icon: "iconos/icono-192.png", tag: "prueba" }));
  if (e.data === "empezar-avisos") e.waitUntil(revisarBuenasNoticias(false)); // guarda cómo está todo hoy, para avisar solo lo nuevo
});
