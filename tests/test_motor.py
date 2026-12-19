import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import calidad  # noqa: E402
import destacados  # noqa: E402
import transformaciones as t  # noqa: E402


def mensual(valores, desde="2020-01"):
    anio, mes = int(desde[:4]), int(desde[5:7])
    salida = []
    for v in valores:
        salida.append((f"{anio:04d}-{mes:02d}-01", v))
        mes += 1
        if mes == 13:
            anio, mes = anio + 1, 1
    return salida


class Transformaciones(unittest.TestCase):
    def test_inicio_de_mes(self):
        self.assertEqual(t.a_inicio_de_mes([("2026-11-30", 1.5)]), [("2026-11-01", 1.5)])

    def test_encadenar(self):
        r = t.encadenar_variaciones(mensual([10, 10]))
        self.assertAlmostEqual(r[0][1], 110)
        self.assertAlmostEqual(r[1][1], 121)

    def test_variacion_pct_salta_huecos(self):
        r = t.variacion_pct([("2020-01-01", 100), ("2020-02-01", 110), ("2020-04-01", 121)])
        self.assertEqual(len(r), 1)
        self.assertAlmostEqual(r[0][1], 10)

    def test_deflactar_lleva_a_pesos_de_hoy(self):
        ipc = mensual([100, 200])
        r = t.deflactar(mensual([50, 100]), ipc)
        self.assertEqual([v for _, v in r], [100, 100])

    def test_deflactar_usa_ultimo_ipc_para_dias_recientes(self):
        ipc = mensual([100, 200])
        r = t.deflactar([("2020-03-15", 10)], ipc)
        self.assertEqual(r, [("2020-03-15", 10)])

    def test_suma_12m_necesita_12_meses(self):
        r = t.suma_12m(mensual([1] * 13))
        self.assertEqual(len(r), 2)
        self.assertEqual(r[0], ("2020-12-01", 12))

    def test_combinar_brecha_con_tolerancia(self):
        blue = [("2024-01-02", 200), ("2024-01-03", 300)]
        oficial = [("2024-01-02", 100)]
        r = t.combinar(blue, oficial, "brecha")
        self.assertEqual(r, [("2024-01-02", 100), ("2024-01-03", 200)])

    def test_combinar_no_usa_datos_viejos(self):
        r = t.combinar([("2024-02-01", 5)], [("2024-01-01", 1)], "resta")
        self.assertEqual(r, [])

    def test_correr_meses_cruza_el_anio(self):
        self.assertEqual(t.correr_meses([("2017-01-01", 1)], -6), [("2016-07-01", 1)])
        self.assertEqual(t.correr_meses([("2016-12-01", 1)], 1), [("2017-01-01", 1)])

    def test_aplicar_desconocida_falla(self):
        with self.assertRaises(ValueError):
            t.aplicar([], ["inventada"])


class Calidad(unittest.TestCase):
    def test_rango(self):
        buenos, malos = calidad.filtrar_rango([("a", 1), ("b", 900)], [0, 100])
        self.assertEqual(buenos, [("a", 1)])
        self.assertEqual(malos, [("b", 900)])

    def test_fusion_no_borra_y_actualiza(self):
        r = calidad.fusionar([("2020-01-01", 1), ("2020-02-01", 2)], [("2020-02-01", 3)])
        self.assertEqual(r, [("2020-01-01", 1), ("2020-02-01", 3)])

    def test_atrasado(self):
        hoy = date(2026, 12, 19)
        self.assertFalse(calidad.esta_atrasado("2026-11-01", "mensual", hoy))
        self.assertTrue(calidad.esta_atrasado("2026-08-01", "mensual", hoy))
        self.assertTrue(calidad.esta_atrasado(None, "diaria", hoy))


IND = {"id": "x", "nombre": "Inflación", "frecuencia": "mensual", "mejor": "baja", "fuente": "INDEC"}


class Destacados(unittest.TestCase):
    def test_racha_bajando_es_buena(self):
        d = destacados.racha(IND, mensual([5, 4, 3, 2]))
        self.assertIn("bajó 3 meses seguidos", d["texto"])
        self.assertEqual(d["tono"], "bueno")

    def test_sin_racha(self):
        self.assertIsNone(destacados.racha(IND, mensual([5, 4, 5, 4])))

    def test_extremo_desde(self):
        puntos = mensual([1] + [5] * 40 + [2])
        d = destacados.extremo(IND, puntos)
        self.assertIn("más bajo desde enero 2020", d["texto"])

    def test_extremo_toda_la_serie(self):
        d = destacados.extremo(IND, mensual([5] * 40 + [1]))
        self.assertIn("toda la serie", d["texto"])

    def test_extremo_reciente_no_cuenta(self):
        self.assertIsNone(destacados.extremo(IND, mensual([5, 1, 3])))

    def test_divergencia(self):
        a = dict(IND, fuente="INDEC")
        b = dict(IND, id="y", fuente="UCA")
        d = destacados.divergencia(a, [("2024-01-01", 38)], b, [("2024-01-01", 49)], 3)
        self.assertEqual(d["tono"], "alerta")
        self.assertIn("NO coinciden", d["texto"])


if __name__ == "__main__":
    unittest.main()
