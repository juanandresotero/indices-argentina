/* "<País> hoy": un resumen armado como imagen para mandar (WhatsApp, mail, redes).
   En la app la misma imagen es tocable: cada dato abre su historia y el futuro abre los pronósticos. */
import { el, numero, prefs, guardarPrefs, recortar, poner, aviso } from "../util.js";
import { todasLasSeries } from "../datos.js";
import { calcularPulso, calcularNotas, notaDelPeriodo, textoPulso } from "../pulso.js";
import { entendimiento } from "../tarjetas.js";
import { climaDeTodos } from "../clima.js";
import { perroMirandoArriba } from "../perro.js";
import { datoVisual, forma, trazo } from "../formas.js";
import { seisDelInicio } from "./inicio.js";
import { PERIODOS, periodoActual } from "../periodo.js";
import { PAIS } from "../pais.js";

const W = 1080, H = 1350;
const DISPLAY = '"Bricolage Grotesque", "Segoe UI", sans-serif', TEXTO = '"Instrument Sans", "Segoe UI", sans-serif';

async function imagenSvg(svg) {
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  return img;
}

/** Corta un texto en hasta N renglones que entren en un ancho. */
function renglones(ctx, texto, ancho, max = 2) {
  const palabras = texto.split(" "), salida = [];
  let actual = "";
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width > ancho && actual) { salida.push(actual); actual = p; } else actual = prueba;
  }
  if (actual) salida.push(actual);
  if (salida.length > max) { salida.length = max; salida[max - 1] = salida[max - 1].replace(/\s*\S*$/, "…"); }
  return salida;
}

// Colores fijos (la imagen viaja por WhatsApp: se ve igual en cualquier teléfono, con el tema que sea)
const TINTA = "#2b2620", TINTA2 = "#6a5f52", CREMA = "#f4ecd8", PIEDRA_BORDE = "#5b4a33", VERDE = "#1a6e42", CORAL = "#c4553b";
const CIELOS = [["#5f9fd8", "#f4dfb6"], ["#78a9d6", "#f1dcc0"], ["#9db1c6", "#e7e0d2"], ["#7d8ea2", "#cfd2d4"], ["#5f6d7f", "#b9bec4"], ["#4d5866", "#a9aeb4"]];
const ESCENA = 650; // alto del paisaje de arriba; abajo, los datos en carteles de piedra clavados en el campo

/** Dónde va el cartel del dato i (dos columnas; con pocos datos, más altos y separados). */
function lugarCartel(i, n) {
  const filas = Math.ceil(n / 2), paso = Math.min(186, (H - 120 - ESCENA - 34) / filas), alto = Math.min(150, paso - 24);
  return { x: 60 + (i % 2) * 500, y: ESCENA + 34 + Math.floor(i / 2) * paso + (paso - 24 - alto) / 2, alto };
}

/** Una piedra clara con bordes irregulares (no una caja): el cartel de cada dato. */
function lajaPath(x, y, w, h, semilla) {
  let r = semilla; const az = () => ((r = (r * 9301 + 49297) % 233280) / 233280) - 0.5;
  const pts = [[x + 10 + az() * 8, y + az() * 6], [x + w * 0.45, y - 4 + az() * 6], [x + w - 8 + az() * 8, y + 2 + az() * 6], [x + w + 4 + az() * 4, y + h * 0.5],
    [x + w - 6 + az() * 8, y + h + az() * 6], [x + w * 0.55, y + h + 4 + az() * 4], [x + 6 + az() * 8, y + h - 2 + az() * 6], [x - 4 + az() * 4, y + h * 0.45]];
  return "M" + pts.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join(" L") + " Z";
}

/** El paisaje de arriba (sin textos: van aparte, con las letras de la app): cielo según el clima de los datos, el sol
    que lleva la nota, la cordillera, la loma cuya cresta es el pulso del país, el perrito y el cartel del balance. */
function escenaSVG(d) {
  const [c0, c1] = CIELOS[Math.max(0, Math.min(5, d.nivel))];
  const t = trazo(d.pulso.map((p) => p[1]), "sube", -10, 770, 500, 590, 12), [hx, hy] = t.ultimo, cresta = t.xy;
  const rayos = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, R = 128, q = 94;
    return `M${(190 + Math.cos(a - 0.11) * q).toFixed(1)} ${(205 + Math.sin(a - 0.11) * q).toFixed(1)} L${(190 + Math.cos(a) * R).toFixed(1)} ${(205 + Math.sin(a) * R).toFixed(1)} L${(190 + Math.cos(a + 0.11) * q).toFixed(1)} ${(205 + Math.sin(a + 0.11) * q).toFixed(1)} Z`; }).join(" ");
  const nube = (x, y, k, c) => `<g fill="${c}"><ellipse cx="${x}" cy="${y}" rx="${70 * k}" ry="${20 * k}"/><ellipse cx="${x - 24 * k}" cy="${y - 12 * k}" rx="${34 * k}" ry="${22 * k}"/><ellipse cx="${x + 22 * k}" cy="${y - 16 * k}" rx="${40 * k}" ry="${25 * k}"/></g>`;
  const nubes = d.nivel >= 2 ? [[620, 452, 1], [1010, 300, 0.85], [96, 446, 0.8]].map(([x, y, k]) => nube(x, y, k, d.nivel >= 3 ? "#8b929b" : "#ffffff")).join("") : "";
  const sierra = (y0, alto, semilla, color) => { let r = semilla, x = -40, dd = `M-40 ${y0 + 60} L-40 ${y0}`; const az = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    while (x < W + 40) { const a = alto * (0.4 + 0.6 * az()), an = 90 + az() * 110; dd += ` L${(x + an * 0.45).toFixed(0)} ${(y0 - a).toFixed(0)} L${(x + an).toFixed(0)} ${(y0 - a * 0.15 * az()).toFixed(0)}`; x += an; }
    return `<path d="${dd} L${W + 40} ${y0 + 60} Z" fill="${color}"/>`; };
  const loma = `M-20 ${cresta[0][1].toFixed(1)} L${cresta.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join(" L")} C${hx + 80} ${hy + 4} ${W - 120} ${hy + 18} ${W + 20} ${hy + 22} L${W + 20} ${H} L-20 ${H} Z`;
  // el perrito sentado sobre la cresta, mirando el sol
  const ip = Math.round(cresta.length * 0.42), [px, py] = cresta[Math.min(cresta.length - 1, ip)];
  // el cartel del balance, clavado en la loma después de HOY
  const sx = 988, sy = hy + 26;
  const tabla = (y, derecha, color) => derecha ? `<path d="M${sx - 66} ${y - 24} H${sx + 58} L${sx + 84} ${y} L${sx + 58} ${y + 24} H${sx - 66} Z" fill="${color}" stroke="#2b2118" stroke-width="3" stroke-linejoin="round"/>`
    : `<path d="M${sx + 66} ${y - 24} H${sx - 58} L${sx - 84} ${y} L${sx - 58} ${y + 24} H${sx + 66} Z" fill="${color}" stroke="#2b2118" stroke-width="3" stroke-linejoin="round"/>`;
  return { hoy: [hx, hy], cartel: [sx, sy], svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>
      <linearGradient id="loma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5c46a"/><stop offset=".3" stop-color="#7f9e4c"/><stop offset="1" stop-color="#55703a"/></linearGradient>
      <radialGradient id="sol" cx=".4" cy=".35"><stop offset="0" stop-color="#fff3c4"/><stop offset=".65" stop-color="#f6cd5a"/><stop offset="1" stop-color="#e2a83a"/></radialGradient>
      <linearGradient id="futuro" x1="0" x2="1"><stop offset="0" stop-color="#b9a6f0" stop-opacity=".75"/><stop offset="1" stop-color="#b9a6f0" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#cielo)"/>
    <circle cx="190" cy="205" r="170" fill="#fff3c4" opacity="${d.nivel >= 3 ? 0.12 : 0.28}"/><path d="${rayos}" fill="#f2c14c" opacity="${d.nivel >= 3 ? 0.6 : 1}"/>
    <circle cx="190" cy="205" r="88" fill="url(#sol)" stroke="#c98a26" stroke-width="5"/><circle cx="190" cy="205" r="70" fill="none" stroke="#e2a83a" stroke-width="3" opacity=".7"/>
    ${nubes}
    ${sierra(470, 130, 9, "#b3afd3")}${sierra(500, 90, 4, "#8d8cbf")}
    <path d="${loma}" fill="url(#loma)"/>
    <path d="M${hx} ${hy} L${hx + 120} ${hy - 46} L${hx + 120} ${hy + 46} Z" fill="url(#futuro)"/>
    ${t.svg}<circle cx="${hx}" cy="${hy}" r="13" fill="#ffffff" stroke="#1d1a33" stroke-width="5"/>
    <ellipse cx="${px}" cy="${py + 2}" rx="40" ry="7" fill="#000" opacity=".18"/><g transform="translate(${px} ${py + 1}) scale(-6.4 6.4)">${perroMirandoArriba()}</g>
    <rect x="${sx - 7}" y="${sy - 150}" width="14" height="150" rx="3" fill="#8a6440" stroke="#2b2118" stroke-width="3"/>
    ${tabla(sy - 116, true, "#2f8a5a")}${tabla(sy - 62, false, "#d3664a")}
    <ellipse cx="${sx}" cy="${sy + 2}" rx="34" ry="6" fill="#000" opacity=".2"/>
    <path d="M0 ${ESCENA} H${W}" stroke="#000" stroke-opacity=".08" stroke-width="2"/>
    ${d.items.map((_, i) => { const { x, y, alto } = lugarCartel(i, d.items.length);
      return `<path d="${lajaPath(x, y + 7, 460, alto, 11 + i * 7)}" fill="#000" opacity=".22"/><path d="${lajaPath(x, y, 460, alto, 11 + i * 7)}" fill="${CREMA}" stroke="${PIEDRA_BORDE}" stroke-width="3" stroke-linejoin="round"/>`; }).join("")}
    </svg>` };
}

/** Dibuja el resumen en un lienzo. Devuelve el lienzo y dónde quedó cada dato (para hacerlo tocable). */
async function dibujar(d) {
  await Promise.all([document.fonts.load(`800 64px ${DISPLAY}`), document.fonts.load(`600 30px ${TEXTO}`), document.fonts.load(`400 30px ${TEXTO}`)]);
  const lienzo = document.createElement("canvas");
  lienzo.width = W; lienzo.height = H;
  const ctx = lienzo.getContext("2d"), zonas = [];
  const escena = escenaSVG(d);
  ctx.drawImage(await imagenSvg(escena.svg), 0, 0);
  ctx.textBaseline = "alphabetic";
  const sombra = (on) => { ctx.shadowColor = on ? "rgba(0,0,0,.35)" : "transparent"; ctx.shadowBlur = on ? 10 : 0; ctx.shadowOffsetY = on ? 2 : 0; };

  // La nota, en el sol
  ctx.textAlign = "center"; ctx.fillStyle = "#4a2f0c"; ctx.font = `800 62px ${DISPLAY}`;
  ctx.fillText(d.nota, 190, 222);
  ctx.font = `700 19px ${TEXTO}`; ctx.fillStyle = "#6b4412";
  ctx.fillText(`NOTA · ${d.notaRotulo.toUpperCase()}`.slice(0, 22), 190, 254);
  zonas.push({ x: 60, y: 75, w: 260, h: 260, href: "#/nota" });

  // Título, a la derecha del sol
  ctx.textAlign = "left"; sombra(true);
  ctx.fillStyle = "#ffffff"; ctx.font = `700 24px ${TEXTO}`;
  ctx.fillText(`VELETA · ${PAIS.nombre.toUpperCase()}`, 410, 118);
  ctx.font = `800 84px ${DISPLAY}`;
  ctx.fillText("Cómo viene", 404, 200); ctx.fillText("el país", 404, 280);
  ctx.font = `500 28px ${TEXTO}`; ctx.fillText(d.fecha, 410, 326);
  sombra(false);
  // el plazo, en una etiqueta
  ctx.font = `700 24px ${TEXTO}`;
  const etiqueta = d.plazoTexto, ew = ctx.measureText(etiqueta).width + 36;
  ctx.fillStyle = "rgba(29,26,51,.78)"; ctx.beginPath(); ctx.roundRect(406, 348, ew, 44, 22); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.fillText(etiqueta, 424, 378);

  // El balance, en las tablas del cartel
  const [sx, sy] = escena.cartel;
  ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = `800 34px ${DISPLAY}`;
  ctx.fillText(`↗ ${d.buenos}`, sx - 4, sy - 104); ctx.fillText(`↘ ${d.malos}`, sx + 4, sy - 50);
  sombra(true); ctx.font = `800 20px ${TEXTO}`; ctx.fillText(d.balanceRotulo, sx - 20, sy - 160); sombra(false);
  zonas.push({ x: sx - 100, y: sy - 190, w: 200, h: 200, href: "#/balance" });

  // El pulso y el futuro, sobre la loma
  const [hx, hy] = escena.hoy;
  sombra(true); ctx.fillStyle = "#ffffff";
  ctx.font = `800 30px ${DISPLAY}`; ctx.textAlign = "right"; ctx.fillText("futuro ✦", hx + 70, hy - 34);
  ctx.font = `700 22px ${TEXTO}`; ctx.textAlign = "center"; ctx.fillText("HOY", hx, hy + 46);
  ctx.textAlign = "left"; ctx.font = `600 24px ${TEXTO}`; ctx.fillText(`pulso del país · ${d.textoPulso}`, 60, ESCENA - 22);
  sombra(false);
  zonas.push({ x: 0, y: 470, w: hx, h: ESCENA - 470, href: "#/pulso" });
  zonas.push({ x: hx, y: hy - 90, w: 150, h: 130, href: "#/s/futuro" });

  // Los datos, cada uno en su piedra
  for (const [i, x] of d.items.entries()) {
    const { x: px, y: py, alto } = lugarCartel(i, d.items.length), medio = (alto - 128) / 2;
    ctx.textAlign = "left"; ctx.fillStyle = TINTA2; ctx.font = `700 21px ${TEXTO}`;
    ctx.fillText(renglones(ctx, x.nombre.toUpperCase(), 290, 1)[0], px + 24, py + 36 + medio * 0.4);
    ctx.fillStyle = TINTA; ctx.font = `800 52px ${DISPLAY}`;
    ctx.fillText(x.valor, px + 24, py + 98 + medio * 1.4);
    const anchoValor = ctx.measureText(x.valor).width;
    ctx.fillStyle = TINTA2; ctx.font = `500 22px ${TEXTO}`;
    if (x.unidadCorta) ctx.fillText(x.unidadCorta, px + 30 + anchoValor, py + 98 + medio * 1.4);
    ctx.textAlign = "right"; ctx.font = `800 24px ${TEXTO}`;
    ctx.fillStyle = x.tono === "bueno" ? VERDE : x.tono === "malo" ? CORAL : TINTA2;
    ctx.fillText(`${x.simbolo} ${x.cambio}`, px + 440, py + 36 + medio * 0.4);
    const img = await imagenSvg(forma(x, 150, 44));
    ctx.drawImage(img, px + 286, py + 62 + medio * 1.4, 150, 44);
    zonas.push({ x: px, y: py, w: 460, h: alto, href: `#/indicador/${x.id}` });
  }

  // Pie: cómo se lee y de dónde salen los datos
  ctx.textAlign = "left"; ctx.fillStyle = "#f4ecd8"; ctx.font = `500 21px ${TEXTO}`;
  ctx.fillText("Verde = mejoró · coral = empeoró (sea que el número suba o baje).", 60, H - 50);
  ctx.fillStyle = "rgba(244,236,216,.75)"; ctx.font = `400 19px ${TEXTO}`;
  ctx.fillText(PAIS.fuentesImagen, 60, H - 22);
  return { lienzo, zonas };
}

export async function pantallaHoy(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const p = prefs();
  const { fijos, extra } = seisDelInicio(r);
  let elegidos = (p.hoyElegidos || [...fijos, ...extra].map((i) => i.id)).filter((id) => visibles.some((i) => i.id === id)).slice(0, 8);
  const calculo = calcularPulso(visibles, series);
  // El plazo de la rueda manda, igual que en el inicio: "Por defecto" es la nota de gestión y el balance de 30 días
  const per = periodoActual(), deFabrica = per.id === "def";
  const actual = deFabrica ? calcularNotas(calculo, visibles, p.pesos).at(-1)
    : per.gobierno ? calcularNotas(calculo, visibles, p.pesos, [per.gobierno])[0] : notaDelPeriodo(calculo, visibles, p.pesos, per.meses);
  const tonos = visibles.map((i) => entendimiento(i)).filter((l) => !l.sinDatos).map((l) => l.tono);
  const hoy = new Date();

  const vista = el("div", { class: "hoy-vista" });
  const chips = el("div", { class: "chips" });
  const botones = el("div", { class: "hoy-botones" });

  async function armar() {
    const d = {
      fecha: `${hoy.getDate()} de ${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][hoy.getMonth()]} de ${hoy.getFullYear()}`,
      nota: actual.nota == null ? "—" : numero(actual.nota, 1), notaRotulo: deFabrica ? actual.nombre : per.corto,
      tonoNota: actual.nota == null ? "quieto" : actual.nota >= 5.5 ? "bueno" : actual.nota <= 4.5 ? "malo" : "neutro",
      buenos: tonos.filter((t) => t === "bueno").length, malos: tonos.filter((t) => t === "malo").length,
      plazoTexto: deFabrica ? "cada dato contra el anterior" : `mirado en ${per.corto.toLowerCase()}`, balanceRotulo: `BALANCE · ${tonos.length} DATOS`,
      nivel: climaDeTodos(visibles).nivel, textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
      pulso: recortar(calculo.pulso.map(([m, v]) => [m, v]), 48),
      items: elegidos.map((id) => { const ind = visibles.find((i) => i.id === id); return datoVisual(ind, series[id] || []); }),
    };
    const { lienzo, zonas } = await dibujar(d);
    const img = el("img", { class: "hoy-imagen", src: lienzo.toDataURL("image/png"), alt: "Resumen de cómo viene el país" });
    vista.replaceChildren(img, ...zonas.map((z) => el("a", { class: "hoy-zona", href: z.href, "aria-label": "Ver más",
      style: `left:${(z.x / W) * 100}%;top:${(z.y / H) * 100}%;width:${(z.w / W) * 100}%;height:${(z.h / H) * 100}%` })));
    return lienzo;
  }

  let lienzo = await armar();
  const link = `${location.origin}${location.pathname}#/hoy`;
  const compartir = async () => {
    const blob = await new Promise((ok) => lienzo.toBlob(ok, "image/png"));
    const archivo = new File([blob], `${PAIS.nombre.toLowerCase()}-hoy.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: `${PAIS.nombre} hoy`, text: `Cómo viene el país. Para ver la historia de cada dato: ${link}` }); } catch { /* lo cancelaste */ }
    } else descargar(blob);
  };
  const descargar = (blob) => {
    const a = el("a", { href: URL.createObjectURL(blob), download: `${PAIS.nombre.toLowerCase()}-hoy.png` });
    document.body.append(a); a.click(); a.remove();
    aviso("Imagen descargada");
  };
  poner(botones,
    el("button", { type: "button", class: "boton-principal", onclick: compartir }, "Compartir imagen"),
    el("button", { type: "button", class: "suave", onclick: async () => descargar(await new Promise((ok) => lienzo.toBlob(ok, "image/png"))) }, "Descargar"),
    el("button", { type: "button", class: "suave", onclick: async () => { try { await navigator.clipboard.writeText(link); aviso("Link copiado"); } catch { aviso(link); } } }, "Copiar link"));

  const pintarChips = () => chips.replaceChildren(...visibles.map((ind) => el("button", {
    type: "button", class: `chip ${elegidos.includes(ind.id) ? "activo" : ""}`, text: ind.nombre.replace(/ \(.*?\)/g, ""),
    onclick: async () => {
      if (elegidos.includes(ind.id)) elegidos = elegidos.filter((x) => x !== ind.id);
      else if (elegidos.length >= 8) { aviso("Entran hasta 8 datos"); return; } else elegidos = [...elegidos, ind.id];
      const q = prefs(); q.hoyElegidos = elegidos; guardarPrefs(q);
      pintarChips(); lienzo = await armar();
    },
  })));
  pintarChips();

  // El link vivo: abre la app con los datos del día en que lo abran, mirando todo en el plazo que elijas
  let plazo = periodoActual().id;
  const linkVivo = () => `${location.origin}${location.pathname}?plazo=${plazo}${PAIS.codigo === "ARG" ? "" : `&pais=${PAIS.codigo}`}`;
  const nombrePlazo = () => PERIODOS.find((x) => x.id === plazo)?.corto.toLowerCase() || "";
  const mandarVivo = async () => {
    const texto = plazo === "def" ? `Cómo viene ${PAIS.nombre}, con datos oficiales que se actualizan solos:` : `Cómo viene ${PAIS.nombre} en ${nombrePlazo()}, con datos oficiales que se actualizan solos:`;
    if (navigator.share) { try { await navigator.share({ title: "Veleta", text: texto, url: linkVivo() }); } catch { /* lo cancelaste */ } return; }
    try { await navigator.clipboard.writeText(`${texto} ${linkVivo()}`); aviso("Link copiado"); } catch { aviso(linkVivo()); }
  };
  const elegirPlazo = el("select", { "aria-label": "Plazo", onchange: (e) => { plazo = e.target.value; const q = prefs(); q.periodo = plazo; guardarPrefs(q); window.dispatchEvent(new Event("redibujar")); } },
    PERIODOS.map((x) => { const o = el("option", { value: x.id, text: x.corto }); o.selected = x.id === plazo; return o; }));
  const vivo = el("section", { class: "hoy-vivo" },
    el("h2", { text: "Mandar la app en vivo" }),
    el("p", { text: "Un link que abre la app con los datos del día en que lo abran (no una foto de hoy), mirando todo en el plazo que elijas. Después pueden cambiarlo. El plazo también vale para la imagen de abajo." }),
    el("div", { class: "orden-lista" }, el("label", { class: "orden-campo" }, el("span", { text: "Plazo" }), elegirPlazo)),
    el("button", { type: "button", class: "boton-principal", onclick: mandarVivo }, "Compartir link vivo"));

  poner(contenedor, vivo,
    el("h2", { class: "hoy-subtitulo", text: "O una imagen de hoy" }),
    el("p", { class: "pista" }, "Tocá cualquier dato de la imagen para ver su historia; el abanico de la línea lleva a lo que se espera."),
    vista, botones,
    el("details", { class: "mas" }, el("summary", { text: `Elegir qué datos van (${elegidos.length} de 8)` }), chips));
}
