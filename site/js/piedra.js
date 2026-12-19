/* La piedra de "El país por áreas": un paredón de rocas con musgo, dibujado a escala real (no se estira).
   Se dibuja una vez a 1600 px de ancho y la pantalla muestra el centro (en el celu, un pedazo; en la PC, más).
   Cerrada se ven los primeros ~90 px (las cimas con musgo y el título); abierta es el techo del valle,
   con raíces y musgo que cuelgan por debajo. */

const ANCHO = 1600, ALTO = 168, BASE = 146; // BASE: donde empieza el borde de abajo (irregular)
const f1 = (n) => n.toFixed(1);

function azar(semilla) {
  return () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280;
}

let hecha = null;
export function piedraSVG() {
  if (hecha) return hecha;
  const r = azar(11);
  const entre = (a, b) => a + (b - a) * r();

  // Las rocas de arriba: cúpulas encimadas de distintos tamaños
  const rocas = [];
  for (let x = -60; x < ANCHO + 60;) {
    const w = entre(110, 210);
    rocas.push({ x0: x, x1: x + w, cx: x + w / 2, top: entre(6, 26) });
    x += w; // una al lado de la otra (la silueta no vuelve hacia atrás)
  }
  // Silueta de arriba (de cúpula en cúpula, con un valle entre cada una)
  let d = `M-80 ${BASE} L-80 40`;
  for (const k of rocas) {
    const valle = k.top + entre(14, 24);
    d += ` L${f1(k.x0)} ${f1(valle)} C${f1(k.x0 + (k.x1 - k.x0) * 0.12)} ${f1(k.top - 4)} ${f1(k.x1 - (k.x1 - k.x0) * 0.2)} ${f1(k.top - 6)} ${f1(k.x1)} ${f1(valle)}`;
  }
  // Borde de abajo: irregular, con puntas que cuelgan
  let abajo = "";
  for (let x = ANCHO + 80; x > -80;) {
    const w = entre(26, 60), y = BASE + entre(-4, 8), punta = BASE + entre(8, 20);
    abajo += ` L${f1(x)} ${f1(y)} L${f1(x - w * 0.5)} ${f1(punta)}`;
    x -= w;
  }
  const cuerpo = `${d} L${ANCHO + 80} 40 L${ANCHO + 80} ${BASE}${abajo} L-80 ${BASE} Z`;

  let adentro = "";
  // Luz de cada roca (arriba a la izquierda) y sombra (abajo a la derecha)
  for (const k of rocas) {
    const w = k.x1 - k.x0;
    adentro += `<ellipse cx="${f1(k.cx - w * 0.18)}" cy="${f1(k.top + 22)}" rx="${f1(w * 0.42)}" ry="${f1(entre(16, 22))}" fill="url(#pd-brillo)"/>`;
    adentro += `<path d="M${f1(k.x1 - 6)} ${f1(k.top + 26)} Q${f1(k.x1 - w * 0.08)} ${f1(k.top + 70)} ${f1(k.x1 - w * 0.3)} ${f1(BASE - 6)}" stroke="#2f2b27" stroke-opacity=".28" stroke-width="${f1(entre(8, 16))}" fill="none" stroke-linecap="round"/>`;
  }
  // Grietas: línea oscura con su filo de luz al lado
  for (let i = 0; i < 26; i++) {
    let x = entre(0, ANCHO), y = entre(30, 90), g = `M${f1(x)} ${f1(y)}`;
    for (let j = 0, n = Math.round(entre(2, 5)); j < n; j++) { x += entre(-14, 14); y += entre(8, 18); g += ` L${f1(x)} ${f1(y)}`; }
    adentro += `<path d="${g}" stroke="#2a2723" stroke-width="1.6" fill="none" stroke-linejoin="round" opacity=".55"/><path d="${g}" transform="translate(1.4 0.6)" stroke="#d9d3c6" stroke-width=".8" fill="none" opacity=".35"/>`;
  }
  // Vetas (estratos) largas y suaves
  for (let i = 0; i < 6; i++) {
    const y = entre(56, 128), x = entre(-40, ANCHO - 300), w = entre(180, 420);
    adentro += `<path d="M${f1(x)} ${f1(y)} q${f1(w / 4)} ${f1(entre(-6, 6))} ${f1(w / 2)} 0 t${f1(w / 2)} 0" stroke="#3a3631" stroke-width="1.2" fill="none" opacity=".25"/>`;
  }
  // Pintitas y líquenes
  for (let i = 0; i < 520; i++) {
    const claro = r() < 0.45;
    adentro += `<circle cx="${f1(entre(0, ANCHO))}" cy="${f1(entre(20, BASE + 6))}" r="${f1(entre(0.5, 1.6))}" fill="${claro ? "#e6e0d2" : "#2c2925"}" opacity="${f1(entre(0.12, 0.32))}"/>`;
  }
  for (let i = 0; i < 34; i++) {
    const x = entre(0, ANCHO), y = entre(40, 130);
    adentro += [0, 1, 2].map(() => `<circle cx="${f1(x + entre(-6, 6))}" cy="${f1(y + entre(-4, 4))}" r="${f1(entre(1.5, 4))}" fill="#cfc98e" opacity=".32"/>`).join("");
  }
  // Sombra que da el musgo sobre la piedra
  adentro += `<rect x="-80" y="0" width="${ANCHO + 160}" height="60" fill="url(#pd-sombra-arriba)"/>`;

  // Musgo: matas sobre cada cúpula, con brillos, hebras que cuelgan, pasto y florcitas
  const verdes = ["#3f6a2f", "#4f7d38", "#5f8f43", "#76a556"];
  let musgo = "";
  for (const k of rocas) {
    if (r() < 0.18) continue; // alguna roca pelada
    const w = k.x1 - k.x0, desde = k.x0 + w * entre(0.05, 0.25), hasta = k.x1 - w * entre(0.1, 0.3);
    const yEn = (x) => { const t = (x - k.x0) / w; return k.top + 2 + 22 * Math.pow(2 * t - 1, 2); };
    for (let x = desde; x < hasta; x += entre(5, 9)) {
      const y = yEn(x), rr = entre(4, 9);
      musgo += `<circle cx="${f1(x)}" cy="${f1(y + entre(-1, 3))}" r="${f1(rr)}" fill="${verdes[Math.floor(r() * 3)]}"/>`;
    }
    for (let x = desde + 4; x < hasta; x += entre(8, 14)) musgo += `<circle cx="${f1(x)}" cy="${f1(yEn(x) - entre(2, 5))}" r="${f1(entre(1.6, 3.4))}" fill="${verdes[3]}"/>`;
    for (let x = desde + 6; x < hasta; x += entre(14, 26)) musgo += `<circle cx="${f1(x)}" cy="${f1(yEn(x) - entre(4, 7))}" r="${f1(entre(0.8, 1.5))}" fill="#b5dc86"/>`;
    // hebras que cuelgan por el costado de la roca
    for (let i = 0, n = Math.round(entre(2, 5)); i < n; i++) {
      const x = entre(desde, hasta), y = yEn(x) + 4, largo = entre(6, 20);
      musgo += `<path d="M${f1(x)} ${f1(y)} q${f1(entre(-3, 3))} ${f1(largo / 2)} ${f1(entre(-2, 2))} ${f1(largo)}" stroke="${verdes[1]}" stroke-width="${f1(entre(1.6, 2.6))}" fill="none" stroke-linecap="round"/>`;
    }
    // pasto
    for (let i = 0, n = Math.round(entre(1, 3)); i < n; i++) {
      const x = entre(desde, hasta), y = yEn(x) - 3;
      musgo += `<path d="M${f1(x - 4)} ${f1(y)} l2 -9 l1 7 l2 -11 l1 11 l2 -8 l1 10 z" fill="${verdes[2]}"/>`;
    }
    // florcitas
    if (r() < 0.5) { const x = entre(desde, hasta), y = yEn(x) - 6; musgo += `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.8" fill="${r() < 0.5 ? "#f4f0e2" : "#f2c94c"}"/><circle cx="${f1(x)}" cy="${f1(y)}" r=".7" fill="#c9852f"/>`; }
  }
  // Piedritas sueltas arriba
  for (let i = 0; i < 18; i++) { const k = rocas[Math.floor(r() * rocas.length)], x = entre(k.x0 + 10, k.x1 - 10); musgo += `<ellipse cx="${f1(x)}" cy="${f1(k.top + 10)}" rx="${f1(entre(2, 4))}" ry="${f1(entre(1.4, 2.4))}" fill="#8f8a80" stroke="#3a3631" stroke-width=".6"/>`; }

  // Por debajo (techo del valle): raíces y musgo que cuelgan
  let cuelga = "";
  for (let i = 0; i < 46; i++) {
    const x = entre(0, ANCHO), y = BASE + entre(2, 10), largo = entre(8, 28), raiz = r() < 0.4;
    cuelga += `<path d="M${f1(x)} ${f1(y)} q${f1(entre(-4, 4))} ${f1(largo / 2)} ${f1(entre(-3, 3))} ${f1(largo)}" stroke="${raiz ? "#6b4f35" : verdes[Math.floor(r() * 3)]}" stroke-width="${f1(raiz ? entre(1, 1.8) : entre(1.8, 3))}" fill="none" stroke-linecap="round" opacity=".95"/>`;
    if (!raiz && r() < 0.5) cuelga += `<circle cx="${f1(x + entre(-2, 2))}" cy="${f1(y + largo)}" r="${f1(entre(1.5, 2.6))}" fill="${verdes[2]}"/>`;
  }

  hecha = `<svg class="piedra" viewBox="0 0 ${ANCHO} ${ALTO}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <defs>
      <linearGradient id="pd-cuerpo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6a196"/><stop offset=".35" stop-color="#8a857b"/><stop offset=".75" stop-color="#6c675f"/><stop offset="1" stop-color="#4e4a44"/></linearGradient>
      <radialGradient id="pd-brillo"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
      <linearGradient id="pd-sombra-arriba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2a18" stop-opacity=".22"/><stop offset="1" stop-color="#1f2a18" stop-opacity="0"/></linearGradient>
      <clipPath id="pd-recorte"><path d="${cuerpo}"/></clipPath>
    </defs>
    ${cuelga}
    <path d="${cuerpo}" fill="url(#pd-cuerpo)"/>
    <g clip-path="url(#pd-recorte)">${adentro}</g>
    <path d="${cuerpo}" fill="none" stroke="#2e2a26" stroke-width="2.4" stroke-linejoin="round"/>
    ${musgo}
  </svg>`;
  return hecha;
}

/** La piedra chica que asoma abajo a la derecha, medio enterrada (con la solapa cerrada). */
export function piedritaSVG() {
  const r = azar(5), entre = (a, b) => a + (b - a) * r();
  const silueta = "M12 80 C10 64 16 52 24 44 C30 37 34 30 44 31 C50 24 56 14 68 15 C78 16 82 10 92 12 C104 14 110 26 112 36 C118 42 124 52 122 64 C121 72 120 78 118 82 Z";
  let pintas = "";
  for (let i = 0; i < 70; i++) pintas += `<circle cx="${f1(entre(16, 118))}" cy="${f1(entre(16, 82))}" r="${f1(entre(0.4, 1.3))}" fill="${r() < 0.45 ? "#e6e0d2" : "#2c2925"}" opacity="${f1(entre(0.15, 0.35))}"/>`;
  for (let i = 0; i < 6; i++) { const x = entre(26, 108), y = entre(40, 74); pintas += [0, 1, 2].map(() => `<circle cx="${f1(x + entre(-4, 4))}" cy="${f1(y + entre(-3, 3))}" r="${f1(entre(1.2, 2.8))}" fill="#cfc98e" opacity=".35"/>`).join(""); }
  const verdes = ["#3f6a2f", "#4f7d38", "#5f8f43", "#76a556"];
  let musgo = "";
  const cresta = [[40, 32], [48, 27], [56, 19], [64, 16], [72, 16], [80, 13], [88, 12], [96, 13], [104, 17], [108, 24]];
  for (const [x, y] of cresta) for (let k = 0; k < 2; k++) musgo += `<circle cx="${f1(x + entre(-3, 3))}" cy="${f1(y + entre(-1, 3))}" r="${f1(entre(3, 5.5))}" fill="${verdes[Math.floor(r() * 3)]}"/>`;
  for (const [x, y] of cresta) musgo += `<circle cx="${f1(x + entre(-2, 2))}" cy="${f1(y - entre(1, 3))}" r="${f1(entre(1.2, 2.4))}" fill="${verdes[3]}"/>`;
  for (let i = 0; i < 6; i++) { const [x, y] = cresta[Math.floor(r() * cresta.length)]; musgo += `<path d="M${f1(x)} ${f1(y + 3)} q${f1(entre(-2, 2))} ${f1(entre(4, 8))} ${f1(entre(-1, 1))} ${f1(entre(8, 16))}" stroke="${verdes[1]}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`; }
  musgo += `<path d="M66 13 l1.5 -7 l1 5 l1.5 -8 l1 8 l1.5 -6 l1 7 z" fill="${verdes[2]}"/><circle cx="84" cy="8" r="1.8" fill="#f4f0e2"/><circle cx="84" cy="8" r=".7" fill="#c9852f"/><circle cx="52" cy="22" r="1.6" fill="#f2c94c"/>`;
  return `<svg viewBox="0 0 132 96" aria-hidden="true">
    <defs>
      <linearGradient id="pc-cuerpo" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#aaa59a"/><stop offset=".5" stop-color="#857f76"/><stop offset="1" stop-color="#5a564f"/></linearGradient>
      <radialGradient id="pc-brillo" cx=".35" cy=".3" r=".55"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
      <clipPath id="pc-recorte"><path d="${silueta}"/></clipPath>
    </defs>
    <ellipse cx="66" cy="86" rx="62" ry="9" fill="#000000" opacity=".22"/>
    <path d="${silueta}" fill="url(#pc-cuerpo)"/>
    <g clip-path="url(#pc-recorte)">
      <path d="${silueta}" fill="url(#pc-brillo)"/>
      <path d="M44 31 L52 48 L46 64 M92 12 L86 30 L96 44 L90 60" stroke="#2a2723" stroke-width="1.5" fill="none" stroke-linejoin="round" opacity=".5"/>
      <path d="M45.4 31.6 L53.4 48.6 L47.4 64.6 M93.4 12.6 L87.4 30.6 L97.4 44.6" stroke="#ddd6c8" stroke-width=".8" fill="none" opacity=".35"/>
      <path d="M100 40 Q114 58 108 84" stroke="#2f2b27" stroke-opacity=".3" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M20 62 q30 -6 60 0 t40 -2" stroke="#3a3631" stroke-width="1" fill="none" opacity=".3"/>
      ${pintas}
    </g>
    <path d="${silueta}" fill="none" stroke="#2e2a26" stroke-width="2" stroke-linejoin="round"/>
    ${musgo}
    <path d="M2 96 C6 84 18 78 34 78 C50 75 70 80 88 77 C104 75 122 79 130 90 L132 96 Z" fill="#6b4f35"/>
    <path d="M2 96 C6 86 18 81 34 81 C50 78 70 83 88 80 C104 78 122 82 130 92" stroke="#4a3624" stroke-width="1.4" fill="none"/>
    ${[10, 22, 40, 58, 76, 96, 112, 124].map((x, i) => `<path d="M${x - 4} ${80 + (i % 3)} l2 -${7 + (i % 3) * 2} l1.5 6 l2 -${9 + (i % 2) * 3} l1.5 9 l2 -6 l1 7 z" fill="${verdes[(i % 3) + 1]}"/>`).join("")}
    <circle cx="30" cy="88" r="2" fill="#8f8a80" stroke="#3a3631" stroke-width=".5"/><circle cx="102" cy="90" r="2.6" fill="#9a958b" stroke="#3a3631" stroke-width=".5"/>
  </svg>`;
}
