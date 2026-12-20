"""Sube la versión de la app y anota su huella. Uso: python scripts/version.py v78

La app se guarda en el teléfono y se usa sin preguntar: si se publica código cambiado SIN subir la versión, los teléfonos
se quedan con lo viejo para siempre, sin aviso. tests/test_sitio.py compara la huella de los archivos que guarda el
teléfono con la anotada acá: si cambiaron y la versión no, la prueba falla.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SITIO = RAIZ / "site"
ANOTADA = RAIZ / "tests" / "huella.json"


def archivos_guardados():
    codigo = (SITIO / "sw.js").read_text(encoding="utf-8")
    return [a for a in re.findall(r'"([^"]+)"', re.search(r"const BASE = \[(.*?)\];", codigo, re.S).group(1)) if a != "./"]


def huella():
    """Huella de todo lo que guarda el teléfono (sin las líneas de versión, que cambian justamente al subirla)."""
    h = hashlib.sha256()
    for nombre in sorted(archivos_guardados()) + ["sw.js"]:
        contenido = (SITIO / nombre).read_bytes()
        if nombre in ("sw.js", "js/util.js"):
            contenido = re.sub(rb'VERSION = "[^"]*"', b"", contenido)
        h.update(nombre.encode() + b"\0" + contenido.replace(b"\r\n", b"\n") + b"\0")
    return h.hexdigest()


def version_actual():
    return re.search(r'VERSION = "(v\d+)"', (SITIO / "js" / "util.js").read_text(encoding="utf-8")).group(1)


if __name__ == "__main__":
    nueva = sys.argv[1] if len(sys.argv) > 1 else None
    if nueva:
        assert re.fullmatch(r"v\d+", nueva), "la versión es tipo v78"
        for archivo, viejo, nuevo in [("js/util.js", r'VERSION = "v\d+"', f'VERSION = "{nueva}"'),
                                      ("sw.js", r'VERSION = "en-numeros-v\d+"', f'VERSION = "en-numeros-{nueva}"')]:
            ruta = SITIO / archivo
            texto = ruta.read_text(encoding="utf-8")
            assert len(re.findall(viejo, texto)) == 1, f"no encontré la versión en {archivo}"
            ruta.write_text(re.sub(viejo, nuevo, texto), encoding="utf-8", newline="\n")
    ANOTADA.write_text(json.dumps({"version": version_actual(), "huella": huella()}, indent=1) + "\n", encoding="utf-8")
    print(f"versión {version_actual()} anotada")
