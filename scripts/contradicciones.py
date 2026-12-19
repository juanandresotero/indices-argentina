"""Señales cruzadas: cuando dos indicadores relacionados cuentan historias opuestas.

Cada regla dice: "si A va en tal dirección y B en tal otra (en los últimos 12 meses),
avisá con este texto". La dirección se mide comparando el último dato con el de un año antes.
"""


def direccion_anual(puntos, es_porcentaje, tolerancia_pct=1.0, tolerancia_pts=0.3):
    """'sube', 'baja' o 'estable', comparando el último valor con el de ~12 meses antes."""
    if len(puntos) < 2:
        return None, None
    fecha, ultimo = puntos[-1]
    objetivo = f"{int(fecha[:4]) - 1}{fecha[4:]}"
    previos = [p for p in puntos if p[0] <= objetivo]
    if not previos:
        return None, None
    antes = previos[-1][1]
    if es_porcentaje:
        diff = ultimo - antes
        if abs(diff) < tolerancia_pts:
            return "estable", diff
        return ("sube" if diff > 0 else "baja"), diff
    if antes == 0:
        return None, None
    cambio = (ultimo / antes - 1) * 100 if antes > 0 else (ultimo - antes)
    if abs(cambio) < tolerancia_pct:
        return "estable", cambio
    return ("sube" if ultimo > antes else "baja"), cambio


def evaluar(reglas, catalogo, series):
    """Devuelve las reglas que se cumplen hoy, con los datos que las respaldan."""
    por_id = {i["id"]: i for i in catalogo}
    salida = []
    for regla in reglas:
        a, b = por_id.get(regla["a"]), por_id.get(regla["b"])
        if not a or not b or not series.get(a["id"]) or not series.get(b["id"]):
            continue  # todavía no tenemos alguno de los dos indicadores
        dir_a, _ = direccion_anual(series[a["id"]], a["unidad"].strip().startswith("%"))
        dir_b, _ = direccion_anual(series[b["id"]], b["unidad"].strip().startswith("%"))
        if (dir_a, dir_b) == tuple(regla["si"]):
            salida.append({
                "a": a["id"], "b": b["id"], "texto": regla["texto"], "explicacion": regla["explicacion"],
                "fechas": [series[a["id"]][-1][0], series[b["id"]][-1][0]],
            })
    return salida
