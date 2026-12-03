# Planes de prueba de La Tienda en Casa

Estrategia de pruebas v1 generada por el [Estratega de pruebas](../.claude/agents/qa-estratega.md) **en caja negra**:
sin leer el código ni las especificaciones, solo recorriendo la tienda con el navegador. Se lee y se ejecuta en el
gestor de planes (`npm run plans`, puerto 3430).

Este fichero es también la **plantilla** que siguen el agente y las personas que añadan casos. La etapa `static`
comprueba que todos los ficheros la cumplen.

## Estructura

```
test-plans/
  README.md          → esta plantilla
  estrategia.md      → la estrategia de pruebas
  mapa.json          → pantallas, flujos y roles descubiertos
  exploracion.json   → duración de la exploración y lo que produjo
  cobertura.json     → correspondencia caso → requisito (la prepara una persona)
  capturas/          → capturas de las pantallas descubiertas
  casos/
    humo/ regresion/ e2e/ uat/ exploratoria/   → un caso por fichero: <ID>.md
```

## Un caso

Cabecera entre `---`, una clave por línea (`clave: valor`):

| Clave | Obligatoria | Valores |
|---|---|---|
| `id` | sí | `HUM-001`, `REG-001`, `E2E-001`, `UAT-001`, `EXP-001` según la tipología; igual que el nombre del fichero |
| `titulo` | sí | Qué se prueba, en una frase |
| `tipologia` | sí | `humo`, `regresion`, `e2e`, `uat`, `exploratoria` (igual que su carpeta) |
| `prioridad` | sí | `P1` (crítico), `P2`, `P3` |
| `modulo` | sí | Módulo funcional: Catálogo, Carrito, Checkout… |
| `pantalla` | sí | `id` de una pantalla de `mapa.json` donde se descubrió |
| `riesgo` | sí | Qué pasa en el negocio si falla |
| `tecnica` | sí | Camino crítico, Valores límite, Clases de equivalencia, Tabla de decisión, Flujo de negocio, Criterios de aceptación, Charter |
| `rol` | en `uat` | Quién lo ejecuta o para quién es |
| `estado` | sí | `generado`, `revisado`, `aprobado` |
| `revisado_por`, `aprobado_por` | según estado | Nombre de la persona; nunca un agente |
| `fecha_revision`, `fecha_aprobacion` | según estado | `AAAA-MM-DD` |

Cuerpo en Markdown:

```markdown
## Precondiciones

- Carrito vacío.

## Datos de prueba

- Cupón: …

## Pasos

| # | Paso | Resultado esperado |
|---|---|---|
| 1 | Buscar «lámpara» en la cabecera | Aparecen resultados con foto y precio |
```

Los datos de prueba pueden ser una lista o una tabla (por ejemplo, la tabla de decisión o los valores límite de la
técnica). Lo que no sea lista ni tabla no se mostraría en el gestor, y la validación lo señala.

Un caso `uat` añade `## Criterios de aceptación` (una lista). Un caso `exploratoria` sustituye `## Pasos` por
`## Misión`, `## Duración` e `## Ideas` (una lista).

## `mapa.json`

```json
{
  "aplicacion": "La Tienda en Casa",
  "url": "http://localhost:3400",
  "roles": [{ "id": "invitado", "nombre": "Cliente sin cuenta", "descripcion": "…" }],
  "pantallas": [
    {
      "id": "portada", "nombre": "Portada", "ruta": "/", "modulo": "Escaparate",
      "descripcion": "…", "elementos": ["…"], "reglas": ["…"], "captura": "capturas/portada.png"
    }
  ],
  "flujos": [{ "id": "compra", "nombre": "Compra como invitado", "pantallas": ["portada", "…"] }]
}
```

## Gobierno

`generado` → `revisado` → `aprobado`. Solo una persona revisa y aprueba, y queda su nombre y la fecha. El agente
siempre entrega en `generado`.
