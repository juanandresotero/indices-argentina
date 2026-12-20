// Dibuja el ícono de Veleta (el perrito mirando la veleta en la loma del pulso, al atardecer) y la tarjeta de vista previa
// para WhatsApp, y los pasa a PNG con el Chromium de pruebas.
// Uso: node scripts/logo/logo.mjs <carpeta-salida>  (después copiar los PNG a site/iconos/)
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { setTimeout as espera } from "node:timers/promises";
const salida = process.argv[2] || "./png"; mkdirSync(salida, { recursive: true });

const PELO = "#fbf7ee", MANCHA = "#8a5a36", BORDE = "#33241a", COLLAR = "#d8483b", LENGUA = "#f08aa0", BRONCE = "#f3c552", BRONCE_OSC = "#b97f1f";
const cabeza = (x, y) => `<path d="M${x - 2.6} ${y - 2.8} q-2.6 2.6 -.6 5.4 q2.2 -.6 2.4 -3.8 z" fill="${MANCHA}" stroke="${BORDE}" stroke-width=".45"/>
  <ellipse cx="${x}" cy="${y}" rx="4.3" ry="3.6" fill="url(#pelo)" stroke="${BORDE}" stroke-width=".7"/><path d="M${x + 1} ${y - 3.4} q3 -.4 3.2 2 q-2 .2 -3.2 -2 z" fill="${MANCHA}"/>
  <circle cx="${x + 1.7}" cy="${y - .7}" r=".85" fill="${BORDE}"/><circle cx="${x + 1.95}" cy="${y - .95}" r=".28" fill="#fff"/><circle cx="${x + 4.2}" cy="${y + .5}" r="1" fill="${BORDE}"/>
  <path d="M${x + 1.6} ${y + 2.2} q1.2 3 2.4 .2 z" fill="${LENGUA}" stroke="${BORDE}" stroke-width=".3"/>`;
// El perrito sentado mirando para arriba (el mismo de la app, con luz y sombra): pies en 0,0, mira a la derecha
const perro = `<path d="M-7 -1 q-5.5 -1.5 -5 -8" stroke="${BORDE}" stroke-width="3.3" fill="none" stroke-linecap="round"/><path d="M-7 -1 q-5.5 -1.5 -5 -8" stroke="${PELO}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
  <path d="M-6.5 0 q-2 -9 3 -12 q5.500 -1 6.5 4 l1 8 z" fill="url(#pelo)" stroke="${BORDE}" stroke-width=".7" stroke-linejoin="round"/>
  <ellipse cx="-2" cy="-5" rx="3" ry="3.4" fill="${MANCHA}"/><ellipse cx="-2.8" cy="-6" rx="1.4" ry="1.7" fill="#a8744a" opacity=".7"/>
  <path d="M-5.6 -.6 q3 1.2 9 0" stroke="#000" stroke-opacity=".16" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M2.5 -5 v5" stroke="${BORDE}" stroke-width="1.7" stroke-linecap="round"/><path d="M-.5 -11.5 l4.5 1.5" stroke="${COLLAR}" stroke-width="1.7" stroke-linecap="round"/><circle cx="2.2" cy="-10" r=".8" fill="${BRONCE}" stroke="${BORDE}" stroke-width=".25"/>
  <g transform="rotate(-38 1.5 -11.5)">${cabeza(4.5, -13.5)}</g>`;

/** La veleta: poste, cruz de los puntos cardinales y la flecha, en bronce con brillo. `k` = tamaño; el pie va en (x, y). */
function veleta(x, y, k) {
  const p = (dx, dy) => `${(x + dx * k).toFixed(1)} ${(y + dy * k).toFixed(1)}`;
  const palo = `M${p(0, 0)} L${p(0, -118)}`;
  // la flecha apunta hacia adelante y un poco hacia arriba (para donde va el país)
  const flecha = `<g transform="rotate(-14 ${p(0, -100).replace(" ", ",")})">
    <path d="M${p(-48, -100)} L${p(40, -100)}" stroke="${BORDE}" stroke-width="${9 * k}" stroke-linecap="round"/><path d="M${p(-48, -100)} L${p(40, -100)}" stroke="url(#bronce)" stroke-width="${5.4 * k}" stroke-linecap="round"/>
    <path d="M${p(30, -117)} L${p(62, -100)} L${p(30, -83)} Z" fill="url(#bronce)" stroke="${BORDE}" stroke-width="${2.6 * k}" stroke-linejoin="round"/>
    <path d="M${p(-48, -100)} L${p(-66, -118)} H${p(-40, -118).split(" ")[0]} L${p(-26, -100)} L${p(-40, -82)} H${p(-66, -82).split(" ")[0]} Z" fill="url(#bronce)" stroke="${BORDE}" stroke-width="${2.6 * k}" stroke-linejoin="round"/>
    <path d="M${p(-42, -102)} L${p(34, -102)}" stroke="#fff6d0" stroke-width="${1.4 * k}" stroke-linecap="round" opacity=".8"/></g>`;
  return `<path d="${palo}" stroke="${BORDE}" stroke-width="${8 * k}" stroke-linecap="round"/><path d="${palo}" stroke="url(#bronce)" stroke-width="${4.4 * k}" stroke-linecap="round"/>
    <path d="M${p(-26, -62)} L${p(26, -62)}" stroke="${BORDE}" stroke-width="${6.4 * k}" stroke-linecap="round"/><path d="M${p(-26, -62)} L${p(26, -62)}" stroke="url(#bronce)" stroke-width="${3.2 * k}" stroke-linecap="round"/>
    ${[-26, 26].map((dx) => `<circle cx="${(x + dx * k).toFixed(1)}" cy="${(y - 62 * k).toFixed(1)}" r="${5 * k}" fill="url(#bronce)" stroke="${BORDE}" stroke-width="${2.2 * k}"/>`).join("")}
    ${flecha}
    <circle cx="${x}" cy="${(y - 124 * k).toFixed(1)}" r="${7.5 * k}" fill="url(#bronce)" stroke="${BORDE}" stroke-width="${2.4 * k}"/><circle cx="${(x - 2.2 * k).toFixed(1)}" cy="${(y - 126.4 * k).toFixed(1)}" r="${2.2 * k}" fill="#fff6d0" opacity=".9"/>`;
}

const DEFS = `<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1745"/><stop offset=".34" stop-color="#43388a"/><stop offset=".62" stop-color="#a5669a"/><stop offset=".8" stop-color="#f0a078"/><stop offset=".93" stop-color="#ffd69c"/></linearGradient>
  <radialGradient id="resplandor"><stop offset="0" stop-color="#fff2c4" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc98a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb07a" stop-opacity="0"/></radialGradient>
  <radialGradient id="sol" cx=".45" cy=".4"><stop offset="0" stop-color="#fffbe6"/><stop offset=".7" stop-color="#ffe08a"/><stop offset="1" stop-color="#f7b955"/></radialGradient>
  <linearGradient id="loma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ea24e"/><stop offset=".35" stop-color="#4d7338"/><stop offset="1" stop-color="#23401f"/></linearGradient>
  <linearGradient id="sierra1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6fb0"/><stop offset="1" stop-color="#b98aa8"/></linearGradient>
  <linearGradient id="sierra2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3f86"/><stop offset="1" stop-color="#7a5a8e"/></linearGradient>
  <linearGradient id="bronce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="${BRONCE}"/><stop offset="1" stop-color="${BRONCE_OSC}"/></linearGradient>
  <linearGradient id="pelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="${PELO}"/><stop offset="1" stop-color="#e3d8c6"/></linearGradient>
  <radialGradient id="penumbra" cx=".5" cy=".42" r=".75"><stop offset=".6" stop-color="#0c0a20" stop-opacity="0"/><stop offset="1" stop-color="#0c0a20" stop-opacity=".5"/></radialGradient>`;

/** La escena, pensada en un cuadro de W×H: `c` = el centro de interés (para el ícono, todo; para la tarjeta, la izquierda). */
function escena(W, H, { x0 = 0, ancho = W } = {}) {
  const X = (f) => x0 + ancho * f, Y = (f) => H * f, k = Math.min(ancho, H) / 512;
  const cresta = [[-0.1, 0.83], [0.08, 0.8], [0.2, 0.775], [0.34, 0.74], [0.5, 0.7], [0.64, 0.672], [0.78, 0.65], [0.92, 0.64], [1.12, 0.635]].map(([a, b]) => [X(a), Y(b)]);
  const camino = (pts) => pts.map(([x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const [px, py] = pts[i - 1]; return `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}`; }).join(" ") + ` L${pts.at(-1)[0].toFixed(1)} ${pts.at(-1)[1].toFixed(1)}`;
  // la loma sigue hasta los dos bordes aunque lo importante ocupe solo una parte del cuadro (tarjeta, ícono de Android)
  const loma = [...(cresta[0][0] > -40 ? [[-60, cresta[0][1] + 16 * k]] : []), ...cresta, ...(cresta.at(-1)[0] < W + 40 ? [[(cresta.at(-1)[0] + W + 60) / 2, cresta.at(-1)[1] + 4 * k], [W + 60, cresta.at(-1)[1] + 14 * k]] : [])];
  const lomaD = `${camino(loma)} L${W + 60} ${H + 40} L-60 ${H + 40} Z`;
  const sierra = (y0, alto, semilla, paso) => { let r = semilla, x = -60, d = `M-60 ${H} L-60 ${y0}`; const az = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    while (x < W + 60) { const a = alto * (0.45 + 0.55 * az()), an = paso * (0.7 + 0.6 * az()); d += ` L${(x + an * 0.42).toFixed(0)} ${(y0 - a).toFixed(0)} L${(x + an * 0.56).toFixed(0)} ${(y0 - a * 0.82).toFixed(0)} L${(x + an).toFixed(0)} ${(y0 - a * 0.12 * az()).toFixed(0)}`; x += an; }
    return `${d} L${W + 60} ${H} Z`; };
  const [sx, sy] = [X(0.74), Y(0.6)];                       // el sol, bajando detrás de las sierras
  const [vx, vy] = [X(0.66), Y(0.67)], [px, py] = [X(0.29), Y(0.752)]; // la veleta y el perrito, sobre la cresta
  const pastos = Array.from({ length: Math.round(26 * (W / 512)) }, (_, i) => { const x = (W * (i + 0.5)) / Math.round(26 * (W / 512)) + ((i * 37) % 11) - 5, y = H - ((i * 53) % 34) * k - 4, h = (10 + ((i * 29) % 12)) * k;
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${(-3 * k).toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(-1 * k).toFixed(1)} ${(-h).toFixed(1)} q${(3 * k).toFixed(1)} ${(h * 0.5).toFixed(1)} ${(3.4 * k).toFixed(1)} ${h.toFixed(1)} z" fill="#1c3519" opacity=".75"/>`; }).join("");
  return `<rect width="${W}" height="${H}" fill="url(#cielo)"/>
  <g fill="#fff">${[[0.1, 0.1, 2.4], [0.24, 0.2, 1.6], [0.42, 0.07, 2], [0.6, 0.16, 1.5], [0.86, 0.09, 2.2], [0.94, 0.26, 1.4], [0.06, 0.32, 1.3], [0.34, 0.3, 1.2]].map(([a, b, r]) => `<circle cx="${(W * a).toFixed(0)}" cy="${Y(b).toFixed(0)}" r="${(r * k).toFixed(1)}" opacity=".85"/>`).join("")}</g>
  <circle cx="${sx}" cy="${sy}" r="${250 * k}" fill="url(#resplandor)"/><circle cx="${sx}" cy="${sy}" r="${62 * k}" fill="url(#sol)"/>
  <g fill="#ffd9b0" opacity=".55"><ellipse cx="${X(0.2)}" cy="${Y(0.44)}" rx="${90 * k}" ry="${7 * k}"/><ellipse cx="${X(0.3)}" cy="${Y(0.47)}" rx="${60 * k}" ry="${5 * k}"/><ellipse cx="${X(0.96)}" cy="${Y(0.4)}" rx="${70 * k}" ry="${6 * k}"/></g>
  <path d="${sierra(Y(0.66), 150 * k, 9, 150 * k)}" fill="url(#sierra1)" opacity=".9"/>
  <path d="${sierra(Y(0.7), 96 * k, 4, 120 * k)}" fill="url(#sierra2)"/>
  <path d="${lomaD}" fill="url(#loma)"/>
  <path d="${camino(loma)}" fill="none" stroke="#fff3c8" stroke-opacity=".5" stroke-width="${3 * k}"/>
  ${veleta(vx, vy, 1.5 * k)}
  <path d="${camino(cresta.slice(0, 5))}" fill="none" stroke="#1d1a33" stroke-opacity=".5" stroke-width="${17 * k}" stroke-linecap="round"/>
  <path d="${camino(cresta.slice(4, 8))}" fill="none" stroke="#1d1a33" stroke-opacity=".5" stroke-width="${17 * k}" stroke-linecap="round"/>
  <path d="${camino(cresta.slice(0, 5))}" fill="none" stroke="#ff8d76" stroke-width="${11 * k}" stroke-linecap="round"/>
  <path d="${camino(cresta.slice(4, 8))}" fill="none" stroke="#86e8ad" stroke-width="${11 * k}" stroke-linecap="round"/>
  <circle cx="${cresta[7][0].toFixed(1)}" cy="${cresta[7][1].toFixed(1)}" r="${15 * k}" fill="#fff" stroke="#1d1a33" stroke-width="${6 * k}"/>
  <ellipse cx="${px}" cy="${py + 3 * k}" rx="${50 * k}" ry="${8 * k}" fill="#000" opacity=".28"/>
  <g transform="translate(${px} ${py}) scale(${8.6 * k})">${perro}</g>
  ${pastos}
  <rect width="${W}" height="${H}" fill="url(#penumbra)"/>`;
}

function icono({ redondo = false, zona = 1 } = {}) {
  // en el ícono "máscara" (Android lo recorta en círculo) lo importante se achica hacia el centro y el paisaje sigue hasta los bordes
  const t = 256 * (1 - zona);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>${DEFS}<clipPath id="marco"><rect width="512" height="512" rx="${redondo ? 112 : 0}"/></clipPath></defs>
  <g clip-path="url(#marco)">${escena(512, 512, zona === 1 ? {} : { x0: t, ancho: 512 * zona })}</g></svg>`;
}
function tarjeta() { // 1200 × 630: la vista previa del link en WhatsApp y redes
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"><defs>${DEFS}
    <linearGradient id="velo" x1="0" x2="1"><stop offset="0" stop-color="#15123a" stop-opacity="0"/><stop offset="1" stop-color="#15123a" stop-opacity=".62"/></linearGradient></defs>
  ${escena(1200, 630, { x0: -8, ancho: 624 })}
  <rect x="520" width="680" height="630" fill="url(#velo)"/>
  <text x="640" y="262" font-family="Bricolage Grotesque" font-weight="800" font-size="150" letter-spacing="-5" fill="#fff8ec">Veleta</text>
  <text x="648" y="328" font-family="Instrument Sans" font-weight="600" font-size="38" fill="#ffe2b8">Para dónde sopla el viento</text>
  <text x="648" y="374" font-family="Instrument Sans" font-weight="600" font-size="38" fill="#ffe2b8">en Argentina.</text>
  <text x="648" y="424" font-family="Instrument Sans" font-weight="500" font-size="27" fill="#e9e2f7">Datos oficiales que se actualizan solos.</text>
  </svg>`;
}
const piezas = [["icono-512", icono({ redondo: true }), 512, 512], ["icono-192", icono({ redondo: true }), 192, 192], ["icono-mascara-512", icono({ zona: 0.8 }), 512, 512],
  ["apple-touch-icon", icono(), 180, 180], ["tarjeta", tarjeta(), 1200, 630]];
for (const [n, svg] of piezas) writeFileSync(`${salida}/${n}.svg`, svg);

const exe = `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1254/chrome-win64/chrome.exe`, puerto = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn(exe, ["--headless=new", `--remote-debugging-port=${puerto}`, `--user-data-dir=${salida}/perfil`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let ws, n = 0; const pend = new Map();
const cdp = (method, params = {}) => new Promise((ok, mal) => { const id = ++n; pend.set(id, [ok, mal]); ws.send(JSON.stringify({ id, method, params })); });
try {
  let pags; for (let i = 0; i < 40 && !pags; i++) { await espera(250); try { pags = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json(); } catch { /* todavía no abrió */ } }
  ws = new WebSocket(pags.find((p) => p.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
  ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, mal] = pend.get(d.id); pend.delete(d.id); d.error ? mal(new Error(d.error.message)) : ok(d.result); } });
  await cdp("Page.enable"); await cdp("Runtime.enable");
  await cdp("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [nombre, svg, w, h] of piezas) {
    const html = `<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Instrument+Sans:wght@500;600&display=block" rel="stylesheet"><style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style></head><body>${svg}</body></html>`;
    writeFileSync(`${salida}/${nombre}.html`, html);
    await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: "file:///" + `${process.cwd()}/${salida}/${nombre}.html`.replace(/\\/g, "/") });
    await espera(1800);
    await cdp("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true });
    const r = await cdp("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
    writeFileSync(`${salida}/${nombre}.png`, Buffer.from(r.data, "base64"));
  }
  console.log("listo");
} finally { ws?.close(); chrome.kill(); }
