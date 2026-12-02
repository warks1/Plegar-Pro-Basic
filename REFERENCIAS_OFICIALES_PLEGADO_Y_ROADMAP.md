# Referencias oficiales de software de plegado y mejoras de Plegar Pro Basic

Actualizado: 02/12/2026

Este documento recoge funciones publicadas por los fabricantes como referencia funcional. No se copia software, geometría propietaria ni algoritmos internos. Las referencias sirven para orientar pruebas y prioridades; no implican equivalencia, certificación ni compatibilidad CNC de Plegar Pro Basic.

## Referencias consultadas

### Cybelec

- **VisiTouch Offline 2D**: dibujo gráfico 2D, selección de herramientas, programación de piezas, cálculo automático de secuencia, simulación 2D y comprobación de colisiones. La interfaz se plantea similar al control numérico.
  - https://cybelec.ch/es/visitouch-sin-conexion/
- **VisiTouch MX Offline 3D**: importación y desplegado de IGES, STEP, SAT y Parasolid X_T; selección de herramientas automática y manual; secuenciación automática y manual con detección de colisiones; posicionamiento automático y manual de dedos/topes; cálculo automático de retracción; simulación dinámica 3D con detección de colisiones.
  - https://cybelec.ch/es/visitouch-mx-sin-conexion/

### TRUMPF

- **TecZone Bend**: propuesta automática desde datos 2D/3D, generación de programa CN para sus máquinas compatibles, modificación sencilla de secuencia, comprobación de colisiones en tiempo real al cambiar elementos y optimización de preparación de útiles.
  - https://www.trumpf.com/es_ES/productos/software/software-de-programacion/teczone-bend/

### LVD

- **CADMAN-B**: desplegado calculado con la interfaz de plegado y base tecnológica del utillaje real, secuencia automática, selección de herramientas, optimización de preparación y posicionamiento de topes; simulación 3D del proceso completo y detección de colisiones de principio a fin.
  - https://www.lvdgroup.com/es/software/cadman-b

### Bystronic

- **BySoft CAM**: permite calcular y asignar secuencia automática, comprobar la secuencia frente a colisiones, editar el orden manualmente y mostrar el estado de cada pliegue. Su documentación diferencia estados como pendiente de comprobar, viable según comprobación, colisión y colisión aceptada por el usuario.
  - https://bystronic-mediacenter.picturepark.com/v/a7szE377/
  - https://bystronic-mediacenter.picturepark.com/v/uSPrfoiG/

## Comparación funcional orientativa

| Capacidad | Cybelec MX | TRUMPF TecZone | LVD CADMAN-B | Bystronic BySoft CAM | Plegar Pro Basic (estado revisado) |
|---|---|---|---|---|---|
| Secuencia automática y edición manual | Sí | Sí | Sí | Sí | Buscador acotado y orden manual |
| Herramientas automáticas/manuales | Sí | Propuesta automática | Sí | Según configuración | Catálogo paramétrico parcial |
| Posición/retracción de topes | Posición automática/manual y retracción | Comprobación en contexto | Posicionamiento automático | Posiciones en programa | X por pliegue; sin trayectoria física completa |
| Simulación 3D | Sí | Visualización y colisión | Sí | Sí | Vista 3D ilustrativa; sin barrido 3D continuo |
| Comprobación de colisiones | 2D/3D según producto | Tiempo real | Inicio a fin | Comprobación de secuencia | Cribado 2D discreto y secciones nominales |
| Importación 3D y desplegado | IGES/STEP/SAT/X_T | Datos 2D/3D | STEP/IGES | 2D/3D | DXF 2D; importación 3D completa pendiente |
| Base de máquina/utillaje real | Depende de control y configuración | Ecosistema TRUMPF | Tecnología LVD | Configuración Bystronic | Cotas parciales introducidas; varios perfiles genéricos |




### P1 — Trazabilidad de Z en hoja de plegado y CSV

- La hoja de trabajo por secuencia y el CSV incorporan la coordenada Z nominal del tope y la referencia/origen declarada.
- La exportación sigue el orden de ejecución, pero recupera X/Z por identificador B; los valores Z ausentes se exportan como «SIN DEFINIR», nunca como cero.
- Se conserva el aviso de que la hoja es nominal y no constituye una orden CNC ni una comprobación de ejes.
- Pruebas de regresión cubren el orden Omega `[1,2,4,3]`, Z negativas, positivas y ausentes, y el origen Z.

### P1 — Edición de X/Z por pliegue desde la tabla de pieza

- La tabla de programación 2D incorpora un campo de X y otro de Z para cada identificador B. Los campos quedan vinculados a B y sobreviven a los cambios de orden.
- Se añade un campo común para describir el origen/referencia de las coordenadas Z. El motor rechaza valores Z no vacíos cuando no se ha indicado esa referencia; la interfaz también impide borrar el origen mientras existan coordenadas Z cargadas.
- Al añadir o eliminar pliegues, la tabla Z se amplía o recorta junto con la geometría, sin desplazar asignaciones de otros B.
- La vista de detalle 2D muestra la Z nominal y su referencia. Los valores vacíos siguen siendo «sin definir», nunca cero implícito.
- Esta mejora es una interfaz de introducción y trazabilidad de datos. No calcula la coordenada correcta, no calibra el eje Z, no mueve dedos, no comprueba límites ni demuestra apoyo/contacto. La verificación física de topes y manipulación sigue pendiente.
- Regresión UI: presencia de campos, referencia global y conservación de asignaciones al añadir/eliminar pliegues.

### P1 — Coordenadas nominales X/Z del tope por pliegue (motor)

- Se conserva X individual mediante `backgaugeByBend` y se añade Z individual mediante `backgaugeZByBend`, ambos indexados por identificador de pliegue B, nunca por posición en la secuencia.
- Cada Z introducida exige `backgaugeZReference` para dejar constancia del origen/referencia de medida. Valores nulos significan «no definido», no cero ni posición heredada.
- `backgaugeTarget` devuelve X, Z, procedencia y referencia. La escena 2D transmite esos datos al paso para auditoría y exportación futura.
- La coordenada Z es un dato nominal aportado por el operario: todavía no mueve dedos, no calcula recorridos, no verifica límites de eje, no demuestra contacto ni apoyo y no representa un programa CNC.
- La geometría de dedos y la huella de apoyo siguen siendo una evaluación separada. Una coordenada introducida no convierte el apoyo en verificado.
- Pruebas de regresión: asignación por B con orden Omega `[1,2,4,3]`, herencia X, Z ausente y validación de referencia/rango.

## Mejoras priorizadas para el proyecto

### P0 — Seguridad geométrica y honestidad de resultados

1. Mantener estados distintos: **sin comprobar**, **sin interferencia detectada en el modelo**, **posible interferencia**, **colisión confirmada por geometría disponible** y **colisión aceptada manualmente**. Nunca convertir una comprobación incompleta en “seguro”.
2. Evaluar la pieza completa, incluyendo alas ya plegadas no contiguas al pliegue activo. Regresión específica para Omega 1-2-4-3.
3. No evaluar la chapa contra topes/herramientas mientras la chapa esté declarada retirada. La retirada real sigue sin estar simulada.
4. Añadir comprobaciones de posiciones y movimientos de dedos del tope por eje, altura y orientación; no limitarse a una caja 2D simplificada.
5. Evitar que una secuencia candidata se recomiende automáticamente si faltan cotas de mesa, trancha, utillaje o topes.

### P1 — Flujo de trabajo de operario

1. Permitir secuencia manual paso a paso, con selección de B siguiente y explicación concreta de por qué el paso es aceptable, dudoso o bloqueado.
2. Mostrar estado por pliegue y causa de cada advertencia, con posibilidad de marcar una colisión como “aceptada por el operario” sin borrar el aviso ni cambiar la validación física.
3. Mostrar por separado el movimiento X de cada tope/dedo, la retracción requerida y el estado de chapa. La retracción debe calcularse a partir de geometría y configuración aportadas; si faltan datos, indicarlo como no calculable.
4. Incluir operaciones especiales diferenciadas: volteo, recolocación, preplegado, plegado final/hem, y golpes auxiliares. No representar un volteo como una simple rotación gráfica de la cámara.
5. Conservar el orden manual al modificar una cota o herramienta; volver a analizar y señalar qué pasos han quedado invalidados.

### P2 — CAD, herramientas y datos de máquina

1. Importación 3D real (STEP/IGES, y después SAT/Parasolid), extracción de caras/aristas y reconocimiento de líneas de plegado.
2. Desplegado dependiente de material, espesor, radio efectivo, V, punzón, método de plegado y tabla tecnológica contrastada.
3. Geometría CAD dimensional de punzones, matrices, portaherramientas, dedos, mesa, trancha, amarres y soportes.
4. Barrido continuo de sólidos durante aproximación, plegado, retirada, retracción, volteo y recolocación; no sustituirlo por unas pocas muestras 2D.
5. Configuraciones de máquina independientes y versionadas, sin mezclar dimensiones de Trumpf, Bystronic, Cybelec u otros fabricantes.

### Avance posterior · configuración de dedos individuales V85

- Se incorpora en el esquema de programa `backgaugeFingers` para registrar entre 1 y 16 dedos con identificador, centro Z, anchura axial, fondo X, centro X opcional y recorrido máximo de retracción (opcional). También exige medir el origen Z del borde de la chapa respecto al origen de máquina.
- Cada conjunto requiere indicar el origen de sus medidas. Se rechazan IDs duplicados, cotas obligatorias ausentes y valores fuera de rango.
- La ficha de la TRUMPF V85 incorpora un editor para añadir/guardar/quitar dedos medidos y conservarlos en el programa activo. La malla 3D posiciona la chapa con el origen Z introducido y representa cada dedo como un prisma separado. Punzón, matriz y alas previas comparten ese sistema Z; el cribado discreto 3D identifica el dedo de cada par de proximidad.
- El diagnóstico distingue ahora entre dedos configurados y apoyo Z evaluado. Aunque se introduzcan las medidas, el contacto real, la huella de apoyo y la retracción necesaria siguen **sin evaluar** mientras no exista anchura/contorno axial de la pieza y su pose/volumen barrido 3D.
- El diagnóstico expone por cada ID el recorrido máximo medido (`maximumAvailableMm`) y distingue capacidad desconocida de capacidad medida a 0 mm. `requiredMm` permanece `null` y el estado global `evaluated:false`: no se calcula retracción sin trayectoria de pieza, datum X del dedo y geometría verificada de apoyo/obstáculos.
- Se añade `xCenterMm` opcional por dedo. Cuando el operario lo mide, la envolvente 3D individual se centra en esa coordenada y utiliza `depthXmm` para dimensionar su profundidad X; si falta el datum, conserva el perfil nominal genérico y lo marca como no evaluado. La sección Y sigue siendo una reconstrucción nominal V85, no CAD certificado.
- Registrar el recorrido máximo disponible del eje no equivale a calcular cuánto debe retraerse el tope en un pliegue concreto.
- Pruebas nuevas: validación, persistencia JSON, IDs duplicados, cotas incompletas, límite de 16 dedos y conservación del estado no evaluado en la fase de retirada, capacidad máxima conocida/desconocida por dedo, distinción entre cero medido y dato ausente, compatibilidad de programas sin datum X y dimensionado de la envolvente cuando el centro X está medido.
- La interfaz incorpora filas de entrada adaptables a móvil; no precarga números ficticios para la máquina del propietario.

## Estado técnico comprobado en el código

- `sequence-planner.js`: buscador acotado de órdenes, puntuación de riesgos y bloqueo de recomendación si faltan cotas, existen riesgos o cualquiera de las operaciones físicas de transferencia/volteo sigue sin evaluar. Cada fila conserva `transferAssessment` y `physicalTransferEvaluated`; el resumen informa `unresolvedPhysicalOperations`. Un orden candidato puede estudiarse, pero no se etiqueta como recomendado hasta evaluar esas maniobras.
- `sweep3d.js`: cada muestra conserva el `sheetTransferAssessment`; el informe declara `unresolvedTransferSamples` y `transferEvaluated`, también en la exportación JSON. Un barrido de proximidades no debe ocultar que la retirada/recolocación sigue fuera del modelo.
- `fold-kinematics.js`: fases nominales de aproximación, plegado, retirada y desplazamiento X entre pliegues; el movimiento físico de retirada/volteo/recolocación no está modelado.
- `sheetTransferAssessment.required` solo es `true` si se detecta un motivo nominal (cambio X o pliegue negativo); si no se detecta ninguno queda `null`, nunca `false`, porque no se ha evaluado la necesidad física global. `nominalTriggerDetected` informa por separado de ese indicio.
- Cada ciclo expone `sheetTransferAssessment`: diferencia cambio X, volteo requerido por signo negativo y pose nominal de la chapa. La simulación 2D añade el motivo al estado del ciclo y advierte que no autoriza la maniobra física cuando `evaluated:false`. Además, el plano firmado negativo queda oculto mientras la chapa está retirada durante el cambio X, tanto en 2D como en 3D, para no mostrar una pieza aislada como si siguiera montada. Marca explícitamente `evaluated:false`, `physicalPathSimulated:false`, `orientationVerified:false` y `placementVerified:false`; la chapa que reaparece tras el traslado X no se presenta como físicamente recolocada. El visor 3D muestra el motivo durante el cambio X y en el plano firmado. Hay pruebas para transferencia X, volteo, paso sin transferencia y presentación de este estado.
- `interference2d.js`: análisis 2D de contornos y alas previas idealizadas; no es una simulación volumétrica.
- `machine-clearance.js`: cribado discreto 2D de envolventes nominales y cotas aportadas; no es un barrido continuo 3D.
- La vista 3D actual no debe presentarse como una simulación de sólidos CAD cinemáticos ni como aprobación de CNC.

## Criterio de aceptación para futuras mejoras

Cada mejora de geometría debe incorporar una prueba de regresión reproducible, conservar los datos de entrada, identificar las dimensiones desconocidas y mantener `physicallyValidated=false` y `cncApproved=false` mientras no exista una validación real de máquina, útiles, ejes y proceso. Una advertencia aceptada por el operario debe seguir visible en el historial.

### Trazabilidad del alcance del cribado de máquina

- `machine-clearance.js` separa tres conceptos: que una inspección se haya ejecutado (`evaluated`), el alcance geométrico inspeccionado (`evaluationScope`) y que la geometría completa esté verificada (`geometryVerified`). No son estados equivalentes.
- En la TRUMPF V85, `evaluationScope:'2D_SECTION_PROJECTION'` indica que se ha ejecutado la inspección de la sección proyectada 2D; no significa que estén modelados los rebajes de amarre, el bastidor, los dedos en Z ni la trayectoria de chapa.
- En configuraciones genéricas, `evaluationScope:'2D_NOMINAL_ENVELOPE'` indica que se han comparado alas con las envolventes rectangulares nominales construidas a partir de cotas introducidas.
- Si la chapa está retirada, `evaluated:false` y `evaluationScope:'NOT_EVALUATED_SHEET_REMOVED'` dejan claro que no se ha ejecutado la inspección de chapa en esa fase.
- `machine-clearance.sweep()` agrega `scopeCounts`, `incompleteGeometryFrames` y `evaluationScope:'DISCRETE_2D_NOMINAL'`. El número de fotogramas inspeccionados no debe confundirse con fotogramas de geometría completa ni con un barrido continuo.
- Todas estas salidas mantienen `geometryVerified:false`, `physicallyValidated:false` y `cncApproved:false`. Las nuevas pruebas comprueban alcance, recuento y persistencia de los límites.

### Desglose de operaciones de transferencia física

- `fold-kinematics.js` expone `sheetTransferAssessment.operations` como lista estructurada: retirada, agarre, trayectoria libre, volteo, recolocación/orientación y apoyo/posicionamiento.
- Cada operación separa `required` (disparador nominal conocido o `null`), `evaluated` y `status`. `required:null` no significa que la operación sea innecesaria.
- La vista de ciclo 2D muestra el estado de cada operación para que el operario distinga lo detectado nominalmente de lo que sigue sin calcular.
- La lista es un diagnóstico de trabajo pendiente; no simula agarres, trayectorias, giro, apoyo ni recolocación. No modifica `physicallyValidated=false` ni `cncApproved=false`.
- Pruebas de regresión: `tests/fold-kinematics.test.cjs` comprueba tanto los disparadores nominales como el caso sin disparadores, donde las maniobras permanecen indeterminadas.


### Benchmark ampliado: utilidades y flujo de taller

Documentación oficial consultada:
- Cybelec VisiTouch 2D/MX: programación con interfaz similar al CNC, secuencia manual/automática, selección de útiles, simulación y comprobación de colisiones; MX añade importación/desplegado 3D, posicionamiento de dedos por ejes, cálculo automático de retracción, tiempo de producción y comprobación de viabilidad. Referencias: https://cybelec.ch/es/visitouch-sin-conexion/ y https://cybelec.ch/es/visitouch-mx-sin-conexion/
- TRUMPF TecZone Bend: propuesta automática desde datos 2D/3D, recomendación de pinza, edición sencilla de secuencia, comprobación de colisiones en tiempo real y optimización de preparación de útiles. Referencia: https://www.trumpf.com/es_ES/productos/software/software-de-programacion/teczone-bend/
- LVD CADMAN-B: desplegado basado en interfaz de plegado y datos de utillaje, secuencias, herramientas y topes automáticos, predoblez, engargolado, optimización por pieza/lote y simulación 3D. Referencia: https://www.lvdgroup.com/es/software/cadman-b
- Bystronic BySoft CAM: configuración y comprobación de secuencias, rotación independiente de pieza y útiles, planes de preparación, optimización y verificación de topes, ayudas contextuales y cálculo de tiempo. Manual oficial: https://bystronic-mediacenter.picturepark.com/v/a7szE377/

#### Estimación de tiempo basada en mediciones del taller

`bend-workplan.js` incorpora `estimateProductionTime` y admite `productionTimeModel` en el perfil. Los parámetros son tiempo de ciclo por pliegue, manipulación por pliegue, cambio de útil, número de cambios por lote, preparación del lote y cantidad.
- Si falta un parámetro, el tiempo queda como `NO CONFIGURADO`; no se inventan velocidades ni tiempos de máquina.
- Si están todos los parámetros, se informa tiempo estimado por pieza y por lote, separando conformado/manipulación, cambios y preparación.
- La fuente se identifica como medición introducida por el taller. No equivale al cálculo de tiempo CNC del fabricante ni está validada contra la máquina.
- El CSV incluye el estado y los segundos estimados para que puedan revisarse y compararse con tiempos reales.

- La hoja de plegado del editor 2D incorpora seis campos editables para registrar estos tiempos. Los valores se guardan en el perfil local y se conservan al reordenar pliegues; la estimación y el CSV se actualizan con esos datos. Los campos vacíos mantienen el resultado como no configurado.


#### Agrupación de preparación de útiles por lote

`tooling-optimizer.js` añade un optimizador nominal inspirado en las funciones de preparación/optimización de TRUMPF TecZone Bend, LVD CADMAN-B y Bystronic BySoft CAM.
- Agrupa trabajos únicamente cuando coinciden exactamente los identificadores de punzón y matriz; conserva el orden original dentro de cada grupo y puede priorizar el conjunto que ya está montado.
- Calcula el número de cambios entre preparaciones. Sólo estima segundos si el operario aporta un tiempo medido por cambio; si no, el tiempo queda como `NO_CONFIGURADO`.
- No cambia el orden de plegado de las piezas ni presupone compatibilidad por familia, longitud, altura, amarre, tonelaje o disponibilidad. La propuesta requiere comprobación física y no autoriza CNC.
- Pruebas: `tests/tooling-optimizer.test.cjs`.
- El módulo de producción presenta un formulario para introducir trabajos, identificadores exactos de punzón/matriz, cantidades, conjunto actualmente montado y tiempo medido de cambio. La salida muestra grupos y cambios estimados; las órdenes de Agenda no se modifican. Prueba de integración: `tests/tooling-optimizer-ui.test.cjs`.


#### Preferencias de estudio de secuencia y modo manual

Inspirado en la edición de secuencia automática/manual de Cybelec VisiTouch, TRUMPF TecZone Bend, LVD CADMAN-B y Bystronic BySoft CAM:
- El planificador admite `balanced`, `center-first`, `defer-negative` y `manual`.
- Las preferencias sólo desempatan candidatos después del número de alertas nominales; no pueden rebajar ni ocultar alertas de colisión, cotas desconocidas o transferencia física pendiente.
- `center-first` prioriza pliegues centrales como criterio geométrico de estudio. `defer-negative` aplaza ángulos negativos como heurística, pero no calcula volteos ni recolocaciones reales.
- `manual` conserva el orden actual y no genera una propuesta automática.
- No se ha implementado un supuesto ahorro de maniobras/volteos: requiere trayectorias y operaciones de manipulación evaluadas. Ninguna preferencia autoriza CNC.
- Selector disponible en la auditoría de Simulación 2D. Pruebas: `tests/sequence-planner.test.cjs`.


#### Ayuda contextual por alerta de secuencia

`sequence-guidance.js` añade una capa de explicación para el diagnóstico de cada pliegue, inspirada en las ayudas contextuales de BySoft CAM y en los estados de comprobación de los controles Cybelec. Traduce códigos del cribado a comprobaciones concretas de operario (ángulo de útil, ala corta, mesa, trancha, pliegue anterior, tope y cruces proyectados) y separa esas comprobaciones de las maniobras de transferencia aún no evaluadas.
- Cada aviso incluye nivel, explicación y acción de revisión; no cambia el orden ni modifica la geometría.
- Si no hay alerta nominal, el texto indica expresamente que eso no demuestra ausencia de colisión.
- Las operaciones físicas sin evaluar se muestran como pendientes, sin convertir `required:null` en «no necesario».
- La ayuda no certifica el apoyo, la retirada, el agarre, el volteo, la recolocación ni la seguridad CNC. Se mantienen `physicallyValidated=false` y `cncApproved=false`.
- Pruebas: `tests/sequence-guidance.test.cjs`.


#### Inventario de medidas individuales de dedos de tope

La auditoría desglosa por cada dedo si constan las cotas Z, anchura axial, profundidad X, centro X y recorrido máximo de retracción. Devuelve los campos pendientes y cuántos dedos tienen el inventario dimensional completo. Esto es una auditoría de datos, no una evaluación del apoyo: incluso con todas las cotas registradas, el contacto de la pieza con la superficie real del dedo y la necesidad de retracción siguen sin calcularse hasta disponer de la pieza en Z, su pose y una geometría de apoyo verificada. La capacidad máxima de retracción registrada no se confunde con el recorrido requerido.


### Ayuda contextual de topes individuales · 02/12/2026

- Se añade `PlegarSequenceGuidance.forBackgaugeAssessment()` para traducir el diagnóstico existente de dedos en una lista de revisión legible por el operario.
- Distingue dedos no configurados, cotas incompletas por identificador, contacto/apoyo axial sin evaluar, huella de apoyo pendiente, eje Z sin evaluar y retracción no calculada.
- La capacidad máxima registrada de un dedo (incluido 0 mm) no se interpreta como retracción necesaria. El requisito sigue siendo desconocido mientras no se calcule la trayectoria física y los obstáculos.
- La función es una ayuda de diagnóstico reutilizable; no se presenta como validación física ni como aprobación CNC. La integración visual en el panel de auditoría queda pendiente de una prueba de interfaz específica.


### Integración de la guía de topes en la auditoría por pliegue · 02/12/2026

- Cada fila evaluada por `sequence-planner.js` conserva el objeto `backgaugeAssessment` generado por la escena del mismo paso. No se recalculan posiciones ni se fabrican datos de contacto.
- La auditoría 2D invoca `PlegarSequenceGuidance.forBackgaugeAssessment()` junto a la ayuda general de riesgos y muestra las mediciones faltantes, apoyo Z pendiente, huella de apoyo no evaluada y retracción no calculada.
- La integración es informativa: no mueve dedos, no ordena retracciones, no modifica la secuencia ni habilita CNC.
- Se añaden pruebas de motor para el diagnóstico por paso y pruebas estáticas de interfaz para confirmar que la guía se presenta en la auditoría.
- Alcance pendiente: evaluación de apoyo y contacto mediante geometría axial 3D real, trayectoria de la chapa, obstáculos y cinemática de ejes.


## Asignación nominal de dedos por pliegue B — 02/12/2026

Se añade una capa de programación inspirada en el posicionamiento individual de dedos disponible en controles offline como Cybelec VisiTouch MX y en las ayudas de preparación de BySoft CAM:

- Cada pliegue B puede asociar cero, uno o varios identificadores de dedo configurados en la geometría de la TRUMPF V85.
- La asignación se guarda por identidad B, no por paso; reordenar la secuencia no cambia qué dedos están asociados a cada pliegue.
- La validación rechaza listas duplicadas, IDs inexistentes, más de 16 dedos por pliegue y asignaciones sin geometría individual previamente configurada.
- La tabla 2D incorpora un selector múltiple por pliegue. Al añadir o quitar pliegues se mantiene la longitud de la tabla de asignaciones.
- La escena y el diagnóstico de interferencias transportan los IDs y las cotas nominales de los dedos seleccionados para trazabilidad.

**Límite importante:** seleccionar un dedo no prueba que la chapa apoye sobre él. No se calcula la huella de contacto, la estabilidad, la capacidad de carga, la trayectoria de la chapa, el choque durante el volteo ni la retracción. El diagnóstico conserva `evaluated=false`, `zEvaluated=false`, `physicallyValidated=false` y `cncApproved=false`. Antes de usarlo, deben registrarse medidas reales de cada dedo y verificar apoyo y maniobra en la máquina.

Referencias funcionales de fabricante: [Cybelec VisiTouch MX Offline](https://cybelec.ch/es/visitouch-mx-sin-conexion/) (posicionamiento manual/automático de dedos y simulación 3D); [Bystronic BySoft CAM](https://bystronic-mediacenter.picturepark.com/v/a7szE377/) (planificación y verificación de topes y ejes). La implementación es propia y no reproduce algoritmos propietarios.

- La configuración de la geometría individual se puede introducir desde Programación 2D mediante un bloque JSON con `source`, `sheetZOriginMm` y `fingers[]`; cada dedo admite ID, Z, anchura axial, fondo X y, opcionalmente, centro X y recorrido máximo registrado. La ayuda contextual enumera los dedos asignados y recuerda que la selección no demuestra apoyo.


### Integridad de identidad de dedos en el diagnóstico por paso — 02/12/2026

- `interference2d.js` ya no se limita a listar los IDs seleccionados: añade `assignmentIntegrity`, con estado no evaluado físicamente, indicador de consistencia de identidad y lista `unknownFingerIds` cuando el modelo recibido contiene referencias que no existen en la geometría declarada.
- `sequence-guidance.js` muestra una advertencia explícita `ASIGNACIÓN INCONSISTENTE` si aparecen dedos desconocidos. Así se evita que el filtrado de registros disponibles oculte una referencia rota en proyectos importados o escenas construidas fuera del editor.
- Las pruebas cubren asignación coherente y corrupta, además de la ayuda contextual. La comprobación de IDs solo confirma integridad referencial; no calcula contacto Z, apoyo estable, carga admisible, trayectoria ni retracción.

- La hoja de plegado HTML y el CSV exportan también los IDs de dedos asignados por identificador B. La exportación se reordena con la secuencia elegida sin reasignar dedos a otro pliegue. La columna se denomina «Dedos asignados» y el CSV deja «SIN ASIGNAR» cuando no hay selección. Son instrucciones nominales de preparación, no posiciones CNC ni comprobación de apoyo.

- La asignación múltiple se presenta ahora como casillas táctiles independientes por dedo, en lugar de un selector múltiple nativo. Esto facilita marcar varios dedos en pantallas táctiles y conserva la selección individual por B. La interacción no cambia el alcance físico del diagnóstico.

- La integridad de asignación detecta también IDs duplicados, vacíos o inválidos en escenas importadas que eviten la validación normal del editor. La auditoría muestra esos casos como `ASIGNACIÓN INCONSISTENTE`; no los convierte en una colisión física.


### Cribado de coincidencia axial nominal por dedo — 02/12/2026

- `interference2d.js` incorpora `assessFingerAxialOverlap()`. Solo trabaja si la pieza aporta `machineSetup.sheetAxialRangeZmm: { minMm, maxMm, sheetZOriginMm }` y su `sheetZOriginMm` numérico coincide exactamente con el origen Z registrado para los dedos, además de existir `zMm` y `widthZmm` positivos en cada dedo asignado.
- Para cada dedo calcula su intervalo axial nominal `[zMm - widthZmm/2, zMm + widthZmm/2]` y la longitud de intersección con el intervalo declarado de chapa. Si falta una cota, hay IDs erróneos o los datums difieren, deja la evaluación pendiente.
- `sequence-guidance.js` diferencia dedos con intervalos coincidentes y sin coincidencia axial. La coincidencia es exclusivamente un cribado de intervalos 1D; no acredita contacto superficial, apoyo estable, reparto de carga, rigidez, capacidad admisible, posición X, trayectoria ni ausencia de colisiones.
- `tests/sequence-planner.test.cjs` cubre datum incompatible, solapamiento, ausencia de solapamiento y geometría incompleta. `tests/sequence-guidance.test.cjs` comprueba que la UI no presente la coincidencia como apoyo físico.
- Esta entrada es una mejora interna del proyecto, no una función atribuida como idéntica a un fabricante. El flujo profesional de preparación/posicionamiento se inspira en la documentación oficial ya referenciada de Cybelec VisiTouch MX, TRUMPF TecZone Bend, LVD CADMAN-B y Bystronic BySoft CAM.

- La banda axial se puede introducir desde el mismo JSON de geometría de dedos en Programación 2D. El editor valida límites crecientes y obliga a que `sheetAxialRangeZmm.sheetZOriginMm` coincida con `sheetZOriginMm`; no acepta bandas sin dedos configurados. La banda es una medición aportada por el operario, no se deduce de la anchura general del perfil 2D.


### Renovación visual y restauración de la pantalla de carga aprobada — 02/12/2026

- `index.html` vuelve a cargar `splash.css` y `splash.js`. Se retira de la portada la inyección de `titanium-splash.js` y su hoja `titanium-splash.css`, que reemplazaban el arte elegido por una pantalla distinta con marca PlegadoX TITANIUM.
- Se mantiene la composición industrial Plegar Pro de escritorio y móvil (`assets/splash-composicion-pc.webp` y `assets/splash-composicion-movil.webp`), con los efectos de las dos P y barra de progreso separada sincronizada con la aparición de la pantalla. La imagen se presenta con `object-fit: contain` para no deformar el logotipo.
- Se crea `visual-refinement.css` como capa de presentación: jerarquía tipográfica, paneles, navegación, controles, formularios, estados de foco y adaptación móvil. No modifica cálculos, geometría, secuencias ni cinemática.
- La referencia de distribución del panel principal es `assets/referencia-aprobada.webp`. Se usa como guía de densidad y jerarquía visual; no se copian sus datos de ejemplo ni la máquina Bystronic que aparece en la captura. La máquina de trabajo sigue siendo la TRUMPF TruBend V85.
- `sw.js` cambia la versión de caché y precarga los nuevos estilos y script para evitar que el navegador conserve la presentación antigua. Las pruebas de navegador y service worker se actualizan para comprobar la presentación Plegar Pro Plus y la ausencia del reemplazo TITANIUM.
- Pendiente de CI: verificar navegador 2D/3D, carga responsive, pruebas de motores y despliegue de Pages en el último commit. No declarar la nueva presentación publicada hasta que Pages termine correctamente.


### Segunda pasada visual: componentes reales de la portada — 02/12/2026

- La primera capa `visual-refinement.css` contenía selectores de navegación genéricos; la navegación real se genera dinámicamente en `app.js` dentro de `#menu-nav`. Se añaden estilos dirigidos explícitamente a `#menu-nav .nav-group`, `.nav-heading`, `.nav-item`, `.nav-item.active` y `.nav-icon`.
- Se refina la portada con estilos específicos para tarjetas de contexto, paneles, encabezados, botones de máquina, visor, controles de reproducción, pasos de plegado, pestañas, vista de sección, filas de proyectos y materiales.
- Se ajusta el comportamiento responsive de las tarjetas de estado y paneles para 1050 px, 700 px y 360 px, manteniendo controles táctiles legibles.
- Se actualiza el nombre de caché del service worker a `plegar-pro-visual-v133-industrial-ui` para forzar la descarga de la nueva hoja visual.
- Se incorpora `tests/visual-refinement.test.cjs` para evitar que los estilos vuelvan a apuntar a componentes inexistentes y comprobar la integración del menú, portada, responsive y caché.
- La mejora es exclusivamente de presentación; no modifica el motor geométrico, cinemática, recomendaciones de secuencia ni límites de validación física.
- Pendiente: CI y revisión visual real tras despliegue. Una prueba estática no sustituye la inspección de la interfaz renderizada en móvil, tablet y escritorio.


### Aviso explícito de compatibilidad de utillaje en TRUMPF V85 — 02/12/2026

- El catálogo de herramientas permite cargar referencias paramétricas WILA/TRUMPF, AMADA/PROMECAM y otras familias en el programa, pero la selección por sí sola no demuestra compatibilidad de amarre con la máquina.
- Se añade una advertencia visible en el catálogo: para cada referencia siguen pendientes la interfaz de amarre, altura real de montaje, longitud útil, tonelaje admisible y adaptadores concretos de la V85.
- El aviso al cargar un punzón o matriz indica expresamente «SIN EVALUAR» y «No usar como autorización CNC».
- Se incorpora `tests/tool-selection-safety.test.cjs` para impedir que el texto de selección sugiera una compatibilidad física o CNC ya aprobada.
- La caché del service worker cambia a `plegar-pro-visual-v135-cache-cleanup`.
- Esta modificación no bloquea la carga de referencias ni inventa datos de catálogo; mejora la trazabilidad del riesgo. El estado físico y CNC sigue siendo no aprobado.


### Uniformidad del aviso de seguridad al seleccionar matrices — 02/12/2026

- Se detectó una ruta secundaria de selección de matrices de desarrollo (data-dev-die) que solo mostraba «revisa radio interior y compatibilidad real», sin identificar de forma explícita el estado de amarre y montaje de la TRUMPF V85.
- Se unifica el mensaje con la ruta principal: compatibilidad de amarre y montaje SIN EVALUAR y prohibición de interpretar la selección como autorización CNC.
- Se amplía tests/tool-selection-safety.test.cjs para comprobar ambas rutas de selección.
- Esta corrección es de trazabilidad y seguridad de interfaz; no valida el utillaje ni altera parámetros geométricos o de máquina.

- En una segunda revisión se localizó también el selector directo #tool-select, que aplicaba punzón/matriz desde la barra de herramientas sin el aviso explícito. Se ha unificado el mensaje y ampliado el test para cubrir las tres rutas: catálogo, selección de desarrollo y selector directo.


### Limpieza de cachés antiguas y prueba de actualización offline — 02/12/2026

- Se detectó que el service worker solo eliminaba cachés antiguas con el prefijo plegar-pro-forming2d-, por lo que versiones anteriores de la caché visual podían permanecer almacenadas.
- La activación ahora elimina las cachés obsoletas cuyo nombre empieza por plegar-pro-, conservando la caché de la versión actual y las cachés de otras aplicaciones.
- Se corrige el test que todavía esperaba v132, cuando la caché vigente pasa a plegar-pro-visual-v135-cache-cleanup.
- Se añade una prueba de activación que comprueba la eliminación de dos cachés antiguas y la conservación de una caché ajena.
- El cambio afecta al mantenimiento de caché del navegador; no elimina datos de usuario ni archivos de cliente.


### Dimensiones axiales Z medidas en la malla 3D — 02/12/2026

- Se revisa piece3d.js: el ancho 3D usaba el ancho de proyecto como valor ilustrativo aunque la configuración pudiera contener sheetAxialRangeZmm.
- Se incorpora resolveDimensions(scene, requestedWidth). Si existe una banda axial Z válida y el datum de borde coincide con minMm o maxMm, la malla utiliza maxMm - minMm como anchura y orienta la extrusión desde el borde medido hacia el opuesto.
- Si el datum no coincide con un borde, la banda no se aplica. Si el rango supera 5000 mm, tampoco se aplica para evitar crear una malla fuera del límite admitido. En ambos casos se conserva el ancho del proyecto y se informa el motivo.
- El visor identifica el origen del ancho Z y deshabilita la edición manual cuando utiliza el rango axial introducido. El informe de barrido registra ancho solicitado, ancho aplicado, procedencia, límites Z y estado de aplicación.
- La ayuda de Programación 2D explica el formato sheetAxialRangeZmm y sus condiciones. La geometría Z introducida sigue siendo un dato aportado por el usuario, no una medición verificada automáticamente.
- Se añaden pruebas para datum en ambos bordes, datum interior, rango ausente, límite de 5000 mm, informe de barrido y presentación del visor.
- El service worker se actualiza a plegar-pro-visual-v138-axial-z-diagnostics para invalidar la caché anterior.
- En la ejecución del motor correspondiente al commit 1d5577c8, las 578 pruebas JavaScript terminaron correctamente. La ejecución de navegador del mismo commit aún estaba en curso al redactar esta nota.
- Esta mejora no convierte la extrusión 2D en CAD 3D de fabricante, no simula torsión, deformación no uniforme, agarre ni transferencia física, y no aprueba colisiones ni CNC.


### Alineación axial Z de mesa y trancha en el conjunto 3D — 02/12/2026

- Se detectó una desalineación de coordenadas al recortar visualmente los sólidos TRUMPF V85: la chapa podía utilizar un datum axial distinto de cero, pero mesa y trancha se recortaban siempre desde Z=0 hasta el ancho numérico de la chapa.
- Se corrige el recorte de presentación para utilizar los límites absolutos `zMinMm` y `zMaxMm` de la malla, con un margen visual limitado. Las coordenadas físicas nominales de mesa y trancha siguen siendo las del modelo de máquina; no se trasladan junto con la chapa.
- Se añaden pruebas para una chapa en Z=1000..1320 mm y para el mismo intervalo orientado desde el borde Z=1320 mm. Se comprueba que chapa, punzón, matriz y sólidos de máquina comparten el mismo sistema axial.
- El recorte es una decisión de visualización, no un nuevo límite físico ni una verificación de colisión. La geometría V85 sigue siendo reconstrucción nominal basada en cotas aportadas y conserva `verified:false`.


- Se extiende la misma referencia axial absoluta a las envolventes genéricas de mesa y trancha cuando se usan parámetros de prensa distintos de la V85. Las pruebas cubren también ese caso para evitar que vuelva a dibujarse el utillaje en Z=0 mientras la chapa está desplazada.


### Corrección de banda axial en el cribado volumétrico 3D — 02/12/2026

- Se detectó un error de orientación: cuando la chapa se extruía desde el datum del borde Z máximo hacia el mínimo, `completedPrisms` calculaba el extremo final como `zOriginMm + width`. Eso extendía ficticiamente la chapa en Z y podía falsear las distancias respecto a punzón, matriz y dedos.
- Ahora los prismas de alas completadas utilizan los límites absolutos `zMinMm` y `zMaxMm`; si no están disponibles, recuperan el intervalo real de los vértices de la malla.
- Se rechazan bandas no finitas, degeneradas o superiores a 5000 mm.
- Se añaden pruebas para extrusión inversa, recuperación por vértices y banda degenerada. Esto corrige la referencia axial del cribado volumétrico; no convierte el muestreo temporal en barrido continuo ni certifica colisiones físicas.


- Se añade una prueba de integración que construye la misma chapa desde ambos bordes axiales (1000→1320 y 1320→1000) y compara las distancias volumétricas frente a los mismos útiles. La orientación del datum no debe cambiar la separación física nominal.


- Se endurece la validación del cribado: si los límites Z declarados no coinciden con el mínimo y máximo Z reales de los vértices, se rechaza la malla en lugar de calcular una holgura potencialmente falsa. También se rechazan vértices con Z no numérico.


### Continuidad tangencial del perfil activo — 02/12/2026

- Se añade una prueba geométrica para verificar que las alas rectas enlazan con pendiente tangente al arco en ambos extremos durante un pliegue de 90°.
- La prueba comprueba continuidad de dirección de la línea central nominal, no radios de herramienta reales, deformación del material ni contacto físico.


- El visor 3D separa ahora el número de pares comprobados en la cuadrícula temporal del número de pares comprobados en los cinco límites exactos de fase. Antes mostraba el contador de la cuadrícula junto a la mención de límites, sin hacer explícito que eran dos grupos de comprobaciones distintos.


- Se rechazan ahora también vértices con X, Y o Z no finitos. Antes una coordenada X/Y no válida podía hacer que un tramo degenerado se omitiera silenciosamente del cribado; ahora el informe falla explícitamente en vez de aparentar una evaluación completa.


### Validación defensiva de la pose acumulada — 02/12/2026

- `sequence-pose.js` valida ahora el perfil antes de ensamblar: N ángulos, N+1 longitudes positivas, secuencia completa sin B duplicados y paso/progreso dentro de rango.
- Comprueba que centro, alas y puntos de la línea central contienen coordenadas finitas. Una escena incompleta se rechaza explícitamente, en lugar de producir una pose parcial o un error indirecto.
- Se amplía `tests/sequence-pose-integrity.test.cjs` con casos de paso fuera de rango, progreso inválido, secuencia duplicada, tramos incompletos/degenerados y coordenadas no finitas.
- La modificación no cambia el modelo de plegado ni la colocación nominal; evita aceptar entradas corruptas en el ensamblador global. La conservación de longitudes sigue siendo geométrica y no valida agarre, apoyo, orientación ni recolocación física.
- La caché offline pasa a `plegar-pro-visual-v151-pose-input-validation`.


## Reconstrucción de requisitos y auditoría de regresión — 02/12/2026

Esta sección fija como referencia los requisitos ya solicitados y las decisiones técnicas históricas. No se deben reinterpretar como nuevas preferencias ni sustituir por modelos genéricos.

### Requisitos que ya estaban acordados

- **Signo del perfil:** + significa ala hacia arriba y − significa ala hacia abajo en el plano final. Corrección y regresiones incorporadas el 24/10/2026 en el commit 7f3f4e2425ecc5d5f550895c86a07190501326b1.
- **Omega:** geometría de ejemplo con tramos [60,85,120,85,60], ángulos [−90,90,90,−90] y secuencia [1,2,4,3]. El orden inicial/restablecido quedó protegido el 24/10 en 71d606814e5a7d82b566c437a2368a06e7a374ae.
- **Tope por pliegue:** el X de cada B debe seguir al identificador de pliegue al cambiar el orden; para Omega, el tercer golpe corresponde a B4. Commit 5c08450bd501dcd0ab65c40bc24fb92fe796a029.
- **Pieza completa 2D/3D:** el perfil final debe ser independiente del último golpe y de la secuencia elegida. Commit d7db4021878c390dff13f55d702a9ab89ca432d3.
- **Máquina:** la principal es TRUMPF TruBend V85 y se deben conservar las cotas y fotografías/esquemas entregados. El módulo actual declara que las cotas Cybelec se transcribieron el 29/10/2026; anchura nominal introducida 2040 mm, distancia Tool-Working 30 mm y datos L1… de trancha/mesa/topes. Siguen explícitamente pendientes el montaje exacto del útil, varios rebajes de amarre, anchura Z de dedos y bastidor/garganta. Commit 90f01c7c0802f0ab22b3315f25ab0bebf608b574.
- **Utillaje:** el catálogo MECOS aportado se incorporó con páginas originales y referencias WILA–TRUMPF / AMADA–PROMECAM. Se añadieron fichas y vistas de catálogo (commits 9a70c569a5aca728447b8f7e52b921c12d2e0f9b, f60526f83309258df082930dde62baf8e518798b, fb2cacbeeb0c27c8778fb999ed5442b7619fa8bd). El propio código actual advierte que las secciones no completamente acotadas son reconstrucciones, no CAD original del fabricante.
- **Máquina y proceso:** el usuario pidió una máquina completa y reconocible, no solo una sección de plegado con sólidos aislados; trancha, portapunzón, punzón, matriz, mesa, topes, laterales/bastidor y movimientos coordinados.

### Hallazgo concreto sobre el tercer golpe Omega

Con el ejemplo actual, el tercer golpe de [1,2,4,3] es **B4, −90°**. El modelo firmado del plano tiene que bajar el ala exterior derecha durante ese golpe. El cuarto golpe será B3. No se debe confundir número de paso con número B.

Se ha añadido en tests/negative-sign-and-tool-viewer.test.cjs una regresión explícita para ese caso: B4 activo en el paso 3, −90°, dirección ABAJO y malla 3D firmada finita. Commit de prueba: 17670c12e91c1cc79ac806ada45d6ec455893d5c. Esta prueba protege la orientación del plano firmado, no demuestra el montaje sobre la V85 ni la ausencia de colisión con los dedos.

### Regresión funcional / limitación arquitectónica que no debe ocultarse

- piece3d-view.js cambia a PlegarSignedFold3D para los pliegues negativos y muestra la chapa aislada, sin punzón, matriz ni máquina. El botón alternativo cambia a un golpe nominal sobre la V.
- signed-fold-3d.js declara expresamente sheetTurnoverSimulated:false; representa el plano firmado fuera de máquina, no el volteo y la recolocación física.
- fold-kinematics.js sigue utilizando sequence-pose.js para la pose de máquina. Ese ensamblador orienta nominalmente el B activo sobre la V mediante abs(angle) y desplazamientos independientes de los dos lados. No calcula una transformación rígida completa del conjunto durante agarre, retirada, volteo y recolocación.
- Por tanto, la vista firmada y la vista de golpe no forman todavía una sola animación física continua. No es correcto presentar la vista alternativa sobre la V como la continuación demostrada de la chapa que se acaba de voltear.
- machine-v85.js y machine-section2d.js generan una sección de trabajo reconstruida; no existe aún un modelo volumétrico completo de la máquina TruBend V85 con bastidor, laterales, travesaños, sistemas de amarre y ejes reales.
- manufacturer-tooling-data.js contiene cotas transcritas de catálogo y fotos; toolprofiles2d.js / tooling3d.js reconstruyen y extruyen perfiles. Esto produce sólidos paramétricos útiles para visualizar, pero no equivale a CAD OEM. La UI debe seguir diferenciando fotografía original, sección reconstruida y CAD oficial importado.

### Criterios de aceptación antes de declarar corregida una secuencia

1. Comprobar la geometría final completa de la pieza y cada golpe por su B real, no por el índice del paso.
2. Verificar el vector de cada ala y su orientación firmada en todos los fotogramas de inicio, mitad y final.
3. Verificar el movimiento relativo de chapa, punzón, matriz, mesa y cada dedo de tope; no basta con una distancia X proyectada.
4. Si el paso exige retirada/agarre/volteo/recolocación, construir y comprobar esa transformación antes de mostrar la chapa de nuevo en la máquina. Si no está modelada, indicar operación pendiente y no dibujar un montaje físicamente plausible como si estuviera demostrado.
5. La colisión con cada dedo se comprueba usando su volumen 3D individual y el ancho Z real de chapa. Si falta cualquiera de esos datos, el resultado es NO EVALUADO, no libre.
6. Las pruebas deben incluir toda la Omega 1→2→4→3, tanto la pose firmada como la vista de máquina, además de L/U/Z y pruebas de regresión visual.
7. No sustituir el arte de carga aprobado ni los requisitos de aspecto industrial por un rediseño genérico.

Esta auditoría no declara el problema resuelto. Define la diferencia entre lo que se pidió, lo que el código representa y lo que falta para cumplirlo.


### Coherencia del utillaje en los ejemplos 3D — 02/12/2026

- Los cuatro ejemplos cargaban el punzón AMADA 11.101 junto con la matriz genérica v16-88. Esa combinación no correspondía a la familia de utillaje WILA–TRUMPF usada como referencia para la V85.
- Se ha cambiado el preset de los ejemplos a WILA–TRUMPF 15.630 (86°, R0.8, H195 mm, 100 T/m según transcripción) y matriz 25.105 (V16, 86°, H120 mm, R1.6 según transcripción), ambas referencias de catálogo MECOS incluidas en la biblioteca.
- Se ha añadido una prueba que exige que los cuatro ejemplos resuelvan las dos referencias de la misma familia y que coincidan sus ángulos nominales. Caché offline v152.
- Este cambio corrige la selección demostrativa de herramientas; no certifica el acoplamiento físico del amarre V85 ni convierte los perfiles reconstruidos en CAD OEM. Las cotas del catálogo se conservan con procedencia y estado no verificado.


### Seguridad de diagnóstico en pliegues negativos — 02/12/2026

- Hallazgo: el visor calculaba y mostraba cribado 2D/3D, muestreo y envolvente de máquina usando la pose nominal sobre la V incluso cuando el pliegue negativo se estaba mostrando como pieza firmada fuera de máquina. Esa colocación no representa el volteo/recolocación pendiente y podía producir avisos de colisión que no describían una trayectoria física evaluada.
- Corrección en piece3d-view.js: cuando el ángulo activo es negativo y la transferencia física no está evaluada, se omiten el cribado espacial, el muestreo del ciclo y el diagnóstico de envolvente de máquina; se muestran como NO EVALUADOS y se desactiva la exportación del informe de ese muestreo. También se evita colorear colisiones en la vista nominal alternativa.
- Prueba nueva tests/negative-fold-ui-safety.test.cjs: confirma que el tercer golpe Omega es B4 −90°, que el volteo sigue pendiente y que el visor no publica resultados de colisión basados en la pose no validada.
- Caché offline v153. Esta corrección elimina diagnósticos engañosos; no resuelve todavía la animación física de agarre, retirada, volteo y recolocación ni la colisión real con dedos.


### Referencias oficiales adicionales de control y compatibilidad — 02/12/2026

- **CYBELEC VisiTouch Offline 2D:** la ficha oficial confirma como funciones de referencia selección de útiles, programación gráfica 2D, cálculo automático de secuencia, simulación 2D de colisiones, cálculo de tiempos y comprobación de viabilidad. El software Plegar Pro Plus debe aspirar a cubrir estos flujos sin confundir su cribado nominal con validación industrial: https://cybelec.ch/es/visitouch-sin-conexion/
- **TRUMPF Bending Tools Catalogue 2025, página 28:** la matriz oficial de compatibilidad incluye la serie TrumaBend V-Series en útiles de cabeza OW/K, útiles de hombro OW/S, matrices y desplazamiento inferior de herramienta. El propio fabricante exige comprobar versión de adaptador y altura de montaje del útil; la compatibilidad de familia no valida automáticamente una referencia concreta ni su montaje: https://www.trumpf.com/filestorage/TRUMPF_UK/Corporate_Brochures_and_publications/TRUMPF-Bending-Tools-Catalogue-GB-2025.pdf#page=28
- **Manual de operador TRUMPF:** el catálogo oficial identifica el manual TrumaBend V-Series V50–V320 con número de material B172. Debe ser la referencia de procedimiento y configuración de la máquina; no se sustituye por datos de modelos TruBend actuales: https://www.trumpf.com/filestorage/TRUMPF_MX/user_upload/TRUMPF-bending-tools-catalog-EN.pdf#page=4
- El preset demostrativo WILA–TRUMPF 15.630 / 25.105 introducido en los ejemplos utiliza dos referencias del catálogo MECOS con ángulo nominal 86° y V16. La matriz de compatibilidad del catálogo TRUMPF no basta para certificar su adaptador, altura de montaje, longitud de trabajo o interferencias en esta unidad V85; esos puntos siguen pendientes de cotejo con B172 y las medidas del propietario.
