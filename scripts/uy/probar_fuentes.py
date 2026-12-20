"""Prueba si las fuentes de Uruguay responden desde donde corre la tarea (los servidores de GitHub están en EE.UU.).
Uso: python scripts/uy/probar_fuentes.py   → una línea por fuente: código HTTP, tamaño, tiempo o error."""
import ssl
import time
from pathlib import Path
import urllib.parse
import urllib.request

INE = "https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/SERIES%20Y%20OTROS/"
ECH = "https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/SERIES%20Y%20OTROS/ECH/Series%20hist%C3%B3ricas/Actividad,%20empleo%20y%20desempleo/"
BCU = "https://www.bcu.gub.uy/Estadisticas-e-Indicadores/"
GET = {
    "INE IPC": INE + "IPC/Base%20Octubre%202022=100/IPC%20gral%20y%20variaciones_base%202022.xlsx",
    "INE salarios": INE + "IMS/Base%20Julio%202008=100/IMS%20SR%20Gral%20M%20emp%20B08.xls",
    "INE industria": INE + "IVFIM/Base%202018%20=%20100/IVF_DIFUSION.xlsx",
    "INE UI": INE + "UI/Unidad%20Indexada.xls",
    "INE desempleo": ECH + "ECH0013.xlsx",
    "INE informalidad": ECH + "ECH0803.xlsx",
    "BCU reservas": BCU + "MonedayCredito/Activos-de-Reserva/reservas.csv",
    "BCU fiscal": BCU + "Finanzas%20Pblicas/resgcmef.xls",
    "BCU deuda": BCU + "Finanzas%20Pblicas/resdspg.xls",
    "BCU PIB": BCU + "Cuentas%20Nacionales/5.%20Desestacionalizado.xlsx",
    "BCU expo": BCU + "ComercioExterior_ICB/exp_pais_val.xls",
    "BCU impo": BCU + "ComercioExterior_ICB/imp_pais_val.xls",
    "BCU tasas": "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Series%20IF/tasas.xls",
    "BCU expectativas": "https://www.bcu.gub.uy/Politica-Economica-y-Mercados/Expectativas%20para%20la%20inflacin%20y%20la%20economa/IEES05I2.csv",
    "Interior homicidios": "https://catalogodatos.gub.uy/dataset/999f2edc-5ef5-4d41-bed7-824a5635ea8d/resource/5ed98add-f127-4377-b529-aa8ad35b77e3/download/homicidios_dolosos_consumados.csv",
    "catalogo API": "https://catalogodatos.gub.uy/api/3/action/status_show",
    "República AFAP UBI": "https://www.rafap.com.uy/rafapmvdindicadores/servlet/com.mvdindicadores.ashowindicadores?UBI-IBI",
    "SNIC (AR)": "https://cloud-snic.minseg.gob.ar/Bases/SNIC/snic-pais.csv",
}
POST = {
    "BCU IMAE": ("https://www.bcu.gub.uy/_layouts/15/BCU.Portal2016/BCUListasHandler.ashx",
                 urllib.parse.urlencode({"action": "export", "siteUrl": BCU, "listName": "IMAE", "viewName": "Todos",
                                         "filters": "[]", "order[0][column]": "0", "order[0][dir]": "asc", "title": "IMAE"}).encode(),
                 {"Content-Type": "application/x-www-form-urlencoded"}),
    "BCU cotizaciones": ("https://cotizaciones.bcu.gub.uy/wscotizaciones/servlet/awsultimocierre",
                         b'<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:cot="Cotiza"><soapenv:Body><cot:wsultimocierre.Execute/></soapenv:Body></soapenv:Envelope>',
                         {"Content-Type": "text/xml; charset=utf-8"}),
}
GET["BPS series"] = "https://observatorio.bps.gub.uy/DashboardNegocioWebRest/api/wsDashboardWeb/series"

# El BCU no manda completa su cadena de certificados (Linux no la completa solo): se suman los dos intermedios oficiales
# de Certum (repository.certum.pl), que llegan a una raíz de confianza. La verificación sigue completa.
CONTEXTO = ssl.create_default_context()
CONTEXTO.load_verify_locations(cafile=str(Path(__file__).parent.parent / "certificados_bcu_uy.pem"))


def probar(nombre, url, datos=None, cabeceras=None):
    pedido = urllib.request.Request(url, data=datos, headers={"User-Agent": "Mozilla/5.0 (indicadores)", **(cabeceras or {})})
    t = time.time()
    try:
        with urllib.request.urlopen(pedido, timeout=40, context=CONTEXTO) as r:
            cuerpo = r.read()
            print(f"OK   {nombre:22} {r.status} {len(cuerpo):>9} bytes {time.time() - t:5.1f}s  {cuerpo[:60]!r}")
    except Exception as e:  # noqa: BLE001
        print(f"MAL  {nombre:22} {type(e).__name__}: {str(e)[:120]}  {time.time() - t:5.1f}s")


if __name__ == "__main__":
    for n, u in GET.items():
        probar(n, u)
    for n, (u, d, c) in POST.items():
        probar(n, u, d, c)
