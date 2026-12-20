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


MESES_PERIODO = {"diaria": 1, "mensual": 1, "trimestral": 3, "semestral": 6, "anual": 12}


def _mes(fecha):
    return int(fecha[:4]) * 12 + int(fecha[5:7]) - 1


def _promedio(puntos, desde, hasta):
    """Promedio de los datos cuyo período empieza en [desde, hasta) (meses contados como año*12+mes)."""
    v = [x for f, x in puntos if desde <= _mes(f) < hasta]
    return sum(v) / len(v) if v else None


def direccion_alineada(puntos, es_porcentaje, desde, hasta, tolerancia_pct=1.0, tolerancia_pts=0.3):
    """Dirección en un año, midiendo el promedio de la ventana [desde, hasta) contra la misma ventana un año antes."""
    ahora, antes = _promedio(puntos, desde, hasta), _promedio(puntos, desde - 12, hasta - 12)
    if ahora is None or antes is None:
        return None, None
    if es_porcentaje:
        diff = ahora - antes
        return ("estable" if abs(diff) < tolerancia_pts else "sube" if diff > 0 else "baja"), diff
    if antes == 0:
        return None, None
    cambio = (ahora / antes - 1) * 100 if antes > 0 else (ahora - antes)
    return ("estable" if abs(cambio) < tolerancia_pct else "sube" if ahora > antes else "baja"), cambio


def ventana_comun(ind_a, pts_a, ind_b, pts_b, rezago_a=0):
    """El período en que se miden los dos: el del más lento (un semestre si uno es la pobreza) y que los dos tengan
    completo. `rezago_a`: A se mide tantos meses antes (p.ej. el empleo reacciona a la actividad meses después).
    Devuelve (desde_a, hasta_a, desde_b, hasta_b) en meses."""
    per_a, per_b = MESES_PERIODO[ind_a.get("frecuencia", "mensual")], MESES_PERIODO[ind_b.get("frecuencia", "mensual")]
    largo = max(per_a, per_b)
    fin_a = _mes(pts_a[-1][0]) + per_a + rezago_a  # hasta dónde llega A (corrido)
    fin_b = _mes(pts_b[-1][0]) + per_b
    hasta = min(fin_a, fin_b)
    hasta -= hasta % largo if largo in (3, 6, 12) else 0  # ventanas que empiezan en trimestre/semestre/año
    return hasta - largo - rezago_a, hasta - rezago_a, hasta - largo, hasta


def evaluar(reglas, catalogo, series):
    """Devuelve las reglas que se cumplen hoy, con los datos que las respaldan. Cada par se mide en el mismo período
    (antes cada uno usaba su último dato: salario de octubre contra pobreza del semestre anterior)."""
    por_id = {i["id"]: i for i in catalogo}
    salida = []
    for regla in reglas:
        a, b = por_id.get(regla["a"]), por_id.get(regla["b"])
        if not a or not b or not series.get(a["id"]) or not series.get(b["id"]):
            continue  # todavía no tenemos alguno de los dos indicadores
        pa, pb = series[a["id"]], series[b["id"]]
        da, ha, db, hb = ventana_comun(a, pa, b, pb, regla.get("rezago_a", 0))
        dir_a, _ = direccion_alineada(pa, a["unidad"].strip().startswith("%"), da, ha)
        dir_b, _ = direccion_alineada(pb, b["unidad"].strip().startswith("%"), db, hb)
        if (dir_a, dir_b) == tuple(regla["si"]):
            nombre = lambda m: f"{m // 12}-{m % 12 + 1:02d}-01"  # noqa: E731
            salida.append({
                "a": a["id"], "b": b["id"], "texto": regla["texto"], "explicacion": regla["explicacion"],
                "fechas": [nombre(ha - 1), nombre(hb - 1)],
            })
    return salida
