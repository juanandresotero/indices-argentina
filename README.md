# Argentina en números

Tablero personal para seguir la situación de Argentina con ~30 indicadores (historial desde 2016),
mezclando los que destaca Milei y los que completan la imagen. Se actualiza sola dos veces por día (8:00 y 17:30): 47 indicadores, un radar de ~390 series oficiales, señales cruzadas y comparación con la región.

- `indicadores.json` — catálogo: cada indicador con su fuente, qué mide, qué no mide y links.
- `scripts/` — busca, transforma, valida y publica los datos (Python).
- `datos/crudos/` — copia propia del historial tal como vino de cada fuente (nunca se borra).
- `datos_manuales/` — datos sin servicio automático (pobreza UCA): se cargan a mano.
- `site/` — la página.
- `docs/superpowers/specs/` — documento de diseño.

Correr a mano: `pip install openpyxl && python scripts/actualizar.py`
Pruebas: `python -m unittest discover -s tests`
