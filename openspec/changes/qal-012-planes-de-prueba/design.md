# Design — QAL-012 De no tener nada a un plan de pruebas gobernado

## Contexto

El público de este cambio es un equipo que **no tiene CI/CD ni gestor de pruebas** y hoy prueba sin plan. Por eso el
resultado se lee y se ejecuta **a mano**: no es automatización. Todo debe funcionar en un portátil corporativo sin
red, abierto desde disco.

## Decisiones

### 1. Los planes son ficheros de texto versionados

`test-plans/` contiene Markdown (un caso por fichero, con una cabecera `clave: valor`) y JSON (mapa, exploración,
cobertura).
- Se revisan en un PR como cualquier otro cambio.
- Una persona los edita sin herramientas.
- El agente los escribe sin formatos raros.

La cabecera se lee con un lector propio de `clave: valor`, sin YAML, para no añadir dependencias.

### 2. Caja negra, demostrable

El Estratega solo recibe la URL y la plantilla. Su sección Prohibido le impide leer código, specs y pruebas.
- **Cómo se ejecutó:** la exploración se lanza con un agente sin contexto previo del repositorio y con la orden
  explícita de no leerlo.
- **Duración:** queda en `exploracion.json`.

La "prueba del algodón" es la cobertura (decisión 5).

### 3. Gestor estático, generado

- **Código:** `plans/` contiene `model.ts` (lectura, validación, gobierno, cobertura), `build.ts` (genera el sitio),
  `serve.ts` (puerto 3430) y `template/` (`index.html`, `plans.js`, `plans.css`, `csv.js`).
- **Datos:** van en un `data.js` (`window.QAL_PLANS`), igual que el informe, para que `file://` funcione sin CORS.
- **Estrategia:** el Markdown se convierte a HTML **en la generación**, con un conversor mínimo propio (títulos,
  párrafos, listas, tablas, negrita, código) que escapa todo el HTML de origen.
- **Informe:** `buildSite` del informe genera también el gestor en `planes/` cuando existe `test-plans/`, así que el
  informe lo enlaza y GitHub Pages lo publica sin pasos nuevos.

### 4. Ciclo de ejecución y exportación en el navegador

- **Ciclo:** se guarda en `localStorage` (`qal-plans-cycles`). Es una maqueta de gestión, honesta como tal; se avisa
  en pantalla.
- **CSV:** lo genera `csv.js`, un script sin dependencias que se usa en la página y en las pruebas unitarias. Una fila
  por paso.
- **Formato:** separador `;` (Excel en español), BOM UTF-8 y comillas dobles escapadas.

### 5. Cobertura descubierta frente a especificada

- **Correspondencia:** `cobertura.json` indica, por caso, qué requisitos de la tienda cubre, y por requisito no
  cubierto, el motivo. Lleva quién la preparó y cuándo.
- **Alcance:** las capacidades funcionales de la tienda (`storefront`, `catalog`, `cart`, `promotions`, `checkout`,
  `orders`, `account`). Las no funcionales (EXP, SEC, CMP) no se descubren navegando y se dice así.
- **Cálculo:** `planCoverage()` cruza la correspondencia con el catálogo de requisitos. Es determinista y está
  probado.

### 6. Gobierno

`checkGovernance()` valida la transición:
- `revisado` exige `revisado_por` y `fecha_revision`;
- `aprobado` exige además `aprobado_por` y `fecha_aprobacion`.

Ninguno de los dos puede ser un agente del registro. En el gestor se puede simular la revisión, en local; lo que
cuenta es el fichero.

### 7. Estático

La etapa `static` gana la comprobación `test-plans`: plantilla, IDs, pantallas del mapa, gobierno y cobertura.

## Riesgos

- **Plantilla o ficheros del agente que no cumplen** → la validación lo dice con fichero y motivo, y se corrige antes
  de fusionar.
- **Un gestor pesado** → JS propio sin librerías; los datos de unos 60 casos pesan pocos KB.
