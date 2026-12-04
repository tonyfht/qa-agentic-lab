# Estrategia de pruebas — La Tienda en Casa

| Campo | Valor |
|---|---|
| Versión | v1 (estado: `generado`, pendiente de revisión por una persona) |
| Fecha | 2026-11-30 |
| Autor | Estratega de pruebas (agente), en caja negra |
| Aplicación | La Tienda en Casa, `http://localhost:3400` |
| Marco de referencia | ISO/IEC/IEEE 29119-3 (estrategia y plan de pruebas), adaptado a un producto pequeño |
| Documentos asociados | [`mapa.json`](mapa.json), [`casos/`](casos/), [`exploracion.json`](exploracion.json), capturas en [`capturas/`](capturas/) |

## 1. Objetivo

Dar a un equipo que hereda La Tienda en Casa sin documentación funcional una base **priorizada por riesgo** para
decidir qué probar, con qué tipología, quién y cuándo. Cubre los procesos que generan o protegen ingresos (encontrar un
artículo, añadirlo, calcular el importe correcto, cobrar) y los que protegen al cliente (sus datos y sus pedidos).

Esta v1 no sustituye a los requisitos: los **reconstruye** a partir de lo observado. Todo lo que no se pudo confirmar
está en la sección 11 como pregunta para negocio.

## 2. Alcance

### Dentro del alcance

| Módulo | Pantallas (`mapa.json`) | Qué se prueba |
|---|---|---|
| Escaparate | `portada`, `creditos` | Cabecera, departamentos, bloques destacados, promoción TEXTIL15, pie |
| Catálogo | `catalogo`, `catalogo-sin-resultados`, `producto`, `producto-agotado`, `producto-no-encontrado` | Búsqueda, filtros de categoría, precio y stock, ordenación, paginación, ficha, límites de stock |
| Carrito | `carrito`, `carrito-vacio` | Líneas, cantidades, eliminación, envío gratis, IVA, cupones |
| Cuenta | `entrar`, `registro` | Alta, inicio y cierre de sesión, rutas protegidas |
| Checkout | `checkout` | Validación de envío y tarjeta, pago simulado con tarjetas de prueba |
| Pedidos | `confirmacion`, `mis-pedidos` | Confirmación, historial y aislamiento entre clientes |
| Cumplimiento | `privacidad` | Coherencia de la información de cookies y datos |

### Fuera del alcance (en esta v1)

- **Pasarela de pago real**: el pago es simulado por diseño («no se cobra nada»).
- **Logística, devoluciones y estados posteriores a «pagado»**: no tienen interfaz visible.
- **Enlaces externos del pie** («Informe de calidad», «Código en GitHub») y fotos de Unsplash: son de terceros.
- **API** (`/api/...`): solo se observó indirectamente (códigos 400, 401, 402 y 409 en la consola). Merece un plan de
  contrato propio.
- **Rendimiento, carga y seguridad activa**: requieren herramientas y objetivos que no se pueden deducir de la interfaz.
  Se recomiendan en próximos pasos.
- **Navegadores y dispositivos**: la exploración se hizo en Chromium de escritorio. Móvil y accesibilidad se cubren
  con una sesión exploratoria (EXP-005), no con casos guionizados.

## 3. Enfoque

- **Caja negra pura.** La estrategia sale únicamente de recorrer la aplicación con el navegador (Playwright MCP),
  como lo haría una persona de QA en su primera semana: sin código, sin especificaciones, sin tests existentes.
- **Exploración guiada por riesgo.** Se recorrió cada pantalla, se probaron entradas válidas e inválidas para descubrir
  las reglas (mensajes de error literales, límites, redondeos) y se completó una compra real de extremo a extremo
  (pedido TC-000001).
- **Técnicas de diseño declaradas en cada caso**: valores límite (precio, umbral de envío, mínimo del cupón, stock,
  longitud de contraseña, código postal), clases de equivalencia (búsqueda, filtros, tarjeta), tablas de decisión
  (cupones, resultado del pago) y flujo de negocio para E2E.
- **Lo observado se distingue de lo supuesto.** Si un resultado esperado no se pudo comprobar, el caso lo dice
  («supuesto, no verificado») y la duda aparece en la sección 11.
- **Datos de prueba ficticios.** Correos con dominio `ejemplo.test`, direcciones inventadas y las tarjetas de prueba
  que publica la propia web o que son estándar del sector.

## 4. Análisis de riesgos

Escala: impacto y probabilidad Alta / Media / Baja. Prioridad P1 = probar en cada despliegue; P2 = en cada regresión;
P3 = cuando haya tiempo o cambie el módulo.

| Módulo | Riesgo (en lenguaje de negocio) | Impacto | Probabilidad | Prioridad |
|---|---|---|---|---|
| Checkout | El cliente no puede pagar o el pedido no se crea: venta perdida directa | Alta | Media | P1 |
| Carrito | El total, el IVA o el envío se calculan mal: cobramos de más (reclamaciones) o de menos (pérdida) | Alta | Media | P1 |
| Carrito (cupones) | Un cupón descuenta donde no debe, se acumula o no respeta su mínimo: fuga de margen | Alta | Alta | P1 |
| Carrito (cupones) | ENVIOGRATIS funciona sin estar anunciado y sin mínimo: cualquiera que lo adivine no paga envío | Media | Alta | P1 |
| Pedidos | Un cliente ve los pedidos o la dirección de otro: incidente de privacidad | Alta | Baja | P1 |
| Catálogo (stock) | Se vende más de lo que hay o un agotado se puede comprar: pedidos imposibles de servir | Alta | Media | P1 |
| Cuenta | El cliente no puede registrarse o entrar en el momento de pagar (no hay compra como invitado) | Alta | Media | P1 |
| Catálogo (búsqueda) | El cliente no encuentra lo que busca y abandona | Media | Media | P2 |
| Catálogo (filtros) | Filtros de precio u orden incorrectos: resultados engañosos | Media | Media | P2 |
| Carrito | Cupón «aplicado» que no descuenta, sin explicación: confusión y contactos a soporte | Media | Alta | P2 |
| Checkout | Mensajes de validación de uno en uno: frustración y abandono | Media | Alta | P2 |
| Escaparate | Portada rota o promoción anunciada que no funciona: daño de imagen | Media | Baja | P2 |
| Cumplimiento | La página de privacidad no refleja las cookies reales | Media | Baja | P3 |
| Escaparate | Créditos de fotos incompletos: incumplimiento de licencia | Baja | Baja | P3 |

## 5. Tipologías y su propósito

| Tipología | Propósito | Cuándo se ejecuta | Quién | Volumen |
|---|---|---|---|---|
| **Humo** (`casos/humo/`) | Confirmar que lo crítico funciona tras desplegar: portada, búsqueda, ficha, carrito, cupón, entrar, pagar, pedidos | Tras cada despliegue en cualquier entorno, antes de seguir probando; bloquea si falla | QA de guardia o quien despliega; candidato nº 1 a automatizar | 10 casos, ≤ 15 min |
| **Regresión** (`casos/regresion/`) | Comprobar que nada de lo que funcionaba se ha roto, con técnica de diseño declarada | Antes de cada versión y cuando cambia el módulo afectado (los P1 siempre) | Equipo de QA; los P1 y P2 deterministas, a automatizar | 30 casos |
| **E2E** (`casos/e2e/`) | Validar procesos de negocio completos que cruzan módulos (catálogo → carrito → cuenta → pago → pedidos) | Antes de cada versión y tras cambios en carrito, cuenta o checkout | QA, con datos reiniciables | 6 casos |
| **Aceptación (UAT)** (`casos/uat/`) | Que la tienda hace lo que el negocio necesita, en su lenguaje, por rol | Antes de dar por buena una versión o una campaña (p. ej. un cupón nuevo) | Negocio: responsable de tienda, marketing, atención al cliente, cumplimiento; QA facilita | 10 casos |
| **Exploratorias** (`casos/exploratoria/`) | Encontrar lo que nadie ha pensado en las zonas de más riesgo | En cada versión con cambios relevantes, sesiones con tiempo acotado | QA con experiencia; el resultado alimenta nuevos casos | 5 misiones |

## 6. Criterios de entrada

- La tienda responde en el entorno y la portada carga sin errores.
- Los datos de ejemplo están en su estado inicial: 24 artículos, cuenta de demostración operativa, «Lámpara de pie en
  arco» con «Quedan 2», «Reloj de pared minimalista» y «Sartén antiadherente 28 cm» agotados.
- Los cupones TEXTIL15, BIENVENIDA10 y ENVIOGRATIS existen (o negocio ha confirmado su situación, ver sección 11).
- La versión a probar está identificada y el plan de humo ha pasado.

## 7. Criterios de salida

- 100 % de los casos de humo y de los P1 de regresión y E2E ejecutados y en verde.
- Ningún defecto abierto de severidad crítica o alta en Checkout, Carrito (importes y cupones), Pedidos o Cuenta.
- ≥ 90 % de los P2 ejecutados; los fallos restantes, con defecto abierto y aceptado por negocio.
- UAT firmada por el rol correspondiente (nombre y fecha en el caso).
- Sesiones exploratorias realizadas con sus notas y los hallazgos convertidos en defectos o en casos nuevos.
- Las preguntas de la sección 11 que afectan a P1 están respondidas o tienen un riesgo aceptado por escrito.

## 8. Entornos y datos de prueba

| Elemento | Detalle |
|---|---|
| Entorno de exploración | Local, `http://localhost:3400`, Chromium de escritorio |
| Entornos recomendados | Local por desarrollador, un entorno compartido de pruebas con datos reiniciables y la demo pública solo para humo no destructivo |
| Cuenta existente | La que publica la pantalla «Entrar» como «Cuenta de demostración» (correo `cliente@ejemplo.test`) |
| Cuentas nuevas | Correos únicos ficticios, p. ej. `qa.<fecha>.<n>@ejemplo.test`, contraseña tipo `Prueba2026` |
| Envío | «Ana Prueba Ficticia», «Calle Falsa 123», «Madrid», «28001» |
| Tarjetas | 4242 4242 4242 4242 (aceptada, publicada en la web); 4000 0000 0000 0002 (rechazada por el banco) y 4000 0000 0000 9995 (fondos insuficientes), descubiertas al explorar; caducidad futura `12/30`, CVC `123` |
| Cupones | TEXTIL15 (15 % en Textil), BIENVENIDA10 (10 %, mínimo 30,00 €), ENVIOGRATIS (envío 0 €) |
| Artículos de referencia | Cafetera italiana de aluminio 24,90 € · Manta de punto gruesa 19,90 € (Textil) · Lámpara de pie en arco 129,90 € (Quedan 2) · Guirnalda de luces LED 13,90 € · Juego de 4 tazas de cerámica 22,90 € · Reloj de pared minimalista 29,90 € (Agotado) |
| Reinicio de datos | Los casos que compran consumen stock y numeración de pedidos (TC-NNNNNN): ejecutar en un entorno que se pueda reiniciar. Cómo se reinicia no se puede deducir desde la interfaz |

## 9. Roles y responsabilidades

| Rol | Responsabilidad |
|---|---|
| Estratega de pruebas (agente) | Genera esta v1 en caja negra. No revisa ni aprueba su propio trabajo |
| Responsable de QA (persona) | Revisa y aprueba la estrategia y los casos (`generado` → `revisado` → `aprobado`), decide qué se automatiza |
| Equipo de QA | Ejecuta humo, regresión, E2E y exploratorias; abre defectos con evidencia |
| Producto / negocio | Responde a la sección 11, ejecuta o firma la UAT, acepta riesgos residuales |
| Desarrollo | Corrige defectos, mantiene los datos de ejemplo y el modo de reinicio de entornos |
| Cumplimiento | Valida privacidad, cookies y tratamiento de datos de pago |

## 10. Calendario orientativo

| Momento | Actividad |
|---|---|
| Cada despliegue | Humo (15 min) |
| Cada versión | Regresión P1 + P2, E2E, exploratorias de los módulos cambiados |
| Cada campaña o cupón nuevo | UAT de marketing (UAT-004, UAT-005) y REG-016 a REG-021 |
| Trimestral | Revisión de esta estrategia con las respuestas de negocio |

## 11. Lo que no he podido deducir

Preguntas concretas para negocio. Las marcadas con ⚠ afectan a casos P1.

1. ⚠ **Tarjetas de prueba**: la pantalla de pago dice que «las demás tarjetas de prueba están en el README». ¿Cuál es la
   lista oficial y qué resultado da cada una? Las de rechazo y fondos insuficientes las encontré probando números
   habituales del sector.
2. ⚠ **ENVIOGRATIS**: funciona, pero no se anuncia en ninguna parte y no le encontré mínimo (se aplicó con 24,90 €).
   ¿Debe existir? ¿Tiene condiciones?
3. ⚠ **Catálogo de cupones**: ¿hay más códigos? ¿Caducan? ¿BIENVENIDA10 es solo para la primera compra o de un solo uso
   por cliente? No lo pude comprobar.
4. ⚠ **Cupón por debajo del mínimo**: si el subtotal baja de 30 € tras aplicar BIENVENIDA10, el cupón sigue mostrado
   («Quitar el cupón BIENVENIDA10») pero descuenta 0,00 € y no hay ningún aviso. ¿Es lo deseado o debería avisarse o
   retirarse?
5. ⚠ **Umbral exacto del envío gratis**: lo observado es que se calcula sobre el subtotal ya descontado. ¿Es así por
   negocio? ¿50,00 € exactos ya tiene envío gratis («desde 50 €» sugiere que sí)? No pude formar un carrito de 50,00 €
   exactos con los precios actuales.
6. **Mínimo de BIENVENIDA10 en 30,00 € exactos**: con precios acabados en ,90 no se puede formar un subtotal de 30,00 €
   con menos de 10 artículos; ¿«mínima de 30,00 €» incluye el propio valor?
7. **Redondeo**: el 15 % de 19,90 € (2,985 €) se mostró como 2,99 €. ¿Redondeo por línea o sobre el total? ¿Al alza
   en el medio?
8. ⚠ **Stock**: ¿se descuenta al pagar? ¿Se reserva al añadir al carrito? ¿Qué pasa si dos clientes compran la última
   unidad a la vez? No compré la última unidad para no alterar los datos de ejemplo.
9. **Límite de 10 unidades por línea**: ¿es una regla de negocio o técnica?
10. **Compra como invitado**: hoy se exige cuenta para pagar. ¿Es una decisión de negocio?
11. **Carrito y sesión**: según «Privacidad», el carrito vive en una cookie hasta cerrar el navegador. ¿Se asocia a la
    cuenta? ¿Se fusiona si al entrar el cliente ya tenía otro carrito? ¿Qué pasa al salir?
12. **Ciclo de vida del pedido**: solo vi el estado «pagado». ¿Hay enviado, entregado, cancelado, devuelto? La web
    promete «Devolución en 30 días» pero no hay ninguna pantalla para pedirla.
13. **Cuenta**: no hay recuperación de contraseña, edición de perfil ni baja de la cuenta (derechos del RGPD). ¿Están
    previstos? ¿Hay bloqueo tras varios intentos fallidos de entrar?
14. **Registro con sesión iniciada**: `/cuenta/registro` se muestra aunque ya haya sesión. ¿Debería redirigir?
15. **Código postal**: solo se comprueba que tenga 5 dígitos. ¿Solo se envía a España? ¿Se rechazan códigos
    inexistentes (00000) o zonas como Canarias, Ceuta y Melilla?
16. **Otras tarjetas válidas**: ¿se aceptan números válidos que no sean de prueba (p. ej. otras marcas)? ¿Qué debería
    ocurrir?
17. **Orden «Relevancia»**: parece mostrar primero las novedades y luego por orden alfabético. ¿Cuál es el criterio?
18. **Objetivos no funcionales**: tiempos de respuesta, nivel de accesibilidad (¿WCAG 2.2 AA?), navegadores y
    dispositivos soportados.

## 12. Próximos pasos

1. **Revisión humana** de esta estrategia y de los 61 casos; pasar a `revisado` lo que se confirme.
2. **Sesión con negocio** para responder la sección 11, empezando por las ⚠; ajustar casos y prioridades.
3. **Automatizar primero el humo** y los P1 deterministas de regresión (cupones, importes, validaciones, aislamiento de
   pedidos), trazando cada caso a su requisito.
4. **Plan de API** a partir del contrato publicado, para cubrir por debajo de la interfaz los errores observados (400,
   401, 402, 409).
5. **Pruebas no funcionales**: accesibilidad automática y manual, rendimiento de catálogo y checkout, escaneo de
   seguridad contra nuestro propio entorno.
6. **Ejecutar las cinco exploratorias** y convertir sus hallazgos en defectos o casos nuevos.
7. **Definir el reinicio de datos** del entorno compartido para que E2E y regresión sean repetibles.
