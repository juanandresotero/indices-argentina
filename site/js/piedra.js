/* La piedra de "El país por áreas": una roca filosa incrustada en el borde de la ventana del valle.
   Cerrada, solo asoma la roca abajo a la derecha (lo demás queda bajo el borde de la pantalla).
   Al levantarla, la ventana sube pegada a ella: debajo de la roca viene una cornisa de piedra
   (con el título y las placas Lista / Destacados / Buscar) y, debajo, el valle.
   Se dibuja una vez a 1600 px de ancho alineada a la derecha: la roca siempre queda en la esquina. */

export const ANCHO = 1600, ALTO = 190, ASOMA = 74; // ASOMA: cuánto sobresale la roca por encima de la cornisa
const BASE = 168; // donde empieza el borde de abajo (irregular)
const f1 = (n) => n.toFixed(1);
const azar = (semilla) => () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280;
const pts = (lista) => lista.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L");

let hecha = null;
export function piedraSVG() {
  if (hecha) return hecha;
  const r = azar(23), entre = (a, b) => a + (b - a) * r();
  const tonos = ["#b9b3a6", "#a49e92", "#8f897e", "#7a756b", "#655f57", "#514c45"];

  // Cornisa: borde de arriba en bloques angulosos
  const cornisa = [];
  for (let x = -30; x < 1430; x += entre(34, 70)) cornisa.push([x, ASOMA + entre(-6, 12)]);
  // La roca de la esquina: picos filosos
  const roca = [[1420, ASOMA + 8], [1430, 52], [1446, 40], [1456, 47], [1470, 18], [1484, 27], [1497, 5], [1510, 13], [1523, 2], [1538, 21], [1553, 12], [1568, 34], [1582, 40], [1596, 64], [1630, 70]];
  const arriba = [...cornisa, ...roca];
  // Borde de abajo: dientes que cuelgan
  const abajo = [];
  for (let x = 1640; x > -40; x -= entre(24, 52)) abajo.push([x, BASE + entre(-3, 6)], [x - entre(8, 18), BASE + entre(10, 22)]);
  const cuerpo = `M${pts(arriba)} L1640 ${BASE} L${pts(abajo)} L-40 ${BASE} Z`;

  let caras = "";
  // Caras de la cornisa: planos de arriba claros y bloques que bajan, con sombra a la derecha
  for (let i = 0; i < cornisa.length - 1; i++) {
    const [x0, y0] = cornisa[i], [x1, y1] = cornisa[i + 1], fondo = entre(118, 150);
    caras += `<path d="M${pts([[x0, y0], [x1, y1], [x1 - entre(4, 12), y1 + entre(18, 30)], [x0 + entre(2, 10), y0 + entre(16, 26)]])} Z" fill="${tonos[i % 2]}"/>`;
    caras += `<path d="M${pts([[x0 + entre(2, 10), y0 + 20], [x1 - 8, y1 + 22], [x1 - entre(0, 10), fondo], [x0 + entre(0, 8), fondo + entre(-8, 8)]])} Z" fill="${tonos[2 + (i % 3)]}"/>`;
    caras += `<path d="M${pts([[x1 - 8, y1 + 20], [x1, y1], [x1 + 4, fondo + 10], [x1 - 6, fondo]])} Z" fill="${tonos[5]}" opacity=".7"/>`;
  }
  // Caras de la roca: cada par de picos forma una cara hacia un centro; las de la izquierda reciben la luz
  const centro = [1515, ASOMA + 36];
  for (let i = 0; i < roca.length - 1; i++) {
    const luz = (roca[i][0] - 1420) / 210;
    caras += `<path d="M${pts([roca[i], roca[i + 1], centro])} Z" fill="${tonos[Math.min(5, Math.floor(luz * 5))]}"/>`;
  }
  caras += `<path d="M${pts([[1420, ASOMA + 8], centro, [1630, 70], [1630, 150], [1418, 150]])} Z" fill="${tonos[3]}"/>`;
  caras += `<path d="M${pts([centro, [1630, 70], [1630, 150], [1540, 140]])} Z" fill="${tonos[5]}"/>`;
  // Grietas profundas (oscuras, con filo de luz), rayado, pintitas y líquenes
  let marcas = "";
  for (let i = 0; i < 30; i++) {
    let x = entre(0, 1600), y = entre(ASOMA + 10, 120), g = `M${f1(x)} ${f1(y)}`;
    for (let j = 0, n = Math.round(entre(2, 4)); j < n; j++) { x += entre(-10, 10); y += entre(10, 20); g += ` L${f1(x)} ${f1(y)}`; }
    marcas += `<path d="${g}" stroke="#1e1a17" stroke-width="2.2" fill="none" stroke-linejoin="miter" opacity=".7"/><path d="${g}" transform="translate(1.6 .4)" stroke="#e3dccd" stroke-width=".9" fill="none" opacity=".4"/>`;
  }
  for (let i = 0; i < 160; i++) {
    const x = entre(0, 1600), y = entre(ASOMA + 20, BASE - 4), l = entre(4, 9);
    marcas += `<path d="M${f1(x)} ${f1(y)} l${f1(l * 0.6)} ${f1(-l)}" stroke="#2a2622" stroke-width="1" opacity="${f1(entre(0.15, 0.35))}"/>`;
  }
  for (let i = 0; i < 360; i++) marcas += `<circle cx="${f1(entre(0, 1600))}" cy="${f1(entre(4, BASE))}" r="${f1(entre(0.5, 1.5))}" fill="${r() < 0.4 ? "#eee7d8" : "#221e1b"}" opacity="${f1(entre(0.12, 0.3))}"/>`;
  for (let i = 0; i < 26; i++) { const x = entre(0, 1600), y = entre(ASOMA + 20, 150); marcas += [0, 1, 2].map(() => `<circle cx="${f1(x + entre(-6, 6))}" cy="${f1(y + entre(-4, 4))}" r="${f1(entre(1.5, 3.5))}" fill="#cfc98e" opacity=".3"/>`).join(""); }
  marcas += `<rect x="-40" y="120" width="1700" height="70" fill="url(#pd-abajo)"/>`;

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

  hecha = `<svg class="piedra" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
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
