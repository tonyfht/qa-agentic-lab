# Tasks — QAL-012

## 1. Agente y exploración

- [x] 1.1 Definición `qa-estratega.md` y plantilla `test-plans/README.md`
- [x] 1.2 Estratega en el registro de agentes (primero, familia diseño)
- [x] 1.3 Exploración en caja negra de La Tienda en Casa, con su duración medida
- [x] 1.4 Actuación registrada en `qa/agents/actions.ndjson`
- [x] 1.5 Correspondencia `cobertura.json`, preparada y firmada

## 2. Modelo y validación

- [x] 2.1 Lectura de casos (cabecera, precondiciones, pasos, criterios, misión)
- [x] 2.2 Validación de la plantilla, IDs y pantallas del mapa
- [x] 2.3 Gobierno: transiciones y firmas humanas
- [x] 2.4 Cobertura descubierta frente a especificada
- [x] 2.5 Comprobación `test-plans` en la etapa `static`

## 3. Gestor

- [x] 3.1 Generador y servidor (`npm run plans`, 3430); el informe lo genera en `planes/` y lo enlaza
- [x] 3.2 Estrategia, mapa con capturas, planes con filtros y caso paso a paso
- [x] 3.3 Ciclo de ejecución en el navegador
- [x] 3.4 Exportación CSV para Excel

## 4. Guía

- [x] 4.1 README: presentación del Estratega, parada de la visita, 12 agentes
- [x] 4.2 AGENTS.md: agente, estructura y puerto 3430
- [x] 4.3 Guion `docs/demo-planes.md`
- [x] 4.4 Montaje en un comando: `npm run demo` e instrucciones para Claude Code (CLAUDE.md)

## 5. Pruebas

- [x] 5.1 Unitarias: lectura, plantilla, gobierno, cobertura, CSV
- [x] 5.2 E2E del gestor: filtros, caso, ciclo, exportación, sin red, accesibilidad
- [ ] 5.3 `npm run qa` en verde
