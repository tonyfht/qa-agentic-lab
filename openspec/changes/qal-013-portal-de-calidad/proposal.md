# QAL-013 — Un portal de calidad: informe, planes y agentes en un solo sitio

**Estado:** aprobado por el fundador (2026-12-03), tras revisar la maqueta · **Fecha:** 2026-12-03 · **Tipo:** UX/UI + informe + resultados

## Why

El laboratorio publica tres páginas que han crecido por separado:
- el **informe de calidad** (`index.html`);
- la página de **agentes** (`agentes.html`, QAL-011);
- el **gestor de planes** (`planes/`, QAL-012).

En una demo hay que enseñarlas juntas: «esto es lo que haríamos hoy con vuestra documentación, esto es el
laboratorio completo y estos son los agentes que intervienen». Hoy no se puede hacer con fluidez:

1. **No parecen un mismo producto.** Cada página tiene su cabecera y su navegación. Se salta entre ellas con un
   botón que abre otra pestaña.
2. **El informe es un único scroll de once secciones**, de "¿Podemos salir?" a "Agentes de operación". No tiene
   índice, y para enseñar una sección hay que buscarla.
3. **Faltan indicadores de QA que se esperan de un cuadro de mando:**
   - tasa de éxito del pipeline en el tiempo (hoy: 63 de 69 ejecuciones en verde);
   - días en rojo (hoy: `main` en rojo desde el 30/11);
   - duración típica frente a la peor (p50 157 s, p95 320 s);
   - evolución de cada etapa;
   - reparto de las pruebas por tipología (313 unitarias, 68 API, 67 E2E…).
   El histórico ya tiene esos datos; el informe no los enseña.
4. **No se distinguen los tipos de ejecución.** Un push a `main`, la ejecución nocturna y una manual se mezclan. El
   resultado no guarda qué la disparó.
5. **La lectura del Reportero puede contradecir la recomendación.** Hoy el informe dice "No salir" y, al lado,
   «Sí, se puede salir…», una lectura del 21/10 sobre otra ejecución. Delante de un cliente, eso resta credibilidad.
6. **En pantallas estrechas el informe se sale por la derecha.** Las tarjetas del pipeline quedan cortadas.

## What Changes

### 1. Un portal con tres áreas

Una barra superior común a las tres páginas: logo, ejecución mostrada y tema, con tres áreas:

| Área | Qué responde | URL (sin cambios) |
|---|---|---|
| **Calidad** | ¿Podemos salir? ¿Cómo evoluciona? | `index.html` |
| **Planes de prueba** | ¿Qué probamos a mano y quién lo aprueba? | `planes/` |
| **Agentes** | ¿Qué hace la IA en cada paso? | `agentes.html` |

- Se navega en la misma pestaña.
- Mismos colores, tipografía, tema claro/oscuro y pie en las tres áreas.
- Las URL no cambian, así que los enlaces del README y de las demos siguen sirviendo.

### 2. El área Calidad, en pestañas

Las once secciones de hoy se ordenan en siete pestañas. Cada una responde una pregunta, y el nombre de la pestaña
va en la URL (`#tendencias`), así que en la demo se abre directamente.

| Pestaña | Pregunta | Contenido |
|---|---|---|
| **Resumen** | ¿Podemos salir? | Recomendación, motivos, indicadores principales (punto 3) y el pipeline de la ejecución |
| **Ejecuciones** | ¿Qué ha pasado últimamente? | Tabla del histórico filtrable por tipo de ejecución (punto 4); al elegir una, su detalle: etapas, fallos y enlace a GitHub Actions |
| **Tendencias** | ¿Estamos mejor o peor? | Tasa de éxito, tests por estado, cobertura, inestables y hallazgos en el tiempo |
| **Tiempos** | ¿Dónde se va el tiempo? | Duración del pipeline (p50, p95), duración por etapa en el tiempo, los tests más lentos |
| **Cobertura** | ¿Qué está probado? | Pirámide por tipología, huecos por capacidad y trazabilidad requisito → test |
| **Experiencia y seguridad** | ¿Es usable, rápida y segura? | Lo actual de Experiencia y de Seguridad, con su evolución |
| **Estabilidad y agentes** | ¿Es fiable la suite y qué ha hecho la IA? | Inestables, cuarentena, triaje, Sanador y actuaciones de los agentes |

No se pierde ningún gráfico de hoy; se reubican. Los gráficos siguen con su pregunta y su tabla alternativa
(QA-014).

### 3. Indicadores principales de QA

En Resumen, una fila de indicadores. Cada uno lleva su valor, la diferencia con la ejecución anterior y una
minigráfica de las últimas ejecuciones:

1. Tests superados (%).
2. Requisitos cubiertos.
3. Tasa de éxito del pipeline en las últimas 30 ejecuciones.
4. Días desde el último verde o racha en verde.
5. Duración del pipeline frente a su p50.
6. Tests inestables (%).
7. Hallazgos de seguridad bloqueantes.
8. Rendimiento medio (Lighthouse).

Todos se calculan de forma determinista con el histórico; ninguno lo calcula la IA.

### 4. Tipo de ejecución

- El resultado de una ejecución guarda **qué la disparó**: `push`, `nocturna`, `manual`, `pull_request` o `local`.
- Es un campo opcional nuevo del esquema: no rompe el histórico ni cambia de versión (la regla del esquema). Las
  ejecuciones antiguas se muestran como "sin dato".
- Ejecuciones y Tendencias se filtran por tipo.
- Solo `main` publica (QA-013), así que en la web se verán `push`, `nocturna` y `manual`.

### 5. Correcciones que entran con el rediseño

- **Lectura del Reportero:** se muestra solo si es de la ejecución mostrada. Si es anterior, se indica de qué
  ejecución es y que no es la actual.
- **Ancho de pantalla:** las tres áreas se ven bien desde 375 px, sin desplazamiento horizontal.

### 6. Planes y Agentes, dentro del portal y con todo su detalle

Ganan la barra común **sin perder nada de lo que enseñan hoy**, porque es lo que el cliente tiene que recorrer en la
demo:

- **Planes de prueba**, el gestor completo:
  - resumen y cómo se ha generado;
  - estrategia con su índice;
  - mapa de la aplicación con capturas, reglas, flujos y roles;
  - planes con filtros y cada caso paso a paso (también sus tablas de datos);
  - ciclos de ejecución, exportación y cobertura descubierta.
- **Agentes**: el mapa de calles. Al elegir un agente, su ficha dice qué hace, dónde interviene, su definición, una
  muestra de su trabajo y sus actuaciones. Ya incluye al Estratega por QAL-012.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `quality-report`:
  - QA-068 Portal con tres áreas;
  - QA-069 El informe en pestañas;
  - QA-070 Indicadores principales;
  - QA-071 Tipo de ejecución;
  - QA-072 Tiempos;
  - QA-037 (lectura del Reportero ligada a su ejecución);
  - QA-039 (agentes dentro del portal).

## Valor para la demo

- **Una sola URL para todo el discurso:** «hoy, Planes de prueba; el destino, Calidad; quién lo hace, Agentes».
- Cada pestaña se abre directamente desde la presentación con su enlace (`#tiempos`, `planes/`, `agentes.html`).
- **Los indicadores que pregunta un cliente:** tasa de éxito, tiempos y tendencia. Hoy hay que deducirlos de los
  gráficos.
- **Sin contradicciones:** recomendación y lectura del Reportero dicen lo mismo, o se ve por qué no.

## Testing scope

- **Unitarias:**
  - cálculo de los indicadores: tasa de éxito, racha, p50/p95, pirámide;
  - detección del tipo de ejecución en CI y en local;
  - regla de la lectura del Reportero.
- **E2E:**
  - navegar entre las tres áreas con la barra común;
  - abrir una pestaña por URL;
  - filtrar Ejecuciones por tipo;
  - ver el detalle de una ejecución anterior.
  Los escenarios actuales del informe y del gestor se ajustan a la nueva navegación sin perder aserciones.
- **Accesibilidad:** axe sin violaciones graves en las tres áreas; las pestañas, con teclado y roles ARIA.
- **Ancho de pantalla:** las tres áreas, sin desplazamiento horizontal a 375 px. Sin líneas base visuales: el
  informe cambia con cada ejecución y una captura sería inestable.
- **Riesgo:** medio. El informe es la salida de todo el pipeline y lo verifican muchos escenarios.

## Cumplimiento de los requisitos transversales

- **RT-3:** todos los indicadores salen del histórico real, sin datos inventados.
- **RT-4:** README (capturas y ruta de la visita), `docs/demo-planes.md` y diagramas al día.

## Fuera de alcance

- Cambiar las reglas de "¿Podemos salir?" (QA-036).
- Un servidor o base de datos: el portal sigue siendo estático y funciona sin red.
- Tocar La Tienda en Casa.
- Indicadores que el histórico no tiene, como defectos escapados a producción o tiempo de reparación de defectos.

## Riesgos

- **Mucho cambio visible a la vez** → se entrega por áreas: primero la barra común y las pestañas, después los
  indicadores y el tipo de ejecución.
- **Romper escenarios existentes del informe** → se ajusta la navegación de los *steps*, no las aserciones (mismo
  criterio que el Sanador).
- **Pocas ejecuciones con tipo al principio** → el filtro dice cuántas tienen dato; las antiguas aparecen como
  "sin dato".

## Criterios de éxito

1. Desde cualquiera de las tres áreas se llega a las otras dos sin abrir pestañas nuevas.
2. Cualquier gráfico de hoy se encuentra en un máximo de dos clics.
3. Los ocho indicadores se ven en Resumen sin hacer scroll en un portátil.
4. La demo puede seguir la presentación con enlaces directos a cada pestaña.

## Impact

- `report/template/` (estructura, estilos y lógica), `report/build.ts`, `report/verdict.ts` (lectura del Reportero).
- `plans/template/` (barra común) y `report/template/agentes.*`.
- `qa/results/schema.ts` (campo opcional `origin.event`), `schemas/` regenerado, origen en `qa/lib/context.ts`.
- Escenarios y *steps* del informe, del gestor y de agentes; líneas base visuales.
- `README.md` (capturas), `docs/demo-planes.md`.
