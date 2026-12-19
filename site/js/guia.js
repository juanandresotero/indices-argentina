/* Instalación como app y guía de primera vez. */
import { el, $, aviso } from "./util.js";

const CLAVE_GUIA = "indices-guia-vista-v1";

export function prepararInstalacion() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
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
    { titulo: "Moverte", texto: "Tocá la piedra de abajo a la derecha: se abren las secciones en espiral. Al lado siempre ves en qué sección estás.", apunta: "#piedra-menu" },
    { titulo: "Leer las piedras", texto: "Cada indicador es una piedra con forma propia. Verde = mejoró, coral = empeoró, gris = sin cambios. La flecha dice si subió o bajó. Tocala para ver todo sobre ese dato." },
    { titulo: "Ordenar a tu gusto", texto: "Deslizá una piedra a la derecha para destacarla (va primera), a la izquierda para bajarla. Mantenela apretada para más: fijarla en el resumen, contador al próximo dato, seguirla desde hoy." },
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
