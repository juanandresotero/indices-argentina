"""Corre las pruebas de las cuentas de Futuro (site/js/analitica.js) con node."""
import subprocess
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


class Analitica(unittest.TestCase):
    def test_cuentas_de_futuro(self):
        r = subprocess.run(["node", str(RAIZ / "tests" / "analitica.prueba.mjs")], capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(r.returncode, 0, r.stderr or r.stdout)


if __name__ == "__main__":
    unittest.main()
