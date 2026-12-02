# Referencia técnica externa: cinemática de PlegadoX

Fecha de revisión: 02/12/2026  
Repositorio de referencia: https://github.com/warks1/Plegadox  
Revisión observada: `a0796d03` (main)

Este documento traslada criterios de comportamiento y pruebas, NO copia código ni mezcla los dos productos. PlegadoX es una referencia de diseño. Plegar Pro Plus conserva su arquitectura, datos y convenciones propias.

## 1. Dirección del pliegue y cara de montaje

PlegadoX conserva los ángulos firmados en el perfil final. Su geometría usa Y positiva hacia arriba; +90° y -90° producen sentidos opuestos en el perfil. En la presentación local sobre la matriz V, las dos alas suben alrededor de la punta del punzón. Cuando el ala de alimentación es la anterior, refleja la presentación local y cambia el signo de giro local, pero NO cambia el signo programado ni el orden de los pliegues.

La pose completa de Plegar Pro Plus ya hace una corrección nominal equivalente: para un pliegue negativo usa `mountSign=-1` al reflejar los pliegues previos en la cara de montaje y alinea el conjunto con el ala izquierda real de la escena. La prueba `sequence-pose-integrity.test.cjs` protege direcciones y longitudes de L, U, Z y Omega. Esto NO equivale a voltear físicamente la chapa: `physicallyRepositioned=false`.

**Regla de aceptación:** verificar por separado (a) signo del perfil final, (b) sentido local del golpe sobre la V, (c) cara de montaje y (d) transferencia real entre golpes. No arreglar una orientación invirtiendo el ángulo guardado ni permutando B.

## 2. Contacto y apoyos de plegado

En `bend-contact.js`, PlegadoX describe el plegado en V como giro de las dos alas alrededor de la punta del punzón, con apoyo en ambos hombros de la matriz. La profundidad geométrica aproximada depende de `V/2 · tan(|ángulo|/2)` y queda limitada por la profundidad de matriz. El arco de radio es una aproximación de sección; el propio módulo declara que no calcula tensiones, deformación plástica ni recuperación elástica.

**Regla de aceptación:** durante la fase de plegado la chapa no debe atravesar el punzón ni la matriz; las dos alas deben conservar longitudes y apoyarse en los hombros previstos. Un tope trasero no sustituye los apoyos de la V.

## 3. Topes Stop 1 y Support 2

La implementación actual de PlegadoX distingue dos superficies físicas:
- **Stop 1:** el canto de chapa toca la cara frontal vertical del dedo.
- **Support 2:** la cara inferior de la chapa se apoya en la repisa horizontal baja; el canto llega a la contrahuella vertical ascendente que la detiene. Apoyar en la repisa sin llegar a la pared no es apoyo completo.

El dedo se presenta con el cuerpo hacia la derecha y el saliente bajo hacia la izquierda; la chapa llega desde la izquierda. Stop y Support comparten orientación de contorno: no se aplica un segundo espejo al cambiar de tipo. Se comprueba solape vertical de la cara de parada con el espesor, longitud efectiva de repisa, desviación del ala y que la chapa esté delante, no detrás del dedo.

El lado de referencia se decide por pliegue. El modo automático prefiere un extremo libre accesible; si no hay uno único, utiliza el ala más corta. Se permite elegir manualmente lado, segmento y distancia. Un punto interior no se etiqueta como extremo libre ni se da por apoyo seguro.

**Regla de aceptación:** mostrar por separado contacto frontal, asiento horizontal, solape de espesor, accesibilidad del borde y estado de la sección del dedo. No dar verde por coincidir un único punto X/Y.

## 4. Secuencia, retirada y recolocación

PlegadoX separa el ciclo en posicionamiento, aproximación, sujeción, plegado, retorno y reposicionamiento. El tope permanece apoyado hasta sujeción y sólo se retira si el análisis detecta una interferencia posterior al apoyo inicial correcto. Si el apoyo inicial es incorrecto, no se debe ocultar el error retirando el dedo.

La referencia X del tope se fija a partir de la geometría antes de deformar la chapa y se mantiene durante el golpe. La reubicación X corresponde al siguiente B, no al índice de paso. El escaneo de topes toma muestras densas de las fases breves de retirada y traslado; los resultados se etiquetan como sección 2D no certificada.

**Regla de aceptación:** cada golpe debe ser una sola aproximación/sujeción/plegado/retorno; el punzón permanece levantado al cambiar X; el tope sólo retrocede por causa geométrica demostrada y vuelve a la referencia siguiente. La chapa no debe teletransportarse ni cambiar de cara sin una maniobra explícita.

## 5. Qué NO demuestra PlegadoX

La revisión también confirma límites que Plegar Pro Plus debe conservar:
- El propio catálogo/perfil del dedo V85 se declara esquemático y sin CAD de fabricante cotejado.
- La geometría de máquina y los montajes requieren confirmación; los diagnósticos de tope son de sección 2D.
- Las trayectorias se muestrean; una muestra limpia no certifica el recorrido continuo entre muestras.
- La proyección 3D de retirada/giro es orientativa, no una trayectoria CNC ni una simulación de agarre humano.
- Los perfiles de útiles y radios no equivalen automáticamente a CAD OEM, validación de material ni aprobación de máquina.

## 6. Qué ya tiene Plegar Pro Plus y qué falta respecto a la referencia

**Ya está implementado y protegido por pruebas:**
- `forming2d.js` modela el golpe sobre la V con las dos alas elevándose y apoyo nominal en ambos hombros; el signo negativo exige volteo previo sin cambiar el sentido local del golpe.
- `machine-v85.js` orienta el cuerpo del dedo hacia atrás (X+) y la repisa baja hacia la chapa (X−), distingue Stop frontal de Support con repisa + contrahuella.
- `interference2d.js` comprueba en sección que Support asiente medio espesor sobre una longitud mínima de repisa y llegue a la pared frontal. Distingue apoyo de repisa sin contacto con la pared.
- `sequence-pose.js` conserva el perfil completo, los ángulos firmados, las longitudes rígidas y el orden Omega 1-2-4-3.

**Diferencias y trabajo pendiente:**
- Plegar Pro Plus configura Stop/Support por pliegue y puede asignar X por B, pero no se ha demostrado una selección automática equivalente de lado/ala de alimentación, extremo libre y segmento de referencia por cada B como la de PlegadoX.
- El cambio X del tope y la presentación nominal no calculan agarre, trayectoria física, volteo, recolocación ni nuevos apoyos.
- El visor 3D cambia a una pieza firmada aislada para el plano negativo; no presenta una transferencia continua con punzón, matriz, mesa y dedos.
- La V85 de Plegar Pro Plus es una sección de trabajo reconstruida a partir de cotas declaradas; faltan geometrías y cotas de montaje para considerarla CAD completo.
- El asiento 2D no es huella axial Z, reparto de carga, ni colisión volumétrica 3D. Deben seguir siendo resultados separados.

## 7. Pruebas de referencia que conviene reproducir

- Signo y dirección de alas en L, U, Z y Omega en cada paso y progreso.
- Integridad de longitud de todos los tramos no adyacentes al pliegue activo.
- Orden Omega 1-2-4-3, con tercer golpe B4 negativo en el ejemplo de Plegar Pro Plus.
- Stop 1 frontal y Support 2 sobre repisa + contrahuella; chapa delante del dedo.
- Selección de lado/ala por pliegue, extremo libre y referencia manual.
- Tope fijo durante plegado, retroceso sólo si hace falta y X asociada al B siguiente.
- Ausencia de falsos verdes cuando el asiento, el espesor o la accesibilidad no están comprobados.
- Separar explícitamente 2D, 3D volumétrico, ejes reales y CNC.

## Fuentes de código examinadas

PlegadoX:
- `engine.js`: perfil firmado, referencia de tope por pliegue, etapas y presentación entre golpes.
- `bend-contact.js`: contacto simétrico de chapa con la V.
- `machine-config.js`: contorno y superficies Stop/Support.
- `backgauge-placement.js`: orientación, cara de contacto, asiento y posición del dedo.
- `technical-section.js`: planificación de retirada y traslado.
- `gauge-sequence-review.js`: muestreo de cada operación.
- Pruebas: `tests/backgauge-full-orientation.test.mjs`, `tests/support-orientation-smoke.mjs`, `tests/gauge-support-shelf-interference.test.mjs`, `tests/gauge-sequence-review.test.mjs`, `tests/backgauge-placement.test.mjs`.

Plegar Pro Plus:
- `sequence-pose.js`, `fold-kinematics.js`, `piece3d-view.js`, `signed-fold-3d.js`, `machine-v85.js`.
- Pruebas: `tests/sequence-pose-integrity.test.cjs`, `tests/backgauge-contact.test.cjs`, `tests/backgauge-assessment.test.cjs`, `tests/negative-fold-ui-safety.test.cjs`.

CI de PlegadoX observado para `a0796d03`: pruebas geométricas y regresión superadas; el workflow de compilación USB también superado. El workflow de publicación del instalador Windows falló, cuestión distinta de esta revisión cinemática.
