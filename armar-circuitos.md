# Armar circuitos

Idea para que el usuario arme el circuito en el tablero, en lugar de ver solo los circuitos ya hechos.

Las decisiones las toma el usuario: tipo de interruptor, cantidad de luminarias, y si una conexión sigue hacia otro circuito. Los casos de este documento son ejemplos, no un armado fijo.

El tablero empieza con el cuadro eléctrico. La llave térmica queda puesta de base. Después se coloca un interruptor, se elige el tipo y el sistema indica cuántas luminarias van conectadas. Con eso se arma el circuito: piezas, cables y bornes.

Hay una opción aparte, **Arma tu circuito hogar**, para unir varios espacios de la casa en el mismo tablero. Un circuito puede seguir desde una luminaria hacia otro interruptor y otro ambiente.

## Qué ya existe

- Cuadro eléctrico con llave térmica bipolar.
- La llave se puede abrir o cerrar. Cerrada entrega línea y neutro, 220 V~ a 60 Hz, sin tierra.
- Circuitos de ejemplo: simple, conmutación y dobles.
- Al prender o apagar se ve qué cable tiene tensión y por dónde circula la corriente.

Esos tres circuitos sirven de modelo para el armado.

## Flujo

1. Partir de la llave térmica.
   La llave térmica queda puesta de base, dentro del cuadro. Se puede apagar o prender en cualquier momento. Cerrada entrega línea y neutro. Abierta deja sin alimentación todo lo que sigue.

2. Colocar un interruptor.
   El usuario decide dónde va y qué tipo es.

3. Elegir el tipo de interruptor y la cantidad de luminarias.
   El usuario decide el tipo y cuántas luminarias conecta. El sistema muestra esa cantidad y arma el circuito con ella.

4. Armar el circuito.
   Se colocan las luminarias y se trazan los cables según el tipo elegido.

5. Probar.
   Se acciona el interruptor y la llave térmica, y se ve el enlace de los cables.

## Tipos de interruptor y luminarias

| Tipo | Qué se coloca | Luminarias conectadas | Cómo queda el circuito |
| --- | --- | --- | --- |
| Simple | Un interruptor simple | 1 o más, según lo que se arme | Neutro a X2. Línea a L. Común de C1 a X1. Si hay varias luminarias, el retorno y el neutro se puentean de una a otra. |
| Conmutación | Dos conmutadores, porque las mismas lámparas se mandan desde dos puntos | 1 o más, según lo que se arme | Neutro a X2. Línea al común C del primer conmutador. Viajero 1 entre bornes 1. Viajero 2 entre bornes 2. Retorno del común C del segundo conmutador a X1. Si hay varias, prenden juntas. |
| Doble | Un interruptor doble, con dos teclas | 1 o más en cada tecla | Neutro a X2 y puente de neutro entre luminarias. Línea a L1 y puente de fase de L1 a L2. Retorno 1 de C1 a X1. Retorno 2 de C2 a X1. Cada tecla manda su grupo. |

Al elegir el tipo, el aviso puede decir, por ejemplo:

- Simple: «Este interruptor conecta 1 luminaria.» Si se arman varias: «Este interruptor simple conecta 2 luminarias.»
- Conmutación: «Esta conmutación conecta 1 luminaria y usa 2 conmutadores.» Si se arman varias: «Este conmutado conecta 3 luminarias y usa 2 conmutadores.»
- Doble: «Este interruptor doble conecta 2 luminarias.» Si cada tecla lleva varias: «Esta conexión doble conecta 5 focos en cada tecla.»

## Reglas del armado

- El cuadro es el punto de partida. Sin cuadro no hay alimentación.
- Cada interruptor se elige por tipo antes de cerrar el circuito.
- El tipo de interruptor indica cuántas luminarias quedan conectadas. En el armado del hogar, esa cantidad puede ser varias, y el aviso lo dice al elegirlas.
- El neutro llega a la luminaria. La fase pasa por el interruptor.
- En conmutación, la lámpara prende cuando los dos conmutadores coinciden en el mismo viajero.
- En el doble, cada tecla manda solo su luminaria.
- Con la llave térmica abierta, el circuito queda sin alimentación aunque el interruptor esté cerrado.

## Qué se ve al armar

- Las piezas colocadas: cuadro, interruptor y luminarias.
- Los bornes con su nombre: L, C1, C, 1, 2, L1, L2, C2, X1 y X2, según el tipo.
- Los cables numerados, con su recorrido.
- El estado de cada cable: sin tensión, con tensión o con corriente.

## Arma tu circuito hogar

Esta opción arma la instalación de la casa, no un solo circuito suelto.

La llave térmica queda de base. Desde ahí el usuario va colocando interruptores, elige el tipo y el sistema indica las luminarias. Después, desde el punto de una luminaria, la conexión puede seguir hacia otro circuito.

### Ejemplo: conmutado de 3 luminarias y luego un circuito simple

1. La llave térmica está de base y cerrada.
2. Se arma un conmutado de 3 luminarias. Los dos conmutadores mandan las tres lámparas a la vez: prenden juntas o se apagan juntas.
3. Las tres luminarias quedan unidas entre sí. El retorno del conmutado llega a la primera y sigue a la segunda y a la tercera. El neutro también se puentea de una a otra.
4. Desde la tercera luminaria sale la alimentación hacia otro espacio de la casa.
5. En ese otro espacio se coloca un interruptor simple con 2 luminarias.
6. Ese circuito simple prende y apaga sus 2 luminarias juntas. No depende de que las tres del conmutado estén prendidas: la fase que sigue hacia el otro espacio sale del punto de la luminaria, antes del retorno conmutado.
7. Si el usuario quiere, desde una de esas 2 luminarias puede seguir otra conexión, ahora hacia un interruptor doble.
8. Cada tecla de ese doble manda 5 focos. Una tecla prende y apaga sus 5 focos. La otra tecla prende y apaga los otros 5.

Todo parte de la alimentación de la llave térmica: fase, neutro y los retornos de cada interruptor. La fase llega a cada interruptor. El neutro llega a cada luminaria. El retorno sale del interruptor y alimenta solo las luminarias que ese interruptor, o esa tecla, tiene que prender.

Así se ve el recorrido:

- Llave térmica de base.
- Conmutador 1 y conmutador 2.
- Luminaria 1, luminaria 2 y luminaria 3, mandadas por el conmutado.
- Desde la luminaria 3, línea y neutro hacia el otro espacio.
- Interruptor simple de ese espacio.
- Las 2 luminarias de ese circuito simple.
- Si el usuario lo pide, desde una de esas 2 luminarias sigue la conexión doble.
- Interruptor doble, con sus dos teclas.
- 5 focos en la primera tecla y 5 focos en la segunda.

Al elegir el conmutado, el aviso puede decir: «Este conmutado conecta 3 luminarias y usa 2 conmutadores.»

Al continuar desde la tercera luminaria, el aviso puede decir: «Desde esta luminaria sigue un circuito simple hacia otro espacio. Ese interruptor conecta 2 luminarias.»

Al continuar desde una luminaria del circuito simple, el aviso puede decir: «Desde esta luminaria sigue una conexión doble. Cada tecla conecta 5 focos.»

### Reglas de esta opción

- La llave térmica es la base del hogar y corta todos los circuitos que salen de ella.
- Un conmutado puede mandar varias luminarias juntas. En este ejemplo son 3.
- Desde el punto de una luminaria puede salir la conexión hacia otro circuito.
- El circuito que sigue se arma con su propio interruptor y sus propias luminarias.
- En el ejemplo, el circuito que sigue es simple, tiene 2 luminarias y va a otro espacio de la casa.
- Desde una luminaria del circuito simple, el usuario puede seguir, si lo desea, hacia una conexión doble.
- En esa conexión doble, cada tecla tiene 5 focos.
- Toda la instalación parte de la llave térmica, con fase, neutro y los retornos.
- La continuación lleva fase y neutro al siguiente interruptor. El retorno de ese interruptor es el que prende sus propias luminarias.
- Cada interruptor se prueba por separado, y también se puede abrir la llave térmica para ver que todo queda sin alimentación.

## Uniones y caminos del cableado

La unión sirve para saber la disposición de los caminos por donde puede ir el cableado. La tienen la luminaria, el interruptor y la llave térmica.

### Llave térmica

Desde la llave térmica, **Unir** indica a qué luminarias llega la alimentación. Se escriben **Desde** y **Hasta**. Esa unión marca el comienzo del camino: fase y neutro salen de la llave térmica hacia esas luminarias.

### Luminaria

Desde una luminaria, **Unir** indica por dónde puede seguir el cable. Se escriben **Desde** y **Hasta**. Esa unión marca el camino permitido entre luminarias: el cable puede pasar de una a otra, y desde ese punto puede seguir hacia otro circuito.

La luminaria no manda el encendido. Su unión solo deja dicho el recorrido que el cableado tiene permitido.

### Interruptor simple y doble

Desde un interruptor simple o doble, **Unir** indica qué luminarias quedan en su camino. Se escriben **Desde** y **Hasta**. Esas luminarias son las que ese interruptor, o esa tecla, puede alimentar por el retorno.

### Conmutador

Los conmutadores se nombran de la A a la Z.

Primero se colocan los elementos: la llave térmica, las luminarias y los conmutadores. Con **Unir** se mapea el camino.

Después se selecciona un conmutador. Sale una interfaz que pregunta:

- **Con qué conmutador deseo unir**.
- **Qué luminarias va a conmutar**, con **Desde** y **Hasta**. Ejemplo: desde 2 hasta 4.
- **De qué punto sale cada conmutador**. Ejemplo: sale de la luminaria 1 y sale de la luminaria 4.

El conmutador que se está uniendo sale de la primera salida. El conmutador con el que está conectado sale de la segunda. Las luminarias entre Desde y Hasta quedan en el mismo camino y se prenden o se apagan juntas.

Si una salida queda fuera de ese grupo, como la luminaria 1, se enlaza con la luminaria más cercana del grupo. Por esa luminaria pasan los cables, y ella no entra en el grupo conmutado.

### Vista del camino

En la vista general del flujo de conmutación con paso de cables se ven solo las uniones del camino. En el ejemplo de las luminarias 2, 3 y 4, con salidas 1 y 4, son 6 uniones:

1. Llave térmica con la luminaria 1.
2. Luminaria 1 con la luminaria 2.
3. Luminaria 2 con la luminaria 3.
4. Luminaria 3 con la luminaria 4.
5. Un conmutador con el punto de salida 1.
6. El otro conmutador con el punto de salida 4.

Debajo de esa vista general se ve el cableado. Los conmutadores no tienen acceso directo entre sí, así que el retorno, el viajero 1 y el viajero 2 salen de un conmutador, pasan por todas las luminarias del recorrido y llegan al otro conmutador. El neutro también pasa por esas luminarias.

Ese paso de cable se distingue con un fondo amarillo, como un resaltado, en cada luminaria por donde pasa el cable. La marca dice **PASO DE CABLE**.

## Para una siguiente etapa

- Dejar mover las piezas después de colocarlas.
- Agregar toma de corriente cuando el armado de interruptores y luminarias ya esté claro.
- Permitir que la continuación desde una luminaria sea también un conmutado, además del simple y del doble.
