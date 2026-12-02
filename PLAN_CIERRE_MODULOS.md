# Plegar Pro Plus — Plan de cierre de módulos

Repositorio: `warks1/Plegar-Pro-Basic`
Rama: `main`
Última revisión: 2026-12-02

Este documento organiza el cierre funcional por los módulos reales que declara `app.js`. El orden combina la navegación visible con las dependencias entre módulos. Un módulo sólo pasa a **CERRADO** cuando su lógica, interfaz, persistencia/exportación aplicable, pruebas y límites industriales están comprobados. Que compile o que pasen pruebas unitarias no demuestra validación en una TRUMPF V85 real.

## Criterio común de aceptación

1. Revisar código, flujo real desde la navegación y dependencias.
2. Corregir fallos reproducibles sin alterar la portada aprobada.
3. Añadir regresiones para los fallos corregidos y casos límite.
4. Ejecutar Node y navegador cuando aplique; comprobar el SHA exacto y GitHub Pages.
5. Documentar lo que no se puede certificar sin cotas, CAD OEM, manual de máquina o ensayo físico.
6. Mantener `physicallyValidated=false` y `cncApproved=false` mientras no exista validación industrial suficiente.

## Orden de trabajo y estado

| Orden | Módulo | Estado | Alcance pendiente principal |
|---:|---|---|---|
| 1 | Agenda | CERRADO · ALCANCE LOCAL | Alta, edición, borrado/deshacer, filtros, estados, solapamientos horarios, validación de fechas, importación/exportación y recuperación desde copia JSON. No sobrescribe datos si la lectura o escritura local falla; genera ID alternativo si falta `crypto.randomUUID`. Chromium comprueba el flujo y etiquetas/avisos accesibles. Persistencia sólo en el navegador/dispositivo; sin sincronización multiusuario ni tareas recurrentes. |
| 2 | Producción | CERRADO · ALCANCE NOMINAL | Seguimiento conectado a Agenda, filtros, búsqueda, cambios de estado, bloqueo ante datos corruptos y aviso ante fallo de guardado. Preparación de lotes probada en Chromium: agrupa pares exactos punzón/matriz, prioriza el conjunto montado, usa sólo tiempos medidos y valida IDs/cantidades. No comprueba longitud, altura, amarre, tonelaje, compatibilidad física ni CNC; los útiles se introducen manualmente. |
| 3 | Curva perfecta | CERRADO · ALCANCE GEOMÉTRICO IDEALIZADO | Cálculo BA, reparto por golpes/paso, perfil poligonal progresivo, marcas desde ambos extremos, sentidos arriba/abajo, avisos geométricos, validación de entradas, JSON/CSV completos y protegidos frente a fórmulas. Pruebas de motor y navegador superadas; exportación CSV probada en 390×844 y 1280×860. No simula plasticidad ni recuperación elástica, no certifica radio final/fuerza/apoyo/tope y no genera CNC. Los ensayos de máquina y materiales quedan fuera del cierre de software. |
| 4 | Proyectos | EN REVISIÓN | Corregido el vínculo del programa actual para guardar también el ancho real del editor. Si la copia local está dañada, se bloquean escrituras y se permite exportar el JSON original recuperable. Pendiente prueba de navegador específica de recuperación y cierre de todos los flujos. |
| 5 | Planos | PENDIENTE | Biblioteca local, clientes, importación, PDF/DXF, exportación y trazabilidad; no fingir conversión CAD no soportada. |
| 6 | Programación 2D | PENDIENTE | Edición, medidas, signos, orden, topes, guardado, desarrollo y coherencia de datos. |
| 7 | Programación 3D | PENDIENTE · DIRECCIÓN NOMINAL VALIDADA | Comparación con PlegadoX documentada. Alineación por vectores ala-tangencia; dirección firmada y Omega 1-2-4-3 pasan en motor CI 640/640. Pendiente orientación/volteo físico, integración de máquina y validación de programa completo. |
| 8 | Simulación 2D | PENDIENTE | Secuencia y orientaciones, límites del contacto y diagnóstico de colisiones nominales. |
| 9 | Simulación 3D | PENDIENTE · APOYO EN DESARROLLO | Asiento Support 2D, referencia nominal por B y HOLD. Motor 640/640, regresión 63/63 e interfaz Chromium completas en SHA 4e23. Pendiente edición visual, orientar/espejar la pieza según lado de apoyo, contacto del tramo elegido, huella Z/dos dedos, transferencia física y barridos volumétricos 3D. |
| 10 | Utillaje | PENDIENTE | Catálogos, referencias, geometría, adaptadores, alturas y trazabilidad de cotas. |
| 11 | Materiales | PENDIENTE | Datos de material con fuentes, unidades y propiedades no inventadas. |
| 12 | Máquinas | PENDIENTE | Configuraciones y cotas de máquinas; gemelo V85 no se declara calibrado sin completar datos. |
| 13 | Calculadora de plegado | PENDIENTE | Hipótesis de desarrollo, radios, factor K y coherencia con el programa. |
| 14 | Fuerza de plegado | PENDIENTE | Fórmula, unidades, límites y separación entre estimación y capacidad certificada. |
| 15 | Comparador de V | PENDIENTE | Motor de comparación, geometría y criterios trazables; no recomendar por regla genérica sin advertencias. |
| 16 | Ajustes | PENDIENTE | Preferencias, persistencia, accesibilidad y comportamiento responsive. |
| 17 | Acerca de | PENDIENTE | Identidad, autoría, versión y estado real del software. |
| 18 | Inicio / Dashboard | PRESERVAR Y AUDITAR | No rediseñar la composición aprobada sin permiso; revisar controles y coherencia de datos. |

## Módulos cerrados en alcance funcional actual

- **Agenda (módulo 1):** cerrado para gestión local de trabajos. Validación unitaria, pruebas de navegador y Pages superadas en la revisión `2a93418d`; no incluye sincronización entre dispositivos ni recurrencias.
- **Producción (módulo 2):** cerrado para seguimiento local y preparación nominal de lotes. Validación unitaria, pruebas de navegador y Pages superadas en la revisión `2a93418d`; no incluye compatibilidad física ni comunicación CNC.

## Módulo 3 cerrado en alcance geométrico

- **Curva perfecta:** cerrado como planificador geométrico poligonal. CI del motor superado y prueba Chromium de la calculadora ejecutada en 390×844 y 1280×860, con recuperación JSON y exportación CSV completa incluida. La validación física de material, radio final, fuerza, apoyo y máquina no forma parte de este cierre y no se debe inferir de la animación.

- **Referencia cinemática externa:** revisión independiente de `warks1/Plegadox` documentada en `REFERENCIA_CINEMATICA_PLEGADOX.md` (commit `fe4b8fb`). Sus criterios de dirección firmada, apoyo Stop/Support, selección de borde libre y retirada condicional se reservan para la auditoría de Programación 3D y Simulación 2D/3D; no se mezclan repositorios ni se da por validada la transferencia física.

## Cambios realizados en esta tanda

- Agenda: `agenda-core.js` evita declarar conflictos entre trabajos sin operario asignado. Los nombres de operario se comparan sin distinguir mayúsculas/minúsculas. La UI permite restaurar una copia JSON validada si la lectura local falló y genera IDs incluso sin `crypto.randomUUID`. Pruebas en `tests/workshop-core.test.cjs` y `tests/agenda-production-browser.py`.
- Producción: `tooling-optimizer.js` rechaza tiempos medidos negativos, infinitos o no numéricos, IDs duplicados y cantidades que exceden el entero seguro. Pruebas en `tests/tooling-optimizer.test.cjs` y `tests/agenda-production-browser.py`.
- Curva perfecta: `curve-core.js` neutraliza valores de texto que podrían ejecutarse como fórmulas al abrir CSV; mantiene las cadenas numéricas negativas como números. La UI permite recuperar desde JSON validado. Pruebas en `tests/workshop-core.test.cjs` y `tests/calculator-navigation-browser.py`.
- Proyectos: la vinculación del programa actual pasa por `linkProjectPlan`, valida geometría y ancho, y persiste ambos. Los datos locales dañados ya no se sobrescriben silenciosamente: el módulo ofrece exportar la cadena original recuperable y bloquea altas/vínculos mientras exista el problema. Pruebas estáticas en `tests/project-recovery-errors.test.cjs`.

## Pendiente de verificación al registrar esta revisión

La rama `main` debe comprobarse por SHA después de cada cambio. Las ejecuciones de navegador y Pages pueden seguir activas o ser sustituidas por commits posteriores. No se debe marcar ningún módulo cerrado hasta que la ejecución correspondiente al SHA vigente termine correctamente.


## Última verificación integral

- Commit de código verificado: `eac496c368474bb6e769f0d581156b026eb24b53`.
- Pruebas JavaScript del motor: **612/612 correctas, 0 fallidas**.
- Chromium: flujo Agenda/Producción y pruebas de navegación 2D/3D completadas correctamente.
- GitHub Pages: despliegue correcto para el mismo commit.
- Cobertura añadida en navegador: recuperación de Agenda, edición y solapamientos, Producción y lotes de útiles, recuperación de Curva perfecta y vínculo de proyecto conservando el ancho 3D.

«Funcionalidad principal validada» no equivale a certificación industrial ni significa que todos los módulos estén cerrados. Los módulos 1–3 aún requieren revisar accesibilidad y límites operativos; Proyectos sigue pendiente de prueba de recuperación de almacenamiento dañado en navegador. La siguiente revisión funcional es **Planos**.
