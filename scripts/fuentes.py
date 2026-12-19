"""Cómo pedirle datos a cada fuente. Cada función devuelve [(fecha_iso, valor), ...]."""
import csv
import json
import re
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

AGENTE = "Mozilla/5.0 (indices-argentina; uso personal)"


def pedir_bytes(url, intentos=3, aceptar="*/*"):
    error = None
    for intento in range(intentos):
        try:
            pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept": aceptar})
            with urllib.request.urlopen(pedido, timeout=90) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 — reintentamos ante cualquier falla de red
            error = e
            time.sleep(3 * (intento + 1))
    raise RuntimeError(f"No respondió {url.split('?')[0]}: {error}")


def pedir_json(url):
    return json.loads(pedir_bytes(url, aceptar="application/json"))


def inicio_de_trimestre(d):
    """date/datetime -> 'AAAA-MM-01' del primer mes de su trimestre."""
    return f"{d.year:04d}-{(d.month - 1) // 3 * 3 + 1:02d}-01"


def datos_gob(origen, desde):
    """API Series de Tiempo del gobierno (datos.gob.ar)."""
    params = urllib.parse.urlencode({"ids": origen["serie"], "format": "json",
                                     "limit": 1000, "start_date": desde})
    d = pedir_json(f"https://apis.datos.gob.ar/series/api/series/?{params}")
    return [(f, v) for f, v in d["data"] if v is not None]


def bcra(origen, desde):
    """API de Estadísticas del Banco Central, v4 (con paginado)."""
    puntos, offset, limite = [], 0, 3000
    hasta = date.today().isoformat()
    while True:
        url = (f"https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/{origen['variable']}"
               f"?desde={desde}&hasta={hasta}&limit={limite}&offset={offset}")
        d = pedir_json(url)
        detalle = d["results"][0]["detalle"] if d["results"] else []
        puntos += [(x["fecha"], x["valor"]) for x in detalle if x["valor"] is not None]
        total = d["metadata"]["resultset"]["count"]
        offset += limite
        if offset >= total or not detalle:
            break
    return sorted(puntos)


def argentinadatos(origen, desde):
    """argentinadatos.com — fuente comunitaria (no oficial)."""
    d = pedir_json(f"https://api.argentinadatos.com/v1/{origen['ruta']}")
    return sorted((x["fecha"], x[origen["campo"]]) for x in d
                  if x["fecha"] >= desde and x.get(origen["campo"]) is not None)


def csv_manual(origen, desde, raiz=Path(".")):
    """Planilla cargada a mano (para fuentes sin servicio automático, p.ej. UCA)."""
    ruta = raiz / origen["archivo"]
    if not ruta.exists():
        return []
    with ruta.open(encoding="utf-8") as f:
        filas = list(csv.DictReader(f))
    return sorted((fila["fecha_iso"], float(fila[origen["columna"]])) for fila in filas
                  if fila.get(origen["columna"], "").strip() and fila["fecha_iso"] >= desde)


_CACHE_FINANZAS = {}
PAGINA_FINANZAS = "https://www.argentina.gob.ar/economia/finanzas/datos-trimestrales-de-la-deuda"


def _libro_finanzas():
    """Baja (una vez por corrida) el último boletín trimestral de deuda de la Secretaría de Finanzas."""
    if "libro" not in _CACHE_FINANZAS:
        import io
        import openpyxl  # única dependencia externa; solo la usa la deuda

        html = pedir_bytes(PAGINA_FINANZAS).decode("utf-8", "ignore")
        enlaces = re.findall(r'(?:https://[^"\']+)?/sites/default/files/deuda_publica_(\d\d)-(\d\d)-(\d{4})[^"\']*?\.xlsx', html)
        urls = re.findall(r'((?:https://[^"\']+)?/sites/default/files/deuda_publica_\d\d-\d\d-\d{4}[^"\']*?\.xlsx)', html)
        if not urls:
            raise RuntimeError("no encontré el archivo de deuda en la página de Finanzas")
        fechas = [f"{a}-{m}-{d}" for d, m, a in enlaces]
        url = urls[fechas.index(max(fechas))]
        if url.startswith("/"):
            url = "https://www.argentina.gob.ar" + url
        contenido = pedir_bytes(url.replace("://back.", "://www."))
        _CACHE_FINANZAS["libro"] = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
    return _CACHE_FINANZAS["libro"]


def _fecha_de_encabezado(texto):
    """'2016 (1)' -> 4º trimestre 2016; '2do. Trim. 2026 (1)' -> 2º trimestre 2026."""
    texto = str(texto)
    anio = re.search(r"(19|20)\d\d", texto)
    if not anio:
        return None
    trim = re.match(r"\s*(\d)", texto) if "Trim" in texto else None
    mes = (int(trim.group(1)) - 1) * 3 + 1 if trim else 10
    return f"{anio.group(0)}-{mes:02d}-01"


def finanzas(origen, desde):
    """Boletín trimestral de deuda pública (Secretaría de Finanzas)."""
    hoja = _libro_finanzas()[origen["hoja"]]
    filas = list(hoja.iter_rows(max_col=40, values_only=True))
    puntos = []
    if "columna" in origen:  # tabla con fechas en la columna B (p.ej. A.4.5)
        for fila in filas:
            fecha, valor = fila[1], fila[origen["columna"] - 1]
            if hasattr(fecha, "year") and isinstance(valor, (int, float)):
                puntos.append((inicio_de_trimestre(fecha), float(valor)))
    else:  # tabla con años en una fila de encabezado y el indicador por etiqueta (p.ej. A.4.7)
        encabezado = next(f for f in filas if f and any(str(c).startswith("2016") for c in f if c is not None))
        fila = next(f for f in filas if any(isinstance(c, str) and c.strip() == origen["fila"] for c in f))
        for titulo, valor in zip(encabezado, fila):
            fecha = _fecha_de_encabezado(titulo) if titulo is not None else None
            if fecha and isinstance(valor, (int, float)):
                puntos.append((fecha, float(valor)))
    return sorted(p for p in puntos if p[0] >= desde)


def fmi(origen, desde):
    """API SDMX oficial del FMI (api.imf.org)."""
    url = (f"https://api.imf.org/external/sdmx/2.1/data/{origen['flujo']}/{origen['clave']}"
           f"?startPeriod={desde[:7]}")
    xml = pedir_bytes(url).decode("utf-8", "ignore")
    puntos = []
    for obs in re.findall(r"<Obs\b[^>]*>", xml):
        periodo = re.search(r'TIME_PERIOD="(\d{4})-M(\d\d)"', obs)
        valor = re.search(r'OBS_VALUE="([^"]+)"', obs)
        if periodo and valor and valor.group(1) not in ("NaN", ""):
            puntos.append((f"{periodo.group(1)}-{periodo.group(2)}-01", float(valor.group(1))))
    return sorted(puntos)


BUSCADORES = {"datos_gob": datos_gob, "bcra": bcra, "argentinadatos": argentinadatos, "csv": csv_manual,
              "finanzas": finanzas, "fmi": fmi}
