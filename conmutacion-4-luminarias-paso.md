# Conmutación de 4 luminarias con un paso de cable

Este caso explica cómo se arma la conmutación cuando hay 4 luminarias, 2 conmutadores y una luminaria que sirve de paso para los cables.

## El problema

Hay 4 luminarias: la 1, la 2, la 3 y la 4.

La conmutación manda juntas las luminarias 2, 3 y 4. Esas tres prenden juntas o se apagan juntas.

La luminaria 1 queda fuera de ese grupo. Por ella pasan los cables, porque la alimentación llega por ahí y los conmutadores no tienen un camino directo entre sí.

Los dos conmutadores se llaman Conmutador A y Conmutador B.

- Un conmutador sale de la luminaria 1.
- El otro conmutador sale de la luminaria 4.
- La luminaria 1 es el paso de cable. Queda unida a la llave térmica y a la luminaria 2, y sigue apagada cuando se conmutan las otras.
- Las luminarias 2, 3 y 4 son el grupo conmutado.

## Piezas

| Pieza | Función en este caso |
| --- | --- |
| Llave térmica | Alimenta la instalación con línea y neutro, 220 V~, sin tierra. Debe estar cerrada para que las luminarias puedan prender. |
| Luminaria 1 | Paso de cable. Recibe la alimentación y deja seguir los cables hacia el grupo. No pertenece al grupo conmutado. |
| Luminaria 2 | Primera luminaria del grupo conmutado. Recibe el paso desde la luminaria 1. |
| Luminaria 3 | Luminaria intermedia del grupo. Queda unida a la 2 y a la 4. |
| Luminaria 4 | Última luminaria del grupo. Desde ella sale el otro conmutador. |
| Conmutador A | Un punto de mando. En este caso sale de la luminaria 1. |
| Conmutador B | El otro punto de mando. En este caso sale de la luminaria 4. |

## Cómo se arma

1. Se coloca la llave térmica, las 4 luminarias y los 2 conmutadores.
2. Con **Unir** se marca el camino permitido del cableado: la llave térmica con la luminaria 1, y las luminarias entre sí.
3. Se selecciona un conmutador.
4. En la interfaz se indica:
   - Con qué conmutador se une.
   - Qué luminarias va a conmutar: **Desde** 2 y **Hasta** 4.
   - De qué punto sale cada conmutador: la luminaria 1 y la luminaria 4.
5. Se aprueba con **Crear unión**.

El conmutador que se está uniendo sale de la primera salida. El otro conmutador sale de la segunda salida.

Como la luminaria 1 queda fuera del grupo, se enlaza con la luminaria más cercana del grupo, que es la 2. Por esa luminaria pasan los cables.

## Las 6 uniones de la vista general

En la vista general de este flujo se ven 6 uniones:

1. Llave térmica con la luminaria 1.
2. Luminaria 1 con la luminaria 2.
3. Luminaria 2 con la luminaria 3.
4. Luminaria 3 con la luminaria 4.
5. Un conmutador con el punto de salida 1.
6. El otro conmutador con el punto de salida 4.

Debajo de esa vista general se ve el cableado.

## Cableado

Los conmutadores no tienen acceso directo entre sí. El retorno, el viajero 1 y el viajero 2 salen de un conmutador, pasan por todas las luminarias del recorrido y llegan al otro conmutador.

El recorrido de esos cables pasa por la luminaria 1, la 2, la 3 y la 4.

El neutro también pasa por esas luminarias.

La línea llega al común C del primer conmutador. El retorno sale del común C del segundo conmutador y llega a X1 de las luminarias del grupo. El neutro llega a X2.

Los bornes del conmutador se ven arriba: 1, C y 2. Los cables salen de esos puntos.

## Paso de cable

La luminaria 1 es el paso de cable. Por ella circulan los cables hacia el grupo, y ella queda fuera del encendido conmutado.

Ese paso se distingue con un fondo amarillo, como un resaltado, en la luminaria por donde pasa el cable. La marca dice **PASO DE CABLE**.

La misma marca puede aparecer en las luminarias del recorrido cuando el cable sigue de una a otra hasta el otro conmutador.

## Encendido

Después de aprobar la conmutación aparece **Cambiar disposición para apagar o encender**.

Ahí se puede cambiar la posición del Conmutador A y del Conmutador B. Cada uno queda en la posición 1 o en la posición 2.

Las luminarias 2, 3 y 4 prenden cuando se cumplen estas condiciones:

- La llave térmica está cerrada.
- La alimentación llega al grupo, pasando por la luminaria 1.
- Los dos conmutadores están en la misma posición.

Si se cambia un conmutador y quedan en posiciones distintas, las luminarias 2, 3 y 4 se apagan.

La luminaria 1 permanece apagada, porque es el paso de cable y no forma parte del grupo conmutado.

## Resumen

| Luminaria | Papel | Al conmutar |
| --- | --- | --- |
| 1 | Paso de cable y punto de salida de un conmutador | Queda apagada |
| 2 | Grupo conmutado | Prende o se apaga junto con la 3 y la 4 |
| 3 | Grupo conmutado | Prende o se apaga junto con la 2 y la 4 |
| 4 | Grupo conmutado y punto de salida del otro conmutador | Prende o se apaga junto con la 2 y la 3 |
