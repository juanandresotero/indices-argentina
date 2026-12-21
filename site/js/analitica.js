/* Cuentas de las herramientas para jugar con los datos (Futuro): sin pantallas ni dependencias, para poder probarlas solas.
   Una serie es [[fecha ISO, valor], ...] ordenada por fecha. */

/** Un valor por mes ("AAAA-MM" → último valor del mes), con los meses sin dato rellenos con el anterior
 *  (así un dato trimestral o anual se puede poner al lado de uno mensual). */
export function mensualizar(puntos) {
  const porMes = new Map();
  for (const [f, v] of puntos || []) if (v != null) porMes.set(f.slice(0, 7), v);
  if (!porMes.size) return [];
  const meses = [...porMes.keys()].sort();
  const salida = [];
  let [a, m] = meses[0].split("-").map(Number), ultimo = null;
  const fin = meses.at(-1);
  for (;;) {
    const clave = `${a}-${String(m).padStart(2, "0")}`;
    if (porMes.has(clave)) ultimo = porMes.get(clave);
    salida.push([clave, ultimo]);
    if (clave === fin) return salida;
    m += 1; if (m > 12) { m = 1; a += 1; }
  }
}

/** Cambio contra 12 meses antes, mes a mes: relativo si la serie es siempre positiva, en puntos si no
 *  (el resultado fiscal o el saldo comercial pasan por cero). Así la tendencia de fondo no engaña. */
export function cambiosAnuales(mensual) {
  const positiva = mensual.every(([, v]) => v > 0);
  const salida = [];
  for (let k = 12; k < mensual.length; k++) {
    const [f, v] = mensual[k], v0 = mensual[k - 12][1];
    salida.push([f, positiva ? v / v0 - 1 : v - v0]);
  }
  return salida;
}

/** Correlación de Pearson (−1 a 1) entre dos listas del mismo largo; null si no alcanza o una no se mueve. */
export function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3 || ys.length !== n) return null;
  const mx = xs.reduce((s, x) => s + x, 0) / n, my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let k = 0; k < n; k++) { const dx = xs[k] - mx, dy = ys[k] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/** ¿Se mueven juntos? Compara los cambios anuales de A y B, y también corridos hasta `maximo` meses (desfase > 0:
 *  A se adelanta a B). Solo cuenta los meses en que los dos se midieron de verdad: un dato anual puesto al lado de uno
 *  mensual no se repite 12 veces (eso inflaba la cantidad de datos y la confianza). Devuelve { n, r (mismo mes),
 *  mejor: { desfase, r } } o null si hay menos de `minimo` mediciones en común. */
export function seMuevenJuntos(a, b, { minimo = 24, maximo = 12 } = {}) {
  const medidos = (puntos) => new Set((puntos || []).filter(([, v]) => v != null).map(([f]) => f.slice(0, 7)));
  const ra = medidos(a), rb = medidos(b);
  const ca = new Map(cambiosAnuales(mensualizar(a))), cb = cambiosAnuales(mensualizar(b));
  const con = (desfase) => {
    const xs = [], ys = [];
    for (const [f, y] of cb) {
      const fa = restarMesesClave(f, desfase), x = ca.get(fa);
      if (x != null && y != null && rb.has(f) && ra.has(fa)) { xs.push(x); ys.push(y); }
    }
    return { n: xs.length, r: xs.length >= minimo ? pearson(xs, ys) : null };
  };
  const mismo = con(0);
  if (mismo.r == null) return null;
  let mejor = { desfase: 0, r: mismo.r };
  for (let d = -maximo; d <= maximo; d++) {
    const x = con(d);
    if (x.r != null && Math.abs(x.r) > Math.abs(mejor.r) + 1e-9) mejor = { desfase: d, r: x.r };
  }
  return { n: mismo.n, r: mismo.r, mejor };
}

function restarMesesClave(clave, meses) {
  const [a, m] = clave.split("-").map(Number), total = a * 12 + (m - 1) - meses;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Cada valor como su lugar entre el mínimo (0) y el máximo (100) del tramo: dos datos de unidades distintas
 *  quedan en la misma escala. */
export function aEscala100(puntos) {
  const vs = puntos.map(([, v]) => v).filter((v) => v != null);
  const min = Math.min(...vs), max = Math.max(...vs);
  return puntos.map(([f, v]) => [f, v == null ? null : max === min ? 50 : ((v - min) / (max - min)) * 100]);
}

/** Cuánto mejoró por año entre dos valores (negativo: empeoró). En puntos si es un porcentaje; si no, relativo y
 *  compuesto por año. Sirve para comparar un gobierno de 4 años con un año suelto. */
export function mejoraPorAnio({ ini, fin, anios, mejor, enPuntos }) {
  if (ini == null || fin == null || !mejor || !(anios > 0)) return null;
  const signo = mejor === "sube" ? 1 : -1;
  if (enPuntos || ini <= 0 || fin <= 0) return (signo * (fin - ini)) / anios;
  return signo * ((fin / ini) ** (1 / anios) - 1);
}

/** Quién mejoró más: "A", "B" o "=" (empate si la diferencia es chica frente a la mayor). */
export function ganador(mA, mB, tolerancia = 0.1) {
  if (mA == null || mB == null) return null;
  const mayor = Math.max(Math.abs(mA), Math.abs(mB));
  if (mayor === 0 || Math.abs(mA - mB) <= tolerancia * mayor) return "=";
  return mA > mB ? "A" : "B";
}

/* ---------- Calculadora "¿qué pasaría si?" (solo aritmética: no es un pronóstico) ---------- */

/** Inflación acumulada (en %) con una inflación mensual pareja. */
export const acumulada = (mensualPct, meses) => ((1 + mensualPct / 100) ** meses - 1) * 100;

/** Cuánto gana (+) o pierde (−) de poder de compra, en %, algo que subió `subaPct` con precios que subieron `inflPct`. */
export const real = (subaPct, inflPct) => ((1 + subaPct / 100) / (1 + inflPct / 100) - 1) * 100;

/** Lo que rinde en `meses` un plazo fijo renovado cada mes a una tasa nominal anual (TNA, en %). */
export const plazoFijo = (tnaPct, meses) => ((1 + tnaPct / 100 / 12) ** meses - 1) * 100;

/* ---------- Avisos y calendario ---------- */

/** ¿Se cumplió un aviso "avisame cuando…"? condicion: "sube" (pasa de) o "baja" (baja de) el valor elegido. */
export const cumpleAviso = (condicion, umbral, valor) => valor != null && (condicion === "sube" ? valor >= umbral : valor <= umbral);

/** Lo que suele moverse un dato de un período al siguiente (desvío de los últimos `n` cambios), alrededor del último
 *  valor: si el próximo cae fuera, es noticia. null si hay pocos datos. */
export function rangoEsperable(valores, n = 24) {
  const vs = valores.filter((v) => v != null).slice(-(n + 1));
  if (vs.length < 6) return null;
  const cambios = vs.slice(1).map((v, k) => v - vs[k]), m = cambios.reduce((a, b) => a + b, 0) / cambios.length;
  const desvio = Math.sqrt(cambios.reduce((a, c) => a + (c - m) ** 2, 0) / cambios.length);
  const ultimo = vs.at(-1);
  return { bajo: ultimo - desvio, alto: ultimo + desvio, desvio };
}

/* ---------- ¿Mi sueldo le ganó a la inflación? ---------- */

/** Inflación acumulada (en %) desde el mes `desde` ("AAAA-MM", el del sueldo viejo) hasta el último mes con dato:
 *  se encadenan las inflaciones de los meses siguientes. Devuelve { pct, hasta } o null si no hay datos. */
export function inflacionDesde(serieMensual, desde) {
  const meses = serieMensual.filter(([f, v]) => f.slice(0, 7) > desde && v != null);
  if (!meses.length || !serieMensual.some(([f]) => f.slice(0, 7) <= desde)) return null;
  return { pct: (meses.reduce((a, [, v]) => a * (1 + v / 100), 1) - 1) * 100, hasta: meses.at(-1)[0].slice(0, 7) };
}

/** Un número escrito como se escribe acá: "1.800" es mil ochocientos, "1,5" es uno y medio, "1.234,56" y "800000"
 *  también; "2.5" (un solo punto con uno o dos decimales) se toma como decimal. NaN si no es un número. */
export function leerNumero(texto) {
  let t = String(texto ?? "").trim().replace(/\s|\$|%/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  return t === "" ? NaN : Number(t);
}
