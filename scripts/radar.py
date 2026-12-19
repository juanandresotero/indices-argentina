"""Radar: vigila cientos de series oficiales y avisa solo cuando algo se sale de lo normal.

Reglas (estrictas a propósito: con cientos de series, siempre hay alguna "rara" por azar):
- RÉCORD: el último dato es el más alto o el más bajo en al menos 5 años, Y el dato anterior
  ya estaba en el 10% más extremo de la historia (así no avisa por un solo dato aislado).
- SALTO: el último cambio es más de 4 veces mayor que el cambio típico de esa serie.
Se muestran como máximo 5 avisos por día, ordenados por fuerza.
"""
import statistics
import urllib.parse
from datetime import date

import fuentes

DESDE = "2010-01-01"
MAX_AVISOS = 5
ANIOS_RECORD = 5
Z_SALTO = 4.0


def bajar_lote(ids):
    """Pide varias series (de la misma frecuencia) en un solo llamado."""
    params = urllib.parse.urlencode({"ids": ",".join(ids), "format": "json", "limit": 1000, "start_date": DESDE})
    d = fuentes.pedir_json(f"https://apis.datos.gob.ar/series/api/series/?{params}")
    series = {i: [] for i in ids}
    for fila in d["data"]:
        for i, valor in zip(ids, fila[1:]):
            if valor is not None:
                series[i].append((fila[0], float(valor)))
    return series


def evaluar(serie, puntos, hoy):
    """Devuelve un aviso (dict) o None."""
    if len(puntos) < 24:
        return None
    fecha, ultimo = puntos[-1]
    if (hoy - date.fromisoformat(fecha)).days > 400:  # serie vieja: no es noticia
        return None
    anteriores = puntos[:-1]
    valores = [v for _, v in anteriores]

    # RÉCORD confirmado
    for direccion in ("sube", "baja"):
        superan = [f for f, v in anteriores if (v >= ultimo if direccion == "sube" else v <= ultimo)]
        desde = superan[-1] if superan else anteriores[0][0]
        anios = int(fecha[:4]) - int(desde[:4])
        if anios >= ANIOS_RECORD:
            orden = sorted(valores)
            previo = valores[-1]
            umbral = orden[int(len(orden) * 0.9)] if direccion == "sube" else orden[int(len(orden) * 0.1)]
            confirmado = previo >= umbral if direccion == "sube" else previo <= umbral
            if confirmado:
                palabra = "más alto" if direccion == "sube" else "más bajo"
                cuando = f"desde {desde[:4]}" if superan else f"de toda la serie (desde {desde[:4]})"
                return {"tipo": "récord", "direccion": direccion, "fuerza": anios + (3 if not superan else 0),
                        "texto": f"{serie['nombre']}: en su nivel {palabra} {cuando}."}

    # SALTO fuera de lo normal
    cambios = [b - a for a, b in zip(valores, valores[1:])]
    if len(cambios) >= 20:
        desvio = statistics.pstdev(cambios)
        ultimo_cambio = ultimo - valores[-1]
        if desvio > 0 and abs(ultimo_cambio) / desvio >= Z_SALTO:
            z = abs(ultimo_cambio) / desvio
            direccion = "sube" if ultimo_cambio > 0 else "baja"
            verbo = "saltó" if direccion == "sube" else "se desplomó"
            return {"tipo": "salto", "direccion": direccion, "fuerza": z,
                    "texto": f"{serie['nombre']}: {verbo} en el último dato, un cambio {z:.0f} veces mayor que lo habitual."}
    return None


CORTOS = {"secretaría de trabajo": "Secretaría de Trabajo", "banco central": "Banco Central", "indec": "INDEC",
          "instituto nacional de estadística": "INDEC", "secretaría de energía": "Secretaría de Energía",
          "anses": "ANSES", "ministerio de economía": "Ministerio de Economía", "afip": "ARCA (ex AFIP)"}


def fuente_corta(fuente):
    texto = (fuente or "").lower()
    return next((corto for clave, corto in CORTOS.items() if clave in texto), (fuente or "datos.gob.ar").split(",")[0][:40])


def correr(lista, hoy=None):
    hoy = hoy or date.today()
    avisos, revisadas, fallidas = [], 0, 0
    por_frecuencia = {}
    for s in lista:
        por_frecuencia.setdefault(s["frecuencia"], []).append(s)
    for grupo in por_frecuencia.values():
        for i in range(0, len(grupo), 20):
            lote = grupo[i:i + 20]
            try:
                datos = bajar_lote([s["id"] for s in lote])
            except Exception:  # noqa: BLE001 — un lote caído no frena el radar
                fallidas += len(lote)
                continue
            for s in lote:
                revisadas += 1
                aviso = evaluar(s, datos[s["id"]], hoy)
                if aviso:
                    puntos = datos[s["id"]]
                    paso = max(1, len(puntos) // 80)
                    avisos.append(aviso | {
                        "id": s["id"], "tema": s["tema"], "nombre": s["nombre"], "fuente": s["fuente"], "conjunto": s["conjunto"],
                        "unidad": s["unidad"], "frecuencia": s["frecuencia"],
                        "ultima_fecha": puntos[-1][0], "ultimo_valor": puntos[-1][1],
                        "puntos": [[f, float(f"{v:.6g}")] for f, v in puntos[::paso]] + ([list(puntos[-1])] if (len(puntos) - 1) % paso else []),
                        "enlace": f"https://apis.datos.gob.ar/series/api/series/?ids={s['id']}&format=csv&limit=1000",
                    })
    avisos.sort(key=lambda a: -a["fuerza"])
    # Un aviso por tema (si no, dos series casi iguales ocupan dos lugares) y nombres de fuente cortos.
    por_tema, unicos, resto = set(), [], []
    for a in avisos:
        a["fuente"] = fuente_corta(a["fuente"])
        (resto if a["tema"] in por_tema else unicos).append(a)
        por_tema.add(a["tema"])
    avisos = unicos + resto
    return {"revisadas": revisadas, "fallidas": fallidas, "avisos": avisos[:MAX_AVISOS],
            "otros": [{k: a[k] for k in ("texto", "enlace", "fuente", "ultima_fecha")} for a in avisos[MAX_AVISOS:30]],
            "total_avisos": len(avisos)}
