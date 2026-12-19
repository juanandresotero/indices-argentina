/* Instalación como app y guía de primera vez. */
import { el, $, aviso } from "./util.js";

const CLAVE_GUIA = "indices-guia-vista-v2";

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
    { titulo: "Moverte", texto: "Tocá el título de arriba (o el botón de abajo a la izquierda): se abre el índice, que también busca entre todos los índices del Estado. Deslizá el título a los costados para pasar de sección.", apunta: "#titulo-seccion" },
    { titulo: "Leer cada dato", texto: "Cada renglón es un indicador. Flecha verde = mejoró, coral = empeoró, gris = sin cambios. Tocalo y se abre a pantalla completa: tocá a la derecha para el siguiente y a la izquierda para el anterior, como en las historias." },
    { titulo: "Ordenar a tu gusto", texto: "Deslizá un renglón a la derecha para destacarlo (va primero), a la izquierda para bajarlo. Mantenelo apretado para más: fijarlo en el resumen, contador al próximo dato, seguirlo desde hoy." },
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
