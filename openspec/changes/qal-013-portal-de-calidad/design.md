# Design — QAL-013 Un portal de calidad

## Contexto

Tres páginas estáticas generadas por `report/build.ts`, que comparten carpeta de publicación pero no estructura:

- `index.html` + `report.js` (524 líneas, once secciones en un único scroll);
- `agentes.html` + `agentes.js`;
- `planes/` (generado por `plans/build.ts`, con su propia navegación lateral).

El histórico publicado (69 ejecuciones de `main`) ya tiene, por ejecución, las etapas con su duración, cada test con
etapa, etiquetas, reintentos y duración, los requisitos, las métricas de experiencia, los hallazgos y las
actuaciones de los agentes. Lo único que falta es qué disparó la ejecución.

## Dirección visual (a confirmar)

Se mantiene la identidad del laboratorio: logo, añil `--brand` y paleta semántica actual de estados. El salto de
calidad viene de la estructura, no de un cambio de marca:

- barra superior fija con las tres áreas;
- pestañas dentro de Calidad;
- indicadores grandes arriba;
- tarjetas con más aire y jerarquía tipográfica clara.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [logo] QA Agentic Lab   Calidad · Planes de prueba · Agentes   #111 main ◐  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Resumen │ Ejecuciones │ Tendencias │ Tiempos │ Cobertura │ Exp. y seg. │ … │
├──────────────────────────────────────────────────────────────────────────────┤
│ ┌─ ¿Podemos salir? ──────────────────┐  ┌─ Frente a la anterior ─────────┐ │
│ │ ✕ No salir                          │  │ tests · requisitos · duración  │ │
│ │ · Seguridad: npm audit (ws)         │  │ Lectura del Reportero (#111)   │ │
│ └─────────────────────────────────────┘  └────────────────────────────────┘ │
│ ┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐           │
│ │99,8 %││113/  ││91 %  ││3 días││182 s ││0 %   ││  1   ││ 100  │           │
│ │tests ││113   ││éxito ││en    ││p50   ││inest.││bloq. ││Light-│           │
│ │ ▁▂▃▅ ││ ▅▅▅▅ ││ ▇▇▆▅ ││rojo  ││157 s ││ ▁▁▁▁ ││ ▁▁▁▇ ││house │           │
│ └──────┘└──────┘└──────┘└──────┘└──────┘└──────┘└──────┘└──────┘           │
│ Pipeline: 1 Estático ✓ → 2 Build ✓ → 3 E2E ✓ → 4 Rend. ✓ → 5 Seg. ✕ → 6 ✓ │
└──────────────────────────────────────────────────────────────────────────────┘
```

En móvil, las áreas pasan a un menú, las pestañas se desplazan en horizontal dentro de su propia barra y los
indicadores van en una rejilla de dos columnas.

## Decisiones

### 1. Un portal sin framework ni servidor

- Las tres áreas siguen siendo HTML estático generado.
- La barra común es un fragmento compartido (`report/template/portal.js` y `portal.css`) que los dos generadores
  copian; cada área solo declara su `data-area`.
- Así se cumplen QA-015 (mismo informe en local y publicado) y QA-061 (gestor sin red, abierto desde disco).
- Se descarta una SPA con React: añade dependencias y build para lo que resuelven un fragmento y CSS.

### 2. Pestañas con el hash de la URL

- `index.html#tiempos` abre la pestaña Tiempos; `agentes.html#agente=sanador` abre la ficha de un agente.
- Funciona desde disco, se puede enlazar desde la presentación y el botón atrás del navegador vuelve a la pestaña
  anterior.
- Las pestañas siguen el patrón ARIA *tabs*.
- Cada gráfico solo se dibuja cuando su pestaña se ve. ECharts necesita el tamaño real del contenedor.

### 3. Indicadores, módulo puro

- `report/insights.ts` calcula los indicadores con el histórico: tasa de éxito, racha, p50/p95, pirámide y demás.
- Son funciones puras con pruebas unitarias, y el resultado va a `data.js` como el resto del modelo.
- La plantilla solo pinta. El veredicto sigue en `verdict.ts`, sin cambios de reglas.

### 4. Tipo de ejecución, campo opcional

- `origin.event: 'push' | 'nocturna' | 'manual' | 'pull_request' | 'local'`, opcional.
- En CI se toma de `GITHUB_EVENT_NAME` (`schedule` → `nocturna`, `workflow_dispatch` → `manual`); en local es
  `local`.
- La regla del esquema es que los campos nuevos son opcionales y no cambian de versión, así que `SCHEMA_VERSION`
  sigue en 1 y solo se regenera `schemas/`. Las 69 ejecuciones publicadas quedan como "sin dato"; las nuevas lo
  llevan desde la primera ejecución tras fusionar.
- Elegir una ejecución en la pestaña Ejecuciones muestra su detalle (etapas, fallos, enlace a GitHub Actions), no
  regenera el informe entero de esa ejecución: el modelo completo solo existe para la última.

### 5. Lectura del Reportero

Las actuaciones no guardan sobre qué ejecución se escribieron. La lectura se atribuye a la última ejecución que
empezó antes de su fecha, y es actual solo si esa es la ejecución mostrada. Si no lo es, se muestra atenuada con «Lectura de la ejecución #N, anterior a esta». La recomendación nunca queda al
lado de un texto que la contradiga sin explicación.

### 6. Entrega por partes

1. Barra común y pestañas: reubicación sin cambios de contenido.
2. Indicadores y Tiempos.
3. Tipo de ejecución y filtro de Ejecuciones.
4. Planes y Agentes dentro del portal.

Cada parte deja el pipeline en verde.

## Gherkin y tipologías por requisito

| Requisito | Tipologías |
|---|---|
| QA-068 Portal con tres áreas | `@e2e`, `@a11y` |
| QA-069 El informe en pestañas | `@e2e`, `@a11y` |
| QA-070 Indicadores principales | `@unit`, `@e2e` |
| QA-071 Tipo de ejecución | `@unit`, `@e2e` |
| QA-072 Tiempos | `@unit`, `@e2e` |
| QA-037 Lectura del Reportero | `@unit`, `@e2e` |
| QA-039 Agentes en el portal | `@e2e` |
