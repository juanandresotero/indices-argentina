"""Calendario oficial de publicaciones del INDEC: qué dato sale qué día y a qué hora (los próximos meses).

El INDEC no ofrece un archivo de datos, pero cada publicación de su calendario trae un link "agendar" de Google
Calendar con el título completo, el día y la hora: se lee de ahí. Se empareja cada título con los indicadores de la
app; lo que no se reconoce no se usa. Si el INDEC no responde, la app sigue con sus fechas estimadas."""
import html
import re
import urllib.parse
from datetime import date

from fuentes import pedir_bytes

MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]

# Comienzo del título oficial (sin el período) → indicadores de la app que trae esa publicación
REGLAS = [
    ("Índice de precios al consumidor (IPC). Cobertura nacional", ["inflacion_mensual", "inflacion_interanual"]),
    ("Estimador mensual de actividad económica", ["emae"]),
    ("Índice de producción industrial manufacturero", ["industria"]),
    ("Indicadores de coyuntura de la actividad de la construcción", ["construccion"]),
    ("Intercambio comercial argentino", ["exportaciones", "importaciones", "saldo_comercial"]),
    ("Encuesta de supermercados", ["ventas_supermercados"]),
    ("Índice de salarios", ["salario_real"]),
    ("Incidencia de la pobreza y la indigencia", ["pobreza"]),
    ("Encuesta permanente de hogares (EPH) total urbano. Principales tasas", ["desempleo", "tasa_empleo", "tasa_actividad"]),
    ("Mercado de trabajo. Tasas e indicadores", ["desempleo", "tasa_empleo", "tasa_actividad"]),
    ("Informalidad laboral", ["informalidad"]),
    ("Evolución de la distribución del ingreso", ["gini"]),
    ("Informe de avance del nivel de actividad", ["pbi", "consumo", "inversion"]),
    ("Balanza de pagos", ["cuenta_corriente"]),
    ("Bases de microdatos de la Encuesta Permanente de Hogares", ["secundaria_completa_20_24"]),
]
_LINK = re.compile(r"calendar/render\?action=TEMPLATE&text=(.*?)&dates=(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})")


def leer_mes(anio, mes):
    """[(fecha ISO, hora "HH:MM", título)] de un mes del calendario del INDEC."""
    pagina = pedir_bytes(f"https://www.indec.gob.ar/Calendario/FiltrosCalendario/mes/{MESES[mes - 1]}-{anio}/1", intentos=2)
    texto = html.unescape(pagina.decode("utf-8", "replace"))
    salida = []
    for m in _LINK.finditer(texto):
        titulo = urllib.parse.unquote_plus(m.group(1)).strip()
        salida.append((f"{m.group(2)}-{m.group(3)}-{m.group(4)}", f"{m.group(5)}:{m.group(6)}", titulo))
    return salida


def emparejar(titulo):
    """Los indicadores de la app que trae una publicación (lista vacía si no es de las que sigue la app)."""
    for comienzo, ids in REGLAS:
        if titulo.lower().startswith(comienzo.lower()):
            return ids
    return []


def calendario_indec(hoy=None, meses=3):
    """Las publicaciones del INDEC desde hoy y por `meses` meses que traen datos de la app."""
    hoy = hoy or date.today()
    salida, anio, mes = [], hoy.year, hoy.month
    for _ in range(meses):
        for fecha, hora, titulo in leer_mes(anio, mes):
            ids = emparejar(titulo)
            if ids and fecha >= hoy.isoformat():
                salida.append({"fecha": fecha, "hora": hora, "titulo": titulo, "ids": ids, "fuente": "INDEC", "oficial": True})
        anio, mes = (anio + 1, 1) if mes == 12 else (anio, mes + 1)
    return sorted(salida, key=lambda x: (x["fecha"], x["hora"]))
