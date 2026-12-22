/* Listón de "La semana": en el inicio, el ícono del diario de la barra se vuelve un cartel de tela que cuelga de una
   varilla, con un diario chiquito arriba y una borla abajo, y se mece con el viento. Las novedades sin ver van en un
   sello de lacre pegado a la tela (se mueve con ella), en vez del circulito suelto de la barra.
   Solo se abre arrastrando: se agarra y se tira para abajo (el cordel se estira, el cartel baja con el dedo); pasado el
   punto se ilumina y el teléfono vibra apenas, y al soltar cae un telón de papel y abre La semana. Si no llega, vuelve
   con un rebote. Un toque solo da un tironcito y avisa "Tirá para abrir". Con el teclado (Enter) abre directo.
   Fuera del inicio queda el ícono con su número. */

const TIRON = 156;  // cuánto hay que bajarlo (px) para que abra: un tirón largo y decidido (con poco, vuelve)
const TOPE = 210;   // más que esto no baja (se resiste)

// El cartel: varilla de madera con su colgador, tela de raso con cola de golondrina, el diario y la borla.
// El texto va centrado (text-anchor y dominant-baseline) y con su largo fijo (textLength): nunca se sale de la tela.
// `id` distingue los degradados del listón y del telón (dos SVG con el mismo id en la página se pisan).
const cartel = (id) => `<svg viewBox="0 0 34 104" aria-hidden="true">
  <defs>
    <linearGradient id="${id}-raso" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4a3897"/><stop offset=".28" stop-color="#8f7ae8"/><stop offset=".52" stop-color="#7461d6"/><stop offset=".78" stop-color="#5d4ab8"/><stop offset="1" stop-color="#3f2f86"/></linearGradient>
    <linearGradient id="${id}-madera" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98a52"/><stop offset="1" stop-color="#7a5430"/></linearGradient>
    <linearGradient id="${id}-oro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8862b"/><stop offset=".5" stop-color="#f2c94c"/><stop offset="1" stop-color="#a8781f"/></linearGradient>
  </defs>
  <g class="lt-cuerpo">
    <path d="M17 1.5 L5.5 12.5 M17 1.5 L28.5 12.5" stroke="#c9a25a" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    <circle cx="17" cy="1.8" r="1.6" fill="#8a6a35"/>
    <g class="lt-tela">
      <path d="M7 15 H27 L27.6 80 L17 72.5 L6.4 80 Z" fill="url(#${id}-raso)"/>
      <path d="M7 15 H27 V19 Q17 17.2 7 19 Z" fill="#000" opacity=".22"/>
      <path d="M11 20 L11.3 75.5 M23.2 20 L22.8 75.8" stroke="#fff" stroke-opacity=".16" stroke-width=".7"/>
      <path d="M6.4 80 L17 72.5 L27.6 80" fill="none" stroke="#2f2468" stroke-opacity=".35" stroke-width=".6"/>
      <circle cx="17" cy="27" r="6.6" fill="#fbf6e9" stroke="url(#${id}-oro)" stroke-width="1.2"/>
      <path d="M13.6 23.8 h5.4 v6.6 h-4.3 a1.1 1.1 0 0 1 -1.1 -1.1 z" fill="none" stroke="#3a2f6e" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M19 25.4 h1.6 v3.9 a1.1 1.1 0 0 1 -1.1 1.1" fill="none" stroke="#3a2f6e" stroke-width=".9"/>
      <path d="M14.9 25.6 h2.8 M14.9 27.2 h2.8 M14.9 28.8 h1.8" stroke="#3a2f6e" stroke-width=".7"/>
      <text x="17" y="53" transform="rotate(90 17 53)" text-anchor="middle" dominant-baseline="central" textLength="35" lengthAdjust="spacingAndGlyphs"
        font-family="Bricolage Grotesque, Segoe UI, sans-serif" font-weight="800" font-size="7.4" fill="#fbf6e9">LA SEMANA</text>
      <g class="lt-sello" visibility="hidden">
        <path d="M27 21.5 l1.9 -1 1.2 1.8 2.1 .2 .1 2.1 1.7 1.3 -1 1.9 .6 2 -1.9 .9 -.6 2 -2.1 -.2 -1.5 1.4 -1.6 -1.4 -2.1 .2 -.6 -2 -1.9 -.9 .6 -2 -1 -1.9 1.7 -1.3 .1 -2.1 2.1 -.2 1.2 -1.8 z"
          fill="#c8372d" stroke="#8e2018" stroke-width=".5"/>
        <circle cx="27" cy="27" r="4.1" fill="none" stroke="#f6b4a4" stroke-opacity=".55" stroke-width=".5"/>
        <text class="lt-sello-n" x="27" y="27.2" text-anchor="middle" dominant-baseline="central" font-family="Bricolage Grotesque, Segoe UI, sans-serif"
          font-weight="800" font-size="5.6" fill="#fff4e6"></text>
      </g>
      <g class="lt-borla">
        <path d="M17 72.5 V84" stroke="url(#${id}-oro)" stroke-width="1"/>
        <circle cx="17" cy="85" r="2.3" fill="url(#${id}-oro)"/>
        <path d="M15 86.5 Q14.2 93 15 99 H19 Q19.8 93 19 86.5 Z" fill="url(#${id}-oro)"/>
        <path d="M15.8 88 V98.4 M17 88 V98.8 M18.2 88 V98.4" stroke="#8a5f17" stroke-width=".45" opacity=".7"/>
      </g>
    </g>
    <rect x="3" y="12.2" width="28" height="3.6" rx="1.8" fill="url(#${id}-madera)"/>
    <circle cx="3.6" cy="14" r="2.2" fill="#7a5430"/><circle cx="30.4" cy="14" r="2.2" fill="#7a5430"/>
  </g>
</svg>`;

/** El telón de papel que cae con el listón al soltarlo, y abre La semana cuando llega abajo. */
function caerTelon(abrir) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { abrir(); return; }
  const telon = document.createElement("div");
  telon.className = "telon";
  telon.setAttribute("aria-hidden", "true");
  telon.innerHTML = `<span class="telon-marca">Veleta · el diario de los datos</span><span class="telon-titulo">La semana</span><span class="telon-cinta">${cartel("telon")}</span>`;
  document.body.append(telon);
  const caida = telon.animate([{ transform: "translateY(-102%)" }, { transform: "translateY(0)" }],
    { duration: 440, easing: "cubic-bezier(.55, 0, .85, .35)", fill: "forwards" }); // cae con la gravedad
  caida.onfinish = () => {
    abrir();
    // cuando La semana ya está dibujada abajo, el telón se desvanece y la deja ver
    setTimeout(() => {
      telon.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-out", fill: "forwards" }).onfinish = () => telon.remove();
    }, 160);
  };
}

/** El sello de lacre copia el número del circulito de la barra (lo actualiza app.js en cada pantalla). */
function sellarNovedades(boton, liston) {
  const insignia = boton.querySelector(".b-insignia"), sello = liston.querySelector(".lt-sello");
  if (!insignia || !sello) return;
  const copiar = () => {
    const n = insignia.hidden ? "" : insignia.textContent.trim();
    sello.setAttribute("visibility", n ? "visible" : "hidden");
    sello.querySelector(".lt-sello-n").textContent = n.length > 2 ? "99" : n;
    liston.classList.toggle("con-novedades", Boolean(n));
  };
  new MutationObserver(copiar).observe(insignia, { attributes: true, childList: true, characterData: true, subtree: true });
  copiar();
}

export function colgarListon(boton, abrir) {
  const liston = document.createElement("span");
  liston.className = "liston";
  liston.innerHTML = `<span class="liston-hilo"></span><span class="liston-cinta">${cartel("liston")}</span><span class="liston-ayuda" aria-hidden="true">Tirá para abrir</span>`;
  boton.append(liston);
  sellarNovedades(boton, liston);

  let desde = null, tiro = 0, vibro = false, ayuda = null;
  const poner = (px) => {
    tiro = px;
    liston.style.setProperty("--tiro", `${px}px`);
    const listo = px >= TIRON;
    liston.classList.toggle("listo", listo);
    if (listo && !vibro) { vibro = true; navigator.vibrate?.(12); } // un golpecito: "ya está, soltá"
    if (!listo) vibro = false;
  };
  const soltar = (px, despues) => {
    liston.classList.remove("tirando");
    poner(px);
    if (despues) setTimeout(despues, 110);
  };
  const avisar = () => { // un toque no abre: tironcito y el cartelito que explica cómo se usa
    clearTimeout(ayuda);
    liston.classList.add("pista");
    soltar(16, () => poner(0));
    ayuda = setTimeout(() => liston.classList.remove("pista"), 1900);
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
    if (tiro >= TIRON) { liston.classList.remove("tirando"); poner(0); caerTelon(abrir); }
    else if (tiro < 6) avisar();
    else soltar(0);
  };
  liston.addEventListener("pointerup", fin);
  liston.addEventListener("pointercancel", () => { desde = null; soltar(0); });
  // El listón maneja el dedo él solo: en el inicio, un toque no navega. Con el teclado (Enter llega como un click sin
  // puntero, detail = 0) sí abre: así se puede usar sin arrastrar.
  boton.addEventListener("click", (e) => {
    if (!document.body.classList.contains("es-inicio")) return; // fuera del inicio es el ícono de siempre
    e.preventDefault();
    if (e.detail === 0) abrir();
  });
}
