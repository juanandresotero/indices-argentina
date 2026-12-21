"""Fuentes de educación (Argentina y Uruguay). Investigadas el 20/12/2026: research_notes/Indicadores de educación/.

- UNESCO (UIS): gasto público en educación como % del PIB, para los dos países con el mismo criterio (API sin clave).
- INEEd (Uruguay), Mirador Educativo: egreso, asistencia, salario docente y PISA. Es la API del gráfico del sitio
  (no documentada): si cambia, se caen juntos; el auditor lo va a marcar.
- CGECSE (Argentina): salario docente, maestro de grado con 10 años de antigüedad, fila "Promedio Ponderado".
- DiNIEE (Argentina): abandono interanual en la secundaria, del Relevamiento Anual de escuelas.
- INDEC (Argentina), microdatos de la EPH: jóvenes de 20 a 24 años con la secundaria completa.
Todo es anual salvo el salario docente y la EPH argentinos (trimestrales)."""
import io
import json
import re
import csv
import zipfile
from datetime import date

import openpyxl

from fuentes import pedir_bytes

MESES = {"marzo": 3, "junio": 6, "septiembre": 9, "diciembre": 12}


def _primero(iterable, que):
    """El primero que cumple, o un error que dice qué no se encontró (un StopIteration suelto no dice nada)."""
    for x in iterable:
        return x
    raise RuntimeError(f"No encontré {que}: ¿cambió el formato del archivo?")


def _filtrar(puntos, desde):
    return sorted((f, v) for f, v in puntos if v is not None and f >= desde)


def unesco(origen, desde):
    """UNESCO UIS. origen: indicador (p.ej. XGDP.FSGOV), pais (ARG, URY)."""
    url = (f"https://api.uis.unesco.org/api/public/data/indicators?indicator={origen['indicador']}"
           f"&geoUnit={origen['pais']}&start=2001")
    datos = json.loads(pedir_bytes(url, aceptar="application/json"))
    return _filtrar([(f"{r['year']}-01-01", round(float(r["value"]), 3)) for r in datos.get("records", []) if r.get("value") is not None], desde)


def ineed(origen, desde):
    """Mirador Educativo del INEEd. origen: codigo ("8-2"), desagregacion (99 = total, por defecto) y categoria
    (en algunas series vienen dos juntas: en el salario docente, 1 = ANEP pública y 2 = enseñanza privada)."""
    url = f"https://mirador.ineed.edu.uy/indicadores/valoresgrafica/{origen['codigo']}-{origen.get('desagregacion', 99)}.html"
    valores = json.loads(pedir_bytes(url, aceptar="application/json"))["_embedded"]["values"]
    categoria = origen.get("categoria")
    return _filtrar([(f"{v['valuesYear']}-01-01", float(v["value"])) for v in valores
                     if v.get("value") not in (None, "", "-") and (categoria is None or v["disaggregateOptionCategoryCode"] == categoria)], desde)


def _enlace_de_la_pagina(pagina, contiene):
    """El Ministerio cambia el nombre del archivo en cada subida (_0.xlsx, _2.xlsx): se toma el link de su página."""
    html = pedir_bytes(pagina).decode("utf-8", "replace")
    for url in re.findall(r'href="([^"]+)"', html):
        if contiene in url:
            return url if url.startswith("http") else f"https://www.argentina.gob.ar{url}"
    raise RuntimeError(f"No encontré el archivo '{contiene}' en {pagina}")


def cgecse_salario(origen, desde):
    """Salario docente (CGECSE): una columna por trimestre (año arriba, mes abajo) y la fila "Promedio Ponderado".
    origen: archivo (parte del nombre: "salario_bruto")."""
    url = _enlace_de_la_pagina("https://www.argentina.gob.ar/educacion/evaluacion-e-informacion-educativa/series-salario-docente", origen["archivo"])
    contenido = pedir_bytes(url)
    if not contenido.startswith(b"PK"):
        raise RuntimeError("El salario docente no vino como Excel")
    filas = list(openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True))
    k_meses = _primero((k for k, f in enumerate(filas) if sum(1 for c in f if isinstance(c, str) and c.strip().lower() in MESES) >= 4), "la fila de los meses")
    anios, meses = filas[k_meses - 1], filas[k_meses]
    promedio = _primero((f for f in filas if any(isinstance(c, str) and c.strip() == "Promedio Ponderado" for c in f)), "la fila Promedio Ponderado")
    puntos, anio = [], None
    for j, mes in enumerate(meses):
        if isinstance(anios[j], (int, float)):
            anio = int(anios[j])
        if anio and isinstance(mes, str) and mes.strip().lower() in MESES and isinstance(promedio[j], (int, float)):
            puntos.append((f"{anio}-{MESES[mes.strip().lower()]:02d}-01", float(promedio[j])))
    return _filtrar(puntos, desde)


def diniee_abandono(origen, desde):
    """Abandono interanual (DiNIEE): una hoja por período ("2024-2025") con la fila "Total País" y la columna Total
    del nivel. origen: nivel ("Secundaria"). El dato 2024-2025 (los que estaban en 2024 y no siguieron en 2025) se
    fecha en 2024."""
    z = zipfile.ZipFile(io.BytesIO(pedir_bytes("https://www.argentina.gob.ar/sites/default/files/2018/04/tasa_de_abandono_interanual.zip")))
    nombre = _primero((n for n in z.namelist() if n.endswith(".xlsx") and "divisi" in n.lower()), "el Excel por división político-territorial")
    libro = openpyxl.load_workbook(io.BytesIO(z.read(nombre)), read_only=True, data_only=True)
    puntos = []
    for hoja in libro.worksheets:
        periodo = re.fullmatch(r"(\d{4})-\d{4}", hoja.title.strip())
        if not periodo:
            continue
        filas = list(hoja.iter_rows(max_row=40, values_only=True))
        k = _primero((k for k, f in enumerate(filas) if any(isinstance(c, str) and c.strip().startswith(origen["nivel"]) for c in f)), f"la columna {origen['nivel']} en {hoja.title}")
        j = _primero((j for j, c in enumerate(filas[k]) if isinstance(c, str) and c.strip().startswith(origen["nivel"])), f"la columna {origen['nivel']}")
        total = _primero((f for f in filas[k:] if isinstance(f[0], str) and f[0].strip().startswith("Total Pa")), f"la fila Total País en {hoja.title}")
        if isinstance(total[j], (int, float)):
            puntos.append((f"{periodo.group(1)}-01-01", round(float(total[j]), 2)))
    return _filtrar(puntos, desde)


def _zip_eph(anio, trimestre):
    """El zip de microdatos de un trimestre. El INDEC cambió los nombres con los años (EPH_usu_2_Trim_2026_txt.zip,
    EPH_usu_1er_Trim_2017_txt.zip...) y si el archivo no existe contesta una página web con código 200: se prueban
    los nombres conocidos y se acepta solo lo que empieza como zip ("PK")."""
    orden = {1: "1er", 2: "2do", 3: "3er", 4: "4to"}[trimestre]
    for nombre in (f"EPH_usu_{trimestre}_Trim_{anio}_txt.zip", f"EPH_usu_{orden}_Trim_{anio}_txt.zip", f"EPH_usu_{trimestre}er_Trim_{anio}_txt.zip",
                   f"EPH_usu_{orden}Trim_{anio}_txt.zip", f"EPH_usu_{trimestre}_trim_{anio}_txt.zip", f"EPH_usu_{orden}_trim_{anio}_txt.zip"):
        try:
            contenido = pedir_bytes(f"https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/{nombre}", intentos=2)
        except RuntimeError:
            continue
        if contenido.startswith(b"PK"):
            return zipfile.ZipFile(io.BytesIO(contenido))
    return None


def secundaria_completa(filas, edad_desde=20, edad_hasta=24):
    """% (ponderado) de las personas de esa edad con secundaria completa o más (NIVEL_ED 4, 5 o 6; 9 = no sabe)."""
    total = completa = 0.0
    for f in filas:
        try:
            edad, nivel, peso = int(f["CH06"]), f["NIVEL_ED"].strip(), float(f["PONDERA"])
        except (KeyError, ValueError):
            continue
        if edad_desde <= edad <= edad_hasta and nivel not in ("", "9"):
            total += peso
            completa += peso if nivel in ("4", "5", "6") else 0
    return round(100 * completa / total, 2) if total else None


def eph_secundaria(origen, desde, hoy=None):
    """Jóvenes de 20 a 24 con secundaria completa, por trimestre, de los microdatos de la EPH (solo aglomerados urbanos).
    Cada corrida baja los últimos `trimestres` (4 por defecto, unos 3 MB cada uno): la historia ya queda guardada."""
    hoy = hoy or date.today()
    anio, trim = hoy.year, (hoy.month - 1) // 3 + 1
    puntos = []
    for _ in range(origen.get("trimestres", 4)):
        trim -= 1
        if trim == 0:
            anio, trim = anio - 1, 4
        fecha = f"{anio}-{3 * (trim - 1) + 1:02d}-01"
        if fecha < max(desde, "2016-04-01"):  # la EPH se retomó en el 2do trimestre de 2016
            break
        z = _zip_eph(anio, trim)
        if not z:
            continue  # todavía no salió (o ese trimestre no se relevó)
        # La base de personas se llama "usu_individual" (salvo en 2020-T4: "usu_personas")
        nombre = next((n for n in z.namelist() if ("individual" in n.lower() or "personas" in n.lower()) and n.lower().endswith(".txt")), None)
        if nombre:
            valor = secundaria_completa(csv.DictReader(io.StringIO(z.read(nombre).decode("latin-1")), delimiter=";"))
            if valor is not None:
                puntos.append((fecha, valor))
    return _filtrar(puntos, desde)


BUSCADORES = {"eph_secundaria": eph_secundaria, "unesco": unesco, "ineed": ineed, "cgecse_salario": cgecse_salario, "diniee_abandono": diniee_abandono}
