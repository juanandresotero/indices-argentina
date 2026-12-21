"""Fuentes de educación (Argentina y Uruguay). Investigadas el 20/12/2026: research_notes/Indicadores de educación/.

- UNESCO (UIS): gasto público en educación como % del PIB, para los dos países con el mismo criterio (API sin clave).
- INEEd (Uruguay), Mirador Educativo: egreso, asistencia, salario docente y PISA. Es la API del gráfico del sitio
  (no documentada): si cambia, se caen juntos; el auditor lo va a marcar.
- CGECSE (Argentina): salario docente, maestro de grado con 10 años de antigüedad, fila "Promedio Ponderado".
- DiNIEE (Argentina): abandono interanual en la secundaria, del Relevamiento Anual de escuelas.
Todo es anual salvo el salario docente argentino (trimestral)."""
import io
import json
import re
import zipfile

import openpyxl

from fuentes import pedir_bytes

MESES = {"marzo": 3, "junio": 6, "septiembre": 9, "diciembre": 12}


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
    k_meses = next(k for k, f in enumerate(filas) if sum(1 for c in f if isinstance(c, str) and c.strip().lower() in MESES) >= 4)
    anios, meses = filas[k_meses - 1], filas[k_meses]
    promedio = next(f for f in filas if any(isinstance(c, str) and c.strip() == "Promedio Ponderado" for c in f))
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
    nombre = next(n for n in z.namelist() if n.endswith(".xlsx") and "divisi" in n.lower())
    libro = openpyxl.load_workbook(io.BytesIO(z.read(nombre)), read_only=True, data_only=True)
    puntos = []
    for hoja in libro.worksheets:
        periodo = re.fullmatch(r"(\d{4})-\d{4}", hoja.title.strip())
        if not periodo:
            continue
        filas = list(hoja.iter_rows(max_row=40, values_only=True))
        k = next(k for k, f in enumerate(filas) if any(isinstance(c, str) and c.strip().startswith(origen["nivel"]) for c in f))
        j = next(j for j, c in enumerate(filas[k]) if isinstance(c, str) and c.strip().startswith(origen["nivel"]))
        total = next(f for f in filas[k:] if isinstance(f[0], str) and f[0].strip().startswith("Total Pa"))
        if isinstance(total[j], (int, float)):
            puntos.append((f"{periodo.group(1)}-01-01", round(float(total[j]), 2)))
    return _filtrar(puntos, desde)


BUSCADORES = {"unesco": unesco, "ineed": ineed, "cgecse_salario": cgecse_salario, "diniee_abandono": diniee_abandono}
