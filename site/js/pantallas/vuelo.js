/* El vuelo de la semana: una historia animada (6 escenas, ~35 s) con la salud del país, que trae el avión del cielo
   del inicio. Avanza sola; tocando a la derecha se adelanta, a la izquierda se vuelve, y manteniendo apretado se
   pausa. Las cuentas están en salud.js (reglas fijas, sin IA). */
import { el, numero, MESES } from "../util.js";
import { todasLasSeries } from "../datos.js";
import { saludDelPais, PESOS } from "../salud.js";
import { PAIS } from "../pais.js";
import { noticiasDeLaSemana } from "./semana.js";
import { vineta, tipoDe } from "../vinetas.js";
import { sonar, callar, musicaPrendida, guardarMusica } from "../musica.js";

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const f1 = (n) => n.toFixed(1);
const color = (t) => (t === "bueno" ? "var(--v-bueno)" : t === "malo" ? "var(--v-malo)" : "var(--v-neutro)");
const tonoDe = (v) => (v >= 0.58 ? "bueno" : v <= 0.42 ? "malo" : "neutro");
const fechaCorta = (f) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;
const nombre = (ind) => ind.nombre.replace(/ \(.*?\)/g, "");

/** El avión con el cartel colgado atrás (se usa acá y en el cielo del inicio). */
export function avionSVG(texto, ancho = 300) {
  const largo = Math.max(120, texto.length * 7.4 + 30), W = 86 + 16 + largo;
  return `<svg ${NS} viewBox="0 0 ${W} 46" width="${ancho}" aria-hidden="true">
    <g class="av-cartel"><path d="M86 22 L100 18 M86 22 L100 30" stroke="#7a6a58" stroke-width="1"/>
      <path d="M100 10 h${largo} q-4 6 0 12 q4 6 0 12 h-${largo} z" fill="#fbf6e9" stroke="#c9b48c" stroke-width="1"/>
      <path d="M100 10 h${largo} q-4 6 0 12 q4 6 0 12 h-${largo} z" fill="url(#av-sombra)" opacity=".5"/>
      <text x="${100 + largo / 2 - 2}" y="26.5" text-anchor="middle" font-family="Bricolage Grotesque, Segoe UI, sans-serif" font-weight="800" font-size="11" letter-spacing=".9" fill="#2b2a33">${texto}</text></g>
    <defs><linearGradient id="av-sombra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".15"/></linearGradient></defs>
    <g class="av-cuerpo">
      <path d="M8 22 q2 -7 18 -8 h40 q14 0 20 8 q-6 7 -20 7 h-42 q-14 0 -16 -7 z" fill="#d9534f"/>
      <path d="M26 14 h40 q8 0 14 4 h-56 q-2 -4 2 -4 z" fill="#fff" opacity=".35"/>
      <path d="M40 22 l-10 14 h10 l14 -14 z" fill="#b8433f"/><path d="M44 20 l-8 -12 h8 l12 12 z" fill="#c94a46"/>
      <path d="M78 15 l8 -11 h6 l-4 15 z" fill="#b8433f"/>
      <path d="M14 18 q4 -3 10 -3 v6 h-12 z" fill="#bfe3f5" stroke="#8aa9b8" stroke-width=".6"/>
      <circle cx="7" cy="22" r="2.4" fill="#444"/><g class="av-helice"><rect x="5.8" y="12" width="2.4" height="20" rx="1.2" fill="#555" opacity=".75"/></g>
    </g></svg>`;
}

/** El avión que cruza el cielo del inicio cada tanto (cada 48 s: tarda ~26 en cruzar). Tocándolo se abre la historia.
    Va dentro del dibujo (caja), así lo frena el reposo y lo mueve el mismo reloj de 24 cuadros (ritmo.js). */
export function avionEnElCielo(caja, L, margen, texto) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = el("a", { class: "avion-cielo", href: "#/vuelo", "aria-label": "El vuelo de la semana: cómo está el país en 30 segundos" });
  a.innerHTML = avionSVG(texto, 240);
  caja.append(a);
  const y = L.pajaros[1] - 40 + margen[1], ancho = L.W + 2 * margen[0];
  a.animate([{ offset: 0, transform: `translate3d(${ancho + 10}px, ${y}px, 0)` }, { offset: 0.55, transform: `translate3d(-260px, ${y - 10}px, 0)` },
    { offset: 1, transform: `translate3d(-260px, ${y - 10}px, 0)` }], { duration: 48000, iterations: Infinity });
}

/** Arco de medidor (0 a 10) con aguja. */
function medidor(valor, titulo, sub) {
  const t = Math.max(0, Math.min(1, valor / 10)), largo = Math.PI * 52;
  return `<svg ${NS} viewBox="0 0 130 104" class="v-medidor" style="--largo:${f1(largo)};--lleno:${f1(largo * t)};--giro:${f1(-90 + 180 * t)}deg">
    <path d="M13 70 A52 52 0 0 1 117 70" fill="none" stroke="var(--v-pista)" stroke-width="10" stroke-linecap="round"/>
    <path class="v-arco" d="M13 70 A52 52 0 0 1 117 70" fill="none" stroke="${color(tonoDe(t))}" stroke-width="10" stroke-linecap="round"/>
    <g class="v-aguja"><path d="M65 70 L63 30 L67 30 Z" fill="var(--v-tinta)"/></g><circle cx="65" cy="70" r="5" fill="var(--v-tinta)"/>
    <text x="65" y="100" text-anchor="middle" class="v-med-num">${numero(valor, 1)}</text>
  </svg><p class="v-med-tit">${titulo}</p><p class="v-med-sub">${sub}</p>`;
}

/** La flor: un pétalo por parte del país, más largo y verde cuanto mejor está. */
function flor(petalos) {
  const n = petalos.length;
  return `<svg ${NS} viewBox="-120 -120 240 240" class="v-flor">${petalos.map((p, i) => {
    const a = (i / n) * 360 - 90, largo = 26 + 64 * p.valor, rad = (a * Math.PI) / 180, lx = Math.cos(rad) * (largo + 26), ly = Math.sin(rad) * (largo + 26);
    return `<g class="v-petalo" style="--i:${i};transform:rotate(${f1(a + 90)}deg)"><path d="M0 -8 C 18 -${f1(largo * 0.45)}, 16 -${f1(largo)}, 0 -${f1(largo + 8)} C -16 -${f1(largo)}, -18 -${f1(largo * 0.45)}, 0 -8 Z" fill="${color(tonoDe(p.valor))}" opacity=".88"/></g>
      <text x="${f1(lx)}" y="${f1(ly + 3)}" text-anchor="middle" class="v-flor-txt" style="--i:${i}">${p.nombre}</text>`;
  }).join("")}<circle r="13" fill="#f2c94c" stroke="#b8862b"/></svg>`;
}

/** Línea que se dibuja sola, con marcas (y una proyección punteada para el futuro). */
function grafico(tema) {
  // Mirando adelante: los últimos 2 años (si no, un pico viejo aplasta la diferencia entre hoy y lo esperado)
  const m = tema.m.slice(tema.futuro != null ? -24 : -72), W = 320, H = 150, p = 14;
  if (m.length < 2) return "";
  const xs = m.map((q) => q[0]), vs = m.map((q) => q[1]).concat(tema.futuro != null ? [tema.futuro] : []);
  const x0 = xs[0], x1 = xs.at(-1) + (tema.futuro != null ? 12 : 0), lo = Math.min(...vs), hi = Math.max(...vs), rango = hi - lo || 1;
  const X = (i) => p + ((i - x0) / (x1 - x0 || 1)) * (W - 2 * p), Y = (v) => H - p - ((v - lo) / rango) * (H - 2 * p);
  const d = m.map((q, i) => `${i ? "L" : "M"}${f1(X(q[0]))} ${f1(Y(q[1]))}`).join(" ");
  const tramo = tema.desde != null ? m.slice(Math.max(0, tema.desde - (tema.m.length - m.length))) : [];
  const dTramo = tramo.map((q, i) => `${i ? "L" : "M"}${f1(X(q[0]))} ${f1(Y(q[1]))}`).join(" ");
  const ult = m.at(-1), marcas = (tema.marcas || []).filter((q) => q && q[0] >= x0);
  const pct = /^%/.test(tema.ind.unidad.trim()) ? "%" : "", fmt = (v) => `${numero(v, tema.ind.decimales ?? 1)}${pct}`;
  // El valor de hoy (y el esperado) escritos junto a su punto
  const rotulo = (x, y, txt, color2) => `<text x="${f1(Math.min(W - p, Math.max(p, x)))}" y="${f1(y < 24 ? y + 20 : y - 10)}" text-anchor="${x > W - 60 ? "end" : x < 60 ? "start" : "middle"}" class="v-rotulo v-punto" fill="${color2}">${txt}</text>`;
  return `<svg ${NS} viewBox="0 0 ${W} ${H}" class="v-grafico">
    <path d="M${p} ${H - p} H${W - p}" stroke="var(--v-pista)" stroke-width="1"/>
    <path class="v-linea" d="${d}" fill="none" stroke="var(--v-tinta-2)" stroke-width="2.2" stroke-linejoin="round" pathLength="1"/>
    ${dTramo ? `<path class="v-linea v-tramo" d="${dTramo}" fill="none" stroke="${color(tema.tono)}" stroke-width="3.4" stroke-linecap="round" pathLength="1"/>` : ""}
    ${tema.futuro != null ? `<path class="v-futuro" d="M${f1(X(ult[0]))} ${f1(Y(ult[1]))} L${f1(X(ult[0] + 12))} ${f1(Y(tema.futuro))}" stroke="${color(tema.tono)}" stroke-width="2.6" stroke-dasharray="5 5" fill="none"/>
      <circle class="v-punto" cx="${f1(X(ult[0] + 12))}" cy="${f1(Y(tema.futuro))}" r="5" fill="${color(tema.tono)}"/>` : ""}
    ${marcas.map((q) => `<circle class="v-punto" cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" r="5.5" fill="${color(tema.tono)}" stroke="#fff" stroke-width="2"/>`).join("")}
    ${rotulo(X(ult[0]), Y(ult[1]), `hoy ${fmt(ult[1])}`, "var(--v-tinta)")}
    ${tema.futuro != null ? rotulo(X(ult[0] + 12), Y(tema.futuro), fmt(tema.futuro), color(tema.tono)) : ""}
    <text x="${p}" y="${H - 1}" class="v-eje">${String(m[0][2]).slice(0, 4)}</text><text x="${W - p}" y="${H - 1}" text-anchor="end" class="v-eje">${tema.futuro != null ? "en 12 meses" : String(ult[2]).slice(0, 4)}</text>
  </svg>`;
}

/** Una escena: contenido + "cómo se calculó" (que pausa la historia al abrirse). */
function escena(clase, contenido, como) {
  const n = el("section", { class: `v-escena ${clase}` });
  n.innerHTML = `<div class="v-cuerpo">${contenido}</div>${como ? `<details class="v-como"><summary>cómo se calculó</summary><p>${como}</p></details>` : ""}`;
  return n;
}

export async function pantallaVuelo(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const s = saludDelPais(r, series);
  // El montaje: las 4 noticias más importantes de la semana (las mismas de "La semana"), cada una con su dibujo
  const generado = new Date(r.generado), hoyIso = Number.isNaN(generado.getTime()) ? new Date().toISOString().slice(0, 10) : generado.toISOString().slice(0, 10);
  // (sin repetir tema: si salieron la inflación del mes y la de 12 meses, va la más importante)
  const vistos = new Set(), noticias = noticiasDeLaSemana(r, series, hoyIso).noticias
    .filter((n) => n.tono !== "quieto" && !vistos.has(tipoDe(n.ind)) && vistos.add(tipoDe(n.ind))).slice(0, 4);
  const sem = `semana ${s.semana.numero}`;
  const pesos = Object.entries(PESOS).filter(([id]) => visibles.some((i) => i.id === id && i.mejor))
    .map(([id, w]) => `${nombre(visibles.find((i) => i.id === id))} ×${String(w).replace(".", ",")}`).join(" · ");

  const escenas = [
    escena("v-portada", `<div class="v-avion">${avionSVG(`${PAIS.nombre.toUpperCase()} · ${sem.toUpperCase()}`, 330)}</div>
      <p class="v-kicker">La semana en 40 segundos</p>
      <p class="v-antetitulo">La salud del país esta semana</p>
      <p class="v-nota" data-hasta="${f1(s.nota)}">0</p><p class="v-sobre">de 10</p>
      <p class="v-palabra" style="color:${color(tonoDe(s.nota / 10))}">${s.palabra.texto}</p>`,
    `Una nota de 0 a 10 con ${s.lecturas.length} datos. De cada uno se mira dónde está hoy contra toda su historia desde 2016 (la mitad de la nota) y cuánto se movió en 3 meses y en 3 años comparado con lo que suele moverse (un cuarto cada uno). Pesan más los que tocan la vida diaria: ${pesos}; el resto ×1.`),
    ...noticias.map((n, i) => escena("v-noticia", `<p class="v-chip" style="background:${color(n.tono)}">${n.tipo === "diario" ? "En 7 días" : "Salió esta semana"} · ${i + 1}/${noticias.length}</p>
      <div class="v-vineta">${vineta(n.ind, n.simbolo === "↗", n.tono)}</div>
      <h2 class="v-titular">${n.titular}</h2><p class="v-frase">${n.bajada}</p><p class="v-pie">${n.cuando}</p>`)),
    escena("v-plazos", `<p class="v-antetitulo">Corto y largo plazo</p>
      <div class="v-medidores"><div>${medidor(s.corto, "Corto plazo", "últimos 3 meses")}</div><div>${medidor(s.largo, "Largo plazo", "últimos 3 años")}</div></div>
      ${flor(s.petalos)}<p class="v-pie">Cada pétalo es una parte del país: más largo y verde, mejor está.</p>`,
    "5 = igual que siempre. Arriba de 5, los datos se movieron para el lado bueno más de lo habitual; abajo, para el malo. La flor junta los datos por tema (precios, bolsillo, trabajo, producción, cuentas públicas, confianza y seguridad)."),
    s.tema && escena("v-tema", `<p class="v-chip" style="background:${color(s.tema.tono)}">${s.tema.nombreLente}</p>
      <h2 class="v-titular">${s.tema.titulo}</h2>${grafico(s.tema)}<p class="v-frase">${s.tema.frase}</p>`,
    "Cada semana la historia mira el país con una lente distinta, en rueda: el pasado (5 años atrás), el futuro (lo que esperan los economistas), lo que no se mueve hace 3 años, las tendencias (meses seguidos en una dirección) y los récords. Dentro de la lente gana el dato más importante que más se movió."),
    s.hoyManana.length && escena("v-manana", `<p class="v-antetitulo">Lo que pasa hoy y lo que cuesta mañana</p>
      ${s.hoyManana.map((h, i) => `<div class="v-tarjeta" style="--i:${i}"><h3>${h.titulo}</h3>
        <div class="v-dos"><p><span style="background:${color(h.tono[0])}">HOY</span>${h.hoy}</p><p><span style="background:${color(h.tono[1])}">MAÑANA</span>${h.manana}</p></div></div>`).join("")}`,
    "Reglas de manual que se activan solo si los datos las muestran (por ejemplo: dólar que sube menos que los precios, deuda o reservas que cambian más de 5-10% en un año, déficit). Son tendencias generales, no pronósticos."),
    escena("v-cierre", `<div class="v-avion v-avion-sale">${avionSVG("HASTA LA SEMANA QUE VIENE", 300)}</div>
      <p class="v-antetitulo">Para mirar en los próximos días</p>
      <ul class="v-proximos">${s.proximos.map((p, i) => `<li style="--i:${i}"><b>${fechaCorta(p.fecha)}</b>${nombre(p.ind)}</li>`).join("") || "<li>Esta semana no se esperan datos nuevos.</li>"}</ul>
      <div class="v-botones"><a href="#/novedades" class="v-boton">La semana en datos</a><a href="#/s/indicadores" class="v-boton suave">Todos los datos</a></div>`,
    "Las fechas son estimadas con el ritmo de publicación de cada fuente."),
  ].filter(Boolean);

  const DURACION = { "v-portada": 5500, "v-noticia": 4200, "v-plazos": 6500, "v-tema": 7500, "v-pesos": 6000, "v-manana": 7500, "v-cierre": 6500 };
  const barras = el("div", { class: "v-barras" }, escenas.map(() => el("i", {}, el("b"))));
  const cerrar = el("button", { type: "button", class: "v-cerrar", "aria-label": "Cerrar" }, "×");
  // Música: el ánimo sale de cómo vino el corto plazo; arranca con el toque que abrió la historia
  const animo = s.corto >= 5.8 ? "bueno" : s.corto <= 4.2 ? "malo" : "neutro";
  const boton = el("button", { type: "button", class: "v-musica", "aria-label": "Música" }, musicaPrendida() ? "♪" : "♪̸");
  boton.addEventListener("click", () => { const si = !musicaPrendida(); guardarMusica(si); boton.textContent = si ? "♪" : "♪̸"; if (si) sonar(animo); else callar(); });
  if (musicaPrendida()) sonar(animo);
  const raiz = el("div", { class: "vuelo-historia", role: "dialog", "aria-label": "El vuelo de la semana" }, barras, boton, cerrar, ...escenas);
  contenedor.append(raiz);
  document.body.classList.add("con-historia");

  let actual = -1, reloj = null, inicio = 0, restante = 0, pausada = false;
  const salir = () => { clearTimeout(reloj); callar(); document.body.classList.remove("con-historia"); if (history.length > 1) history.back(); else location.hash = "#/"; };
  const ir = (i) => {
    if (!raiz.isConnected) { clearTimeout(reloj); callar(); document.body.classList.remove("con-historia"); return; }
    if (i >= escenas.length) { salir(); return; }
    actual = Math.max(0, i);
    escenas.forEach((e, k) => { e.classList.toggle("activa", k === actual); e.querySelector("details")?.removeAttribute("open"); });
    [...barras.children].forEach((b, k) => { b.className = k < actual ? "llena" : k === actual ? "corre" : ""; });
    const dur = DURACION[escenas[actual].classList[1]] || 6000;
    barras.children[actual].style.setProperty("--dur", `${dur}ms`);
    // reinicia las animaciones de la escena (al volver atrás también)
    const e = escenas[actual]; e.classList.remove("activa"); void e.offsetWidth; e.classList.add("activa");
    contar(e);
    clearTimeout(reloj); restante = dur; inicio = performance.now(); pausada = false; raiz.classList.remove("pausada");
    reloj = setTimeout(() => ir(actual + 1), dur);
  };
  const pausar = () => { if (pausada) return; pausada = true; clearTimeout(reloj); restante -= performance.now() - inicio; raiz.classList.add("pausada"); };
  const seguir = () => { if (!pausada) return; pausada = false; inicio = performance.now(); raiz.classList.remove("pausada"); reloj = setTimeout(() => ir(actual + 1), Math.max(300, restante)); };

  // Tocar: derecha adelanta, izquierda vuelve; mantener apretado pausa
  let abajo = 0;
  raiz.addEventListener("pointerdown", (e) => { if (e.target.closest("a, button, details")) return; abajo = performance.now(); pausar(); });
  raiz.addEventListener("pointerup", (e) => {
    if (e.target.closest("a, button, details") || !abajo) return;
    const largo = performance.now() - abajo; abajo = 0;
    if (largo > 350) { seguir(); return; }
    ir(e.clientX < innerWidth / 3 ? actual - 1 : actual + 1);
  });
  raiz.addEventListener("toggle", (e) => { if (e.target.open) pausar(); else seguir(); }, true);
  cerrar.addEventListener("click", salir);
  addEventListener("hashchange", function alSalir() { if (!location.hash.startsWith("#/vuelo")) { callar(); removeEventListener("hashchange", alSalir); } });
  addEventListener("keydown", function teclas(e) {
    if (!raiz.isConnected) { removeEventListener("keydown", teclas); return; }
    if (e.key === "Escape") salir(); else if (e.key === "ArrowRight") ir(actual + 1); else if (e.key === "ArrowLeft") ir(actual - 1);
  });
  ir(0);
}

/** Los números grandes cuentan hasta su valor. */
function contar(escena) {
  for (const n of escena.querySelectorAll("[data-hasta]")) {
    const hasta = Number(n.dataset.hasta), t0 = performance.now(), dur = 1300;
    const paso = (t) => { const k = Math.min(1, (t - t0) / dur), v = hasta * (1 - (1 - k) ** 3); n.textContent = numero(v, 1); if (k < 1 && n.isConnected) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
}
