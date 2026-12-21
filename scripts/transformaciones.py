"""Cuentas que se le aplican a una serie antes de mostrarla.

Una serie es una lista de puntos (fecha_iso, valor) ordenada por fecha.
"""


def a_inicio_de_mes(puntos):
    """'2026-11-30' -> '2026-11-01' (el BCRA fecha los datos mensuales a fin de mes)."""
    return [(fecha[:8] + "01", valor) for fecha, valor in puntos]


def _mes_anterior(mes):
    anio, m = int(mes[:4]), int(mes[5:7])
    anio, m = (anio - 1, 12) if m == 1 else (anio, m - 1)
    return f"{anio:04d}-{m:02d}"


# Inflación de la Ciudad de Buenos Aires (IPCBA, Dirección General de Estadística y Censos de la Ciudad; serie
# 193.1_NIVEL_GENERAL_JULI_0_13 de datos.gob.ar), en % mensual. De enero a octubre de 2015 el índice que da el Banco
# Central es el del INDEC intervenido (18,5% en el año contra 26,9% de la Ciudad): para pasar a pesos de hoy los datos
# de 2015 (los primeros 12 meses del gobierno de Macri se comparan contra ellos) se usa el de la Ciudad. Desde
# noviembre de 2015 las dos series dan lo mismo.
IPC_CIUDAD_2015 = {"2015-01": 1.96, "2015-02": 1.45, "2015-03": 1.66, "2015-04": 2.37, "2015-05": 2.21,
                   "2015-06": 1.35, "2015-07": 2.04, "2015-08": 1.83, "2015-09": 1.66, "2015-10": 1.70}


def sin_intervencion(puntos):
    """Variaciones % mensuales: las de 2015 del INDEC intervenido se reemplazan por las de la Ciudad."""
    return [(f, IPC_CIUDAD_2015.get(f[:7], v)) for f, v in puntos]


def encadenar_variaciones(puntos):
    """Convierte variaciones % mensuales en un índice (primer mes = 100)."""
    indice, salida = 100.0, []
    for fecha, variacion in puntos:
        indice *= 1 + variacion / 100
        salida.append((fecha, indice))
    return salida


def variacion_pct(puntos):
    """Variación % contra el período anterior (solo si es el mes inmediatamente anterior)."""
    salida = []
    for (f0, v0), (f1, v1) in zip(puntos, puntos[1:]):
        if _mes_anterior(f1[:7]) == f0[:7] and v0:
            salida.append((f1, (v1 / v0 - 1) * 100))
    return salida


def deflactar(puntos, ipc):
    """Pasa valores nominales a 'pesos de hoy' (del último mes con IPC).

    ipc: lista de (fecha, índice) mensual. Para meses posteriores al último IPC
    se usa el último disponible.
    """
    if not ipc:
        raise ValueError("No hay índice de precios para ajustar por inflación")
    por_mes = {fecha[:7]: valor for fecha, valor in ipc}
    meses = sorted(por_mes)
    ultimo = por_mes[meses[-1]]
    salida = []
    for fecha, valor in puntos:
        mes = fecha[:7]
        if mes < meses[0]:
            continue
        if mes not in por_mes:
            anteriores = [m for m in meses if m <= mes]
            mes = anteriores[-1]
        salida.append((fecha, valor * ultimo / por_mes[mes]))
    return salida


def suma_12m(puntos):
    """Suma móvil de 12 meses; solo donde están los 12 meses consecutivos."""
    por_mes = {fecha[:7]: valor for fecha, valor in puntos}
    salida = []
    for fecha, _ in puntos:
        meses, mes = [], fecha[:7]
        for _ in range(12):
            meses.append(mes)
            mes = _mes_anterior(mes)
        if all(m in por_mes for m in meses):
            salida.append((fecha, sum(por_mes[m] for m in meses)))
    return salida


def correr_meses(puntos, meses):
    """Corre las fechas N meses (p.ej. -6 si la fuente fecha el dato al semestre siguiente)."""
    salida = []
    for fecha, valor in puntos:
        total = int(fecha[:4]) * 12 + int(fecha[5:7]) - 1 + meses
        salida.append((f"{total // 12:04d}-{total % 12 + 1:02d}{fecha[7:]}", valor))
    return salida


def suma_4_trimestres(puntos):
    """Suma móvil de los últimos 4 trimestres (año móvil) para series trimestrales."""
    por_mes = {fecha[:7]: valor for fecha, valor in puntos}
    salida = []
    for fecha, _ in puntos:
        meses, mes = [], fecha[:7]
        for _ in range(4):
            meses.append(mes)
            for _ in range(3):
                mes = _mes_anterior(mes)
        if all(m in por_mes for m in meses):
            salida.append((fecha, sum(por_mes[m] for m in meses)))
    return salida


def escalar(puntos, factor):
    return [(fecha, valor * factor) for fecha, valor in puntos]


def base_100(puntos, desde=None):
    """Lleva la serie a índice: 100 = el valor en la fecha base (AAAA-MM; el primer dato desde esa fecha).

    Sin fecha base se usa el primer dato, pero eso depende de cuánto historial haya guardado: con historia desde 2004
    un índice que dice "2016 = 100" quedaba en 157. Por eso todos los indicadores dicen su fecha base.
    """
    if not puntos:
        return []
    candidatos = [v for f, v in puntos if desde is None or f[:7] >= desde]
    if not candidatos:
        raise ValueError(f"base_100: no hay datos desde {desde}")
    base = candidatos[0]
    return [(fecha, valor / base * 100) for fecha, valor in puntos]


def combinar(a, b, operacion, tolerancia_dias=5):
    """Combina dos series por fecha. Si b no tiene la fecha exacta, usa su
    último valor dentro de 'tolerancia_dias' (p.ej. feriados distintos)."""
    from datetime import date

    def dia(f):
        return date.fromisoformat(f)

    b_ordenada = sorted(b)
    salida, j = [], 0
    for fecha, va in sorted(a):
        while j + 1 < len(b_ordenada) and b_ordenada[j + 1][0] <= fecha:
            j += 1
        if not b_ordenada or b_ordenada[j][0] > fecha:
            continue
        fb, vb = b_ordenada[j]
        if (dia(fecha) - dia(fb)).days > tolerancia_dias:
            continue
        if operacion == "resta":
            salida.append((fecha, va - vb))
        elif operacion == "suma":
            salida.append((fecha, va + vb))
        elif operacion == "brecha":
            if vb:
                salida.append((fecha, (va / vb - 1) * 100))
        else:
            raise ValueError(f"Operación desconocida: {operacion}")
    return salida


def aplicar(puntos, transformaciones, ipc=None):
    """Aplica una lista de transformaciones por nombre, en orden."""
    for nombre in transformaciones or []:
        if nombre == "a_inicio_de_mes":
            puntos = a_inicio_de_mes(puntos)
        elif nombre == "sin_intervencion":
            puntos = sin_intervencion(puntos)
        elif nombre == "encadenar_variaciones":
            puntos = encadenar_variaciones(puntos)
        elif nombre == "variacion_pct":
            puntos = variacion_pct(puntos)
        elif nombre == "deflactar":
            puntos = deflactar(puntos, ipc)
        elif nombre == "suma_12m":
            puntos = suma_12m(puntos)
        elif nombre == "suma_4_trimestres":
            puntos = suma_4_trimestres(puntos)
        elif nombre == "base_100" or nombre.startswith("base_100:"):
            puntos = base_100(puntos, nombre.split(":", 1)[1] if ":" in nombre else None)
        elif nombre.startswith("correr_meses:"):
            puntos = correr_meses(puntos, int(nombre.split(":", 1)[1]))
        elif nombre.startswith("desde:"):  # se queda con los datos desde AAAA-MM
            puntos = [(f, v) for f, v in puntos if f[:7] >= nombre.split(":", 1)[1]]
        elif nombre.startswith("sumar:"):  # suma un monto fijo (p.ej. el bono de la jubilación mínima)
            puntos = [(f, v + float(nombre.split(":", 1)[1])) for f, v in puntos]
        elif nombre.startswith("escalar:"):
            puntos = escalar(puntos, float(nombre.split(":", 1)[1]))
        else:
            raise ValueError(f"Transformación desconocida: {nombre}")
    return puntos
