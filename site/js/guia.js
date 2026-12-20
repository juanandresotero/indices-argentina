/* Instalación como app y guía de primera vez. */
import { el, $, aviso } from "./util.js";

const CLAVE_GUIA = "indices-guia-vista-v6";

export function prepararInstalacion() {
  const local = ["127.0.0.1", "localhost"].includes(location.hostname) && !location.search.includes("sw=1"); // en pruebas locales, sin caché (salvo ?sw=1)
  if ("serviceWorker" in navigator && !local) {
    const habiaVersion = Boolean(navigator.serviceWorker.controller);
    const registro = navigator.serviceWorker.register("sw.js").catch(() => null);
    // Cuando llega una versión nueva de la app, recargar para mostrarla (cada vez que llegue una;
    // el tiempo mínimo entre recargas solo evita un bucle si algo falla)
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!habiaVersion) return;
      const ultima = Number(sessionStorage.getItem("recargada-en") || 0);
      if (Date.now() - ultima < 15000) return;
      sessionStorage.setItem("recargada-en", String(Date.now()));
      location.reload();
    });
    // La app instalada queda abierta en segundo plano: al volver a ella (y cada media hora) se fija si hay versión nueva
    const buscarNueva = () => registro.then((r) => r?.update()).catch(() => {});
    // Cuando empieza a bajar una versión nueva se avisa (tarda unos segundos: son todos los archivos de la app);
    // si la descarga se corta a mitad (pasa con poca señal), se vuelve a intentar sola
    let reintentos = 0;
    registro.then((r) => r?.addEventListener("updatefound", () => {
      const nueva = r.installing;
      if (!nueva || !habiaVersion) return;
      aviso("Llegó una versión nueva: actualizando…");
      nueva.addEventListener("statechange", () => { if (nueva.state === "redundant" && reintentos++ < 3) setTimeout(buscarNueva, 12000); });
    }));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") buscarNueva(); });
    setInterval(buscarNueva, 30 * 60 * 1000);
  }
  const boton = $("#instalar");
  let evento = null;
  // Android / Chrome / Edge: el navegador ofrece instalar; lo mostramos como botón propio.
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); evento = e; boton.hidden = false; });
  boton.addEventListener("click", async () => {
    if (evento) { evento.prompt(); await evento.userChoice; evento = null; boton.hidden = true; return; }
    aviso("En iPhone: tocá Compartir y después “Agregar a inicio”.");
  });
  window.addEventListener("appinstalled", () => { boton.hidden = true; aviso("Instalada: ya la tenés en tu pantalla de inicio"); });
  // iPhone/iPad en Safari no avisa: si no está instalada, mostramos el botón con la explicación.
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const instalada = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (esIOS && !instalada) boton.hidden = false;
}

/** Guía de tres pasos, solo la primera vez. */
export function guiaPrimeraVez(forzar = false) {
  if (!forzar && localStorage.getItem(CLAVE_GUIA)) return;
  const pasos = [
    { titulo: "Todo sale del inicio", texto: "El inicio es un paisaje y cada cosa es un dato: el sol es la nota, la nube es el riesgo país, el auto con balizas son las alertas, el almacén es la inflación (su pizarra marca los precios), las casas el salario, los árboles la actividad, la gente la pobreza y el chanchito el superávit. La colina es el pulso del país y sigue hacia el futuro. Tocá cualquier cosa; abajo se sube la hoja con todos los datos." },
    { titulo: "Verde es bueno", texto: "Verde = mejoró y coral = empeoró, sin importar si el número subió o bajó (que baje la inflación es verde). Las explicaciones están detrás del botón ⓘ." },
    { titulo: "A tu gusto", texto: "En las listas, deslizá un indicador → para destacarlo y ← para bajarlo; mantenelo apretado para más opciones. En Ajustes elegís qué 6 indicadores ves en el inicio." },
  ];


  let i = 0;
  const capa = el("div", { class: "guia", role: "dialog", "aria-label": "Cómo usar la app" });
  const dibujar = () => {
    const p = pasos[i];
    capa.replaceChildren(el("div", { class: "guia-cuerpo" },
      el("span", { class: "guia-paso", text: `${i + 1} de ${pasos.length}` }),
      el("h3", { text: p.titulo }),
      el("p", { text: p.texto }),
      el("div", { class: "guia-botones" },
        el("button", { type: "button", class: "suave", text: "saltar", onclick: cerrar }),
        el("button", { type: "button", class: "siguiente", text: i < pasos.length - 1 ? "siguiente" : "listo", onclick: () => { if (i < pasos.length - 1) { i += 1; dibujar(); } else cerrar(); } }))));
    document.querySelectorAll(".resaltado").forEach((n) => n.classList.remove("resaltado"));
    if (p.apunta) $(p.apunta)?.classList.add("resaltado");
  };
  const cerrar = () => { localStorage.setItem(CLAVE_GUIA, "1"); capa.remove(); document.querySelectorAll(".resaltado").forEach((n) => n.classList.remove("resaltado")); };
  document.body.append(capa);
  dibujar();
}

/** Baja la app de cero: borra lo guardado de la versión que haya y vuelve a entrar. Para cuando una versión nueva no llega sola.
    (No toca las preferencias ni los destacados.) */
export async function actualizarAhora() {
  aviso("Bajando la última versión…");
  try {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const k of await caches.keys()) if (k !== "avisos") await caches.delete(k);
  } catch { /* sin permiso para tocar lo guardado: igual se recarga */ }
  location.replace(`${location.pathname}?v=${Date.now()}`);
}
