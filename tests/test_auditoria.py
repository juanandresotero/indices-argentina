"""Auditor de fuentes: los controles que deciden si un dato queda "a confirmar"."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import actualizar  # noqa: E402
import auditoria  # noqa: E402


def serie(valores):
    return [(f"2020-{(i % 12) + 1:02d}-01" if i < 12 else f"{2020 + i // 12}-{(i % 12) + 1:02d}-01", v) for i, v in enumerate(valores)]


class SaltoRaro(unittest.TestCase):
    def test_un_salto_enorme_se_marca(self):
        normal = [100 + (i % 3) for i in range(30)]
        self.assertIsNotNone(auditoria.salto_raro(serie(normal + [160])))

    def test_lo_habitual_no_se_marca(self):
        self.assertIsNone(auditoria.salto_raro(serie([100 + (i % 3) for i in range(31)])))

    def test_series_cortas_no_se_juzgan(self):
        self.assertIsNone(auditoria.salto_raro(serie([1, 2, 3, 100])))


class Correcciones(unittest.TestCase):
    def test_cuenta_solo_los_que_cambiaron(self):
        guardados = [("2026-01-01", 10.0), ("2026-02-01", 20.0), ("2026-03-01", 30.0)]
        nuevos = [("2026-01-01", 10.0), ("2026-02-01", 21.0), ("2026-03-01", 30.00001), ("2026-04-01", 40.0)]
        self.assertEqual(actualizar.contar_revisiones(guardados, nuevos), 1)


class CargaAMano(unittest.TestCase):
    def test_un_pais_sale_de_prueba_con_controles_suficientes_y_sin_rojos(self):
        verdes = [{"color": "verde"}, {"color": "amarillo"}]
        self.assertTrue(auditoria.en_prueba(auditoria.CORRIDAS_PARA_JUZGAR - 1, verdes))
        self.assertFalse(auditoria.en_prueba(auditoria.CORRIDAS_PARA_JUZGAR, verdes))
        self.assertTrue(auditoria.en_prueba(40, verdes + [{"color": "rojo"}]))

    def test_dos_fuentes_que_se_separan_mas_de_lo_habitual(self):
        fechas = [f"20{10 + k}-07-01" for k in range(10)]
        propia = [(f, 30 + k % 3) for k, f in enumerate(fechas)]
        parecida = [(f, v + 5 + (0.3 if k % 2 else -0.3)) for k, (f, v) in enumerate(propia)]  # siempre ~5 puntos arriba
        self.assertTrue(auditoria.separacion(propia, parecida)["ok"])
        separada = parecida[:-1] + [(fechas[-1], propia[-1][1] + 12)]  # de golpe 12 puntos arriba
        self.assertLess(auditoria.separacion(propia, separada)["habitual"][1], 12)  # el rango mostrado es el que decide
        x = auditoria.separacion(propia, separada)
        self.assertFalse(x["ok"])
        self.assertEqual(x["n"], 10)
        self.assertIsNone(auditoria.separacion(propia[:5], parecida[:5]))  # pocas fechas en común: no se juzga

    def test_deuda_por_acreedor_fuera_de_proporcion(self):
        fechas = ["2025-01-01", "2025-04-01", "2025-07-01", "2025-10-01", "2026-01-01"]
        total = [(f, 100.0) for f in fechas]
        parte = lambda ultimo: [(f, 34.0) for f in fechas[:-1]] + [(fechas[-1], ultimo)]  # noqa: E731
        bien = auditoria.control_deuda_acreedores({"deuda_total": total, "deuda_privados": parte(34.0), "deuda_sector_publico": parte(34.0), "deuda_organismos": parte(34.0)})
        mal = auditoria.control_deuda_acreedores({"deuda_total": total, "deuda_privados": parte(60.0), "deuda_sector_publico": parte(34.0), "deuda_organismos": parte(34.0)})
        self.assertTrue(bien["ok"])
        self.assertFalse(mal["ok"])


if __name__ == "__main__":
    unittest.main()
