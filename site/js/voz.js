/* El locutor del noticiero: la voz que ya trae el teléfono (speechSynthesis). No baja nada ni cuesta nada.
   Si el teléfono no tiene voz en castellano, o el navegador no deja hablar, el noticiero sigue igual, sin locutor. */

const motor = () => window.speechSynthesis;
// De más a menos parecida a como hablamos acá
const PREFERIDAS = ["es-ar", "es-uy", "es-419", "es-us", "es-mx", "es-es"];
let turno = 0; // cada frase tiene su número: lo que avisa una frase cortada ya no cuenta

export const hayVoz = () => "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export const vozPrendida = () => { try { return localStorage.getItem("noticiero-voz") !== "no"; } catch { return true; } };
export const guardarVoz = (si) => { try { localStorage.setItem("noticiero-voz", si ? "si" : "no"); } catch { /* sin almacenamiento */ } };

/** La mejor voz en castellano que tenga el teléfono. `null` = todavía no cargó la lista; `false` = no tiene ninguna. */
function vozEnCastellano() {
  const voces = motor().getVoices();
  if (!voces.length) return null;
  const idioma = (v) => v.lang.replace("_", "-").toLowerCase();
  const puesto = (v) => { const i = PREFERIDAS.indexOf(idioma(v)); return i < 0 ? PREFERIDAS.length : i; };
  return voces.filter((v) => idioma(v).startsWith("es")).sort((a, b) => puesto(a) - puesto(b) || Number(b.localService) - Number(a.localService))[0] || false;
}

/** Dice un texto. Devuelve si empezó a hablar; al terminar llama a `alTerminar(true)`, o `alTerminar(false)` si el
    navegador no la dejó hablar (pasa cuando la página se abrió sin ningún toque). */
export function decir(texto, alTerminar) {
  if (!hayVoz() || !vozPrendida() || !texto) return false;
  const voz = vozEnCastellano();
  if (voz === false) return false; // leer castellano con voz en inglés es peor que el silencio
  const mio = ++turno, frase = new SpeechSynthesisUtterance(texto);
  frase.lang = voz ? voz.lang : "es-AR";
  if (voz) frase.voice = voz;
  frase.rate = 1.12; // un poco más ágil que la voz de fábrica, como un locutor de noticias
  const avisar = (bien) => { if (mio !== turno) return; turno++; alTerminar?.(bien); };
  let arranco = false;
  frase.onstart = () => { arranco = true; };
  frase.onend = () => avisar(true);
  frase.onerror = () => avisar(false);
  motor().cancel(); // por si quedó algo a medio decir
  motor().speak(frase);
  // Hay teléfonos donde la voz no arranca y tampoco avisa: si en 2 segundos no empezó, se sigue sin locutor
  setTimeout(() => { if (mio === turno && !arranco && !motor().speaking) { motor().cancel(); avisar(false); } }, 2000);
  return true;
}

/** Corta lo que se esté diciendo (sin avisarle a nadie). */
export function callarVoz() {
  turno++;
  if (hayVoz()) motor().cancel();
}

export const pausarVoz = () => { if (hayVoz()) motor().pause(); };
export const seguirVoz = () => { if (hayVoz()) motor().resume(); };
export const estaHablando = () => hayVoz() && motor().speaking;
