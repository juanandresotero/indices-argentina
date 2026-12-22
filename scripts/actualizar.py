"""Actualiza todos los indicadores: busca → guarda historial → transforma → valida → publica.

Uso:  python scripts/actualizar.py            (todo, Argentina)
      python scripts/actualizar.py --sin-red  (recalcula con lo guardado, sin pedir datos)
      python scripts/actualizar.py --pais uy  (Uruguay: su catálogo, su historial y su carpeta de la app)
"""
import json
import os
import sys
import time
from datetime import date, datetime, timezone
from pathlib import Path

import auditoria
import calendario
import calidad
import contradicciones
import destacados
import noticiero
import fuentes
import fuentes_educacion
import fuentes_uy
import paises
import radar
import transformaciones

fuentes.BUSCADORES.update(fuentes_uy.BUSCADORES)  # Uruguay y la seguridad (SNIC) usan los mismos pasos que el resto
fuentes.BUSCADORES.update(fuentes_educacion.BUSCADORES)  # educación de los dos países (UNESCO, INEEd, CGECSE, DiNIEE)

RAIZ = Path(__file__).resolve().parent.parent
# Cada país con app completa: su catálogo, su copia propia del historial (nunca se borra) y su carpeta en la app
PAISES = {
    "ar": {"catalogo": RAIZ / "indicadores.json", "crudos": RAIZ / "datos" / "crudos", "salida": RAIZ / "site" / "data"},
    "uy": {"catalogo": RAIZ / "indicadores_uy.json", "crudos": RAIZ / "datos" / "crudos" / "uy", "salida": RAIZ / "site" / "data" / "uy"},
}
PAIS = "ar"
CRUDOS = PAISES["ar"]["crudos"]
SALIDA = PAISES["ar"]["salida"]
DESDE_CRUDO = "2001-01-01"                   # historia larga (para comparar el mismo mes en distintos años desde 2002)
DESDE_MOSTRAR = "2016-01-01"                 # lo que usa la app en gráficos, pulso y nota
DESDE_HISTORIA = "2002-01-01"


def leer_json(ruta, defecto):
    return json.loads(ruta.read_text(encoding="utf-8")) if ruta.exists() else defecto


def escribir_json(ruta, datos):
    """Se escribe a un archivo aparte y después se reemplaza: si la tarea se corta a mitad, queda el archivo anterior
    entero (un JSON cortado hacía fallar todas las corridas siguientes)."""
    ruta.parent.mkdir(parents=True, exist_ok=True)
    temporal = ruta.with_name(ruta.name + ".tmp")
    temporal.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(temporal, ruta)


def redondear(valor):
    return float(f"{valor:.6g}")


# Datos diarios: cuántos días hábiles sin dato nuevo se toleran antes de marcarlo demorado (el Banco Central publica las
# reservas y el dinero con dos días hábiles de atraso; las cotizaciones salen en el día)
HABILES_DE_DEMORA = {"bcra": 3}
COMPLETADOS = {}  # indicador → {fuente, desde}: los días que completó una fuente de relevo porque la principal se atrasó
REVISIONES = {}  # cuántos datos viejos cambió cada fuente en esta corrida (para el auditor de fuentes)


def contar_revisiones(guardados, nuevos):
    """Datos que ya teníamos y que la fuente ahora entrega distintos (más de 0,1%)."""
    viejos = dict(guardados)
    return sum(1 for f, v in nuevos if f in viejos and abs(v - viejos[f]) > 0.001 * max(abs(viejos[f]), 1e-9))


def actualizar_crudo(ind, con_red):
    """Pide datos nuevos y los fusiona con el historial guardado. Devuelve (puntos, error)."""
    ruta = CRUDOS / f"{ind['id']}.json"
    guardados = [tuple(p) for p in leer_json(ruta, [])]
    if not con_red or ind["origen"]["tipo"] == "derivado":
        return guardados, None
    # Archivos pesados de datos que cambian una vez por mes: se bajan cada tantos días, no en cada corrida
    cada = ind["origen"].get("cada_dias")
    consultas = leer_json(CRUDOS / "_consultas.json", {})
    if cada and guardados and consultas.get(ind["id"]) and (date.today() - date.fromisoformat(consultas[ind["id"]])).days < cada:
        return guardados, None
    error_principal = None
    try:
        buscar = fuentes.BUSCADORES[ind["origen"]["tipo"]]
        if ind["origen"]["tipo"] in ("csv", "rigi"):
            nuevos = buscar(ind["origen"], DESDE_CRUDO, RAIZ)
        else:
            nuevos = buscar(ind["origen"], DESDE_CRUDO)
        if not nuevos and guardados:
            raise RuntimeError("la fuente respondió vacía")
    except Exception as e:  # noqa: BLE001 — una fuente caída no frena al resto
        nuevos, error_principal = [], str(e) or type(e).__name__  # un StopIteration no trae texto: igual es un error
    # Fuente directa más fresca (INDEC, Trabajo, Hacienda): completa y corrige los últimos meses. Se prueba aunque
    # la principal haya fallado: así un corte de datos.gob.ar no deja sin el último dato a quien lo tiene directo.
    frescos = []
    for fresco in ind["origen"].get("frescos", []):
        try:
            traidos = fuentes.FRESCOS[fresco["tipo"]](fresco, DESDE_CRUDO)
            if fresco.get("solo_completar"):  # una fuente de relevo: solo los días que la principal todavía no cargó
                hasta = max([f for f, _ in (nuevos or guardados)] or [""])  # lo último que trajo la principal
                traidos = [(f, v) for f, v in traidos if f > hasta]
                if traidos:
                    COMPLETADOS[ind["id"]] = {"fuente": fresco.get("nombre", fresco["tipo"]), "desde": traidos[0][0]}
            frescos = calidad.fusionar(frescos, traidos)
        except Exception as e:  # noqa: BLE001 — si falla, queda el dato del servicio del gobierno
            print(f"  aviso: la fuente directa de {ind['id']} no respondió ({e})")
    if error_principal and not frescos:
        return guardados, error_principal
    REVISIONES[ind["id"]] = contar_revisiones(guardados, list(nuevos) + list(frescos))
    try:
        if ind["origen"]["tipo"] in ("csv", "rigi"):
            puntos = sorted(nuevos)  # la planilla manual manda: si se corrige un valor, se corrige
        else:
            puntos = calidad.fusionar(calidad.fusionar(guardados, nuevos), frescos)
    except ValueError as e:  # los datos nuevos no se parecen al historial: no se toca, y se avisa
        return guardados, str(e)
    escribir_json(ruta, puntos)
    if cada:
        consultas[ind["id"]] = date.today().isoformat()
        escribir_json(CRUDOS / "_consultas.json", consultas)
    return puntos, None


# Para los récords ("lo más alto desde 2006") se usa la historia larga solo en series que no dependen de lo que medía el
# INDEC intervenido (2007-2015): ni de su índice de precios (todo lo "de hoy" o real), ni de sus encuestas. Las demás
# empiezan en 2016.
HISTORIA_LARGA = {"exportaciones", "importaciones", "saldo_comercial", "empleo_registrado", "asalariados_privados", "empleo_publico",
                  "inflacion_esperada", "brecha", "inflacion_mensual_caba", "pobreza_uca",  # la brecha sale del dólar; CABA y UCA miden por su cuenta
                  # Cuentas nacionales: en junio de 2016 el INDEC rehízo 2004-2015 (las que publica hoy son las corregidas; el
                  # EMAE da las mismas caídas revisadas del PBI: 2009 −6%, 2012 −1%, 2014 −2,6%, donde el INDEC intervenido
                  # había dicho que se creció)
                  "emae", "pbi", "pbi_per_capita", "consumo", "inversion"}


def historia_confiable(ind):
    if PAIS != "ar":  # lo del INDEC intervenido es solo de Argentina
        return True
    if "deflactar" in ind.get("transformaciones", []) or "de hoy" in ind["unidad"] or ind["id"] in ("inflacion_mensual", "inflacion_interanual"):
        return False
    return ind["origen"]["tipo"] in ("bcra", "finanzas", "fmi", "argentinadatos") or ind["id"] in HISTORIA_LARGA


def procesar(ind, crudo, completas):
    """Aplica transformaciones (o combina series) y filtra valores absurdos.
    Devuelve (lo que se muestra desde 2016, la historia completa, descartados recientes)."""
    origen = ind["origen"]
    if origen["tipo"] == "derivado":
        a, b = (completas.get(x, []) for x in origen["de"])
        puntos = transformaciones.combinar(a, b, origen["operacion"])
    else:
        puntos = transformaciones.aplicar(crudo, ind.get("transformaciones"), completas.get("ipc_indice"))
    todos, descartados = calidad.filtrar_rango(puntos, ind["rango"])
    mostrar = [(f, v) for f, v in todos if f >= DESDE_MOSTRAR or ind.get("oculto")]
    return mostrar, todos, [(f, v) for f, v in descartados if f >= DESDE_MOSTRAR]


def historia_mensual(puntos):
    """Un dato por mes (el último de cada mes), desde 2002: para comparar el mismo mes en distintos años."""
    por_mes = {}
    for f, v in puntos:
        if f >= DESDE_HISTORIA:
            por_mes[f[:7]] = (f, v)
    return [[f, redondear(v)] for f, v in sorted(por_mes.values())]


def enlace_crudo(origen):
    """Link directo a los datos tal como los entrega la fuente (para verificar)."""
    tipo = origen["tipo"]
    if tipo == "datos_gob":
        return f"https://apis.datos.gob.ar/series/api/series/?ids={origen['serie']}&format=csv&limit=1000"
    if tipo == "bcra":
        return f"https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/{origen['variable']}"
    if tipo == "argentinadatos":
        return f"https://api.argentinadatos.com/v1/{origen['ruta']}"
    if tipo == "fmi":
        return f"https://api.imf.org/external/sdmx/2.1/data/{origen['flujo']}/{origen['clave']}?startPeriod=2016-01"
    if tipo == "finanzas":
        return fuentes.PAGINA_FINANZAS
    if tipo == "csv":
        return origen["archivo"]  # el sitio lo resuelve contra el repositorio
    if tipo == "rigi":
        return fuentes.ARCHIVO_RIGI
    if tipo == "unesco":
        return f"https://api.uis.unesco.org/api/public/data/indicators?indicator={origen['indicador']}&geoUnit={origen['pais']}&start=2001"
    if tipo == "ineed":
        return f"https://mirador.ineed.edu.uy/indicadores/valoresgrafica/{origen['codigo']}-{origen.get('desagregacion', 99)}.html"
    if tipo == "eph_secundaria":
        return "https://www.indec.gob.ar/indec/web/Institucional-Indec-BasesDeDatos"
    return None


def resumen_estado(ind, puntos, error, descartados, hoy):
    ultimo = puntos[-1] if puntos else None
    hace_un_anio = None
    if ultimo:
        objetivo = f"{int(ultimo[0][:4]) - 1}{ultimo[0][4:]}"
        previos = [p for p in puntos if p[0] <= objetivo]
        hace_un_anio = previos[-1] if previos else None
    return {
        "ultima_fecha": ultimo[0] if ultimo else None,
        "ultimo_valor": redondear(ultimo[1]) if ultimo else None,
        "anterior_valor": redondear(puntos[-2][1]) if len(puntos) > 1 else None,
        "hace_un_anio": [hace_un_anio[0], redondear(hace_un_anio[1])] if hace_un_anio else None,
        "atrasado": calidad.esta_atrasado(ultimo[0] if ultimo else None, ind["frecuencia"], hoy, ind.get("rezago_dias"), ind.get("dato_puntual", False),
                                          habiles=HABILES_DE_DEMORA.get(ind["origen"]["tipo"], 2)),
        "proximo_dato": calidad.proximo_dato(ultimo[0], ind["frecuencia"], ind.get("rezago_dias"), ind.get("dato_puntual", False)) if ultimo else None,
        "error": error,
        "descartados": [[f, redondear(v)] for f, v in descartados][:5],
    }


def actualizar_calendario(hoy):
    """Baja el calendario oficial del INDEC (3 meses). Si no responde, queda el último que se bajó."""
    try:
        publicaciones = calendario.calendario_indec(hoy)
        escribir_json(SALIDA / "calendario.json", {"generado": datetime.now(timezone.utc).isoformat(timespec="minutes"),
                                                   "fuente": "https://www.indec.gob.ar/indec/web/Calendario-Fecha-0", "publicaciones": publicaciones})
        print(f"calendario del INDEC: {len(publicaciones)} publicaciones con datos de la app (del mes pasado a 4 meses adelante)")
        return publicaciones
    except Exception as e:  # noqa: BLE001
        print(f"calendario del INDEC: ERROR ({e}); queda el anterior")
        return leer_json(SALIDA / "calendario.json", {}).get("publicaciones")


def aplicar_calendario(estados, publicaciones, hoy, gracia_dias=3):
    """Con el calendario oficial del INDEC, cada publicación se compara con el período que la app ya tiene:
    - la próxima publicación que trae un período NUEVO es la próxima fecha del dato (con la hora);
    - si el INDEC ya publicó un período nuevo hace más de `gracia_dias` y la app no lo tiene, el dato está demorado
      (la fuente que usa la app todavía no lo cargó). "atrasado" no se apaga nunca desde acá: lo decide su ritmo."""
    hoy_iso = hoy.isoformat()
    for pub in sorted(publicaciones or [], key=lambda x: (x["fecha"], x["hora"])):
        periodo = pub.get("periodo")
        for iid in pub["ids"]:
            est = estados.get(iid)
            if not est or not periodo or (est.get("ultima_fecha") or "") >= periodo:
                continue  # ya tenemos ese período (o no se sabe cuál trae): no es la próxima
            if pub["fecha"] >= hoy_iso and not est.get("proximo_oficial"):
                est.update({"proximo_dato": pub["fecha"], "proximo_hora": pub["hora"], "proximo_oficial": True})
            elif pub["fecha"] < hoy_iso and (hoy - date.fromisoformat(pub["fecha"])).days > gracia_dias:
                est.update({"atrasado": True, "atraso_motivo": f"El INDEC lo publicó el {pub['fecha'][8:]}/{pub['fecha'][5:7]}; la fuente que usa la app todavía no lo cargó."})


def actualizar_extras():
    """Radar y comparación entre países: si fallan, queda lo del día anterior."""
    try:
        lista = json.loads((RAIZ / "radar_series.json").read_text(encoding="utf-8"))
        resultado = radar.correr(lista)
        resultado["generado"] = datetime.now(timezone.utc).isoformat(timespec="minutes")
        escribir_json(SALIDA / "radar.json", resultado)
        print(f"radar: {resultado['revisadas']} series revisadas, {resultado['total_avisos']} señales, {resultado['fallidas']} sin respuesta")
    except Exception as e:  # noqa: BLE001
        print(f"radar: ERROR ({e}); queda el del día anterior")
    try:
        anterior = leer_json(SALIDA / "paises.json", None)
        comparacion = paises.generar(anterior)
        escribir_json(SALIDA / "paises.json", comparacion)
        print(f"países: {len(comparacion['indicadores'])} indicadores, errores: {comparacion['errores'] or 'ninguno'}")
    except Exception as e:  # noqa: BLE001
        print(f"países: ERROR ({e}); queda lo del día anterior")


def elegir_pais(codigo):
    global PAIS, CRUDOS, SALIDA
    PAIS, CRUDOS, SALIDA = codigo, PAISES[codigo]["crudos"], PAISES[codigo]["salida"]


def main(con_red=True, pais="ar"):
    elegir_pais(pais)
    catalogo = json.loads(PAISES[pais]["catalogo"].read_text(encoding="utf-8"))
    hoy = date.today()
    calculadas, completas, estados = {}, {}, {}
    # Primero las series base (el IPC interno primero), después las derivadas.
    orden = sorted(catalogo["indicadores"],
                   key=lambda i: (i["id"] != "ipc_indice", i["origen"]["tipo"] == "derivado"))
    empezo, tiempos = datetime.now(timezone.utc), {}
    for ind in orden:
        reloj = time.monotonic()
        crudo, error = actualizar_crudo(ind, con_red)
        tiempos[ind["id"]] = round(time.monotonic() - reloj, 1)
        try:
            puntos, todos, descartados = procesar(ind, crudo, completas)
        except Exception as e:  # noqa: BLE001
            puntos, todos, descartados, error = [], [], [], f"{error or ''} {e}".strip()
        calculadas[ind["id"]] = puntos
        completas[ind["id"]] = todos
        estados[ind["id"]] = resumen_estado(ind, puntos, error, descartados, hoy)
        if ind["id"] in COMPLETADOS and puntos and puntos[-1][0] >= COMPLETADOS[ind["id"]]["desde"]:
            estados[ind["id"]]["completado"] = COMPLETADOS[ind["id"]]
        if ind["frecuencia"] == "diaria" and estados[ind["id"]]["atrasado"] and puntos:
            n = calidad.habiles_sin_dato(puntos[-1][0], hoy)
            estados[ind["id"]]["atraso_motivo"] = f"La fuente no tiene datos nuevos desde el {puntos[-1][0][8:]}/{puntos[-1][0][5:7]} ({n} días hábiles)."
        marca = "ERROR" if error else ("atrasado" if estados[ind["id"]]["atrasado"] else "ok")
        print(f"{ind['id']:28} {len(puntos):5} puntos  último={estados[ind['id']]['ultima_fecha']}  {marca}  ({tiempos[ind['id']]} s)"
              + (f"  ({error})" if error else ""))

    # Cuándo salió cada dato (para las noticias de la semana): se compara con lo publicado ayer
    de_ayer = {i["id"]: i["estado"] for i in leer_json(SALIDA / "resumen.json", {}).get("indicadores", [])}
    for clave, estado in estados.items():
        estado["publicado"] = calidad.fecha_publicacion(estado["ultima_fecha"], de_ayer.get(clave), hoy)

    # Fechas oficiales del calendario del INDEC: mandan sobre las estimadas (y un dato con fecha anunciada no está atrasado)
    publicaciones = None
    if pais == "ar":
        publicaciones = actualizar_calendario(hoy) if con_red else leer_json(SALIDA / "calendario.json", {}).get("publicaciones")
        aplicar_calendario(estados, publicaciones, hoy)

    visibles = [i for i in catalogo["indicadores"] if not i.get("oculto")]
    # El auditor de fuentes: contrasta lo no oficial, marca datos raros, cuenta correcciones y arma el semáforo
    try:
        fichas = auditoria.auditar(pais, catalogo, visibles, calculadas, estados, REVISIONES, con_red, leer_json, escribir_json, RAIZ, SALIDA)
        print("auditoría: " + ", ".join(f"{f['id']} {f['color']}" for f in fichas))
    except Exception as e:  # noqa: BLE001 — si el auditor falla, los datos se publican igual (y se avisa)
        print(f"auditoría: ERROR ({e})")
    for ind in visibles:
        escribir_json(SALIDA / "series" / f"{ind['id']}.json",
                      [[f, redondear(v)] for f, v in calculadas[ind["id"]]])
        # Historia larga solo si llega más atrás que lo que ya se muestra
        larga = completas[ind["id"]]
        if larga and larga[0][0] < DESDE_MOSTRAR:
            escribir_json(SALIDA / "historia" / f"{ind['id']}.json", historia_mensual(larga))
    publico = [{k: v for k, v in ind.items() if k not in ("origen", "transformaciones", "rango", "extra_archivo")}
               | {"estado": estados[ind["id"]], "datos_crudos": enlace_crudo(ind["origen"]),
                  # antes de esta fecha la historia depende del INDEC intervenido (2007-2015): la app no compara contra eso
                  # (salvo que el indicador diga desde cuándo es confiable: las cuentas fiscales, que no son del INDEC y se
                  # pasan a pesos de hoy con la inflación de la Ciudad en 2015, valen desde diciembre de 2015)
                  "confiable_desde": None if historia_confiable(ind) else ind.get("confiable_desde", DESDE_MOSTRAR),
                  "con_historia": bool(completas[ind["id"]]) and completas[ind["id"]][0][0] < DESDE_MOSTRAR}
               | ({"extra": leer_json(RAIZ / ind["extra_archivo"], None)} if ind.get("extra_archivo") else {})
               for ind in visibles]
    # Donde la historia vieja es confiable se mira entera (para los récords); si no, desde 2016
    series_largas = {i["id"]: (completas[i["id"]] if historia_confiable(i) else calculadas[i["id"]]) for i in visibles}
    errores = [i for i, e in estados.items() if e["error"]]
    sano = con_red and len(errores) <= len(visibles) // 3
    escribir_json(SALIDA / "resumen.json", {
        "generado": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        # Última vez que el robot salió a buscar datos y le fue bien: la app avisa si pasan 2 días sin eso (robot caído)
        "consultado": datetime.now(timezone.utc).isoformat(timespec="minutes") if sano else leer_json(SALIDA / "resumen.json", {}).get("consultado"),
        "areas": catalogo["areas"],
        "favoritos": catalogo["favoritos"],
        "fuentes": catalogo["fuentes"],
        "indicadores": publico,
        "reglas_cruce": catalogo.get("contradicciones", []),
        "contradicciones": contradicciones.evaluar(catalogo.get("contradicciones", []), visibles, calculadas),
        "destacados": destacados.generar(visibles, series_largas, {"pobreza": 3, "inflacion_mensual": 1}),
    })
    # El Noticiero Veleta: arma las ediciones que falten (la semana, el mes, el año) y el último momento
    try:
        programas = noticiero.armar(pais, publico, series_largas, catalogo["fuentes"], hoy, leer_json(SALIDA / "noticiero.json", {}), publicaciones)
        escribir_json(SALIDA / "noticiero.json", programas)
        print("noticiero: " + ", ".join(f"{p} {programas[p]['actual']['id'] if programas[p]['actual'] else 'sin edición'}" for p in ("semana", "mes", "anio"))
              + f"; último momento: {len(programas['ultimo'])}")
    except Exception as e:  # noqa: BLE001 — si el noticiero falla, los datos se publican igual y queda la edición anterior
        print(f"noticiero: ERROR ({e}); queda el anterior")
    if pais == "ar":  # el radar y la comparación entre países salen de Argentina
        # Lista de series vigiladas por el radar, para el buscador de la app
        escribir_json(SALIDA / "catalogo_radar.json", leer_json(RAIZ / "radar_series.json", []))
        if con_red:
            actualizar_extras()
    # El parte del robot (para la pantalla "Cómo anda el robot"): cuándo corrió, cuánto tardó, qué fuentes fallaron y las
    # más lentas. Si una corrida se corta a mitad (por tiempo), este archivo no se escribe y queda el de la anterior:
    # la app lo nota porque la fecha queda vieja.
    if con_red:
        lentos = sorted(tiempos.items(), key=lambda x: -x[1])[:5]
        escribir_json(SALIDA / "robot.json", {
            "empezo": empezo.isoformat(timespec="minutes"), "termino": datetime.now(timezone.utc).isoformat(timespec="minutes"),
            "segundos": round((datetime.now(timezone.utc) - empezo).total_seconds()),
            "errores": {i: estados[i]["error"] for i in errores},
            "lentos": [{"id": i, "segundos": s} for i, s in lentos if s >= 5],
            "completados": {i: e["completado"] for i, e in estados.items() if e.get("completado")}})
    print(f"\nListo. {len(visibles)} indicadores, {len(errores)} con error: {', '.join(errores) or 'ninguno'}")
    # Si fallan muchas fuentes a la vez, que la tarea falle para que llegue el mail de aviso.
    return 1 if len(errores) > len(visibles) // 3 else 0


if __name__ == "__main__":
    pais = sys.argv[sys.argv.index("--pais") + 1] if "--pais" in sys.argv else "ar"
    sys.exit(main(con_red="--sin-red" not in sys.argv, pais=pais))
