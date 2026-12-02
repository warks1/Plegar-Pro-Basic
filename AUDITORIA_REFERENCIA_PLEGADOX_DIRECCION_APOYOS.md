# Auditoría de referencia externa: PlegadoX → Plegar Pro Plus

Fecha: 02/12/2026

## Alcance y separación de proyectos

Se ha inspeccionado el repositorio independiente `warks1/Plegadox` como referencia técnica de cinemática y apoyo. No se han modificado archivos de Plegadox ni se han mezclado sus datos de aplicación, interfaz o versiones con Plegar Pro Plus.

Archivos de referencia revisados:
- `engine.js`: perfil firmado, referencia de apoyo por pliegue, fases del ciclo y presentación nominal de ángulos negativos.
- `bend-contact.js`: plegado local simétrico sobre la V y continuidad del contacto del punzón.
- `gauge-contact-solver.js`: validación del contacto frontal, selección automática de apoyo y conservación del modo manual.
- `machine-config.js` y `gauge-interference.js`: diferencia geométrica Stop/Support y cribado de penetración/holgura.
- `gauge-retract-motion.js`: retirada condicional y comparación de recorridos X/R.
- Notas R76, R82, R89, R100, R104–R108: regresiones observadas y criterios de aceptación.

## Qué enseña PlegadoX sobre el plegado

### 1. Sentido del pliegue y dirección de las alas

- El ángulo firmado define el resultado de la pieza: positivo y negativo no son intercambiables.
- El golpe local sobre la matriz en V se representa con las dos alas elevándose simétricamente a ambos lados de la punta del punzón.
- Un pliegue negativo no debe dibujarse como si el punzón plegara hacia abajo atravesando la V. Requiere presentar la chapa por la cara/orientación adecuada antes del golpe.
- La orientación de la cara de montaje, el signo final del pliegue y el sentido local del golpe son tres datos distintos. No se debe cambiar el signo almacenado para conseguir una animación visual conveniente.
- La pieza completa debe conservar todos los tramos y los pliegues ya realizados, no sólo los dos tramos adyacentes al golpe activo.
- En la secuencia Omega se debe mostrar el orden físico B1 → B2 → B4 → B3. El paso 3 es B4 y el paso 4 es B3.

PlegadoX también advierte expresamente que su giro y presentación entre golpes son una previsualización, no una trayectoria física de agarre, retirada y volteo. Esa cautela debe mantenerse en Plegar Pro Plus.

### 2. Contacto y apoyo sobre los dedos

PlegadoX separa el tipo de dedo y la cara de chapa que se presenta:
- **Stop 1:** el canto llega por delante y se detiene contra la cara frontal vertical del dedo.
- **Support 2:** la chapa se apoya por debajo sobre la repisa horizontal baja; su canto se detiene contra la contrahuella vertical. No basta con dibujar el canto tocando una pared: también hay que comprobar que la cara inferior de la chapa asienta sobre la repisa.
- El cuerpo principal del dedo queda detrás de la cara de referencia; la chapa no debe aparecer detrás del tope ni atravesar su volumen.
- El apoyo se calcula por pliegue y por dedo seleccionado. No se puede asumir que un solo punto X/Y demuestra el apoyo en Z, la estabilidad o el reparto de carga.
- La búsqueda automática prioriza cantos libres accesibles. Sólo si no hay canto libre válido puede estudiarse una cara exterior de una pestaña ya plegada, y únicamente para Stop 1 con evidencia geométrica. Una pared lateral no sustituye la repisa de Support 2.
- Si el operario ha fijado manualmente el lado, segmento, distancia o tipo de dedo, el optimizador no debe sobrescribir esa decisión sin autorización.

### 3. Holgura, penetración y retirada

PlegadoX no trata estas situaciones como equivalentes:
- Penetración del contorno modelado: riesgo geométrico rojo en la pose examinada.
- Holgura inferior al margen orientativo: aviso ámbar cuantificado en mm; no es por sí sola una colisión ni una orden de retirada.
- Falta de contacto frontal, referencia interior o geometría incompleta: apoyo no validado; no debe aparecer verde.
- La retirada del dedo sólo se propone si el cribado detecta penetración futura contra el dedo inmóvil. No se debe apartar el tope por una simple proximidad ni por un cambio de cota que no sea una maniobra anticolisión.
- Si se requiere retirada, debe distinguirse el retroceso X del dedo de la reubicación hacia la referencia del siguiente golpe.

### 4. Movimiento X/R

PlegadoX compara los órdenes R→X y X→R en lugar de imponer uno universal. En su regresión Omega 60/85/120/85/60, Stop/Support alternos, una ruta R→X muestreada penetraba el perfil 2D y X→R no lo hacía en las muestras examinadas. La selección de ruta debe depender de la pieza y la operación, y mantener el riesgo sin resolver si ambas alternativas fallan.

Esto es un cribado discreto 2D, no una garantía de carrera real, CAD volumétrico ni CNC.

### 5. Ciclo del punzón

Cada golpe debe tener una sola aproximación/descenso, mantener contacto durante sujeción y plegado, y elevarse en retorno. No puede aparecer un segundo pisado dentro de la misma operación. El punzón no debe moverse durante una supuesta transferencia de la chapa si esa fase no se está modelando.

## Comparación con el estado actual de Plegar Pro Plus

### Ya presente en Plegar Pro Plus

- `forming2d.js` conserva el signo del ángulo y advierte que el pliegue negativo necesita volteo previo. El golpe local se calcula sobre la V con alas elevándose.
- `sequence-pose.js` reconstruye la pieza completa y tiene pruebas de dirección firmada, integridad de longitudes y orden Omega 1-2-4-3.
- `fold-kinematics.js` sincroniza el movimiento nominal del punzón, el pliegue y la retirada; separa retirada/agarre/trayectoria/volteo/recolocación/apoyo como operaciones físicas pendientes.
- `machine-v85.js` ya distingue la geometría esquemática de Stop 1 (cara vertical frontal) y Support 2 (repisa horizontal y contrahuella). `machine-v85.test.cjs` prueba la orientación de ambas geometrías.
- `interference2d.js` no presenta la chapa como si siguiera en máquina durante el cambio nominal de X y mantiene la limitación 2D explícita.
- Las pruebas de secuencia protegen el orden Omega y el identificador real B4 en el tercer golpe.

### Diferencias y trabajo que falta

1. **Evaluador de apoyo integrado:** la escena de Plegar Pro Plus informa que `supportFootprint.evaluated=false`. Falta comprobar que el espesor inferior de la chapa asienta sobre la repisa Support y que el canto llega a la contrahuella; no basta con la geometría dibujada del dedo.
2. **Lado de apoyo independiente del tipo de dedo:** PlegadoX guarda `gaugeSideByBend` (antes/después) y, por separado, `stopByBend` (Stop/Support), además de segmento y distancia manuales. En Plegar Pro Plus hoy existen X y tipo de dedo por B, pero no una selección explícita del lado/segmento de chapa por B. Hay que añadir esa referencia: elegir primero un canto libre alcanzable; si ambos lados son libres, usar el más corto; si ninguno es libre, no inventar un vértice interior como apoyo. El modo manual debe prevalecer.\n3. **Resolución de apoyo por golpe:** falta un evaluador común que use el perfil completo, el lado/segmento seleccionado, Stop/Support y la fase de plegado, conservando el ajuste manual.
3. **Contacto frontal:** falta diferenciar en el diagnóstico de Plegar Pro Plus entre contacto nominal, falta de contacto, holgura por espesor y penetración de la sección del dedo.
4. **Rutas X/R:** el movimiento de X actual no debe darse por trayectoria física. Falta comparar rutas por eje cuando exista geometría y referencia suficientes; no imponer una diagonal ni un orden fijo sin cribado.
5. **Transferencia negativa:** sigue pendiente la secuencia física de retirar, agarrar, elevar, voltear, recolocar y recuperar el apoyo. La orientación nominal actual no demuestra cómo se manipula la chapa.
6. **Fase de sujeción:** ya se ha añadido una fase HOLD independiente en `fold-kinematics.js` entre aproximación y deformación. Durante HOLD el punzón permanece en contacto nominal, la chapa no cambia de geometría y no se genera velocidad de descenso ni de plegado. La prueba unitaria y los límites del barrido 3D ya han pasado en el SHA `4e23e4980cdd92698be3bde2a116d27c659b0068`: motor **640/640** y regresión focalizada ampliada **63/63**. La duración HOLD sigue siendo una proporción visual fija del ciclo; falta calibrarla con un ciclo real. No es un tiempo de máquina certificado.\n7. **Prueba integral de ciclo:** reforzar pruebas de un solo descenso, sujeción, plegado y retorno, apoyo correcto y sincronización de chapa, útiles y dedos para los cuatro golpes Omega.

## Criterios de aceptación para la siguiente implementación

- Caso de regresión Omega con ángulos firmados `[-90,+90,+90,-90]`, orden `[1,2,4,3]`, alas `[60,85,120,85,60]`.
- En cada paso, el mensaje, el vector de las alas y el identificador B deben coincidir con el ángulo firmado de ese B.
- Para un golpe sobre V, el punzón desciende una vez y las dos alas siguen la cinemática local correcta; el signo negativo sólo cambia la orientación de presentación requerida.
- Stop: contacto del canto con la cara frontal vertical.
- Support: contacto del canto con la contrahuella y asiento de la cara inferior sobre la repisa; verificar espesor y lado de llegada.
- Rechazar puntos interiores no autorizados como apoyo automático; no sustituir una selección manual.
- La holgura nunca se etiqueta como penetración; no hay retirada automática por mera proximidad.
- Si se solicita retirada, separar aparcamiento X, cambio de cota R y retorno X/R; comparar rutas alternativas y mostrar riesgo no resuelto cuando proceda.
- El diagnóstico 2D/3D debe usar la misma referencia y fase. Si faltan CAD, cotas o datos axiales, mostrar NO EVALUADO, no verde.
- Mantener `physicallyValidated=false` y `cncApproved=false` hasta contrastar CAD OEM, montaje, dedos Z1/Z2, ejes y recorridos reales.

## Referencias internas consultadas

- PlegadoX `R76_RETIRADA_SOLO_COLISION.md`
- PlegadoX `R82_UN_SOLO_PISADO_PUNZON.md`
- PlegadoX `R89_SEMAFORO_APOYO_VERIFICADO.md`
- PlegadoX `R100_PLANIFICADOR_APOYO_REAL.md`
- PlegadoX `R104_APOYO_CARA_PREPLEGADA.md`
- PlegadoX `R105_VALIDACION_OMEGA_Y_TOPES.md`
- PlegadoX `R106_PROYECCION_COMUN_TOPES_2D_3D.md`
- PlegadoX `R107_HOLGURAS_TOPES_OMEGA.md`
- PlegadoX `R108_PLANIFICADOR_RECORRIDO_TOPES_XR.md`

**Conclusión:** Plegar Pro Plus ya contiene varias de las correcciones de dirección y geometría del dedo, pero todavía no demuestra el apoyo real de la chapa sobre Support ni la transferencia física entre pliegues. La siguiente mejora prioritaria es implementar y probar el evaluador de apoyo por golpe, sin fingir validación volumétrica.

## Implementación iniciada en Plegar Pro Plus · 02/12/2026

A partir de esta comparación se han publicado estos cambios en este repositorio:

- `interference2d.js`: nueva comprobación `supportSeat2d` para Support 2. Exige simultáneamente que la fibra media quede a medio espesor sobre la repisa, que exista longitud de solape suficiente y que el canto llegue a la contrahuella vertical. Si falta asiento o contacto frontal, añade `SUPPORT_NOT_SEATED`.
- El diagnóstico conserva separado `supportFootprint.evaluated=false`: el nuevo cálculo sólo cubre asiento de sección X/Y; no afirma huella real, Z1/Z2, estabilidad ni reparto de carga.
- La rama de chapa retirada informa que el asiento no se evalúa, en vez de reutilizar el último contacto.
- `tests/backgauge-assessment.test.cjs`: pruebas de asiento correcto en Support y de chapa separada de la repisa.
- `machine-v85.js` conserva la geometría de Support con superficie `horizontal-shelf`; el evaluador se ha ajustado a ese nombre real.
- `sequence-pose.js`: se ha sustituido la rotación inferida sumando giros por una alineación de la pose completa con el vector real del ala izquierda que entrega la geometría de contacto. El arco activo ya se encuentra en coordenadas de máquina y no se vuelve a rotar. Se busca evitar que una suma de signos coloque las alas previas al revés en órdenes mixtos.

La regresión focalizada de CI se ha ampliado para ejecutar también `backgauge-assessment.test.cjs`.

**Estado de verificación:** en el SHA `6fe4ec1c0ed250534059c95e72592024f5133c2a`, Actions de motor terminó correctamente: **639/639 pruebas** y la regresión focalizada de dirección, tangencias, asiento Support y referencia de apoyo por B: **30/30**. El workflow completo de interfaz también terminó correctamente en el SHA `4e23e4980cdd92698be3bde2a116d27c659b0068`: pruebas unitarias/seguridad, Agenda y Producción en Chromium, Curva perfecta/navegación, PDF de Planos, biblioteca/restauración ZIP y secuencia 2D/3D/gadgets, todo en verde. Este SHA incluye la fase HOLD, la referencia nominal de apoyo por B y el texto del visor que distingue asiento Support 2D de validación del tramo elegido. Los SHA anteriores sí registraron fallos reales de dirección, una declaración de curva comentada accidentalmente y un test incompleto; se corrigieron antes del 6fe.

**Límite:** `supportSeat2d` es un cribado geométrico 2D del asiento sobre la repisa esquemática de V85. No sustituye CAD OEM ni la comprobación de dos dedos en Z, y no autoriza CNC.

### Referencia de lado de apoyo por B añadida

- Nuevo `backgauge-reference.js`: elige el canto libre del extremo en B1/último pliegue; cuando no hay canto libre, propone el ala adyacente más corta sin declararla apoyo válido. La selección manual `before/after`, segmento y distancia prevalece.
- `bendcalc.validateSetup` valida y conserva `backgaugeSideByBend`, `backgaugeSegmentByBend` y `backgaugePointByBend`, separadas de `backgaugeModeByBend` (Stop/Support).
- `fold-kinematics.js` adjunta la referencia al tope del pliegue B activo; `interference2d.js` la conserva en el diagnóstico; `piece3d-view.js` muestra lado, segmento, condición de canto libre y estado de asiento Support. El texto aclara que el asiento 2D todavía no está vinculado al segmento seleccionado.
- `tests/backgauge-reference.test.cjs` cubre Omega, cantos libres, alas interiores, preferencias manuales, distancias inválidas e integración con la cinemática.

**Límite actual de esta ampliación:** la referencia ya se calcula y se conserva, pero todavía no existe un control visual para que el operario edite lado/segmento/distancia. Tampoco se ha conectado aún esa referencia elegida con un evaluador que compruebe exclusivamente ese tramo de chapa contra el dedo individual. Además, elegir `before` exige orientar/espejar la pieza en el marco de máquina para llevar ese canto al tope trasero; esa transformación todavía no está implementada en Plegar Pro Plus. Por tanto, es una selección nominal por B, no una confirmación de apoyo físico ni de orientación de carga.
