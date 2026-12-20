/* "Argentina hoy": un resumen armado como imagen para mandar (WhatsApp, mail, redes).
   En la app la misma imagen es tocable: cada dato abre su historia y el futuro abre los pronósticos. */
import { el, numero, prefs, guardarPrefs, recortar, css, poner, aviso } from "../util.js";
import { todasLasSeries } from "../datos.js";
import { calcularPulso, calcularNotas, textoPulso } from "../pulso.js";
import { clasificar } from "../contadores.js";
import { datoVisual, forma, trazo, colorTono } from "../formas.js";
import { seisDelInicio } from "./inicio.js";
import { PERIODOS, periodoActual } from "../periodo.js";

const W = 1080, H = 1350, MARGEN = 72;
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

/** Dibuja el resumen en un lienzo. Devuelve el lienzo y dónde quedó cada dato (para hacerlo tocable). */
async function dibujar(d) {
  await Promise.all([document.fonts.load(`800 64px ${DISPLAY}`), document.fonts.load(`600 30px ${TEXTO}`), document.fonts.load(`400 30px ${TEXTO}`)]);
  const lienzo = document.createElement("canvas");
  lienzo.width = W; lienzo.height = H;
  const ctx = lienzo.getContext("2d");
  const zonas = [];
  // Fondo con dos manchas de color suaves
  ctx.fillStyle = css("--fondo"); ctx.fillRect(0, 0, W, H);
  // El degradé termina en el mismo color transparente (con "transparent" a secas se ensucia de gris)
  const sinAlfa = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},0)`; };
  const mancha = (x, y, r, color) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, sinAlfa(color)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  mancha(80, 60, 620, css("--pastel-suave")); mancha(W, H * 0.62, 560, css("--cielo-suave"));

  // Encabezado
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = css("--pastel"); ctx.font = `700 26px ${TEXTO}`;
  ctx.fillText("ARGENTINA EN NÚMEROS", MARGEN, 108);
  ctx.fillStyle = css("--tinta"); ctx.font = `800 76px ${DISPLAY}`;
  ctx.fillText("Cómo viene el país", MARGEN, 190);
  ctx.fillStyle = css("--tinta-2"); ctx.font = `400 30px ${TEXTO}`;
  ctx.fillText(d.fecha, MARGEN, 236);

  // Anillo con la nota
  const cx = MARGEN + 120, cy = 400, r = 104;
  ctx.lineWidth = 34;
  d.items.slice(0, 6).forEach((x, i, arr) => {
    const paso = (Math.PI * 2) / arr.length;
    ctx.strokeStyle = colorTono(x.tono);
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2 + i * paso + 0.06, -Math.PI / 2 + (i + 1) * paso - 0.06); ctx.stroke();
  });
  ctx.textAlign = "center";
  ctx.fillStyle = colorTono(d.tonoNota); ctx.font = `800 78px ${DISPLAY}`;
  ctx.fillText(d.nota, cx, cy + 22);
  ctx.fillStyle = css("--tinta-2"); ctx.font = `600 22px ${TEXTO}`;
  ctx.fillText(`nota · ${d.gobierno}`, cx, cy + 56);
  zonas.push({ x: cx - r - 20, y: cy - r - 20, w: 2 * r + 40, h: 2 * r + 40, href: "#/nota" });
  ctx.textAlign = "left";

  // Balance y pulso, al lado del anillo
  const bx = cx + r + 70;
  ctx.font = `800 64px ${DISPLAY}`; ctx.fillStyle = css("--bueno");
  ctx.fillText(`↗ ${d.buenos}`, bx, cy - 40);
  ctx.fillStyle = css("--malo"); ctx.fillText(`↘ ${d.malos}`, bx + 230, cy - 40);
  ctx.fillStyle = css("--tinta-2"); ctx.font = `400 26px ${TEXTO}`;
  ctx.fillText(`mejoraron y empeoraron en ${d.dias} días`, bx, cy);
  ctx.fillStyle = css("--tinta-2"); ctx.font = `600 22px ${TEXTO}`;
  ctx.fillText("PULSO DEL PAÍS", bx, cy + 62);
  ctx.fillStyle = css("--tinta"); ctx.font = `700 34px ${DISPLAY}`;
  ctx.fillText(d.textoPulso, bx, cy + 104);
  zonas.push({ x: bx, y: cy - 110, w: W - bx - MARGEN, h: 230, href: "#/balance" });

  // Los datos: dos columnas, sin cajas
  const colW = (W - MARGEN * 2 - 60) / 2, filaH = 145, y0 = 560;
  for (const [i, x] of d.items.entries()) {
    const col = i % 2, fila = Math.floor(i / 2);
    const px = MARGEN + col * (colW + 60), py = y0 + fila * filaH;
    if (py + filaH > H - 200) break;
    const img = await imagenSvg(forma(x, 160, 44));
    const escalaImg = Math.min(1.4, 44 / (img.height || 44));
    ctx.drawImage(img, px, py, (img.width || 160) * escalaImg, (img.height || 44) * escalaImg);
    ctx.fillStyle = css("--tinta-2"); ctx.font = `600 24px ${TEXTO}`;
    renglones(ctx, x.nombre.toUpperCase(), colW, 1).forEach((t, k) => ctx.fillText(t, px, py + 78 + k * 28));
    ctx.fillStyle = css("--tinta"); ctx.font = `800 54px ${DISPLAY}`;
    ctx.fillText(x.valor, px, py + 128);
    const anchoValor = ctx.measureText(x.valor).width;
    ctx.fillStyle = css("--tinta-2"); ctx.font = `400 24px ${TEXTO}`;
    ctx.fillText(x.unidadCorta, px + anchoValor + 8, py + 128);
    ctx.fillStyle = colorTono(x.tono) === css("--neutro") ? css("--neutro") : css(x.tono === "bueno" ? "--bueno" : "--malo");
    ctx.font = `700 24px ${TEXTO}`;
    ctx.textAlign = "right"; ctx.fillText(`${x.simbolo} ${x.cambio}`, px + colW, py + 128); ctx.textAlign = "left";
    zonas.push({ x: px, y: py, w: colW, h: filaH - 10, href: `#/indicador/${x.id}` });
  }

  // La línea del país, que sigue hacia el futuro
  const ly0 = H - 180, ly1 = H - 120, hoyX = W - 300;
  const t = trazo(d.pulso.map((p) => p[1]), "sube", MARGEN, hoyX, ly0, ly1, 5);
  const [hx, hy] = t.ultimo;
  const imgLinea = await imagenSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="f" x1="0" x2="1"><stop offset="0" stop-color="${css("--pastel")}" stop-opacity=".5"/><stop offset="1" stop-color="${css("--pastel")}" stop-opacity=".04"/></linearGradient></defs>
    <path d="M${hx} ${hy} L${W - MARGEN + 30} ${hy - 50} L${W - MARGEN + 30} ${hy + 50} Z" fill="url(#f)"/>${t.svg}
    <circle cx="${hx}" cy="${hy}" r="9" fill="${css("--fondo")}" stroke="${css("--tinta")}" stroke-width="4"/></svg>`);
  ctx.drawImage(imgLinea, 0, 0);
  ctx.fillStyle = css("--pastel"); ctx.font = `800 30px ${DISPLAY}`;
  ctx.fillText("futuro ✦", hx + 40, hy - 36);
  ctx.fillStyle = css("--tinta-2"); ctx.font = `600 22px ${TEXTO}`; ctx.textAlign = "center";
  ctx.fillText("hoy", hx, hy + 36); ctx.textAlign = "left";
  zonas.push({ x: MARGEN, y: ly0 - 40, w: hoyX - MARGEN, h: ly1 - ly0 + 60, href: "#/pulso" });
  zonas.push({ x: hoyX, y: ly0 - 60, w: W - hoyX, h: ly1 - ly0 + 100, href: "#/s/futuro" });

  // Pie: fuentes y link
  ctx.fillStyle = css("--tinta-2"); ctx.font = `400 22px ${TEXTO}`;
  ctx.fillText("Fuentes: INDEC, BCRA, Ministerio de Economía, Secretaría de Trabajo, UCA y FMI.", MARGEN, H - 58);
  ctx.fillText("Verde = mejoró · coral = empeoró (sea que el número suba o baje).", MARGEN, H - 28);
  return { lienzo, zonas };
}

export async function pantallaHoy(contenedor, r) {
  const visibles = r.indicadores.filter((i) => !i.solo_comparacion);
  const series = await todasLasSeries(visibles);
  const p = prefs();
  const { fijos, extra } = seisDelInicio(r);
  let elegidos = (p.hoyElegidos || [...fijos, ...extra].map((i) => i.id)).filter((id) => visibles.some((i) => i.id === id)).slice(0, 8);
  const calculo = calcularPulso(visibles, series);
  const actual = calcularNotas(calculo, visibles, p.pesos).at(-1);
  const dias = p.diasContador || 30;
  const g = clasificar(visibles, series, dias);
  const hoy = new Date();

  const vista = el("div", { class: "hoy-vista" });
  const chips = el("div", { class: "chips" });
  const botones = el("div", { class: "hoy-botones" });

  async function armar() {
    const d = {
      fecha: `${hoy.getDate()} de ${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][hoy.getMonth()]} de ${hoy.getFullYear()}`,
      nota: actual.nota == null ? "—" : numero(actual.nota, 1), gobierno: actual.nombre,
      tonoNota: actual.nota == null ? "quieto" : actual.nota >= 5.5 ? "bueno" : actual.nota <= 4.5 ? "malo" : "neutro",
      buenos: g.bueno.length, malos: g.malo.length, dias, textoPulso: textoPulso(calculo.pulso.at(-1)?.[1]),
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
    const archivo = new File([blob], "argentina-hoy.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: "Argentina hoy", text: `Cómo viene el país. Para ver la historia de cada dato: ${link}` }); } catch { /* lo cancelaste */ }
    } else descargar(blob);
  };
  const descargar = (blob) => {
    const a = el("a", { href: URL.createObjectURL(blob), download: "argentina-hoy.png" });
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
  const linkVivo = () => `${location.origin}${location.pathname}?plazo=${plazo}`;
  const nombrePlazo = () => PERIODOS.find((x) => x.id === plazo)?.corto.toLowerCase() || "";
  const mandarVivo = async () => {
    const texto = plazo === "def" ? "Cómo viene Argentina, con datos oficiales que se actualizan solos:" : `Cómo viene Argentina en ${nombrePlazo()}, con datos oficiales que se actualizan solos:`;
    if (navigator.share) { try { await navigator.share({ title: "Argentina en números", text: texto, url: linkVivo() }); } catch { /* lo cancelaste */ } return; }
    try { await navigator.clipboard.writeText(`${texto} ${linkVivo()}`); aviso("Link copiado"); } catch { aviso(linkVivo()); }
  };
  const elegirPlazo = el("select", { "aria-label": "Plazo con el que se abre", onchange: (e) => { plazo = e.target.value; } },
    PERIODOS.map((x) => { const o = el("option", { value: x.id, text: x.corto }); o.selected = x.id === plazo; return o; }));
  const vivo = el("section", { class: "hoy-vivo" },
    el("h2", { text: "Mandar la app en vivo" }),
    el("p", { text: "Un link que abre la app con los datos del día en que lo abran (no una foto de hoy), mirando todo en el plazo que elijas. Después pueden cambiarlo." }),
    el("div", { class: "orden-lista" }, el("label", { class: "orden-campo" }, el("span", { text: "Plazo" }), elegirPlazo)),
    el("button", { type: "button", class: "boton-principal", onclick: mandarVivo }, "Compartir link vivo"));

  poner(contenedor, vivo,
    el("h2", { class: "hoy-subtitulo", text: "O una imagen de hoy" }),
    el("p", { class: "pista" }, "Tocá cualquier dato de la imagen para ver su historia; el abanico de la línea lleva a lo que se espera."),
    vista, botones,
    el("details", { class: "mas" }, el("summary", { text: `Elegir qué datos van (${elegidos.length} de 8)` }), chips));
}
