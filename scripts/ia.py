"""Lectura con IA: Claude lee todos los datos de la app y escribe un análisis en criollo.

Solo corre si existe la variable ANTHROPIC_API_KEY (secreto del repositorio en GitHub).
Una vez por día como máximo (si ya hay una lectura de hoy, no gasta de nuevo).
Costo estimado: unos pocos dólares por mes.

Uso: python scripts/ia.py
"""
import json
import os
import sys
from datetime import date, datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "site" / "data"
MODELO = "claude-opus-5-5"

INSTRUCCIONES = """Sos un analista económico independiente. Escribís para una persona argentina que NO es economista:
lenguaje simple, criollo, sin jerga (si usás un término técnico, explicalo en la misma frase).

Vas a recibir los datos de un tablero personal sobre Argentina: indicadores con su último valor, el de hace un año y su
evolución reciente; frases destacadas calculadas automáticamente; contradicciones entre indicadores; señales del radar;
y pronósticos del FMI y de los economistas que encuesta el Banco Central.

Reglas:
- Neutralidad política: no favorezcas ni perjudiques a ningún gobierno. Mostrá lo que mejora Y lo que empeora.
- Basate SOLO en los datos recibidos. Si algo no se puede saber con esos datos, decilo. No inventes cifras.
- Cuando cites un número, decí de qué indicador y de qué fecha es.
- Distinguí claramente dato, pronóstico de terceros y tu interpretación. Marcá tu nivel de seguridad cuando interpretes.
- Cruzá datos: lo valioso es lo que sale de mirar varios indicadores juntos (por ejemplo, actividad vs. empleo vs. salarios).
- Sobre el futuro (1 a 5 años): describí escenarios posibles y qué señales indicarían cada uno. No hagas promesas.
- Sobre inversiones: NO des recomendaciones de inversión ni digas qué comprar o vender. Podés explicar qué tipo de
  escenario favorece a qué tipo de instrumento en general, aclarando que no es una recomendación.
- Párrafos cortos (2 a 4 oraciones). Nada de listas dentro de los párrafos.

Devolvé estas secciones, en este orden:
1. "Qué está pasando" (panorama general en 2 o 3 párrafos)
2. "Lo que mejora"
3. "Lo que preocupa"
4. "Datos que no cierran" (contradicciones y cosas que hay que mirar con cuidado)
5. "Qué podría venir (1 a 5 años)"
6. "Señales a mirar en los próximos meses"
7. "Contexto para quien piensa en invertir (no es recomendación)"
"""

ESQUEMA = {
    "type": "object",
    "properties": {
        "secciones": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "titulo": {"type": "string"},
                    "parrafos": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["titulo", "parrafos"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["secciones"],
    "additionalProperties": False,
}


def leer(nombre):
    ruta = DATOS / nombre
    return json.loads(ruta.read_text(encoding="utf-8")) if ruta.exists() else None


def resumen_para_ia():
    """Arma un resumen compacto de todo lo que sabe la app (para no gastar de más)."""
    r = leer("resumen.json")
    indicadores = []
    for ind in r["indicadores"]:
        serie = leer(f"series/{ind['id']}.json") or []
        if ind["frecuencia"] == "diaria":  # un dato por mes alcanza para leer la tendencia
            por_mes = {}
            for f, v in serie:
                por_mes[f[:7]] = v
            serie = [[m, v] for m, v in sorted(por_mes.items())]
        e = ind["estado"]
        indicadores.append({
            "id": ind["id"], "nombre": ind["nombre"], "unidad": ind["unidad"], "frecuencia": ind["frecuencia"],
            "mejor_si": ind.get("mejor"), "fuente": ind["fuente"], "lo_destaca": ind.get("lo_destaca"),
            "ultimo": [e["ultima_fecha"], e["ultimo_valor"]], "hace_un_anio": e.get("hace_un_anio"),
            "atrasado": e["atrasado"], "ultimos_24": serie[-24:],
            "que_no_mide": ind.get("que_no_mide"),
        })
    radar = leer("radar.json") or {}
    paises = leer("paises.json") or {}
    pronosticos = {
        ind["id"]: {"nombre": ind["nombre"], "unidad": ind["unidad"], "argentina": ind["series"].get("ARG", [])[-9:]}
        for ind in paises.get("indicadores", []) if ind["fuente"].startswith("FMI")
    }
    return {
        "fecha_de_hoy": date.today().isoformat(),
        "indicadores": indicadores,
        "destacados": [d["texto"] for d in r.get("destacados", [])],
        "contradicciones": r.get("contradicciones", []),
        "radar": [a["texto"] for a in radar.get("avisos", [])],
        "pronosticos_fmi_argentina": {"edicion": paises.get("edicion_fmi"), "nota": "cada punto: [año, valor, es_pronostico]", "datos": pronosticos},
    }


def main():
    if not os.environ.get("ANTHROPIC_API_KEY"):
        print("ia: sin clave ANTHROPIC_API_KEY, no se genera la lectura")
        return 0
    anterior = leer("ia.json")
    if anterior and anterior.get("generado", "")[:10] == date.today().isoformat() and "--forzar" not in sys.argv:
        print("ia: ya hay lectura de hoy")
        return 0

    import anthropic  # solo hace falta si hay clave

    cliente = anthropic.Anthropic()
    datos = json.dumps(resumen_para_ia(), ensure_ascii=False, separators=(",", ":"))
    try:
        respuesta = cliente.beta.messages.create(
            model=MODELO,
            max_tokens=16000,
            system=INSTRUCCIONES,
            messages=[{"role": "user", "content": f"Datos del tablero (JSON):\n{datos}"}],
            output_config={"effort": "high", "format": {"type": "json_schema", "schema": ESQUEMA}},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError:
        print("ia: la clave no es válida")
        return 0
    except anthropic.RateLimitError:
        print("ia: límite de uso alcanzado, se reintenta mañana")
        return 0
    except anthropic.APIStatusError as e:
        print(f"ia: error de la API ({e.status_code}): {e.message}")
        return 0
    except anthropic.APIConnectionError:
        print("ia: no se pudo conectar")
        return 0

    if respuesta.stop_reason == "refusal":
        print("ia: el modelo no quiso responder; queda la lectura anterior")
        return 0
    if respuesta.stop_reason == "max_tokens":
        print("ia: la respuesta quedó cortada; queda la lectura anterior")
        return 0
    texto = next(b.text for b in respuesta.content if b.type == "text")
    contenido = json.loads(texto)
    salida = {
        "generado": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        "modelo": respuesta.model,
        "secciones": contenido["secciones"],
        "tokens": {"entrada": respuesta.usage.input_tokens, "salida": respuesta.usage.output_tokens},
    }
    (DATOS / "ia.json").write_text(json.dumps(salida, ensure_ascii=False), encoding="utf-8")
    print(f"ia: lectura generada ({respuesta.usage.input_tokens} tokens de entrada, {respuesta.usage.output_tokens} de salida)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
