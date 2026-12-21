/* Viñetas del tráiler: un dibujo animado chico por tipo de dato que cuenta en 3 segundos si subió o bajó y si eso es
   bueno o malo. SVG con animaciones CSS (clases .vn-*, en estilos.css) que arrancan cuando la escena está activa.
   Mismo lenguaje del paisaje: formas simples con volumen, verde si mejoró, coral si empeoró, gris si quedó igual. */

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const COLOR = { bueno: "#2f8f5b", malo: "#d1603d", neutro: "#8d939c", quieto: "#8d939c" };

/** Qué dibujo le toca a cada dato (por su id o, si no, por su área). */
export function tipoDe(ind) {
  const id = ind.id;
  if (ind.area === "educacion") return "escuela";
  if (/dolar|brecha/.test(id)) return "dolar";
  if (/inflacion|ipc/.test(id)) return "precios";
  if (/riesgo/.test(id)) return "riesgo";
  if (/reservas|base_monetaria|tasa_plazo/.test(id)) return "reservas";
  if (/homicid|robos/.test(id)) return "seguridad";
  if (/pobreza|gini/.test(id)) return "gente";
  if (/desempleo|empleo|informalidad|tasa_actividad|asalariados/.test(id)) return "trabajo";
  if (/salario|jubilacion|ventas/.test(id)) return "billetera";
  if (/resultado|intereses|inversion_publica/.test(id)) return "chancho";
  if (/deuda|vencimientos/.test(id)) return "deuda";
  if (/export|import|saldo|cuenta_corriente/.test(id)) return "barco";
  return { precios: "precios", dinero: "reservas", estado: "chancho", deuda: "deuda", comercio: "barco", social: "trabajo", bolsillo: "billetera", seguridad: "seguridad" }[ind.area] || "fabrica";
}

/** El dibujo: sube = el valor subió (true/false), tono = bueno/malo/neutro. */
export function vineta(ind, sube, tono) {
  const c = COLOR[tono] || COLOR.neutro, dir = sube ? "sube" : "baja";
  const flecha = `<g class="vn-flecha vn-${dir}"><path d="M150 ${sube ? 70 : 30} L150 ${sube ? 30 : 70}" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M${sube ? "140 40 L150 26 L160 40" : "140 60 L150 74 L160 60"}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const piso = `<ellipse cx="90" cy="104" rx="70" ry="6" fill="#000" opacity=".1"/>`;
  const dibujos = {
    precios: `<g class="vn-mece" style="transform-origin:80px 22px"><path d="M80 22 L80 34" stroke="#7a6a58" stroke-width="2"/>
      <path d="M52 40 L80 32 L108 40 L108 92 L52 92 Z" fill="#fbf6e9" stroke="#c9b48c" stroke-width="2" stroke-linejoin="round"/><circle cx="80" cy="42" r="3" fill="#c9b48c"/>
      <text x="80" y="76" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="900" font-size="26" fill="${c}">$</text></g>${flecha}`,
    dolar: `<g class="vn-gira" style="transform-origin:80px 60px"><circle cx="80" cy="60" r="32" fill="#f2c94c" stroke="#b8862b" stroke-width="3"/><circle cx="80" cy="60" r="24" fill="none" stroke="#b8862b" stroke-width="1.5" opacity=".6"/>
      <text x="80" y="71" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="900" font-size="30" fill="#8a5a1c">US$</text></g>${flecha}`,
    billetera: `<rect x="40" y="46" width="84" height="52" rx="10" fill="#7a5230"/><rect x="40" y="46" width="84" height="16" rx="8" fill="#93663e"/>
      ${[0, 1, 2].map((k) => `<rect class="vn-billete vn-${tono === "bueno" ? "entra" : tono === "malo" ? "sale" : "queda"}" style="animation-delay:${0.25 * k}s" x="${52 + k * 14}" y="30" width="44" height="24" rx="3" fill="#8cc48f" stroke="#4f8a52" stroke-width="1.5"/>`).join("")}
      <rect x="100" y="66" width="24" height="16" rx="5" fill="#5e3e22"/><circle cx="110" cy="74" r="3" fill="#f2c94c"/>${flecha}`,
    trabajo: `${[0, 1, 2, 3, 4].map((k) => { const pinta = tono === "malo" ? (k > 2 ? c : "#8d939c") : tono === "bueno" ? (k < 3 ? c : "#8d939c") : "#8d939c";
      return `<g class="vn-persona" style="animation-delay:${0.15 * k}s"><circle cx="${30 + k * 26}" cy="56" r="7" fill="${pinta}"/><path d="M${22 + k * 26} 92 v-18 a8 8 0 0 1 16 0 v18 z" fill="${pinta}"/></g>`; }).join("")}
      <rect x="18" y="92" width="134" height="6" rx="3" fill="#b9a27e"/>`,
    gente: `${[0, 1, 2, 3, 4, 5].map((k) => { const pinta = k < (tono === "bueno" ? 2 : tono === "malo" ? 4 : 3) ? COLOR.malo : COLOR.bueno;
      return `<g class="vn-persona" style="animation-delay:${0.12 * k}s"><circle cx="${24 + k * 24}" cy="58" r="6.5" fill="${pinta}"/><path d="M${17 + k * 24} 94 v-17 a7 7 0 0 1 14 0 v17 z" fill="${pinta}"/></g>`; }).join("")}`,
    fabrica: `<path d="M30 98 V62 l22 -14 v14 l22 -14 v14 l22 -14 v52 z" fill="#d8cfc0" stroke="#7a6a58" stroke-width="2" stroke-linejoin="round"/><rect x="100" y="34" width="14" height="64" fill="#a89a86"/>
      ${[0, 1, 2].map((k) => `<circle class="vn-humo" style="animation-delay:${k * 0.6}s" cx="107" cy="28" r="${7 + k * 2}" fill="#b9bfc8" opacity="${sube ? 0.85 : 0.35}"/>`).join("")}
      ${[0, 1, 2].map((k) => `<rect x="${38 + k * 20}" y="72" width="10" height="10" fill="${c}" opacity=".85"/>`).join("")}${flecha}`,
    chancho: `<ellipse cx="80" cy="70" rx="38" ry="26" fill="#f4b3c2" stroke="#c97f92" stroke-width="2"/><ellipse cx="44" cy="70" rx="8" ry="9" fill="#efa1b3" stroke="#c97f92" stroke-width="1.5"/>
      <rect x="72" y="45" width="16" height="4" rx="2" fill="#c97f92"/><circle cx="58" cy="62" r="2.6" fill="#2b2b2b"/><rect x="58" y="90" width="8" height="12" rx="2" fill="#c97f92"/><rect x="94" y="90" width="8" height="12" rx="2" fill="#c97f92"/>
      ${[0, 1].map((k) => `<g class="vn-moneda vn-${tono === "bueno" ? "entra" : "sale"}" style="animation-delay:${k * 0.5}s"><circle cx="${80 + k * 10}" cy="30" r="8" fill="#f2c94c" stroke="#b8862b" stroke-width="1.5"/></g>`).join("")}`,
    deuda: `${[0, 1, 2, 3].map((k) => `<rect class="vn-pila vn-${sube ? "crece" : "achica"}" style="animation-delay:${k * 0.18}s" x="50" y="${86 - k * 14}" width="60" height="12" rx="3" fill="${k === 3 ? c : "#cfd5dd"}" stroke="#7d8794" stroke-width="1.5"/>`).join("")}
      <path d="M40 98 H120" stroke="#7d8794" stroke-width="3"/>${flecha}`,
    reservas: `<rect x="36" y="34" width="88" height="66" rx="8" fill="#8f99a6" stroke="#5d6672" stroke-width="2.5"/><circle cx="80" cy="67" r="18" fill="#cfd5dd" stroke="#5d6672" stroke-width="2"/>
      <g class="vn-gira-lento" style="transform-origin:80px 67px"><path d="M80 52 V82 M65 67 H95" stroke="#5d6672" stroke-width="3" stroke-linecap="round"/></g>${flecha}`,
    riesgo: `<path d="M40 82 q-14 -2 -10 -18 q4 -14 20 -10 q4 -18 26 -16 q18 2 22 18 q18 -2 20 14 q0 14 -16 12 z" fill="${tono === "malo" ? "#76808e" : "#fbf8ef"}" stroke="#7d8794" stroke-width="2"/>
      <path d="M52 76 A26 26 0 0 1 104 76" fill="none" stroke="url(#vn-semaforo)" stroke-width="6" stroke-linecap="round"/>
      <defs><linearGradient id="vn-semaforo"><stop offset="0" stop-color="#2f8f5b"/><stop offset=".5" stop-color="#e0c33a"/><stop offset="1" stop-color="#d1603d"/></linearGradient></defs>
      <g class="vn-aguja vn-${dir}" style="transform-origin:78px 76px"><path d="M78 76 L78 56" stroke="#25303c" stroke-width="3" stroke-linecap="round"/></g><circle cx="78" cy="76" r="4" fill="#25303c"/>`,
    barco: `<g class="vn-navega"><path d="M30 76 h96 l-12 18 h-72 z" fill="${c}"/><rect x="44" y="58" width="20" height="18" fill="#d9a94a"/><rect x="66" y="58" width="20" height="18" fill="#6f9fd8"/><rect x="88" y="62" width="16" height="14" fill="#cfd5dd"/></g>
      <path class="vn-ola" d="M10 98 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" fill="none" stroke="#7fb3d9" stroke-width="3"/>`,
    escuela: `<path d="M38 62 L80 40 L122 62 Z" fill="#c97b5a" stroke="#8a4f3a" stroke-width="2" stroke-linejoin="round"/>
      <rect x="72" y="22" width="16" height="20" fill="#f3ead8" stroke="#b9a684" stroke-width="2"/><path d="M69 23 L80 12 L91 23 Z" fill="#c97b5a"/>
      <g class="vn-mece" style="transform-origin:80px 26px"><path d="M75 36 q0 -9 5 -9 q5 0 5 9 z" fill="#e2b34a"/></g>
      <rect x="44" y="62" width="72" height="36" fill="#f3ead8" stroke="#b9a684" stroke-width="2"/>
      <rect x="52" y="70" width="13" height="11" fill="${c}"/><rect x="95" y="70" width="13" height="11" fill="${c}"/><rect x="73" y="76" width="14" height="22" fill="#7a5a3a"/>${flecha}`,
    seguridad: `<rect x="76" y="34" width="6" height="66" fill="#2f3540"/><path d="M79 36 q14 -10 26 0" stroke="#2f3540" stroke-width="4" fill="none"/>
      <path d="M98 38 h14 l3 14 h-20 z" fill="${tono === "malo" ? "#3c4350" : "#ffe9a3"}" stroke="#2f3540" stroke-width="2"/>
      ${tono === "malo" ? `<path class="vn-titila" d="M101 42 l4 4 l-2 4" stroke="#cfd5dd" stroke-width="1.5" fill="none"/>` : `<ellipse class="vn-luz" cx="106" cy="98" rx="26" ry="6" fill="#ffe9a3" opacity=".7"/>`}`,
  };
  return `<svg ${NS} viewBox="0 0 180 110" class="vineta vn-${tipoDe(ind)}" aria-hidden="true">${piso}${dibujos[tipoDe(ind)]}</svg>`;
}
