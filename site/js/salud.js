/* Salud del país: las cuentas del "vuelo de la semana" (la historia animada que trae el avión). Todo sale de reglas
   fijas sobre los datos publicados: no hay IA ni opinión. Lo mismo para Argentina y Uruguay (cada uno con sus datos).

   Para cada dato que tiene un "mejor" (sube o baja) se miran tres cosas, todas de 0 a 1 (1 = lo mejor):
   - dónde está: qué tan alto o bajo está hoy comparado con toda su historia desde 2016 (percentil);
   - corto plazo: cuánto se movió en 3 meses, comparado con lo que suele moverse en 3 meses;
   - largo plazo: lo mismo en 3 años.
   La salud de cada dato = mitad "dónde está" + un cuarto cada plazo. La nota del país (0 a 10) es el promedio pesado
   por la importancia de cada dato (PESOS, a la vista en la historia). Quien elige los pesos influye en el resultado:
   por eso se muestran. */
import { GOBIERNOS, MESES, numero } from "./util.js";

/** Importancia de cada dato (1 = normal). Lo que toca la vida diaria pesa más que lo financiero. */
export const PESOS = {
  inflacion_mensual: 3, salario_real: 3, pobreza: 3, emae: 3,
  desempleo: 2.5, inflacion_interanual: 2, informalidad: 2, empleo_registrado: 2, asalariados_privados: 2, jubilacion_minima_real: 2,
  resultado_financiero: 2, reservas: 2, riesgo_pais: 2, homicidios: 2, homicidios_tasa: 2,
  resultado_primario: 1.5, deuda_pbi: 1.5, industria: 1.5, consumo: 1.5, inversion: 1.5, gini: 1.5, tasa_empleo: 1.5,
  // Acumulados (siempre suben por cómo se cuentan): casi no pesan
  inversiones_rigi: 0.3, rigi_proyectos: 0.3,
};
const peso = (id) => PESOS[id] ?? 1;

/** Los pétalos de la flor: áreas agrupadas en 7 partes de la vida del país. */
export const PETALOS = [
  ["precios", "Precios", ["precios"]], ["bolsillo", "Bolsillo", ["bolsillo"]], ["trabajo", "Trabajo", ["social"]],
  ["produccion", "Producción", ["actividad", "comercio"]], ["estado", "Cuentas públicas", ["estado", "deuda"]],
  ["confianza", "Confianza", ["dinero"]], ["seguridad", "Seguridad", ["seguridad"]], ["educacion", "Educación", ["educacion"]],
];

// ---------- herramientas ----------
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mesIndice = (f) => Number(f.slice(0, 4)) * 12 + Number(f.slice(5, 7)) - 1;
const nombreMes = (f) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
const desvio = (xs) => { if (xs.length < 6) return null; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || null; };

/** Un valor por mes (el último del mes), como [[índiceDeMes, valor, fecha]]. */
function mensual(puntos) {
  const por = new Map();
  for (const [f, v] of puntos || []) if (v != null) por.set(mesIndice(f), [mesIndice(f), v, f]);
  return [...por.values()].sort((a, b) => a[0] - b[0]);
}
/** El valor de hace 'meses' meses (o el anterior más cercano). */
function hace(m, meses) {
  const objetivo = m.at(-1)[0] - meses;
  let v = null;
  for (const p of m) { if (p[0] <= objetivo) v = p; else break; }
  return v;
}
/** Cuánto suele moverse el dato en 'meses' meses (desvío de todos los cambios de ese largo). */
function movimientoTipico(m, meses) {
  const porMes = new Map(m.map((p) => [p[0], p[1]])), cambios = [];
  for (const [i, v] of m) { const antes = porMes.get(i - meses); if (antes != null) cambios.push(v - antes); }
  return desvio(cambios);
}

/** Lectura de un dato: posición, corto y largo plazo (0 a 1), y lo necesario para explicarlo. */
function leerDato(ind, puntos) {
  const o = ind.mejor === "sube" ? 1 : ind.mejor === "baja" ? -1 : 0;
  const m = mensual(puntos);
  if (!o || m.length < 2) return null;
  const hoy = m.at(-1), valores = m.map((p) => p[1]);
  const debajo = valores.filter((v) => v < hoy[1]).length, iguales = valores.filter((v) => v === hoy[1]).length;
  const percentil = valores.length >= 8 ? (debajo + iguales / 2) / valores.length : 0.5;
  const pos = o > 0 ? percentil : 1 - percentil;
  const plazo = (meses) => {
    // Si el dato sale cada más tiempo que el plazo (anual, semestral), se compara con el dato anterior
    const base = hace(m, meses) || (m.length > 1 ? m.at(-2) : null);
    if (!base || base === hoy) return { valor: 0.5, cambio: 0, base: null };
    const cambio = hoy[1] - base[1], tipico = movimientoTipico(m, Math.max(meses, hoy[0] - base[0]));
    const z = tipico ? cambio / tipico : Math.sign(cambio);
    return { valor: lim(0.5 + (o * lim(z, -2, 2)) / 4), cambio, base, z };
  };
  const corto = plazo(3), largo = plazo(36);
  return { ind, id: ind.id, w: peso(ind.id), o, m, hoy, pos, corto, largo, salud: 0.5 * pos + 0.25 * corto.valor + 0.25 * largo.valor };
}

/** Todo lo que necesita la historia: nota, plazos, pétalos, aportes, tema, hoy-vs-mañana y lo que viene. */
export function saludDelPais(r, series, hoy = new Date()) {
  const lecturas = r.indicadores.filter((i) => !i.oculto && !i.solo_comparacion).map((i) => leerDato(i, series[i.id])).filter(Boolean);
  const promedio = (lista, clave) => { const W = lista.reduce((a, x) => a + x.w, 0); return W ? lista.reduce((a, x) => a + x.w * clave(x), 0) / W : 0.5; };
  const nota = 10 * promedio(lecturas, (x) => x.salud), corto = 10 * promedio(lecturas, (x) => x.corto.valor), largo = 10 * promedio(lecturas, (x) => x.largo.valor);
  const petalos = PETALOS.map(([id, nombre, areas]) => { const l = lecturas.filter((x) => areas.includes(x.ind.area));
    return { id, nombre, n: l.length, valor: l.length ? promedio(l, (x) => x.salud) : null }; }).filter((p) => p.n);
  // Lo que más movió la nota en el corto plazo: peso × cuánto se apartó de "igual"
  const aportes = lecturas.map((x) => ({ ...x, aporte: x.w * (x.corto.valor - 0.5) })).filter((x) => Math.abs(x.aporte) > 0.05)
    .sort((a, b) => Math.abs(b.aporte) - Math.abs(a.aporte)).slice(0, 3);
  const semana = semanaDelAnio(hoy);
  return {
    nota, corto, largo, palabra: palabra(nota, corto), petalos, aportes, lecturas, semana,
    tema: temaDeLaSemana(lecturas, r, series, semana),
    hoyManana: hoyContraManana(r, series),
    proximos: proximosDatos(r, hoy),
  };
}

function palabra(nota, corto) {
  const nivel = nota >= 6.5 ? "sano" : nota >= 4.5 ? "regular" : "delicado";
  const rumbo = corto >= 5.8 ? "mejorando" : corto <= 4.2 ? "empeorando" : "estable";
  return { nivel, rumbo, texto: `${nivel} y ${rumbo}` };
}

/** Semana del año (ISO): el número de la edición. */
export function semanaDelAnio(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { anio: t.getUTCFullYear(), numero: Math.ceil(((t - inicio) / 864e5 + 1) / 7) };
}

// ---------- El tema de la semana ----------
// Cada semana mira el país con una lente distinta, en rueda: el pasado, el futuro, lo estancado, las tendencias y
// los récords. Dentro de la lente gana el dato más importante que más se movió. Si esa semana la lente no tiene nada
// para decir, pasa a la siguiente.
const LENTES = ["pasado", "futuro", "estancado", "tendencia", "record"];
const NOMBRE_LENTE = { pasado: "Mirando atrás", futuro: "Mirando adelante", estancado: "Lo que no se mueve", tendencia: "La tendencia", record: "Récord" };
const nombreCorto = (ind) => ind.nombre.replace(/ \(.*?\)/g, "");
const valorTexto = (ind, v) => { const u = ind.unidad.trim(), n = numero(v, ind.decimales ?? 1);
  return /^%/.test(u) ? `${n}%` : u.length <= 22 ? `${n} ${u}` : `${n} (${u})`; };

function temaDeLaSemana(lecturas, r, series, semana) {
  const candidatos = {
    pasado: lecturas.filter((x) => x.m.length >= 48).map((x) => {
      const base = hace(x.m, 60) || x.m[0], tipico = movimientoTipico(x.m, x.hoy[0] - base[0]);
      const z = tipico ? (x.hoy[1] - base[1]) / tipico : 0, mejor = x.o * (x.hoy[1] - base[1]) > 0;
      const anios = Math.round((x.hoy[0] - base[0]) / 12);
      return { x, score: x.w * Math.min(Math.abs(z), 3), marcas: [base, x.hoy], tono: mejor ? "bueno" : "malo",
        titulo: `${nombreCorto(x.ind)}: ${mejor ? "mejor" : "peor"} que hace ${anios} años`,
        frase: `Hoy ${valorTexto(x.ind, x.hoy[1])} (${nombreMes(x.hoy[2])}); hace ${anios} años, ${valorTexto(x.ind, base[1])}.` };
    }),
    futuro: (() => {
      const esp = r.indicadores.find((i) => i.id === "inflacion_esperada"), act = r.indicadores.find((i) => i.id === "inflacion_interanual");
      if (!esp?.estado.ultimo_valor || !act?.estado.ultimo_valor) return [];
      const e = esp.estado.ultimo_valor, a = act.estado.ultimo_valor, mejor = e < a;
      const x = lecturas.find((l) => l.id === "inflacion_interanual") || { ind: act, m: mensual(series.inflacion_interanual), w: 2 };
      return [{ x, score: 2.5, tono: mejor ? "bueno" : "malo", futuro: e,
        titulo: mejor ? "Se espera menos inflación" : "Se espera más inflación",
        frase: `Hoy los precios suben ${numero(a, 1)}% por año. Los economistas esperan ${numero(e, 1)}% para los próximos 12 meses (es una opinión, no un dato).` }];
    })(),
    estancado: lecturas.filter((x) => x.m.length >= 40 && x.pos < 0.45 && Math.abs(x.largo.z ?? 9) < 0.3).map((x) => ({
      x, score: x.w * (1 - x.pos), tono: "neutro", marcas: [hace(x.m, 36), x.hoy].filter(Boolean),
      titulo: `${nombreCorto(x.ind)}: tres años sin moverse`,
      frase: `Está en ${valorTexto(x.ind, x.hoy[1])}, casi igual que hace tres años, y por debajo de lo que fue su mejor época.` })),
    tendencia: lecturas.map((x) => {
      const pasos = []; for (let i = x.m.length - 1; i > 0 && pasos.length < 24; i--) pasos.push(Math.sign(x.m[i][1] - x.m[i - 1][1]));
      let k = 0; while (k < pasos.length && pasos[k] === pasos[0] && pasos[0] !== 0) k++;
      const mejor = x.o * pasos[0] > 0, unidad = x.ind.frecuencia === "trimestral" ? "trimestres" : x.ind.frecuencia === "anual" ? "años" : "meses";
      return k >= 4 ? { x, score: x.w * Math.min(k, 12) / 4, tono: mejor ? "bueno" : "malo", desde: x.m.length - 1 - k,
        titulo: `${nombreCorto(x.ind)}: ${k} ${unidad} seguidos ${pasos[0] > 0 ? "subiendo" : "bajando"}`,
        frase: mejor ? `Va en la buena dirección hace ${k} ${unidad}. Hoy: ${valorTexto(x.ind, x.hoy[1])}.` : `Va en la mala dirección hace ${k} ${unidad}. Hoy: ${valorTexto(x.ind, x.hoy[1])}.` } : null;
    }).filter(Boolean),
    record: lecturas.filter((x) => x.m.length >= 24).map((x) => {
      const vs = x.m.map((p) => p[1]), max = Math.max(...vs), min = Math.min(...vs);
      if (x.hoy[1] !== max && x.hoy[1] !== min) return null;
      const mejor = (x.hoy[1] === max) === (x.o > 0), desde = x.m[0][2].slice(0, 4);
      return { x, score: x.w * 1.5, tono: mejor ? "bueno" : "malo", marcas: [x.hoy],
        titulo: `${nombreCorto(x.ind)}: el ${mejor ? "mejor" : "peor"} valor desde ${desde}`,
        frase: `${valorTexto(x.ind, x.hoy[1])} en ${nombreMes(x.hoy[2])}: nunca estuvo ${x.hoy[1] === max ? "tan alto" : "tan bajo"} en toda la serie.` };
    }).filter(Boolean),
  };
  const inicio = semana.numero % LENTES.length;
  for (let k = 0; k < LENTES.length; k++) {
    const lente = LENTES[(inicio + k) % LENTES.length], lista = candidatos[lente].sort((a, b) => b.score - a.score);
    if (lista.length) return { lente, nombreLente: NOMBRE_LENTE[lente], ...lista[0], ind: lista[0].x.ind, m: lista[0].x.m };
  }
  return null;
}

// ---------- Hoy contra mañana ----------
// Reglas de manual: cosas que ayudan hoy y cuestan después (o al revés). Solo aparecen si los datos las muestran.
function hoyContraManana(r, series) {
  const est = (id) => r.indicadores.find((i) => i.id === id)?.estado;
  const anual = (id) => { const e = est(id); return e?.hace_un_anio && e.ultimo_valor != null && e.hace_un_anio[1] ? (e.ultimo_valor / e.hace_un_anio[1] - 1) * 100 : null; };
  const reglas = [];
  const dolar = anual("dolar_oficial"), infl = est("inflacion_interanual")?.ultimo_valor;
  if (dolar != null && infl != null && dolar < infl - 5) reglas.push({ titulo: "Dólar que se abarata", hoy: "Frena los precios y abarata lo importado.", manana: "Complica a quien exporta o compite con importados; un atraso así no suele durar.", tono: ["bueno", "malo"] });
  if (dolar != null && infl != null && dolar > infl + 5) reglas.push({ titulo: "Dólar que se encarece", hoy: "Empuja los precios para arriba.", manana: "Ayuda a exportar y a competir con lo importado.", tono: ["malo", "bueno"] });
  const deuda = anual("deuda_total");
  if (deuda != null && deuda > 5) reglas.push({ titulo: "Más deuda", hoy: `La deuda creció ${numero(deuda, 0)}% en un año: financia gastos de hoy.`, manana: "Son más intereses para pagar en los próximos años.", tono: ["neutro", "malo"] });
  const intereses = anual("intereses_deuda");
  if (intereses != null && intereses > 10) reglas.push({ titulo: "Más intereses", hoy: `Los intereses de la deuda subieron ${numero(intereses, 0)}% en un año.`, manana: "Es plata que no va a otras cosas (obras, salud, educación).", tono: ["malo", "malo"] });
  const reservas = anual("reservas");
  if (reservas != null && reservas > 10) reglas.push({ titulo: "Más reservas", hoy: `El Banco Central tiene ${numero(reservas, 0)}% más dólares que hace un año.`, manana: "Más colchón ante un golpe: baja el riesgo de una devaluación brusca.", tono: ["bueno", "bueno"] });
  if (reservas != null && reservas < -10) reglas.push({ titulo: "Menos reservas", hoy: `El Banco Central tiene ${numero(-reservas, 0)}% menos dólares que hace un año.`, manana: "Menos colchón: si llega un golpe de afuera, hay menos para amortiguarlo.", tono: ["malo", "malo"] });
  const fin = est("resultado_financiero")?.ultimo_valor;
  if (fin != null && fin < 0) reglas.push({ titulo: "Déficit", hoy: "El Estado gasta más de lo que recauda: sostiene gastos y obras.", manana: "La diferencia se cubre con deuda, que hay que pagar después.", tono: ["neutro", "malo"] });
  const sal = anual("salario_real");
  if (sal != null && sal > 2) reglas.push({ titulo: "Sueldos que recuperan", hoy: `El salario rinde ${numero(sal, 1)}% más que hace un año: más consumo.`, manana: "Para que dure tiene que acompañarlo la producción; si no, empuja precios.", tono: ["bueno", "neutro"] });
  if (sal != null && sal < -2) reglas.push({ titulo: "Sueldos que pierden", hoy: `El salario rinde ${numero(-sal, 1)}% menos que hace un año: menos consumo.`, manana: "Frena el comercio y la actividad de los próximos meses.", tono: ["malo", "malo"] });
  return reglas.slice(0, 2);
}

// ---------- Lo que viene ----------
function proximosDatos(r, hoy) {
  const desde = hoy.toISOString().slice(0, 10), hasta = new Date(hoy.getTime() + 21 * 864e5).toISOString().slice(0, 10);
  const lista = r.indicadores.filter((i) => !i.oculto && !i.solo_comparacion && i.estado.proximo_dato)
    .map((i) => ({ ind: i, fecha: i.estado.proximo_dato < desde ? desde : i.estado.proximo_dato }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  // Los que salen en las próximas 3 semanas, los más importantes primero; si no hay, los 3 que salen antes
  const cerca = lista.filter((x) => x.fecha <= hasta).sort((a, b) => peso(b.ind.id) - peso(a.ind.id) || a.fecha.localeCompare(b.fecha));
  return (cerca.length ? cerca.slice(0, 4) : lista.slice(0, 3)).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Para "cómo se calculó": los gobiernos no entran en la nota, pero sí se dice desde cuándo hay datos. */
export const desdeCuando = () => `Datos desde 2016. Gobierno actual: ${GOBIERNOS.at(-1).nombre}.`;
