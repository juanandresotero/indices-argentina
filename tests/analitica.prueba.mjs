// Pruebas de las cuentas de Futuro (site/js/analitica.js). Las corre tests/test_analitica.py con node.
import assert from "node:assert/strict";
import * as A from "../site/js/analitica.js";

const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} no es ${b}`);

// mensualizar: rellena los meses sin dato con el anterior (un trimestral al lado de un mensual)
assert.deepEqual(A.mensualizar([["2020-01-01", 1], ["2020-04-01", 2]]), [["2020-01", 1], ["2020-02", 1], ["2020-03", 1], ["2020-04", 2]]);
assert.deepEqual(A.mensualizar([["2020-12-05", 1], ["2020-12-20", 3], ["2021-01-02", 4]]), [["2020-12", 3], ["2021-01", 4]]);

// pearson
cerca(A.pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1);
cerca(A.pearson([1, 2, 3, 4], [8, 6, 4, 2]), -1);
assert.equal(A.pearson([1, 1, 1], [1, 2, 3]), null);

// seMuevenJuntos: B copia a A con 3 meses de atraso → A se adelanta 3 meses
const meses = Array.from({ length: 72 }, (_, k) => `${2018 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}-01`);
const onda = (k) => 100 + 10 * Math.sin(k / 4) + k * 0.1;
const a = meses.map((f, k) => [f, onda(k)]), b = meses.map((f, k) => [f, onda(k - 3)]);
const sj = A.seMuevenJuntos(a, b);
assert.equal(sj.mejor.desfase, 3);
cerca(sj.mejor.r, 1, 1e-9);
assert.equal(A.seMuevenJuntos(a.slice(0, 20), b.slice(0, 20)), null); // pocos datos: no se opina
// Un dato anual al lado de uno mensual: 6 años son 6 mediciones, no 72 meses → no alcanza para opinar
const anual = Array.from({ length: 6 }, (_, k) => [`${2018 + k}-01-01`, 100 + k * k]);
assert.equal(A.seMuevenJuntos(a, anual), null);
// Uno trimestral: cuenta solo los meses del trimestre (con 12 años de datos, 44 mediciones en común)
const trimestral = Array.from({ length: 48 }, (_, k) => [`${2014 + Math.floor(k / 4)}-${String((k % 4) * 3 + 1).padStart(2, "0")}-01`, onda(k * 3 - 48)]);
const largo = Array.from({ length: 144 }, (_, k) => [`${2014 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}-01`, onda(k - 48)]);
assert.equal(A.seMuevenJuntos(largo, trimestral).n, 44);

// aEscala100
assert.deepEqual(A.aEscala100([["a", -5], ["b", 5], ["c", 0]]).map((p) => p[1]), [0, 100, 50]);

// mejoraPorAnio: 4 años duplicando vale lo mismo por año que 1 año con suba de 2^(1/4)
cerca(A.mejoraPorAnio({ ini: 100, fin: 200, anios: 4, mejor: "sube" }), 2 ** 0.25 - 1);
cerca(A.mejoraPorAnio({ ini: 10, fin: 6, anios: 2, mejor: "baja", enPuntos: true }), 2); // bajó 4 pts en 2 años: +2 por año
cerca(A.mejoraPorAnio({ ini: -2, fin: 1, anios: 1, mejor: "sube" }), 3); // pasa por cero: en puntos
assert.equal(A.ganador(0.10, 0.105), "=");
assert.equal(A.ganador(0.1, -0.2), "A");
assert.equal(A.ganador(null, 1), null);

// calculadora
cerca(A.acumulada(2, 12), 26.824179456254);
cerca(A.real(10, 10), 0);
cerca(A.real(20, 10), 9.090909090909);
cerca(A.plazoFijo(24, 12), 26.824179456254);
// avisos
assert.ok(A.cumpleAviso("sube", 1800, 1850)); assert.ok(!A.cumpleAviso("sube", 1800, 1700));
assert.ok(A.cumpleAviso("baja", 1, 0.9)); assert.ok(!A.cumpleAviso("baja", 1, null));
// rango esperable: cambios de ±1 alrededor de 10 → entre 9 y 11
const r = A.rangoEsperable([10, 11, 10, 11, 10, 11, 10]);
cerca(r.bajo, 9, 0.2); cerca(r.alto, 11, 0.2);
assert.equal(A.rangoEsperable([1, 2, 3]), null);
// sueldo: 10% en febrero y 10% en marzo desde un sueldo de enero → 21%
const infl = [["2026-01-01", 5], ["2026-02-01", 10], ["2026-03-01", 10]];
cerca(A.inflacionDesde(infl, "2026-01").pct, 21); assert.equal(A.inflacionDesde(infl, "2026-01").hasta, "2026-03");
assert.equal(A.inflacionDesde(infl, "2025-06"), null); // antes de que haya datos: no se inventa
cerca(A.real(21, 21), 0);
// leer números como se escriben acá
assert.equal(A.leerNumero("1.800"), 1800); assert.equal(A.leerNumero("1,5"), 1.5); assert.equal(A.leerNumero("1.234,56"), 1234.56);
assert.equal(A.leerNumero("$ 800.000"), 800000); assert.equal(A.leerNumero("2.5"), 2.5); assert.ok(Number.isNaN(A.leerNumero("")));
console.log("analitica: todo bien");
