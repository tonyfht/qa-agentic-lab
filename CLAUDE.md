@AGENTS.md

---

# Instrucciones para Claude Code

## Idioma

Responder siempre en **español**. Código y comentarios en el idioma que ya use el fichero (generalmente inglés técnico).

## Flujo de trabajo SDD

Antes de escribir código (de la tienda o de pruebas):

1. Confirmar que existe un cambio de OpenSpec con `proposal.md` **aprobado** que lo cubra.
2. Si no existe, crearlo y esperar validación antes de implementar.
3. No interpretar "cuéntame cómo lo harías" como autorización para implementar.

## Montar la demo en otro ordenador

Si piden "levanta el entorno", "prepara la demo" o similar tras clonar el repositorio:

1. Comprobar que hay Node.js 24 (`node -v`); si no, pedir que lo instalen desde <https://nodejs.org>.
2. Ejecutar `npm run demo` en segundo plano. Instala lo que falte, construye la tienda y arranca la tienda (3400) y
   el gestor de planes (3430). Esperar a la línea "Entorno de demo listo".
3. Abrir <http://localhost:3430> y dar las direcciones de [`docs/demo-planes.md`](docs/demo-planes.md).

No se ejecuta `npm run qa` ni se modifica nada para la demo. La exploración en vivo del Estratega escribe en
`test-plans-vivo/` (ignorada), nunca en `test-plans/`.

## Estilo de colaboración

- **Preguntar dirección** antes de construir UI significativa nueva: proponer la dirección de diseño y esperar
  confirmación. Este proyecto se enseña a clientes: lo visible importa.
- **Analizar primero** cuando se revisan fallos: dar el diagnóstico directamente.
- **No resumir** al final lo que se acaba de hacer; el diff habla por sí solo.
- **Pensar en la demo**: cada cambio debe poder explicarse a un cliente en un minuto. Si no se puede, sobra o está mal
  partido.
