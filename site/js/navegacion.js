/* Navegación: un botón redondo abajo, que es el anillo del inicio en chico.
   Al tocarlo se abre en abanico con las secciones. En el inicio no aparece: ahí la escena ya lleva a todo. */
import { el } from "./util.js";
import { icono } from "./iconos.js";
import { solChico } from "./paisaje.js";

const DESTINOS = [["inicio", "Inicio", "#/"], ["indicadores", "Datos", "#/s/indicadores"], ["alertas", "Alertas", "#/s/alertas"],
  ["analisis", "Análisis", "#/s/analisis"], ["futuro", "Futuro", "#/s/futuro"]];

export function crearNavegacion(tonos, rojas) {
  const nav = el("nav", { class: "orbita", "aria-label": "Secciones" });
  const velo = el("div", { class: "o-velo", "aria-hidden": "true" });
  const orbe = el("button", { type: "button", class: "o-orbe", "aria-label": "Menú: secciones", "aria-expanded": "false" });
  orbe.innerHTML = `<svg viewBox="0 0 56 56" aria-hidden="true">${solChico(tonos)}</svg>`;
  const cerrar = () => { nav.classList.remove("abierta"); orbe.setAttribute("aria-expanded", "false"); };
  const petalos = DESTINOS.map(([ic, nombre, hash], i) => {
    const ang = (-72 + i * 36) * Math.PI / 180, R = 112;
    const a = el("a", { class: `o-petalo ${ic === "alertas" ? "rojo" : ""}`, href: hash, "data-tab": ic,
      style: `--dx:${(R * Math.sin(ang)).toFixed(0)}px;--dy:${(-R * Math.cos(ang)).toFixed(0)}px;--i:${i}` },
    icono(ic), el("span", { text: nombre }), ic === "alertas" && rojas ? el("b", { text: String(rojas) }) : null);
    a.addEventListener("click", cerrar);
    return a;
  });
  orbe.addEventListener("click", () => {
    const abrir = !nav.classList.contains("abierta");
    nav.classList.toggle("abierta", abrir);
    orbe.setAttribute("aria-expanded", String(abrir));
  });
  velo.addEventListener("click", cerrar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
  nav.append(velo, ...petalos, orbe);
  return {
    nav, cerrar,
    marcar(tab) { petalos.forEach((p) => (p.dataset.tab === tab ? p.setAttribute("aria-current", "page") : p.removeAttribute("aria-current"))); },
  };
}
