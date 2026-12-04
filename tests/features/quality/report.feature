@e2e @p2
Feature: Informe de calidad
  Como persona que revisa la calidad del producto
  quiero un informe en el que cada gráfico responda a una pregunta concreta
  para saber de un vistazo cómo está el producto y qué ha cambiado

  @QA-014
  Scenario: Cada gráfico muestra la pregunta que responde
    Given un histórico con 3 ejecuciones
    When abro el informe
    Then veo la pregunta "¿Estamos mejor o peor que antes?"
    And veo la pregunta "¿Dónde se va el tiempo del pipeline?"
    And veo la pregunta "¿Cuánto de lo especificado está probado?"
    And veo la pregunta "¿Qué requisitos están cubiertos y cuáles fallan?"
    And cada gráfico tiene su tabla alternativa

  @QA-014
  Scenario: Con una sola ejecución la tendencia lo explica en lugar de mostrarse vacía
    Given un histórico con 1 ejecución
    When abro el informe
    Then la tendencia explica que necesita al menos 2 ejecuciones

  @QA-015
  Scenario: El informe se abre desde disco sin pedir nada a la red
    Given un histórico con 2 ejecuciones
    When abro el informe
    Then la página no ha hecho ninguna petición fuera del disco

  @QA-016
  Scenario: Un test fallido enlaza a su detalle técnico
    Given un histórico cuya última ejecución tiene un test fallido con detalle técnico
    When abro el informe
    Then el test fallido muestra el enlace "ver detalle técnico"

  @QA-016
  Scenario: Un test fallido sin detalle técnico no muestra un enlace roto
    Given un histórico cuya última ejecución tiene un test fallido sin detalle técnico
    When abro el informe
    Then el test fallido indica que no hay detalle técnico

  @QA-017
  Scenario: El informe muestra lo que han hecho los agentes
    Given un histórico cuya última ejecución tiene actuaciones de agentes
    When abro el informe
    Then veo la pregunta "¿Qué ha hecho la IA?"
    And veo la actuación "Revisor de specs · revisión de especificación"

  @QA-017
  Scenario: Sin actuaciones la sección lo explica
    Given un histórico con 1 ejecución
    When abro el informe
    Then la sección de agentes explica que todavía no hay actuaciones

  @QA-018
  Scenario: El informe dice si la tienda es usable y rápida
    Given un histórico cuya última ejecución tiene métricas de rendimiento y carga
    When abro el informe
    Then veo la pregunta "¿Es usable y rápida?"
    And la experiencia muestra un p95 de "120 ms"

  @QA-018
  Scenario: Sin métricas de rendimiento la sección lo explica
    Given un histórico con 1 ejecución
    When abro el informe
    Then la sección de experiencia explica que no hay métricas de rendimiento

  @QA-026
  Scenario: El informe dice si la tienda es segura y cumple
    Given un histórico cuya última ejecución tiene hallazgos de seguridad
    When abro el informe
    Then veo la pregunta "¿Es segura y cumple?"
    And veo la excepción aceptada "CSP: script-src unsafe-inline [10055]" con su motivo

  @QA-026
  Scenario: Sin etapa de seguridad la sección lo explica
    Given un histórico con 1 ejecución
    When abro el informe
    Then la sección de seguridad explica que no hay resultados

  @QA-053
  Scenario: El informe dice si la suite es estable
    Given un histórico en el que un test fue inestable en 2 de 3 ejecuciones
    When abro el informe
    Then veo la pregunta "¿Es estable la suite?"
    And el test "Carrito › Se conserva al recargar" aparece como inestable "2 de 3"

  @QA-053
  Scenario: Sin inestables la sección lo dice
    Given un histórico con 2 ejecuciones
    When abro el informe
    Then la sección de estabilidad dice que ningún test ha sido inestable

  @QA-054
  Scenario: El informe dice qué han reparado los agentes y avisa del defecto inyectado
    Given una ejecución con el defecto "cupon" inyectado, un fallo de producto y uno de test
    When abro el informe
    Then veo la pregunta "¿Qué han reparado los agentes?"
    And el aviso de demostración nombra el defecto "cupon"
    And el fallo "Un cupón válido descuenta" aparece como "Defecto del producto"
    And el fallo "Filtrar por categoría" aparece como "Test roto"

  @QA-036 @QA-037
  Scenario: El informe abre con la recomendación de salida y sus motivos
    Given un histórico cuya última ejecución tiene un test fallido sin detalle técnico
    When abro el informe
    Then lo primero es la pregunta "¿Podemos salir?" con la recomendación "No salir"
    And un motivo dice "Falla el requisito QA-001"
    And la comparación con la ejecución anterior muestra "Tests superados"

  @QA-037
  Scenario: Una lectura del Reportero de otra ejecución lo dice
    Given un histórico cuya lectura del Reportero es anterior a la última ejecución
    When abro el informe
    Then la lectura del Reportero dice que se escribió sobre la ejecución "#1"

  @QA-037
  Scenario: Sin lectura del Reportero la sección lo dice
    Given un histórico con 2 ejecuciones
    When abro el informe
    Then la recomendación es "Sí, se puede salir"
    And la sección dice que el Reportero todavía no ha escrito ninguna lectura

  @QA-038
  Scenario: El informe muestra los huecos por capacidad
    Given un histórico con 1 ejecución
    When abro el informe
    Then veo la pregunta "¿Dónde están los huecos?"
    And la tabla de huecos muestra "quality-pipeline" con 0 sin pruebas

  @QA-039
  Scenario: Desde el informe se abren los agentes de QA en el flujo
    Given un histórico con 2 ejecuciones
    When abro el informe
    And elijo el área "Agentes" en la barra superior
    Then estoy en el área "Agentes" con la barra común
    And veo la línea del flujo con 11 paradas y 12 agentes

  @QA-039
  Scenario: Elegir un agente resalta solo sus paradas
    Given un histórico con 2 ejecuciones
    When abro la página de agentes del informe
    And elijo al agente "Auditor de seguridad y cumplimiento"
    Then sus paradas resaltadas son "Seguridad"
    And las calles de los demás agentes quedan atenuadas
    And su ficha dice "Prioriza los hallazgos"

  @QA-039
  Scenario: La página de agentes muestra cómo fue cada etapa
    Given un histórico cuya última ejecución tiene la etapa E2E fallida
    When abro la página de agentes del informe
    Then la parada "E2E" se muestra como fallida
    And la tabla alternativa lista a los 12 agentes

  @QA-039 @a11y
  Scenario: La página de agentes es accesible
    Given un histórico con 2 ejecuciones
    When abro la página de agentes del informe
    And elijo al agente "Triaje"
    Then la página no tiene violaciones de accesibilidad graves ni críticas

  @QA-068 @smoke
  Scenario: Desde el informe se va a los planes con la misma barra
    Given un histórico con 2 ejecuciones
    When abro el informe
    And elijo el área "Planes de prueba" en la barra superior
    Then estoy en el área "Planes de prueba" con la barra común

  @QA-068
  Scenario: Las tres áreas caben en una pantalla estrecha
    Given un histórico con 2 ejecuciones
    Then ninguna de las tres áreas se sale por la derecha a 375 px

  @QA-069
  Scenario: Una pestaña se abre desde un enlace
    Given un histórico con 2 ejecuciones
    When abro el informe en la pestaña "tiempos"
    Then se muestra la pestaña "Tiempos" y las demás están ocultas

  @QA-069
  Scenario: Cada pestaña responde su pregunta
    Given un histórico con 3 ejecuciones
    When abro el informe
    Then cada pestaña muestra su contenido con su pregunta

  @QA-069 @a11y
  Scenario: El informe en pestañas es accesible
    Given un histórico con 2 ejecuciones
    When abro el informe
    Then la página no tiene violaciones de accesibilidad graves ni críticas

  @QA-070
  Scenario: El resumen muestra los indicadores principales
    Given un histórico cuya última ejecución en verde fue hace 3 días y las posteriores fallaron
    When abro el informe
    Then veo los ocho indicadores principales
    And el indicador "Días en rojo" dice "3 días"
    And el indicador "Tasa de éxito del pipeline" dice "33 %"

  @QA-071
  Scenario: Las ejecuciones se filtran por tipo y se ve su detalle
    Given un histórico con ejecuciones de push y nocturnas
    When abro el informe
    And en Ejecuciones elijo el tipo "Nocturna"
    Then solo veo 2 ejecuciones de tipo "nocturna"
    When elijo la ejecución "#5"
    Then su detalle muestra sus etapas y su resultado "Rojo"

  @QA-071
  Scenario: Las ejecuciones antiguas aparecen sin tipo
    Given un histórico con ejecuciones de push y nocturnas
    When abro el informe
    And en Ejecuciones elijo el tipo "Sin dato"
    Then solo veo 1 ejecuciones de tipo "sin-dato"

  @QA-072
  Scenario: Tiempos dice la duración típica y la peor habitual
    Given un histórico con duraciones de "90, 150, 200, 250" segundos
    When abro el informe en la pestaña "tiempos"
    Then Tiempos muestra la mediana "2 min 30 s" y el percentil 95 "4 min 10 s"

  @QA-072
  Scenario: Con una sola ejecución la mediana y el p95 son su duración
    Given un histórico con duraciones de "150" segundos
    When abro el informe en la pestaña "tiempos"
    Then Tiempos muestra la mediana "2 min 30 s" y el percentil 95 "2 min 30 s"
