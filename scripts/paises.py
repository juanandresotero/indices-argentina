"""Comparación con otros países: FMI (World Economic Outlook) y Banco Mundial (Data360).

Todo anual. El FMI mezcla datos reales con PROYECCIONES hasta varios años adelante: cada
punto se marca con 'proyectado' según el último año real que informa el FMI por país.
"""
import json
import re
import urllib.parse
import xml.etree.ElementTree as ET

import fuentes

PAISES = {
    "ARG": "Argentina", "BRA": "Brasil", "CHL": "Chile", "URY": "Uruguay", "PRY": "Paraguay",
    "BOL": "Bolivia", "PER": "Perú", "COL": "Colombia", "MEX": "México", "ESP": "España", "USA": "EE.UU.",
}
DESDE = 2010

INDICADORES_FMI = [
    {"id": "crecimiento", "codigo": "NGDP_RPCH", "nombre": "Crecimiento de la economía", "unidad": "% anual", "mejor": "sube",
     "explicacion": "Cuánto creció (o cayó) el PBI real cada año."},
    {"id": "pbi_pc_ppa", "codigo": "NGDPRPPPPC", "nombre": "PBI por habitante (a poder de compra)", "unidad": "dólares internacionales", "mejor": "sube",
     "explicacion": "Producción por persona ajustada por lo que cuestan las cosas en cada país: la mejor forma de comparar niveles de vida promedio."},
    {"id": "inflacion", "codigo": "PCPIPCH", "nombre": "Inflación promedio del año", "unidad": "%", "mejor": "baja",
     "explicacion": "Suba promedio de precios en el año. El FMI no publica datos de Argentina 2014-2016 (INDEC intervenido)."},
    {"id": "desempleo", "codigo": "LUR", "nombre": "Desempleo", "unidad": "%", "mejor": "baja",
     "explicacion": "Cada país lo mide con su propia encuesta: las comparaciones son aproximadas."},
    {"id": "deuda", "codigo": "GGXWDG_NGDP", "nombre": "Deuda del gobierno", "unidad": "% del PBI", "mejor": "baja",
     "explicacion": "Deuda bruta del gobierno general (incluye provincias): por eso no coincide con la cifra de la Nación."},
    {"id": "fiscal", "codigo": "GGXCNL_NGDP", "nombre": "Resultado fiscal", "unidad": "% del PBI", "mejor": "sube",
     "explicacion": "Superávit (+) o déficit (−) del gobierno general, incluidos intereses."},
    {"id": "cuenta_corriente", "codigo": "BCA_NGDPD", "nombre": "Cuenta corriente", "unidad": "% del PBI", "mejor": "sube",
     "explicacion": "Si el país genera (+) o necesita (−) dólares del exterior."},
]

INDICADORES_BM = [
    {"id": "pobreza_830", "codigo": "WB_WDI_SI_POV_UMIC", "nombre": "Pobreza comparable (US$ 8,30 por día)", "unidad": "% de la población", "mejor": "baja",
     "explicacion": "Línea internacional del Banco Mundial (PPA 2021), igual para todos los países. No coincide con la pobreza oficial de cada país. En Argentina cubre solo zonas urbanas."},
    {"id": "esperanza_vida", "codigo": "WB_WDI_SP_DYN_LE00_IN", "nombre": "Esperanza de vida al nacer", "unidad": "años", "mejor": "sube",
     "explicacion": "Cuántos años viviría en promedio un bebé nacido ese año."},
    {"id": "mortalidad_infantil", "codigo": "WB_WDI_SP_DYN_IMRT_IN", "nombre": "Mortalidad infantil", "unidad": "por cada 1.000 nacidos", "mejor": "baja",
     "explicacion": "Bebés que mueren antes del primer año por cada 1.000 nacidos vivos."},
]


def fmi_weo(indicador):
    url = (f"https://api.imf.org/external/sdmx/2.1/data/IMF.RES,WEO/{'+'.join(PAISES)}.{indicador['codigo']}.A"
           f"?startPeriod={DESDE}&detail=full")
    xml = pedir_xml(url)
    raiz = ET.fromstring(xml)
    ultimo_real = {}
    for nodo in raiz.iter():
        if nodo.tag.endswith("Group") and nodo.get("LATEST_ACTUAL_ANNUAL_DATA"):
            ultimo_real[nodo.get("COUNTRY")] = int(nodo.get("LATEST_ACTUAL_ANNUAL_DATA"))
    series = {}
    for s in raiz.iter():
        if not s.tag.endswith("Series"):
            continue
        pais = s.get("COUNTRY")
        if pais not in PAISES:
            continue
        tope = ultimo_real.get(pais)
        puntos = []
        for o in s:
            if not o.tag.endswith("Obs") or o.get("OBS_VALUE") in (None, "", "NaN"):
                continue
            anio = int(o.get("TIME_PERIOD")[:4])
            puntos.append([anio, round(float(o.get("OBS_VALUE")), 3), bool(tope is not None and anio > tope)])
        series[pais] = sorted(puntos)
    edicion = re.search(r'UPDATE_DATE="([^"]+)"', xml)
    return series, (edicion.group(1)[:10] if edicion else None), ultimo_real


def pedir_xml(url):
    return fuentes.pedir_bytes(url).decode("utf-8", "ignore")


def banco_mundial(indicador):
    params = urllib.parse.urlencode({"DATABASE_ID": "WB_WDI", "INDICATOR": indicador["codigo"],
                                     "REF_AREA": ",".join(PAISES), "timePeriodFrom": DESDE, "timePeriodTo": 2035})
    filas, salto = [], 0
    while True:
        d = fuentes.pedir_json(f"https://data360api.worldbank.org/data360/data?{params}&skip={salto}")
        filas += d.get("value", [])
        salto += len(d.get("value", []))
        if not d.get("value") or salto >= d.get("count", 0):
            break
    if not filas:
        raise RuntimeError("el Banco Mundial respondió vacío")
    series = {}
    for f in filas:
        if f.get("OBS_VALUE") in (None, ""):
            continue
        series.setdefault(f["REF_AREA"], []).append([int(f["TIME_PERIOD"][:4]), round(float(f["OBS_VALUE"]), 3), False])
    return {p: sorted(v) for p, v in series.items()}


def generar(anterior=None):
    """Arma paises.json. Si una fuente falla, conserva lo que había de ese indicador."""
    previos = {i["id"]: i for i in (anterior or {}).get("indicadores", [])}
    salida, edicion, errores = [], None, []
    for ind in INDICADORES_FMI:
        try:
            series, edicion_i, _ = fmi_weo(ind)
            edicion = edicion or edicion_i
            salida.append({k: v for k, v in ind.items() if k != "codigo"} | {"fuente": "FMI (World Economic Outlook)", "series": series})
        except Exception as e:  # noqa: BLE001
            errores.append(f"{ind['id']}: {e}")
            if ind["id"] in previos:
                salida.append(previos[ind["id"]])
    for ind in INDICADORES_BM:
        try:
            salida.append({k: v for k, v in ind.items() if k != "codigo"} | {"fuente": "Banco Mundial (WDI)", "series": banco_mundial(ind)})
        except Exception as e:  # noqa: BLE001
            errores.append(f"{ind['id']}: {e}")
            if ind["id"] in previos:
                salida.append(previos[ind["id"]])
    return {"paises": PAISES, "edicion_fmi": edicion or (anterior or {}).get("edicion_fmi"),
            "indicadores": salida, "errores": errores}


if __name__ == "__main__":
    r = generar()
    print(json.dumps({"edicion": r["edicion_fmi"], "errores": r["errores"],
                      "ind": [(i["id"], len(i["series"]), i["series"].get("ARG", [])[-8:]) for i in r["indicadores"]]},
                     ensure_ascii=False, indent=0)[:3000])
