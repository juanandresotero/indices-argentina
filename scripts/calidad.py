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


def fusionar(guardados, nuevos):
    """Une historial y datos nuevos. Nunca borra fechas; lo nuevo pisa (revisiones)."""
    union = dict(guardados)
    union.update(dict(nuevos))
    return sorted(union.items())


def esta_atrasado(ultima_fecha, frecuencia, hoy=None, rezago_dias=None):
    """¿Ya debería haber salido un dato más nuevo?

    El período siguiente al último termina en inicio + 2 períodos; la fuente lo publica
    'rezago_dias' después. Se da un margen antes de avisar.
    """
    if ultima_fecha is None:
        return True
    hoy = hoy or date.today()
    rezago = REZAGO_TIPICO[frecuencia] if rezago_dias is None else rezago_dias
    margen = 5 if frecuencia == "diaria" else 15
    limite = DIAS_PERIODO[frecuencia] * 2 + rezago + margen
    return (hoy - date.fromisoformat(ultima_fecha)).days > limite


def proximo_dato(ultima_fecha, frecuencia, rezago_dias=None):
    """Fecha estimada en que la fuente publica el próximo dato (para el contador)."""
    from datetime import timedelta
    rezago = REZAGO_TIPICO[frecuencia] if rezago_dias is None else rezago_dias
    if frecuencia == "diaria":
        return None
    estimada = date.fromisoformat(ultima_fecha) + timedelta(days=DIAS_PERIODO[frecuencia] * 2 + rezago)
    return estimada.isoformat()
