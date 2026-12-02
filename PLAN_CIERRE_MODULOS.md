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
| 1 | Agenda | EN REVISIÓN | Flujo completo de alta/edición, filtros, solapes, importación/exportación, persistencia y accesibilidad. Corregido el falso conflicto cuando falta operario; comparación de operarios sin distinguir mayúsculas. |
| 2 | Producción | EN REVISIÓN | Seguimiento conectado a Agenda, cambios de estado, recuperación de errores de almacenamiento y preparación de lotes de útiles. El agrupador no certifica compatibilidad física. |
| 3 | Curva perfecta | EN REVISIÓN | Validación de parámetros, geometría por golpes, marcas, reproducción, importación/exportación y límites de proceso. Añadida protección CSV frente a fórmulas; CI de esa prueba pendiente de quedar verde. |
| 4 | Proyectos | EN REVISIÓN | Corregido el vínculo del programa actual para guardar también el ancho real del editor. Si la copia local está dañada, se bloquean escrituras y se permite exportar el JSON original recuperable. Pendiente prueba de navegador específica de recuperación y cierre de todos los flujos. |
| 5 | Planos | PENDIENTE | Biblioteca local, clientes, importación, PDF/DXF, exportación y trazabilidad; no fingir conversión CAD no soportada. |
| 6 | Programación 2D | PENDIENTE | Edición, medidas, signos, orden, topes, guardado, desarrollo y coherencia de datos. |
| 7 | Programación 3D | PENDIENTE | Geometría y sincronización con 2D, anchura, herramientas y selección de paso. |
| 8 | Simulación 2D | PENDIENTE | Secuencia y orientaciones, límites del contacto y diagnóstico de colisiones nominales. |
| 9 | Simulación 3D | PENDIENTE | Máquina V85, cinemática rígida, transferencia entre golpes, barridos y colisiones. |
| 10 | Utillaje | PENDIENTE | Catálogos, referencias, geometría, adaptadores, alturas y trazabilidad de cotas. |
| 11 | Materiales | PENDIENTE | Datos de material con fuentes, unidades y propiedades no inventadas. |
| 12 | Máquinas | PENDIENTE | Configuraciones y cotas de máquinas; gemelo V85 no se declara calibrado sin completar datos. |
| 13 | Calculadora de plegado | PENDIENTE | Hipótesis de desarrollo, radios, factor K y coherencia con el programa. |
| 14 | Fuerza de plegado | PENDIENTE | Fórmula, unidades, límites y separación entre estimación y capacidad certificada. |
| 15 | Comparador de V | PENDIENTE | Motor de comparación, geometría y criterios trazables; no recomendar por regla genérica sin advertencias. |
| 16 | Ajustes | PENDIENTE | Preferencias, persistencia, accesibilidad y comportamiento responsive. |
| 17 | Acerca de | PENDIENTE | Identidad, autoría, versión y estado real del software. |
| 18 | Inicio / Dashboard | PRESERVAR Y AUDITAR | No rediseñar la composición aprobada sin permiso; revisar controles y coherencia de datos. |

## Cambios realizados en esta tanda

- Agenda: `agenda-core.js` evita declarar conflictos entre trabajos sin operario asignado. Los nombres de operario se comparan sin distinguir mayúsculas/minúsculas. Prueba añadida en `tests/workshop-core.test.cjs`.
- Producción: `tooling-optimizer.js` rechaza tiempos medidos negativos, infinitos o no numéricos en lugar de presentarlos como «no configurados». Prueba añadida en `tests/tooling-optimizer.test.cjs`.
- Curva perfecta: `curve-core.js` neutraliza valores de texto que podrían ejecutarse como fórmulas al abrir CSV; mantiene las cadenas numéricas negativas como números. Prueba en `tests/workshop-core.test.cjs`.
- Proyectos: la vinculación del programa actual pasa por `linkProjectPlan`, valida geometría y ancho, y persiste ambos. Los datos locales dañados ya no se sobrescriben silenciosamente: el módulo ofrece exportar la cadena original recuperable y bloquea altas/vínculos mientras exista el problema. Pruebas estáticas en `tests/project-recovery-errors.test.cjs`.

## Pendiente de verificación al registrar esta revisión

La rama `main` debe comprobarse por SHA después de cada cambio. Las ejecuciones de navegador y Pages pueden seguir activas o ser sustituidas por commits posteriores. No se debe marcar ningún módulo cerrado hasta que la ejecución correspondiente al SHA vigente termine correctamente.
