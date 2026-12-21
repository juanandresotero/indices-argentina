"""Pruebas del Noticiero Veleta: qué es noticia, cuándo sale cada programa y cómo se guardan las ediciones."""
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import noticiero as n  # noqa: E402

INFLACION = {"id": "inflacion_mensual", "nombre": "Inflación mensual", "frecuencia": "mensual", "unidad": "%", "decimales": 1,
             "mejor": "baja", "rezago_dias": 15, "area": "precios", "lectura": {"baja": "Los precios aumentan más lento."}}
RIESGO = {"id": "riesgo_pais", "nombre": "Riesgo país", "frecuencia": "diaria", "unidad": "puntos", "decimales": 0, "mejor": "baja"}
DOLAR = {"id": "dolar_oficial", "nombre": "Dólar oficial (minorista)", "frecuencia": "diaria", "unidad": "$ por dólar", "decimales": 2}
SALARIO = {"id": "salario_real", "nombre": "Salario real en blanco (descontada la inflación)", "frecuencia": "mensual",
           "unidad": "índice, oct-2016 = 100", "decimales": 1, "mejor": "sube"}
BASE = {"id": "base_monetaria_real", "nombre": "Pesos emitidos", "frecuencia": "diaria", "unidad": "billones de $ de hoy", "mejor": None}


def mensual(valores, desde=(2020, 1)):
    """Una serie mensual: un valor por mes desde `desde`."""
    a, m = desde
    salida = []
    for v in valores:
        salida.append((f"{a}-{m:02d}-01", v))
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    return salida


def diaria(valores, hasta):
    """Una serie diaria que termina el día `hasta`."""
    fin = date.fromisoformat(hasta)
    return [((fin - timedelta(days=len(valores) - 1 - i)).isoformat(), v) for i, v in enumerate(valores)]


class Formato(unittest.TestCase):
    def test_los_numeros_se_escriben_como_aca(self):
        self.assertEqual(n.numero(1649.18, 2), "1.649,18")
        self.assertEqual(n.numero(-0.04, 1), "0,0")

    def test_lo_que_se_ve_y_lo_que_se_dice(self):
        self.assertEqual(n.valor_txt(INFLACION, 1.5), "1,5%")
        self.assertEqual(n.valor_voz(INFLACION, 1.5), "1,5 por ciento")
        self.assertEqual(n.valor_voz(DOLAR, 1649.18, 0), "1.649 pesos")
        self.assertEqual(n.valor_txt(SALARIO, 104.07), "104,1")  # un índice va sin unidad
        self.assertEqual(n.corto(SALARIO["nombre"]), "Salario real en blanco")

    def test_las_fechas_en_palabras(self):
        self.assertEqual(n.rango_txt("2026-12-14", "2026-12-20"), "del 14 al 20 de diciembre")
        self.assertEqual(n.rango_txt("2026-12-28", "2027-01-03"), "del 28 de diciembre al 3 de enero")


class Cuentas(unittest.TestCase):
    def test_el_cambio_se_mide_en_puntos_o_en_porcentaje(self):
        self.assertAlmostEqual(n.medida(INFLACION, 2.2, 1.5), -0.7)       # porcentajes: puntos
        self.assertAlmostEqual(n.medida(RIESGO, 940, 805), -135)          # riesgo país: puntos
        self.assertAlmostEqual(n.medida(DOLAR, 1000, 1100), 10)           # niveles: %

    def test_un_cambio_minimo_no_es_novedad(self):
        self.assertTrue(n.quieto(INFLACION, 2.0, 2.1))
        self.assertFalse(n.quieto(INFLACION, 2.2, 1.5))
        self.assertTrue(n.quieto(DOLAR, 1000, 1002))

    def test_cruzar_un_numero_redondo(self):
        serie = mensual([3.0, 2.8, 2.6, 2.5, 2.4, 2.3, 2.2, 2.2, 1.5])
        c = n.cruce(INFLACION, serie, serie[-2], serie[-1])
        self.assertEqual((c["umbral"], c["sube"], c["desde"]), (2.0, False, None))

    def test_no_es_noticia_si_ya_habia_estado_de_ese_lado_hace_poco(self):
        serie = mensual([2.5, 1.9, 2.3, 2.2, 1.5])  # hace 3 meses ya había bajado de 2
        self.assertIsNone(n.cruce(INFLACION, serie, serie[-2], serie[-1]))

    def test_si_cruza_varios_de_un_salto_cuenta_el_ultimo(self):
        serie = diaria([86] * 300 + [65], "2026-12-20")
        self.assertEqual(n.cruce(RIESGO, serie, serie[-2], serie[-1])["umbral"], 70)

    def test_el_dolar_cruza_de_a_cien(self):
        serie = diaria([1590] * 300 + [1633], "2026-11-30")
        self.assertEqual(n.cruce(DOLAR, serie, serie[-2], serie[-1])["umbral"], 1600)

    def test_pasar_de_positivo_a_negativo(self):
        saldo = {"id": "saldo_comercial", "nombre": "Saldo", "frecuencia": "mensual", "unidad": "miles de millones de US$"}
        serie = mensual([3.0, 2.0, 1.5, 1.0, 0.8, 0.5, 0.4, 0.3, -0.2])
        c = n.cruce(saldo, serie, serie[-2], serie[-1])
        self.assertEqual((c["umbral"], c["sube"]), (0.0, False))

    def test_en_un_indice_el_numero_redondo_no_cuenta(self):
        serie = mensual([98.0] * 10 + [101.0])
        self.assertIsNone(n.cruce(SALARIO, serie, serie[-2], serie[-1]))

    def test_cuanto_suele_moverse(self):
        serie = mensual([2.0 + 0.2 * (i % 2) for i in range(30)] + [3.5])
        mov = {"actual": serie[-1], "base": serie[-2], "contra": "anterior"}
        self.assertAlmostEqual(n.habitual(INFLACION, serie, mov), 0.2)
        self.assertIsNone(n.habitual(INFLACION, serie[-5:], mov))  # sin historia no se opina


class AlCierre(unittest.TestCase):
    def test_la_fecha_de_salida_se_estima_con_el_ritmo_de_la_fuente(self):
        # El dato de noviembre: termina el mes (31 días) y la fuente tarda 15 más
        self.assertEqual(n.publicacion(INFLACION, "2026-11-01", date(2026, 12, 21)), ("2026-12-17", False))

    def test_la_fecha_real_manda(self):
        ind = INFLACION | {"estado": {"ultima_fecha": "2026-11-01", "publicado": "2026-12-11"}}
        self.assertEqual(n.publicacion(ind, "2026-11-01", date(2026, 12, 21)), ("2026-12-11", True))
        calendario = [{"fecha": "2026-12-10", "periodo": "2026-11-01", "ids": ["inflacion_mensual"]}]
        self.assertEqual(n.publicacion(INFLACION, "2026-11-01", date(2026, 12, 21), calendario), ("2026-12-10", True))

    def test_lo_que_no_habia_salido_no_se_cuenta(self):
        serie = mensual([2.0, 1.9, 1.5], (2026, 9))
        self.assertEqual(n.al_cierre(INFLACION, serie, "2026-12-13", date(2026, 12, 21))[-1][0], "2026-10-01")
        self.assertEqual(n.al_cierre(INFLACION, serie, "2026-12-20", date(2026, 12, 21))[-1][0], "2026-11-01")

    def test_un_dato_solo_es_noticia_la_semana_en_que_salio(self):
        serie = mensual([2.0, 1.9, 1.5], (2026, 9))
        hoy = date(2026, 12, 21)
        esta = n.movimiento(INFLACION, serie, "semana", "2026-12-14", "2026-12-20", hoy)
        self.assertEqual((esta["actual"][1], esta["base"][1], esta["contra"]), (1.5, 1.9, "anterior"))
        self.assertIsNone(n.movimiento(INFLACION, serie, "semana", "2026-12-21", "2026-12-27", hoy))

    def test_los_diarios_se_comparan_con_el_dia_antes_de_empezar(self):
        serie = diaria([940, 930, 900, 880, 850, 820, 810, 805], "2026-12-20")
        mov = n.movimiento(RIESGO, serie, "semana", "2026-12-14", "2026-12-20", date(2026, 12, 21))
        self.assertEqual((mov["base"][1], mov["actual"][1], mov["contra"]), (940, 805, "ventana"))


class Criterio(unittest.TestCase):
    def test_la_lista_editorial(self):
        self.assertEqual(n.categoria("ar", "inflacion_mensual"), 1)
        self.assertEqual(n.categoria("ar", "industria"), 2)
        self.assertIsNone(n.categoria("ar", "base_monetaria_real"))
        self.assertEqual(n.familia("dolar_blue"), n.familia("dolar_oficial"))

    def test_primera_entra_con_poco_y_segunda_solo_con_algo_fuerte(self):
        self.assertTrue(n.entra(1, 1.3, [], "semana"))
        self.assertFalse(n.entra(1, 0.8, [], "semana"))
        self.assertFalse(n.entra(2, 2.0, [], "semana"))
        self.assertTrue(n.entra(2, 0.5, [{"tipo": "record"}], "semana"))
        self.assertFalse(n.entra(2, 0.5, [{"tipo": "racha"}], "mes"))
        self.assertTrue(n.entra(1, 0.1, [], "anio"))  # El año cuenta siempre lo de primera

    def test_una_noticia_dice_lo_que_paso(self):
        serie = mensual([3.0, 2.8, 2.9, 2.7, 2.8, 2.6, 2.7, 2.5, 2.6, 2.4, 2.5, 2.3, 2.4, 2.2, 1.5])
        mov = {"actual": serie[-1], "base": serie[-2], "contra": "anterior", "salio": "2021-04-14", "real": True}
        nota = n.noticia(INFLACION, serie, mov, "semana")
        self.assertEqual((nota["tono"], nota["cifra"], nota["titular"]), ("bueno", "1,5%", "Inflación mensual de marzo 2021"))
        self.assertEqual(nota["bajada"], "Bajó 0,7 pts frente al mes anterior")
        self.assertIn("BAJÓ DE 2%", [h["chip"] for h in nota["hechos"]])
        self.assertEqual(nota["voz"], "Inflación mensual: 1,5 por ciento. Bajó de 2 por ciento por primera vez desde que hay datos.")  # una sola frase

    def test_en_un_indice_la_cifra_es_el_cambio(self):
        serie = mensual([100.0] * 20 + [102.0])
        mov = {"actual": serie[-1], "base": serie[-2], "contra": "anterior", "salio": "2021-10-01", "real": False}
        nota = n.noticia(SALARIO, serie, mov, "mes")
        self.assertEqual(nota["cifra"], "+2,0%")
        self.assertNotIn("102", nota["voz"])


class Programacion(unittest.TestCase):
    def test_que_edicion_toca(self):
        toca = n.que_toca(date(2026, 12, 21))  # lunes
        self.assertEqual(toca["semana"], ("2026-12-20", "2026-12-14", "2026-12-20"))
        self.assertEqual(toca["mes"], ("2026-11", "2026-11-01", "2026-11-30"))
        self.assertEqual(toca["anio"][0], "2025")
        self.assertEqual(n.que_toca(date(2026, 12, 20))["semana"][0], "2026-12-20")  # el domingo ya sale la de esa semana
        self.assertEqual(n.que_toca(date(2027, 1, 1))["mes"][0], "2026-12")
        self.assertEqual(n.que_toca(date(2027, 1, 14))["anio"][0], "2025")
        self.assertEqual(n.que_toca(date(2027, 1, 15))["anio"][0], "2026")

    def _pais(self, hasta="2026-12-20"):
        riesgo = diaria([900 + (i % 5) for i in range(1193)] + [904] * 7 + [805], hasta)
        base = diaria([10 + (i % 7) for i in range(1200)] + [40], hasta)
        ipc = mensual([2.0 + 0.1 * (i % 3) for i in range(83)] + [2.1], (2019, 12))  # hasta noviembre de 2026
        return [RIESGO, BASE, INFLACION], {"riesgo_pais": riesgo, "base_monetaria_real": base, "inflacion_mensual": ipc}

    def test_lo_que_esta_fuera_nunca_es_noticia_aunque_se_mueva_mucho(self):
        indicadores, series = self._pais()
        e = n.edicion("ar", "semana", "2026-12-20", "2026-12-14", "2026-12-20", [dict(i) for i in indicadores],
                      {k: list(v) for k, v in series.items()}, {}, date(2026, 12, 21))
        ids = [x["id"] for s in e["secciones"] for x in s["noticias"]]
        self.assertEqual(ids, ["riesgo_pais"])
        self.assertEqual(e["secciones"][0]["id"], "records")  # el más bajo en más de 3 años
        self.assertEqual(e["balance"], "Una buena noticia.")
        self.assertEqual(e["zocalo"][0]["cambio"], "−99 pts")  # de 904 a 805

    def test_lo_de_primera_va_antes_que_un_record_de_segunda(self):
        industria = {"id": "industria", "nombre": "Producción industrial", "frecuencia": "mensual", "unidad": "índice 2004 = 100", "mejor": "sube", "rezago_dias": 15}
        dolar = DOLAR | {"id": "dolar_blue", "nombre": "Dólar paralelo (blue)"}
        reservas = {"id": "reservas", "nombre": "Reservas", "frecuencia": "diaria", "unidad": "millones de US$", "decimales": 0, "mejor": "sube"}
        indicadores, series = self._pais()
        series["industria"] = mensual([100.0 + (i % 2) for i in range(83)] + [140.0], (2019, 12))  # récord histórico, de segunda
        series["dolar_blue"] = diaria([1000 + (i % 3) for i in range(1194)] + [1040] * 7, "2026-12-20")
        series["reservas"] = diaria([40000 + (i % 30) for i in range(1194)] + [41500] * 7, "2026-12-20")
        e = n.edicion("ar", "semana", "2026-12-20", "2026-12-14", "2026-12-20", [dict(i) for i in [*indicadores, industria, dolar, reservas]],
                      series, {}, date(2026, 12, 21))
        ids = [x["id"] for s in e["secciones"] for x in s["noticias"]]
        self.assertEqual(sorted(ids), ["dolar_blue", "reservas", "riesgo_pais"])  # tres de primera llenan el programa
        self.assertIn({"id": "industria", "nombre": "Producción industrial", "motivo": "quedó afuera: el tope es de 3 noticias"}, e["miro"]["no"])

    def test_semana_tranquila(self):
        indicadores, series = self._pais()
        series["riesgo_pais"] = diaria([900] * 1201, "2026-12-20")
        e = n.edicion("ar", "semana", "2026-12-20", "2026-12-14", "2026-12-20", [dict(i) for i in indicadores], series, {}, date(2026, 12, 21))
        self.assertTrue(e["tranquila"])
        self.assertEqual(e["secciones"], [])
        self.assertIn("Semana tranquila", e["balance"])

    def test_queda_la_ultima_y_una_de_reserva(self):
        indicadores, series = self._pais()
        uno = n.armar("ar", indicadores, series, {}, date(2026, 12, 21))
        self.assertEqual(uno["semana"]["actual"]["id"], "2026-12-20")
        self.assertIsNone(uno["semana"]["reserva"])
        self.assertEqual(uno["anio"]["actual"]["id"], "2025")
        self.assertIn("La edición 2026 sale a mediados de enero de 2027", uno["anio"]["proxima"])
        # La semana siguiente: la nueva pasa al aire y la anterior queda de reserva
        indicadores, series = self._pais("2026-12-27")
        dos = n.armar("ar", indicadores, series, {}, date(2026, 12, 28), uno)
        self.assertEqual((dos["semana"]["actual"]["id"], dos["semana"]["reserva"]["id"]), ("2026-12-27", "2026-12-20"))
        # Otra corrida el mismo día no la vuelve a escribir
        dos["semana"]["actual"]["balance"] = "marca"
        tres = n.armar("ar", indicadores, series, {}, date(2026, 12, 29), dos)
        self.assertEqual(tres["semana"]["actual"]["balance"], "marca")
        self.assertEqual(tres["semana"]["reserva"]["id"], "2026-12-20")

    def test_sin_la_inflacion_de_diciembre_no_sale_el_anio(self):
        indicadores, series = self._pais("2027-01-17")  # la inflación llega hasta noviembre de 2026
        sale = n.armar("ar", indicadores, series, {}, date(2027, 1, 18))
        self.assertIsNone(sale["anio"]["actual"])
        self.assertIn("La edición 2026", sale["anio"]["proxima"])
        # y si ya había una edición anterior, se queda esa
        previa = {"anio": {"actual": {"id": "2025", "secciones": [], "zocalo": [], "pronostico": {}, "cierre": {}, "miro": {}}, "reserva": None}}
        self.assertEqual(n.armar("ar", indicadores, series, {}, date(2027, 1, 18), previa)["anio"]["actual"]["id"], "2025")

    def test_ultimo_momento_dura_dos_dias(self):
        indicadores, series = self._pais()
        indicadores[2] = INFLACION | {"estado": {"ultima_fecha": "2026-11-01", "publicado": "2026-12-20"}}
        series["inflacion_mensual"][-1] = ("2026-11-01", 1.2)
        placas = n.armar("ar", indicadores, series, {}, date(2026, 12, 21))["ultimo"]
        self.assertEqual([(p["id"], p["vence"], p["cartel"]) for p in placas], [("inflacion_mensual", "2026-12-22", "INFLACIÓN MENSUAL: 1,2%")])
        self.assertEqual(n.armar("ar", indicadores, series, {}, date(2026, 12, 23))["ultimo"], [])

    def test_ultimo_momento_por_un_salto_del_mercado(self):
        indicadores, series = self._pais()
        riesgo = RIESGO | {"estado": {"ultima_fecha": "2026-12-20", "publicado": "2026-12-21"}}
        indicadores[0] = riesgo
        # Un día normal (se mueve como siempre): no hay placa
        series["riesgo_pais"] = diaria([900 + 3 * (i % 2) for i in range(1201)], "2026-12-20")
        self.assertEqual(n.armar("ar", indicadores, series, {}, date(2026, 12, 21))["ultimo"], [])
        # Un salto de un día para el otro, muy fuera de lo común: sale
        series["riesgo_pais"] = diaria([900 + 3 * (i % 2) for i in range(1200)] + [1010], "2026-12-20")
        placas = n.armar("ar", indicadores, series, {}, date(2026, 12, 21))["ultimo"]
        self.assertEqual([p["id"] for p in placas], ["riesgo_pais"])
        self.assertIn("en un día", placas[0]["bajada"])

    def test_ultimo_momento_de_un_dato_de_segunda_solo_si_es_muy_fuerte(self):
        industria = {"id": "industria", "nombre": "Producción industrial", "frecuencia": "mensual", "unidad": "índice 2004 = 100", "mejor": "sube",
                     "rezago_dias": 15, "estado": {"ultima_fecha": "2026-11-01", "publicado": "2026-12-21"}}
        indicadores, series = self._pais()
        series["industria"] = mensual([100.0 + (i % 2) for i in range(83)] + [101.5], (2019, 12))  # un movimiento común
        self.assertEqual(n.armar("ar", [*indicadores, industria], series, {}, date(2026, 12, 21))["ultimo"], [])
        series["industria"] = mensual([100.0 + (i % 2) for i in range(83)] + [92.0], (2019, 12))   # una caída 8 veces mayor a lo habitual
        placas = n.armar("ar", [*indicadores, industria], series, {}, date(2026, 12, 21))["ultimo"]
        self.assertEqual([p["id"] for p in placas], ["industria"])


if __name__ == "__main__":
    unittest.main()
