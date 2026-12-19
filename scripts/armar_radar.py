"""Arma (una vez, o cuando se quiera renovar) la lista de series que vigila el radar.

Busca en el catálogo oficial de datos.gob.ar por temas y se queda con series:
- mensuales o trimestrales, vivas (con datos de 2026) y con historia desde 2016 o antes;
- que NO estén en pesos nominales ni sean precios (con inflación alta, cualquier serie en
  pesos corrientes "bate récords" todo el tiempo y el radar sería puro ruido).

Uso: python scripts/armar_radar.py  -> escribe radar_series.json (revisable a mano).
"""
import json
import re
import time
import urllib.parse
from pathlib import Path

import fuentes

RAIZ = Path(__file__).resolve().parent.parent
TEMAS = [
    "EMAE", "industria manufacturera", "IPI manufacturero", "construcción ISAC", "despachos de cemento",
    "producción de petróleo", "producción de gas", "energía eléctrica demanda", "patentamientos",
    "producción de automotores", "exportaciones de automotores", "maquinaria agrícola", "faena bovina",
    "producción de acero", "siderurgia", "molienda soja", "cosecha", "exportaciones por rubro",
    "importaciones por uso económico", "exportaciones por país", "turismo receptivo", "turismo emisivo",
    "pasajeros aéreos", "transporte de carga", "ventas en supermercados", "centros de compras",
    "autoservicios mayoristas", "consumo de servicios públicos", "asalariados registrados por rama",
    "asalariados registrados por provincia", "empleo registrado", "tasa de empleo", "tasa de actividad",
    "desocupación por región", "subocupación", "pobreza por región", "indigencia",
    "reservas internacionales", "depósitos en dólares", "préstamos al sector privado en dólares",
    "tipo de cambio real multilateral", "términos del intercambio", "balance cambiario",
    "formación de activos externos", "inversión extranjera directa", "cuenta corriente",
    "recaudación", "jubilaciones cantidad de beneficios", "asignación universal por hijo cantidad",
    "permisos de edificación", "escrituras", "ocupación hotelera", "consumo de combustibles",
]
EXCLUIR_UNIDAD = ("pesos", "$")
EXCLUIR_TITULO = ("precio", "ipc", "índice de precios", "costo", "salario", "canasta", "tarifa",
                  "remuneración", "haber", "inflación", "discontinuada", "con estacionalidad", "variación",
                  " s.a", " sa ", " srl", "s.r.l", "emp.", "distrib", "petrobras", "ypf", "resto ", "otros ")
# En las series de la encuesta de hogares nos quedamos con el total y las regiones (no cada ciudad).
REGIONES = ("total.", "total ", "gba", "noreste", "noroeste", "cuyo", "pampeana", "patagonia")
TEMAS_EPH = {"tasa de empleo", "tasa de actividad", "desocupación por región", "subocupación", "pobreza por región"}
MAX_POR_TEMA = 20


def candidatas():
    vistas = {}
    for tema in TEMAS:
        url = "https://apis.datos.gob.ar/series/api/search/?" + urllib.parse.urlencode({"q": tema, "limit": 100})
        try:
            datos = fuentes.pedir_json(url)["data"]
        except Exception as e:  # noqa: BLE001
            print("falló", tema, e)
            continue
        for r in datos:
            f, ds = r["field"], r["dataset"]
            unidad = (f.get("units") or "").lower()
            titulo = f"{ds.get('title', '')} {f.get('description', '')}".lower()
            if f["frequency"] not in ("R/P1M", "R/P3M"):
                continue
            if f["time_index_end"] < "2026-01" or f["time_index_start"] > "2016-01":
                continue
            if any(x in unidad for x in EXCLUIR_UNIDAD) and "constante" not in unidad:
                continue
            if any(x in titulo for x in EXCLUIR_TITULO):
                continue
            descripcion = (f.get("description") or "").lower()
            if tema in TEMAS_EPH and not re.search(r"total(\.| en porcentaje|$| (gba|noreste|noroeste|cuyo|pampeana|patagonia|regi))", descripcion):
                continue
            if len(descripcion) < 15:  # nombres sueltos ("SDB", "Residencial") no se entienden solos
                continue
            vistas.setdefault(f["id"], {
                "id": f["id"],
                "nombre": f.get("description") or f.get("title"),
                "conjunto": ds.get("title", ""),
                "fuente": ds.get("source") or ds.get("publisher", {}).get("name", ""),
                "unidad": f.get("units") or "",
                "frecuencia": "mensual" if f["frequency"] == "R/P1M" else "trimestral",
                "tema": tema,
            })
        time.sleep(0.3)
    return list(vistas.values())


def main():
    catalogo = json.loads((RAIZ / "indicadores.json").read_text(encoding="utf-8"))
    ya_usadas = {i["origen"].get("serie") for i in catalogo["indicadores"]}
    lista = [c for c in candidatas() if c["id"] not in ya_usadas]
    # Por tema, las series más generales (nombres más cortos suelen ser los agregados) y como máximo MAX_POR_TEMA.
    por_tema = {}
    for c in sorted(lista, key=lambda c: len(c["nombre"])):
        por_tema.setdefault(c["tema"], [])
        if len(por_tema[c["tema"]]) < MAX_POR_TEMA:
            por_tema[c["tema"]].append(c)
    lista = sorted((c for grupo in por_tema.values() for c in grupo), key=lambda c: (c["tema"], c["nombre"]))
    (RAIZ / "radar_series.json").write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(lista)} series para el radar")


if __name__ == "__main__":
    main()
