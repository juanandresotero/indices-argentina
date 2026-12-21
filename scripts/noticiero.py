"""Noticiero Veleta: arma el guion de cada programa (La semana, El mes, El año, Último momento) con reglas fijas, sin IA.

Un dato es noticia si pasa dos filtros:
  1. ¿Importa? Hay una lista fija: primera, segunda y fuera del noticiero (PRIMERA y FUERA; el resto es segunda).
  2. ¿Pasó algo? Se movió más de lo que suele moverse, hizo un récord, cruzó un número redondo por primera vez en
     meses o encadenó una racha.
Todo se calcula "al cierre" del período: solo cuentan los datos que ya estaban publicados ese día.

La app solo reproduce lo que queda escrito en site/data[/uy]/noticiero.json: de cada programa, la última edición y
la anterior de reserva (por si la nueva saliera mal).
"""
import json
import math
import sys
from bisect import bisect_right
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from statistics import median

import calidad
import destacados

PRIMERA = {
    "ar": ["inflacion_mensual", "inflacion_interanual", "salario_real", "jubilacion_minima_con_bono_real", "pobreza",
           "desempleo", "emae", "dolar_oficial", "dolar_blue", "riesgo_pais", "reservas", "resultado_primario"],
    "uy": ["inflacion_mensual", "inflacion_interanual", "salario_real", "desempleo", "pobreza", "emae",
           "dolar_oficial", "riesgo_pais", "reservas", "resultado_financiero"],
}
# Se mueven mucho pero no le cambian nada a la gente, o repiten a otro dato que sí está: siguen en la app, nunca son titular
FUERA = {
    "ar": ["brecha", "base_monetaria_real", "deuda_moneda_extranjera", "vencimientos_2_anios", "deuda_privados",
           "deuda_sector_publico", "deuda_organismos", "rigi_proyectos", "cuenta_corriente", "tasa_actividad", "tasa_empleo"],
    "uy": ["intereses_deuda", "tasa_actividad", "tasa_empleo"],
}
# El mercado: va en su apartado y en el zócalo que corre abajo (etiqueta, antes del número, después del número)
MERCADO = {"dolar_oficial": ("Dólar oficial", "$", ""), "dolar_blue": ("Dólar blue", "$", ""),
           "riesgo_pais": ("Riesgo país", "", " pts"), "reservas": ("Reservas", "US$ ", " M"), "tasa_plazo_fijo": ("Plazo fijo", "", "%")}
# Datos que cuentan lo mismo: si dos son noticia a la vez, va el más fuerte
FAMILIAS = [("inflacion_mensual", "inflacion"), ("inflacion_interanual", "inflacion"), ("dolar_", "dolar"), ("jubilacion_", "jubilacion"),
            ("resultado_", "fiscal"), ("deuda_", "deuda"), ("exportaciones", "comercio"), ("importaciones", "comercio"),
            ("saldo_comercial", "comercio"), ("empleo_registrado", "empleo"), ("asalariados_privados", "empleo")]

TOPE = {"semana": 3, "mes": 4, "anio": 5}  # cuántas noticias entran: el programa tiene que durar menos de un minuto
SALTO_FUERTE = 3   # veces lo habitual que tiene que moverse un dato de segunda o del mercado para ser "último momento"
MESES_RECORD = 36  # "el más bajo desde…" es noticia si hace al menos 3 años que no pasaba
PESO = {1: 3.0, 2: 1.5}
NOMBRE = {"semana": "La semana", "mes": "El mes", "anio": "El año", "ultimo": "Último momento"}
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
MESES = destacados.MESES


# ---------- Formato: lo que se lee en pantalla y lo que dice el locutor ----------

def numero(v, dec=1):
    """1649.18 → '1.649,18' (como se escribe acá)."""
    if abs(v) < 0.5 * 10 ** -dec:
        v = 0
    return f"{v:,.{dec}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def corto(nombre):
    """El nombre sin aclaraciones: 'Salario real en blanco (descontada la inflación)' → 'Salario real en blanco'."""
    sin = nombre.split(" (")[0]
    return sin.replace(", en pesos de hoy", "").strip()


def _unidad(ind):
    return ind["unidad"].strip()


def es_pct(ind):
    return _unidad(ind).startswith("%")


def en_puntos(ind):
    """Los porcentajes y el riesgo país cambian en puntos (no se dice 'bajó 14%' sino 'bajó 136 puntos')."""
    return es_pct(ind) or _unidad(ind).startswith("puntos")


def es_indice(ind):
    return _unidad(ind).lower().startswith(("índice", "gini"))


def _dicho(texto):
    """La unidad como se dice en voz alta."""
    return (texto.replace("US$", "dólares").replace("$ por dólar", "pesos").replace("$ de hoy", "pesos de hoy")
            .replace("$", "pesos").replace("%", "por ciento"))


def valor_txt(ind, v, dec=None):
    n = numero(v, ind.get("decimales", 1) if dec is None else dec)
    return f"{n}%" if es_pct(ind) else n if es_indice(ind) else f"{n} {_unidad(ind)}"


def valor_voz(ind, v, dec=None):
    n = numero(v, ind.get("decimales", 1) if dec is None else dec)
    return f"{n} por ciento" if es_pct(ind) else n if es_indice(ind) else f"{n} {_dicho(_unidad(ind))}"


def periodo_txt(fecha, frecuencia):
    return destacados.nombre_mes(fecha, "mensual" if frecuencia == "diaria" else frecuencia)


def dia_txt(f):
    """'2026-12-14' → '14 de diciembre'."""
    return f"{int(f[8:10])} de {MESES[int(f[5:7]) - 1]}"


def rango_txt(desde, hasta):
    """'del 14 al 20 de diciembre' (o 'del 28 de diciembre al 3 de enero')."""
    if desde[:7] == hasta[:7]:
        return f"del {int(desde[8:10])} al {dia_txt(hasta)}"
    return f"del {dia_txt(desde)} al {dia_txt(hasta)}"


# ---------- Las cuentas ----------

def _iso(d):
    return d.isoformat()


def _fecha(f):
    return date.fromisoformat(f[:10])


def valor_en(puntos, fecha):
    """Último punto con fecha <= `fecha` (o None)."""
    i = bisect_right(puntos, (fecha, float("inf")))
    return puntos[i - 1] if i else None


def un_anio_antes(fecha):
    return f"{int(fecha[:4]) - 1}{fecha[4:]}"


def medida(ind, a, b):
    """El tamaño de un cambio, en la unidad en que se lo cuenta: puntos si es un porcentaje (o si hay negativos), % si es un nivel."""
    if en_puntos(ind) or a <= 0 or b <= 0 or ind.get("cambio_absoluto"):
        return b - a
    return (b / a - 1) * 100


def quieto(ind, a, b):
    """Un cambio tan chico que no es novedad (la misma vara que usa la app en sus lecturas)."""
    if es_pct(ind):
        return abs(b - a) < 0.15
    return abs(b / a - 1) < 0.003 if a else b == a


def publicacion(ind, fecha, hoy, calendario=None):
    """Cuándo salió el dato de un período: (fecha, real). La real es la que anotó el robot el día que lo vio salir
    (solo del último dato) o la del calendario del INDEC; si no hay ninguna, se estima con el ritmo de la fuente."""
    if ind["frecuencia"] == "diaria":
        return fecha, True
    estado = ind.get("estado") or {}
    if estado.get("ultima_fecha") == fecha and estado.get("publicado"):
        return estado["publicado"], True
    for pub in calendario or []:
        if pub.get("periodo") == fecha and ind["id"] in pub.get("ids", []) and pub["fecha"] <= _iso(hoy):
            return pub["fecha"], True
    rezago = calidad.REZAGO_TIPICO[ind["frecuencia"]] if ind.get("rezago_dias") is None else ind["rezago_dias"]
    periodos = 0 if ind.get("dato_puntual") else 1
    estimada = _fecha(fecha) + timedelta(days=calidad.DIAS_PERIODO[ind["frecuencia"]] * periodos + rezago)
    return _iso(min(estimada, hoy)), False  # si ya está en la serie, no pudo salir después de hoy


def al_cierre(ind, puntos, hasta, hoy, calendario=None):
    """La serie como se la conocía el día `hasta`: sin los períodos posteriores ni los que todavía no habían salido."""
    visibles = [p for p in puntos if p[0] <= hasta]
    while visibles and publicacion(ind, visibles[-1][0], hoy, calendario)[0] > hasta:
        visibles.pop()
    return visibles


def movimiento(ind, puntos, programa, desde, hasta, hoy, calendario=None):
    """Qué se compara en este programa: {actual, base, contra, salio, real} o None si el dato no tiene nada nuevo.
    - La semana y El mes: el dato que salió en esos días contra el anterior (o contra un año antes si cambia con la
      época del año); los diarios, el último valor contra el de antes de empezar el período.
    - El año: lo último publicado de cada dato contra un año antes."""
    if not puntos:
        return None
    actual = puntos[-1]
    diaria = ind["frecuencia"] == "diaria"
    if programa == "anio":
        if (_fecha(hasta) - _fecha(actual[0])).days > 550:
            return None  # un dato demasiado viejo no cuenta el año
        base = valor_en(puntos, un_anio_antes(actual[0]))
        contra = "anio"
        salio, real = actual[0], True
    elif diaria:
        if actual[0] < desde:
            return None
        base = valor_en(puntos, _iso(_fecha(desde) - timedelta(days=1)))
        contra, salio, real = "ventana", actual[0], True
    else:
        salio, real = publicacion(ind, actual[0], hoy, calendario)
        if not desde <= salio <= hasta:
            return None
        if ind.get("estacional"):
            base, contra = valor_en(puntos, un_anio_antes(actual[0])), "anio"
        else:
            base, contra = (puntos[-2] if len(puntos) > 1 else None), "anterior"
    if not base or base[0] == actual[0]:
        return None
    return {"actual": actual, "base": base, "contra": contra, "salio": salio, "real": real}


def habitual(ind, puntos, mov, dias_ventana=7):
    """Cuánto suele moverse el dato en un paso como este (la mediana de los cambios anteriores, sin signo).
    None si no hay historia suficiente para decirlo."""
    previos = puntos[:-1]
    cambios = []
    if mov["contra"] == "anterior":
        tramo = previos[-37:]
        cambios = [medida(ind, a[1], b[1]) for a, b in zip(tramo, tramo[1:])]
    elif ind["frecuencia"] != "diaria":  # contra un año antes
        for p in previos[-36:]:
            antes = valor_en(puntos, un_anio_antes(p[0]))
            if antes and antes[0] != p[0]:
                cambios.append(medida(ind, antes[1], p[1]))
    else:  # diarios: el mismo paso (7 días, un mes, un año) repetido hacia atrás, hasta 3 años
        paso = 30 if mov["contra"] == "anio" else dias_ventana
        salto = 365 if mov["contra"] == "anio" else dias_ventana
        fin = _fecha(mov["actual"][0])
        for k in range(1, min(156, 1100 // paso) + 1):
            t = fin - timedelta(days=k * paso)
            b, a = valor_en(puntos, _iso(t)), valor_en(puntos, _iso(t - timedelta(days=salto)))
            if a and b and a[0] != b[0]:
                cambios.append(medida(ind, a[1], b[1]))
    cambios = [abs(c) for c in cambios]
    if len(cambios) < 8:
        return None
    return median(cambios) or None


def cruce(ind, puntos, base, actual, minimo_meses=6):
    """¿Cruzó un número redondo (o pasó de positivo a negativo) por primera vez en al menos `minimo_meses`?
    {umbral, sube, desde} o None. `desde` es la última vez que había estado de ese lado (None: nunca)."""
    if es_indice(ind):
        return None  # en un índice el número redondo no significa nada
    a, b = base[1], actual[1]
    if a == b:
        return None
    sube = b > a
    if a * b < 0:
        umbral = 0.0
    else:
        mayor = max(abs(a), abs(b))
        if not mayor:
            return None
        paso = 10.0 ** math.floor(math.log10(mayor))
        if mayor >= 1000 and mayor / paso < 2:
            paso /= 10  # 1.649 → de a 100 (1.700), no de a 1.000
        ka, kb = math.floor(a / paso), math.floor(b / paso)
        if ka == kb:
            return None
        umbral = paso * (kb if sube else kb + 1)  # si pasó varios de un saltó, el último
        if b == umbral:
            return None  # llegó justo: todavía no lo pasó
    del_lado = (lambda v: v > umbral) if sube else (lambda v: v < umbral)
    antes = [f for f, v in puntos if f < base[0] and del_lado(v)]
    desde = antes[-1] if antes else None
    if desde and destacados._meses(desde, actual[0]) < minimo_meses:
        return None
    return {"umbral": umbral, "sube": sube, "desde": desde}


def categoria(pais, iid):
    """1 = primera, 2 = segunda, None = fuera del noticiero."""
    return 1 if iid in PRIMERA[pais] else None if iid in FUERA[pais] else 2


def familia(iid):
    return next((nombre for prefijo, nombre in FAMILIAS if iid.startswith(prefijo)), iid)


# ---------- Una noticia ----------

def _contra_txt(ind, contra, programa):
    if programa == "anio":
        return "en un año"
    if contra == "ventana":
        return "en la semana" if programa == "semana" else "en el mes" if programa == "mes" else "en un día"
    if contra == "anio":
        return "frente a un año antes"
    return {"mensual": "frente al mes anterior", "trimestral": "frente al trimestre anterior",
            "anual": "frente al año anterior"}.get(ind["frecuencia"], "frente al dato anterior")


def _desde_txt(fecha, frecuencia):
    """'marzo 2018', 'el 2º trimestre de 2020'."""
    t = periodo_txt(fecha, frecuencia)
    if "trim." in t or "sem." in t:
        return "el " + t.replace("º trim.", "º trimestre de").replace("er sem.", "er semestre de").replace("º sem.", "º semestre de")
    return t


def hechos_de(ind, puntos, mov, programa, dias_ventana):
    """Lo que hace que el dato sea noticia: [{tipo, chip, texto, voz, ...}], lo más fuerte primero."""
    actual, base = mov["actual"], mov["base"]
    hechos = []
    e = destacados.nivel_extremo(ind, puntos, MESES_RECORD)
    if e:
        palabra = "más bajo" if e["direccion"] == "baja" else "más alto"
        # Los que cambian con la época del año solo se comparan con el mismo trimestre o semestre de otros años
        epoca = "para esta época del año " if ind.get("estacional") else ""
        if e["total"]:
            texto, corta, chip = f"Es su nivel {palabra} {epoca}de toda la serie, desde {e['desde'][:4]}.", f"{epoca}de toda la serie", "RÉCORD HISTÓRICO"
        else:
            texto = f"Es su nivel {palabra} {epoca}desde {_desde_txt(e['desde'], ind['frecuencia'])}."
            corta, chip = f"{epoca}desde {e['desde'][:4]}", f"{palabra.upper()} EN {e['meses'] // 12} AÑOS"
        hechos.append({"tipo": "record", "chip": chip, "texto": texto, "voz": f", su nivel {palabra} {corta}.", "meses": e["meses"]})
    c = cruce(ind, puntos, base, actual)
    if c:
        cero = c["umbral"] == 0
        dec = 0 if float(c["umbral"]).is_integer() else None
        cuando = f"desde {_desde_txt(c['desde'], ind['frecuencia'])}" if c["desde"] else "desde que hay datos"
        cuando_voz = f"desde {c['desde'][:4]}" if c["desde"] else "desde que hay datos"
        if cero:
            texto = f"Pasó a ser {'positivo' if c['sube'] else 'negativo'} por primera vez {cuando}."
            voz = f". Pasó a ser {'positivo' if c['sube'] else 'negativo'} por primera vez {cuando_voz}."
            chip = "CAMBIÓ DE SIGNO"
        else:
            verbo = "Superó" if c["sube"] else "Bajó de"
            texto = f"{verbo} {valor_txt(ind, c['umbral'], dec)} por primera vez {cuando}."
            voz = f". {verbo} {valor_voz(ind, c['umbral'], dec)} por primera vez {cuando_voz}."
            chip = f"{'SUPERÓ' if c['sube'] else 'BAJÓ DE'} {numero(c['umbral'], 0 if dec == 0 else ind.get('decimales', 1))}{'%' if es_pct(ind) else ''}"
        hechos.append({"tipo": "cruce", "chip": chip, "texto": texto, "voz": voz})
    if programa in ("semana", "mes", "ultimo") and ind["frecuencia"] != "diaria":
        r = destacados.racha(ind, puntos, minimo=4 if ind["frecuencia"] == "mensual" else 3)
        if r:
            n, periodos = r["peso"], destacados.PALABRA_PERIODO[ind["frecuencia"]][1]
            texto = f"Lleva {n} {periodos} seguidos en {'suba' if actual[1] > puntos[-2][1] else 'baja'}."
            hechos.append({"tipo": "racha", "chip": f"{n} {periodos.upper()} SEGUIDOS", "texto": texto,
                           "voz": f", {n} {periodos} seguidos en {'suba' if actual[1] > puntos[-2][1] else 'baja'}.", "n": n})
    tipico = habitual(ind, puntos, mov, dias_ventana)
    razon = abs(medida(ind, base[1], actual[1])) / tipico if tipico else None
    if razon is not None and razon >= 2:
        texto = "Se movió más del doble de lo habitual." if razon < 3 else f"Se movió {numero(razon, 0)} veces lo habitual."
        hechos.append({"tipo": "inusual", "chip": "FUERA DE LO HABITUAL", "texto": texto, "voz": ""})
    return hechos, razon


def puntaje(cat, razon, hechos):
    por_tipo = {h["tipo"]: h for h in hechos}
    fuerza = min(3.0, razon if razon is not None else 0.5)
    if "record" in por_tipo:
        fuerza += 1 + min(2.0, por_tipo["record"]["meses"] / 60)
    if "cruce" in por_tipo:
        fuerza += 1.5
    if "racha" in por_tipo:
        fuerza += min(1.5, 0.3 * por_tipo["racha"]["n"])
    return PESO[cat] * fuerza


def entra(cat, razon, hechos, programa):
    """¿Pasó algo de verdad? Los de primera entran con un movimiento apenas mayor al habitual; los de segunda, solo
    con algo fuerte. En El año, los de primera van siempre: es el resumen de lo que importa."""
    tipos = {h["tipo"] for h in hechos}
    if programa == "ultimo" or (programa == "anio" and cat == 1):
        return True
    if cat == 1:
        return bool(tipos) or (razon is not None and razon >= 1.2)
    return "record" in tipos or "cruce" in tipos or (razon is not None and razon >= 2.5)


def _grafico(ind, puntos):
    """Los puntos para dibujar la línea: los últimos 40 datos (de los diarios, uno por semana del último año)."""
    if ind["frecuencia"] != "diaria":
        return [[f, round(v, 4)] for f, v in puntos[-40:]]
    fin = _fecha(puntos[-1][0])
    muestras = [valor_en(puntos, _iso(fin - timedelta(days=7 * k))) for k in range(52, -1, -1)]
    return [[p[0], round(p[1], 4)] for i, p in enumerate(muestras) if p and (i == 0 or p != muestras[i - 1])]


def noticia(ind, puntos, mov, programa, dias_ventana=7):
    """El guion de una noticia (pantalla y locutor) y lo que la hace noticia. None si el dato casi no se movió."""
    actual, base = mov["actual"], mov["base"]
    if quieto(ind, base[1], actual[1]):
        return None
    sube = actual[1] > base[1]
    direccion = "sube" if sube else "baja"
    hechos, razon = hechos_de(ind, puntos, mov, programa, dias_ventana)
    m = abs(medida(ind, base[1], actual[1]))
    relativo = not (en_puntos(ind) or base[1] <= 0 or actual[1] <= 0 or ind.get("cambio_absoluto"))
    dec = ind.get("decimales", 1)
    if en_puntos(ind):
        d = 1 if es_pct(ind) else dec
        cambio_t, cambio_v = f"{numero(m, d)} pts", f"{numero(m, d)} puntos"
    elif relativo:
        cambio_t, cambio_v = f"{numero(m, 1)}%", f"{numero(m, 1)} por ciento"
    else:
        cambio_t, cambio_v = f"{numero(m, dec)} {_unidad(ind)}", f"{numero(m, dec)} {_dicho(_unidad(ind))}"
    nombre, contra = corto(ind["nombre"]), _contra_txt(ind, mov["contra"], programa)
    diaria = ind["frecuencia"] == "diaria"
    # De qué período es el dato: en los diarios no hace falta; en El año se aclara porque no todos llegan a diciembre
    de_txt = "" if diaria else f" de {periodo_txt(actual[0], ind['frecuencia'])}"
    signo = "+" if sube else "−"
    indice = es_indice(ind)
    # El locutor dice una sola frase: el dato y lo más fuerte que pasó (lo demás se lee en pantalla)
    remate = hechos[0]["voz"] if hechos else ""
    movida = f"{'suba' if sube else 'baja'} de {cambio_v} {contra}"
    if indice:
        voz = f"{nombre}: {movida}{remate or '.'}"
    else:
        voz = f"{nombre}: {valor_voz(ind, actual[1])}{remate or f'. {movida.capitalize()}.'}"
    significado = (ind.get("lectura") or {}).get(direccion, "")
    return {
        "id": ind["id"], "nombre": nombre, "area": ind.get("area"), "categoria": None,
        "tono": destacados.tono(direccion, ind.get("mejor")), "sube": sube,
        "titular": f"{nombre}{de_txt}",
        # La cifra grande: el valor; en los índices (que solos no dicen nada), cuánto cambió
        "cifra": f"{signo}{cambio_t}" if indice else valor_txt(ind, actual[1]),
        "bajada": f"{contra[0].upper()}{contra[1:]}" if indice else f"{'Subió' if sube else 'Bajó'} {cambio_t} {contra}",
        "significado": significado,
        "hechos": [{"tipo": h["tipo"], "chip": h["chip"], "texto": h["texto"]} for h in hechos],
        "voz": voz,
        "salio": mov["salio"], "estimada": not mov["real"],
        "que_es": ind.get("descripcion", ""), "que_mide": ind.get("que_mide", ""), "ojo": ind.get("que_no_mide", ""),
        "fuente": (ind.get("fuente") or "").split(" (")[0].split(";")[0].strip(),
        "puntos": _grafico(ind, puntos),
        "_razon": razon, "_hechos": hechos,
    }


# ---------- Una edición ----------

def _motivo(n):
    tipos = [h["tipo"] for h in n["_hechos"]]
    partes = [{"record": "récord", "cruce": "cruzó un número redondo", "racha": "racha", "inusual": "se movió mucho más de lo habitual"}[t] for t in tipos]
    if not partes:
        partes = ["se movió más de lo habitual" if n["categoria"] == 1 and n["_razon"] is not None and n["_razon"] >= 1.2 else "dato de primera"]
    return ", ".join(partes)


def zocalo(indicadores, series, programa, desde, hasta):
    """La cinta del mercado que corre abajo: cada dato con su valor y cuánto cambió en el período."""
    cinta = []
    for ind in indicadores:
        if ind["id"] not in MERCADO:
            continue
        puntos = [p for p in series.get(ind["id"], []) if p[0] <= hasta]
        if not puntos:
            continue
        actual = puntos[-1]
        base = valor_en(puntos, un_anio_antes(actual[0]) if programa == "anio" else _iso(_fecha(desde) - timedelta(days=1)))
        etiqueta, antes, despues = MERCADO[ind["id"]]
        if ind["id"] == "dolar_oficial":
            etiqueta = corto(ind["nombre"])  # en Uruguay es "Dólar" a secas
        item = {"id": ind["id"], "nombre": etiqueta, "valor": f"{antes}{numero(actual[1], ind.get('decimales', 0) if abs(actual[1]) < 1000 else 0)}{despues}", "cambio": "", "tono": "neutro", "sube": None}
        if base and base[0] != actual[0] and not quieto(ind, base[1], actual[1]):
            m, sube = abs(medida(ind, base[1], actual[1])), actual[1] > base[1]
            relativo = not (en_puntos(ind) or base[1] <= 0 or actual[1] <= 0)
            item.update({"cambio": f"{'+' if sube else '−'}{numero(m, 1 if relativo or es_pct(ind) else 0)}{'%' if relativo else ' pts'}", "sube": sube,
                         "tono": destacados.tono("sube" if sube else "baja", ind.get("mejor"))})
        cinta.append(item)
    return cinta


def pronostico(indicadores, series, hasta, hoy, programa):
    """El cierre del programa, como el clima en la tele: qué inflación se espera y qué datos salen en los próximos días."""
    por_id = {i["id"]: i for i in indicadores}
    partes_t, partes_v = [], []
    esperada = [p for p in series.get("inflacion_esperada", []) if p[0] <= hasta]
    anual = [p for p in series.get("inflacion_interanual", []) if p[0] <= hasta]
    espera = None
    if esperada and "inflacion_esperada" in por_id:
        v = esperada[-1][1]
        rumbo = ""
        if anual:
            hoy_v = anual[-1][1]
            rumbo = "baje" if v < hoy_v - 0.5 else "suba" if v > hoy_v + 0.5 else "siga parecida"
            espera = {"esperada": round(v, 1), "hoy": round(hoy_v, 1), "rumbo": rumbo}
            partes_t.append(f"Para los próximos 12 meses se espera una inflación de {numero(v, 1)}%. Hoy es {numero(hoy_v, 1)}%: se espera que {rumbo}.")
            partes_v.append(f"Se espera que la inflación {'baje a' if rumbo == 'baje' else 'suba a' if rumbo == 'suba' else 'siga cerca de'} {numero(v, 1)} por ciento en un año.")
        else:
            espera = {"esperada": round(v, 1), "hoy": None, "rumbo": ""}
            partes_t.append(f"Para los próximos 12 meses se espera una inflación de {numero(v, 1)}%.")
            partes_v.append(f"Se espera una inflación de {numero(v, 1)} por ciento en un año.")
    # Lo que viene: los próximos datos de primera y segunda, con fecha (los días siguientes al cierre que todavía no pasaron)
    dias = {"semana": 7, "mes": 31}.get(programa, 0)
    desde = max(_fecha(hasta), hoy - timedelta(days=1))
    vienen = []
    for ind in indicadores:
        prox = (ind.get("estado") or {}).get("proximo_dato")
        if dias and prox and desde < _fecha(prox) <= _fecha(hasta) + timedelta(days=dias) and ind.get("_cat"):
            vienen.append({"id": ind["id"], "nombre": corto(ind["nombre"]), "fecha": prox, "dia": DIAS[_fecha(prox).weekday()], "_cat": ind["_cat"],
                           "oficial": bool(ind["estado"].get("proximo_oficial"))})
    vienen.sort(key=lambda x: (x["_cat"], x["fecha"]))
    vienen = sorted(vienen[:4], key=lambda x: x["fecha"])
    for v in vienen:
        del v["_cat"]
    if vienen:
        v = vienen[0]
        partes_v.append(f"{'Esta semana' if programa == 'semana' else 'Este mes'} sale: {v['nombre']}, el {v['dia']} {int(v['fecha'][8:10])}.")
    return {"espera": espera, "texto": " ".join(partes_t), "voz": " ".join(partes_v), "vienen": vienen}


def _cuenta(n, uno, varios):
    """'una buena noticia', 'dos buenas noticias'."""
    return f"{['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco'][n] if n < 6 else n} {uno if n == 1 else varios}"


def edicion(pais, programa, eid, desde, hasta, indicadores, series, fuentes, hoy, calendario=None):
    """Arma una edición completa: apertura, apartados con sus noticias, zócalo, pronóstico, cierre y qué se miró."""
    dias_ventana = {"semana": 7, "mes": 30, "anio": 365}[programa]
    candidatas, normales, sin_dato = [], [], 0
    for ind in indicadores:
        cat = categoria(pais, ind["id"])
        ind["_cat"] = cat
        if not cat or (programa == "anio" and ind["id"] == "inflacion_mensual"):  # del año cuenta la de 12 meses
            continue
        puntos = al_cierre(ind, series.get(ind["id"], []), hasta, hoy, calendario)
        mov = movimiento(ind, puntos, programa, desde, hasta, hoy, calendario)
        if not mov:
            sin_dato += 1
            continue
        n = noticia(ind, puntos, mov, programa, dias_ventana)
        if not n:
            normales.append({"id": ind["id"], "nombre": corto(ind["nombre"]), "motivo": "casi no se movió"})
            continue
        n["categoria"] = cat
        if entra(cat, n["_razon"], n["_hechos"], programa):
            n["_puntaje"] = puntaje(cat, n["_razon"], n["_hechos"])
            candidatas.append(n)
        else:
            normales.append({"id": ind["id"], "nombre": n["nombre"], "motivo": "se movió como suele moverse" if cat == 1 else "no pasó nada fuerte"})
    # De cada familia (las dos inflaciones, los dos dólares…) va la más fuerte; después, el tope
    # Los de primera van siempre adelante (la inflación del mes no puede quedar afuera por un récord de un dato de
    # segunda): los de segunda solo ocupan los lugares que sobran
    candidatas.sort(key=lambda n: (n["categoria"], -n["_puntaje"]))
    elegidas, familias = [], set()
    for n in candidatas:
        f = familia(n["id"])
        if f in familias:
            normales.append({"id": n["id"], "nombre": n["nombre"], "motivo": "ya entró otro dato que cuenta lo mismo"})
        elif len(elegidas) >= TOPE[programa]:
            normales.append({"id": n["id"], "nombre": n["nombre"], "motivo": f"quedó afuera: el tope es de {TOPE[programa]} noticias"})
        else:
            familias.add(f)
            elegidas.append(n)
    entraron = [{"id": n["id"], "nombre": n["nombre"], "motivo": _motivo(n)} for n in elegidas]
    secciones = []
    for sid, titulo, voz, filtro in (
        ("records", "Récords", "Récords.", lambda n: any(h["tipo"] == "record" for h in n["hechos"])),
        ("pais", "El país", "El país.", lambda n: n["id"] not in MERCADO),
        ("mercado", "El mercado", "Mientras tanto, en el mercado.", lambda n: True),
    ):
        de_aca = [n for n in elegidas if filtro(n) and not any(n in s["noticias"] for s in secciones)]
        if de_aca:
            secciones.append({"id": sid, "titulo": titulo, "voz": voz, "noticias": de_aca})
    buenas = sum(n["tono"] == "bueno" for n in elegidas)
    malas = sum(n["tono"] == "malo" for n in elegidas)
    if programa == "semana":
        periodo, abre = rango_txt(desde, hasta), f"La semana {rango_txt(desde, hasta)}."
        despedida = "Hasta el domingo que viene."
    elif programa == "mes":
        periodo, abre = f"{MESES[int(eid[5:7]) - 1]} de {eid[:4]}", f"Lo que salió en {MESES[int(eid[5:7]) - 1]}."
        despedida = "Hasta el mes que viene."
    else:
        periodo, abre = eid, f"El año {eid}."
        despedida = "Hasta el año que viene."
    if not elegidas:
        cuando = {"semana": "Semana tranquila", "mes": "Mes tranquilo", "anio": "Año tranquilo"}[programa]
        balance = f"{cuando}: ningún dato importante se movió más de lo habitual."
    elif buenas and malas:
        balance = f"{_cuenta(buenas, 'buena noticia', 'buenas noticias').capitalize()} y {_cuenta(malas, 'mala', 'malas')}."
    elif buenas:
        balance = f"{_cuenta(buenas, 'buena noticia', 'buenas noticias').capitalize()}."
    elif malas:
        balance = f"{_cuenta(malas, 'mala noticia', 'malas noticias').capitalize()}."
    else:
        balance = f"{_cuenta(len(elegidas), 'noticia', 'noticias').capitalize()} para contar."
    nombres_fuente = []
    for n in elegidas:
        ind = next(i for i in indicadores if i["id"] == n["id"])
        nombre = (fuentes.get(ind.get("fuente_id")) or {}).get("nombre") or n["fuente"]
        if nombre and nombre not in nombres_fuente:
            nombres_fuente.append(nombre)
    for n in elegidas:
        for clave in [k for k in n if k.startswith("_")]:
            del n[clave]
    return {
        "id": eid, "programa": programa, "titulo": NOMBRE[programa], "periodo": periodo, "desde": desde, "hasta": hasta,
        "apertura_voz": f"Noticiero Veleta. {abre}", "balance": balance, "buenas": buenas, "malas": malas, "tranquila": not elegidas,
        "secciones": secciones,
        "zocalo": zocalo(indicadores, series, programa, desde, hasta),
        "pronostico": pronostico(indicadores, series, hasta, hoy, programa),
        "cierre": {"voz": f"Te enteraste por Veleta. {despedida}", "fuentes": nombres_fuente},
        "miro": {"entraron": entraron, "no": normales, "sin_dato": sin_dato},
        "aviso": ("Algunos datos de fin de año todavía no salieron (el PBI del año completo sale en marzo): de cada dato se usa lo último publicado."
                  if programa == "anio" else ""),
    }


def ultimo_momento(pais, indicadores, series, hoy, calendario=None):
    """Las placas de último momento: quedan 48 horas en el cartel del avión. Sale una cuando, hoy o ayer:
    - salió un dato de primera (de los que no son diarios): siempre;
    - salió un dato de segunda con una cifra muy fuera de lo común (se movió 3 veces lo habitual o cruzó un número redondo);
    - un dato del mercado (los diarios de primera) pegó un salto así de un día para el otro."""
    placas = []
    ayer = _iso(hoy - timedelta(days=1))
    for ind in indicadores:
        estado, cat = ind.get("estado") or {}, categoria(pais, ind["id"])
        if not cat or (estado.get("publicado") or "") < ayer:
            continue
        puntos, diaria = series.get(ind["id"], []), ind["frecuencia"] == "diaria"
        if diaria:
            if cat != 1 or len(puntos) < 2 or (hoy - _fecha(puntos[-1][0])).days > 4:
                continue
            mov = {"actual": puntos[-1], "base": puntos[-2], "contra": "ventana", "salio": estado["publicado"], "real": True}
        else:
            mov = movimiento(ind, puntos, "ultimo", estado["publicado"], _iso(hoy), hoy, calendario)
        n = noticia(ind, puntos, mov, "ultimo", 1) if mov else None
        if not n:
            continue
        fuerte = (n["_razon"] or 0) >= SALTO_FUERTE or any(h["tipo"] == "cruce" for h in n["_hechos"])
        if (diaria or cat == 2) and not fuerte:
            continue
        n["categoria"] = cat
        n["_puntaje"] = puntaje(cat, n["_razon"], n["_hechos"])
        placas.append(n)
    placas.sort(key=lambda n: -n["_puntaje"])
    for n in placas:
        n.update({"edicion": f"{n['id']}:{n['salio']}", "vence": _iso(_fecha(n["salio"]) + timedelta(days=2)),
                  "cartel": f"{n['nombre'].upper()}: {n['cifra']}"})
        for clave in [k for k in n if k.startswith("_")]:
            del n[clave]
    return placas


# ---------- La programación ----------

def que_toca(hoy):
    """Las ediciones que tendrían que estar al aire hoy: {programa: (id, desde, hasta)}.
    - La semana: la que terminó el último domingo (de lunes a domingo).
    - El mes: el mes calendario anterior (sale el día 1).
    - El año: sale desde el 15 de enero, cuando ya está publicada la inflación de diciembre."""
    domingo = hoy - timedelta(days=(hoy.weekday() + 1) % 7)
    toca = {"semana": (_iso(domingo), _iso(domingo - timedelta(days=6)), _iso(domingo))}
    fin_mes = hoy.replace(day=1) - timedelta(days=1)
    toca["mes"] = (_iso(fin_mes)[:7], _iso(fin_mes.replace(day=1)), _iso(fin_mes))
    anio = hoy.year - 1 if (hoy.month, hoy.day) >= (1, 15) else hoy.year - 2
    cierre = min(hoy, date(anio + 1, 1, 31))
    toca["anio"] = (str(anio), f"{anio}-01-01", _iso(cierre))
    return toca


def _completa(e):
    return bool(e) and all(k in e for k in ("id", "secciones", "zocalo", "pronostico", "cierre", "miro"))


def armar(pais, indicadores, series, fuentes, hoy, anterior=None, calendario=None, rehacer=False):
    """El archivo del noticiero. De cada programa queda la edición de ahora y la anterior de reserva; una edición ya
    publicada no se vuelve a escribir (salvo `rehacer`). Si armar una edición falla, queda la que estaba."""
    anterior = anterior or {}
    series = {k: [(f, v) for f, v in pts] for k, pts in series.items()}
    indicadores = [dict(i) for i in indicadores if not i.get("oculto") and not i.get("solo_comparacion")]
    salida = {"generado": datetime.now(timezone.utc).isoformat(timespec="minutes")}
    toca = que_toca(hoy)
    for programa, (eid, desde, hasta) in toca.items():
        previo = anterior.get(programa) or {}
        actual, reserva = previo.get("actual"), previo.get("reserva")
        if rehacer or not _completa(actual) or actual["id"] != eid:
            try:
                if programa == "anio":
                    ipc = al_cierre(next(i for i in indicadores if i["id"] == "inflacion_mensual"), series.get("inflacion_mensual", []), hasta, hoy, calendario)
                    if not ipc or ipc[-1][0] < f"{eid}-12-01":
                        raise LookupError(f"todavía no salió la inflación de diciembre de {eid}")
                nueva = edicion(pais, programa, eid, desde, hasta, indicadores, series, fuentes, hoy, calendario)
                if _completa(actual) and actual["id"] != eid:
                    reserva = actual
                actual = nueva
            except Exception as e:  # noqa: BLE001 — sin edición nueva queda la que estaba
                print(f"noticiero ({pais}): {NOMBRE[programa]} {eid} no se armó ({e}); queda la anterior")
        salida[programa] = {"actual": actual, "reserva": reserva}
    que_sigue = int(salida["anio"]["actual"]["id"]) + 1 if salida["anio"]["actual"] else int(toca["anio"][0])
    salida["anio"]["proxima"] = f"La edición {que_sigue} sale a mediados de enero de {que_sigue + 1}, cuando se publique la inflación de diciembre."
    try:
        salida["ultimo"] = ultimo_momento(pais, indicadores, series, hoy, calendario)
    except Exception as e:  # noqa: BLE001
        print(f"noticiero ({pais}): último momento no se armó ({e})")
        salida["ultimo"] = []
    por_id = {i["id"]: corto(i["nombre"]) for i in indicadores}
    salida["lista"] = {
        "primera": [por_id[i] for i in PRIMERA[pais] if i in por_id],
        "segunda": [n for i, n in por_id.items() if categoria(pais, i) == 2],
        "fuera": [por_id[i] for i in FUERA[pais] if i in por_id],
    }
    return salida


def main():
    """A mano, sin salir a internet: rearma el noticiero con lo que ya está publicado en site/data.
    python scripts/noticiero.py [--pais uy] [--rehacer]"""
    pais = sys.argv[sys.argv.index("--pais") + 1] if "--pais" in sys.argv else "ar"
    carpeta = Path(__file__).resolve().parent.parent / "site" / "data" / ("uy" if pais == "uy" else "")
    leer = lambda p, defecto: json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto  # noqa: E731
    resumen = leer(carpeta / "resumen.json", None)
    series = {i["id"]: leer(carpeta / "series" / f"{i['id']}.json", []) for i in resumen["indicadores"]}
    calendario = leer(carpeta / "calendario.json", {}).get("publicaciones")
    archivo = carpeta / "noticiero.json"
    salida = armar(pais, resumen["indicadores"], series, resumen["fuentes"], date.today(), leer(archivo, {}), calendario, "--rehacer" in sys.argv)
    archivo.write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for programa in ("semana", "mes", "anio"):
        e = salida[programa]["actual"]
        print(f"{NOMBRE[programa]:10} {e['id'] if e else '—':10} " + (f"{e['balance']} " + " | ".join(f"[{s['titulo']}] " + "; ".join(n["titular"] for n in s["noticias"]) for s in e["secciones"]) if e else ""))
    print(f"Último momento: {[n['cartel'] for n in salida['ultimo']] or 'nada'}")


if __name__ == "__main__":
    main()
