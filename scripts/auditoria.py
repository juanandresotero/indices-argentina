"""Auditor de fuentes: que se pueda creer en los datos. Corre en cada actualización, después de bajar todo.

Hace cinco controles y deja todo anotado:
1. Contraste de las fuentes NO oficiales contra otra fuente independiente (el blue contra Bluelytics y Ámbito, el
   riesgo país contra Ámbito). Si difieren más de 2%, el dato queda "a confirmar".
2. Dato nuevo raro: si el último dato saltó más de 4 veces lo que suele moverse, queda "a confirmar" (puede ser un
   hecho real, como una devaluación, o un error de la fuente: la app lo avisa en vez de darlo por firme).
3. Correcciones: cuántos datos viejos reescribió cada fuente en esta corrida (una fuente que reescribe su pasado
   seguido es menos confiable). Lo cuenta actualizar.py al fusionar con el historial propio.
4. Cargas a mano: que lo cargado coincida con lo automático (la deuda por acreedor contra la deuda total).
5. Semáforo por fuente con los últimos 90 días: caídas, atrasos, correcciones, saltos raros y contrastes.

Escribe datos/auditoria/<país>.json (el historial de corridas, no se borra salvo lo de más de 90 días) y
site/data[/uy]/auditoria.json (lo que muestra la app). Además marca estado.a_confirmar en cada indicador dudoso."""
import json
import statistics
from datetime import datetime, timedelta, timezone

import fuentes

TOLERANCIA_CONTRASTE = 0.02   # 2%
SALTO_RARO = 4                # desvíos
DIAS_HISTORIAL = 90
CORRIDAS_PARA_JUZGAR = 6      # con menos controles no se juzga a una fuente por sus caídas (unos 3 días)
PRIVADAS_SERIAS = {"uca"}  # no son del Estado, pero tienen método público y trayectoria (sirven de contraste)


# ---------------- 1. Segundas fuentes para lo no oficial ----------------
def _bluelytics_blue():
    d = fuentes.pedir_json("https://api.bluelytics.com.ar/v2/latest")
    return d["last_update"][:10], float(d["blue"]["value_sell"])


def _ambito_blue():
    d = fuentes.pedir_json("https://mercados.ambito.com//dolar/informal/variacion")
    dia, mes, anio = d["fecha"][:10].split("/")
    return f"{anio}-{mes}-{dia}", float(d["venta"].replace(".", "").replace(",", "."))


def _ambito_riesgo():
    d = fuentes.pedir_json("https://mercados.ambito.com//riesgopais/variacion")
    dia, mes, anio = d["fecha"].split("-")
    return f"{anio}-{mes}-{dia}", float(d["ultimo"].replace(".", "").replace(",", "."))


def _brou_dolar():
    """Pizarra del BROU (Banco República), punto medio entre compra y venta, vía uy.dolarapi.com (no es del banco:
    copia su pizarra). Es el banco que más dólares vende al público; el BCU publica el promedio del mercado."""
    d = fuentes.pedir_json("https://uy.dolarapi.com/v1/cotizaciones/usd")
    return d["fechaActualizacion"][:10], (float(d["compra"]) + float(d["venta"])) / 2


CONTRASTES = {  # país → indicador → [(nombre de la otra fuente, cómo pedirla[, tolerancia])]. Por país: el
    # "riesgo_pais" de Uruguay (UBI) no se puede comparar con el de Argentina (EMBI de Ámbito)
    "ar": {"dolar_blue": [("Bluelytics", _bluelytics_blue), ("Ámbito", _ambito_blue)],
           "riesgo_pais": [("Ámbito", _ambito_riesgo)]},
    # El BROU cobra un margen sobre el mercado, pero su punto medio y el promedio del BCU andan a 0,2%: más de 1% es raro
    "uy": {"dolar_oficial": [("BROU (pizarra)", _brou_dolar, 0.01)]},
}

# Segunda serie independiente del mismo dato (en la app, "comparar_con"): no dan igual porque miden distinto, así
# que se controla que la distancia entre las dos no se salga de lo que fue habitual en su historia
SEGUNDAS_SERIES = {
    "ar": {"inflacion_mensual": "inflacion_mensual_caba", "pobreza": "pobreza_uca"},
    "uy": {"egreso_media": "egreso_media_unesco"},
}
PARES_MINIMOS = 8
PARES_RECIENTES = 36       # lo "habitual" se mide con los últimos 36 pares (un salto de hace años no lo agranda para siempre)
DESVIOS_SEPARACION = 2.5   # el mismo rango que se muestra es el que decide


def _valor_en(puntos, fecha, tolerancia_dias=3):
    """El valor propio de esa fecha (o del día hábil más cercano antes, hasta 3 días)."""
    objetivo = datetime.fromisoformat(fecha)
    previos = [(f, v) for f, v in puntos if f <= fecha and (objetivo - datetime.fromisoformat(f)).days <= tolerancia_dias]
    return previos[-1] if previos else None


def contrastar(ind_id, puntos, con_red, pais="ar"):
    """Compara el dato propio contra cada segunda fuente del país. Devuelve la lista de resultados."""
    lista = CONTRASTES.get(pais, {}).get(ind_id)
    if not con_red or not lista or not puntos:
        return []
    salida = []
    for nombre, pedir, *tolerancia in lista:
        try:
            fecha, otro = pedir()
            propio = _valor_en(puntos, fecha) or puntos[-1]
            dif = abs(propio[1] - otro) / otro if otro else None
            salida.append({"fuente": nombre, "fecha": fecha, "propio": propio[1], "otro": otro,
                           "dif_pct": round(dif * 100, 2) if dif is not None else None,
                           "ok": dif is not None and dif <= (tolerancia[0] if tolerancia else TOLERANCIA_CONTRASTE)})
        except Exception as e:  # noqa: BLE001 — si la segunda fuente no responde, se anota y sigue
            salida.append({"fuente": nombre, "error": str(e)[:120], "ok": None})
    return salida


def _numero(v):
    """1.690 / 41,45 (con decimales solo si es chico), como se lee en la app."""
    t = f"{v:,.2f}" if abs(v) < 100 else f"{v:,.0f}"
    return t.replace(",", "_").replace(".", ",").replace("_", ".")


def _signo(v):
    """+1,2 / −0,8 (con coma, como se lee en la app)."""
    return f"{'+' if v >= 0 else '−'}{abs(v):.1f}".replace(".", ",")


def separacion(propia, otra, minimo=PARES_MINIMOS):
    """La distancia (propia − otra, en las unidades del dato) en cada fecha que tienen las dos, y si la última se sale
    de lo habitual: más de DESVIOS_SEPARACION desvíos de las anteriores (las últimas PARES_RECIENTES). None si hay pocas
    fechas. El rango "habitual" que devuelve es el mismo con el que decide."""
    mia = dict(propia)
    pares = [(f, mia[f], v) for f, v in otra if f in mia]
    if len(pares) < minimo:
        return None
    brechas = [p - o for _, p, o in pares]
    antes = brechas[-(PARES_RECIENTES + 1):-1]
    if len(antes) >= 24:  # series largas (mensuales): mediana y desvío mediano, así un par de meses extremos (dic-2023) no agrandan lo "habitual"
        media = statistics.median(antes)
        desvio = 1.4826 * statistics.median(abs(x - media) for x in antes)
    else:  # pocas mediciones (anuales, semestrales): con tan pocas, la mediana da un rango demasiado angosto
        media, desvio = statistics.mean(antes), statistics.pstdev(antes)
    desvio = max(desvio, 0.05 * max(abs(media), 1))  # si siempre dieron casi igual, un piso para no alarmarse por décimas
    f, p, o = pares[-1]
    return {"tipo": "serie", "fecha": f, "propio": round(p, 2), "otro": round(o, 2), "brecha": round(brechas[-1], 2),
            "habitual": [round(media - DESVIOS_SEPARACION * desvio, 2), round(media + DESVIOS_SEPARACION * desvio, 2)], "n": len(pares),
            "ok": abs(brechas[-1] - media) <= DESVIOS_SEPARACION * desvio}


# ---------------- 2. Dato nuevo raro ----------------
def salto_raro(puntos):
    """Si el último cambio es mayor a 4 veces el desvío de los cambios anteriores, devuelve (cambio, típico)."""
    vs = [v for _, v in puntos]
    if len(vs) < 25:
        return None
    cambios = [b - a for a, b in zip(vs, vs[1:])]
    tipico = statistics.pstdev(cambios[:-1])
    if not tipico or abs(cambios[-1]) <= SALTO_RARO * tipico:
        return None
    return cambios[-1], tipico


# ---------------- 4. Cargas a mano contra lo automático ----------------
def en_prueba(corridas, fichas):
    """Un país nuevo (Uruguay) sale de prueba solo cuando el auditor ya pudo juzgar a sus fuentes (suficientes
    controles) y ninguna quedó en rojo. Si después una se pone en rojo, vuelve a prueba."""
    return corridas < CORRIDAS_PARA_JUZGAR or any(f["color"] == "rojo" for f in fichas)


def control_deuda_acreedores(calculadas):
    """La deuda por acreedor (cargada a mano) sumada contra la deuda total (automática), trimestre por trimestre.
    No dan igual por definición (ver la ficha), pero la proporción entre las dos tiene que ser estable."""
    partes = [dict(calculadas.get(i, [])) for i in ("deuda_privados", "deuda_sector_publico", "deuda_organismos")]
    total = dict(calculadas.get("deuda_total", []))
    if not all(partes) or not total:
        return None
    fechas = sorted(set(total) & set(partes[0]) & set(partes[1]) & set(partes[2]))
    if len(fechas) < 4:
        return None
    ratios = [sum(p[f] for p in partes) / total[f] for f in fechas if total[f]]
    mediana, ultimo = statistics.median(ratios[:-1]), ratios[-1]
    ok = abs(ultimo / mediana - 1) <= 0.1
    return {"fecha": fechas[-1], "proporcion": round(ultimo, 3), "habitual": round(mediana, 3), "ok": ok,
            "texto": "La suma por acreedor guarda la proporción habitual con la deuda total." if ok else
            f"La suma por acreedor se apartó de lo habitual contra la deuda total ({ultimo:.2f} contra {mediana:.2f}): revisar la carga a mano."}


# ---------------- 5. Historial y semáforo ----------------
def _ahora():
    return datetime.now(timezone.utc)


def puntos_de_datos(tasa_fallas, fallas, atrasos, revisados, raros, contraste_mal, separados, sin_control, manual_, n_datos=1):
    """La mitad de la calificación que sale de los datos (0 a 5): se parte de 5 y se resta por cada problema visto en
    los controles. Pesa más no coincidir hoy con otra fuente y fallar seguido que corregir algún dato viejo. Lo que
    se cuenta por dato (correcciones, saltos raros, atrasos, separaciones) va en proporción a cuántos datos da la
    fuente: si no, la que más datos publica siempre saldría peor."""
    por_dato = lambda k: k / max(1, n_datos)  # noqa: E731
    puntos = 5.0
    puntos -= min(2.5, tasa_fallas * 8) if tasa_fallas else (0.25 if fallas else 0)
    puntos -= min(1.0, 2 * por_dato(atrasos)) if atrasos else 0
    puntos -= min(1.0, por_dato(revisados) / 5)
    puntos -= min(1.0, 2 * por_dato(raros))
    puntos -= 2.0 if contraste_mal else 0
    puntos -= min(1.0, 3 * por_dato(len(separados))) if separados else 0
    puntos -= 1.0 if sin_control else 0
    puntos -= 0.5 if manual_ else 0
    return max(0.0, round(puntos, 2))


def calificacion(credibilidad, datos, porque_datos):
    """La calificación de una fuente, del 1 al 10: credibilidad (0 a 5, fija y con su porqué, en el catálogo) más
    datos (0 a 5, de los controles). Sin credibilidad cargada, cuenta como 2,5 (ni buena ni mala)."""
    cred = credibilidad or {"puntos": 2.5, "porque": "Sin evaluar todavía."}
    return {"puntaje": max(1, min(10, round(cred["puntos"] + datos))), "credibilidad": cred,
            "datos": {"puntos": datos, "porque": porque_datos}}


def auditar(pais, catalogo, visibles, calculadas, estados, revisiones, con_red, leer_json, escribir_json, raiz, salida):
    """Corre los controles, marca estado.a_confirmar y escribe el historial y el resumen para la app."""
    corrida = {"fecha": _ahora().isoformat(timespec="minutes"), "indicadores": {}}
    contrastes = {}
    for ind in visibles:
        iid, puntos, est = ind["id"], calculadas.get(ind["id"], []), estados[ind["id"]]
        motivos = []
        c = contrastar(iid, puntos, con_red, pais)
        # Si la principal se atrasó y el último dato lo puso una fuente de relevo, compararlo contra esa misma fuente no
        # controla nada: se dice, y no cuenta ni a favor ni en contra
        relevo = (est.get("completado") or {}).get("fuente")
        for x in c:
            if relevo and x.get("fuente") == relevo:
                x.update({"ok": None, "nota": "el último dato es de esta misma fuente (la principal se atrasó): no hay con qué controlarlo"})
        otra = SEGUNDAS_SERIES.get(pais, {}).get(iid)
        sep = separacion(puntos, calculadas.get(otra, [])) if otra else None
        if sep:
            c = c + [{"fuente": next((i["fuente"] for i in catalogo["indicadores"] if i["id"] == otra), otra), "otra": otra, **sep}]
        if c:
            contrastes[iid] = c
            malos = [x for x in c if x["ok"] is False and x.get("tipo") != "serie"]
            if malos:
                motivos.append("No coincide con otra fuente: " + "; ".join(f"{x['fuente']} da {_numero(x['otro'])} (diferencia {_numero(x['dif_pct'])}%)" for x in malos) + ".")
            # Que se separe de otra fuente que mide distinto (otra canasta, otra encuesta) es información, no un error de
            # carga: va a la ficha de la fuente y a "Dos fuentes, un dato", pero no le pone "a confirmar" al dato
        raro = salto_raro(puntos)
        if raro:
            motivos.append(f"El último dato se movió {abs(raro[0]):.3g}, más de {SALTO_RARO} veces lo que suele moverse (±{raro[1]:.3g}). Puede ser un hecho real o un error de la fuente.")
        if motivos:
            est["a_confirmar"] = " ".join(motivos)
        corrida["indicadores"][iid] = {k: v for k, v in {
            "error": bool(est.get("error")), "atrasado": bool(est.get("atrasado")), "revisados": revisiones.get(iid, 0),
            "raro": bool(raro), "contraste": None if not c else all(x["ok"] is not False for x in c)}.items() if v}
    manual = control_deuda_acreedores(calculadas) if pais == "ar" else None
    if manual and not manual["ok"]:
        for iid in ("deuda_privados", "deuda_sector_publico", "deuda_organismos"):
            if iid in estados:
                estados[iid]["a_confirmar"] = manual["texto"]
                corrida["indicadores"].setdefault(iid, {})["manual"] = True

    # Historial: se agrega la corrida y se borra lo de más de 90 días
    ruta_hist = raiz / "datos" / "auditoria" / f"{pais}.json"
    historial = leer_json(ruta_hist, {"corridas": []})
    limite = (_ahora() - timedelta(days=DIAS_HISTORIAL)).isoformat(timespec="minutes")
    historial["corridas"] = [c for c in historial["corridas"] if c["fecha"] >= limite] + ([corrida] if con_red else [])
    if con_red:
        escribir_json(ruta_hist, historial)

    # Semáforo por fuente
    por_fuente = {}
    for ind in visibles:
        por_fuente.setdefault(ind.get("fuente_id") or "otra", []).append(ind)
    corridas = historial["corridas"] or [corrida]
    fichas = []
    for fid, inds in por_fuente.items():
        ids = [i["id"] for i in inds]
        n = len(corridas)
        cuenta = lambda clave: sum(1 for c in corridas for i in ids if c["indicadores"].get(i, {}).get(clave))  # noqa: E731
        fallas, atrasos, revisados, raros = cuenta("error"), cuenta("atrasado"), sum(c["indicadores"].get(i, {}).get("revisados", 0) for c in corridas for i in ids), cuenta("raro")
        contraste_mal = [i for i in ids if contrastes.get(i) and any(x["ok"] is False and x.get("tipo") != "serie" for x in contrastes[i])]
        separados = [i for i in ids if contrastes.get(i) and any(x["ok"] is False and x.get("tipo") == "serie" for x in contrastes[i])]
        no_oficial = any(i.get("fuente_no_oficial") for i in inds)
        manual_ = any(i["origen"]["tipo"] == "csv" for i in inds)
        motivos = []
        # Con pocos controles todavía no se juzga a una fuente por sus caídas (una caída puede ser de la red)
        tasa_fallas = fallas / (n * len(ids)) if n >= CORRIDAS_PARA_JUZGAR else 0
        if tasa_fallas > 0.3:
            motivos.append(f"Falló en {tasa_fallas:.0%} de los pedidos de los últimos {DIAS_HISTORIAL} días.")
        elif fallas:
            motivos.append(f"Falló {fallas} {'vez' if fallas == 1 else 'veces'} en {DIAS_HISTORIAL} días (después respondió).")
        if atrasos:
            motivos.append("Tuvo datos atrasados.")
        if revisados:
            motivos.append(f"Corrigió {revisados} datos viejos.")
        if raros:
            motivos.append(f"Hubo {raros} saltos raros para confirmar.")
        if contraste_mal:
            motivos.append("Hoy no coincide con otra fuente independiente.")
        if separados:
            motivos.append("Se separó de otra fuente que mide lo mismo más de lo que suele separarse.")
        controlada = any(contrastes.get(i) and all(x["ok"] for x in contrastes[i]) for i in ids)
        if no_oficial:
            motivos.append("No es oficial: hoy coincide con otra fuente independiente." if controlada else "No es oficial y hoy no se pudo controlar contra otra fuente.")
        if manual_:
            a_mano = [i["nombre"] for i in inds if i["origen"]["tipo"] == "csv"]
            motivos.append(f"Se carga{'n' if len(a_mano) > 1 else ''} a mano desde informes ({', '.join(a_mano)}): puede haber errores de copia o atraso.")
        color = "rojo" if tasa_fallas > 0.3 or contraste_mal else "amarillo" if motivos else "verde"
        f0 = catalogo.get("fuentes", {}).get(fid, {})
        datos = puntos_de_datos(tasa_fallas, fallas, atrasos / max(1, n), revisados, raros, contraste_mal, separados, no_oficial and not controlada, manual_, len(ids))
        fichas.append({"id": fid, "nombre": f0.get("nombre", fid), "nota": f0.get("nota", ""), "sitio": f0.get("sitio"), "color": color,
                       "oficial": not no_oficial and fid not in PRIVADAS_SERIAS, "privada": fid in PRIVADAS_SERIAS, "manual": manual_, "indicadores": ids, "corridas": n,
                       "fallas": fallas, "atrasos": atrasos, "revisados": revisados, "raros": raros,
                       "contrastes": {i: contrastes[i] for i in ids if i in contrastes},
                       "motivos": motivos or ["Sin problemas en los controles."],
                       **calificacion(f0.get("credibilidad"), datos, "Sale de los controles de los últimos 90 días (lo que vio el control, abajo)."),
                       "alternativa_de": [i["id"] for i in visibles if fid in (i.get("fuente_alternativa") or {}).get("fuentes", [])]})
    # Las fuentes que la app usa solo para tapar un período sin datos confiables (la inflación de 2007-2015): no se
    # consultan en cada corrida, así que sus datos se califican con la prueba que se les hizo una vez (datos_fijos)
    for fid, f0 in catalogo.get("fuentes", {}).items():
        if f0.get("alternativa") and fid not in por_fuente:
            usada = [i["id"] for i in visibles if fid in (i.get("fuente_alternativa") or {}).get("fuentes", [])]
            fijo = f0.get("datos_fijos") or {}
            cal = calificacion(f0.get("credibilidad"), fijo.get("puntos", 2.5), fijo.get("porque", ""))
            fichas.append({"id": fid, "nombre": f0.get("nombre", fid), "nota": f0.get("nota", ""), "sitio": f0.get("sitio"), "oficial": True, "privada": False, "manual": False,
                           "alternativa": True, "indicadores": [], "alternativa_de": usada, "contrastes": {},
                           "color": "verde" if cal["puntaje"] >= 8 else "amarillo" if cal["puntaje"] >= 5 else "rojo",
                           "motivos": ["Se usa solo para tapar un período sin datos confiables (no se consulta todos los días)."], **cal})
    orden = {"rojo": 0, "amarillo": 1, "verde": 2}
    n_corridas = len(historial["corridas"])
    fichas.sort(key=lambda f: (orden[f["color"]], f["nombre"]))
    escribir_json(salida / "auditoria.json", {
        "generado": _ahora().isoformat(timespec="minutes"), "dias": DIAS_HISTORIAL, "corridas": n_corridas,
        "en_prueba": en_prueba(n_corridas, fichas), "fuentes": fichas, "manual": manual,
        "a_confirmar": {i: e["a_confirmar"] for i, e in estados.items() if e.get("a_confirmar")}})
    return fichas
