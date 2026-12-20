/* Listón de "La semana": en el inicio, el ícono del diario de la barra se vuelve un listón de raso que cuelga del techo.
   Se tira para abajo (se estira el hilo, la cinta baja con el dedo) y al soltar pasado el punto abre La semana;
   si no llega, vuelve con un rebote. Un toque también la abre (con un tironcito). Fuera del inicio queda el ícono. */

const TIRON = 46;   // cuánto hay que bajarlo (px) para que abra
const TOPE = 90;    // más que esto no baja (se resiste)

const cinta = `<svg viewBox="0 0 30 92" aria-hidden="true">
  <defs><linearGradient id="liston-raso" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#5b45b8"/><stop offset=".32" stop-color="#9a86f0"/><stop offset=".5" stop-color="#7c66dc"/><stop offset="1" stop-color="#4c3a9e"/></linearGradient></defs>
  <circle cx="15" cy="4" r="3.2" fill="none" stroke="#c9a25a" stroke-width="1.6"/>
  <path d="M8 7 Q15 5 22 7 L22.6 80 L15 72 L7.4 80 Z" fill="url(#liston-raso)"/>
  <path d="M8 7 Q15 5 22 7 L22 11 Q15 9 8 11 Z" fill="#000" opacity=".18"/>
  <path d="M10 14 L10.4 74" stroke="#fff" stroke-opacity=".28" stroke-width=".8"/>
  <text x="15.6" y="17" transform="rotate(90 15.6 17)" font-family="Bricolage Grotesque, Segoe UI, sans-serif" font-weight="800" font-size="7.4" letter-spacing="1.1" fill="#fbf6e9">LA SEMANA</text>
</svg>`;

export function colgarListon(boton, abrir) {
  const liston = document.createElement("span");
  liston.className = "liston";
  liston.innerHTML = `<span class="liston-hilo"></span><span class="liston-cinta">${cinta}</span>`;
  boton.append(liston);

  let desde = null, tiro = 0;
  const poner = (px) => { tiro = px; liston.style.setProperty("--tiro", `${px}px`); };
  const soltar = (px, despues) => {
    liston.classList.remove("tirando");
    poner(px);
    if (despues) setTimeout(despues, 220);
  };

  liston.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    desde = e.clientY;
    liston.classList.add("tirando");
    liston.setPointerCapture(e.pointerId);
  });
  liston.addEventListener("pointermove", (e) => {
    if (desde == null) return;
    const dy = Math.max(0, e.clientY - desde);
    poner(dy < TIRON ? dy : Math.min(TOPE, TIRON + (dy - TIRON) * 0.4)); // pasado el punto, se resiste
  });
  const fin = () => {
    if (desde == null) return;
    desde = null;
    if (tiro < 6) soltar(30, () => { poner(0); abrir(); });     // un toque: tironcito y abre
    else if (tiro >= TIRON) soltar(TOPE, () => { poner(0); abrir(); });
    else soltar(0);
  };
  liston.addEventListener("pointerup", fin);
  liston.addEventListener("pointercancel", () => { desde = null; soltar(0); });
  // El listón maneja el toque él solo: que el enlace de la barra no navegue dos veces
  liston.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); });
}
