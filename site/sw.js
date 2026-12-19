/* Modo sin conexión: la app abre aunque no haya señal, con los últimos datos guardados.
   - Archivos de la app: primero lo guardado (rápido), y se actualiza en segundo plano.
   - Datos: primero la red (lo más nuevo); si no hay señal, lo guardado. */
const VERSION = "en-numeros-v15";
const BASE = ["./", "index.html", "estilos.css", "glosario.json", "manifest.webmanifest",
  "js/app.js", "js/util.js", "js/datos.js", "js/graficos.js", "js/glosario.js", "js/tarjetas.js", "js/buscador.js", "js/iconos.js",
  "js/pulso.js", "js/contadores.js", "js/guia.js", "js/formas.js", "js/navegacion.js", "js/pantallas/hoy.js", "js/comparar.js", "js/paisaje.js", "js/pantallas/inversiones.js", "js/escenas.js", "instrumentos.json",
  "js/pantallas/resumen.js", "js/pantallas/inicio.js", "js/pantallas/menus.js", "js/pantallas/ajustes.js", "js/pantallas/indicador.js", "js/pantallas/alertas.js",
  "js/pantallas/analisis.js", "js/pantallas/futuro.js", "js/pantallas/nota.js", "js/pantallas/gobiernos.js", "js/pantallas/serie.js",
  "iconos/icono-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const esDato = url.pathname.includes("/data/") || url.hostname === "apis.datos.gob.ar";
  if (esDato) {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((guardado) => {
    const red = fetch(e.request).then((r) => {
      if (r.ok && (url.origin === location.origin || url.hostname.endsWith("jsdelivr.net") || url.hostname.includes("fonts.g"))) {
        const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia));
      }
      return r;
    }).catch(() => guardado);
    return guardado || red;
  }));
});
