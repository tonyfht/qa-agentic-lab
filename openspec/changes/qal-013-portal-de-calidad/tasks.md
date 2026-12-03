# Tasks — QAL-013

## 1. Barra común y pestañas

- [x] 1.1 Fragmento compartido de la barra (`report/template/portal.*`) y tokens comunes
- [x] 1.2 Informe en siete pestañas con hash en la URL, patrón ARIA *tabs* y gráficos dibujados al mostrarse
- [x] 1.3 Sin desplazamiento horizontal desde 375 px

## 2. Indicadores y tiempos

- [x] 2.1 `report/insights.ts`: tasa de éxito, racha, p50/p95, pirámide por tipología, inestables
- [x] 2.2 Fila de indicadores con variación y minigráfica en Resumen
- [x] 2.3 Pestaña Tiempos: pipeline y etapas en el tiempo, tests más lentos
- [x] 2.4 Lectura del Reportero ligada a su ejecución

## 3. Tipo de ejecución

- [x] 3.1 `origin.event` opcional en el esquema y `schemas/` regenerado
- [x] 3.2 Origen desde `GITHUB_EVENT_NAME` en CI y `local` en local
- [x] 3.3 Pestaña Ejecuciones con filtro por tipo y detalle de la ejecución elegida

## 4. Planes y Agentes en el portal

- [x] 4.1 Barra común en el gestor de planes, que sigue funcionando desde disco
- [x] 4.2 Barra común en la página de agentes

## 5. Testing

- [x] 5.1 Unitarias de indicadores, origen y regla del Reportero
- [x] 5.2 Escenarios Gherkin de QA-068 a QA-072, QA-037 y QA-039; *steps* existentes ajustados a la navegación
- [x] 5.3 Accesibilidad de las tres áreas y ancho de 375 px sin desplazamiento horizontal
- [x] 5.4 `npm run qa` en verde salvo `npm audit` (`ws`), que ya bloquea `main` y se corrige aparte

## 6. Guía

- [x] 6.1 README (capturas, ruta de la visita) y `docs/demo-planes.md` con los enlaces directos
- [x] 6.2 Siguiente ID libre en `openspec/README.md`
