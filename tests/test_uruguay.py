"""Lectores de las planillas de Uruguay: lo que cambia de forma entre años (llamadas a notas, trimestres, meses en
castellano) sin pedir nada a internet."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import fuentes_uy  # noqa: E402


class Meses(unittest.TestCase):
    def test_meses_con_notas_y_setiembre(self):
        self.assertEqual(fuentes_uy._mes("Octubre (22)"), 10)
        self.assertEqual(fuentes_uy._mes("Setiembre"), 9)
        self.assertEqual(fuentes_uy._mes("Septiembre "), 9)

    def test_trimestres_y_totales_no_son_meses(self):
        self.assertIsNone(fuentes_uy._mes("Octubre - Diciembre/26"))
        self.assertIsNone(fuentes_uy._mes("Total 2026"))


class EncuestaDeHogares(unittest.TestCase):
    def setUp(self):
        self.originales = fuentes_uy.bajar_archivo, fuentes_uy._hoja_xls
        filas = [[2015, None], ["Enero (4)", 6.0], ["Enero - Marzo/15", 9.9], ["Total 2015", 9.9],
                 ["2016 (6)", None], ["Enero", 7.0], ["2020 (12) (13)", None], ["Diciembre", 10.0]]
        fuentes_uy.bajar_archivo = lambda url: b""
        fuentes_uy._hoja_xls = lambda contenido, hoja: filas

    def tearDown(self):
        fuentes_uy.bajar_archivo, fuentes_uy._hoja_xls = self.originales

    def test_anios_como_texto_con_notas(self):
        puntos = fuentes_uy.ine_ech({"archivo": "x.xlsx", "columnas": [1]}, "2001-01-01")
        self.assertEqual(puntos, [("2015-01-01", 6.0), ("2016-01-01", 7.0), ("2020-12-01", 10.0)])


class DeudaTrimestral(unittest.TestCase):
    def test_trimestres_y_cierre_de_anio(self):
        originales = fuentes_uy.bajar_archivo, fuentes_uy._hoja_xls
        fuentes_uy.bajar_archivo = lambda url: b""
        fuentes_uy._hoja_xls = lambda c, h: [["", "2025.0", 100.0], ["(*)", "I.26", 110.0], ["", "II.26", 120.0]]
        try:
            self.assertEqual(fuentes_uy.bcu_deuda({}, "2001-01-01"),
                             [("2025-10-01", 100.0), ("2026-01-01", 110.0), ("2026-04-01", 120.0)])
        finally:
            fuentes_uy.bajar_archivo, fuentes_uy._hoja_xls = originales


if __name__ == "__main__":
    unittest.main()
