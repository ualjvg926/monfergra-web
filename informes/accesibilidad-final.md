# Accesibilidad — Fase 4 (11/12/2026)

Rama `vista-correcciones-finales`, partiendo de `acf694e`. Referencia técnica: WCAG 2.2 AA y los requisitos WAI de la hoja de evaluación. Datos ficticios del entorno local (`http://localhost:3000`, MariaDB local). **Una auditoría automática no demuestra conformidad completa**: este informe separa lo comprobado de lo pendiente.

## 1. Herramientas y versiones

| Herramienta | Versión | Uso |
|---|---|---|
| axe-core | 4.14.1 | Principal. Etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` y `best-practice`, lanzado con `puppeteer-core` |
| Lighthouse (solo categoría Accesibilidad) | 13.8.0 | Complementaria, en 3 páginas |
| Microsoft Edge (headless) | el instalado en el equipo | Navegador de todas las pruebas, incluido el teclado real |
| Cálculo de contraste | fórmula WCAG 2.x (luminancia relativa) | Contrastes de la sección 6 |

Se instalaron fuera del proyecto (carpeta temporal): no se ha tocado `package.json` ni se ha instalado nada en el repositorio. **No se han usado WAVE ni TAW**: son servicios web que no pueden abrir `localhost`; quedan para la web publicada (sección 10).

## 2. Criterios WCAG evaluados

1.1.1 texto alternativo · 1.3.1 información y relaciones · 1.3.5 finalidad de los campos (`autocomplete`) · 1.4.1 uso del color · 1.4.3 contraste del texto · 1.4.4 y 1.4.10 ampliación y reflujo · 1.4.11 contraste de no-texto · 2.1.1 teclado · 2.1.2 sin trampas · 2.4.1 saltar bloques · 2.4.2 título de página · 2.4.3 orden del foco · 2.4.6 encabezados y etiquetas · 2.4.7 foco visible · 2.4.11 foco no oculto · 3.1.1 idioma · 3.3.1 identificación de errores · 3.3.2 etiquetas o instrucciones · 4.1.2 nombre, función, valor · 4.1.3 mensajes de estado.

## 3. Pantallas analizadas (axe, 35 estados)

Visitante, a 1280 px: inicio, servicios, obras, galería de obras, formulario de obras (vacío, con errores de validación), piscinas, galería de piscinas, formulario de piscinas, socorrismo, formulario de socorrismo, contacto, opiniones y encuesta, quiénes somos, carrito (vacío y con una solicitud), facturación (vacía y con errores), pago, resultado del pago, inicio con aviso de cookies y `privacidad.html`.

Administrador **en modo demostración** (`admin.html?demo=1`, datos ficticios del navegador): inicio de sesión, panel, pendientes y citas, buscador, conversaciones (chat), formulario de contacto, obras publicadas, alta de obra, ofertas, encuestas, histórico de presupuestos e histórico de pagos.

No analizado con la sesión real de administrador (no se pidió inicio de sesión): detalle de solicitud con fotos y PDF reales, error 409 real. Ver sección 10.

## 4. Resultados iniciales (antes de corregir)

axe: 35 estados, **6 con violaciones, 15 elementos**, todas `color-contrast` (serious): el indicador de pasos, `#767676` sobre `#fafafa` = **4,35:1** (carrito, carrito con solicitud, facturación, facturación con errores, pago y resultado). El resto de estados, 0 violaciones. Conservado en `informes/evidencias-accesibilidad/axe-antes.json`.

Problemas hallados con revisión manual, que ninguna herramienta señaló:
1. **Borde de los campos `#999` sobre blanco = 2,85:1**: incumple 1.4.11 (mínimo 3:1) en inputs, textarea y select.
2. **Foco inicial**: al cargar `index.html`, `showPage()` movía el foco al `<h1>`, así que el primer Tab saltaba el enlace «Saltar al contenido», la cabecera y el menú (se llegaba a ellos solo con Mayús+Tab).
3. **Aviso de cookies**: al pulsar «Entendido» el botón se ocultaba con el foco dentro y el foco se perdía (volvía al inicio de la página).

## 5. Correcciones

| Problema | Archivo y línea | Cambio |
|---|---|---|
| Contraste del indicador de pasos | `vista/estilo.css:45` | `#767676` → `#595959` (**6,71:1** sobre `#fafafa`) |
| Contraste del borde de campos (1.4.11) | `vista/estilo.css:11` (inputs y textarea), `vista/estilo.css:37` (select) | `#999` → `#767676` (≥ 4,5:1 sobre blanco) |
| Foco al cargar | `vista/vista.js:75` y `:80` (parámetro `mover`), `:134` y `:136` | `showPage(false)` en la carga: no mueve el foco. Los cambios de pantalla siguen llevando el foco al `<h1>` |
| Foco al cerrar el aviso | `vista/aviso-cookies.js:12-13` | Tras ocultar el aviso, foco al `<h1>` de la pantalla visible |

Cambios pequeños y localizados; no se ha tocado `controlador/`, `modelo/` ni `sistemas/`, ni la identidad visual (el gris de pasos sigue siendo gris).

## 6. Contrastes calculados (fórmula WCAG, fondos reales de `estilo.css`)

| Elemento | Colores | Contraste | Mín. | Resultado |
|---|---|---|---|---|
| Pasos, antes | `#767676` / `#fafafa` | 4,35 | 4,5 | No cumplía |
| Pasos, después | `#595959` / `#fafafa` | 6,71 | 4,5 | Cumple |
| Texto general | `#202020` / `#fafafa` | 15,61 | 4,5 | Cumple |
| Mensajes de error | `#9e2221` / `#ffffff` y `#fafafa` | 7,76 y 7,44 | 4,5 | Cumple |
| Botones | `#ffffff` / `#202020` | 16,29 | 4,5 | Cumple |
| Foco | `#1a5fb4` / `#ffffff` | 6,29 | 3 | Cumple |
| Campo no válido (contorno) y aviso pendiente | `#aa3533` / `#ffffff` | 6,43 | 3 | Cumple |
| Datos legales pendientes (`mark`) | `#202020` / `#ffe97a` | 13,34 | 4,5 | Cumple |
| Borde de campos, antes | `#999999` / `#ffffff` | 2,85 | 3 | No cumplía |
| Borde de campos, después | `#767676` / `#ffffff` | 4,54 | 3 | Cumple |

Los botones deshabilitados no se evalúan (excepción de 1.4.3 para componentes inactivos). Los errores no dependen solo del color: llevan texto y `aria-invalid`.

## 7. Resultados posteriores

- axe: **35 estados, 0 violaciones** (`informes/evidencias-accesibilidad/axe-despues.json`). Antes: 6 estados y 15 elementos.
- Lighthouse Accesibilidad (después de corregir): carrito **100**, `privacidad.html` **100**, panel en demostración **100**. No se midió Lighthouse antes de corregir, así que no hay comparación con esta herramienta.
- axe «incompleto» (no se pudo decidir automáticamente): `skip-link` en el inicio de sesión del administrador, el enlace es la primera parada con Tab (sección 8).
- Desbordamiento horizontal a 640 px (equivale a 1280 px al 200 %) y a 375 px, en inicio, formularios, carrito, contacto, encuesta, facturación, pago, `privacidad.html` y panel: **ninguno**. Las tablas largas (privacidad, panel) hacen desplazamiento interno.

## 8. Pruebas con teclado (pulsaciones reales en Edge)

Comprobado con Tab, Mayús+Tab, Enter y Espacio:
- Primer Tab desde la carga: «Saltar al contenido» (visible, `left: 8px`); Enter lleva el foco al `<h1>`. En `privacidad.html` el primer Tab también llega al salto y Enter lleva a `#contenido`; en `admin.html` el salto es la primera parada (no se pulsó Enter en él).
- Todos los elementos recorridos tienen contorno de foco visible (`outline: solid 3px`).
- Orden lógico en inicio (portada, servicios, opiniones, aviso de cookies, pie) y en el panel (salto, cabecera, demo, «Cerrar sesión», menú).
- Formulario vacío + Enter en el botón: foco al primer campo inválido, 6 mensajes y 6 `aria-invalid`; con campos válidos y casilla marcada con Espacio, envío con Enter y foco al `<h1>` del carrito.
- Carrito: «Quitar solicitud» con Espacio, foco al `<h1>`.
- Login de administración vacío: foco en «Usuario» y 2 mensajes.
- Menú del panel: `<details>` se abre y cierra con Enter y con Espacio; los botones de sección se activan con Enter.
- Confirmaciones de administración («Rechazar solicitud» en la demostración): diálogo nativo `confirm()`; al cancelar, el foco vuelve al botón. **La solución de la fase 2 (botón deshabilitado durante la petición) sigue funcionando.**
- Aviso de cookies: Enter en «Entendido» oculta el aviso y deja el foco en el `<h1>` (antes se perdía). No hay trampas de teclado.

## 9. Revisión semántica y ARIA

Sin hallazgos nuevos en axe ni a mano: `lang="es"`, un `<h1>` por pantalla/página con jerarquía correcta, etiquetas asociadas con `for`/`id`, errores con `aria-describedby` y `aria-invalid`, estados con `role="status"`, enlaces que abren pestaña nueva con texto oculto «(se abre en otra pestaña)», tablas con `<caption>`, `scope` y región desplazable con nombre y `tabindex="0"`, fotos del panel con texto alternativo propio, imágenes decorativas con `alt=""`, `aria-current` en el menú. axe no señala identificadores duplicados. No se han añadido roles ni `tabindex`.

## 10. Limitaciones y pruebas pendientes

- **Lector de pantalla: no se ha probado.** No se puede manejar Narrador ni NVDA desde esta sesión. Instrucciones para Juan o Javi: Narrador (Win+Ctrl+Intro) o NVDA en Edge, y comprobar (1) que «Saltar al contenido» se anuncia y mueve al título; (2) que al enviar el formulario vacío se lee el primer campo con su error («Escribe tu nombre y apellidos»); (3) que «Descargar justificante» y su estado se anuncian; (4) en el panel, que al abrir una solicitud se lee «Solicitud nº…» y que los avisos de `role="status"` se anuncian; (5) que los enlaces de privacidad dicen «se abre en otra pestaña»; (6) que las tablas de privacidad se recorren por celdas con sus cabeceras.
- **Panel real**: solo se auditó el modo demostración. Falta repetir con el administrador real (sin que yo vea credenciales): detalle con fotos y alt reales, «Ver documento (PDF)», error 409 con dos pestañas y borrados de obras y ofertas.
- **WAVE y TAW**: no se pueden ejecutar contra `localhost`; ejecutarlos contra la web publicada.
- **Zoom**: se emuló con 640 px de ancho de ventana (equivalente a 200 %), no con el zoom del navegador, y solo en Edge; los atajos de zoom no se pueden pulsar desde la automatización.
- **PDF generados**: este informe evalúa los controles de la vista, no la accesibilidad interna de los PDF (etiquetado, idioma, orden de lectura), que depende de `controlador/`. Dependencia para Marcos: declarar idioma, título y estructura de los PDF.
- Teclado probado con Edge en modo headless; falta una pasada a mano con navegador visible y una segunda con Firefox.
- La política de privacidad sigue siendo un borrador con datos pendientes (en amarillo, legibles: 13,34:1).

## 11. Conclusión sobre el criterio de accesibilidad

La vista cumple los comprobados automáticamente (axe 0 violaciones en 35 estados; Lighthouse 100 en tres páginas), tiene un recorrido con teclado completo y sin trampas, y se han corregido tres fallos reales. **No se declara conformidad total con WCAG 2.2 AA**: faltan el lector de pantalla, el panel real y WAVE/TAW. Estado: **cumple en gran parte; cerrar con las pruebas pendientes de la sección 10**.

## 12. Cómo demostrarlo ante el profesor (2 minutos)

1. Cargar la web y pulsar **Tab una vez**: aparece «Saltar al contenido»; Enter y el foco llega al título.
2. Enviar un formulario **vacío con Enter**: el foco va al primer error y cada campo explica su fallo; rellenar y enviar solo con teclado.
3. Mostrar el aviso de cookies y cerrarlo con Enter: el foco no se pierde.
4. Ampliar al 200 % y a 375 px: sin desplazamiento horizontal; las tablas se desplazan dentro de su caja.
5. Abrir los informes (`informes/evidencias-accesibilidad/axe-antes.json` y `axe-despues.json`) y el contraste de pasos: 4,35:1 → 6,71:1.
6. Lanzar Lighthouse (pestaña Accesibilidad) sobre `privacidad.html` o el carrito: 100.

## 13. Complemento: panel del administrador real (11/12/2026)

Con la sesión de administrador iniciada por el equipo (no se leyeron ni se expusieron credenciales), en el navegador integrado y con datos ficticios locales. axe-core 4.14.1 inyectado como archivo temporal servido por el propio servidor (se borró después; no está en el commit).

### Auditoría automática (axe, 0 violaciones y 0 «incompletas» en todo)
Panel (resumen), pendientes y citas, buscador, conversaciones, contactos, obras publicadas, alta de obra, ofertas (lista, formulario y formulario con errores), encuestas, histórico de presupuestos, histórico de pagos y 4 detalles de solicitud: **nº 7** (2 fotos y documentos), **nº 3** (confirmada, con documento y factura), **nº 1** (pendiente) y **nº 8** (rechazada). Total: 17 estados reales; los de demostración ya estaban en la sección 7.

### Pruebas manuales en el panel real
- **Fotos** (solicitud 7): 2 imágenes cargadas; texto alternativo «Foto 1 de 2 adjuntada por el cliente a la solicitud nº 7» (y 2 de 2): descriptivo y único.
- **Nombres accesibles** de los controles de la Fase 2: «Confirmar o rechazar la solicitud nº N», «Ver la solicitud nº N», «Ver documento de confirmación (PDF)», «Ver factura del pedido nº N (PDF)», «Editar / Reactivar / Borrar la oferta …». Todos empiezan por su texto visible.
- **PDF con teclado**: Enter en «Ver documento de confirmación (PDF)» → se anuncia en `role="status"` «Documento abierto: confirmacion-solicitud-7.pdf.».
- **Error 409** (solicitud cambiada por otro en paralelo, provocado con una petición directa): el mensaje «La solicitud ya no está pendiente» sale en el `<p id="estado" role="status">` y se anuncia. Probado con el formulario «Confirmar cita» y con el botón «Rechazar solicitud».
- **Foco tras un 409: fallo real, corregido.** El listado se volvía a pintar, el botón pulsado desaparecía y el foco caía en `<body>`. Ahora pasa al área de trabajo (`#zona`), como en las operaciones correctas. Antes del arreglo: `BODY`; después, en los dos casos: `zona`.
- **Validación en el formulario de ofertas**: foco al primer campo inválido, `aria-invalid="true"` y mensaje «Completa este campo.» enlazado con `aria-describedby`.
- Confirmaciones de borrar, rechazar y completar: diálogos nativos `confirm()`, accesibles de serie; ya probados con teclado (sección 8).

### Corrección
| Problema | Archivo y línea | Cambio |
|---|---|---|
| Foco perdido tras un error 404/409 en una operación del detalle | `vista/panel.js:160-163` | Tras `abrir(regreso)` se hace `zona.focus()` |

### Regresión
axe sobre los 35 estados de la sección 3: 0 violaciones. `npm test`: 347 comprobaciones, 4 fallos conocidos (igual que la referencia).

### Zoom real al 200 %
**No se ha podido comprobar con el zoom del navegador**: el navegador integrado y la automatización no permiten cambiar el zoom de página. Siguen valiendo solo las comprobaciones a 640 y 375 px de la sección 7, que **no equivalen** al zoom real. Prueba manual: Edge, Ctrl + «+» hasta 200 %, recorrer inicio, un formulario, carrito, `privacidad.html` y el panel buscando texto cortado, solapes o desplazamiento horizontal.

### Qué está probado y qué no
- **Auditoría automática** (axe 52 estados entre visitante, demostración y panel real; Lighthouse en 3 páginas): sin violaciones.
- **Pruebas manuales**: teclado, foco, textos alternativos, nombres accesibles, 409, validación (secciones 8 y 13), solo en Edge.
- **Conformidad WCAG 2.2 AA completa: no demostrada.** Faltan lector de pantalla (instrucciones en la sección 10), zoom real, WAVE/TAW sobre la web publicada, otro navegador y la accesibilidad interna de los PDF (Marcos).
