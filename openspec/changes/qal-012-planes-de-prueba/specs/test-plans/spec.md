# Spec Delta — test-plans

## ADDED Requirements

### Requirement: QA-058 Estrategia de pruebas generada en caja negra
El Estratega de pruebas SHALL generar una estrategia de pruebas v1 de una aplicación a partir únicamente de lo que observa en el navegador, sin leer su código, sus especificaciones ni sus pruebas. Entrega el mapa de la aplicación, la estrategia, los planes de humo, regresión, E2E, aceptación y exploratorias, y la duración de la exploración.

#### Scenario: Entrega completa
- **WHEN** se comprueba la carpeta `test-plans/`
- **THEN** contiene el mapa (pantallas, flujos y roles), la duración de la exploración y al menos un caso de cada tipología
- **AND** la estrategia tiene alcance, riesgos, tipologías, criterios de entrada y salida, entornos y datos, roles, y lo que no se ha podido deducir

#### Scenario: La caja negra está en la definición
- **WHEN** se revisa la definición del Estratega
- **THEN** su sección Prohibido le impide leer el código, las especificaciones y las pruebas de la aplicación, y aprobar casos

### Requirement: QA-059 Plantilla de los casos de prueba
Cada caso de `test-plans/casos/` SHALL cumplir la plantilla de `test-plans/README.md`: cabecera completa, precondiciones y pasos con resultado esperado (misión, duración e ideas en las exploratorias; rol y criterios de aceptación en aceptación). El ID SHALL ser único, coincidir con el fichero y llevar el prefijo de su tipología, y la pantalla de origen SHALL existir en el mapa.

#### Scenario: Casos válidos
- **WHEN** se ejecuta la etapa de análisis estático
- **THEN** la comprobación de los planes de prueba pasa

#### Scenario: Caso incompleto
- **GIVEN** un caso de regresión sin resultado esperado en un paso
- **WHEN** se validan los planes
- **THEN** la validación falla nombrando el fichero y el paso

#### Scenario: Texto que el gestor no mostraría
- **GIVEN** un caso con una precondición escrita como párrafo, que el gestor no mostraría (solo muestra listas, y tablas en los datos de prueba)
- **WHEN** se validan los planes
- **THEN** la validación falla nombrando el fichero y el texto

#### Scenario: Pantalla de origen desconocida
- **GIVEN** un caso cuya pantalla no está en el mapa
- **WHEN** se validan los planes
- **THEN** la validación falla nombrando el caso y la pantalla

### Requirement: QA-060 Gobierno humano de los casos
Un caso SHALL pasar por los estados `generado`, `revisado` y `aprobado`, en ese orden. `revisado` SHALL llevar quién revisó y cuándo; `aprobado`, además, quién aprobó y cuándo. Ni la revisión ni la aprobación SHALL estar firmadas por un agente.

#### Scenario: Caso aprobado por una persona
- **WHEN** un caso aprobado lleva el nombre de la persona y la fecha de su revisión y de su aprobación
- **THEN** la validación lo acepta

#### Scenario: Aprobación firmada por un agente
- **GIVEN** un caso cuyo `aprobado_por` es el Estratega
- **WHEN** se validan los planes
- **THEN** la validación falla: un agente no aprueba

#### Scenario: Aprobación sin revisión
- **GIVEN** un caso `aprobado` sin `revisado_por`
- **WHEN** se validan los planes
- **THEN** la validación falla nombrando el caso

### Requirement: QA-061 Gestor de planes de prueba
El gestor de planes SHALL ser una página estática, generada desde `test-plans/`, que funcione abierta desde disco y con `npm run plans` en el puerto 3430, sin red. Muestra:
- la estrategia;
- el mapa de la aplicación con sus capturas;
- los planes, con filtros por tipología, prioridad, módulo y estado;
- cada caso paso a paso, con sus datos de prueba (también los que van en tabla).

El informe de calidad SHALL enlazarla.

#### Scenario: Filtrar por tipología
- **WHEN** abro el gestor y elijo la tipología "Humo"
- **THEN** solo veo casos de humo y el contador coincide con los ficheros de `test-plans/casos/humo/`

#### Scenario: Leer un caso
- **WHEN** abro un caso de regresión
- **THEN** veo sus precondiciones, su técnica, su pantalla de origen y cada paso con su resultado esperado

#### Scenario: Datos de prueba en tabla
- **WHEN** abro un caso cuyos datos de prueba son una tabla de decisión
- **THEN** veo la tabla con su cabecera y todas sus filas

#### Scenario: Sin red
- **WHEN** abro el gestor desde disco
- **THEN** no hace ninguna petición fuera del propio fichero

#### Scenario: Accesible
- **WHEN** recorro el gestor
- **THEN** no tiene violaciones de accesibilidad graves ni críticas

### Requirement: QA-062 Ciclo de ejecución manual
El gestor SHALL permitir crear un ciclo de ejecución a partir de un plan y marcar cada caso como pasa, falla, bloqueado o no ejecutado, con comentario, mostrando el avance. El ciclo SHALL guardarse en el navegador; es una demostración, no un sistema multiusuario.

#### Scenario: Ejecutar un ciclo de humo
- **WHEN** creo un ciclo de humo y marco un caso como pasa y otro como falla con un comentario
- **THEN** el avance muestra 2 ejecutados, 1 pasa y 1 falla

#### Scenario: El ciclo sobrevive a recargar
- **WHEN** recargo la página
- **THEN** el ciclo conserva sus resultados

### Requirement: QA-063 Exportación a Excel
El gestor SHALL exportar los casos, y los resultados de un ciclo, a CSV que abra Excel sin perder acentos, con columnas compatibles con la importación de los gestores de pruebas habituales: ID, título, tipología, prioridad, módulo, precondiciones, paso, resultado esperado, estado y, en un ciclo, resultado y comentario.

#### Scenario: Exportar los casos
- **WHEN** exporto los casos de humo
- **THEN** obtengo un CSV con una fila por paso y las columnas acordadas

#### Scenario: Caracteres especiales
- **GIVEN** un paso con comillas, punto y coma y saltos de línea
- **WHEN** se exporta
- **THEN** la celda conserva el texto tal cual y el fichero empieza con la marca UTF-8

### Requirement: QA-064 Cobertura descubierta frente a especificada
El gestor SHALL mostrar cuántos requisitos especificados de la aplicación cubren los casos generados en caja negra, cuáles no y por qué. La correspondencia caso → requisito SHALL estar en `test-plans/cobertura.json`, preparada por alguien distinto del Estratega, y el gestor SHALL indicar si una persona la ha revisado. El cálculo SHALL ser determinista.

#### Scenario: Requisitos descubiertos
- **WHEN** se calcula la cobertura con la correspondencia
- **THEN** cada requisito del catálogo de la tienda aparece como descubierto (con sus casos) o no descubierto (con su motivo)

#### Scenario: Requisito inexistente en la correspondencia
- **GIVEN** una correspondencia que cita un requisito que no existe
- **WHEN** se validan los planes
- **THEN** la validación falla nombrando el requisito
