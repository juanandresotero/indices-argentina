"""Cómo pedirle datos a cada fuente de Uruguay (y la seguridad de Argentina, del SNIC). Cada función devuelve
[(fecha_iso, valor), ...] como las de fuentes.py. Todas son oficiales, se bajan sin clave y se probaron desde los
servidores de GitHub (scripts/uy/probar_fuentes.py). Detalle de cada fuente: reports/ (informe de fuentes de Uruguay).

Ojo, en general: el INE y el BCU reemplazan sus planillas en el mismo lugar y a veces revisan meses pasados; por eso
cada vez se baja la serie entera y se fusiona con el historial guardado (calidad.fusionar avisa si cambió de base)."""
import base64
import calendar
import csv
import io
import json
import re
import urllib.parse
import zipfile
from collections import Counter
from datetime import date, datetime

from fuentes import _hoja_xls, bajar_archivo, pedir_bytes

INE = "https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/SERIES%20Y%20OTROS/"
ECH = ("https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/SERIES%20Y%20OTROS/ECH/Series%20hist%C3%B3ricas/"
       "Actividad,%20empleo%20y%20desempleo/")
BCU = "https://www.bcu.gub.uy/Estadisticas-e-Indicadores/"
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"]
# Las reservas del BCU abrevian los meses en castellano ("Ago", "set", "Dic")
MES_CORTO = {m: i + 1 for i, m in enumerate(["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"])} | {"sep": 9}


def _mes(texto):
    """'Octubre (22)' → 10. Las filas de trimestre ('Enero - Marzo/26') y de total no son meses: None."""
    t = re.sub(r"\(\d+\)", "", str(texto or "")).strip().lower().replace("septiembre", "setiembre")
    return MESES.index(t) + 1 if t in MESES else None


def _fecha(anio, mes):
    return f"{int(anio):04d}-{int(mes):02d}-01"


def _desde_excel(serial):
    """Fecha guardada como número de Excel (días desde 1899-12-30)."""
    return date.fromordinal(date(1899, 12, 30).toordinal() + int(float(serial)))


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _filtrar(puntos, desde):
    """Ordena, saca lo anterior a 'desde' y los vacíos, y deja un solo valor por fecha (el último que aparece)."""
    return sorted({f: v for f, v in puntos if f >= desde and v is not None}.items())


# ---------------- INE ----------------
def ine_ipc(origen, desde):
    """IPC base octubre 2022, total país. columna: 1 = índice, 2 = variación mensual, 4 = últimos doce meses."""
    filas = _hoja_xls(bajar_archivo(INE + "IPC/Base%20Octubre%202022=100/IPC%20gral%20y%20variaciones_base%202022.xlsx"), None)
    col = origen.get("columna", 1)
    return _filtrar([(f[0].strftime("%Y-%m-01"), _num(f[col])) for f in filas
                     if isinstance(f[0], datetime) and len(f) > col], desde)


def ine_salario(origen, desde):
    """Índice medio de salarios (real o nominal, según el archivo). Col A = fecha como número de Excel."""
    filas = _hoja_xls(bajar_archivo(INE + "IMS/Base%20Julio%202008=100/" + origen["archivo"]), None)
    return _filtrar([(_desde_excel(f[0]).strftime("%Y-%m-01"), _num(f[1])) for f in filas
                     if isinstance(f[0], (int, float)) and f[0] > 20000], desde)


def ine_industria(origen, desde):
    """Índice de volumen físico de la industria (base 2018). Col A = año, B = mes; columna según origen."""
    filas = _hoja_xls(bajar_archivo(INE + "IVFIM/Base%202018%20=%20100/IVF_DIFUSION.xlsx"), None)
    puntos, anio = [], None
    for f in filas:
        if isinstance(f[0], (int, float)) and 1990 < f[0] < 2100:
            anio = int(f[0])
        mes = _mes(f[1]) if len(f) > 1 else None
        if anio and mes:
            puntos.append((_fecha(anio, mes), _num(f[origen.get("columna", 4)])))
    return _filtrar(puntos, desde)


def ine_ech(origen, desde):
    """Encuesta Continua de Hogares: una fila con el año y abajo los meses ('Enero (2)'), mezclados con trimestres y
    totales (que se saltean). columnas: una o varias que se suman (informalidad = dos clases de 'no registro')."""
    filas = _hoja_xls(bajar_archivo(ECH + origen["archivo"]), None)
    columnas = origen["columnas"]
    puntos, anio = [], None
    for f in filas:
        # El año viene como número (2021) o como texto con llamadas a notas ("2016 (6)", "2020 (12) (13)")
        m = re.fullmatch(r"\s*((?:19|20)\d{2})(?:\.0)?(?:\s*\(\d+\))*\s*", str(f[0] if f[0] is not None else ""))
        if m:
            anio = int(m[1])
            continue
        mes = _mes(f[0])
        valores = [_num(f[c]) for c in columnas]
        if anio and mes and all(v is not None for v in valores):
            puntos.append((_fecha(anio, mes), sum(valores)))
    return _filtrar(puntos, desde)


# ---------------- BCU ----------------
def bcu_imae(origen, desde):
    """Indicador mensual de actividad (base 2016). Lista de SharePoint exportada a Excel con un pedido POST
    (no está documentado como servicio público: si deja de andar, ver la página del IMAE del BCU)."""
    cuerpo = urllib.parse.urlencode({"action": "export", "siteUrl": BCU, "listName": "IMAE", "viewName": "Todos", "filters": "[]",
                                     "order[0][column]": "0", "order[0][dir]": "asc", "title": "IMAE"}).encode()
    contenido = pedir_bytes("https://www.bcu.gub.uy/_layouts/15/BCU.Portal2016/BCUListasHandler.ashx", datos=cuerpo,
                            cabeceras={"Content-Type": "application/x-www-form-urlencoded"})
    filas = _hoja_xls(contenido, "Datos")
    col = filas[0].index(origen.get("version", "Desestacionalizado"))
    return _filtrar([(f[0].strftime("%Y-%m-01"), _num(f[col])) for f in filas[1:] if isinstance(f[0], datetime)], desde)


def bcu_reservas(origen, desde):
    """Activos de reserva del BCU, diario, en millones de dólares ('18.243' = 18.243 millones)."""
    texto = pedir_bytes(BCU + "MonedayCredito/Activos-de-Reserva/reservas.csv").decode("latin-1")
    puntos = []
    for linea in texto.splitlines():
        c = linea.split(";")
        m = re.fullmatch(r"(\d{1,2})-([A-Za-z]{3})-(\d{2})", c[2].strip()) if len(c) > 3 else None
        if m and c[3].strip() not in ("", "n/d"):
            fecha = date(2000 + int(m[3]), MES_CORTO[m[2].lower()], int(m[1]))
            puntos.append((fecha.isoformat(), float(c[3].strip().replace(".", "").replace(",", "."))))
    return _filtrar(puntos, desde)


def bcu_dolar(origen, desde):
    """Dólar billete (moneda 2225) del servicio de cotizaciones del BCU: un pedido por año (más largo lo rechaza)."""
    puntos = []
    for anio in range(max(int(desde[:4]), 2001), date.today().year + 1):
        sobre = (f'<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:cot="Cotiza"><soapenv:Body>'
                 f'<cot:wsbcucotizaciones.Execute><cot:Entrada><cot:Moneda><cot:item>2225</cot:item></cot:Moneda>'
                 f'<cot:FechaDesde>{anio}-01-01</cot:FechaDesde><cot:FechaHasta>{anio}-12-31</cot:FechaHasta><cot:Grupo>0</cot:Grupo>'
                 f'</cot:Entrada></cot:wsbcucotizaciones.Execute></soapenv:Body></soapenv:Envelope>')
        xml = pedir_bytes("https://cotizaciones.bcu.gub.uy/wscotizaciones/servlet/awsbcucotizaciones", datos=sobre.encode(),
                          cabeceras={"Content-Type": "text/xml; charset=utf-8", "SOAPAction": "Cotizaaction/AWSBCUCOTIZACIONES.Execute"}).decode("utf-8")
        for dato in re.findall(r"<datoscotizaciones\.dato[^>]*>(.*?)</datoscotizaciones\.dato>", xml, re.S):
            f, v = re.search(r"<Fecha>(.*?)</Fecha>", dato), re.search(r"<TCV>(.*?)</TCV>", dato)
            if f and v and float(v[1]) > 0:
                puntos.append((f[1], float(v[1])))
    return _filtrar(puntos, desde)


def bcu_expectativas(origen, desde):
    """Encuesta de expectativas de inflación del BCU (analistas, mensual). columna: p.ej. infla_12m_median."""
    texto = pedir_bytes("https://www.bcu.gub.uy/Politica-Economica-y-Mercados/Expectativas%20para%20la%20inflacin%20y%20la%20economa/IEES05I2.csv").decode("utf-8")
    return _filtrar([(f["fecha"], _num(f.get(origen["columna"]))) for f in csv.DictReader(io.StringIO(texto))], desde)


def bcu_fiscal(origen, desde):
    """Gobierno Central-BPS, cobertura MEF, millones de pesos por mes (desde 2021). medida: 'global' (préstamo neto,
    fila NLB) o 'intereses' (rubro 24) o 'primario' (global + intereses)."""
    contenido = bajar_archivo(BCU + "Finanzas%20Pblicas/resgcmef.xls")

    def fila(hoja, prueba):
        filas = _hoja_xls(contenido, hoja)
        fechas = filas[1]
        datos = next(f for f in filas if prueba(f))
        return {_desde_excel(fechas[i]).strftime("%Y-%m-01"): _num(datos[i])
                for i in range(2, len(fechas)) if isinstance(fechas[i], (int, float)) and fechas[i] > 20000 and _num(datos[i]) is not None}
    glob = fila("Cuadro NEDD serie", lambda f: str(f[0]).strip() == "NLB")
    inte = fila("Detalle rubros", lambda f: str(f[1]).strip().startswith("Intereses"))
    serie = {"global": glob, "intereses": inte,
             "primario": {m: glob[m] + inte[m] for m in glob if m in inte}}[origen["medida"]]
    return _filtrar(serie.items(), desde)


def bcu_deuda(origen, desde):
    """Deuda bruta del sector público global (millones de US$, trimestral). Filas: 'I.00' = 1er trimestre de 2000;
    la fila del año ('2000') = cierre del año (4º trimestre)."""
    filas = _hoja_xls(bajar_archivo(BCU + "Finanzas%20Pblicas/resdspg.xls"), "SPG1")
    puntos = []
    for f in filas:
        etiqueta, valor = str(f[1]).strip(), _num(f[2])
        if valor is None:
            continue
        m = re.fullmatch(r"(I{1,3}|IV)\.(\d{2})", etiqueta)
        if m:
            puntos.append((_fecha(2000 + int(m[2]), {"I": 1, "II": 4, "III": 7, "IV": 10}[m[1]]), valor))
        elif re.fullmatch(r"(19|20)\d{2}(\.0)?", etiqueta):
            puntos.append((_fecha(int(float(etiqueta)), 10), valor))
    return _filtrar(puntos, desde)


def bcu_comercio(origen, desde):
    """Exportaciones o importaciones de bienes por mes (miles de US$). OJO: las exportaciones del BCU no incluyen las
    que salen de zonas francas (celulosa, por ejemplo). archivo: exp_pais_val.xls o imp_pais_val.xls."""
    contenido = bajar_archivo(BCU + "ComercioExterior_ICB/" + origen["archivo"])
    import xlrd
    puntos = []
    for hoja in xlrd.open_workbook(file_contents=contenido).sheets():
        filas = [hoja.row_values(i) for i in range(hoja.nrows)]
        fechas = next((f for f in filas if sum(isinstance(c, float) and c > 30000 for c in f) > 6), None)
        total = next((f for f in filas if str(f[1]).strip().upper().startswith("TOTAL")), None)
        if not fechas or not total:
            continue
        puntos += [(_desde_excel(fechas[i]).strftime("%Y-%m-01"), _num(total[i])) for i in range(len(fechas))
                   if isinstance(fechas[i], float) and fechas[i] > 30000 and _num(total[i]) is not None]
    return _filtrar(dict(puntos).items(), desde)


# ---------------- República AFAP ----------------
def rafap_ubi(origen, desde):
    """Riesgo país de Uruguay: UBI (Uruguay Bond Index) de República AFAP, diario desde 1999, en puntos básicos.
    La página de indicadores trae toda la serie en un JSON dentro del HTML (id "ubi-ibi-datos"). No es una estadística
    oficial: lo calcula la AFAP del Banco República con los bonos uruguayos (el auditor lo marca como no oficial)."""
    html = pedir_bytes("https://www.rafap.com.uy/rafapmvdindicadores/servlet/com.mvdindicadores.ashowindicadores?UBI-IBI").decode("utf-8", "replace")
    m = re.search(r'id="ubi-ibi-datos"[^>]*>(.*?)</', html, re.S)
    if not m:
        raise RuntimeError("la página de República AFAP ya no trae los datos del UBI")
    datos = json.loads(m.group(1))
    serie = next(i for i in datos["Indicadores"] if i["IndicadorCod"] == origen.get("indice", "UBI"))
    return _filtrar([(v["ValorFecha"][:10], _num(v["ValorDato"])) for v in serie["valores"]], desde)


# ---------------- BPS ----------------
def bps_cotizantes(origen, desde):
    """Personas que aportan al BPS por mes (lo más parecido al empleo registrado del SIPA argentino). La API del
    Observatorio devuelve un zip con todas sus series (los '.csv' son en realidad Excel)."""
    zip_b64 = json.loads(pedir_bytes("https://observatorio.bps.gub.uy/DashboardNegocioWebRest/api/wsDashboardWeb/series"))["zip"]
    libro = zipfile.ZipFile(io.BytesIO(base64.b64decode(zip_b64)))
    nombre = next(n for n in libro.namelist() if n.endswith(origen["archivo"]))
    filas = _hoja_xls(libro.read(nombre), None)
    return _filtrar([(f[0].strftime("%Y-%m-01"), _num(f[1])) for f in filas if isinstance(f[0], datetime)], desde)


# ---------------- Seguridad ----------------
def interior_homicidios(origen, desde):
    """Homicidios dolosos consumados por mes (Ministerio del Interior, datos abiertos: una fila por víctima, se
    actualiza cada trimestre). El mes en curso del archivo puede estar incompleto: se descarta si no cerró."""
    texto = pedir_bytes("https://catalogodatos.gub.uy/dataset/999f2edc-5ef5-4d41-bed7-824a5635ea8d/resource/"
                        "5ed98add-f127-4377-b529-aa8ad35b77e3/download/homicidios_dolosos_consumados.csv").decode("utf-8", "replace")
    fechas = [f["FECHA"] for f in csv.DictReader(io.StringIO(texto)) if re.fullmatch(r"\d{2}\.\d{2}\.\d{4}", f.get("FECHA", ""))]
    por_mes = Counter(f"{f[6:10]}-{f[3:5]}-01" for f in fechas)
    ultimo_dia = max(f"{f[6:10]}-{f[3:5]}-{f[:2]}" for f in fechas)
    meses = sorted(por_mes)
    # El último mes cuenta solo si el archivo llega hasta su último día (si corta el 27, ese mes queda con menos muertes)
    if meses and int(ultimo_dia[8:10]) < calendar.monthrange(int(ultimo_dia[:4]), int(ultimo_dia[5:7]))[1]:
        meses = meses[:-1]
    return _filtrar([(m, float(por_mes[m])) for m in meses], desde)


def snic(origen, desde):
    """Argentina: Sistema Nacional de Información Criminal (Ministerio de Seguridad), anual por delito.
    delito: nombre exacto ('Homicidios dolosos'); medida: tasa_hechos (cada 100.000 habitantes) o cantidad_hechos."""
    texto = pedir_bytes("https://cloud-snic.minseg.gob.ar/Bases/SNIC/snic-pais.csv").decode("utf-8", "replace")
    return _filtrar([(f"{f['anio']}-01-01", _num(f[origen.get("medida", "tasa_hechos")]))
                     for f in csv.DictReader(io.StringIO(texto)) if f["codigo_delito_snic_nombre"].strip() == origen["delito"]], desde)


BUSCADORES = {"ine_ipc": ine_ipc, "ine_salario": ine_salario, "ine_industria": ine_industria, "ine_ech": ine_ech,
              "bcu_imae": bcu_imae, "bcu_reservas": bcu_reservas, "bcu_dolar": bcu_dolar, "bcu_expectativas": bcu_expectativas,
              "bcu_fiscal": bcu_fiscal, "bcu_deuda": bcu_deuda, "bcu_comercio": bcu_comercio, "bps_cotizantes": bps_cotizantes,
              "interior_homicidios": interior_homicidios, "snic": snic, "rafap_ubi": rafap_ubi}
