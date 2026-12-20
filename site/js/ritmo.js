/* El ritmo de los dibujos grandes (el paisaje del inicio y el valle).

   Sus animaciones viven adentro de un SVG enorme, y el teléfono no puede moverlas solo con la placa de video: en cada
   cuadro rehace estilos y pinta el dibujo. Medido en un procesador de celular: con todo quieto, 18 ms por cuadro; con
   una sola animación andando, ya 25-35; con todas, 70. El costo es por CUADRO, no por animación.

   Por eso las animaciones de ambiente (lluvia, humo, ropa al viento, rayos del sol) no corren solas a 60 cuadros por
   segundo: este reloj las hace avanzar a 24 (como el cine). Medido: con el procesador a velocidad normal, el inicio en
   movimiento pasa de ocupar el 53% del procesador al 17%; frenado 3 veces (como un celular), de 81% a 63%. Si el
   teléfono igual no da abasto (el reloj se atrasa), baja solo a 12 cuadros (27%). Quedan afuera el perrito, el gato y la
   mariposa, que siguen a ritmo completo. */
const dibujos = new Map(); // svg → { animaciones, activo }
let reloj = null, ultimo = 0, porSegundo = 24, atrasos = 0;
const arrancar = () => { clearInterval(reloj); ultimo = performance.now(); reloj = setInterval(paso, 1000 / porSegundo); };

const esDeLosAnimales = (a) => a.effect?.target?.closest?.(".perro-paseador, .gato-paseador, .mariposa, .perro-tapas");

/** Toma las animaciones de un dibujo ya armado (llamar cuando el teléfono esté libre: buscarlas cuesta). */
export function ritmar(raiz) {
  const svg = raiz?.querySelector?.("svg");
  if (!svg?.isConnected) return;
  const previo = dibujos.get(svg);
  const repetidas = raiz.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().iterations === Infinity);
  const animaciones = repetidas.filter((a) => !esDeLosAnimales(a));
  // los animales siguen a ritmo completo, pero se anotan para poder frenarlos mientras se mueve la solapa
  const animales = repetidas.filter(esDeLosAnimales);
  // Si el dibujo ya estaba quieto (p.ej. el valle con la solapa cerrada, que se pausa apenas se dibuja), sigue quieto
  const activo = previo ? previo.activo : animaciones.some((a) => a.playState === "running");
  for (const a of animaciones) a.pause();
  dibujos.set(svg, { animaciones, animales, activo });
  if (!activo) for (const a of animales) if (a.playState === "running") a.pause();
  if (!reloj) arrancar();
}

/** Deja quieto (false) o vuelve a mover (true) un dibujo. Si todavía no se tomaron sus animaciones, se pausan directo.
    Solo las que se repiten para siempre: las de una sola vez (el fundido con que aparece la pantalla) no se tocan. Si se
    pausaba el fundido justo al aparecer (pasa al volver atrás con la solapa abierta, que se reabre sola), el paisaje
    quedaba congelado en transparente y nadie lo volvía a arrancar: el inicio se veía vacío. */
export function mover(raiz, si) {
  const svg = raiz?.querySelector?.("svg");
  const d = svg && dibujos.get(svg);
  if (d) { // el ambiente lo marca el reloj; los animales se frenan y se sueltan acá
    d.activo = si;
    for (const a of d.animales) { if (si) a.play(); else a.pause(); } // sin preguntar su estado: preguntar obliga a recalcular estilos
    return;
  }
  for (const a of raiz?.getAnimations?.({ subtree: true }) || []) {
    if (a.effect?.getComputedTiming().iterations !== Infinity) continue;
    if (si) { if (a.playState === "paused") a.play(); } else if (a.playState === "running") a.pause();
  }
}

function paso() {
  const ahora = performance.now(), dt = Math.min(250, ahora - ultimo);
  ultimo = ahora;
  if (!dibujos.size) { clearInterval(reloj); reloj = null; return; }
  // ¿El teléfono no llega? (el reloj viene atrasado más de la mitad, varias veces seguidas): a 12 cuadros
  if (!document.hidden) atrasos = dt > 1.5 * (1000 / porSegundo) ? atrasos + 1 : Math.max(0, atrasos - 1);
  if (porSegundo === 24 && atrasos > 36) { porSegundo = 12; arrancar(); }
  for (const [svg, d] of dibujos) {
    if (!svg.isConnected) { dibujos.delete(svg); continue; }
    if (!d.activo || document.hidden) continue;
    for (const a of d.animaciones) a.currentTime = (a.currentTime || 0) + dt * (a.playbackRate || 1);
  }
}
