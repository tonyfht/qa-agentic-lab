# Guion de demo: de no tener nada a un plan de pruebas gobernado

Cinco minutos para un equipo que **hoy prueba sin plan documentado**: sin casos por tipología, sin gestor de pruebas y
sin CI/CD. Aquí no se enseña automatización ni pipeline; se enseña el primer paso que sí pueden dar mañana.

## Montarlo en cualquier ordenador

Hace falta [Node.js 24](https://nodejs.org) y Git. La primera vez descarga dependencias y Chromium, así que conviene
hacerlo antes del día de la demo con conexión. Con un solo comando:

```bash
git clone -b change/qal-012-planes-de-prueba https://github.com/tonyfht/qa-agentic-lab.git && cd qa-agentic-lab && npm run demo
```

Con [Claude Code](https://claude.com/claude-code), en una carpeta vacía, basta con pedirlo:

> Clona la rama `change/qal-012-planes-de-prueba` de https://github.com/tonyfht/qa-agentic-lab y levántame el
> entorno de la demo.

`npm run demo` hace todo lo demás:
- comprueba Node;
- instala lo que falte (solo la primera vez);
- prepara Chromium y construye la tienda;
- arranca la tienda (<http://localhost:3400>) y el gestor de planes (<http://localhost:3430>);
- abre el gestor en el navegador.

Ctrl+C lo para todo. Las siguientes veces, `npm run demo -- --sin-build` arranca en segundos.

El gestor también funciona sin servidor ni red: abre `reports/planes/index.html` desde disco después de un primer
`npm run demo`.

Sin instalar nada, el mismo gestor está publicado dentro del portal de calidad:
<https://tonyfht.github.io/qa-agentic-lab/planes/>.

## Antes de empezar

- Entorno levantado con `npm run demo`.
- **Para el fragmento en vivo:** una sesión de Claude Code en el repositorio con el servidor MCP de Playwright
  ([`.mcp.json`](../.mcp.json)) ya arrancado. Haz una pasada antes, porque la primera carga es más lenta.
  - Al preparar la página, el servidor MCP levanta su propia tienda en el puerto 3410, el de las pruebas E2E.
  - Si después vas a ejecutar `npm run qa`, cierra antes esa sesión de Claude Code.
- Borra los ciclos de pruebas anteriores con «Borrar ciclo» para empezar limpio.

## El guion

| Minuto | Qué enseñas | Qué dices |
|---|---|---|
| 0:00 | Nada, solo la situación | «Hoy probáis sin un plan escrito. Nadie sabe qué casos son de humo, cuáles de regresión y cuáles tiene que validar negocio. Y no hay documentación funcional de la que partir.» |
| 0:30 | **La exploración** (fragmento en vivo o grabado) | «Le damos al agente solo la dirección de la aplicación. No lee código ni documentación: navega como un usuario, prueba formularios, provoca errores y anota lo que ve.» Lanza el Estratega sobre una pantalla, por ejemplo el carrito, y enseña cómo navega. |
| 1:15 | **Resumen** del gestor | «La exploración completa de esta aplicación duró lo que marca *Tiempo de exploración*. Este es el resultado: pantallas descubiertas, casos y cuántos ha aprobado ya una persona.» |
| 1:45 | **Mapa de la aplicación** | «Primero entiende la aplicación: pantallas, reglas que ha observado (por ejemplo, el importe mínimo de un cupón), flujos y roles. Cada caso dice en qué pantalla nació.» |
| 2:15 | **Estrategia** | «No son solo casos. Hay una estrategia como la escribiría una persona de QA con experiencia: riesgos por módulo, qué tipología se ejecuta cuándo y quién, criterios de entrada y salida. Y una sección honesta: lo que no ha podido deducir y necesita a negocio.» |
| 2:45 | **Planes y casos**: filtra por Humo y abre un caso; luego Regresión y un caso con *Valores límite* | «Un plan por tipología. Humo: lo crítico en 15 minutos. Regresión: con técnicas de diseño declaradas, no casos al azar. Cada caso, paso a paso con su resultado esperado.» |
| 3:30 | **Aceptación**: abre un caso | «Los de aceptación están en lenguaje de negocio, por rol y con criterios de aceptación: los pueden ejecutar los usuarios sin saber de QA.» |
| 3:50 | **Gobierno**: la línea *Generado por IA → Revisado → Aprobado* | «La IA propone; vuestro equipo revisa y aprueba. Ningún caso se da por bueno sin una persona, y queda quién y cuándo.» |
| 4:05 | **Ciclos de ejecución**: crea «Humo, versión 2.3», marca dos casos y exporta | «Así se ejecuta un plan: cada persona marca pasa, falla o bloqueado con un comentario, y el avance se ve al momento. Y si mañana usáis Excel o un gestor, se exporta.» |
| 4:30 | **Cobertura** | «La prueba de que funciona: esta aplicación sí tiene especificación, pero el agente no la leyó. De los requisitos funcionales, descubrió los que ves; y estos se le escaparon, con su motivo. Por eso hay revisión humana.» |
| 4:50 | **El cierre**: el [portal de calidad](https://tonyfht.github.io/qa-agentic-lab/), con la barra de arriba: [Calidad](https://tonyfht.github.io/qa-agentic-lab/#resumen), [Tiempos](https://tonyfht.github.io/qa-agentic-lab/#tiempos) y [Agentes](https://tonyfht.github.io/qa-agentic-lab/agentes.html#agente=estratega) | «Este es el primer paso. El destino es este laboratorio: los mismos planes convertidos en pruebas automáticas, un pipeline con puertas de calidad y doce agentes que diseñan, reparan y explican. Pero se empieza por tener un plan.» |

## El fragmento en vivo

Con el entorno levantado, en una sesión de Claude Code dentro del repositorio (la primera vez pide permiso para el
servidor MCP de Playwright de [`.mcp.json`](../.mcp.json)):

> Usa el subagente qa-estratega sobre http://localhost:3400/carrito. Explora solo el carrito y los cupones durante
> unos minutos y escribe lo que generes en `test-plans-vivo/`, no en `test-plans/`.

Se ve al agente navegando, probando cupones y anotando reglas. Al terminar, el resultado completo ya está en el
gestor: «esto mismo, sobre toda la aplicación, es lo que tenéis aquí».

## Preguntas que suelen salir

- **¿Funciona con nuestras aplicaciones?** Sí, sobre cualquier aplicación web a la que tengáis acceso. Se ejecuta en
  vuestro entorno de preproducción, con usuarios y datos de prueba, sin datos reales.
- **¿Y si la aplicación necesita login o tiene varios roles?** Se le dan usuarios de prueba por rol, y explora cada
  uno. Los casos de aceptación salen por rol.
- **¿Cuánto se tarda?** Lo que marca *Tiempo de exploración* para esta tienda. Una aplicación grande se reparte por
  módulos, y cada módulo es una exploración.
- **¿Se puede equivocar?** Sí, y por eso cada caso nace como *Generado por IA*. La sección *Lo que no he podido
  deducir* y la cobertura dicen dónde necesita a negocio.
- **¿Dónde quedan los planes?** En ficheros de texto versionados. Se revisan como cualquier documento y se exportan
  a Excel o al gestor que elijáis.
