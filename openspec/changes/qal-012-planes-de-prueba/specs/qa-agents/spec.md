# Spec Delta — qa-agents

## ADDED Requirements

### Requirement: QA-065 Estratega de pruebas
El Estratega de pruebas SHALL estar en el registro de agentes, el primero del ciclo, con su definición versionada. Trabaja en caja negra, entrega todos los casos en estado `generado` y registra cada actuación en `qa/agents/actions.ndjson` con la duración de la exploración.

#### Scenario: El Estratega en el registro
- **WHEN** se comprueba el registro de agentes
- **THEN** el Estratega es el primero, con familia de diseño y paradas de requisitos y diseño

#### Scenario: Actuación registrada
- **WHEN** el Estratega entrega una estrategia
- **THEN** el registro de actuaciones tiene una línea suya con las pantallas descubiertas, los casos por tipología y la duración

## MODIFIED Requirements

### Requirement: QA-057 Cada agente declara qué hace y dónde interviene
Cada agente del registro SHALL declarar:
- un resumen de una frase de lo que hace;
- lo que tiene prohibido, en una frase;
- su familia (requisitos y diseño, automatización, auditoría, operación o salida);
- al menos una parada del flujo, sin repetir, entre las definidas.

El informe y la página de agentes SHALL leer esos datos del registro, sin copiarlos.

#### Scenario: Registro completo
- **WHEN** se comprueba el registro
- **THEN** los 12 agentes tienen resumen, prohibición, familia y paradas válidas

#### Scenario: Parada desconocida
- **GIVEN** un agente con una parada que no está en el flujo
- **WHEN** se ejecutan las pruebas
- **THEN** la prueba falla nombrando al agente y la parada
