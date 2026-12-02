# Auditoría comparativa con PlegadoX: dirección de pliegues y apoyo de topes

Fecha: 02/12/2026

## Separación de proyectos
PlegadoX (`warks1/Plegadox`) se consulta exclusivamente como referencia de comportamiento. No se copian sus archivos, no se importan dependencias y no se mezclan repositorios. El proyecto que se modifica sigue siendo Plegar Pro Plus (`warks1/Plegar-Pro-Basic`).

## Referencias revisadas en PlegadoX
- `engine.js` (71b118c): perfil global firmado; +90° eleva Y en el plano y −90° baja Y; la secuencia Omega usa [1,2,4,3].
- `bend-contact.js` (35c0cb4): el contacto local sobre la matriz V es simétrico; el lado de alimentación reflejado cambia el signo de la rotación local sin cambiar el signo del plano.
- `technical-section.js` (021d64a): decide la alimentación antes/después del pliegue y usa el mismo datum para pieza y tope.
- `backgauge-placement.js` (89efe9d): la chapa debe quedar delante de la cara de parada; comprueba el solape del espesor y, en Support, exige repisa horizontal más contrahuella vertical ascendente. El dedo completo mantiene el cuerpo detrás; Stop y Support no se espejan uno respecto al otro.
- `gauge-contact-solver.js` (94d2f17): conserva la elección manual, prueba cantos libres y sólo admite como alternativa controlada una cara exterior de pestaña ya plegada; nunca convierte un vértice interior en apoyo.
- `gauge-sequence-review.js` (568fe48): revisa el contacto, retirada y traslado por fases, y separa penetración, apoyo inválido, chapa detrás y falta de asiento.
- `gauge-retract-motion.js` (52277c0): el retroceso es condicional; distingue retroceso preventivo de simple cambio de referencia X/R.

Estas referencias son un patrón de diseño, no una certificación. PlegadoX también declara expresamente que sus perfiles de dedo son secciones 2D paramétricas, que faltan CAD/huellas Z y que no valida CNC ni la máquina real.

## Diferencias observadas en Plegar Pro Plus
1. El plano 2D ya conserva el convenio + arriba / − abajo (`geometry2d.js`), pero el golpe local sobre V se dibuja simétricamente para ambos signos (`forming2d.js`). En negativos el código declara volteo pendiente; la secuencia física de extracción, agarre, giro y recolocación sigue sin resolverse (`fold-kinematics.js`). No se debe presentar el golpe nominal como prueba del volteo real.
2. El tope V85 tenía un único polígono dibujado por offsets (`machine-v85.js`), sin una descripción inequívoca de la cara de contacto y de la repisa de Support. La geometría no expresaba explícitamente que la chapa llega desde X−, que el cuerpo queda detrás en X+, ni qué cara sostiene y cuál detiene el canto.
3. Los controles de Z de dedos y de retracción ya reconocen datos ausentes; no convertir la nueva sección 2D en verificación volumétrica o axial.

## Cambio aplicado en Plegar Pro Plus
En `machine-v85.js`:
- Se añadieron `gaugeOutline` y `gaugeContactFeature`, separando cara frontal Stop y repisa/contrahuella Support.
- El datum X de contacto coincide con `scene.stop.x`.
- Stop centra su cara vertical en la referencia de chapa.
- Support coloca la repisa medio espesor bajo la fibra (coordenadas Y descendentes), con pared de parada en el mismo datum X.
- El dedo completo se orienta con la chapa delante (X−) y el cuerpo detrás (X+), sin espejo secundario al cambiar Stop/Support.
- `geometry()` devuelve `fingerContact`, `fingerOrigin` y `fingerMode` para que las vistas 2D/3D y el cribado compartan la misma geometría.

Commits:
- `ba3eccda47c35a7dae7d0660e1e13599da3aa193` — geometría Stop/Support.
- `8e95d2f3050caf579064dc2b617517ae1858b1b5` — API de caras de contacto.
- `4a9162d08beaeecfee7c6fd70345941bd54ce7a6` — pruebas geométricas.

## Regresión de dirección y corrección de pose
En `tests/sequence-pose-integrity.test.cjs` se añadió una comparación de direcciones de alas, no solo de longitudes. Recorre L, U, Z y Omega (incluidos órdenes mixtos), en cinco fases de cada golpe, y compara cada giro local de la pose completa con el ángulo firmado del plano y el signo de montaje.

La primera ejecución encontró un fallo real: al montar B2 después de B1 en el perfil Z, la pose mostraba B1 a +90° cuando debía estar a −90°. Se corrigió `sequence-pose.js`: si el golpe activo es negativo, los pliegues ya realizados se reflejan en la cara nominal de montaje y el golpe activo se mantiene positivo sobre la V. Se expone `sheetFaceMirroredForMachine` y se conserva `physicallyRepositioned=false`. Esto corrige la orientación nominal de las alas previas; NO simula extracción, agarre, giro físico ni recolocación.

## Estado de verificación CI
- En el SHA `d955c4e0325a0ca5bd86022234db580a934e21d6`, CI de motor terminó con **630/630 pruebas correctas**. Incluía la geometría Stop/Support y la comprobación de que sección 2D y prisma 3D comparten el perfil; todavía no incluía la nueva prueba de dirección firmada.
- En el SHA `9b29cc196c4279c7d292f7dffce5818088c8d2d3`, CI de navegador terminó correctamente.
- La primera ejecución de la prueba de dirección firmada, en `92abc0e408870f351d3b685d3f3b77c3428ed5aa`, falló y reveló el giro invertido de un pliegue previo cuando el B activo era negativo.
- La corrección posterior está en `sequence-pose.js` y en main. Después se reforzó `tests/backgauge-mode-by-bend.test.cjs` para comprobar que la cara física Stop/Support sigue a la identidad B al reordenar. Después se añadió el aviso visible `CARA DE MONTAJE NOMINAL VOLTEADA` en el visor 3D y su prueba de interfaz. El SHA actual `979e183e9fccbdc173dbd241d8d7369b8a0fd239` solo tiene Pages en cola; no tiene ejecución de CI de motor/navegador asociada. Por tanto, la nueva prueba de dirección, la ampliación por identidad B y el aviso visual quedan **pendientes de reejecución**; no se declaran aprobados.

## Criterios pendientes antes de cerrar
- CI de motor y navegador en el SHA actual.
- Verificar que la misma geometría llega a sección, prisma 3D y colisión, y que no hay regresión de la mesa/trancha.
- Probar piezas L/U/Z/Omega, ambos sentidos, orden manual y automático, Stop/Support por identidad B y chapa delante del dedo.
- Añadir evaluación de apoyo y retirada por fases; no basta con una cara alineada.
- Medir/cargar CAD real de dedos, anchura Z, huella, offsets y carreras X/R. Hasta entonces `physicallyValidated=false` y `cncApproved=false`.

**Estado:** cambio de geometría realizado; módulo de topes NO cerrado. La forma paramétrica es una hipótesis 2D trazable basada en la referencia visual/geométrica de PlegadoX y en las cotas V85 disponibles, no CAD OEM.
