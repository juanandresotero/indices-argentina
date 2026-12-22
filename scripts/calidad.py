"""Controles de calidad: rango plausible, fusión con el historial y frescura."""
from datetime import date

# Duración aproximada de cada período y cuánto tarda normalmente la fuente en publicarlo.
DIAS_PERIODO = {"diaria": 1, "mensual": 31, "trimestral": 92, "semestral": 184, "anual": 366}
REZAGO_TIPICO = {"diaria": 3, "mensual": 45, "trimestral": 90, "semestral": 90, "anual": 365}


def filtrar_rango(puntos, rango):
    """Separa los puntos plausibles de los absurdos. Devuelve (buenos, descartados)."""
    minimo, maximo = rango
    buenos = [(f, v) for f, v in puntos if minimo <= v <= maximo]
    descartados = [(f, v) for f, v in puntos if not minimo <= v <= maximo]
    return buenos, descartados


def fusionar(guardados, nuevos, tolerancia=0.03):
    """Une historial y datos nuevos. Nunca borra fechas; lo nuevo pisa (las fuentes corrigen datos viejos).

    Pero si lo nuevo difiere de lo guardado en la mayoría de las fechas que comparten (más de `tolerancia` en la
    mediana), no es una revisión: la fuente cambió de base, de unidad o de columna. Entonces no se toca el historial y
    se avisa con un error (ValueError). Las fechas se normalizan a AAAA-MM-DD (sin hora) para no duplicar días.
    """
    nuevos = [(f[:10], v) for f, v in nuevos]
    guardado = dict(guardados)
    comunes = [(guardado[f], v) for f, v in nuevos if f in guardado and guardado[f] not in (None, 0)]
    if len(comunes) >= 6:
        cambios = sorted(abs(v / g - 1) for g, v in comunes)
        mediana = cambios[len(cambios) // 2]
        if mediana > tolerancia:
            raise ValueError(f"los datos nuevos no coinciden con el historial (diferencia típica {mediana:.0%}): "
                             "¿la fuente cambió de base o de columna?")
    union = dict(guardados)
    union.update(dict(nuevos))
    return sorted(union.items())


def _periodos_hasta_el_proximo(puntual):
    # Un dato de período (el IPC de marzo) se cierra al final del período siguiente: 2 períodos desde su inicio.
    # Un dato puntual (la UCA releva una vez por año, entre julio y octubre) vuelve a medirse un período después.
    return 1 if puntual else 2


def habiles_sin_dato(ultima_fecha, hoy):
    """Días hábiles (lunes a viernes) entre el último dato y hoy, sin contar ninguno de los dos."""
    from datetime import timedelta
    d, n = date.fromisoformat(ultima_fecha) + timedelta(days=1), 0
    while d < hoy:
        n += d.weekday() < 5
        d += timedelta(days=1)
    return n


def esta_atrasado(ultima_fecha, frecuencia, hoy=None, rezago_dias=None, puntual=False, habiles=2):
    """¿Ya debería haber salido un dato más nuevo?

    Los diarios: si faltan `habiles` días hábiles o más (sin contar hoy, que puede no haber salido todavía).
    Los demás: el período siguiente al último termina en inicio + 2 períodos (1 si el dato es puntual); la fuente lo
    publica 'rezago_dias' después. Se da un margen antes de avisar.
    """
    if ultima_fecha is None:
        return True
    hoy = hoy or date.today()
    if frecuencia == "diaria":
        return habiles_sin_dato(ultima_fecha, hoy) >= habiles
    rezago = REZAGO_TIPICO[frecuencia] if rezago_dias is None else rezago_dias
    margen = 15
    limite = DIAS_PERIODO[frecuencia] * _periodos_hasta_el_proximo(puntual) + rezago + margen
    return (hoy - date.fromisoformat(ultima_fecha)).days > limite


def proximo_dato(ultima_fecha, frecuencia, rezago_dias=None, puntual=False):
    """Fecha estimada en que la fuente publica el próximo dato (para el contador)."""
    from datetime import timedelta
    rezago = REZAGO_TIPICO[frecuencia] if rezago_dias is None else rezago_dias
    if frecuencia == "diaria":
        return None
    estimada = date.fromisoformat(ultima_fecha) + timedelta(days=DIAS_PERIODO[frecuencia] * _periodos_hasta_el_proximo(puntual) + rezago)
    return estimada.isoformat()


def fecha_publicacion(ultima_fecha, estado_anterior, hoy):
    """El día en que apareció el último dato (el primero en que este proceso lo vio).

    `ultima_fecha` dice a qué período corresponde el dato (noviembre), no cuándo salió (12 de diciembre).
    Si el dato es el mismo de ayer se conserva la fecha guardada; si cambió, salió hoy.
    Sin historia no se inventa: queda vacío.
    """
    if not ultima_fecha or not estado_anterior:
        return None
    if estado_anterior.get("ultima_fecha") == ultima_fecha:
        return estado_anterior.get("publicado")
    return hoy.isoformat()
