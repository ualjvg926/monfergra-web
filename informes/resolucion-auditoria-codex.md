# MONFERGRA · Resolución de la auditoría de Codex (fases 8.1 a 8.4)

Equipo 10 · Tecnologías Web · Rama `vista-correcciones-finales` · Entrega 14/12/2026  
Auditoría de origen: [`auditoria-codex-final.md`](auditoria-codex-final.md) (HEAD auditado `5956dc4`; se conserva intacta). 13 hallazgos: 0 P0, 1 P1, 8 P2, 4 P3.

| Subfase | Hallazgos | Estado |
| --- | --- | --- |
| 8.1 | A-01 (P1) | **Resuelto** (11/12/2026), commit local «Vista: garantiza la coherencia del pedido ante errores de consulta» |
| 8.2 | A-02, A-09 | **Resueltos** (11/12/2026), commit local «Vista: alinea las validaciones y representa correctamente el estado del pago» |
| 8.3 – 8.4 | A-03 … A-08, A-10 … A-13 | Pendientes |

## 8.1 · A-01 · El pago recupera importes antiguos cuando no puede leer el pedido

Trabajo hecho con ayuda de Claude Code a petición de Juan. Las pruebas son reales (servidor y MariaDB locales, datos ficticios), salvo el fallo HTTP del GET de detalle, que se provocó con un proxy local (ver «Pruebas»).

### Estado de Git al empezar

- Rama `vista-correcciones-finales`, HEAD `5956dc4`, árbol limpio salvo `informes/auditoria-codex-final.md` (sin versionar, conservado).
- `git fetch origin --prune` correcto: `origin/main` sigue en `06159a9` y `origin/vista-conexion-api` en `5c4fcbb`. 7 commits por delante y 0 por detrás. **Ningún cambio nuevo de los compañeros.** Sin merge, rebase, reset ni push.

### Evidencia original (Codex)

Piscinas añadida con oferta a 45 €, oferta retirada, `POST /api/pedidos` correcto y 503 solo en el `GET /api/pedidos/:id` posterior: la pasarela mostraba la línea a 45 € con total 50 €, también tras recargar. Riesgo añadido: la asociación de líneas por posición y número de líneas falla si otra pestaña cambia el carrito conservando ese número.

### Causa raíz confirmada

En `vista/visitante.js` (versión `5956dc4`, líneas 87–89 y 98–103):

1. `recurso('pedidos/' + id).catch(() => null)` convertía cualquier fallo del GET en «sin detalle».
2. Sin detalle, `resumenPedido(null)` construía las líneas con `requests` (el carrito antiguo) y sus importes.
3. Ese texto se guardaba en `sessionStorage` (`monfergra-pedido.lineas`) y se reutilizaba en pasarela, resultado y recarga, mientras el total venía del POST. De ahí 45 € frente a 50 €, persistente.
4. Con detalle, las líneas se emparejaban con el carrito **por posición**, solo si coincidía la longitud: un cambio de carrito desde otra pestaña conservando el número de líneas daba descripciones de una solicitud con importes de otra.

El servidor no tenía el fallo: recalcula importes, los persiste y cobra `pedido.total` de la base (`pagoControlador.js`).

### Contrato usado (sin cambios)

- `POST /api/pedidos` → `{ pedido_id, estado, total, total_solicitudes }`.
- `GET /api/pedidos/:id` → `{ id, fecha, estado, total, solicitudes: [{ id, servicio, importe, estado }] }`, total = suma de las líneas persistidas.

Es suficiente para identificador, descripción (servicio + nº de solicitud), importe por línea, total y estado del pedido. **No se ha modificado el controlador.** Mejora opcional para Marcos (no imprescindible): añadir `localidad` / `direccion_piscina` a cada solicitud del GET, como ya hace `datosParaDocumento`, si se quiere mostrar también el lugar en la pasarela.

### Corrección

Solo en `vista/`:

| Archivo y líneas | Cambio |
| --- | --- |
| `vista/visitante.js:84–91` | Tras el POST se guarda **solo** la referencia confirmada: `{ id, total, totalCarrito }`. Ya no se generan líneas a partir del carrito. `totalCarrito` solo sirve para avisar si el importe cambia |
| `vista/visitante.js:99–111` | `resumenPedido()` queda para carrito, «Tus datos» y demostración. Nueva `lineasPedido()`: «Solicitud nº *id* · *servicio* · *importe*», todo procedente del pedido persistido, identificado por el nº de solicitud |
| `vista/visitante.js:112–147` | `cargarDesglose(id)`: consulta el pedido y valida la respuesta (mismo `id`, estado, líneas con id, servicio e importe). Descarta respuestas antiguas o de otro pedido. Si el pedido ya no está pendiente o da 404, lo retira y avisa con su número. Ante 5xx, red o respuesta inesperada conserva la referencia y guarda el error para mostrarlo |
| `vista/visitante.js:149–162` | `pintarPago(pedido)`: sin desglose muestra «Total confirmado del pedido nº X», el mensaje de error y «Reintentar la consulta del pedido», y desactiva «Simular pago aprobado/rechazado». Con desglose muestra líneas y total del servidor y, si difiere del carrito, «Importe confirmado: … En el carrito figuraban …» antes de autorizar el pago |
| `vista/visitante.js:189–194` | Al entrar en la pasarela (también al recargar) sin desglose, se consulta una vez; después solo con el botón de reintento. Nunca se vuelve a crear el pedido |
| `vista/visitante.js:258–294` | `resolverPago` se niega a pagar sin desglose aunque se fuerce el botón. El resultado usa `lineasPedido`. Los botones solo se reactivan si hay desglose. Botón de reintento conectado |
| `vista/index.html:97` | En `#pago`: `<p id="aviso-pedido" role="status">` y `<button id="reintentar-desglose" hidden>` |
| `vista/estilo.css:72` | `#pago button:disabled` con fondo gris para que el bloqueo se vea (antes era idéntico al botón activo) |

Compatibilidad: un `monfergra-pedido` guardado por la versión anterior (con `lineas` y sin `solicitudes`) se trata como «sin desglose» y se vuelve a consultar; sus líneas antiguas no se muestran.

### Pruebas realizadas

Entorno: Node **24.22.3** (runtime de Codex, por ruta absoluta y sin tocar el PATH), servidor propio en el puerto 3005 sobre una base temporal `monfergra_pruebas_a01` creada con el arnés del proyecto (`arnes.crearBase`) y borrada al terminar. Importes ficticios 70 € (Obras), 50 € (Piscinas, 45 € con oferta del 10 %) y 60 € (Socorrismo). La base `monfergra` del equipo no se tocó. Navegador integrado de Claude (Chromium). Un proxy local en el puerto 3006 reenviaba todo y, solo cuando se le indicaba, sustituía la respuesta de `GET /api/pedidos/:id` por un 503 JSON, un 502 HTML, el JSON con otro `id` o una demora de 8 s. **El POST del pedido, el carrito, los pagos, las facturas y la base fueron reales.**

| Prueba | Resultado |
| --- | --- |
| A · Una línea | Obras 70 €. Pasarela «Solicitud nº 4 · Obras y mantenimiento · 70,00 €», total 70 €. Pago aceptado 70 €. PDF 200 `application/pdf`, `%PDF-1.4`. **OK** |
| B · Cuatro líneas, dos de Piscinas | Pedido 5: líneas nº 5 y 6 de Piscinas, nº 7 de Obras y nº 8 de Socorrismo, cada una con su importe. **OK** |
| C · Contactos y precios distintos | MariaDB: Bea, Carlos, Dora y Eva con correos distintos. Importes 50/50/70/60. **OK** |
| D · Oferta retirada entre carrito y pedido | Carrito 220 € (45+45+70+60). Pedido 230 €. Pasarela con líneas del servidor y aviso «Importe confirmado: 230,00 €. En el carrito figuraban 220,00 €…». **OK** |
| E · Oferta retirada + 503 tras POST correcto | Pedido 6 creado (carrito 45 €, servidor 50 €). Pasarela: ninguna línea, «Total confirmado del pedido nº 6: 50,00 €», «No se ha podido obtener el desglose… (error 503)… No puedes pagar hasta verlo», reintento visible, botones de pago desactivados. El texto de la pasarela no contiene «45,00». Pulsar «aprobar», incluso reactivándolo a mano, no llamó a `/api/pagos`. **OK** · [captura](evidencias-a01/pago-503.jpg) |
| F · Recarga durante el 503 | Se mantiene el pedido nº 6 y su total de 50 €. Nueva consulta automática, mismo mensaje, sin importes antiguos. Ningún pedido nuevo. **OK** |
| G · Reintento | Con 503 sigue bloqueado. Con la API disponible: «Solicitud nº 9 · Piscinas · 50,00 €», total 50 €, aviso de cambio 45 → 50 y pago habilitado. Pago 50 €. PDF «Piscinas · Vícar 50,00 € · Total: 50,00 €». **OK** |
| H · Rechazo y reintento | Pedido 5: rechazado (230 €), recarga en `#pago` con el mismo desglose y aceptado (230 €). BD: un pago rechazado y otro aceptado. PDF con las 4 líneas y total 230 €. **OK** |
| I · Dos pestañas, mismo número de líneas | Pestaña 1 en «Tus datos» con «Obras · 70 €». La pestaña 2 quita Obras y añade Socorrismo (sigue 1 línea). Al confirmar en la pestaña 1, la pasarela muestra lo que el servidor pidió realmente: «Solicitud nº 10 · Socorrismo · 60,00 €», total 60 €, aviso 70 → 60. Reproducible con el contrato actual. **OK** |
| J · 404, sesión caducada e inesperadas | 502 HTML: error y reintento, sin pago. JSON de otro pedido (`id`+1000): «respuesta inesperada», no se guarda. Sesión borrada en BD y recarga: 404, vuelta al carrito con «No encontramos el pedido nº 7 en esta sesión (puede haber caducado)…». Respuesta antigua (GET del pedido 8 demorado 8 s mientras se confirmaba el pedido 9): al llegar no sobrescribió el pedido 9. **OK** |
| K · Sin duplicados | Doble envío inmediato del formulario de facturación: un solo pedido (9). Dos `POST /api/pedidos` simultáneos: 201 y 409. Doble clic en «aprobar»: un solo pago. BD final: pedidos 4–10 con una línea cada uno salvo el 5 (4 líneas). Ningún pedido tiene más de un pago aceptado. **OK** |
| L · Modo demostración | Servido como estático sin API: carrito → datos → pasarela con «Piscinas · Roquetas de Mar», sin pedido guardado ni aviso ni reintento. Rechazo y aceptación como antes. **OK** |

Coherencia comprobada en cada caso entre interfaz, respuesta de la API, pedido persistido, pago y factura PDF (texto extraído del PDF en el navegador). Sin excepciones JavaScript en consola, solo los errores de red provocados. `node --check vista/visitante.js` correcto.

**`npm test` con Node 24.22.3:** 347 comprobaciones, 0 fallos (ejecutado después de las pruebas de navegador, no a la vez). Con Node 22.20.0 la referencia sigue siendo 343/347 por `TextDecoder('windows-1252')` (A-05, sin cambios). No se han modificado las pruebas del controlador.

### Limitaciones

- La pasarela ya no muestra la localidad o dirección de cada línea porque el GET no la devuelve. Se identifica por nº de solicitud y servicio. Ver «Mejora opcional para Marcos».
- Si se pierde la respuesta del propio POST (red cortada justo después de crear el pedido), la vista no conoce el número. El servidor impide duplicados (carrito vaciado y bloqueo por sesión) y el pedido figura en `GET /api/pedidos`, pero la vista no lo recupera automáticamente. Es un caso distinto de A-01.
- El fallo HTTP se provocó con un proxy y no con una caída real del servidor. Las pruebas usaron el navegador integrado (Chromium), no Edge normal.
- A-09 («✓ Pago» tras un rechazo) se corrigió después, en la 8.2.

### Estado final

**A-01 resuelto y verificado.** Hash: el del commit local «Vista: garantiza la coherencia del pedido ante errores de consulta», hijo de `5956dc4` (ver `git log`; un commit no puede contener su propio hash). Sin push ni merge.

## 8.2 · A-02 y A-09 (11/12/2026)

Trabajo hecho con ayuda de Claude Code a petición de Juan. Datos ficticios; servidor y MariaDB locales (base temporal `monfergra_pruebas_a02a09_<pid>` creada con el arnés del proyecto y borrada al terminar, puerto 3005); un proxy local (3006) solo para provocar el 503 del `GET /api/pedidos/:id`; un servidor estático (3007) sin API para la demostración. Node 24.22.3 por ruta absoluta (runtime de Codex), sin tocar el PATH. No se modificó el controlador ni sus pruebas. Git: `git fetch` correcto, sin cambios remotos; sin merge, rebase ni push.

### A-01 sigue bien
Pasarela con 503 en el detalle: «? Pago sin confirmar», total confirmado del pedido, mensaje con el error 503, botones de pago desactivados y «Reintentar» visible; tras recargar sigue igual; al volver la API, el reintento (con Enter) muestra «Solicitud nº N · Piscinas · 50,00 €», total 50 € y habilita el pago. Con el 503 nunca aparece «✓ Pago». No se reintrodujeron líneas ni importes del carrito.

### A-02 · Teléfono y foco de errores

**Causa.** `vista/vista.js` validaba `^\+?[\d ]{9,15}$`: contaba los espacios dentro del máximo de 15, por lo que `+123 456 789 012 345` (15 cifras, 20 caracteres) se rechazaba. El servidor (`comun.js`, `PATRON_TELEFONO` + `max: 20`) acepta de 9 a 15 **cifras**, solo cifras, espacios y un `+` inicial, hasta 20 caracteres. El campo del HTML no tenía `maxlength` ni `pattern`, y el de contacto (`pattern="…|\+?[0-9 ]{9,15}"`) repetía el error. Tras un 400 con `campos`, la vista marcaba los campos pero no movía el foco.

**Corrección** (solo vista; validadores sin tocar):

| Archivo y líneas | Cambio |
| --- | --- |
| `vista/vista.js:5` | Mensaje del teléfono: 9 a 15 cifras, espacios y `+` inicial, máximo 20 caracteres |
| `vista/vista.js:17-18,23` | `PATRON_TELEFONO` idéntico al del servidor y límite de 20 caracteres tras recortar |
| `vista/vista.js:125-126` | Tras un 400: foco en el primer campo con `aria-invalid=true` **en el orden del formulario** que sea visible (`offsetParent`); campos desconocidos del servidor se ignoran; valores, `aria-describedby` y mensaje junto al campo se conservan |
| `vista/index.html:34,58,68` | Tres teléfonos con `maxlength="20"`, `pattern` equivalente e `inputmode="tel"` |
| `vista/index.html:86` | Contacto: patrón de teléfono con el mismo criterio de cifras |

Formularios afectados por el validador compartido: Piscinas, Obras y Socorrismo (`vista.js`) y Contacto (`prepararFormulario`, que ya enfocaba el primer inválido). Registro/cuenta de cliente (`cliente.js` también usa el patrón) **no existe en la vista actual**, solo en la API.

**Pruebas** (11 valores × 3 formularios = 33 comparaciones, y los mismos valores contra el validador real del servidor):

| Caso | Vista | Servidor |
| --- | --- | --- |
| `+123 456 789 012 345` (15 cifras, 20 car.) | válido | válido |
| `600123456`, `+34 600 123 456`, `6 0 0 1 2 3 4 5 6` | válido | válido |
| `60012345a` (letras), `600-123-456`, `++34600123456` | no | no |
| `6001234` (corto), `1234567890123456` (16 cifras), `+123 456 789 012 3456 7` (>20 car.), vacío | no | no |

Coinciden los 11 casos en los tres formularios y también `checkValidity()` del HTML. Contacto acepta el internacional y sigue rechazando 16 cifras. **Formulario vacío por teclado** (Tab ×8 y Enter): seis mensajes, `aria-invalid` en seis campos y foco en «Nombre». **Envío real por teclado** con `+123 456 789 012 345`: aceptado por el servidor y línea en el carrito (50 €). **Error del servidor:** respuesta 400 con `campos` en orden inverso (localidad, correo, teléfono) y uno inexistente: foco en el teléfono (primero del formulario), valores conservados, `aria-describedby="error-telefono"` con el mensaje del servidor, aviso «Datos no válidos» y botón reactivado. Con el formulario en una sección oculta no se mueve el foco. axe: 0 violaciones con los errores del cliente y en Contacto.

**Diferencia cliente/servidor.** Los errores detectados por la vista salen antes de enviar. Los del servidor solo pueden aparecer hoy por manipulación o cambios futuros, porque ambas reglas coinciden. Con el servidor real no se puede producir un 400 de campo con datos que la vista acepte; **ese 400 se simuló sustituyendo `fetch` en la página** por una respuesta con el formato real de `respuestas.invalido` (`{ok:false,error,campos}`, formato comprobado contra el servidor real).

**Limitaciones.** El `pattern` del HTML se aplica al valor sin recortar (`maxlength=20` cuenta los espacios de los extremos); el JS recorta, como el servidor. Sin lector de pantalla.

**Estado: resuelto y verificado.**

### A-09 · Indicador de pago

**Causa.** `pintarPasos()` ponía «✓» a todo paso anterior al actual según la **posición** de la ruta: al llegar a `#resultado` tras un rechazo, «Pago» salía como hecho.

**Corrección** (`vista/visitante.js`; el pedido persistido sigue siendo la fuente de verdad y no se guarda ningún estado nuevo en `sessionStorage`):

| Archivo y líneas | Cambio |
| --- | --- |
| `vista/visitante.js:163-171` | Nueva `estadoPago(ruta, pedido)`: «✓ Pago aceptado» solo en `#resultado` si el servidor devolvió `aceptado`; «✗ Pago rechazado» en `#resultado` tras rechazo o en `#pago` si el último intento **de ese pedido** fue rechazado; «? Pago sin confirmar» si el pedido guardado no tiene el desglose confirmado (503, red, consulta en curso); «Pago pendiente» en el resto |
| `vista/visitante.js:173-190` | `pintarPasos()` usa ese texto para el paso «Pago» y mantiene «✓» solo para Carrito y «Tus datos»; el enlace para volver se conserva |
| `vista/visitante.js:280` | `resultado` guarda `pedidoId` para no mezclar un rechazo de otro pedido |
| `vista/visitante.js:308-313` | Tras «Reintentar la consulta» el botón se oculta: el foco pasa al título de la pasarela (antes quedaba en `body`) |

Cada estado lleva **símbolo y texto** (no depende del color); se usan los colores ya validados (`#202020` y `#595959` sobre `#fafafa`). No se tocaron `index.html` ni `estilo.css` para A-09.

**Pruebas** (servidor real salvo el 503, por proxy):

| Prueba | Resultado |
| --- | --- |
| Pago pendiente | «✓ Carrito \| ✓ Tus datos \| Pago pendiente \| Confirmación» |
| Pago rechazado | `#resultado`: «✗ Pago rechazado», «El pago no se ha realizado», sin justificante; el servidor registra el rechazo |
| Reintento | «Volver a intentarlo» lleva a `#pago` con «✗ Pago rechazado» visible y botones activos |
| Recarga tras rechazo | Se mantiene el pedido y el desglose; el paso pasa a «Pago pendiente» (el pedido sigue sin pagar; el servidor no expone el último intento, ver limitaciones) |
| Pago aceptado | «✓ Pago aceptado»; solo aparece con la respuesta `aceptado`; pedido retirado del almacén de la pestaña |
| Recarga tras aceptación | Vuelve al carrito sin «✓ Pago» (el resultado no se persiste, por diseño anterior) |
| Justificante | `GET /api/pedidos/4/factura` → `application/pdf` (4111 B); el botón crea el enlace `justificante-SIM-….pdf` con `blob:` (la descarga se interceptó, no se guardó el archivo) |
| 503 en el detalle | «? Pago sin confirmar», pagar bloqueado, reintento visible; con recarga igual |
| Recuperación | Con API de nuevo: Enter en «Reintentar» → línea del servidor, «Pago pendiente», pago habilitado, foco en el título |
| Demostración (3007, sin API) | Pendiente → rechazo («✗ Pago rechazado») → reintento → aceptación («✓ Pago aceptado») sin llamar a la API |
| Móvil 375 px | Los mismos estados; sin desborde horizontal, barra de pasos de 88 px; menú «Menú»: abre, Escape cierra y devuelve el foco |
| Teclado | Formularios, «Reintentar» (Enter) y menú con teclado; botones de pago con foco habitual |

**axe-core 4.14.1** (`wcag2a/aa`, 2.1, 2.2 AA y buenas prácticas): **0 violaciones** en 11 estados (A-02 con errores, Contacto con errores, pago pendiente, pago rechazado, pago tras rechazo, pago aceptado y pago sin confirmar, a 1024 px y a 375 px). El contraste de los nuevos textos del indicador lo comprueba la regla `color-contrast` (incluida): sin fallos.

**Limitaciones.** (1) Tras recargar con un rechazo previo se muestra «Pago pendiente»: `GET /api/pedidos/:id` solo devuelve `pendiente_pago`; saber que hubo un rechazo exigiría un campo nuevo en el controlador (**mejora opcional para Marcos**) o guardar ese hecho en la pestaña, que no se hizo para no reintroducir estados persistidos. (2) En demostración no se enlaza «Pago» para volver. (3) El 503 se provocó con un proxy, no con una caída real. (4) Navegador integrado (Chromium), no Edge; sin lector de pantalla. (5) No se guardaron capturas; la evidencia son los resultados de la sesión anotados arriba.

**Estado: resuelto y verificado.**

### Resultado de las pruebas automáticas
`npm test` con Node 24.22.3 (después de las pruebas de navegador, no a la vez): **347 comprobaciones, 0 fallos**. Controlador y sus pruebas sin modificar.
