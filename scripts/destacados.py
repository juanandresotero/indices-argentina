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


def extremo(ind, puntos, minimo_anios=2):
    """'Está en su nivel más bajo desde marzo 2018'."""
    if len(puntos) < 3:
        return None
    fecha_ult, ultimo = puntos[-1]
    anteriores = puntos[:-1]
    for direccion in ("baja", "sube"):
        palabra = "más bajo" if direccion == "baja" else "más alto"
        # Fechas anteriores en que el valor fue igual o más extremo que el actual.
        igual_o_mas = [f for f, v in anteriores if (v <= ultimo if direccion == "baja" else v >= ultimo)]
        if igual_o_mas:
            desde = igual_o_mas[-1]
            texto = f"{ind['nombre']}: en su nivel {palabra} desde {nombre_mes(desde, ind['frecuencia'])}."
            peso_extra = 5
        else:
            desde = anteriores[0][0]
            texto = f"{ind['nombre']}: en su nivel {palabra} de toda la serie (desde {desde[:4]})."
            peso_extra = 10
        anios = int(fecha_ult[:4]) - int(desde[:4])
        if anios >= minimo_anios:
            return {"indicador": ind["id"], "tipo": "extremo", "tono": tono(direccion, ind.get("mejor")),
                    "peso": peso_extra + anios, "texto": texto}
    return None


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
    if diferencia < umbral:
        return {"indicador": ind_a["id"], "tipo": "fuentes", "tono": "neutro", "peso": 3,
                "texto": f"{ind_a['nombre']}: las dos fuentes coinciden (diferencia {diferencia:.1f} en {fecha[:4]})."}
    return {"indicador": ind_a["id"], "tipo": "fuentes", "tono": "alerta", "peso": 20,
            "texto": (f"{ind_a['nombre']}: las fuentes NO coinciden. {ind_a['fuente'].split(' (')[0]} "
                      f"{va:.1f} vs. {ind_b['fuente'].split(' - ')[0].split(' (')[0]} {vb:.1f} ({nombre_mes(fecha, ind_a['frecuencia'])}).")}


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
