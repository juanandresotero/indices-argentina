"""Chequeos del sitio antes de publicar: que el instalador de versiones (sw.js) y el código de la app se puedan leer,
y que la lista de archivos que el teléfono guarda exista entera.

Por qué existe: un sw.js con un error de sintaxis no avisa nada, pero ningún teléfono puede instalar la versión nueva
y todos quedan clavados en la anterior (pasó de la v69 a la v74)."""
import re
import shutil
import subprocess
import unittest
from pathlib import Path

SITIO = Path(__file__).resolve().parent.parent / "site"
NODE = shutil.which("node")


class Sitio(unittest.TestCase):
    @unittest.skipUnless(NODE, "hace falta node para leer el código")
    def test_el_codigo_se_puede_leer(self):
        for archivo in [SITIO / "sw.js", *sorted((SITIO / "js").rglob("*.js"))]:
            # sw.js es un script clásico; el resto son módulos (import/export): se chequean como .mjs por la entrada estándar
            modulo = archivo.name != "sw.js"
            orden = [NODE, "--check", "--input-type=module", "-"] if modulo else [NODE, "--check", str(archivo)]
            r = subprocess.run(orden, input=archivo.read_bytes() if modulo else None, capture_output=True)
            self.assertEqual(r.returncode, 0, f"{archivo.name} no se puede leer:\n{r.stderr.decode('utf-8', 'replace')[:600]}")

    def test_lo_que_guarda_el_telefono_existe(self):
        codigo = (SITIO / "sw.js").read_text(encoding="utf-8")
        lista = re.findall(r'"([^"]+)"', re.search(r"const BASE = \[(.*?)\];", codigo, re.S).group(1))
        self.assertEqual(len(lista), len(set(lista)), "hay archivos repetidos en BASE (la instalación falla entera)")
        faltan = [a for a in lista if a != "./" and not (SITIO / a).exists()]
        self.assertEqual(faltan, [], "BASE nombra archivos que no existen (la instalación falla entera)")
        sin_guardar = [str(a.relative_to(SITIO)).replace("\\", "/") for a in (SITIO / "js").rglob("*.js")
                       if str(a.relative_to(SITIO)).replace("\\", "/") not in lista and a.name != "propuestas.js"]
        self.assertEqual(sin_guardar, [], "hay código de la app que no está en BASE (sin señal no andaría)")

    def test_las_dos_versiones_coinciden(self):
        en_sw = re.search(r'VERSION = "en-numeros-(v\d+)"', (SITIO / "sw.js").read_text(encoding="utf-8")).group(1)
        en_app = re.search(r'VERSION = "(v\d+)"', (SITIO / "js" / "util.js").read_text(encoding="utf-8")).group(1)
        self.assertEqual(en_sw, en_app, "la versión de sw.js y la de js/util.js tienen que ser la misma")


class Huella(unittest.TestCase):
    def test_si_cambio_el_codigo_cambio_la_version(self):
        import json
        import sys
        sys.path.insert(0, str(SITIO.parent / "scripts"))
        import version
        anotada = json.loads((SITIO.parent / "tests" / "huella.json").read_text(encoding="utf-8"))
        self.assertEqual(anotada["version"], version.version_actual(),
                         "la versión cambió pero no se anotó: correr  python scripts/version.py")
        self.assertEqual(anotada["huella"], version.huella(),
                         "cambió el código de la app sin subir la versión (los teléfonos no se enterarían): "
                         "correr  python scripts/version.py vNN  con el número siguiente")


if __name__ == "__main__":
    unittest.main()
