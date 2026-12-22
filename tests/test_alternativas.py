"""Pruebas de las fuentes alternativas (inflación 2007-2015) y de la calificación de las fuentes del 1 al 10."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import auditoria  # noqa: E402
import transformaciones as t  # noqa: E402


class InflacionAlternativa(unittest.TestCase):
    def test_la_tabla_cubre_todo_el_indec_intervenido(self):
        self.assertEqual((t.DESDE_INTERVENIDO, t.HASTA_INTERVENIDO), ("2007-01", "2015-10"))
        self.assertEqual(len(t.IPC_ALTERNATIVO), 106)  # enero 2007 a octubre 2015, sin huecos

    def test_solo_cambia_los_meses_intervenidos(self):
        puntos = [("2006-12-01", 1.0), ("2007-01-01", 1.1), ("2015-10-01", 1.1), ("2015-11-01", 2.0)]
        salida = dict(t.sin_intervencion(puntos))
        self.assertEqual(salida["2006-12-01"], 1.0)
        self.assertEqual(salida["2015-11-01"], 2.0)
        self.assertEqual(salida["2007-01-01"], t.IPC_ALTERNATIVO["2007-01"])
        self.assertEqual(salida["2015-10-01"], 1.7)  # la Ciudad, octubre 2015

    def test_la_de_12_meses_se_rehace_donde_toca_meses_intervenidos(self):
        # Un índice que sube 2% por mes: la de 12 meses tiene que dar 26,8% donde se recalcula
        meses = [f"{a}-{m:02d}-01" for a in range(2005, 2018) for m in range(1, 13)]
        ipc = [(f, 1.02 ** k) for k, f in enumerate(meses)]
        puntos = [("2006-12-01", 9.8), ("2011-12-01", 9.5), ("2016-09-01", 40.0), ("2016-10-01", 40.0)]
        salida = dict(t.interanual_sin_intervencion(puntos, ipc))
        self.assertEqual(salida["2006-12-01"], 9.8)            # antes de la intervención: el dato del INDEC
        self.assertAlmostEqual(salida["2011-12-01"], 26.82, 2)  # en plena intervención: se rehace
        self.assertAlmostEqual(salida["2016-09-01"], 26.82, 2)  # su ventana (oct-2015 a sep-2016) toca octubre 2015
        self.assertEqual(salida["2016-10-01"], 40.0)            # ya no toca: el dato oficial


class Calificacion(unittest.TestCase):
    def test_sin_problemas_saca_5_en_datos(self):
        self.assertEqual(auditoria.puntos_de_datos(0, 0, 0, 0, 0, [], [], False, False, 3), 5.0)

    def test_no_coincidir_hoy_pesa_mas_que_corregir_un_dato_viejo(self):
        mal_hoy = auditoria.puntos_de_datos(0, 0, 0, 0, 0, ["dolar_blue"], [], False, False, 3)
        corrigio = auditoria.puntos_de_datos(0, 0, 0, 3, 0, [], [], False, False, 3)
        self.assertLess(mal_hoy, corrigio)

    def test_las_correcciones_van_en_proporcion_a_cuantos_datos_da(self):
        grande = auditoria.puntos_de_datos(0, 0, 0, 30, 0, [], [], False, False, 30)
        chica = auditoria.puntos_de_datos(0, 0, 0, 30, 0, [], [], False, False, 2)
        self.assertGreater(grande, chica)

    def test_la_nota_va_del_1_al_10(self):
        self.assertEqual(auditoria.calificacion({"puntos": 4.5, "porque": "x"}, 5.0, "y")["puntaje"], 10)
        self.assertEqual(auditoria.calificacion({"puntos": 0, "porque": "x"}, 0, "y")["puntaje"], 1)
        self.assertEqual(auditoria.calificacion(None, 2.5, "y")["puntaje"], 5)  # sin evaluar: ni buena ni mala


if __name__ == "__main__":
    unittest.main()
