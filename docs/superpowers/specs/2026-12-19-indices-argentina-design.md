# Índices Argentina — Diseño

Fecha: 2026-12-19 · Estado: aprobado por el usuario en charla (luego "terminala en automático").

## Objetivo
Página web personal (celu + PC) para seguir la situación de Argentina con ~40 indicadores
en 9 áreas, con historial desde 2016, actualización automática diaria y comparación de
fuentes cuando existen dos. Después se suman otros países.

## Decisiones tomadas
- Uso personal; datos públicos → link no listado, sin login (se puede agregar después).
- Mezcla de indicadores que destaca Milei (M) y contrapeso (C), marcados en la UI.
- Pantalla principal: 6 favoritos + "datos destacados" automáticos (reglas, sin IA).
  Análisis con IA = extra futuro, marcado "opinión de IA", con costo a confirmar.
- Construcción por etapas: Etapa 1 = estructura + favoritos + Precios, Estado, Deuda
  (y todo lo barato de sumar). Etapa 2 = Social, Bolsillo, Actividad completos.
  Etapa 3 = Dinero, Comercio, fuentes no oficiales, análisis IA. Luego otros países.

## Arquitectura
- **Repo GitHub** con:
  - `indicadores.json`: catálogo (id, nombre, área, fuente, origen, transformación,
    frecuencia, rango plausible, qué es "mejor", favorito, M/C, comparar_con).
  - `scripts/` (Python, solo librería estándar): busca → transforma → valida → guarda.
  - `site/`: página estática (HTML + JS + Chart.js) que lee `site/data/*.json`.
  - `.github/workflows/actualizar.yml`: todos los días 8:00 ART corre tests, actualiza
    datos, commitea y publica en **GitHub Pages**.
- Se eligió GitHub Pages en vez de Cloudflare para no requerir otra cuenta; el diseño
  es idéntico (sitio estático). Migrable a Cloudflare si se quiere candado.

## Fuentes
| Fuente | Qué | Tipo |
|---|---|---|
| API Series de Tiempo (datos.gob.ar) | INDEC, Economía, Trabajo, ANSES | oficial |
| API Estadísticas BCRA v4 | inflación, REM, reservas, dólar, tasas, base monetaria | oficial |
| argentinadatos.com | riesgo país, dólar blue | comunitaria (no oficial, marcada) |
| CSV manual | pobreza UCA | oficial UCA, carga manual |

## Flujo de un dato
1. Fetch por fuente. Si falla → se conserva lo guardado, estado = error.
2. Transformaciones: deflactar por IPC (pesos de hoy), suma móvil 12 meses,
   variación %, diferencia/cociente entre series (brecha, saldo).
3. Validación: rango plausible por indicador (fuera de rango → descartado y marcado).
4. Fusión con el historial guardado: nunca se borran fechas; los valores nuevos
   reemplazan (revisiones oficiales).
5. Frescura: si el último dato es más viejo que el umbral de su frecuencia
   (diario 10 d, mensual 100 d, trimestral 280 d, semestral 470 d) → "dato atrasado".
6. Destacados: rachas (≥3 períodos), máximos/mínimos en N años, divergencia de fuentes.

## Errores
- Fallo de la tarea diaria → mail automático de GitHub.
- Página nunca se rompe: siempre muestra el último dato bueno con su fecha.

## Pruebas
- Tests unitarios (unittest) de transformaciones, validación, fusión, frescura, destacados.
- Verificación manual de algunos valores contra la publicación oficial.

## Límites conocidos (v1)
- datos.gob.ar va atrasado varios meses respecto del INDEC/Economía en algunas series
  (p.ej. fiscal): se ve como "dato atrasado". Mejora futura: leer INDEC/Economía directo.
- Deuda pública detallada y pobreza UCA dependen de archivos no automatizables vía API.

## v2 (2026-12-19, tarde) — de página larga a app
Pedido del usuario: estilo app con menú, agua y piedra, gestos, detalle por indicador, pulso del país,
nota por gobierno, zona roja, contradicciones, estadísticas con muestra configurable, botón de país,
glosario tocable, futuro con IA e inversiones.

- **Navegación**: menú inferior flotante (Resumen · Indicadores · Alertas · Análisis · Futuro), rutas por `#/...`.
- **Pulso del país**: promedio de puntajes z (cada indicador guía vs. su propia historia desde 2016, con el signo
  dado vuelta si "mejor" es bajar). Calculado en el navegador.
- **Nota por gobierno** (0-10): cambio en desvíos de cada indicador entre inicio y fin (o hoy), recortado a ±2;
  pesos ajustables por el usuario; desglose visible. Se calcula igual para Macri, Fernández y Milei.
  Decisión: se aceptó hacerla con transparencia total, tras objetar una nota de pesos fijos.
- **Gestos** en tarjetas: derecha = destacar; izquierda = bajar prioridad; mantener apretado = menú
  (prioridad, fijar en resumen, contador al próximo dato, seguir desde hoy, ocultar, copiar con fuente).
  Preferencias en localStorage del dispositivo.
- **Estadísticas cruzadas**: muestra de 2 meses a 10 años; ranking de cambios en desvíos, correlaciones
  ≥ 0,8 (con aviso de que no implican causa), contradicciones evaluadas en la ventana elegida.
- **Futuro**: pronósticos FMI 1-5 años y REM; lectura con IA (scripts/ia.py, Claude Opus 5.5, salida estructurada,
  solo si existe el secreto ANTHROPIC_API_KEY, una vez por día); "para pensar inversiones" con datos y escenarios
  generales — explícitamente NO recomendaciones.
- **Fuentes directas**: INDEC (EMAE, ICA, salarios, EPH), Trabajo (SIPA) y Hacienda completan lo que falta en
  datos.gob.ar. Hacienda (mecon.gob.ar) no responde desde GitHub (EE.UU.): esos meses dependen de datos.gob.ar.
