# Noticiero Veleta — diseño

Fecha: 2026-12-21. Acordado con Juan en la charla de ese día.

## Qué es

El avión del inicio deja de abrir "El vuelo de la semana" y pasa a ser un canal de noticias de datos, con
programación propia. Reemplaza al vuelo y se queda con sus mejores piezas (nota de salud, dibujos, música,
"hoy y mañana").

| Programa | Sale | Cubre |
|---|---|---|
| La semana | Domingos | De lunes a domingo |
| El mes | Día 1 | Lo que salió en el mes anterior |
| El año | Desde el 15 de enero, cuando ya está la inflación de diciembre | El último año de cada dato |
| Último momento | El día que sale un dato de primera | Ese dato (48 horas en cartel) |

No hay resumen diario. De cada programa se ve solo la última edición; la anterior queda de reserva (escondida)
y la más vieja se borra.

## Criterio editorial (sin IA)

Un dato es noticia si pasa dos filtros:

1. **¿Importa?** Lista fija en `scripts/noticiero.py`: primera, segunda, fuera del noticiero.
2. **¿Pasó algo?** Se movió más de lo que suele moverse, hizo un récord, cruzó un número redondo por primera vez
   en meses, o encadenó una racha. Los de primera entran con un movimiento apenas mayor al habitual; los de
   segunda, solo con algo fuerte.

Tope: 4 noticias (5 en El año). Si no hay ninguna, el programa lo dice ("semana tranquila"). Un apartado sin
noticias no aparece.

Apartados: Récords · El país · El mercado · El pronóstico · Cierre. El mercado nunca se cuenta como causa
("la misma semana…", no "por…"), y nunca se dice qué conviene comprar o vender.

## Formato

Animación dentro de la app (como el vuelo): escenas que avanzan solas, dibujos, gráfico que se dibuja, música,
locutor con la voz del teléfono (gratis, se puede apagar) y el mercado en un zócalo que corre abajo. Dura lo que
haya para contar (30 a 45 segundos; El año, hasta 60).

Cierre: "Te enteraste por Veleta", en grande. Las fuentes van en letra chica, como créditos (los datos del INDEC
tienen licencia Creative Commons con atribución).

Al terminar, "Detrás del noticiero": cada noticia ampliada (qué es, cómo leerlo, ojo con) y qué miró el
noticiero (qué entró y por qué, qué se miró y no entró, y la lista completa).

## Cómo está hecho

- **`scripts/noticiero.py`** (lo corre `actualizar.py` en cada corrida, para cada país): arma las ediciones que
  falten y escribe `site/data[/uy]/noticiero.json`. Todo se calcula "al cierre del período": solo cuentan los
  datos publicados hasta ese día (fecha real si el robot la anotó; si no, la del calendario del INDEC; si no,
  estimada). Funciones puras, con pruebas en `tests/test_noticiero.py`. Si falla, queda el archivo anterior.
- **`site/js/voz.js`**: el locutor (speechSynthesis), con voz en castellano y apagado si el teléfono no tiene.
- **`site/js/pantallas/noticiero.js`**: la programación (`#/noticiero`), el reproductor
  (`#/noticiero/semana|mes|anio|ultimo`) y "Detrás del noticiero" (`#/noticiero/<programa>/detras`).
- **`site/js/pantallas/vuelo.js`**: queda solo el avión (dibujo y cruce del cielo); el cartel anuncia la edición
  nueva o el último momento. `#/vuelo` lleva al noticiero.

## Fuera de alcance (para después)

Video de verdad (.mp4), cuenta de Instagram, mandar las noticias a otros teléfonos.
