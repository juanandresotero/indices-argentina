"""Controles de calidad: rango plausible, fusión con el historial y frescura."""
from datetime import date

# Días máximos entre el inicio del último período y hoy antes de avisar "dato atrasado".
UMBRAL_DIAS = {"diaria": 10, "mensual": 100, "trimestral": 280, "semestral": 470, "anual": 730}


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


def esta_atrasado(ultima_fecha, frecuencia, hoy=None):
    if ultima_fecha is None:
        return True
    hoy = hoy or date.today()
    dias = (hoy - date.fromisoformat(ultima_fecha)).days
    return dias > UMBRAL_DIAS[frecuencia]
