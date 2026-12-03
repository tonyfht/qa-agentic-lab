# Spec Delta — lab-guide

## ADDED Requirements

### Requirement: QA-066 Guion de demo de los planes de prueba
El repositorio SHALL incluir un guion de demo de cinco minutos (`docs/demo-planes.md`) para enseñar el paso "de no tener nada a un plan de pruebas gobernado" a un equipo sin CI/CD, y el README SHALL enlazarlo desde la ruta de la visita. Ni el guion ni el repositorio SHALL nombrar a clientes.

#### Scenario: Guion enlazado
- **WHEN** se lee la ruta de la visita del README
- **THEN** tiene una parada para el gestor de planes que enlaza al guion

#### Scenario: Guion completo
- **WHEN** se lee el guion
- **THEN** recorre el problema, la exploración con su tiempo medido, el mapa, la estrategia, un caso, un ciclo, la exportación y el cierre con el laboratorio completo

### Requirement: QA-067 La demo se monta en un comando
El repositorio SHALL montar la demo de los planes en cualquier ordenador con Node.js 24 y Git mediante `npm run demo`, que instala lo que falte, construye la tienda y arranca la tienda (3400) y el gestor de planes (3430) sin pasos manuales. Las instrucciones para Claude Code SHALL indicar cómo hacerlo a partir de un clon de la rama.

#### Scenario: Clon limpio
- **GIVEN** un ordenador con Node.js 24 y una copia recién clonada de la rama
- **WHEN** se ejecuta `npm run demo`
- **THEN** la tienda responde en el 3400 y el gestor de planes en el 3430

#### Scenario: Parar la demo
- **GIVEN** la demo arrancada con `npm run demo`
- **WHEN** se pulsa Ctrl+C, se cierra la ventana o la tienda o el gestor se paran solos
- **THEN** se paran los dos y quedan libres los puertos 3400 y 3430; si fue por un fallo, termina con código de error

#### Scenario: Node antiguo
- **GIVEN** un ordenador con una versión de Node.js anterior a la 24
- **WHEN** se ejecuta `npm run demo`
- **THEN** termina con un mensaje que dice qué versión hace falta y dónde descargarla, sin instalar nada
