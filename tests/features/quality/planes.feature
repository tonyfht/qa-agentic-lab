@e2e @p1
Feature: Gestor de planes de prueba
  Como equipo que hoy prueba sin plan documentado
  quiero leer, filtrar, ejecutar y exportar los planes que generó el Estratega
  para pasar de no tener nada a un plan de pruebas gobernado

  @QA-061 @smoke
  Scenario: Filtrar por tipología muestra solo ese plan
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And elijo la tipología "Humo"
    Then solo veo casos de humo, tantos como ficheros hay en "humo"

  @QA-061
  Scenario: Un caso de regresión se lee paso a paso
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And elijo la tipología "Regresión"
    And abro el primer caso de la lista
    Then el caso muestra precondiciones, técnica, pantalla de origen y cada paso con su resultado esperado

  @QA-061
  Scenario: Un caso con tabla de decisión muestra su tabla de datos
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And elijo la tipología "Regresión"
    And abro el caso "REG-016"
    Then el caso muestra su tabla de datos de prueba con todas sus filas

  @QA-061
  Scenario: El gestor funciona desde disco sin red
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And recorro todas sus secciones
    Then el gestor no ha hecho peticiones fuera del propio fichero

  @QA-061
  Scenario: Desde el informe se abre el gestor de planes
    Given un histórico con 2 ejecuciones
    When abro el informe
    Then el informe enlaza a "Planes de prueba"

  @QA-062
  Scenario: Ejecutar un ciclo de humo y conservarlo al recargar
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And creo el ciclo "Humo, versión 2.3" del plan "Humo"
    And marco el primer caso como "Pasa"
    And marco el segundo caso como "Falla" con el comentario "El total no cuadra"
    Then el avance del ciclo dice "2 de"
    And el avance del ciclo dice "1 pasa · 1 falla"
    When recargo la página
    Then el avance del ciclo dice "1 pasa · 1 falla"

  @QA-063
  Scenario: Exportar los casos de humo a Excel
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And elijo la tipología "Humo"
    And exporto los casos
    Then descargo un CSV con la marca UTF-8 y una fila por paso de humo

  @QA-064 @p2
  Scenario: La cobertura dice qué descubrió y qué se le escapó
    Given el gestor de planes generado desde test-plans
    When abro la sección "Cobertura" del gestor
    Then veo cuántos requisitos funcionales descubrió de los especificados
    And cada requisito no descubierto lleva su motivo

  @QA-061 @a11y @p2
  Scenario: El gestor de planes es accesible
    Given el gestor de planes generado desde test-plans
    When abro el gestor de planes
    And elijo la tipología "Aceptación"
    Then la página no tiene violaciones de accesibilidad graves ni críticas
