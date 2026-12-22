"""Cómo pedirle datos a cada fuente. Cada función devuelve [(fecha_iso, valor), ...]."""
import csv
import json
import re
import ssl
import time
import urllib.parse
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

AGENTE = "Mozilla/5.0 (indices-argentina; uso personal)"


import os

# Sitios que se sabe que no responden desde donde corre la tarea (p.ej. mecon.gob.ar desde GitHub, en EE.UU.).
_SITIOS_CAIDOS = {x.strip() for x in os.environ.get("SITIOS_A_SALTEAR", "").split(",") if x.strip()}


_FALLAS = {}  # cuántos pedidos seguidos fallaron por sitio en esta corrida

# El Banco Central del Uruguay no manda completa su cadena de certificados (Windows la completa solo; Linux, donde corre
# la tarea, no). Se suman los dos intermedios oficiales de Certum (repository.certum.pl), que llegan a una raíz de
# confianza: la verificación sigue completa, no se apaga para nadie. Vencen en 2027: si el BCU falla por certificado,
# bajar de nuevo los de la dirección "CA Issuers" que trae el certificado del sitio.
CONTEXTO_TLS = ssl.create_default_context()
CONTEXTO_TLS.load_verify_locations(cafile=str(Path(__file__).with_name("certificados_bcu_uy.pem")))


LIMITE_DESCARGA = 120  # segundos como mucho para bajar un archivo entero (el timeout de 45 es por espera, no total)


def _leer_con_limite(r, limite):
    """Lee la respuesta de a pedazos y la corta si tarda más de `limite` segundos en total: un sitio que manda los datos
    de a gotas nunca dispara el timeout por espera, y así una sola fuente llegó a frenar la corrida de Uruguay 10 minutos."""
    fin, partes = time.monotonic() + limite, []
    while True:
        parte = r.read(65536)
        if not parte:
            return b"".join(partes)
        partes.append(parte)
        if time.monotonic() > fin:
            raise TimeoutError(f"la descarga pasó de {limite} segundos")


def pedir_bytes(url, intentos=3, aceptar="*/*", datos=None, cabeceras=None):
    """Pide una URL con reintentos (también si el sitio responde "estoy ocupado": HTTP 429 o 5xx).
    Un sitio se da por caído recién después de 2 pedidos seguidos que fallan del todo: antes, un solo corte de red
    hacía saltear al sitio el resto de la corrida (y con datos.gob.ar eso eran 27 indicadores)."""
    sitio = urllib.parse.urlparse(url).netloc
    if sitio in _SITIOS_CAIDOS:
        raise RuntimeError(f"{sitio} no respondió antes en esta corrida")
    error = None
    for intento in range(intentos):
        try:
            pedido = urllib.request.Request(url, data=datos, headers={"User-Agent": AGENTE, "Accept": aceptar, **(cabeceras or {})})
            with urllib.request.urlopen(pedido, timeout=45, context=CONTEXTO_TLS) as r:
                datos = _leer_con_limite(r, LIMITE_DESCARGA)
            _FALLAS[sitio] = 0
            return datos
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500:  # el sitio responde, pero ese archivo no está: no reintentar
                raise RuntimeError(f"{url.split('?')[0]}: HTTP {e.code}") from e
            error = e
        except Exception as e:  # noqa: BLE001 — falla de red: reintentamos
            error = e
        time.sleep(4 * (intento + 1))
    _FALLAS[sitio] = _FALLAS.get(sitio, 0) + 1
    if _FALLAS[sitio] >= 2:  # dos pedidos seguidos sin respuesta: el sitio se saltea el resto de la corrida
        _SITIOS_CAIDOS.add(sitio)
    raise RuntimeError(f"No respondió {url.split('?')[0]}: {error}")


def pedir_json(url):
    return json.loads(pedir_bytes(url, aceptar="application/json"))


def inicio_de_trimestre(d):
    """date/datetime -> 'AAAA-MM-01' del primer mes de su trimestre."""
    return f"{d.year:04d}-{(d.month - 1) // 3 * 3 + 1:02d}-01"


def datos_gob(origen, desde):
    """API Series de Tiempo del gobierno (datos.gob.ar)."""
    # Devuelve hasta 1000 datos por pedido: las series diarias largas vienen en varias páginas.
    puntos, inicio = [], 0
    while True:
        params = urllib.parse.urlencode({"ids": origen["serie"], "format": "json",
                                         "limit": 1000, "start": inicio, "start_date": desde})
        d = pedir_json(f"https://apis.datos.gob.ar/series/api/series/?{params}")
        puntos += [(f, v) for f, v in d["data"] if v is not None]
        if len(d["data"]) < 1000 or inicio > 20000:
            break
        inicio += 1000
    return puntos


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
    """argentinadatos.com — fuente comunitaria (no oficial). Los sábados y domingos repite el valor del viernes:
    esos días se descartan (si no, "el último dato" se ve sin cambios y la brecha se calcula contra otro día)."""
    d = pedir_json(f"https://api.argentinadatos.com/v1/{origen['ruta']}")
    return sorted((x["fecha"][:10], x[origen["campo"]]) for x in d
                  if x["fecha"] >= desde and x.get(origen["campo"]) is not None and date.fromisoformat(x["fecha"][:10]).weekday() < 5)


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


# ---------------- RIGI (grandes inversiones aprobadas) ----------------
# El portal oficial (argentina.gob.ar/economia/rigi) toma sus datos de esta planilla pública del Ministerio de Economía.
PLANILLA_RIGI = "https://docs.google.com/spreadsheets/d/1eytHJrzUjIFOXI-P1Hx_wbmZiSqPxVle059Djdos6u8/gviz/tq?tqx=out:csv&sheet="
PAGINA_RIGI = "https://www.argentina.gob.ar/economia/rigi"
ARCHIVO_RIGI = "datos_manuales/rigi_aprobados.csv"
ARCHIVO_RIGI_EVALUACION = "datos_manuales/rigi_evaluacion.json"
_RIGI_LISTO = {}


def _planilla_rigi(hoja):
    texto = pedir_bytes(PLANILLA_RIGI + hoja).decode("utf-8")
    filas = list(csv.DictReader(texto.splitlines()))
    return filas[1:]  # la primera fila son los títulos "lindos"


def sincronizar_rigi(raiz=Path("."), hoy=None):
    """Trae la lista oficial y la fusiona con la planilla guardada (que tiene la fecha de cada resolución).
    Proyecto nuevo: se agrega con la fecha en que se detectó. Monto cambiado (ampliación): se actualiza.
    Devuelve las filas guardadas. Si el portal no responde, usa lo guardado."""
    ruta = raiz / ARCHIVO_RIGI
    with ruta.open(encoding="utf-8") as f:
        guardadas = list(csv.DictReader(f))
    if "filas" in _RIGI_LISTO:
        return _RIGI_LISTO["filas"]
    hoy = hoy or date.today().isoformat()
    try:
        oficiales = {}
        for fila in _planilla_rigi("dataset"):  # un proyecto en varias provincias aparece repetido
            oficiales.setdefault(fila["nombre"].strip(), fila)
        por_nombre = {g["nombre_portal"]: g for g in guardadas}
        for nombre, fila in oficiales.items():
            monto = _numero(fila.get("inv-comprometida"))
            if monto is None:
                continue
            if nombre in por_nombre:
                por_nombre[nombre]["monto_musd"] = f"{monto:g}"
            else:
                guardadas.append({"fecha_iso": hoy, "nombre_portal": nombre, "proyecto": nombre, "empresas": fila.get("empresa", ""),
                                  "sector": fila.get("sector", ""), "provincia": fila.get("provincia", ""), "monto_musd": f"{monto:g}",
                                  "resolucion": "", "enlace": fila.get("enlace", ""), "fecha_es": "detección"})
        with ruta.open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(guardadas[0].keys()))
            w.writeheader()
            w.writerows(guardadas)
        # Proyectos en evaluación: la hoja trae una sola fila con totales (cantidad, inversión, …)
        filas_ev = list(csv.reader(pedir_bytes(PLANILLA_RIGI + "evaluacion").decode("utf-8").splitlines()))
        if len(filas_ev) > 1 and filas_ev[1][0].strip():
            fila = filas_ev[1]
            (raiz / ARCHIVO_RIGI_EVALUACION).write_text(json.dumps(
                {"cantidad": int(float(fila[0])), "monto_musd": float(fila[1]), "consultado": hoy, "fuente": PAGINA_RIGI}), encoding="utf-8")
    except Exception as e:  # noqa: BLE001 — sin portal, queda lo guardado
        print(f"  aviso: el portal del RIGI no respondió ({e}); uso lo guardado")
    _RIGI_LISTO["filas"] = guardadas
    return guardadas


def acumular_rigi(filas, medida, hasta):
    """Serie mensual acumulada desde la primera aprobación: miles de millones de US$ o cantidad de proyectos."""
    filas = sorted(filas, key=lambda f: f["fecha_iso"])
    if not filas:
        return []
    puntos, a, m = [], int(filas[0]["fecha_iso"][:4]), int(filas[0]["fecha_iso"][5:7])
    while f"{a:04d}-{m:02d}" <= hasta[:7]:
        fin = f"{a:04d}-{m:02d}-31"
        incluidas = [f for f in filas if f["fecha_iso"] <= fin]
        valor = len(incluidas) if medida == "cantidad" else sum(float(f["monto_musd"]) for f in incluidas) / 1000
        puntos.append((f"{a:04d}-{m:02d}-01", round(valor, 3)))
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    return puntos


def rigi(origen, desde, raiz=Path(".")):
    filas = sincronizar_rigi(raiz)
    return [p for p in acumular_rigi(filas, origen.get("medida", "monto"), date.today().isoformat()) if p[0] >= desde]


BUSCADORES = {"datos_gob": datos_gob, "bcra": bcra, "argentinadatos": argentinadatos, "csv": csv_manual,
              "finanzas": finanzas, "fmi": fmi, "rigi": rigi}


# ---------------- Fuentes directas (más frescas que datos.gob.ar) ----------------
MESES_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


def bajar_archivo(url):
    """Baja un Excel y verifica que lo sea: INDEC devuelve una página HTML (con código 200) si no existe."""
    contenido = pedir_bytes(url.replace("://back.", "://www."))
    if not (contenido[:4] == b"\xd0\xcf\x11\xe0" or contenido[:2] == b"PK"):
        raise RuntimeError(f"no es un archivo Excel: {url}")
    return contenido


def _numero(celda):
    if isinstance(celda, (int, float)):
        return float(celda)
    texto = str(celda).strip().replace("*", "")
    if not texto or texto.upper() in ("NA", "-", "///", "S/D"):
        return None
    return float(texto.replace(".", "").replace(",", ".") if "," in texto else texto)


def _hoja_xls(contenido, nombre):
    """Las filas de una hoja, sea .xls viejo (xlrd) o .xlsx (openpyxl)."""
    if contenido[:2] == b"PK":
        import io
        import openpyxl
        libro = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
        return [list(f) for f in (libro[nombre] if nombre else libro.worksheets[0]).iter_rows(values_only=True)]
    import xlrd  # solo para los .xls viejos del INDEC
    libro = xlrd.open_workbook(file_contents=contenido)
    hoja = libro.sheet_by_name(nombre) if nombre else libro.sheet_by_index(0)
    return [hoja.row_values(i) for i in range(hoja.nrows)]


def _bajar_del_anio(url):
    """Algunas planillas del INDEC llevan el año en el nombre (sh_isac_2026.xls): se prueba este año y el anterior."""
    if "{anio}" not in url:
        return bajar_archivo(url)
    error = None
    for anio in (date.today().year, date.today().year - 1):
        try:
            return bajar_archivo(url.format(anio=anio))
        except Exception as e:  # noqa: BLE001 — en enero puede no estar todavía la del año nuevo
            error = e
    raise error


def indec_mensual_xls(origen, desde):
    """Planillas mensuales del INDEC: el año en una columna (solo en enero; a veces con asterisco) y el mes en la
    siguiente, o directamente una fecha. Columnas configurables: col_anio (0), col_mes (1), columna (el valor)."""
    filas = _hoja_xls(_bajar_del_anio(origen["url"]), origen.get("hoja"))
    ca, cm = origen.get("col_anio", 0), origen.get("col_mes", 1)
    puntos, anio = [], None
    for fila in filas:
        if len(fila) <= max(ca, cm, origen["columna"]):
            continue
        celda = fila[ca]
        if hasattr(celda, "year"):  # una fecha (las planillas .xlsx nuevas)
            fecha = f"{celda.year:04d}-{celda.month:02d}-01"
        else:
            a = str(celda).replace("*", "").strip()
            if a[:4].isdigit():
                anio = int(float(a))
            mes = str(fila[cm]).strip().lower()[:3]
            if not (anio and mes in MESES_ES):
                continue
            fecha = f"{anio:04d}-{MESES_ES.index(mes) + 1:02d}-01"
        valor = _numero(fila[origen["columna"]])
        if valor is not None:
            puntos.append((fecha, valor * origen.get("factor", 1)))
    return [p for p in puntos if p[0] >= desde]


def indec_salarios_csv(origen, desde):
    texto = pedir_bytes("https://www.indec.gob.ar/ftp/cuadros/sociedad/indice_salarios.csv").decode("utf-8-sig", "ignore")
    lineas = [l.split(";") for l in texto.splitlines() if l.strip()]
    columna = lineas[0].index(origen["columna"])
    puntos = []
    for fila in lineas[1:]:
        d, m, a = fila[0].split("/")
        valor = _numero(fila[columna])
        if valor is not None:
            puntos.append((f"{int(a):04d}-{int(m):02d}-01", valor))
    return sorted(p for p in puntos if p[0] >= desde)


def indec_eph(origen, desde):
    """Cuadro 1.1 del informe trimestral de la EPH: trimestres en columnas, tasas en filas."""
    hoy = date.today()
    candidatos = []
    for atras in range(0, 15):
        total = hoy.year * 12 + hoy.month - 1 - atras
        a, m = divmod(total, 12)
        if m + 1 in (3, 6, 9, 12):
            candidatos.append(f"https://www.indec.gob.ar/ftp/cuadros/sociedad/cuadros_eph_informe_{m + 1:02d}_{a % 100:02d}.xls")
    for url in candidatos:
        try:
            filas = _hoja_xls(bajar_archivo(url), "Cuadro 1.1")
            break
        except Exception:  # noqa: BLE001 — probamos el informe anterior
            continue
    else:
        raise RuntimeError("no encontré el informe de la EPH")
    fila_anios = next(f for f in filas if sum(bool(re.match(r"\s*A\S*o\s+20\d\d", str(c))) for c in f) >= 2)
    fila_trim = next(f for f in filas if sum("trimestre" in str(c) for c in f) >= 3)
    fila_valor = next(f for f in filas if str(f[0]).strip().lower().startswith(origen["fila"].lower()))
    puntos, anio = [], None
    for col in range(1, len(fila_trim)):
        a = re.search(r"(20\d\d)", str(fila_anios[col]))
        if a:
            anio = int(a.group(1))
        t = re.match(r"\s*(\d)", str(fila_trim[col]))
        valor = _numero(fila_valor[col]) if col < len(fila_valor) else None
        if anio and t and valor is not None:
            puntos.append((f"{anio:04d}-{(int(t.group(1)) - 1) * 3 + 1:02d}-01", valor * origen.get("factor", 1)))
    return [p for p in puntos if p[0] >= desde]


def trabajo_sipa(origen, desde):
    """Planilla mensual de trabajo registrado (Secretaría de Trabajo). Cambia de nombre cada mes."""
    import io
    import openpyxl
    pagina = pedir_bytes("https://www.argentina.gob.ar/trabajo/estadisticas/situacion-y-evolucion-del-trabajo-registrado").decode("utf-8", "ignore")
    nombres = sorted(set(re.findall(r"trabajoregistrado_(\d{4})_estadisticas\.xlsx", pagina)))
    if not nombres:
        raise RuntimeError("no encontré la planilla de trabajo registrado")
    url = f"https://www.argentina.gob.ar/sites/default/files/trabajoregistrado_{nombres[-1]}_estadisticas.xlsx"
    if "sipa" not in _CACHE_FINANZAS:
        _CACHE_FINANZAS["sipa"] = openpyxl.load_workbook(io.BytesIO(bajar_archivo(url)), read_only=True, data_only=True)
    hoja = _CACHE_FINANZAS["sipa"][origen["hoja"]]
    puntos = []
    for fila in hoja.iter_rows(max_col=origen["columna"] + 1, values_only=True):
        fecha, valor = fila[0], fila[origen["columna"]] if len(fila) > origen["columna"] else None
        if hasattr(fecha, "year"):
            clave = f"{fecha.year:04d}-{fecha.month:02d}-01"
        else:
            m = re.match(r"([a-z]{3})-(\d\d)", str(fecha or "").strip().lower())
            if not m or m.group(1) not in MESES_ES:
                continue
            clave = f"20{m.group(2)}-{MESES_ES.index(m.group(1)) + 1:02d}-01"
        if isinstance(valor, (int, float)):
            puntos.append((clave, float(valor)))
    return [p for p in puntos if p[0] >= desde]


def mecon_fiscal(origen, desde):
    """Ejecución base caja del año en curso (Secretaría de Hacienda). Solo trae el año actual."""
    import io
    import openpyxl
    if "fiscal" not in _CACHE_FINANZAS:
        anio = date.today().year
        libro = None
        for a in (anio, anio - 1):
            pagina = pedir_bytes(f"https://www.mecon.gob.ar/onp/ejecucion/{a}").decode("utf-8", "ignore")
            enlaces = set(re.findall(rf"c{a}/([A-Za-z]{{3}})(\d\d)\.xlsx", pagina))
            orden = sorted(enlaces, key=lambda x: MESES_ES.index(x[0].lower()) if x[0].lower() in MESES_ES else -1, reverse=True)
            for mes, aa in orden:
                try:
                    contenido = bajar_archivo(f"https://www.mecon.gob.ar/onp/documentos/resultado/caja/c{a}/{mes}{aa}.xlsx")
                    libro = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
                    break
                except Exception:  # noqa: BLE001 — la página lista meses que todavía no subieron
                    continue
            if libro:
                break
        if not libro:
            raise RuntimeError("no encontré la ejecución fiscal mensual")
        _CACHE_FINANZAS["fiscal"] = [list(f) for f in libro["Mensualizacion"].iter_rows(max_col=30, values_only=True)]
    filas = _CACHE_FINANZAS["fiscal"]
    encabezado = next(f for f in filas if sum(hasattr(c, "year") for c in f) >= 1)
    fila = next(f for f in filas if any(isinstance(c, str) and c.strip().upper() == origen["fila"].upper() for c in f[:6]))
    puntos = []
    for titulo, valor in zip(encabezado, fila):
        if hasattr(titulo, "year") and isinstance(valor, (int, float)):
            puntos.append((f"{titulo.year:04d}-{titulo.month:02d}-01", float(valor)))
    return [p for p in puntos if p[0] >= desde]


TRIMESTRES = {"I": "01", "II": "04", "III": "07", "IV": "10"}


def indec_trimestral_xls(origen, desde):
    """Cuentas nacionales trimestrales directo del INDEC (cuando el servicio de datos del gobierno se atrasa). El nombre
    del archivo cambia con cada publicación (sh_oferta_demanda_desest_12_26.xls): se busca el link en su página.
    El año va en una columna solo en el primer trimestre y el trimestre en números romanos en la siguiente."""
    html = pedir_bytes(origen["pagina"]).decode("utf-8", "replace")
    links = re.findall(rf'href="([^"]*{re.escape(origen["archivo"])}\d+_\d+\.xlsx?)"', html)
    if not links:
        raise RuntimeError(f"no encontré el archivo {origen['archivo']} en la página del INDEC")
    url = links[0] if links[0].startswith("http") else "https://www.indec.gob.ar" + links[0]
    filas = _hoja_xls(bajar_archivo(url), origen.get("hoja"))
    puntos, anio = [], None
    for fila in filas:
        if len(fila) <= origen["columna"]:
            continue
        a = str(fila[0]).replace("*", "").split(".")[0].strip()
        if a.isdigit() and len(a) == 4:
            anio = a
        trimestre = str(fila[1]).replace("*", "").strip()
        if anio and trimestre in TRIMESTRES and isinstance(fila[origen["columna"]], (int, float)):
            puntos.append((f"{anio}-{TRIMESTRES[trimestre]}-01", float(fila[origen["columna"]])))
    return [p for p in puntos if p[0] >= desde]


def _numero_ambito(texto):
    return float(str(texto).replace(".", "").replace(",", "."))


def ambito_riesgo(origen, desde):
    """Riesgo país según Ámbito (no oficial; es de donde lo toma argentinadatos.com): el historial de las últimas tres
    semanas más el último dato del día, que el historial tarda en tener. Solo completa días que la fuente principal
    todavía no cargó (solo_completar en indicadores.json)."""
    from datetime import timedelta
    hoy = date.today()
    filas = pedir_json(f"https://mercados.ambito.com//riesgopais/historico-general/{(hoy - timedelta(days=21)).isoformat()}/{hoy.isoformat()}")
    puntos = {}
    for fila in filas:
        if len(fila) >= 2 and str(fila[0])[2:3] == "-":  # la primera fila es el encabezado
            dia, mes, anio = fila[0].split("-")
            puntos[f"{anio}-{mes}-{dia}"] = _numero_ambito(fila[1])
    ultimo = pedir_json("https://mercados.ambito.com//riesgopais/variacion")
    dia, mes, anio = ultimo["fecha"][:10].split("-")
    puntos[f"{anio}-{mes}-{dia}"] = _numero_ambito(ultimo["ultimo"])
    return sorted((f, v) for f, v in puntos.items() if f >= desde and date.fromisoformat(f).weekday() < 5)


def bluelytics_blue(origen, desde):
    """Dólar blue (venta) según Bluelytics (no oficial): el del día, para completar si la fuente principal se atrasa."""
    d = pedir_json("https://api.bluelytics.com.ar/v2/latest")
    fecha = d["last_update"][:10]
    return [(fecha, float(d["blue"]["value_sell"]))] if fecha >= desde and date.fromisoformat(fecha).weekday() < 5 else []


FRESCOS = {"indec_mensual_xls": indec_mensual_xls, "indec_salarios_csv": indec_salarios_csv,
           "indec_eph": indec_eph, "trabajo_sipa": trabajo_sipa, "mecon_fiscal": mecon_fiscal,
           "ambito_riesgo": ambito_riesgo, "bluelytics_blue": bluelytics_blue, "indec_trimestral_xls": indec_trimestral_xls}
