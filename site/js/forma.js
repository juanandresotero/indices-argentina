/* Formas: piedras (polígonos irregulares, cada una única según su nombre) y meandros (curvas que unen elementos). */

/** Número pseudoaleatorio estable a partir de un texto: la misma piedra siempre tiene la misma forma. */
function semilla(texto) {
  let h = 2166136261;
  for (const c of String(texto)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}

/**
 * Polígono de piedra para clip-path.
 * irregularidad: 0 = casi redonda; 1 = muy facetada. puntas: cantidad de facetas.
 */
export function piedra(id, { puntas = 9, irregularidad = 0.22, achatada = 0.9 } = {}) {
  const azar = semilla(id);
  const giro = azar() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < puntas; i++) {
    const ang = giro + (i / puntas) * Math.PI * 2 + (azar() - 0.5) * (Math.PI / puntas);
    const radio = 1 - azar() * irregularidad;
    const x = 50 + Math.cos(ang) * 50 * radio;
    const y = 50 + Math.sin(ang) * 50 * radio * achatada;
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  return `polygon(${pts.join(", ")})`;
}

/** Losa: rectángulo con bordes de piedra partida (para bloques con texto adentro). */
export function losa(id) {
  const azar = semilla(`losa-${id}`);
  const j = (max) => (azar() * max).toFixed(1);
  return `polygon(${j(3)}% ${j(6)}%, 30% ${j(2)}%, ${70 + azar() * 6}% 0%, ${100 - Number(j(2))}% ${j(5)}%, 100% 45%, ${100 - Number(j(3))}% ${100 - Number(j(6))}%, 62% 100%, ${20 + azar() * 8}% ${100 - Number(j(2))}%, 0% ${100 - Number(j(5))}%, ${j(2)}% 50%)`;
}

/**
 * Meandro: dibuja una curva suave que pasa por el centro de cada ".piedra-forma" dentro del contenedor,
 * como un río que une las piedras. Se redibuja si cambia el tamaño.
 */
export function meandro(contenedor) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.classList.add("cauce");
  svg.setAttribute("aria-hidden", "true");
  const camino = document.createElementNS(ns, "path");
  const brillo = document.createElementNS(ns, "path");
  brillo.classList.add("brillo");
  svg.append(camino, brillo);
  contenedor.prepend(svg);
  const dibujar = () => {
    const caja = contenedor.getBoundingClientRect();
    const centros = [...contenedor.querySelectorAll(":scope > * .piedra-forma")].map((p) => {
      const r = p.getBoundingClientRect();
      return [r.left - caja.left + r.width / 2, r.top - caja.top + r.height / 2];
    });
    svg.setAttribute("width", caja.width); svg.setAttribute("height", caja.height);
    svg.setAttribute("viewBox", `0 0 ${caja.width} ${caja.height}`);
    if (centros.length < 2) { camino.setAttribute("d", ""); brillo.setAttribute("d", ""); return; }
    const [x0, y0] = centros[0];
    let d = `M${x0},${Math.max(0, y0 - 60)} C${x0},${y0 - 30} ${x0},${y0 - 10} ${x0},${y0}`;
    for (let i = 1; i < centros.length; i++) {
      const [xa, ya] = centros[i - 1], [xb, yb] = centros[i];
      const medio = (yb - ya) / 2;
      d += ` C${xa},${ya + medio} ${xb},${yb - medio} ${xb},${yb}`;
    }
    const [xf, yf] = centros.at(-1);
    d += ` C${xf},${yf + 30} ${xf},${yf + 50} ${xf},${yf + 70}`;
    camino.setAttribute("d", d);
    brillo.setAttribute("d", d);
  };
  const observador = new ResizeObserver(() => requestAnimationFrame(dibujar));
  observador.observe(contenedor);
  requestAnimationFrame(dibujar);
  return dibujar;
}
