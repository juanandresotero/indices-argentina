/* La rueda del plazo: un tambor que gira hacia adentro. Se arrastra para arriba o abajo (o con la ruedita del mouse,
   las flechas del teclado o tocando el renglón de arriba o de abajo) y elige con cuánto tiempo se mira todo. */
import { el, prefs, guardarPrefs } from "./util.js";
import { PERIODOS, periodoActual } from "./periodo.js";
import { piedraRuedaSVG } from "./piedra.js";

const GRADOS = 30, RADIO = 30, PASO_PX = 16;

export function ruedaPeriodo(noche = false) {
  let actual = PERIODOS.indexOf(periodoActual()), corrimiento = 0;
  const items = PERIODOS.map((p, i) => el("li", { "data-i": String(i), text: p.rueda || p.corto }));
  const tambor = el("ul", { class: "rueda-tambor", "aria-hidden": "true" }, items);
  const estrias = el("span", { class: "rueda-estrias", "aria-hidden": "true" });
  const rueda = el("div", { class: "rueda-periodo", role: "slider", tabindex: "0", "aria-label": "Plazo para comparar los datos",
    "aria-valuemin": "0", "aria-valuemax": String(PERIODOS.length - 1) },
    el("span", { class: "rueda-ventana" }, tambor), estrias);

  const pintar = () => {
    const pos = actual + corrimiento;
    items.forEach((li, i) => {
      const off = i - pos, a = Math.abs(off);
      li.style.transform = `rotateX(${(-off * GRADOS).toFixed(1)}deg) translateZ(${RADIO}px)`;
      li.style.opacity = a > 2.2 ? "0" : String(Math.max(0, 1 - a * 0.42));
      li.classList.toggle("activo", Math.round(pos) === i);
    });
    estrias.style.backgroundPositionY = `${(-pos * 9).toFixed(1)}px`;
    rueda.setAttribute("aria-valuenow", String(actual));
    rueda.setAttribute("aria-valuetext", PERIODOS[actual].cuando);
  };
  const elegir = (i) => {
    const nuevo = Math.max(0, Math.min(PERIODOS.length - 1, i));
    corrimiento = 0;
    if (nuevo === actual) return pintar();
    actual = nuevo; pintar();
    if (navigator.vibrate) navigator.vibrate(8);
    // Se guarda y se redibuja todo un instante después, para que se vea girar
    clearTimeout(rueda._t);
    rueda._t = setTimeout(() => { const q = prefs(); q.periodo = PERIODOS[actual].id; delete q.climaPeriodo; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); }, 260);
  };

  // Arrastrar: hacia arriba = más tiempo
  let y0 = null, movido = false;
  rueda.addEventListener("pointerdown", (e) => { y0 = e.clientY; movido = false; rueda.setPointerCapture(e.pointerId); rueda.classList.add("girando"); });
  rueda.addEventListener("pointermove", (e) => {
    if (y0 == null) return;
    const d = (y0 - e.clientY) / PASO_PX;
    if (Math.abs(d) > 0.15) movido = true;
    corrimiento = Math.max(-actual - 0.4, Math.min(PERIODOS.length - 1 - actual + 0.4, d));
    pintar();
  });
  const soltar = (e) => {
    if (y0 == null) return;
    rueda.classList.remove("girando");
    if (!movido) { // un toque: arriba de la ventana = menos tiempo, abajo = más
      const caja = rueda.getBoundingClientRect();
      y0 = null;
      return elegir(actual + (e.clientY < caja.top + caja.height / 2 ? -1 : 1));
    }
    y0 = null;
    elegir(Math.round(actual + corrimiento));
  };
  rueda.addEventListener("pointerup", soltar);
  rueda.addEventListener("pointercancel", soltar);
  rueda.addEventListener("wheel", (e) => { e.preventDefault(); elegir(actual + Math.sign(e.deltaY)); }, { passive: false });
  rueda.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowRight"].includes(e.key)) { e.preventDefault(); elegir(actual + 1); }
    if (["ArrowDown", "ArrowLeft"].includes(e.key)) { e.preventDefault(); elegir(actual - 1); }
  });
  pintar();
  const roca = el("div", { class: "rueda-roca" });
  roca.innerHTML = piedraRuedaSVG(noche);
  roca.append(rueda);
  return roca;
}
