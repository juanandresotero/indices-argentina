"""Datos destacados automáticos: frases que salen de cuentas simples, sin opinión."""

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

PALABRA_PERIODO = {"mensual": ("mes", "meses"), "trimestral": ("trimestre", "trimestres"),
                   "semestral": ("semestre", "semestres"), "anual": ("año", "años")}


def nombre_mes(fecha, frecuencia="mensual"):
    """Nombre legible del período: 'marzo 2018', '2º trim. 2024', '1er sem. 2025'."""
    mes, anio = int(fecha[5:7]), fecha[:4]
    if frecuencia == "trimestral":
        return f"{(mes - 1) // 3 + 1}º trim. {anio}"
    if frecuencia == "semestral":
        return f"{'1er' if mes <= 6 else '2º'} sem. {anio}"
    if frecuencia == "anual":
        return anio
    return f"{MESES[mes - 1]} {anio}"


def tono(direccion, mejor):
    """'bueno', 'malo' o 'neutro' según si el movimiento es el deseable."""
    if not mejor:
        return "neutro"
    deseada = "sube" if mejor == "sube" else "baja"
    return "bueno" if direccion == deseada else "malo"


def racha(ind, puntos, minimo=3):
    """'La inflación bajó 4 meses seguidos'. Solo para series no diarias."""
    if ind.get("sin_rachas") or ind["frecuencia"] not in PALABRA_PERIODO or len(puntos) < minimo + 1:
        return None
    valores = [v for _, v in puntos]
    signo = 1 if valores[-1] > valores[-2] else -1 if valores[-1] < valores[-2] else 0
    if signo == 0:
        return None
    n = 0
    for anterior, actual in zip(reversed(valores[:-1]), reversed(valores)):
        if (actual - anterior) * signo > 0:
            n += 1
        else:
            break
    if n < minimo:
        return None
    direccion = "sube" if signo > 0 else "baja"
    verbo = "subió" if signo > 0 else "bajó"
    periodo = PALABRA_PERIODO[ind["frecuencia"]][1]
    return {"indicador": ind["id"], "tipo": "racha", "tono": tono(direccion, ind.get("mejor")),
            "peso": n, "texto": f"{ind['nombre']}: {verbo} {n} {periodo} seguidos."}


def _meses(a, b):
    return (int(b[:4]) - int(a[:4])) * 12 + int(b[5:7]) - int(a[5:7])


def nivel_extremo(ind, puntos, minimo_meses=24):
    """¿El último dato es el más bajo (o el más alto) en mucho tiempo? Devuelve {direccion, desde, total, meses} o None.
    `desde` es la última fecha en que estuvo igual o más extremo (o el inicio de la serie, con total=True).
    Cuenta meses de verdad (antes restaba años: 2026 − 2024 = 2 años aunque fueran 18 meses). En las series que cambian
    con la época del año (desempleo, pobreza) solo compara contra el mismo trimestre o semestre de otros años: si no, un
    1er trimestre siempre parecería un récord."""
    if len(puntos) < 3:
        return None
    fecha_ult, ultimo = puntos[-1]
    anteriores = puntos[:-1]
    if ind.get("estacional"):
        anteriores = [(f, v) for f, v in anteriores if f[5:7] == fecha_ult[5:7]]
        if len(anteriores) < 2:
            return None
    for direccion in ("baja", "sube"):
        # Fechas anteriores en que el valor fue igual o más extremo que el actual.
        igual_o_mas = [f for f, v in anteriores if (v <= ultimo if direccion == "baja" else v >= ultimo)]
        desde = igual_o_mas[-1] if igual_o_mas else anteriores[0][0]
        meses = _meses(desde, fecha_ult)
        if meses >= minimo_meses:
            return {"direccion": direccion, "desde": desde, "total": not igual_o_mas, "meses": meses}
    return None


def extremo(ind, puntos, minimo_meses=24):
    """'Está en su nivel más bajo desde marzo 2018'."""
    e = nivel_extremo(ind, puntos, minimo_meses)
    if not e:
        return None
    palabra = "más bajo" if e["direccion"] == "baja" else "más alto"
    if e["total"]:
        texto = f"{ind['nombre']}: en su nivel {palabra} de toda la serie (desde {e['desde'][:4]})."
    else:
        texto = f"{ind['nombre']}: en su nivel {palabra} desde {nombre_mes(e['desde'], ind['frecuencia'])}."
    return {"indicador": ind["id"], "tipo": "extremo", "tono": tono(e["direccion"], ind.get("mejor")),
            "peso": (10 if e["total"] else 5) + e["meses"] // 12, "texto": texto}


def divergencia(ind_a, puntos_a, ind_b, puntos_b, umbral):
    """'Pobreza: INDEC y UCA están separadas por 9 puntos'."""
    b = dict(puntos_b)
    comunes = [(f, v, b[f]) for f, v in puntos_a if f in b]
    if not comunes:
        anio_a = {f[:4]: v for f, v in puntos_a}
        comunes = [(f, anio_a[f[:4]], v) for f, v in puntos_b if f[:4] in anio_a]
    if not comunes:
        return None
    fecha, va, vb = comunes[-1]
    diferencia = abs(va - vb)
    # Dos fuentes que miden distinto pueden diferir siempre (la UCA da ~4 puntos más pobreza que el INDEC): la noticia
    # no es que difieran, sino que se separen MÁS de lo habitual
    historicas = [abs(x - y) for _, x, y in comunes[:-1]]
    habitual = sum(historicas) / len(historicas) if historicas else 0
    fuente_a, fuente_b = ind_a["fuente"].split(" (")[0], ind_b["fuente"].split(" - ")[0].split(" (")[0]
    if diferencia < max(umbral, habitual + umbral):
        return {"indicador": ind_a["id"], "tipo": "fuentes", "tono": "neutro", "peso": 3,
                "texto": f"{ind_a['nombre']}: {fuente_a} y {fuente_b} difieren {diferencia:.1f} en {fecha[:4]}, como suelen hacerlo."}
    return {"indicador": ind_a["id"], "tipo": "fuentes", "tono": "alerta", "peso": 20,
            "texto": (f"{ind_a['nombre']}: las fuentes se separaron más de lo habitual. {fuente_a} {va:.1f} vs. {fuente_b} {vb:.1f} "
                      f"({nombre_mes(fecha, ind_a['frecuencia'])}); la diferencia típica era {habitual:.1f}.")}


def generar(catalogo, series, umbral_divergencia=None):
    """Devuelve la lista de destacados ordenada por importancia."""
    umbral_divergencia = umbral_divergencia or {}
    por_id = {i["id"]: i for i in catalogo}
    salida = []
    for ind in catalogo:
        if ind.get("oculto") or ind.get("solo_comparacion"):
            continue
        puntos = series.get(ind["id"]) or []
        for regla in (racha, extremo):
            d = regla(ind, puntos)
            if d:
                salida.append(d)
        otro = ind.get("comparar_con")
        if otro and series.get(otro):
            d = divergencia(ind, puntos, por_id[otro], series[otro], umbral_divergencia.get(ind["id"], 3))
            if d:
                salida.append(d)
    return sorted(salida, key=lambda d: -d["peso"])
