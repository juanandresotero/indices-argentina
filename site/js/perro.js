/* El perrito del inicio: recorre todo el paisaje con un paseo largo y tranquilo, y vuelve a empezar.
   Camina entre la gente del camino, da vueltas alrededor del chanchito, duerme en la puerta del almacén, sube a la loma,
   juega un rato persiguiendo una mariposa, se sienta a mirar el futuro, baja por las casas, saluda al gato y se va.

   Profundidad: cada objeto del paisaje anota a qué altura está parado (d.tapas, ver paisaje.js). Si el perrito está más
   arriba (más lejos) que la base de un objeto, pasa por DETRÁS: se le pone encima una copia de ese objeto.

   Todo va en capas aparte que solo se mueven o aparecen: no obliga a redibujar el paisaje, así que es liviano. */
import { el } from "./util.js";

const PASO = 17, TROTE = 32, CARRERA = 58; // velocidades, en puntos del dibujo por segundo
const ANCHOS_CASA = [38, 46, 34, 42, 36]; // los mismos modelos de casa que usa el paisaje

/** Por dónde pasa. Devuelve { perro, mariposa }: listas de paradas { x, y, vel, quieto, pose, salto }. */
function recorrido(L, d) {
  const W = L.W, camino = (x) => L.camino[0] - x * L.camino[1], [g0, paso] = L.gente;
  const cresta = d.cresta || [], [hx, hy] = d.hoy || [W * 0.8, L.colina[1]];
  const loma = (x) => { // altura de la loma del pulso en x
    if (!cresta.length || x >= hx) return hy;
    const i = cresta.findIndex((p) => p[0] >= x); if (i <= 0) return cresta[0][1];
    const [a, b] = [cresta[i - 1], cresta[i]]; return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  };
  const r = [{ x: -34, y: camino(-34) + 10 }], vuelo = [];
  const ir = (x, y, vel = TROTE, quieto = 0, pose = "sentado", salto = false) => r.push({ x, y, vel, quieto, pose, salto });
  const vueltas = (cx, cy, rx, ry, cuantas, vel = TROTE, desde = Math.PI) => { for (let i = 1; i <= cuantas * 8; i++) { const a = desde + (i * Math.PI) / 4; ir(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, vel); } };

  // 1. Entra por el camino y pasa caminando entre la gente: por detrás de uno, por delante del siguiente
  for (let i = 0; i < 10; i++) { const x = g0 + i * paso + paso / 2; ir(x, camino(x) + (i % 2 ? 13 : 1), PASO); }
  // 2. Trota hasta el chanchito y le da dos vueltas (por detrás y por delante)
  const [bx, by] = L.balanza, base = by + 52;
  ir(bx - 46, base + 5); vueltas(bx, base - 1, 46, 12, 2);
  // 3. Se echa a dormir en la puerta del almacén
  const [ax, agy, aesc = 1] = L.almacen;
  ir(ax + 39.5 * aesc, agy + 7, PASO, 4, "echado");
  // 4. Sube a la loma y la camina hasta el cartel del balance
  ir(W * 0.08, loma(W * 0.08) + 14, TROTE);
  ir(L.cartel - 16, loma(L.cartel - 16) + 4, PASO, 1.6);
  // 5. A jugar: aparece una mariposa y la persigue por la zona de arriba (corre, salta, hace reverencias, gira)
  const juego = [[0.3, 10, false], [0.48, 34, true], [0.66, 12, false], [0.8, 30, true], [0.6, 40, false], [0.42, 16, true], [0.26, 36, false], [0.4, 22, true], [0.55, 30, false]];
  const desdeJuego = r.length;
  for (const [f, hondo, salto] of juego) ir(W * f, loma(W * f) + hondo, CARRERA, 0, "sentado", salto);
  const [jx, jy] = [r.at(-1).x, r.at(-1).y];
  ir(jx + 6, jy, PASO, 1.4, "juega");           // reverencia de juego
  vueltas(jx + 6, jy, 9, 3.5, 2, TROTE * 1.5);   // se persigue la cola
  ir(jx + 6, jy, PASO, 1.2, "juega");
  ir(jx + 10, jy + 2, PASO, 3, "echado");        // y se tira un rato, contento
  const hastaJuego = r.length;
  // 6. Camina por arriba de la loma (pasa por detrás de los árboles) y se sienta a mirar el futuro
  ir(L.arboles[0] - 22, loma(L.arboles[0] - 22) + 1, PASO);
  ir(hx - 12, hy + 1, PASO, 3);
  // 7. Baja a las casas: se asoma a cada puerta y rodea alguna por atrás
  const casas = L.casas.map(([x, b, e], i) => ({ puerta: [x + (ANCHOS_CASA[i % ANCHOS_CASA.length] * e) / 2, b + 6], atras: [x + (ANCHOS_CASA[i % ANCHOS_CASA.length] * e) / 2, b - 7] }));
  casas.forEach((c, i) => { if (i % 2) ir(c.atras[0], c.atras[1], TROTE); ir(c.puerta[0], c.puerta[1], TROTE, 1); });
  // 8. Va a saludar al gato (si entra en la pantalla) y le da una vuelta y media
  const gx = g0 + 10 * paso + 110, gy = camino(gx) + 4;
  if (gx < W - 20) { ir(gx - 24, gy + 4, TROTE, 2.4); vueltas(gx, gy - 1, 24, 7, 1.5, PASO * 1.4); ir(gx - 24, gy + 4, PASO, 1.4); }
  // 9. Terminado el paseo, se va a dormir junto al dato que mejor viene (d.favorito, lo calcula el inicio).
  //    Si ese dato está en el cielo (el riesgo país o la nota), se sienta arriba de la loma a mirarlo.
  const enLoma = (x) => { const xx = Math.max(18, Math.min(hx - 16, x)); return [xx, loma(xx) + 2, "arriba"]; };
  const cartelSalario = Math.min(L.rotCasas[0], W - 128) + 42;
  const camas = {
    inflacion_mensual: [ax + 39.5 * aesc, agy + 7, "echado"],                 // en la puerta del almacén
    resultado_financiero: [bx + 46, base + 6, "echado"],                      // al lado del chanchito
    salario_real: [cartelSalario, L.rotCasas[1] + 46, "echado"],              // al pie del cartel
    emae: [L.arboles[0] + 12, loma(L.arboles[0] + 12) + 7, "echado"],         // a la sombra de los árboles
    pobreza: [g0 + 4.5 * paso, camino(g0 + 4.5 * paso) + 15, "echado"],       // entre la gente
    riesgo_pais: enLoma(L.nube[0]),                                           // mirando la nube
    nota: enLoma(Math.abs(L.sol[0] - L.cartel) < 30 ? L.cartel - 30 : L.sol[0]), // mirando el sol (sin pisar el cartel del balance)
  };
  const [fx, fy, comoDuerme] = camas[d.favorito] || camas.inflacion_mensual;
  ir(fx, fy, PASO, 26, comoDuerme);
  // 10. Se despierta y se va caminando por el camino
  ir(W * 0.6, camino(W * 0.6) + 12, PASO);
  ir(W + 40, camino(W + 40) + 10, TROTE);
  return { perro: r, desdeJuego, hastaJuego };
}

const NOMBRES = ["anda", "sentado", "echado", "juega", "arriba"]; // las poses
const PELO = "#f7f3ea", MANCHA = "#8a5a36", BORDE = "#3a2a1c", COLLAR = "#d8483b", LENGUA = "#f08aa0";
const cola = (x, y) => `<div class="perro-cola" style="left:${x + 16 - 7}px;top:${y + 18 - 9}px"><svg viewBox="0 0 8 10"><path d="M7 9 q-5.500 -1.500 -5 -8" stroke="${BORDE}" stroke-width="3.400" fill="none" stroke-linecap="round"/><path d="M7 9 q-5.500 -1.500 -5 -8" stroke="${PELO}" stroke-width="2.200" fill="none" stroke-linecap="round"/></svg></div>`;
const cabeza = (x, y) => `<path d="M${x - 2.600} ${y - 2.800} q-2.600 2.600 -.6 5.400 q2.200 -.6 2.400 -3.800 z" fill="${MANCHA}" stroke="${BORDE}" stroke-width=".5"/>
  <ellipse cx="${x}" cy="${y}" rx="4.300" ry="3.600" fill="${PELO}" stroke="${BORDE}" stroke-width=".8"/><path d="M${x + 1} ${y - 3.400} q3 -.4 3.200 2 q-2 .2 -3.200 -2 z" fill="${MANCHA}"/>
  <circle cx="${x + 1.700}" cy="${y - .7}" r=".85" fill="${BORDE}"/><circle cx="${x + 4.200}" cy="${y + .5}" r="1" fill="${BORDE}"/>
  <path d="M${x + 1.600} ${y + 2.200} q1.200 3 2.400 .2 z" fill="${LENGUA}" stroke="${BORDE}" stroke-width=".3"/>`;
const svg = (adentro) => `<svg viewBox="-16 -18 32 20">${adentro}</svg>`;
const patas = (clase, p) => `<path class="${clase}" d="${p}" stroke="${BORDE}" stroke-width="1.800" stroke-linecap="round" fill="none"/>`;
const capaPatas = (clase, p) => `<div class="perro-patas ${clase}">${svg(patas("", p))}</div>`; // capa aparte: las dos se alternan

function dibujo(pose) {
  if (pose === "echado") return cola(-11, -2) + svg(`<ellipse cx="0" cy="-.5" rx="13" ry="2.400" fill="#000" opacity=".16"/>
    <path d="M-11 -1.500 q0 -7 9 -7 q8 0 9.500 5 l1.500 2 z" fill="${PELO}" stroke="${BORDE}" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="-3" cy="-5.500" rx="4" ry="2.300" fill="${MANCHA}"/>
    <path d="M5 -1.200 h7" stroke="${PELO}" stroke-width="2.400" stroke-linecap="round"/><path d="M6.500 -6.500 l1.200 4" stroke="${COLLAR}" stroke-width="1.500" stroke-linecap="round"/>
    <ellipse cx="10.500" cy="-3.600" rx="4.300" ry="3.200" fill="${PELO}" stroke="${BORDE}" stroke-width=".8"/><path d="M8 -6 q-2 2.400 -.4 4.600 q2 -.8 2 -3.600 z" fill="${MANCHA}"/>
    <path d="M11 -4 q1 .9 2 0" stroke="${BORDE}" stroke-width=".6" fill="none"/><circle cx="14.600" cy="-3" r=".9" fill="${BORDE}"/>
    <text x="13" y="-9" font-size="5" font-weight="800" fill="${BORDE}" opacity=".7">z</text><text x="16.500" y="-12.500" font-size="3.600" font-weight="800" fill="${BORDE}" opacity=".5">z</text>`);
  if (pose === "sentado") return cola(-7, -1) + svg(`<ellipse cx="0" cy=".4" rx="9" ry="2.200" fill="#000" opacity=".16"/>
    <path d="M-6.500 0 q-2 -9 3 -12 q5.500 -1 6.500 4 l1 8 z" fill="${PELO}" stroke="${BORDE}" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="-2" cy="-5" rx="3" ry="3.400" fill="${MANCHA}"/>
    <path d="M2.500 -5 v5" stroke="${BORDE}" stroke-width="1.800" stroke-linecap="round"/><path d="M-.5 -11.500 l4.500 1.500" stroke="${COLLAR}" stroke-width="1.600" stroke-linecap="round"/>${cabeza(4.500, -13.500)}`);
  if (pose === "arriba") return cola(-7, -1) + svg(`<ellipse cx="0" cy=".4" rx="9" ry="2.200" fill="#000" opacity=".16"/>
    <path d="M-6.500 0 q-2 -9 3 -12 q5.500 -1 6.500 4 l1 8 z" fill="${PELO}" stroke="${BORDE}" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="-2" cy="-5" rx="3" ry="3.400" fill="${MANCHA}"/>
    <path d="M2.500 -5 v5" stroke="${BORDE}" stroke-width="1.800" stroke-linecap="round"/><path d="M-.5 -11.500 l4.500 1.500" stroke="${COLLAR}" stroke-width="1.600" stroke-linecap="round"/>
    <g transform="rotate(-42 1.500 -11.500)">${cabeza(4.500, -13.500)}</g>`); // sentado, con la cabeza levantada mirando el cielo
  if (pose === "juega") return cola(-8.500, -11) + svg(`<ellipse cx="1" cy=".6" rx="12" ry="2.200" fill="#000" opacity=".16"/>
    ${patas("", "M-7.500 -6 l-.5 6.500 M-4.500 -6 l.5 6.500 M4 -3.500 l8 3 M6 -2.500 l7.500 3")}
    <ellipse cx="-1" cy="-6.800" rx="9" ry="4.100" fill="${PELO}" stroke="${BORDE}" stroke-width=".8" transform="rotate(17 -1 -6.800)"/><ellipse cx="-3.500" cy="-8.500" rx="4" ry="2.500" fill="${MANCHA}" transform="rotate(17 -3.500 -8.500)"/>
    <path d="M5.500 -6.500 l2 3.500" stroke="${COLLAR}" stroke-width="1.600" stroke-linecap="round"/>${cabeza(10.500, -5)}`);
  return cola(-9, -8) + svg(`<ellipse cx="0" cy="1" rx="11" ry="2.200" fill="#000" opacity=".16"/>`)
    + capaPatas("pata-a", "M-7 -4 l-3 4.500 M-4 -4 l1.500 4.500 M5 -4 l-1.500 4.500 M8 -4 l3.500 4.500") + capaPatas("pata-b", "M-7 -4 l1.500 4.500 M-4 -4 l-2.500 4.500 M5 -4 l2.500 4.500 M8 -4 l-.5 4.500")
    + svg(`<ellipse cx="0" cy="-7" rx="9" ry="4.200" fill="${PELO}" stroke="${BORDE}" stroke-width=".8"/><ellipse cx="-2" cy="-8" rx="4.200" ry="2.600" fill="${MANCHA}"/>
    <path d="M6.500 -10.500 l1.500 4.500" stroke="${COLLAR}" stroke-width="1.600" stroke-linecap="round"/>${cabeza(10.500, -10.500)}`);
}

/** Pasa las paradas a marcas de tiempo: { t, x, y, pose, mira, salto }. */
function cronometrar(paradas) {
  const marcas = []; let t = 0;
  paradas.forEach((p, i) => {
    if (i) { const a = paradas[i - 1]; t += Math.hypot(p.x - a.x, p.y - a.y) / (p.vel || TROTE); }
    marcas.push({ t, x: p.x, y: p.y, pose: "anda", mira: i ? Math.sign(p.x - paradas[i - 1].x) || 0 : 1, salto: p.salto });
    if (p.quieto) { marcas.push({ t: t + 0.15, x: p.x, y: p.y, pose: p.pose }); t += p.quieto; marcas.push({ t: t - 0.15, x: p.x, y: p.y, pose: p.pose }); marcas.push({ t, x: p.x, y: p.y, pose: "anda" }); }
  });
  return { marcas, total: t };
}

/** Dónde está el perrito en el segundo t. */
function lugarEn(marcas, t) {
  let i = 1; while (i < marcas.length - 1 && marcas[i].t < t) i++;
  const a = marcas[i - 1], b = marcas[i], f = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
  return [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f];
}

/** Copias de los objetos que el perrito puede tener por delante. Devuelve [{ base, nodo }]: el reloj las muestra
    solo mientras el perrito está más lejos que cada una (ver soltarPerro). */
function ponerTapas(caja, d, [mx, my], marcas, total) {
  const principal = caja.querySelector("svg"); if (!principal || !d.tapas?.length) return [];
  let masLejos = Infinity; for (let t = 0; t <= total; t += 0.1) masLejos = Math.min(masLejos, lugarEn(marcas, t)[1]);
  const medidor = document.createElementNS("http://www.w3.org/2000/svg", "g"); principal.append(medidor);
  const capa = el("div", { class: "perro-tapas", "aria-hidden": "true" }), lista = [];
  for (const tapa of [...d.tapas].sort((a, b) => a.base - b.base)) { // de lejos a cerca: las de adelante quedan arriba
    if (masLejos >= tapa.base - 1.5) continue; // nunca pasa por detrás de este
    // la copia, sin sombras ni partes que se mueven (la sombra duplicada se vería más oscura)
    const limpio = tapa.svg.replace(/<(?:ellipse|rect|circle|path)[^>]*\sopacity="[^"]*"[^>]*\/>/g, "").replace(/<[a-z]+[^>]*class="p-cola"[^>]*\/>/g, "");
    medidor.innerHTML = limpio;
    const caja0 = medidor.getBBox(); if (!caja0.width || !caja0.height) continue;
    const m = 2, nodo = el("div", { class: "perro-tapa" });
    nodo.hidden = true;
    nodo.style.cssText = `left:${(caja0.x - m + mx).toFixed(1)}px;top:${(caja0.y - m + my).toFixed(1)}px;width:${(caja0.width + 2 * m).toFixed(1)}px;height:${(caja0.height + 2 * m).toFixed(1)}px`;
    nodo.innerHTML = `<svg class="${principal.getAttribute("class") || ""}" viewBox="${(caja0.x - m).toFixed(1)} ${(caja0.y - m).toFixed(1)} ${(caja0.width + 2 * m).toFixed(1)} ${(caja0.height + 2 * m).toFixed(1)}">${limpio}</svg>`;
    capa.append(nodo); lista.push({ base: tapa.base, nodo });
  }
  medidor.remove();
  caja.append(capa);
  return lista;
}

/** Suelta al perrito sobre el paisaje del inicio. `margen` = [mx, myArriba] del dibujo (donde empieza el 0,0). */
export function soltarPerro(caja, L, margen, d = {}) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { perro: paradas, desdeJuego, hastaJuego } = recorrido(L, d), [mx, my] = margen;
  const { marcas, total } = cronometrar(paradas), opciones = { duration: total * 1000, iterations: Infinity };
  const lejos = L.colina[1], cerca = L.H;
  const tamano = (y) => 0.7 + 0.42 * Math.max(0, Math.min(1, (y - lejos) / (cerca - lejos))); // más chico cuanto más lejos
  const lugar = (x, y, extra = "") => `translate3d(${(x + mx).toFixed(1)}px, ${(y + my).toFixed(1)}px, 0)${extra}`;

  const poses = NOMBRES.map((p) => { const n = el("div", { class: `perro-pose perro-${p}` }); n.innerHTML = dibujo(p); return n; });
  const lado = el("div", { class: "perro-lado" }, poses), salto = el("div", { class: "perro-salto" }, lado);
  const perro = el("div", { class: "perro-paseador", "aria-hidden": "true" }, salto);
  caja.append(perro);

  const paseo = perro.animate(marcas.map((m) => ({ offset: m.t / total, transform: lugar(m.x, m.y, ` scale(${tamano(m.y).toFixed(2)})`) })), opciones);
  // Saltitos mientras juega
  const brincos = [{ offset: 0, transform: "translateY(0)" }];
  for (const m of marcas) if (m.salto) { const o = m.t / total, ancho = 0.32 / total;
    brincos.push({ offset: Math.max(brincos.at(-1).offset, o - ancho), transform: "translateY(0)", easing: "ease-out" }, { offset: Math.max(brincos.at(-1).offset, o), transform: "translateY(-9px)", easing: "ease-in" }, { offset: Math.min(1, o + ancho), transform: "translateY(0)" }); }
  brincos.push({ offset: 1, transform: "translateY(0)" });
  for (let i = 1; i < brincos.length; i++) brincos[i].offset = Math.max(brincos[i].offset, brincos[i - 1].offset);
  salto.animate(brincos, opciones);
  // La mariposa: aparece cuando empieza el juego, va un poco adelante del perrito y al final se va volando
  const t0 = marcas.find((m) => m.x === paradas[desdeJuego].x && m.y === paradas[desdeJuego].y)?.t ?? 0;
  const finJuego = paradas[hastaJuego - 1], t1 = marcas.filter((m) => m.x === finJuego.x && m.y === finJuego.y).at(-1)?.t ?? t0 + 10;
  const mariposa = el("div", { class: "mariposa", "aria-hidden": "true" }, el("i"));
  mariposa.firstChild.innerHTML = `<svg viewBox="-5 -4 10 8"><path d="M0 0 q-5 -5 -4.500 -.5 q-.5 3.500 4.500 .5 q5 3 4.500 -.5 q.5 -4.500 -4.500 .5 z" fill="#f2c94c" stroke="#8a5a36" stroke-width=".5"/><path d="M0 -1.500 v3.500" stroke="#3a2a1c" stroke-width=".8"/></svg>`;
  caja.append(mariposa);
  const vuelo = [{ offset: 0, opacity: 0, transform: lugar(paradas[desdeJuego].x + 30, paradas[desdeJuego].y - 40) }];
  const paso = 0.4; let n = 0;
  for (let t = t0 - 1.2; t <= t1; t += paso, n++) { const [x, y] = lugarEn(marcas, Math.min(t1, t + 0.7)); // va 0,7 s adelante
    vuelo.push({ offset: Math.max(0, t) / total, opacity: 1, transform: lugar(x + (n % 2 ? 9 : -5), y - 17 - (n % 3) * 5) }); }
  const [fx, fy] = lugarEn(marcas, t1);
  vuelo.push({ offset: Math.min(1, (t1 + 2.5) / total), opacity: 0, transform: lugar(fx + 60, fy - 120) }, { offset: 1, opacity: 0, transform: lugar(fx + 60, fy - 120) });
  vuelo[1].opacity = 0;
  for (let i = 1; i < vuelo.length; i++) vuelo[i].offset = Math.max(vuelo[i].offset, vuelo[i - 1].offset);
  mariposa.animate(vuelo, opciones);

  // El reloj del perrito: diez veces por segundo decide qué pose se ve, para dónde mira y qué objetos lo tapan.
  // (Animar cada una de esas cosas por separado le costaba al teléfono; así es casi gratis.)
  const tapas = ponerTapas(caja, d, margen, marcas, total);
  let poseActual = null, miraActual = 1, indice = 1;
  const reloj = setInterval(() => {
    if (!perro.isConnected) return clearInterval(reloj);
    const t = ((paseo.currentTime || 0) / 1000) % total;
    if (marcas[indice - 1].t > t) indice = 1;
    while (indice < marcas.length - 1 && marcas[indice].t < t) indice++;
    const a = marcas[indice - 1], b = marcas[indice], f = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
    const y = a.y + (b.y - a.y) * f, pose = a.pose === b.pose ? a.pose : "anda";
    if (pose !== poseActual) { poseActual = pose; poses.forEach((n, i) => { n.hidden = NOMBRES[i] !== pose; }); }
    if (b.mira && b.mira !== miraActual && pose === "anda") { miraActual = b.mira; lado.style.transform = `scaleX(${miraActual})`; }
    for (const tapa of tapas) { const oculta = !(y < tapa.base - 1.5); if (tapa.nodo.hidden !== oculta) tapa.nodo.hidden = oculta; }
  }, 100);
}
