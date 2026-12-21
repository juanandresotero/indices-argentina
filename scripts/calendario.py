"""Calendario oficial de publicaciones del INDEC: qué dato sale qué día y a qué hora (los próximos meses).

El INDEC no ofrece un archivo de datos: se lee su página del mes (el número del día y, debajo, el título y la hora de
cada publicación; también las que ya salieron). Se empareja cada título con los indicadores de la
app; lo que no se reconoce no se usa. Cada una lleva el período que trae, para no confundir "sale algo" con "sale el
dato que falta". Si el INDEC no responde, la app sigue con sus fechas estimadas."""
import html
import re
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
    ("Mercado de trabajo. Tasas e indicadores", ["desempleo", "tasa_empleo", "tasa_actividad", "informalidad"]),
    ("Evolución de la distribución del ingreso", ["gini"]),
    ("Informe de avance del nivel de actividad", ["pbi", "consumo", "inversion"]),
    ("Balanza de pagos", ["cuenta_corriente"]),
    ("Bases de microdatos de la Encuesta Permanente de Hogares", ["secundaria_completa_20_24"]),
]
ORDINALES = {"primer": 1, "segundo": 2, "tercer": 3, "cuarto": 4}


def periodo_del_titulo(titulo):
    """El período que trae una publicación, como fecha de inicio ("2026-11-01" para "Noviembre de 2026",
    "2026-07-01" para "Tercer trimestre de 2026" o "Segundo semestre de 2026", "2025-01-01" para "Año 2025")."""
    t = titulo.lower()
    m = re.search(r"\b(primer|segundo|tercer|cuarto) trimestre de (\d{4})", t)
    if m:
        return f"{m.group(2)}-{3 * (ORDINALES[m.group(1)] - 1) + 1:02d}-01"
    m = re.search(r"\b(primer|segundo) semestre de (\d{4})", t)
    if m:
        return f"{m.group(2)}-{'01' if m.group(1) == 'primer' else '07'}-01"
    m = re.search(r"\b(" + "|".join(x.lower() for x in MESES) + r") de (\d{4})", t)
    if m:
        return f"{m.group(2)}-{[x.lower() for x in MESES].index(m.group(1)) + 1:02d}-01"
    m = re.search(r"\baño (\d{4})", t)
    return f"{m.group(1)}-01-01" if m else None


_TITULO = re.compile(r'class="cal-content text-calendario">\s*([^<]+?)\s*</div>')
_HORA = re.compile(r'class="cal-content text-calendario text-center">\s*(\d{1,2}):(\d{2})\s*hs')


def leer_mes(anio, mes):
    """[(fecha ISO, hora "HH:MM", título)] de un mes del calendario del INDEC. Se lee el texto de la página (el día y,
    debajo, título y hora de cada publicación): el link "agendar" solo aparece en las que todavía no salieron."""
    pagina = pedir_bytes(f"https://www.indec.gob.ar/Calendario/FiltrosCalendario/mes/{MESES[mes - 1]}-{anio}/1", intentos=2)
    texto = html.unescape(pagina.decode("utf-8", "replace"))
    salida = []
    for bloque in texto.split('class="nro-dia">')[1:]:
        dia = re.match(r"\s*(\d{1,2})", bloque)
        if not dia:
            continue
        for titulo, (h, m) in zip(_TITULO.findall(bloque), _HORA.findall(bloque)):
            salida.append((f"{anio}-{mes:02d}-{int(dia.group(1)):02d}", f"{int(h):02d}:{m}", " ".join(titulo.split())))
    return salida


def emparejar(titulo):
    """Los indicadores de la app que trae una publicación (lista vacía si no es de las que sigue la app)."""
    for comienzo, ids in REGLAS:
        if titulo.lower().startswith(comienzo.lower()):
            return ids
    return []


def calendario_indec(hoy=None, meses=4):
    """Las publicaciones del INDEC con datos de la app: las del mes pasado (para saber si alguna ya salió y la app no
    la tiene) y las de este mes y los `meses` siguientes, cada una con el período que trae."""
    hoy = hoy or date.today()
    anio, mes = (hoy.year - 1, 12) if hoy.month == 1 else (hoy.year, hoy.month - 1)
    salida, leidas = [], 0
    for _ in range(meses + 1):
        mes_leido = leer_mes(anio, mes)
        leidas += len(mes_leido)
        for fecha, hora, titulo in mes_leido:
            ids = emparejar(titulo)
            if ids:
                salida.append({"fecha": fecha, "hora": hora, "titulo": titulo, "periodo": periodo_del_titulo(titulo),
                               "ids": ids, "fuente": "INDEC", "oficial": True})
        anio, mes = (anio + 1, 1) if mes == 12 else (anio, mes + 1)
    if not leidas:  # la página cambió de forma: mejor quedarse con el calendario anterior que pisarlo con uno vacío
        raise RuntimeError("El calendario del INDEC vino sin publicaciones: ¿cambió la página?")
    return sorted(salida, key=lambda x: (x["fecha"], x["hora"]))
