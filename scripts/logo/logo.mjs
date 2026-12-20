// Uso: node scripts/logo/logo.mjs <carpeta-salida>  (después copiar los PNG a site/iconos/)
// Dibuja el ícono (perrito en la loma mirando el sol) y la tarjeta para WhatsApp, y los pasa a PNG con Chromium.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { setTimeout as espera } from "node:timers/promises";
const salida = process.argv[2] || "./png"; mkdirSync(salida, { recursive: true });

const PELO = "#f7f3ea", MANCHA = "#8a5a36", BORDE = "#3a2a1c", COLLAR = "#d8483b", LENGUA = "#f08aa0";
const cabeza = (x, y) => `<path d="M${x - 2.6} ${y - 2.8} q-2.6 2.6 -.6 5.4 q2.2 -.6 2.4 -3.8 z" fill="${MANCHA}" stroke="${BORDE}" stroke-width=".5"/>
  <ellipse cx="${x}" cy="${y}" rx="4.3" ry="3.6" fill="${PELO}" stroke="${BORDE}" stroke-width=".8"/><path d="M${x + 1} ${y - 3.4} q3 -.4 3.2 2 q-2 .2 -3.2 -2 z" fill="${MANCHA}"/>
  <circle cx="${x + 1.7}" cy="${y - .7}" r=".85" fill="${BORDE}"/><circle cx="${x + 4.2}" cy="${y + .5}" r="1" fill="${BORDE}"/>
  <path d="M${x + 1.6} ${y + 2.2} q1.2 3 2.4 .2 z" fill="${LENGUA}" stroke="${BORDE}" stroke-width=".3"/>`;
// el perrito sentado mirando para arriba (el mismo de la app), con los pies en 0,0 y mirando a la derecha
const perro = `<path d="M-7 -1 q-5.5 -1.5 -5 -8" stroke="${BORDE}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M-7 -1 q-5.5 -1.5 -5 -8" stroke="${PELO}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M-6.5 0 q-2 -9 3 -12 q5.5 -1 6.5 4 l1 8 z" fill="${PELO}" stroke="${BORDE}" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="-2" cy="-5" rx="3" ry="3.4" fill="${MANCHA}"/>
  <path d="M2.5 -5 v5" stroke="${BORDE}" stroke-width="1.8" stroke-linecap="round"/><path d="M-.5 -11.5 l4.5 1.5" stroke="${COLLAR}" stroke-width="1.6" stroke-linecap="round"/>
  <g transform="rotate(-42 1.5 -11.5)">${cabeza(4.5, -13.5)}</g>`;
const sol = (cx, cy, r) => {
  const rayos = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, b = a + 0.12, c = a - 0.12, R = r * 1.42, q = r * 1.08;
    return `M${(cx + Math.cos(c) * q).toFixed(1)} ${(cy + Math.sin(c) * q).toFixed(1)} L${(cx + Math.cos(a) * R).toFixed(1)} ${(cy + Math.sin(a) * R).toFixed(1)} L${(cx + Math.cos(b) * q).toFixed(1)} ${(cy + Math.sin(b) * q).toFixed(1)} Z`; }).join(" ");
  return `<circle cx="${cx}" cy="${cy}" r="${r * 1.9}" fill="#f6d27a" opacity=".16"/><path d="${rayos}" fill="#f2c14c"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#f6cd5a" stroke="#d99a2b" stroke-width="${r * .09}"/><circle cx="${cx}" cy="${cy}" r="${r * .72}" fill="none" stroke="#e4ad3c" stroke-width="${r * .05}" opacity=".8"/>`;
};
/** El paisaje del ícono en un cuadro de 512. `zona`: cuánto achicar todo hacia el centro (para el ícono "máscara"). */
function icono({ redondo = false, zona = 1 } = {}) {
  const s = zona, t = 256 * (1 - zona);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26214d"/><stop offset=".5" stop-color="#5d4f9c"/><stop offset=".78" stop-color="#c98fa0"/><stop offset=".92" stop-color="#f1b98a"/></linearGradient>
  <linearGradient id="loma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fae55"/><stop offset="1" stop-color="#4f6d33"/></linearGradient>
  <clipPath id="marco"><rect width="512" height="512" rx="${redondo ? 112 : 0}"/></clipPath></defs>
  <g clip-path="url(#marco)">
  <rect width="512" height="512" fill="url(#cielo)"/>
  <g transform="translate(${t} ${t}) scale(${s})">
  <g fill="#fff"><circle cx="62" cy="64" r="3"/><circle cx="118" cy="120" r="2.2"/><circle cx="180" cy="44" r="2"/><circle cx="40" cy="168" r="2.6"/><circle cx="236" cy="96" r="1.8"/></g>
  ${sol(360, 150, 60)}
  <path d="M-300 380 L-40 370 L60 316 L130 348 L210 296 L290 346 L370 304 L452 340 L560 306 L800 300 L800 512 L-300 512 Z" fill="#463f7a" opacity=".85"/>
  <rect x="-300" y="500" width="1100" height="400" fill="#4f6d33"/><path d="M-300 440 L-40 430 C 90 400, 200 380, 320 362 S 470 336, 560 326 L800 320 L800 560 L-300 560 Z" fill="url(#loma)"/>
  <path d="M10 420 C 50 410, 80 414, 110 402 S 160 406, 200 392 S 236 388, 262 380" fill="none" stroke="#f08a7a" stroke-width="13" stroke-linecap="round"/>
  <path d="M262 380 C 296 372, 318 374, 346 362 S 392 352, 420 340" fill="none" stroke="#7fe0a8" stroke-width="13" stroke-linecap="round"/>
  <circle cx="426" cy="338" r="16" fill="#fff" stroke="#1d1a33" stroke-width="6"/>
  <ellipse cx="170" cy="400" rx="46" ry="8" fill="#000" opacity=".18"/>
  <g transform="translate(166 398) scale(9.2)">${perro}</g>
  </g></g></svg>`;
}
function tarjeta() { // 1200 × 630: la vista previa del link en WhatsApp y redes
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26214d"/><stop offset=".55" stop-color="#5d4f9c"/><stop offset=".82" stop-color="#c98fa0"/><stop offset=".95" stop-color="#f1b98a"/></linearGradient>
  <linearGradient id="loma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fae55"/><stop offset="1" stop-color="#4f6d33"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#cielo)"/>
  <g fill="#fff"><circle cx="980" cy="70" r="3"/><circle cx="1090" cy="130" r="2.4"/><circle cx="860" cy="48" r="2"/><circle cx="1150" cy="60" r="2.6"/><circle cx="720" cy="90" r="1.8"/></g>
  ${sol(170, 160, 70)}
  <path d="M-20 470 L120 400 L210 440 L330 372 L460 438 L580 390 L720 440 L860 384 L1000 430 L1220 380 L1220 630 L-20 630 Z" fill="#463f7a" opacity=".85"/>
  <path d="M-20 520 C 200 470, 420 450, 640 440 S 1000 420, 1220 410 L1220 640 L-20 640 Z" fill="url(#loma)"/>
  <path d="M40 512 C 120 496, 170 502, 240 484 S 330 492, 400 470 S 490 462, 560 452" fill="none" stroke="#f08a7a" stroke-width="13" stroke-linecap="round"/>
  <path d="M560 452 C 640 444, 700 448, 780 434 S 880 428, 940 424" fill="none" stroke="#7fe0a8" stroke-width="13" stroke-linecap="round"/>
  <circle cx="946" cy="423" r="16" fill="#fff" stroke="#1d1a33" stroke-width="6"/>
  <ellipse cx="420" cy="470" rx="50" ry="9" fill="#000" opacity=".18"/>
  <g transform="translate(424 466) scale(-10 10)">${perro}</g>
  <text x="600" y="190" font-family="Bricolage Grotesque" font-weight="800" font-size="76" fill="#fff8ec">Argentina</text>
  <text x="600" y="268" font-family="Bricolage Grotesque" font-weight="800" font-size="76" fill="#fff8ec">en números</text>
  <text x="604" y="322" font-family="Instrument Sans" font-weight="500" font-size="30" fill="#e9e2f7">Cómo viene el país, con datos oficiales</text>
  <text x="604" y="360" font-family="Instrument Sans" font-weight="500" font-size="30" fill="#e9e2f7">que se actualizan solos.</text>
  </svg>`;
}
const piezas = [["icono-512", icono({ redondo: true }), 512, 512], ["icono-192", icono({ redondo: true }), 192, 192], ["icono-mascara-512", icono({ zona: 0.8 }), 512, 512],
  ["apple-touch-icon", icono(), 180, 180], ["tarjeta", tarjeta(), 1200, 630]];
for (const [n, svg] of piezas) writeFileSync(`${salida}/${n}.svg`, svg);

const exe = `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1254/chrome-win64/chrome.exe`, puerto = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn(exe, ["--headless=new", `--remote-debugging-port=${puerto}`, `--user-data-dir=${salida}/perfil`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let ws, k = 0; const pend = new Map();
const cdp = (method, params = {}) => new Promise((ok, mal) => { const id = ++k; pend.set(id, [ok, mal]); ws.send(JSON.stringify({ id, method, params })); });
try {
  let pags; for (let i = 0; i < 40 && !pags; i++) { await espera(250); try { pags = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json(); } catch {} }
  ws = new WebSocket(pags.find((p) => p.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener("open", r));
  ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, mal] = pend.get(d.id); pend.delete(d.id); d.error ? mal(new Error(d.error.message)) : ok(d.result); } });
  await cdp("Page.enable"); await cdp("Runtime.enable");
  await cdp("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [n, svg, w, h] of piezas) {
    const html = `<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Instrument+Sans:wght@500&display=block" rel="stylesheet"><style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style></head><body>${svg}</body></html>`;
    writeFileSync(`${salida}/${n}.html`, html);
    await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: "file:///" + `${process.cwd()}/${salida}/${n}.html`.replace(/\\/g, "/") });
    await espera(1800);
    await cdp("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true });
    const r = await cdp("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
    writeFileSync(`${salida}/${n}.png`, Buffer.from(r.data, "base64"));
  }
  console.log("listo");
} finally { ws?.close(); chrome.kill(); }
