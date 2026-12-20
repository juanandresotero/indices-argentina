/* Cruces que explican: cuentas entre dos o más indicadores que dan una conclusión simple (no correlaciones).
   Cada cruce devuelve { id, titulo, frase, tono, cuenta, ids } o null si los datos no alcanzan. Son cuentas, no
   pronósticos: la frase dice lo que pasó, con los números del último dato disponible.

   Elegidos (y probados con los datos reales) en la auditoría de diciembre 2026. Se descartaron, por engañosos: base
   monetaria contra inflación (la causa va al revés), brecha contra inflación esperada, "reservas netas" armadas a mano,
   y cualquier comparación del sueldo en dólares contra dic-2023 (el salto de la devaluación exagera todo). */
import { numero, MESES, GOBIERNOS } from "./util.js";
import { esArgentina } from "./pais.js";

// El mes antes de que asumiera el gobierno actual (nov 2023 en Argentina, feb 2025 en Uruguay)
const BASE_GOB = (() => { const d = GOBIERNOS.at(-1).desde; const t = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 2; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; })();
const SUELDOS = esArgentina ? "los sueldos en blanco" : "los sueldos";
const SUELDO = esArgentina ? "el sueldo en blanco" : "el sueldo";

// ---------- herramientas ----------
const mesDe = (f) => f.slice(0, 7);
const nombreMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const correr = (m, n) => { const t = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
const pct = (x, d = 1) => `${numero(Math.abs(x), d)}%`;
const signo = (x, d = 1) => `${x >= 0 ? "+" : "−"}${numero(Math.abs(x), d)}`;

/** Una serie por mes: el promedio del mes (para diarias) o el dato del mes. */
function porMes(puntos = []) {
  const suma = new Map();
  for (const [f, v] of puntos) { const m = mesDe(f), s = suma.get(m) || [0, 0]; s[0] += v; s[1]++; suma.set(m, s); }
  return new Map([...suma].sort().map(([m, [t, n]]) => [m, t / n]));
}
/** Índice de precios (1 = el primer mes) encadenando la inflación mensual. */
function indicePrecios(inflacion) {
  const salida = new Map(); let p = 1;
  for (const [m, v] of porMes(inflacion)) { p *= 1 + v / 100; salida.set(m, p); }
  return salida;
}
const ultimoMes = (mapa) => [...mapa.keys()].at(-1);

// ---------- los cruces ----------

/** ¿El sueldo le gana a los precios? */
function sueldoContraPrecios(s) {
  const sal = porMes(s.salario_real), P = indicePrecios(s.inflacion_mensual), m = ultimoMes(sal);
  if (!m || !sal.has(correr(m, -12)) || !P.has(m) || !P.has(correr(m, -12))) return null;
  const real = (sal.get(m) / sal.get(correr(m, -12)) - 1) * 100, precios = (P.get(m) / P.get(correr(m, -12)) - 1) * 100;
  const nominal = ((1 + real / 100) * (1 + precios / 100) - 1) * 100;
  const [pico, valorPico] = [...sal].reduce((a, b) => (b[1] > a[1] ? b : a));
  const antes = sal.get(BASE_GOB), desdePico = (sal.get(m) / valorPico - 1) * 100;
  const resultado = Math.abs(real) < 0.5 ? "empataron" : real > 0 ? `le ganaron por ${pct(real)}` : `perdieron por ${pct(real)}`;
  return { id: "sueldo-precios", titulo: "¿El sueldo le gana a los precios?", tono: Math.abs(real) < 0.5 ? "quieto" : real > 0 ? "bueno" : "malo", ids: ["salario_real", "inflacion_mensual"],
    frase: `En el último año (a ${nombreMes(m)}) ${SUELDOS} subieron ${pct(nominal)} y los precios ${pct(precios)}: ${resultado}.`
      + (antes ? ` El poder de compra está ${pct((sal.get(m) / antes - 1) * 100)} ${sal.get(m) >= antes ? "arriba" : "abajo"} de ${nombreMes(BASE_GOB)}, antes de que asumiera ${GOBIERNOS.at(-1).nombre}` : "")
      + (desdePico < -1 ? ` y ${pct(desdePico)} abajo de su mejor momento (${nombreMes(pico)}).` : "."),
    cuenta: "Salario real contra el de 12 meses antes. La suba en pesos sale de sumarle la inflación de esos 12 meses (encadenando la inflación mensual)." };
}

/** ¿El plazo fijo le ganó a la inflación? (mirando para atrás, renovándolo todos los meses) */
function plazoFijoContraInflacion(s) {
  const tasa = porMes(s.tasa_plazo_fijo), infl = porMes(s.inflacion_mensual), m = ultimoMes(infl);
  if (!m) return null;
  const doce = (fin) => { let g = 1, p = 1;
    for (let k = 11; k >= 0; k--) { const mm = correr(fin, -k), t = tasa.get(correr(mm, -1)) ?? tasa.get(mm), i = infl.get(mm); if (t == null || i == null) return null; g *= 1 + t / 1200; p *= 1 + i / 100; }
    return { gano: (g - 1) * 100, precios: (p - 1) * 100, real: (g / p - 1) * 100 }; };
  const hoy = doce(m);
  if (!hoy) return null;
  let ganadas = 0, total = 0;
  for (const mm of infl.keys()) { const x = mm >= "2017-01" ? doce(mm) : null; if (x) { total++; if (x.real > 0) ganadas++; } }
  return { id: "plazo-fijo", titulo: "¿El plazo fijo le ganó a la inflación?", tono: hoy.real >= 0 ? "bueno" : "malo", ids: ["tasa_plazo_fijo", "inflacion_mensual"],
    frase: `Quien renovó un plazo fijo todo el último año (a ${nombreMes(m)}) ganó ${pct(hoy.gano)}; los precios subieron ${pct(hoy.precios)}: ${hoy.real >= 0 ? "ganó" : "perdió"} ${pct(hoy.real)} de poder de compra.`
      + (total >= 24 ? ` Desde 2016 le ganó a la inflación en ${ganadas} de ${total} períodos de 12 meses.` : ""),
    cuenta: "Cada mes se cobra la tasa anual del mes anterior dividida 12 y se renueva todo; contra la inflación de esos mismos 12 meses. Aproximado: tasa promedio de los bancos, sin impuestos." };
}

/** ¿Cuánto del superávit se va en intereses? */
function interesesContraSuperavit(s) {
  const prim = porMes(s.resultado_primario), int = porMes(s.intereses_deuda), m = ultimoMes(prim);
  if (!m || !int.has(m) || prim.get(m) <= 0) return null;
  const hoy = (int.get(m) / prim.get(m)) * 100, antes = prim.get(correr(m, -12)) > 0 && int.has(correr(m, -12)) ? (int.get(correr(m, -12)) / prim.get(correr(m, -12))) * 100 : null;
  const tono = antes == null || Math.abs(hoy - antes) < 5 ? "quieto" : hoy > antes ? "malo" : "bueno";
  return { id: "intereses", titulo: "¿Cuánto del superávit se va en intereses?", tono, ids: ["resultado_primario", "intereses_deuda", "resultado_financiero"],
    frase: `De cada $100 de superávit primario de los últimos 12 meses (a ${nombreMes(m)}), $${numero(Math.min(hoy, 999), 0)} se fueron en intereses de la deuda${antes != null ? `; un año antes eran $${numero(antes, 0)}` : ""}.`
      + (hoy > 100 ? " Es decir: los intereses superan lo que sobra, y el resultado final es déficit." : ""),
    cuenta: `Intereses de la deuda dividido el superávit primario (lo que sobra antes de pagar intereses), sumando 12 meses y en pesos de hoy. ${esArgentina ? "Solo el Estado nacional." : "Gobierno Central y BPS."}` };
}

/** ¿El ajuste salió de recortar obra pública? (con una fecha base fija: nov 2023) */
function ajusteEInversion(s) {
  const prim = porMes(s.resultado_primario), inv = porMes(s.inversion_publica), m = ultimoMes(prim), base = BASE_GOB;
  if (!m || !prim.has(base) || !inv.has(base) || !inv.has(m) || m <= base) return null;
  const mejora = prim.get(m) - prim.get(base), recorte = inv.get(base) - inv.get(m);
  if (mejora <= 0 || recorte <= 0) return null;
  const parte = Math.round((recorte / mejora) * 10);
  return { id: "ajuste-inversion", titulo: "¿Cuánto del ajuste vino de la obra pública?", tono: "neutro", ids: ["resultado_primario", "inversion_publica"],
    frase: `Desde ${nombreMes(base)}, el superávit primario de 12 meses mejoró $${numero(mejora, 1)} billones (de hoy). En el mismo período la inversión pública cayó $${numero(recorte, 1)} billones: equivale a unos ${parte} de cada 10 pesos de esa mejora.`,
    cuenta: "Cambio del superávit primario y de la inversión pública nacional desde noviembre 2023 (el mes antes de asumir el gobierno actual), sumando 12 meses y en pesos de hoy. Es una cuenta de proporciones: no dice que el recorte 'causó' el superávit (también cambiaron otros gastos e ingresos)." };
}

/** Sueldo en dólares y dólar barato: dos caras de lo mismo */
function sueldoEnDolares(s) {
  const sal = porMes(s.salario_real), P = indicePrecios(s.inflacion_mensual), dol = porMes(s.dolar_oficial), m = ultimoMes(sal);
  const nominal = new Map([...sal].filter(([k]) => P.has(k) && dol.has(k)).map(([k, v]) => [k, (v * P.get(k)) / dol.get(k)]));
  const a = correr(m || "", -12);
  if (!m || !nominal.has(m) || !nominal.has(a)) return null;
  const cambio = (nominal.get(m) / nominal.get(a) - 1) * 100;
  const dolarReal = (dol.get(m) / P.get(m)) / (dol.get(a) / P.get(a)) * 100 - 100;
  const valores = [...nominal.values()].sort((x, y) => y - x), puesto = valores.indexOf(nominal.get(m)) + 1;
  return { id: "sueldo-dolares", titulo: "El sueldo en dólares (y el dólar barato)", tono: "neutro", ids: ["salario_real", "dolar_oficial", "inflacion_mensual"],
    frase: `Con ${SUELDO} se compran ${pct(cambio)} ${cambio >= 0 ? "más" : "menos"} ${esArgentina ? "dólares oficiales" : "dólares"} que hace un año (a ${nombreMes(m)})${puesto <= 15 ? `: es uno de los ${puesto <= 5 ? 5 : puesto <= 10 ? 10 : 15} meses más altos desde 2016` : ""}. `
      + `La otra cara: el dólar${esArgentina ? " oficial" : ""} está ${pct(dolarReal)} más ${dolarReal < 0 ? "barato" : "caro"} que hace un año, descontada la inflación. Bueno para quien cobra en pesos y compra afuera; difícil para quien exporta o compite con importados.`,
    cuenta: "Sueldo en pesos (salario real por el índice de precios) dividido el dólar oficial promedio del mes, contra 12 meses antes. Dólar real: dólar dividido el índice de precios. No descuenta la inflación de EE.UU." };
}

/** ¿Los economistas aciertan la inflación? */
function economistasContraInflacion(s) {
  const esp = porMes(s.inflacion_esperada), real = porMes(s.inflacion_interanual), m = ultimoMes(real);
  if (!m || !esp.has(correr(m, -12))) return null;
  const errores = [];
  for (const mm of real.keys()) { const e = esp.get(correr(mm, -12)); if (e != null && mm >= "2017-01") errores.push(real.get(mm) - e); }
  const cortos = errores.filter((x) => x > 0).length, tipico = [...errores.map(Math.abs)].sort((x, y) => x - y)[Math.floor(errores.length / 2)];
  const esperada = esp.get(correr(m, -12)), fue = real.get(m);
  return { id: "economistas", titulo: "¿Los economistas aciertan la inflación?", tono: "neutro", ids: ["inflacion_esperada", "inflacion_interanual"],
    frase: `Hace un año los economistas esperaban ${pct(esperada)} de inflación para los 12 meses siguientes; fue ${pct(fue)} (a ${nombreMes(m)}).`
      + (errores.length >= 24 ? ` Desde 2016 se quedaron cortos en ${cortos} de ${errores.length} casos; el error típico es de ${numero(tipico, 1)} puntos. Conviene leer los pronósticos de la pantalla Futuro con ese margen.` : ""),
    cuenta: "Inflación esperada a 12 meses (encuesta del Banco Central a consultoras y bancos) de hace un año, contra la inflación de los 12 meses que de verdad pasaron. 'Error típico': la mitad de las veces se equivocaron por menos que eso." };
}

/** ¿De dónde vino el cambio del saldo comercial? */
function saldoComercial(s) {
  const ex = porMes(s.exportaciones), im = porMes(s.importaciones), m = ultimoMes(ex), a = correr(m || "", -12);
  if (!m || !im.has(m) || !ex.has(a) || !im.has(a)) return null;
  const dEx = ex.get(m) - ex.get(a), dIm = im.get(m) - im.get(a), total = dEx - dIm;
  if (Math.abs(total) < 1) return null;
  const parte = (x, mas, menos) => `US$${numero(Math.abs(x), 1)} mil millones por ${x >= 0 ? mas : menos}`;
  return { id: "saldo", titulo: "¿De dónde salió el cambio del saldo comercial?", tono: total > 0 ? "bueno" : "malo", ids: ["exportaciones", "importaciones", "saldo_comercial"],
    frase: `El saldo comercial de 12 meses ${total > 0 ? "mejoró" : "empeoró"} US$${numero(Math.abs(total), 1)} mil millones en un año (a ${nombreMes(m)}): ${parte(dEx, "vender más afuera", "vender menos afuera")} y ${parte(-dIm, "comprar menos afuera", "comprar más afuera")}.`,
    cuenta: "Cambio de las exportaciones y de las importaciones (sumas de 12 meses, en dólares) contra un año antes. Saldo = exportaciones − importaciones." };
}

/** Jubilación mínima contra salario */
function jubilacionContraSalario(s) {
  const jub = porMes(s.jubilacion_minima_real), sal = porMes(s.salario_real), bono = porMes(s.jubilacion_minima_con_bono_real), m = [ultimoMes(jub), ultimoMes(sal)].sort()[0], base = "2017-10";
  if (!m || !jub.has(base) || !sal.has(base) || !jub.has(correr(m, -12)) || !sal.has(correr(m, -12))) return null;
  const c = (mapa, desde) => (mapa.get(m) / mapa.get(desde) - 1) * 100;
  // neutro: el último año y los años largos pueden contar historias opuestas, y un color solo engañaría
  return { id: "jubilacion-salario", titulo: "La jubilación mínima contra el sueldo", tono: "neutro", ids: ["jubilacion_minima_real", "jubilacion_minima_con_bono_real", "salario_real"],
    frase: `Descontada la inflación, desde oct 2017 el sueldo en blanco ${c(sal, base) >= 0 ? "subió" : "cayó"} ${pct(c(sal, base))} y la jubilación mínima ${c(jub, base) >= 0 ? "subió" : "cayó"} ${pct(c(jub, base))}. En el último año (a ${nombreMes(m)}): sueldo ${signo(c(sal, correr(m, -12)))}%, jubilación ${signo(c(jub, correr(m, -12)))}%`
      + (bono.has(m) && bono.has(correr(m, -12)) ? `; contando el bono de $70.000 (que no se actualiza), ${signo(c(bono, correr(m, -12)))}%.` : ". Es el haber mínimo sin el bono."),
    cuenta: "Haber mínimo jubilatorio y salario real en blanco, los dos descontada la inflación, contra octubre 2017 (el mejor momento del salario) y contra un año antes. Con el bono: el haber más $70.000 por mes (fijo desde marzo 2024)." };
}

const TODOS = [sueldoContraPrecios, plazoFijoContraInflacion, interesesContraSuperavit, ajusteEInversion, sueldoEnDolares, economistasContraInflacion, saldoComercial, jubilacionContraSalario];

/** Todos los cruces que se pueden calcular con las series dadas ({ id: [[fecha, valor]] }). */
export function crucesQueExplican(series) {
  return TODOS.map((f) => { try { return f(series); } catch { return null; } }).filter(Boolean);
}
