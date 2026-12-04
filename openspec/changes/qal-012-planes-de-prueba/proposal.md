# QAL-012 — De no tener nada a un plan de pruebas gobernado

**Estado:** aprobado por el fundador (2026-11-30) · **Fecha:** 2026-11-30 · **Tipo:** IA + guía + nueva vista

## Why

Muchos equipos prueban sin plan de pruebas documentado. Les falta:
- una estrategia escrita;
- casos definidos por tipología: humo, regresión, E2E, aceptación de usuario;
- un sitio donde gestionarlos y registrar qué se ha ejecutado.

Esto pasa sobre todo cuando prueban un proveedor externo y usuarios de negocio, y no hay CI/CD. Para esos equipos, el
laboratorio completo (pipeline, gates, 11 agentes) es el destino, pero no el primer paso: abruma.

El primer paso que sí pueden absorber es este: **sin documentación funcional previa, la IA recorre la aplicación de
punta a punta y entrega una estrategia de pruebas v1.** Esa estrategia es:
- en lenguaje natural;
- organizada por tipología;
- lista para que la ejecuten personas;
- revisable y aprobable por quien conoce el negocio.

Hoy el laboratorio no lo enseña. Sus agentes de diseño parten de specs que ya existen.

## What Changes

### 1. Agente nuevo: Estratega de pruebas (`qa-estratega`)

Trabaja **en caja negra**. Solo recibe la URL de la aplicación y, si los hay, usuarios de prueba. No lee el código, las
specs ni los `.feature` de la tienda.

**Explora con el navegador** (Playwright MCP / `playwright-test-planner`):
- pantallas;
- formularios y sus validaciones;
- flujos, roles y mensajes de error.

**Entrega, versionado en `test-plans/`:**
- **Mapa de la aplicación** (`mapa.json`): lo descubierto, con capturas.
- **Estrategia de pruebas** (`estrategia.md`), inspirada en ISO/IEC/IEEE 29119-3. Recoge:
  - alcance y fuera de alcance;
  - análisis de riesgos (impacto × probabilidad);
  - tipologías y su propósito;
  - criterios de entrada y salida;
  - entornos y datos de prueba;
  - roles;
  - lo que **no** ha podido deducir y necesita a alguien funcional.
- **Planes por tipología**, un fichero Markdown por caso:

| Plan | Propósito | Lo ejecuta |
|---|---|---|
| **Humo** | Lo crítico arranca y funciona; unos 10 casos en 15 minutos | QA, tras cada despliegue |
| **Regresión** | No se ha roto nada; por módulo y priorizado por riesgo | QA |
| **E2E** | Procesos de negocio completos entre módulos | QA |
| **Aceptación (UAT)** | Hace lo que el negocio necesita; en lenguaje de negocio, por rol | Usuarios |
| **Exploratorias** | Sesiones guiadas con misión (*charters*) y tiempo acotado | QA con experiencia |

**Cada caso** lleva:
- ID, tipología, prioridad y riesgo cubierto;
- precondiciones y datos de prueba;
- pasos con su resultado esperado;
- técnica de diseño aplicada (valores límite, equivalencia, tabla de decisión), con el Diseñador de casos;
- **origen**: la pantalla en la que se descubrió.

**Gobierno.** Todo nace como *Generado por IA*. Pasa a *Revisado* y *Aprobado* solo por una persona, y queda
registrado quién y cuándo. El agente nunca aprueba (principio 2).

### 2. Gestor de planes de prueba (vista nueva)

Una página HTML con el aspecto de un gestor de pruebas típico. Se genera desde `test-plans/`:
- **Estrategia:** el documento, legible y con índice.
- **Mapa de la aplicación:** lo que descubrió el agente, con capturas. Demuestra el "sin documentación previa".
- **Planes y casos:**
  - filtros por tipología, prioridad, módulo y estado de gobierno;
  - cada caso se lee paso a paso, con su flujo dibujado.
- **Ciclo de ejecución:**
  - una persona crea un ciclo (p. ej. "Humo, versión 2.3");
  - marca cada caso como pasa, falla, bloqueado o no ejecutado, con comentario;
  - ve el avance.

  Se guarda en el navegador. Es una maqueta de gestión, no un producto.
- **Exportar a Excel/CSV** los casos y los resultados del ciclo, con columnas compatibles con la importación de los
  gestores habituales.
- **Sin servidor ni red:**
  - funciona abierta desde disco y con `npm run plans` (puerto nuevo **3430**);
  - el informe de calidad la enlaza.

### 3. La prueba de que funciona: lo descubierto frente a lo especificado

Como la tienda sí tiene specs con IDs, se mide cuántos requisitos reales ha cubierto el Estratega **sin haberlos
leído**: "ha descubierto N de M requisitos; estos se le escaparon y por qué".
- Se calcula de forma determinista: cada caso declara qué pantalla y comportamiento prueba, y una tabla de
  correspondencia revisada por una persona lo cruza con los IDs.
- Se muestra en el gestor.
- Esa honestidad (qué no ve la IA) es lo que distingue un enfoque senior de una demo de "la IA lo hace todo".

### 4. Guion de demo de cinco minutos

`docs/demo-planes.md`:
- **El problema:** sin plan, sin casos y sin gestor.
- **La exploración:** un fragmento en vivo o la grabación, con su tiempo medido.
- **El mapa** que ha descubierto el agente.
- **La estrategia y los planes** por tipología.
- **Un caso paso a paso** y un ciclo de ejecución.
- **La exportación** a Excel.
- **El cierre:** "y este es el destino", el laboratorio completo.

En el repositorio no se nombra a ningún cliente.

## Capabilities

### New Capabilities

- `test-plans`: estrategia, mapa, planes por tipología, gobierno, gestor, ciclo de ejecución, exportación y cobertura
  descubierta (QA-058 en adelante).

### Modified Capabilities

- `qa-agents`: QA-065, el Estratega de pruebas en el registro; QA-057, doce agentes.
- `lab-guide`:
  - presentación del Estratega en el README;
  - parada nueva en la ruta de la visita;
  - guion de demo.
- `quality-report`: QA-039, la página de agentes muestra doce; el enlace al gestor va en QA-061.

## Valor para la demo

- **El paso que puede dar hoy un equipo sin CI/CD:** documentar y gobernar, no automatizar.
- **Se ve que la IA no partía de nada:** primero el mapa, después el plan.
- **Señales de oficio:**
  - estrategia con riesgos y criterios de salida;
  - técnicas de diseño declaradas;
  - gobierno humano;
  - medir lo que la IA **no** ha visto.
- **Responde a "¿y esto dónde lo meto?":** exportación a Excel y ciclo de ejecución.

## Testing scope

- **Unitarias:**
  - validación de los ficheros de `test-plans/` (campos obligatorios, tipologías y estados válidos, IDs únicos);
  - transición de gobierno (solo una persona aprueba);
  - exportación CSV;
  - cálculo de cobertura descubierta.
- **E2E del gestor:**
  - filtrar por tipología;
  - abrir un caso;
  - crear un ciclo y marcar resultados;
  - exportar.
- **Accesibilidad:** axe sin violaciones graves.
- **Static:** la definición de `qa-estratega` con sus secciones obligatorias; los ficheros de `test-plans/` válidos.
- **Riesgo:** bajo. No toca la tienda ni el pipeline existente.

## Cumplimiento de los requisitos transversales

- **RT-3:** el gestor muestra datos reales generados por el agente, no inventados.
- **RT-4:** README, ruta de la visita y guion actualizados.
- **RT-5:** el agente nuevo, presentado como los demás.

## Fuera de alcance

- Un gestor de pruebas real: multiusuario, permisos, persistencia en servidor.
- Automatizar los casos generados (eso es el laboratorio completo).
- Explorar aplicaciones de terceros desde el repositorio: el agente se demuestra sobre La Tienda en Casa (principio 7).

## Riesgos

- **Que la exploración en vivo sea lenta** → se mide primero y se elige el formato. Plan B: el resultado pregenerado
  y un fragmento grabado.
- **Que los casos generados sean genéricos** → plantilla exigente por tipología, técnicas declaradas y revisión
  humana antes de marcarlos como aprobados en la demo.
- **Que parezca un juguete** → estrategia con estructura 29119, riesgos, criterios de salida y la medida honesta de
  cobertura.

## Criterios de éxito

1. El Estratega genera, sin leer código ni specs, el mapa, la estrategia y los cinco planes de La Tienda en Casa.
2. El gestor permite leer, filtrar, ejecutar un ciclo y exportar a Excel, abierto desde disco.
3. Se muestra cuántos requisitos reales descubrió y cuáles no.
4. El guion de demo cabe en cinco minutos.

## Impact

- `.claude/agents/qa-estratega.md` y `qa/agents/registry.ts`.
- `test-plans/` (generado y versionado).
- `plans/` (generador y plantilla del gestor, script `npm run plans`).
- `report/build.ts` y `report/template/report.js` (enlace).
- `README.md`, `AGENTS.md` (puerto 3430 y agente) y `docs/demo-planes.md`.
- Pruebas unitarias y E2E.
