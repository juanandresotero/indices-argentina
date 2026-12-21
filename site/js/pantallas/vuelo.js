/* El avión del Noticiero Veleta: cruza el cielo del inicio con un cartel que anuncia qué hay al aire (una edición
   nueva, un último momento o la salud del país) y, al tocarlo, abre el noticiero (pantallas/noticiero.js). */
import { el } from "../util.js";

const NS = 'xmlns="http://www.w3.org/2000/svg"';

/** El avión con el cartel colgado atrás (se usa acá y en el cielo del inicio). */
export function avionSVG(texto, ancho = 300) {
  const largo = Math.max(120, texto.length * 7.4 + 30), W = 86 + 16 + largo;
  return `<svg ${NS} viewBox="0 0 ${W} 46" width="${ancho}" aria-hidden="true">
    <g class="av-cartel"><path d="M86 22 L100 18 M86 22 L100 30" stroke="#7a6a58" stroke-width="1"/>
      <path d="M100 10 h${largo} q-4 6 0 12 q4 6 0 12 h-${largo} z" fill="#fbf6e9" stroke="#c9b48c" stroke-width="1"/>
      <path d="M100 10 h${largo} q-4 6 0 12 q4 6 0 12 h-${largo} z" fill="url(#av-sombra)" opacity=".5"/>
      <text x="${100 + largo / 2 - 2}" y="26.5" text-anchor="middle" font-family="Bricolage Grotesque, Segoe UI, sans-serif" font-weight="800" font-size="11" letter-spacing=".9" fill="#2b2a33">${texto}</text></g>
    <defs><linearGradient id="av-sombra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".15"/></linearGradient></defs>
    <g class="av-cuerpo">
      <path d="M8 22 q2 -7 18 -8 h40 q14 0 20 8 q-6 7 -20 7 h-42 q-14 0 -16 -7 z" fill="#d9534f"/>
      <path d="M26 14 h40 q8 0 14 4 h-56 q-2 -4 2 -4 z" fill="#fff" opacity=".35"/>
      <path d="M40 22 l-10 14 h10 l14 -14 z" fill="#b8433f"/><path d="M44 20 l-8 -12 h8 l12 12 z" fill="#c94a46"/>
      <path d="M78 15 l8 -11 h6 l-4 15 z" fill="#b8433f"/>
      <path d="M14 18 q4 -3 10 -3 v6 h-12 z" fill="#bfe3f5" stroke="#8aa9b8" stroke-width=".6"/>
      <circle cx="7" cy="22" r="2.4" fill="#444"/><g class="av-helice"><rect x="5.8" y="12" width="2.4" height="20" rx="1.2" fill="#555" opacity=".75"/></g>
    </g></svg>`;
}

/** El avión que cruza el cielo del inicio cada tanto (cada 48 s: tarda ~26 en cruzar). Tocándolo se abre el noticiero.
    Va dentro del dibujo (caja), así lo frena el reposo y lo mueve el mismo reloj de 24 cuadros (ritmo.js).
    `cartel` = { texto, href }: lo que anuncia y a dónde lleva (ver enCartel en noticiero.js). */
export function avionEnElCielo(caja, L, margen, cartel) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = el("a", { class: "avion-cielo", href: cartel.href, "aria-label": `Noticiero Veleta: ${cartel.texto.toLowerCase()}` });
  const largo = Math.min(330, 150 + cartel.texto.length * 3.2); // un cartel más largo necesita un avión más ancho
  a.innerHTML = avionSVG(cartel.texto, largo);
  caja.append(a);
  const y = L.pajaros[1] - 40 + margen[1], ancho = L.W + 2 * margen[0];
  a.animate([{ offset: 0, transform: `translate3d(${ancho + 10}px, ${y}px, 0)` }, { offset: 0.55, transform: `translate3d(${-largo - 20}px, ${y - 10}px, 0)` },
    { offset: 1, transform: `translate3d(${-largo - 20}px, ${y - 10}px, 0)` }], { duration: 48000, iterations: Infinity });
}
