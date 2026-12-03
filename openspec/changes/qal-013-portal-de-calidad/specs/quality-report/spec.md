# Spec Delta — quality-report

## ADDED Requirements

### Requirement: QA-068 Portal con tres áreas
El informe de calidad, el gestor de planes y la página de agentes SHALL compartir una barra superior con las áreas Calidad, Planes de prueba y Agentes, que navegue entre ellas en la misma pestaña, con los mismos colores, tema y pie. Las URL de las tres SHALL mantenerse. Las tres SHALL verse sin desplazamiento horizontal desde 375 px de ancho y funcionar abiertas desde disco.

#### Scenario: Ir del informe a los planes
- **WHEN** en el informe elijo "Planes de prueba" en la barra superior
- **THEN** se abre el gestor de planes en la misma pestaña con la misma barra y "Planes de prueba" marcada como actual

#### Scenario: Pantalla estrecha
- **GIVEN** una ventana de 375 px de ancho
- **WHEN** abro cualquiera de las tres áreas
- **THEN** la página no tiene desplazamiento horizontal

### Requirement: QA-069 El informe en pestañas
El área Calidad SHALL organizarse en las pestañas Resumen, Ejecuciones, Tendencias, Tiempos, Cobertura, Experiencia y seguridad, y Estabilidad y agentes, con todos los gráficos actuales. La pestaña abierta SHALL reflejarse en la URL y poder abrirse desde un enlace. Las pestañas SHALL manejarse con teclado.

#### Scenario: Abrir una pestaña por enlace
- **WHEN** abro `index.html#tiempos`
- **THEN** se muestra la pestaña Tiempos y las demás quedan ocultas

#### Scenario: Ningún gráfico se pierde
- **WHEN** recorro todas las pestañas
- **THEN** encuentro cada gráfico del informe anterior con su pregunta y su tabla alternativa

### Requirement: QA-070 Indicadores principales
La pestaña Resumen SHALL mostrar como indicadores, con su variación frente a la ejecución anterior y una minigráfica de las últimas ejecuciones:
- tests superados;
- requisitos cubiertos;
- tasa de éxito del pipeline en las últimas 30 ejecuciones;
- días en rojo o racha en verde;
- duración frente a su mediana;
- porcentaje de inestables;
- hallazgos bloqueantes;
- rendimiento medio.

Todos SHALL calcularse de forma determinista con el histórico.

#### Scenario: Tasa de éxito
- **GIVEN** un histórico de 30 ejecuciones con 27 en verde
- **WHEN** se abre el informe
- **THEN** el indicador de tasa de éxito muestra 90 %

#### Scenario: Días en rojo
- **GIVEN** un histórico cuya última ejecución en verde fue hace 3 días y las posteriores fallaron
- **WHEN** se abre el informe
- **THEN** el indicador dice que el pipeline lleva 3 días en rojo

### Requirement: QA-071 Tipo de ejecución
El resultado de una ejecución SHALL guardar qué la disparó: push, nocturna, manual, pull_request o local, en un campo opcional del esquema. Las ejecuciones anteriores al campo SHALL mostrarse como "sin dato". La pestaña Ejecuciones SHALL listar el histórico filtrable por tipo y, al elegir una ejecución, mostrar su detalle: etapas, duración, tests fallidos y enlace a GitHub Actions.

#### Scenario: Ejecución nocturna
- **GIVEN** una ejecución lanzada por la programación diaria de CI
- **WHEN** se genera su resultado
- **THEN** su tipo es "nocturna"

#### Scenario: Histórico antiguo
- **GIVEN** un histórico con ejecuciones que no guardan qué las disparó
- **WHEN** se genera el informe
- **THEN** esas ejecuciones aparecen con tipo "sin dato" y el informe se genera sin error

#### Scenario: Filtrar por tipo
- **WHEN** en Ejecuciones elijo el tipo "nocturna"
- **THEN** solo veo ejecuciones nocturnas y el contador coincide con las del histórico

### Requirement: QA-072 Tiempos
La pestaña Tiempos SHALL responder "¿Dónde se va el tiempo?" con la duración del pipeline en el tiempo (con su mediana y su percentil 95), la duración de cada etapa en el tiempo y los tests más lentos de la ejecución.

#### Scenario: Percentiles
- **GIVEN** un histórico de ejecuciones con duraciones conocidas
- **WHEN** se abre la pestaña Tiempos
- **THEN** la mediana y el percentil 95 mostrados coinciden con los calculados sobre esas duraciones

#### Scenario: Una sola ejecución
- **GIVEN** un histórico con una sola ejecución
- **WHEN** se abre la pestaña Tiempos
- **THEN** la mediana y el percentil 95 son la duración de esa ejecución

## MODIFIED Requirements

### Requirement: QA-037 Resumen ejecutivo
El informe SHALL abrir con la sección "¿Podemos salir?", que muestre la recomendación con sus motivos, la comparación con la ejecución anterior (tests superados, requisitos cubiertos, hallazgos bloqueantes y duración) y la última lectura del Reportero con su fecha. Si esa lectura no es de la ejecución mostrada, SHALL indicar de qué ejecución es. La recomendación SHALL presentarse como recomendación, no como decisión. El resumen de la ejecución en GitHub Actions SHALL incluir la recomendación y sus motivos.

#### Scenario: Informe con veredicto
- **WHEN** se abre el informe de una ejecución en verde
- **THEN** lo primero tras la cabecera es "¿Podemos salir?" con "Sí, se puede salir" y sus motivos

#### Scenario: Sin lectura del Reportero
- **GIVEN** un histórico sin actuaciones del Reportero
- **WHEN** se abre el informe
- **THEN** la sección lo dice en lugar de mostrar una lectura vacía

#### Scenario: Lectura de otra ejecución
- **GIVEN** una lectura del Reportero escrita sobre una ejecución anterior a la mostrada
- **WHEN** se abre el informe
- **THEN** la lectura indica la ejecución a la que se refiere y que no es la actual

### Requirement: QA-039 Agentes en el flujo
La página de agentes SHALL ser el área Agentes del portal (QA-068). SHALL mostrar la línea del flujo con el estado de cada etapa en la ejecución, una calle por agente con sus paradas según el registro y una ficha por agente. Al elegir un agente, SHALL resaltar sus paradas y atenuar a los demás. SHALL funcionar sin red y con teclado, con una tabla alternativa.

#### Scenario: Abrir la página desde el informe
- **WHEN** elijo "Agentes" en la barra superior del informe
- **THEN** se abre la página de agentes en la misma pestaña con la línea del flujo y los 12 agentes

#### Scenario: Elegir un agente
- **WHEN** elijo "Auditor de seguridad y cumplimiento"
- **THEN** solo la parada "Seguridad" queda marcada como suya, las calles de los demás agentes se atenúan y su ficha dice qué hace

#### Scenario: Estado de las etapas
- **GIVEN** una ejecución en la que falló la etapa "Smoke y E2E"
- **WHEN** abro la página de agentes
- **THEN** la parada "E2E" se muestra como fallida

#### Scenario: Alternativa accesible
- **WHEN** abro la tabla alternativa
- **THEN** cada agente aparece con las paradas en las que interviene
