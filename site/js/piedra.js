/* La piedra de "El país por áreas": una roca filosa incrustada en el borde de la ventana del valle.
   Cerrada, solo asoma la roca abajo a la derecha (lo demás queda bajo el borde de la pantalla).
   Al levantarla, la ventana sube pegada a ella: debajo de la roca viene una cornisa de piedra
   (con el título y las placas Lista / Destacados / Buscar) y, debajo, el valle.
   Se dibuja una vez a 1600 px de ancho alineada a la derecha: la roca siempre queda en la esquina. */

export const ANCHO = 1600, ALTO = 240, ASOMA = 60; // ASOMA: cuánto se ve de la roca con la ventana cerrada
const CORNISA = 74; // a qué altura empieza la cornisa (queda escondida bajo el borde cuando está cerrada)
const BASE = 216; // donde empieza el borde de abajo (irregular)
const f1 = (n) => n.toFixed(1);
const azar = (semilla) => () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280;
const pts = (lista) => lista.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L");

/** Versión de noche de un dibujo: se oscurece cada color del propio dibujo (sin filtros, que al teléfono le cuestan). */
function oscurecer(svg, k) {
  const tono = (h) => { const n = h.length === 3 ? [...h].map((c) => parseInt(c + c, 16)) : [0, 2, 4].map((q) => parseInt(h.slice(q, q + 2), 16));
    return "#" + n.map((v, q) => Math.round(v * (q === 2 ? Math.min(1, k * 1.08) : k)).toString(16).padStart(2, "0")).join(""); };
  return svg.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (_, h) => tono(h));
}

let hecha = null;
export function piedraSVG() {
  if (hecha) return hecha;
  const r = azar(23), entre = (a, b) => a + (b - a) * r();
  const tonos = ["#b9b3a6", "#a49e92", "#8f897e", "#7a756b", "#655f57", "#514c45"];

  // Cornisa: borde de arriba en bloques angulosos
  const cornisa = [];
  for (let x = -30; x < 1430; x += entre(34, 70)) cornisa.push([x, CORNISA + entre(3, 14)]);
  // La roca de la esquina: picos filosos
  const roca = [[1420, CORNISA + 8], [1430, 52], [1446, 40], [1456, 47], [1470, 18], [1484, 27], [1497, 5], [1510, 13], [1523, 2], [1538, 21], [1553, 12], [1568, 34], [1582, 40], [1596, 64], [1630, 70]];
  const arriba = [...cornisa, ...roca];
  // Borde de abajo: dientes que cuelgan
  const abajo = [];
  for (let x = 1640; x > -40; x -= entre(24, 52)) abajo.push([x, BASE + entre(-3, 6)], [x - entre(8, 18), BASE + entre(10, 22)]);
  const cuerpo = `M${pts(arriba)} L1640 ${BASE} L${pts(abajo)} L-40 ${BASE} Z`;

  let caras = "";
  // Caras de la cornisa: planos de arriba claros y bloques que bajan, con sombra a la derecha
  for (let i = 0; i < cornisa.length - 1; i++) {
    const [x0, y0] = cornisa[i], [x1, y1] = cornisa[i + 1], fondo = entre(BASE - 54, BASE - 18);
    caras += `<path d="M${pts([[x0, y0], [x1, y1], [x1 - entre(4, 12), y1 + entre(18, 30)], [x0 + entre(2, 10), y0 + entre(16, 26)]])} Z" fill="${tonos[i % 2]}"/>`;
    caras += `<path d="M${pts([[x0 + entre(2, 10), y0 + 20], [x1 - 8, y1 + 22], [x1 - entre(0, 10), fondo], [x0 + entre(0, 8), fondo + entre(-8, 8)]])} Z" fill="${tonos[2 + (i % 3)]}"/>`;
    caras += `<path d="M${pts([[x1 - 8, y1 + 20], [x1, y1], [x1 + 4, fondo + 10], [x1 - 6, fondo]])} Z" fill="${tonos[5]}" opacity=".7"/>`;
  }
  // Caras de la roca: lajas verticales separadas por fisuras que bajan desde cada muesca (antes todas las caras iban a
  // un mismo centro y se veían como los rayos de una rueda). Cada laja tiene su cara de luz (la luz viene de la
  // izquierda) y su cara de sombra, y una fractura de costado la parte en bloques.
  const pie = BASE - 18, fisura = ([x, y]) => [[x, y], [x + entre(-10, 10), y + (pie - y) * entre(0.35, 0.55)], [x + entre(-16, 16), pie]];
  const muescas = [0];
  for (let i = 1; i < roca.length - 1; i++) if (roca[i][1] > roca[i - 1][1] && roca[i][1] > roca[i + 1][1]) muescas.push(i);
  muescas.push(roca.length - 1);
  const fisuras = muescas.map((i) => fisura(roca[i]));
  for (let k = 0; k < muescas.length - 1; k++) {
    const desde = muescas[k], hasta = muescas[k + 1], borde = roca.slice(desde, hasta + 1), izq = fisuras[k], der = fisuras[k + 1];
    const tono = Math.min(3, Math.floor((k / Math.max(1, muescas.length - 2)) * 3.2));
    const laja = [...borde, der[1], der[2], izq[2], izq[1]];
    caras += `<path d="M${pts(laja)} Z" fill="${tonos[Math.min(5, tono + 2)]}"/>`;
    // la cara de luz: desde la fisura de la izquierda hasta el pico, y una arista que baja quebrada
    const iPico = borde.reduce((m, q, j) => (q[1] < borde[m][1] ? j : m), 0), [cx, cy] = borde[iPico];
    const arista = [[cx + entre(2, 8), cy + (pie - cy) * entre(0.25, 0.4)], [cx + entre(-4, 12), cy + (pie - cy) * entre(0.6, 0.75)], [cx + entre(0, 16), pie]];
    caras += `<path d="M${pts([...borde.slice(0, iPico + 1), ...arista, izq[2], izq[1]])} Z" fill="${tonos[tono]}"/>`;
    // filo de luz en la arista de arriba
    caras += `<path d="M${pts(borde.slice(0, iPico + 1))}" stroke="#ece5d6" stroke-width="1.6" fill="none" opacity=".55" stroke-linejoin="round"/>`;
    // una fractura de costado: lo de abajo queda apenas más oscuro, con la línea en sombra y su filo de luz
    const yf = entre(pie - 70, pie - 34), fr = [[izq[1][0] + 2, yf], [(izq[1][0] + der[1][0]) / 2, yf + entre(-8, 6)], [der[1][0] - 2, yf + entre(-6, 8)]];
    caras += `<path d="M${pts([...fr, der[2], izq[2]])} Z" fill="#1e1a17" opacity=".12"/><path d="M${pts(fr)}" stroke="#1e1a17" stroke-width="1.8" fill="none" opacity=".55"/><path d="M${pts(fr)}" transform="translate(0 1.6)" stroke="#e3dccd" stroke-width=".8" fill="none" opacity=".35"/>`;
  }
  // las fisuras entre laja y laja, marcadas
  for (const f of fisuras.slice(1, -1)) caras += `<path d="M${pts(f)}" stroke="#1e1a17" stroke-width="2" fill="none" opacity=".6"/>`;
  caras += `<path d="M${pts([...fisuras.at(-1), [1630, pie], [1630, 70]])} Z" fill="${tonos[5]}"/>`;
  // Grietas profundas (oscuras, con filo de luz), rayado, pintitas y líquenes
  let marcas = "";
  for (let i = 0; i < 30; i++) {
    let x = entre(0, 1600), y = entre(CORNISA + 10, BASE - 50), g = `M${f1(x)} ${f1(y)}`;
    for (let j = 0, n = Math.round(entre(2, 4)); j < n; j++) { x += entre(-10, 10); y += entre(10, 20); g += ` L${f1(x)} ${f1(y)}`; }
    marcas += `<path d="${g}" stroke="#1e1a17" stroke-width="2.2" fill="none" stroke-linejoin="miter" opacity=".7"/><path d="${g}" transform="translate(1.6 .4)" stroke="#e3dccd" stroke-width=".9" fill="none" opacity=".4"/>`;
  }
  for (let i = 0; i < 160; i++) {
    const x = entre(0, 1600), y = entre(CORNISA + 20, BASE - 4), l = entre(4, 9);
    marcas += `<path d="M${f1(x)} ${f1(y)} l${f1(l * 0.6)} ${f1(-l)}" stroke="#2a2622" stroke-width="1" opacity="${f1(entre(0.15, 0.35))}"/>`;
  }
  for (let i = 0; i < 360; i++) marcas += `<circle cx="${f1(entre(0, 1600))}" cy="${f1(entre(4, BASE))}" r="${f1(entre(0.5, 1.5))}" fill="${r() < 0.4 ? "#eee7d8" : "#221e1b"}" opacity="${f1(entre(0.12, 0.3))}"/>`;
  for (let i = 0; i < 26; i++) { const x = entre(0, 1600), y = entre(CORNISA + 20, BASE - 18); marcas += [0, 1, 2].map(() => `<circle cx="${f1(x + entre(-6, 6))}" cy="${f1(y + entre(-4, 4))}" r="${f1(entre(1.5, 3.5))}" fill="#cfc98e" opacity=".3"/>`).join(""); }
  marcas += `<rect x="-40" y="${BASE - 48}" width="1700" height="72" fill="url(#pd-abajo)"/>`;

  // Musgo en matas irregulares metido en las grietas de arriba; pasto filoso; hebras y raíces que cuelgan
  const verdes = ["#365f28", "#46732f", "#588a3d", "#73a552"];
  const mata = (x, y, ancho) => {
    let m = "";
    for (let k = 0; k < ancho / 4; k++) {
      const cx = x + entre(-ancho / 2, ancho / 2), cy = y + entre(-2, 3), rr = entre(3, 7);
      m += `<path d="M${f1(cx - rr)} ${f1(cy)} q${f1(rr * 0.3)} ${f1(-rr * 1.2)} ${f1(rr)} ${f1(-rr * 0.7)} q${f1(rr * 0.8)} ${f1(-rr * 0.4)} ${f1(rr)} ${f1(rr * 0.7)} q${f1(-rr)} ${f1(rr * 0.6)} ${f1(-rr * 2)} 0z" fill="${verdes[Math.floor(r() * 3)]}"/>`;
    }
    return m + `<circle cx="${f1(x + entre(-ancho / 3, ancho / 3))}" cy="${f1(y - 4)}" r="${f1(entre(1, 2))}" fill="#a8d77a"/>`;
  };
  let musgo = "";
  for (const [x, y] of cornisa) if (r() < 0.75) musgo += mata(x + entre(-6, 6), y + 2, entre(16, 40));
  for (const i of [2, 4, 6, 9, 11]) musgo += mata(roca[i][0], roca[i][1] + 4, entre(10, 20));
  for (let i = 0; i < 22; i++) { const [x, y] = arriba[Math.floor(r() * arriba.length)]; musgo += `<path d="M${f1(x - 5)} ${f1(y + 2)} l2 -${f1(entre(8, 14))} l1.5 9 l2.5 -${f1(entre(10, 16))} l1 13 l2.5 -${f1(entre(7, 12))} l1 11 z" fill="${verdes[1 + Math.floor(r() * 3)]}"/>`; }
  for (let i = 0; i < 26; i++) { const [x, y] = arriba[Math.floor(r() * arriba.length)]; musgo += `<path d="M${f1(x + entre(-8, 8))} ${f1(y + 4)} q${f1(entre(-3, 3))} ${f1(entre(5, 9))} ${f1(entre(-2, 2))} ${f1(entre(10, 22))}" stroke="${verdes[1]}" stroke-width="${f1(entre(1.4, 2.4))}" fill="none" stroke-linecap="round"/>`; }
  for (let i = 0; i < 6; i++) { const [x, y] = cornisa[Math.floor(r() * cornisa.length)]; musgo += `<circle cx="${f1(x)}" cy="${f1(y - 3)}" r="1.9" fill="${r() < 0.5 ? "#f4f0e2" : "#f2c94c"}"/>`; }
  let cuelga = "";
  for (let i = 0; i < 50; i++) {
    const x = entre(0, 1600), y = BASE + entre(4, 12), largo = entre(8, 30), raiz = r() < 0.45;
    cuelga += `<path d="M${f1(x)} ${f1(y)} q${f1(entre(-4, 4))} ${f1(largo / 2)} ${f1(entre(-3, 3))} ${f1(largo)}" stroke="${raiz ? "#5e432b" : verdes[Math.floor(r() * 3)]}" stroke-width="${f1(raiz ? entre(1, 1.8) : entre(1.8, 3))}" fill="none" stroke-linecap="round"/>`;
  }

  hecha = `<svg class="roca-solapa" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
    <defs>
      <linearGradient id="pd-abajo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1815" stop-opacity="0"/><stop offset="1" stop-color="#1b1815" stop-opacity=".45"/></linearGradient>
      <clipPath id="pd-recorte"><path d="${cuerpo}"/></clipPath>
    </defs>
    ${cuelga}
    <path d="${cuerpo}" fill="${tonos[3]}"/>
    <g clip-path="url(#pd-recorte)">${caras}${marcas}</g>
    <path d="${cuerpo}" fill="none" stroke="#1d1916" stroke-width="2.8" stroke-linejoin="miter" stroke-miterlimit="3"/>
    ${musgo}
  </svg>`;
  return hecha;
}

/** La roca como imagen (una sola pieza, no mil): el teléfono la dibuja una vez y después solo la desliza. */
const comoImagen = {};
export const piedraImg = (noche = false) => (comoImagen[noche] ??= `<img class="roca-solapa" alt="" draggable="false" src="data:image/svg+xml,${encodeURIComponent((noche ? oscurecer(piedraSVG(), 0.6) : piedraSVG()).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}">`);

/** Cambia la roca (un dibujo de más de mil trazos) por una foto suya del ancho de la pantalla:
    mover una foto no le cuesta nada al teléfono; redibujar mil trazos mientras la solapa sube, sí. */
const fotos = {};
export async function rocaComoFoto(img, noche = false) {
  try {
    const ancho = Math.ceil(img.clientWidth || innerWidth), escala = Math.min(window.devicePixelRatio || 1, 3);
    if (!ancho || ancho >= ANCHO) return; // en pantallas muy anchas queda el dibujo
    fotos[`${noche}-${ancho}-${escala}`] ??= (async () => {
      const dibujo = (noche ? oscurecer(piedraSVG(), 0.6) : piedraSVG()).replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" `);
      const fuente = new Image();
      fuente.src = "data:image/svg+xml," + encodeURIComponent(dibujo);
      await fuente.decode();
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.round(ancho * escala); lienzo.height = Math.round(ALTO * escala);
      lienzo.getContext("2d").drawImage(fuente, ANCHO - ancho, 0, ancho, ALTO, 0, 0, lienzo.width, lienzo.height);
      const foto = await new Promise((ok) => lienzo.toBlob(ok, "image/png"));
      return foto ? URL.createObjectURL(foto) : null;
    })();
    const url = await fotos[`${noche}-${ancho}-${escala}`];
    if (url && img.isConnected) img.src = url;
  } catch { /* si algo falla, queda el dibujo, que también anda */ }
}

/** La piedra donde está tallada la rueda del plazo (abajo a la izquierda): una laja con musgo, clavada en la tierra.
    El cuerpo sigue hacia abajo todo lo que haga falta (hasta el borde real de la pantalla, por debajo de la barra del teléfono)
    y la tierra con pasto se dibuja aparte, pegada al borde de abajo: así siempre queda apoyada. */
export function piedraRuedaSVG(noche = false) {
  const t = ["#b9b3a6", "#a49e92", "#8f897e", "#655f57"], v = ["#46732f", "#588a3d", "#73a552"];
  const cara = (p, color) => `<path d="M${pts(p)} Z" fill="${color}"/>`;
  const F = 140; // fondo del dibujo: bastante más abajo de lo que se ve
  const silueta = [[4, F], [2, 44], [10, 24], [28, 12], [58, 7], [96, 5], [126, 9], [143, 20], [150, 40], [148, F]];
  const mata = (x, y, n) => Array.from({ length: n }, (_, i) => `<circle cx="${x + i * 5}" cy="${y + (i % 2) * 2}" r="${4 - (i % 2)}" fill="${v[i % 3]}"/>`).join("");
  const piedra = `<svg class="rr-piedra" viewBox="0 0 152 ${F}" aria-hidden="true">
    ${cara([[10, 24], [28, 12], [58, 7], [96, 5], [126, 9], [118, 20], [24, 22]], t[0])}${cara([[2, 44], [10, 24], [24, 22], [16, F], [4, F]], t[1])}
    ${cara([[24, 22], [118, 20], [130, F], [16, F]], t[2])}${cara([[118, 20], [126, 9], [143, 20], [150, 40], [148, F], [130, F]], t[3])}
    <path d="M132 24 l-4 12 l6 9 l-3 12 l4 14 M8 40 l5 9 l-3 10 l3 12 M60 72 l6 8 l-3 9" stroke="#1e1a17" stroke-width="1.6" fill="none" opacity=".6"/>
    <path d="M${pts(silueta)}" fill="none" stroke="#1d1916" stroke-width="2.4" stroke-linejoin="miter"/>
    ${mata(24, 13, 4)}${mata(84, 5, 5)}${mata(128, 12, 3)}
    <path d="M40 9 q-2 6 0 11 M100 6 q2 5 0 9 M136 16 q3 6 1 12" stroke="${v[0]}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="62" cy="5" r="1.8" fill="#f4f0e2"/><circle cx="112" cy="5" r="1.6" fill="#f2c94c"/>
  </svg>`;
  const tierra = `<svg class="rr-tierra" viewBox="0 0 160 16" aria-hidden="true">
    <path d="M0 16 C6 7 20 8 36 9 C62 5 98 10 124 6 C142 5 154 8 160 16 Z" fill="#6b4f35"/>
    <path d="M0 16 C6 8.500 20 9.500 36 10.500 C62 6.500 98 11.500 124 7.500 C142 6.500 154 9.500 160 16" stroke="#4a3624" stroke-width="1.2" fill="none"/>
    ${[8, 30, 58, 92, 122, 148].map((x, i) => `<path d="M${x - 4} ${11 + (i % 2)} l2 -${6 + (i % 3) * 2} l1.5 5 l2 -${8 + (i % 2) * 2} l1.5 8 l2 -5 l1 6 z" fill="${v[i % 3]}"/>`).join("")}
    <ellipse cx="46" cy="13" rx="3" ry="1.8" fill="#9a958b" stroke="#3a3631" stroke-width=".5"/><ellipse cx="110" cy="12.500" rx="2.400" ry="1.500" fill="#8f8a80" stroke="#3a3631" stroke-width=".5"/>
  </svg>`;
  return noche ? oscurecer(piedra, 0.6) + oscurecer(tierra, 0.6) : piedra + tierra;
}

/** Una laja: placa de piedra clara, tallada a mano, donde van grabados el título y los accesos.
    Hay 4 dibujos distintos (variante 0 a 3). Se estira a lo ancho sin que se le deformen los trazos. */
export function lajaSVG(variante = 0, noche = false) {
  const formas = [
    [[3, 7], [36, 2], [118, 4], [196, 2], [199, 28], [195, 45], [112, 47], [32, 44], [5, 46], [1, 24]],
    [[2, 4], [70, 3], [150, 1], [197, 6], [199, 40], [160, 46], [60, 44], [5, 46], [1, 20]],
    [[4, 3], [100, 2], [195, 5], [198, 24], [196, 44], [120, 46], [40, 45], [2, 41], [1, 18]],
    [[2, 6], [54, 2], [140, 5], [198, 2], [199, 22], [196, 46], [90, 44], [28, 47], [3, 43]],
  ];
  const f = formas[variante % formas.length], cx = 100, cy = 24;
  const adentro = (k) => f.map(([x, y]) => [cx + (x - cx) * (1 - k * 0.5), cy + (y - cy) * (1 - k * 2.2)]);
  const cara = adentro(0.09), nv = "vector-effect=\"non-scaling-stroke\"";
  // bisel: de arriba y a la izquierda da la luz; abajo y a la derecha, la sombra
  let bisel = "";
  for (let i = 0; i < f.length; i++) {
    const j = (i + 1) % f.length, mx = (f[i][0] + f[j][0]) / 2, my = (f[i][1] + f[j][1]) / 2;
    const luz = my < cy - 8 || mx < 20 ? "#f4efe3" : my > cy + 8 || mx > 180 ? "#8d867a" : "#b9b2a4";
    bisel += `<path d="M${pts([f[i], f[j], cara[j], cara[i]])} Z" fill="${luz}"/>`;
  }
  const grietas = [
    "M150 5 l-4 9 l5 7 l-3 8", "M30 44 l5 -9 l-4 -8", "M168 46 l-3 -10 l6 -6", "M60 3 l3 8 l-5 6",
  ][variante % 4];
  const verdes = ["#46732f", "#588a3d", "#73a552"];
  const musgo = [[8, 6], [176, 5], [20, 5], [164, 6]][variante % 4];
  const dibujo = `<svg class="laja" viewBox="0 0 200 48" preserveAspectRatio="none" aria-hidden="true">
    <path d="M${pts(f.map(([x, y]) => [x + 2, y + 4]))} Z" fill="#000" opacity=".35"/>
    <path d="M${pts(f)} Z" fill="#d6cfbf"/>${bisel}
    <path d="M${pts(cara)} Z" fill="#d9d2c3"/>
    <path d="${grietas}" stroke="#4a443c" stroke-width="1.3" fill="none" stroke-linejoin="miter" opacity=".65" ${nv}/>
    ${[[24, 14], [70, 36], [132, 12], [176, 34], [100, 40], [52, 10]].map(([x, y], i) => `<circle cx="${x + variante * 7}" cy="${y}" r="${i % 2 ? 0.9 : 1.3}" fill="${i % 2 ? "#ffffff" : "#6f685d"}" opacity=".45"/>`).join("")}
    <path d="M${pts(f)} Z" fill="none" stroke="#2a2520" stroke-width="2" stroke-linejoin="miter" ${nv}/>
    ${[0, 1, 2].map((i) => `<ellipse cx="${musgo[0] + i * 7}" cy="${musgo[1] - (i % 2) * 2}" rx="5" ry="${4 - (i % 2)}" fill="${verdes[i]}"/>`).join("")}
    <path d="M${musgo[0] + 4} ${musgo[1] + 2} q-1 5 1 9" stroke="${verdes[0]}" stroke-width="1.8" fill="none" stroke-linecap="round" ${nv}/>
  </svg>`;
  return noche ? oscurecer(dibujo, 0.78) : dibujo;
}
