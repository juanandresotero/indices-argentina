/* El perrito del inicio: recorre todo el paisaje con un paseo largo (más de un minuto) y vuelve a empezar.
   Camina entre la gente del camino, da vueltas alrededor del chanchito, se echa a descansar en la puerta del almacén,
   corre de casa en casa, anda suelto por el campo, sube a oler los árboles, baja a saludar al gato y se va por el camino.
   Es una capa aparte arriba del dibujo: solo se mueve (no obliga a redibujar el paisaje), así que es liviano para el teléfono. */
import { el } from "./util.js";

const PASO = 26, TROTE = 60; // velocidades, en puntos del dibujo por segundo
const ANCHOS_CASA = [38, 46, 34, 42, 36]; // los mismos modelos de casa que usa el paisaje

/** Por dónde pasa: lista de paradas [x, y, velocidad hasta ahí, segundos que se queda, pose mientras se queda]. */
function recorrido(L) {
  const W = L.W, camino = (x) => L.camino[0] - x * L.camino[1], [g0, paso] = L.gente;
  const r = [[-34, camino(-34) + 10, 0, 0]];
  const ir = (x, y, vel = TROTE, quieto = 0, pose = "sentado") => r.push([x, y, vel, quieto, pose]);
  const vueltas = (cx, cy, rx, ry, cuantas, desde = Math.PI) => { for (let i = 1; i <= cuantas * 8; i++) { const a = desde + (i * Math.PI) / 4; ir(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); } };

  // 1. Entra por el camino y pasa caminando entre la gente, en zigzag
  for (let i = 0; i < 10; i++) { const x = g0 + i * paso + paso / 2; ir(x, camino(x) + (i % 2 ? 13 : 3), PASO); }
  // 2. Corre hasta el chanchito y le da dos vueltas
  const [bx, by] = L.balanza, base = by + 52;
  ir(bx - 46, base + 4); vueltas(bx, base - 2, 46, 13, 2);
  // 3. Va a la puerta del almacén y se echa a descansar
  const [ax, agy, aesc = 1] = L.almacen;
  ir(ax + 39.5 * aesc, agy + 7, TROTE, 7, "echado");
  // 4. De casa en casa (y vuelve a la primera, por las dudas)
  const puertas = L.casas.map(([x, b, e], i) => [x + (ANCHOS_CASA[i % ANCHOS_CASA.length] * e) / 2, b + 6]);
  for (const [x, y] of puertas) ir(x, y, TROTE, 0.9);
  ir(puertas[0][0], puertas[0][1], TROTE, 0.6);
  // 5. Suelto por el campo: una vuelta grande
  const campo = L.colina[2] + 58, bajo = (x) => camino(x) - 36;
  for (const [f, alto] of [[0.78, 0.2], [0.55, 0.05], [0.3, 0.3], [0.1, 0.1], [0.22, 0.75], [0.5, 0.55], [0.72, 0.8]]) ir(W * f, campo + (bajo(W * f) - campo) * alto, TROTE * 1.25);
  // 6. Sube a oler los árboles
  ir(L.arboles[0] + 14, L.colina[2] + 26, TROTE, 1.6);
  // 7. Baja a saludar al gato (si entra en la pantalla) y le da una vuelta y media
  const gx = g0 + 10 * paso + 110, gy = camino(gx) + 4;
  if (gx < W - 20) { ir(gx - 22, gy + 3, TROTE, 2.4); vueltas(gx, gy - 2, 24, 8, 1.5); ir(gx - 22, gy + 3, PASO, 1.2); }
  // 8. Una corrida más por abajo del camino y se va por la derecha
  ir(W * 0.45, camino(W * 0.45) + 34); ir(W * 0.15, camino(W * 0.15) + 30); ir(W * 0.6, camino(W * 0.6) + 14);
  ir(W + 40, camino(W + 40) + 10);
  return r;
}

const dibujo = (pose) => {
  const pelo = "#f4f1ea", mancha = "#8a5a36", borde = "#3a2a1c";
  if (pose === "echado") return `<svg viewBox="-16 -14 32 16"><ellipse cx="0" cy="-1" rx="13" ry="2.5" fill="#000" opacity=".18"/>
    <path d="M-11 -2 q0 -7 9 -7 q9 0 10 5 l3 2 h-22 z" fill="${pelo}" stroke="${borde}" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="-3" cy="-6" rx="4" ry="2.4" fill="${mancha}"/>
    <ellipse cx="9" cy="-4" rx="4.2" ry="3.2" fill="${pelo}" stroke="${borde}" stroke-width=".8"/><path d="M6.5 -6.5 l-1.5 3.5 l3 -1 z" fill="${mancha}"/><circle cx="12.6" cy="-3.6" r=".9" fill="${borde}"/>
    <path d="M-11 -3 q-4 0 -3 3" stroke="${pelo}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <text x="13" y="-9" font-size="5" font-weight="800" fill="${borde}" opacity=".7">z</text><text x="16" y="-12.500" font-size="3.6" font-weight="800" fill="${borde}" opacity=".5">z</text></svg>`;
  if (pose === "sentado") return `<svg viewBox="-16 -18 32 20"><ellipse cx="0" cy="0" rx="9" ry="2.2" fill="#000" opacity=".18"/>
    <path d="M-6 0 q-2 -9 3 -12 q5 -1 6 4 l1 8 z" fill="${pelo}" stroke="${borde}" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="-2" cy="-5" rx="3" ry="3.4" fill="${mancha}"/>
    <ellipse cx="4.500" cy="-13" rx="4.2" ry="3.6" fill="${pelo}" stroke="${borde}" stroke-width=".8"/><path d="M1.500 -15.500 l-1.500 -3.500 l4 1.500 z" fill="${mancha}"/><circle cx="6" cy="-13.600" r=".8" fill="${borde}"/><circle cx="8.600" cy="-12.400" r=".9" fill="${borde}"/>
    <path d="M-6 -1 q-5 -1 -5 -6" stroke="${pelo}" stroke-width="2.2" fill="none" stroke-linecap="round" class="perro-cola"/></svg>`;
  return `<svg viewBox="-16 -16 32 18"><ellipse cx="0" cy="1" rx="11" ry="2.2" fill="#000" opacity=".18"/>
    <path d="M-7 -3 l-4 4.500 M-4 -3 l-1 4.500 M5 -3 l4 4.500 M8 -3 l5 3" stroke="${borde}" stroke-width="1.700" stroke-linecap="round"/>
    <ellipse cx="0" cy="-6" rx="9" ry="4" fill="${pelo}" stroke="${borde}" stroke-width=".8"/><ellipse cx="-2" cy="-7" rx="4" ry="2.6" fill="${mancha}"/>
    <ellipse cx="10.500" cy="-9.500" rx="4" ry="3.300" fill="${pelo}" stroke="${borde}" stroke-width=".8"/><path d="M8 -12 l-2 -3 l4 1 z" fill="${mancha}"/><circle cx="12" cy="-10" r=".8" fill="${borde}"/><circle cx="14.400" cy="-8.800" r=".9" fill="${borde}"/>
    <path d="M-9 -7 q-4 -3 -3 -7" stroke="${pelo}" stroke-width="2.200" fill="none" stroke-linecap="round"/></svg>`;
};

/** Suelta al perrito sobre el paisaje del inicio. `margen` = [mx, myArriba] del dibujo (donde empieza el 0,0). */
export function soltarPerro(caja, L, margen) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const paradas = recorrido(L), [mx, my] = margen;
  // Tiempos: cada tramo dura lo que tarda en recorrerse; cada parada, lo que se queda
  const marcas = []; let t = 0;
  for (let i = 0; i < paradas.length; i++) {
    const [x, y, vel, quieto, pose] = paradas[i];
    if (i) { const [px, py] = paradas[i - 1]; t += Math.hypot(x - px, y - py) / (vel || TROTE); }
    marcas.push({ t, x, y, pose: "corre", mira: i ? Math.sign(x - paradas[i - 1][0]) || 1 : 1 });
    if (quieto) { marcas.push({ t: t + 0.25, x, y, pose }); t += quieto; marcas.push({ t: t - 0.25, x, y, pose }); marcas.push({ t, x, y, pose: "corre" }); }
  }
  const total = t, lejos = L.colina[2], cerca = L.H;
  const tamano = (y) => 0.72 + 0.4 * Math.max(0, Math.min(1, (y - lejos) / (cerca - lejos))); // más chico cuanto más lejos
  const perro = el("div", { class: "perro-paseador", "aria-hidden": "true" });
  const lado = el("div", { class: "perro-lado" });
  const poses = ["corre", "sentado", "echado"].map((p) => { const d = el("div", { class: `perro-pose perro-${p}` }); d.innerHTML = dibujo(p); return d; });
  lado.append(...poses); perro.append(lado); caja.append(perro);

  const opciones = { duration: total * 1000, iterations: Infinity };
  perro.animate(marcas.map((m) => ({ offset: m.t / total, transform: `translate3d(${(m.x + mx).toFixed(1)}px, ${(m.y + my).toFixed(1)}px, 0) scale(${tamano(m.y).toFixed(2)})` })), opciones);
  // Para dónde mira: se da vuelta al empezar cada tramo
  let mira = 1; const giros = [{ offset: 0, transform: "scaleX(1)" }];
  for (const m of marcas) if (m.mira && m.mira !== mira) { const o = Math.max(0, m.t / total - 0.0005); giros.push({ offset: Math.max(giros.at(-1).offset, o - 0.003), transform: `scaleX(${mira})` }, { offset: Math.max(giros.at(-1).offset, o), transform: `scaleX(${m.mira})` }); mira = m.mira; }
  giros.push({ offset: 1, transform: `scaleX(${mira})` });
  for (let i = 1; i < giros.length; i++) giros[i].offset = Math.max(giros[i].offset, giros[i - 1].offset); // siempre hacia adelante
  lado.animate(giros, opciones);
  // Qué pose se ve en cada momento
  poses.forEach((nodo, i) => { const nombre = ["corre", "sentado", "echado"][i];
    nodo.animate(marcas.map((m) => ({ offset: m.t / total, opacity: m.pose === nombre ? 1 : 0 })), opciones); });
}
