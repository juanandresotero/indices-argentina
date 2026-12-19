/* Modo sin conexión: la app abre aunque no haya señal, con lo último guardado.
   Todo (archivos de la app y datos) se pide primero a la red, así cada cambio se ve enseguida;
   lo guardado solo se usa si no hay señal. Al instalar, se baja todo de nuevo (sin copias viejas del navegador). */
const VERSION = "en-numeros-v29";
const BASE = ["./", "index.html", "estilos.css", "glosario.json", "manifest.webmanifest",
  "js/app.js", "js/util.js", "js/datos.js", "js/graficos.js", "js/glosario.js", "js/tarjetas.js", "js/buscador.js", "js/iconos.js",
  "js/pulso.js", "js/contadores.js", "js/guia.js", "js/formas.js", "js/navegacion.js", "js/pantallas/hoy.js", "js/comparar.js", "js/paisaje.js", "js/pantallas/inversiones.js", "js/escenas.js", "js/clima.js", "instrumentos.json",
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
