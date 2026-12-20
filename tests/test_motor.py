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

    def test_suma_4_trimestres(self):
        trimestres = [("2020-01-01", 1), ("2020-04-01", 2), ("2020-07-01", 3), ("2020-10-01", 4), ("2021-01-01", 5)]
        self.assertEqual(t.suma_4_trimestres(trimestres), [("2020-10-01", 10), ("2021-01-01", 14)])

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

    def test_proximo_dato(self):
        self.assertEqual(calidad.proximo_dato("2026-09-01", "mensual", 55), "2026-12-27")
        self.assertIsNone(calidad.proximo_dato("2026-12-18", "diaria"))

    def test_atrasado_respeta_el_rezago_de_cada_fuente(self):
        hoy = date(2026, 12, 19)
        # EMAE de septiembre (sale ~55 días después) todavía es el último esperable
        self.assertFalse(calidad.esta_atrasado("2026-09-01", "mensual", hoy, rezago_dias=55))
        # El fiscal sale a los ~18 días: septiembre ya es viejo en diciembre
        self.assertTrue(calidad.esta_atrasado("2026-09-01", "mensual", hoy, rezago_dias=18))
        # Pobreza del 1er semestre 2026 es la última esperable en diciembre
        self.assertFalse(calidad.esta_atrasado("2026-01-01", "semestral", hoy, rezago_dias=90))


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



import contradicciones  # noqa: E402


class Contradicciones(unittest.TestCase):
    def test_direccion_anual(self):
        puntos = mensual([100] * 12 + [110])
        self.assertEqual(contradicciones.direccion_anual(puntos, False)[0], "sube")
        self.assertEqual(contradicciones.direccion_anual(mensual([5.0] * 12 + [5.1]), True)[0], "estable")

    def test_regla_se_cumple(self):
        catalogo = [{"id": "a", "unidad": "índice"}, {"id": "b", "unidad": "millones"}]
        series = {"a": mensual([100] * 12 + [110]), "b": mensual([10] * 12 + [9])}
        reglas = [{"a": "a", "b": "b", "si": ["sube", "baja"], "texto": "t", "explicacion": "e"}]
        self.assertEqual(len(contradicciones.evaluar(reglas, catalogo, series)), 1)
        reglas[0]["si"] = ["baja", "baja"]
        self.assertEqual(contradicciones.evaluar(reglas, catalogo, series), [])

    def test_regla_con_indicador_faltante_se_saltea(self):
        reglas = [{"a": "x", "b": "y", "si": ["sube", "baja"], "texto": "t", "explicacion": "e"}]
        self.assertEqual(contradicciones.evaluar(reglas, [], {}), [])



import radar  # noqa: E402


class Publicacion(unittest.TestCase):
    """Cuándo salió el último dato (el día en que la app lo vio por primera vez): para las noticias de la semana."""

    def test_dato_nuevo_se_fecha_hoy(self):
        antes = {"ultima_fecha": "2026-10-01", "publicado": "2026-11-14"}
        self.assertEqual(calidad.fecha_publicacion("2026-11-01", antes, date(2026, 12, 12)), "2026-12-12")

    def test_mismo_dato_conserva_su_fecha(self):
        antes = {"ultima_fecha": "2026-11-01", "publicado": "2026-12-12"}
        self.assertEqual(calidad.fecha_publicacion("2026-11-01", antes, date(2026, 12, 19)), "2026-12-12")

    def test_sin_historia_no_inventa(self):
        self.assertIsNone(calidad.fecha_publicacion("2026-11-01", None, date(2026, 12, 19)))
        self.assertIsNone(calidad.fecha_publicacion("2026-11-01", {"ultima_fecha": "2026-11-01"}, date(2026, 12, 19)))
        self.assertIsNone(calidad.fecha_publicacion(None, {"ultima_fecha": "2026-11-01", "publicado": "2026-12-12"}, date(2026, 12, 19)))


class Radar(unittest.TestCase):
    SERIE = {"nombre": "Serie"}
    HOY = date(2026, 12, 19)

    def test_record_confirmado(self):
        puntos = mensual([10 + (i % 3) for i in range(80)] + [30, 31], desde="2020-03")
        aviso = radar.evaluar(self.SERIE, puntos, self.HOY)
        self.assertEqual(aviso["tipo"], "récord")

    def test_record_aislado_no_avisa_pero_salto_si(self):
        puntos = mensual([10 + (i % 3) for i in range(80)] + [11, 40], desde="2020-03")
        aviso = radar.evaluar(self.SERIE, puntos, self.HOY)
        self.assertEqual(aviso["tipo"], "salto")

    def test_serie_normal_no_avisa(self):
        puntos = mensual([10 + (i % 3) for i in range(82)], desde="2020-03")
        self.assertIsNone(radar.evaluar(self.SERIE, puntos, self.HOY))

    def test_serie_vieja_no_avisa(self):
        puntos = mensual([10 + (i % 3) for i in range(80)] + [30, 31], desde="2010-01")
        self.assertIsNone(radar.evaluar(self.SERIE, puntos, self.HOY))


if __name__ == "__main__":
    unittest.main()


# ---------------- RIGI ----------------
import fuentes  # noqa: E402

def test_rigi_acumula_por_fecha_de_resolucion():
    filas = [{"fecha_iso": "2025-01-07", "monto_musd": "211"}, {"fecha_iso": "2025-03-20", "monto_musd": "2900"},
             {"fecha_iso": "2025-03-25", "monto_musd": "1000"}]
    monto = fuentes.acumular_rigi(filas, "monto", "2025-04-02")
    assert monto == [("2025-01-01", 0.211), ("2025-02-01", 0.211), ("2025-03-01", 4.111), ("2025-04-01", 4.111)]
    assert fuentes.acumular_rigi(filas, "cantidad", "2025-03-31")[-1] == ("2025-03-01", 3)
    assert fuentes.acumular_rigi([], "monto", "2025-03-31") == []
