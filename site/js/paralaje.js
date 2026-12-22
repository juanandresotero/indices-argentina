/* Paralaje de los paisajes (el inicio y el valle de las áreas): al inclinar el teléfono, el fondo se corre un poco
   (el cielo más, las montañas menos) y lo de adelante queda quieto, como si se mirara por una ventana. En la
   computadora, el fondo sigue al mouse.

   Cada capa del fondo es un dibujo aparte (.p-fondo > svg[data-prof], ver capas() en paisaje.js): la placa de video la
   corre sin volver a pintar nada, así que no le cuesta al teléfono (pintar el paisaje entero cuesta unos 18 ms por
   cuadro: por eso no se mueven partes adentro del dibujo grande).

   La posición "derecha" es como se tiene el teléfono: se toma al empezar y se va acomodando despacio, así que si uno
   cambia de postura (acostado, sentado) el dibujo vuelve solo al centro. Se apaga con "reducir movimiento" del
   sistema, con la app en segundo plano o desde Ajustes. */
import { prefs } from "./util.js";

const CORRIMIENTO = 16;    // px que se corre lo más lejano (el cielo) en un tirón completo
const GRADOS = 18;         // cuánto hay que inclinar para el tirón completo
const ACOMODO = 0.012;     // cuánto se acomoda el "derecho" hacia la postura actual en cada lectura (≈ 2 s)
const SUAVE = 0.12;        // cuánto se acerca la capa a su lugar en cada cuadro (suaviza el pulso del sensor)

const escenas = new Set(); // las cajas con capas
let objetivo = [0, 0], actual = [0, 0], base = null, cuadro = 0, escuchando = false, pidioPermiso = false;

export const paralajePrendido = () => prefs().paralaje !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;

const limitar = (v) => Math.max(-1, Math.min(1, v));

function alInclinar(e) {
  if (e.beta == null || e.gamma == null) return;
  // Con el teléfono acostado (pantalla horizontal) se cruzan los ejes
  const giro = screen.orientation?.angle ?? 0;
  const [x, y] = giro === 90 ? [e.beta, -e.gamma] : giro === 270 || giro === -90 ? [-e.beta, e.gamma] : [e.gamma, e.beta];
  if (!base) base = [x, y];
  base = [base[0] + (x - base[0]) * ACOMODO, base[1] + (y - base[1]) * ACOMODO];
  objetivo = [limitar((x - base[0]) / GRADOS), limitar((y - base[1]) / GRADOS)];
  andar();
}

function alMoverMouse(e) {
  if (e.pointerType !== "mouse") return;
  objetivo = [limitar((e.clientX / innerWidth) * 2 - 1), limitar((e.clientY / innerHeight) * 2 - 1)];
  andar();
}

function andar() {
  if (!cuadro && !document.hidden) cuadro = requestAnimationFrame(paso);
}

function paso() {
  cuadro = 0;
  actual = [actual[0] + (objetivo[0] - actual[0]) * SUAVE, actual[1] + (objetivo[1] - actual[1]) * SUAVE];
  for (const caja of escenas) {
    if (!caja.isConnected) { escenas.delete(caja); continue; }
    for (const capa of caja.querySelectorAll(".p-fondo > svg")) {
      const k = Number(capa.dataset.prof) || 0;
      // El fondo se corre al revés de la inclinación (lo lejano "se queda" mientras la ventana se mueve)
      capa.style.transform = `translate3d(${(-actual[0] * CORRIMIENTO * k).toFixed(2)}px, ${(-actual[1] * CORRIMIENTO * 0.6 * k).toFixed(2)}px, 0)`;
    }
  }
  if (!escenas.size) { apagar(); return; }
  if (Math.abs(objetivo[0] - actual[0]) + Math.abs(objetivo[1] - actual[1]) > 0.002) andar();
}

function escuchar() {
  if (escuchando) return;
  escuchando = true;
  addEventListener("deviceorientation", alInclinar);
  addEventListener("pointermove", alMoverMouse, { passive: true });
  // En iPhone el sensor necesita permiso, y solo se puede pedir con un toque: se pide con el primero
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function" && !pidioPermiso) {
    addEventListener("pointerdown", function pedir() {
      removeEventListener("pointerdown", pedir);
      pidioPermiso = true;
      D.requestPermission().catch(() => { /* dijo que no: queda quieto */ });
    }, { once: true });
  }
}

function apagar() {
  escuchando = false;
  removeEventListener("deviceorientation", alInclinar);
  removeEventListener("pointermove", alMoverMouse);
  cancelAnimationFrame(cuadro); cuadro = 0;
}

/** Suma un paisaje recién dibujado (la caja que tiene el .p-fondo). Si el paralaje está apagado, no hace nada. */
export function paralaje(caja) {
  if (!caja?.querySelector(".p-fondo") || !paralajePrendido()) return;
  escenas.add(caja);
  escuchar();
  andar(); // que la capa nueva arranque donde están las demás
}

// Al volver de segundo plano, el teléfono puede estar en otra postura: se toma de nuevo el "derecho"
document.addEventListener("visibilitychange", () => { if (!document.hidden) { base = null; andar(); } });
