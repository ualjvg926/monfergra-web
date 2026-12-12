# MONFERGRA · Resolución de la auditoría de Codex (fases 8.1 a 8.4)

Equipo 10 · Tecnologías Web · Rama `vista-correcciones-finales` · Entrega 14/12/2026  
Auditoría de origen: [`auditoria-codex-final.md`](auditoria-codex-final.md) (HEAD auditado `5956dc4`; se conserva intacta). 13 hallazgos: 0 P0, 1 P1, 8 P2, 4 P3.

| Subfase | Hallazgos | Estado |
| --- | --- | --- |
| 8.1 | A-01 (P1) | **Resuelto** (11/12/2026), commit local «Vista: garantiza la coherencia del pedido ante errores de consulta» |
| 8.2 | A-02, A-09 | **Resueltos** (11/12/2026), commit local «Vista: alinea las validaciones y representa correctamente el estado del pago» |
| 8.3 | A-03, A-08 | **Resueltos** (12/12/2026), commit local «Vista: mejora la exactitud de los históricos y el acceso a documentos» |
| 8.4A.1 | R-01 (P1) y C1/R-02 (P1, dependencia) de la [reauditoría](reauditoria-codex-final.md) | **R-01 resuelto** (12/12/2026). **C1 integrado en la vista, no cerrado**: quedan dos problemas del controlador para Marcos (C1-a y C1-b) |
| 8.4A.3 | P1 de la [verificación de importes](verificacion-final-importes.md): pedido válido de 0,00 € bloqueado | **Resuelto en la vista** (12/12/2026) |
| 9 | Integración con el controlador del 12/12 (`76c848c`) | **Integrado y adaptado** (12/12/2026). Commits locales `067ec17` y `7808d43`. Siguen abiertas C1-a, C1-b, C1-c y M15 (Marcos) |
| 8.4 | A-04 … A-07, A-10 … A-13 | Pendientes |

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

## 8.3 · A-03 y A-08 (12/12/2026)

Trabajo hecho con ayuda de Claude Code a petición de Juan. Solo se modificó `vista/`; controlador, modelos y sus pruebas, sin tocar.

### Estado de Git y entorno

- Rama `vista-correcciones-finales`, árbol limpio. HEAD `aeae37c` («Docs: incorpora la auditoría técnica independiente de Codex», ya creado sobre `ef89ad4` en la sesión anterior; el informe de Codex está versionado, intacto y sin credenciales ni datos personales: solo menciona variables de configuración). `git fetch origin`: `origin/main` sigue en `06159a9`, 0 commits nuevos de los compañeros. Sin merge, rebase ni push.
- Node **24.22.3** por ruta absoluta (runtime de la app de Codex, `…\OpenAI.CodexPrimaryRuntime…\dependencies\node\bin\node.exe`), sin tocar el PATH (el del sistema es 22.20.0).
- MariaDB de XAMPP arrancado para la fase y detenido al terminar. Base temporal `monfergra_pruebas_a03a08_<pid>` creada con el arnés del proyecto (`arnes.crearBase`, usuario de aplicación con permisos DML) y **borrada al terminar** junto con su usuario y su carpeta de subidas. La base `monfergra` no se tocó.
- Servidor de pruebas en 3005; proxy local en 3006 que reenvía todo y, solo cuando se le indica, demora una ruta o responde 401/404/409, HTML en lugar de PDF o corta la conexión. Navegador integrado de Claude (Chromium) y **Microsoft Edge 158** automatizado con un perfil temporal (puppeteer-core) y la sesión de un administrador de pruebas de la base temporal (contraseña aleatoria del arnés).
- Datos ficticios sembrados: 271 pagos (231 aceptados y 25 rechazados en diciembre de 2026, 15 aceptados en noviembre) y 248 presupuestos (241 de Obras y 7 de Piscinas; 6 de Piscinas en octubre, detrás de las 200 filas más recientes). Una foto ficticia, un contacto y una encuesta para la regresión.

### A-03 · Históricos y «Ventas del mes»

**Causa raíz** (`vista/panel.js` en `aeae37c`):

1. `inicio()` (l. 216–225) pedía `historicos/pagos?estado=aceptado&limite=200&desde=<mes>` y sumaba `items` en el navegador: con más de 200 pagos aceptados en el mes faltaban los restantes. Ignoraba el campo `suma` que ya devuelve la API.
2. `historico()` (l. 430–447) quitaba `servicio` de la consulta, pedía las 200 filas más recientes y filtraba por servicio en el navegador: un presupuesto del servicio buscado fuera de esas 200 no aparecía. Además, sin forma de ver más allá de 200 filas.

**Contrato comprobado** (sin cambios): `historicoControlador.js:11–30` valida `estado`, `q`, `servicio`, `desde`, `hasta`, `limite` (1–200) y `offset`, y responde `{ total, suma?, limite, offset, items }`. `pagoModelo.historico` calcula `total` y `suma` con la misma condición `WHERE` y **sin** `LIMIT` (suma solo `estado = 'aceptado'`); `solicitudModelo.historicoPresupuestos` filtra por `sv.nombre = servicio` y por `tipo_solicitud = 'presupuesto'` **antes** de `LIMIT/OFFSET`. La paginación completa existe: no hacía falta inventar parámetros.

**Corrección:**

| Archivo y líneas | Cambio |
| --- | --- |
| `vista/panel.js:252–260` | «Ventas del mes» muestra `suma` del servidor (pedido con `limite=1`; la suma no depende del límite). Si la API no la devolviera, «No disponible», nunca una cifra parcial |
| `vista/panel.js:465–510` | `historico()`: los filtros del formulario (también `servicio`) van al servidor; páginas de 50 con `limite` y `offset`; resumen «Resultados 51–100 de 248 (página 2 de 5)» o «N resultados»; botones «Página anterior/siguiente» en un `nav` con nombre accesible. Se pagina con los filtros **aplicados** (lo escrito sin pulsar «Filtrar» no se mezcla). Respuestas tardías descartadas por turno. Si la página pedida ya no existe, vuelve a la primera. Ante un error, se retira el listado anterior (podía no corresponder al filtro) y se muestra «No se ha podido cargar el listado…» además del mensaje de `fallo()` (401/403 → acceso) |
| `vista/panel.js:473–474` | Se conservan las opciones de servicio: solo Obras y Piscinas, porque el histórico de presupuestos es de visitas técnicas; las reservas de Socorrismo no aparecen (el servidor también lo impone) |
| `vista/panel.js:74–88` | `formulario()`: tras enviar, el foco vuelve al botón si se había perdido al desactivarlo (antes, tras «Filtrar», quedaba en `<body>`). Mismo criterio que ya tenía `boton()` |
| `vista/panel.js:36–41` | Tabla sin controles dentro (históricos): su caja desplazable recibe el foco (`tabindex=0`, `role=region`, «Tabla de resultados») para moverla con las flechas en móvil. Lo detectó axe (`scrollable-region-focusable`) a 375 px; el problema ya existía antes |
| `vista/demo-admin.js:83–96` | La demostración imita el contrato: `servicio`, `limite`, `offset`, `total` y `suma` de aceptados |

**Pruebas y resultados** (navegador integrado y Edge; base temporal):

| Prueba | Base de datos | API | Interfaz | Resultado |
| --- | --- | --- | --- | --- |
| Ventas de diciembre (231 aceptados) | 231 · 3 322,50 € | `total` 231, `suma` 3322.50 | «Ventas del mes 3322,50 €» | **OK**. El código anterior habría mostrado 2 899,75 € (200 filas) |
| Rechazados y periodo | 25 rechazados (2 499,75 €) y 15 de noviembre (7 500 €) | `estado=rechazado` → `suma` 0.00; sin fechas 271 / 10 822,50 | No suman en el indicador | **OK** |
| Histórico de pagos, aceptados de diciembre | 231 | 231 | 5 páginas; sumando la tabla página a página: 231 filas, 3 322,50 € | **OK** |
| Histórico de presupuestos completo | 248 | 248 | 5 páginas, 248 filas distintas, sin huecos ni duplicados | **OK** |
| Servicio = Piscinas | 7 | 7 | 7 filas (6 de octubre). Antes: 1 (solo la de las 200 primeras) | **OK** |
| Servicio + fechas (12–14/10) | 3 | 3 | 3 filas | **OK** |
| Listado vacío (Piscinas, rechazada, desde 01/12) | 0 | 0 | «Sin resultados.», sin navegación | **OK** |
| Filtro cambiado sin pulsar «Filtrar» y página siguiente | — | — | La página 2 sigue siendo de aceptados | **OK** |
| Respuesta lenta (3 s) de una página y filtro nuevo | — | — | La respuesta tardía no pinta | **OK** |
| Errores HTTP del histórico (409, 404, red, 401) | — | — | Mensaje del servidor o de conexión, listado retirado; 401 → formulario de acceso con foco en «Usuario» | **OK** |
| Teclado | — | — | Enter en «Página siguiente» → foco en el resumen del nuevo rango; Tab llega a la tabla y a «Página anterior/siguiente»; «Filtrar» conserva el foco con éxito y con error; en Edge, flechas desplazan la tabla (0 → 168 px de 168) | **OK** |
| 375 px | — | — | Sin desbordamiento de página; tabla desplazable dentro de su caja; botones de página de 48 px de alto | **OK** |
| Demostración | — | — | 60 pagos de prueba: 2 páginas, «Ventas del mes» 550,00 € (solo aceptados); filtro de servicio | **OK** |

**Estado de la paginación:** completa. La API admite `limite` + `offset` y devuelve `total`; la vista recorre todas las páginas. No hay límite oculto.

**Limitaciones.** Tamaño de página fijo (50). Sin salto a una página concreta. «Ventas del mes» es el mes natural según la fecha del navegador y la fecha del servidor (`DATE(p.fecha)`), como antes. Pruebas con datos sembrados por SQL directamente en la base temporal, no creados por el recorrido del visitante.

**Dependencias de Marcos:** ninguna.

**Estado final A-03: resuelto y verificado.**

### A-08 · Acceso al PDF del administrador

**Causa raíz** (`vista/panel.js:115–136` en `aeae37c`). `abrirPdf()` esperaba el `fetch` y el `blob()` y después llamaba a `window.open`. Los navegadores solo permiten abrir ventanas durante unos segundos tras la pulsación (activación transitoria): con una respuesta lenta, `window.open` devolvía `null` y el código lanzaba una descarga automática. En ambos caminos escribía «Documento abierto», y la URL blob se revocaba a los 60 s sin que el usuario tuviera otra forma de llegar al documento.

**Corrección** (`vista/panel.js`, `vista/admin.js`):

| Archivo y líneas | Cambio |
| --- | --- |
| `vista/panel.js:125–133` | Un solo PDF preparado a la vez (`pdfPreparado`). `liberarPdf()` lo quita y revoca su URL **60 s después** (margen para la pestaña que lo esté cargando) |
| `vista/panel.js:135–166` | `abrirPdf(url, nombre, descripcion, acceso)`: misma petición con la sesión, misma validación HTTP y de tipo `application/pdf`, mismos mensajes de error. Con el PDF válido deja **dos enlaces explícitos**: «Abrir *…* (PDF)» (`target=_blank`) y «Descargar *…* (PDF)» (`download`). Solo intenta `window.open` si el navegador conserva la activación (`navigator.userActivation.isActive`; si no existe, lo intenta). Mensajes distintos: «Documento abierto en otra pestaña», «Documento preparado: usa Abrir o Descargar» (foco en «Abrir»), «Descarga iniciada… Consulta las descargas del navegador» (no se afirma que termine) y el error. Si mientras llegaba se pidió otro documento o se cambió de pantalla, no se crea nada |
| `vista/panel.js:168–169, 222–235` | `detalle()` libera el PDF anterior y reserva un bloque para los enlaces, compartido por factura y documento de confirmación |
| `vista/admin.js:29, 50` | Al cambiar de sección (`abrir`) o volver al acceso (salir, 401) se libera el PDF preparado |

Se conservan las rutas autorizadas (`/api/admin/solicitudes/:id/documento` y `/api/admin/pedidos/:id/factura`, con la cookie del administrador), los estados que muestran cada botón, la prevención de pulsaciones repetidas (`boton()` desactiva el botón) y la CSP (`default-src 'self'`: los enlaces blob navegan, no se ejecuta nada en línea).

**Pruebas** (Edge 158 automatizado con perfil temporal, sesión real de administrador de pruebas contra el servidor de la base temporal; mismas pruebas para la confirmación de la solicitud nº 2 y la factura del pedido nº 2):

| Prueba | Confirmación | Factura |
| --- | --- | --- |
| Respuesta inmediata, clic real | Pestaña nueva `blob:` y «Documento abierto en otra pestaña…»; foco en el botón; enlaces disponibles | Igual |
| Respuesta demorada **6,5 s** | Ninguna pestaña; «Documento preparado…»; foco en «Abrir el documento de confirmación de la solicitud nº 2 (PDF)» | Igual con «Abrir la factura del pedido nº 2 (PDF)» |
| Apertura explícita con teclado (Enter en «Abrir») | Pestaña nueva `blob:`; «Documento abierto en otra pestaña» | Igual |
| Descarga explícita con teclado (Tab y Enter en «Descargar») | «Descarga iniciada…»; Edge completó la descarga: `confirmacion-solicitud-2.pdf`, 3 421 B, empieza por `%PDF-` | `factura-pedido-2.pdf`, 3 716 B, `%PDF-` |
| Ventanas emergentes bloqueadas (`window.open` → `null`, simulado en la página) | «Documento preparado…», foco en «Abrir» | Igual |
| 404 / 409 (proxy) | «Documento no encontrado» / «La solicitud todavía no está confirmada.»; foco en el botón | Igual |
| 409 real (pedido 3000 marcado como pagado sin pago aceptado) | — | «Este pedido todavía no tiene factura: no hay un pago aceptado.» |
| 401 (proxy) | — | «Inicia sesión como administrador», formulario de acceso con foco en «Usuario» |
| Respuesta HTML en lugar de PDF | «El servidor no ha devuelto un PDF.» | Igual |
| Error de red | «No se pudo conectar con el controlador…» | Igual |
| Pulsación repetida (respuesta de 3 s, clic + clic + Enter) | **1** petición | **1** petición |
| Cambio de documento | Los enlaces pasan a la factura; la URL anterior se revoca a los 60 s (s. 3 → 63) | — |
| Cambio de sección con documento preparado | Enlaces retirados, `pdfPreparado` nulo, URL revocada 60 s después (s. 4 → 64), no antes | — |
| Cambio de sección mientras llega el PDF | Al llegar no aparece nada, ni pestaña, ni mensaje | — |
| Cerrar sesión con documento preparado | «Sesión cerrada.», URL revocada 60 s después | — |
| Modo demostración | «En la demostración no hay documentos PDF: abre el panel desde el servidor.» | — |

En el navegador integrado de Claude, `window.open` de un PDF devuelve `null` (ese panel no muestra PDF): la vista lo trató como bloqueo, mostró «Documento preparado» y dejó el foco en «Abrir», que es lo esperado.

**Evidencias:** [`evidencias-a03-a08/edge-a08-documentos.json`](evidencias-a03-a08/edge-a08-documentos.json) (salida de la primera pasada en Edge) y [`evidencias-a03-a08/edge-a08-liberacion-blob.json`](evidencias-a03-a08/edge-a08-liberacion-blob.json) (segunda pasada, con un registro de cada `URL.revokeObjectURL` y su segundo). En el primer archivo, `cambioDuranteCarga` y `liberadas` **no son válidos**: el guion pulsó un botón oculto dentro de un `<details>` cerrado, y `fetch(blob:)` lo bloquea la CSP incluso con un blob nuevo. Ambos casos se repitieron correctamente en la segunda pasada. Los PDF descargados eran ficticios y se borraron.

**Limitaciones.** (1) Edge automatizado con un perfil temporal, no el Edge habitual de Juan con su sesión: el comportamiento de ventanas emergentes es el del motor, pero conviene repetir a mano en la defensa (factura y confirmación, una vez con el servidor normal). (2) El bloqueo de emergentes se simuló sustituyendo `window.open`; el bloqueo real por respuesta lenta sí se probó (6,5 s). (3) Los errores 401/404/409, el HTML y el corte de red se provocaron con el proxy, salvo el 409 de factura, que es real. (4) «Documento abierto» se basa en que el navegador devolvió una ventana; si una extensión la cerrara después, el enlace sigue disponible. (5) Sin lector de pantalla.

**Dependencias de Marcos:** ninguna.

**Estado final A-08: resuelto y verificado** (pendiente solo la repetición manual en el Edge habitual, ver limitación 1).

### Validación final de la 8.3

- **Regresión del administrador** (servidor real, base temporal): solicitudes pendientes y confirmadas; confirmación con cita (genera documento); rechazo (5244 → `rechazada` en BD); finalización (2 → `completada`, sigue ofreciendo documento y factura); foto de la solicitud cargada con su texto alternativo; documentos; ofertas (crear, quitar y borrar); obras (alta con foto y borrado); contacto marcado como respondido; encuesta publicada; chat (respuesta enviada); históricos; buscador (7 de Piscinas). Sin errores en el registro del servidor.
- **axe-core 4.14.1** (`wcag2a/aa`, 2.1, 2.2 AA y buenas prácticas), pantallas modificadas: resumen, presupuestos (pág. 2 y vacío), pagos (pág. 2 y con error) y detalle con PDF preparado. A 1024 px: **0 violaciones**. A 375 px: `scrollable-region-focusable` en las dos tablas de históricos, corregido (ver A-03) y repetido: **0 violaciones**, también en pendientes. Nombres accesibles: «Página anterior/siguiente» dentro de `nav` «Páginas del histórico de …»; enlaces del PDF con texto completo; enlaces de 38 px de alto.
- **`npm test` con Node 24.22.3**, después de terminar las pruebas de navegador y con el servidor de pruebas detenido: **347 comprobaciones, 0 fallos**.

## 8.4A.1 · R-01 e integración de C1 (12/12/2026)

Trabajo hecho con ayuda de Claude Code a petición de Juan. Origen: [reauditoría independiente de Codex](reauditoria-codex-final.md) (R-01 y R-02/C1), que se conserva intacta.

### Estado de Git y entorno

- Rama `vista-correcciones-finales`, partiendo de `f72cad2`. Se fusionó `origin/main` con el commit de Marcos `f04b7d6` («C1 solucionado») en el merge local `5493e8f`, sin conflictos. **El controlador no se ha tocado.**
- Node **24.22.3** por ruta absoluta (runtime de la app de Codex, `…\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_…\dependencies\node\bin\node.exe`), sin tocar el PATH (el del sistema es 22.20.0).
- MariaDB de XAMPP; base temporal `monfergra_vista_r01` (copia de la base local con datos ficticios) y un usuario con solo `SELECT/INSERT/UPDATE/DELETE` sobre ella, ambos borrados al terminar. Administrador de prueba creado con `crear-admin` y contraseña aleatoria que no se guardó. Servidor en el puerto 3123 y navegador integrado de Claude (Chromium). La base `monfergra` del equipo no se modificó.
- Los fallos tardíos se provocaron en la página, sustituyendo `fetch` solo para `POST /api/pagos`: retener la respuesta real, rechazar con error de red o devolver un 404 JSON simulado. Los 503 de A-01 se simularon igual sobre `GET /api/pedidos/:id`. El resto de peticiones, los pagos, las facturas y la base fueron reales.

### R-01 · Respuesta tardía de pago

**Causa.** `resolverPago` guardaba el resultado, borraba la referencia y navegaba sin comprobar que el pedido de la pestaña fuera aún el del intento. Su `catch` borraba la referencia en 404/409 y su `finally` reactivaba los botones del pedido que hubiera en ese momento.

**Corrección** (`vista/visitante.js:289-332`). Cada intento recuerda su `pedidoId`. Si al volver la respuesta o el error la pestaña tiene otro pedido (o ninguno), el intento no toca la referencia, el resultado, los botones ni la navegación, y solo deja un aviso que nombra el pedido anterior («El pago del pedido nº X ha quedado aceptado/rechazado» o «No se ha podido confirmar el pago del pedido nº X: …»), delante del mensaje que ya hubiera. El `finally` tampoco cambia los botones en ese caso.

| Caso (pedido anterior X, pedido activo Y) | Resultado |
| --- | --- |
| Aceptado tardío (fase anterior) | Y conservado, se paga y sobrevive a la recarga |
| 409 tardío (fase anterior) | Y conservado |
| Rechazado tardío (X = 22, Y = 23) | Referencia, líneas, total, aviso, botones e indicador de Y sin cambios; aviso «El pago del pedido nº 22 ha quedado rechazado.» |
| Error de red tardío (24 → 25) | Sin cambios en Y; aviso «No se ha podido confirmar el pago del pedido nº 24: No se pudo conectar…» |
| 404 tardío, simulado (26 → 27) | Sin cambios en Y ni en su referencia; aviso con el nº 26 |
| `catch`/`finally` de X con el pago de Y en curso (28 → 29) | Los botones de Y siguen desactivados mientras su pago está en curso (antes el `finally` de X los reactivaba); después Y termina aceptado |
| Fuera de orden: Y se paga antes de que llegue el aceptado de X (30 → 31) | El resultado de Y no cambia; el aviso de X queda en la pasarela |
| Rechazo y reintento del mismo pedido, sin demoras (32) | «✗ Pago rechazado», reintento y aceptación correctos |
| Modo demostración (vista servida sin API) | Rechazo, reintento y aceptación correctos; no usa la referencia del servidor |

En la base: **un solo pago aceptado por pedido** (11 pedidos pagados, ningún duplicado).

**Limitación.** En el caso fuera de orden el aviso del pedido anterior se escribe en la pasarela, que ya no está a la vista: el visitante ve el resultado del pedido nuevo, pero no se entera en esa pantalla de que el anterior también se cobró. El pago sí consta en el servidor y en el histórico.

**Estado final R-01: resuelto y verificado.**

### C1 · Integración con la corrección de Marcos

**En la vista** (`vista/visitante.js:120-145`, `163-172`, `237-243` y `303-308`):
- La pasarela solo lista y suma las solicitudes no rechazadas, comprueba que el `total` del servidor coincide con ellas (si no, «respuesta inesperada» y no deja pagar) y avisa de cuántas se rechazaron.
- Si están todas rechazadas, vuelve al carrito con «MONFERGRA ha rechazado todas las solicitudes del pedido nº N: no hay nada que pagar».
- Un 409 al pagar muestra el motivo del servidor («No queda nada que pagar…» o «Este pedido ya no admite pagos»).
- Si el importe registrado no coincide con el mostrado, el resultado lo dice expresamente y, si el pago se rechazó, vuelve a pedir el desglose antes del reintento.

**Comprobado** (fase anterior y esta): rechazo antes de abrir la pasarela, con 70 € en desglose, pago y factura; todo rechazado al cargar y con la pasarela abierta, sin crear pago.

**Rechazo parcial con la pasarela abierta** (pedido 33, después 34 y 35; 70 € Obras + 50 € Piscinas, rechazo real desde `PATCH /api/admin/solicitudes/:id/rechazar`):

| | Importe |
| --- | --- |
| Pasarela al pulsar «Pagar» | **120,00 €** (dos líneas) |
| Registrado por el servidor | **70,00 €** |
| Factura PDF | **70,00 €** (solo Obras) |
| Resultado en la vista | 70,00 € y, tras el cambio, aviso: «el servidor ha registrado 70,00 € y no los 120,00 € que se mostraban…» |
| Pago rechazado y reintento (35) | Mismo aviso; al volver a la pasarela, desglose nuevo de 70 € con el aviso del rechazo; pago y factura de 70 € |

**Conclusión:** el visitante **no** recibe el importe actualizado antes de confirmar. Solo se le informa después. Con el contrato actual la vista no puede garantizarlo, porque `POST /api/pagos` no recibe el importe que vio el visitante. → **C1-a** para Marcos.

**Importes históricos** (pedido 36: 70 € + 50 €, pagado por 120 €, factura FAC-2026-000032 descargada; después se rechaza la solicitud de 50 €):

| Comprobación | Resultado |
| --- | --- |
| ¿Permite el controlador rechazar una línea de un pedido pagado? | **Sí** (200, pedido sigue `pagado`) |
| Pago (`pago.importe`, histórico de pagos del panel) | 120,00 € sin cambios ✓ |
| Devolución | Ninguna; ningún pago nuevo ni negativo ✓ |
| Factura ya emitida (archivo existente) | Idéntica: dos conceptos y 120,00 € ✓ |
| `GET /api/pedidos/36` y `GET /api/pedidos` | `total: "70.00"` con el pedido `pagado` por 120 € ✗ |
| Factura regenerada (archivo PDF ausente) | Mismo número FAC-2026-000032, **un solo concepto y 70,00 €** ✗ |
| Vista | La pasarela no muestra pedidos pagados (avisa de que ya no está pendiente) y el panel muestra el importe del pago (120 €) y el estado de la solicitud por separado: no representa el `total` incoherente |

→ **C1-b** para Marcos.

### Problemas del controlador para Marcos (no corregidos aquí)

**C1-a · El importe cobrado puede no ser el confirmado.** Reproducción: crear pedido con dos líneas (70 + 50); `GET /api/pedidos/:id` → `total 120.00`; como administrador `PATCH /api/admin/solicitudes/<línea de 50>/rechazar`; `POST /api/pagos { pedido_id, resultado: "aceptado" }` → 201 con `importe 70.00`. El visitante había confirmado 120 €. Propuesta: que `POST /api/pagos` reciba el importe mostrado (`importe` o `total_esperado`) y devuelva **409** sin crear pago si no coincide con el calculado. La vista ya reacciona a un 409 y volvería a pedir el desglose.

**C1-b · Rechazo después de pagar.** Reproducción: pedido de 70 + 50 pagado por 120; `PATCH /api/admin/solicitudes/<línea de 50>/rechazar` → 200; `GET /api/pedidos/:id` → `total 70.00`; borrar `subidas/documentos/<número>.pdf` y pedir `GET /api/pedidos/:id/factura` → nueva factura con el mismo número, 70 € y sin el concepto cobrado (`documentoControlador.js:27` regenera con los datos actuales y `emitirFactura` filtra las rechazadas). Propuestas (decide Marcos): no permitir rechazar solicitudes de pedidos pagados (409), o que el total de un pedido pagado y su factura salgan de lo cobrado y no del estado actual de las solicitudes.

### Pruebas automáticas y regresión

- **`npm test` con Node 24.22.3 sin parches** (sin `NODE_OPTIONS` ni preload): **351 comprobaciones, 0 fallos**, código de salida 0 (347 anteriores + 4 de Marcos). Sustituye a la pasada de la fase anterior con Node 22.20 y un decodificador `windows-1252` parcheado, que **no** es equivalente.
- `node_modules` restaurado con `npm ci`: `npm ls --depth=0` sin errores, versiones del lockfile. `package.json` y `package-lock.json` sin cambios.
- **Regresión de A-01**: carrito a 45 € con la oferta del 10 % activa, oferta retirada con la API del administrador (`PATCH /api/admin/ofertas/1/activa`), pedido nº 37 confirmado desde el formulario a 50 €, dos 503 en el detalle (pago bloqueado, «Total confirmado del pedido nº 37: 50,00 €», «Reintentar» visible), recarga, desglose recuperado (una línea de 50 € y aviso 45 → 50), pago y factura de 50 €. **Sin regresión.**

### Limitaciones e incidencias

- El 404 tardío y los 503 son simulados en la página; el error de red se simula rechazando `fetch`.
- Sin lector de pantalla en esta fase (los avisos usan las zonas ya existentes).
- Incidencia durante las pruebas: el servidor de pruebas guardó PDF y correos en `controlador/subidas/` (fuera de git) con números posteriores a los de la base real. Se borraron los 30 archivos creados entre las 13:14 y las 13:27, para que el servidor real no los reutilice. En la fase anterior, al quitar un worktree temporal se vació `controlador/node_modules` (un enlace); se restauró con `npm ci`.

**Estado final:** R-01 **resuelto**. C1 **integrado y probado en la vista, pero no cerrado**: dependen de Marcos C1-a y C1-b.

## 8.4A.2 · Validación del detalle del pedido (12/12/2026)

Origen: P1 nuevo de la [verificación independiente de R-01](verificacion-final-r01.md). Trabajo de Claude Code a petición de Juan. Rama `vista-correcciones-finales`, partiendo de `556838a`; `git fetch` sin cambios (`origin/main` en `f04b7d6`), sin merge ni push.

### Causa raíz

`cargarDesglose` comparaba con `Math.abs(suma - Number(guardado.total)) > 0.005`. Si el total faltaba o no era numérico, `Number()` daba `NaN` y toda comparación con `NaN` es falsa: el desglose se daba por bueno, se mostraba «Total a pagar: NaN €» y se podía pagar. `null` y `""` solo se bloqueaban porque `Number()` los convierte en 0, que no coincidía con la suma. **Reproducido antes de corregir** en Edge: sin `total`, «NaN €», botones activos, un `POST /api/pagos` y el pedido pasó a «pagado».

### Corrección (`vista/visitante.js`)

| Líneas | Cambio |
| --- | --- |
| 7-10 | `centimos()`: admite cadena o número con el formato decimal del contrato, sin signo, hasta `999999.99` (`DECIMAL(8,2)`); devuelve céntimos enteros o `null`. |
| 11-16 | `cuadra()`: todo lo cobrado es válido y suma **exactamente** el total (en céntimos). |
| 18-26 | `leerPedido()` descarta un desglose guardado que no cuadre y obliga a pedirlo de nuevo. |
| 137-146 | El detalle exige identidad, estado de pedido conocido (`pendiente_pago`, `pagado`, `cancelado`), importes válidos en cada línea y `cuadra()`. Un estado desconocido ya no borra la referencia. |
| 181-186 | El total confirmado solo se enseña si es válido (si no, «Pedido nº N: importe sin confirmar»); el aviso del carrito tampoco usa importes no válidos. |

Con datos inválidos se conserva la referencia, no hay desglose ni botones de pago activos, se ofrece «Reintentar», y el total confirmado al crear el pedido (si era válido) se muestra rotulado como «Total confirmado», sin autorizar el pago. `resolverPago` ya impedía pagar sin desglose. No se tocaron `controlador/`, `modelo/` ni `sistemas/`.

### Pruebas de aceptación

Node 24.22.3 por ruta absoluta, sin parches ni `NODE_OPTIONS`; Edge con Playwright a 375 px; copia aislada del proyecto sin `.env` ni `subidas`, `node_modules` copiado (sin enlaces), MariaDB propia en otro puerto y carpeta de subidas temporal. Pedidos creados con el carrito y el formulario reales; las variantes del detalle se inyectan en la respuesta HTTP 200. En cada caso inválido se comprueban además la ausencia de `NaN`, `Infinity` y `undefined` y que, **reactivando los botones a la fuerza y pulsándolos, no sale ningún `POST /api/pagos`**.

| Nº | Caso | Resultado |
| --- | --- | --- |
| 1 | Total como cadena decimal (`"50.00"`) | ✓ «Total a pagar: 50,00 €», pago habilitado |
| 2 | Total como número (`50`) | ✓ Igual que 1 |
| 3 | Total ausente | ✓ Bloqueado, sin POST |
| 4 | Total `null` | ✓ Bloqueado, sin POST |
| 5 | Total `""` | ✓ Bloqueado, sin POST |
| 6 | Total no numérico; además `true`, `["50.00"]`, `{}`, `" 50.00"`, `"5e1"`, `"0x32"`, `"50,00"`, `"50.001"` | ✓ 9 variantes bloqueadas |
| 7 | Total negativo | ✓ Bloqueado |
| 8 | Fuera de rango (`1000000.00`), `1e999` (Infinity) y cuerpo con `NaN` (JSON no válido) | ✓ 3 variantes bloqueadas |
| 9 | Importe de línea `null`, `""`, `"abc"`, `"-1.00"`, `true`, fuera de rango, ausente, y `null` con total 0 | ✓ 8 variantes bloqueadas |
| 10 | Suma distinta del total; diferencia de un céntimo | ✓ Ambos bloqueados |
| 11 | Varias líneas; decimales 0,10 + 0,20 + 0,30 = 0,60 | ✓ Desglose y total correctos |
| 12 | Una solicitud rechazada | ✓ 2 líneas, «100,00 €» |
| 13 | Todas rechazadas, total `0.00` | ✓ Vuelve al carrito con «no hay nada que pagar»; con total `null` se trata como inválido |
| 14 | Recarga mientras sigue inválida | ✓ Bloqueado, referencia conservada |
| 15 | «Reintentar» con respuesta válida | ✓ Desglose recuperado |
| 16 | Pago tras recuperar | ✓ Un POST, un pago aceptado de 50,00 € en la base |

Extras correctos: otro `id`, estado de pedido desconocido, total confirmado guardado inválido, desglose guardado corrupto y ningún pago en la base para los pedidos probados con datos inválidos.

### Regresiones, accesibilidad y pruebas automáticas

- Error 503 en el detalle: bloqueado con «Reintentar» y total confirmado. ✓
- Pago rechazado y reintento: en la base, `rechazado` y después `aceptado`. ✓
- Respuesta tardía del pago de un pedido anterior (R-01): el pedido nuevo no cambia. ✓
- Modo demostración (sin API): pago simulado correcto. ✓
- axe-core 4.14.1 (WCAG 2.0-2.2 A/AA y buenas prácticas) en el estado de detalle inválido y en el 503: **0 violaciones, 0 incompletas**. Descargado con autorización de Juan a una carpeta temporal.
- Batería del navegador: **48/48**.
- `node --check vista/visitante.js` correcto. `pruebas/todas.js`, después del navegador y sin modificar: **351/351**.
- `controlador/subidas/` habitual: los 56 archivos, sin cambios.

### Limitaciones y estado

- Las respuestas inválidas son inyectadas: el controlador actual devuelve siempre un decimal válido.
- Alcance limitado al detalle del pedido. El importe de la respuesta de `POST /api/pagos` y el de `POST /api/pedidos` en la demostración no cambian de tratamiento.
- Un pedido cuya suma supere `999999.99` queda bloqueado; tampoco cabe en `pago.importe`.
- Sin lector de pantalla. El guion de navegador es temporal y no forma parte del repositorio.
- A 375 px el aviso de cookies sin cerrar tapa «Volver a intentarlo» al pulsar justo donde queda; se cierra con «Entendido». No se ha cambiado.

**Estado del P1 de validación del total: resuelto en la vista** (no reproducible). **C1-a y C1-b siguen abiertos**, pendientes de Marcos. No se inicia la 8.4B.

## 8.4A.3 · Pedidos válidos de importe cero (12/12/2026)

Origen: P1 de la [verificación independiente de importes](verificacion-final-importes.md). Trabajo de Claude Code a petición de Juan. Rama `vista-correcciones-finales`; `git fetch` sin cambios remotos que integrar, sin merge ni push.

### Causa raíz

`cuadra()`, en `vista/visitante.js`, exigía `suma > 0` cuando quedaba alguna línea cobrable. Con una oferta del 100 % el servidor devuelve `total "0.00"` y líneas `"0.00"`: la suma coincidía, pero la vista lo trataba como respuesta inesperada, ocultaba el desglose y bloqueaba el pago. El reintento volvía al mismo punto. La condición confundía «importe cero» con «nada que pagar».

**Reproducido antes de corregir** (Node 24.22.3, Edge 159): `GET /api/pedidos/:id` devolvió `pendiente_pago`, total `"0.00"`; la pasarela quedó bloqueada; el `POST /api/pagos` enviado directamente respondió **201**, `aceptado`, `0.00`, con `factura_url`.

### Corrección

Se elimina el requisito `suma > 0`. Se mantiene todo lo demás de `ce4c42d`: importes válidos en céntimos enteros, identidad y estado del pedido, y suma exacta de las líneas cobradas igual al total. No se tocaron `controlador/`, `modelo/` ni `sistemas/`.

| Situación | Criterio | Vista |
| --- | --- | --- |
| A. Líneas cobrables, total mayor que 0 | Desglose válido | Se puede pagar |
| B. Líneas cobrables, total 0,00 € | Desglose válido (pedido gratuito) | Se puede completar con el mismo flujo simulado: el controlador registra un pago de `0.00` y emite la factura |
| C. Ninguna línea cobrable (todas rechazadas) | Desglose válido, lista cobrable vacía | Vuelve al carrito, «no hay nada que pagar», sin pago |
| D. Detalle inválido, incompleto o incoherente | Falla la validación | Conserva la referencia, ofrece reintento, sin pago |

La diferencia entre B y C es el número de líneas no rechazadas, no el importe. No se ha creado ningún comportamiento ni texto propio para pedidos gratuitos: la pasarela muestra «Total a pagar: 0,00 €» y «Simulación sin cargo».

### Pruebas

Copia aislada del proyecto (`git archive`, sin `.env` ni `subidas`; dependencias copiadas, sin junctions), MariaDB temporal en otro puerto, carpeta de subidas, PDF y correo temporal, Node 24.22.3 oficial (SHA-256 verificado; descarga autorizada por Juan) sin parches ni `NODE_OPTIONS`, Edge 159 con Playwright a 375 px. Pedidos, ofertas, rechazos y pagos por la API y los formularios reales; las variantes inválidas y los 503 se inyectan.

| Nº | Caso | Resultado |
| --- | --- | --- |
| 1 | Pedido normal de 50 € | ✓ Un pago de 50,00 €, justificante con 50,00 |
| 2 | Oferta del 100 % | ✓ Total 0,00 €, pago habilitado |
| 3 | Tres solicitudes gratuitas | ✓ Tres líneas, un pago aceptado de 0,00 € |
| 4 | Gratuita más otra de 50 € | ✓ Total y pago de 50,00 €; justificante con ambas |
| 5 | Gratuita más rechazada | ✓ Solo la gratuita, aviso de rechazo, pago de 0,00 €; el justificante no incluye la rechazada |
| 6 | Total 0 con todo rechazado | ✓ Vuelve al carrito, sin pago ni referencia |
| 7 | Total ausente, `null`, vacío, texto, `-0.00`, `false`; línea sin importe o `null`; sin líneas | ✓ Bloqueados, sin POST aun reactivando los botones |
| 8 | Total distinto del desglose (tres variantes) y desglose guardado incoherente | ✓ Bloqueados; se recuperan con la respuesta real |
| 9 | Recarga del pedido gratuito pendiente, con y sin desglose guardado | ✓ Sigue pagable |
| 10 | Finalización | ✓ «Pago aceptado», pedido `pagado`, un pago `aceptado` de `0.00` |
| 11 | Justificante | ✓ PDF con 0,00 € y sin 50,00; una sola factura registrada |
| 12 | Doble envío del formulario y doble pulsación de pago | ✓ Un pedido y un POST de pago |
| 13 | 503 en el detalle (con recarga) y en el pago | ✓ Bloqueo o aviso, sin registrar nada; recuperación y pago correctos |
| 14 | Demostración (sin API) | ✓ Importe «Pendiente de confirmar», cero POST. La demostración no calcula ofertas, así que no genera pedidos gratuitos |

Regresiones: **A-01** (45 € en carrito, oferta retirada, 503, recarga y pago de 50,00 €), **R-01** (respuesta tardía del pedido gratuito sin alterar el nuevo de 50 €) y **A-09** (rechazo, indicador y reintento) ✓. El bloqueo ante importes inválidos queda cubierto por 7 y 8. Batería de navegador: **51/51**. Después, `pruebas/todas.js`: **351/351**, salida 0. `controlador/subidas/` habitual: sin cambios (mismos SHA-256).

### Limitaciones y dependencias

- Las respuestas inválidas y los 503 son inyectados. Sin axe-core ni lector de pantalla: no cambia el marcado.
- No se revisó la entrega de correos.
- El guion de navegador es temporal y no forma parte del repositorio.
- **C1-a y C1-b siguen abiertos**, pendientes de Marcos. Datos de empresa, precios, SMTP y hosting siguen como estaban.

**Estado del P1 de 0,00 €: resuelto en la vista.** No se inicia otra fase.

## 9 · Integración con el controlador del 12/12 (12/12/2026)

Trabajo hecho con ayuda de Claude Code, a petición de Juan. El detalle completo y la matriz de compatibilidad están en [`integracion-controlador-12-12.md`](integracion-controlador-12-12.md).

### Git

| Commit | Contenido |
| --- | --- |
| `3a8047a` | Documentación: verificación independiente de pedidos gratuitos (Codex) |
| `207a044` | Merge de `origin/main` (`76c848c`, Marcos), sin conflictos. `controlador/` y `modelo/` son idénticos a `origin/main` |
| `067ec17` | Vista: adapta el frontend al controlador actualizado del 12 de diciembre |
| `7808d43` | Vista: conserva el foco tras errores del servidor sin campo asociado |

La rama de respaldo `respaldo-vista-pre-12-12` (`3a8047a`) conserva la vista anterior a la fusión. No se ha hecho push y no se ha fusionado nada hacia `main`.

### Adaptaciones

- Pedidos de 0,00 €: se muestran, pero no se cobran, y se conserva la referencia.
- 409 del pago: la vista vuelve a consultar el pedido.
- Aviso propio para los pedidos cancelados a los 7 días.
- Solicitudes de pedidos sin pagar: se marcan y no se ofrecen para confirmar.
- Límites de fecha alineados con el servidor.
- Formulario de ofertas: no deja crear descuentos que dejen la reserva en 0 €.
- Casilla de condiciones: se envía su valor real.
- Foco tras los errores 403 y 429.

La aceptación de las reservas gratuitas sigue pendiente de Marcos y del cliente, y no se ha cambiado.

### Comprobado

- `pruebas/todas.js` con **Node 24.22.3 oficial** (SHA-256 verificado): **464/464, salida 0**. Pasan las 5 de PDF y M15.
- Con Node 22.20.0 salen 463 comprobaciones con 6 fallos (5 de PDF y M15) o 464 con 5 fallos. La diferencia es que M15 aborta, y entonces sus dos comprobaciones se sustituyen por una sola.
- Navegador a 375 px:
  - pedido de 0,00 € y enlace a Contacto con el teclado;
  - pedido cancelado y fechas;
  - panel: solicitudes sin pagar, cita y ofertas;
  - 403 por origen: respuesta real del servidor inyectada en la página;
  - 429 real.
- axe-core 4.14.1 en los estados modificados: **0 violaciones**.

### Pendiente

- **Marcos:** C1-a (se cobra un importe distinto del autorizado), C1-b (rechazo de solicitudes de pedidos pagados, que cambia el total y el justificante regenerado), C1-c (ofertas del 100 % anteriores y descuentos que redondean a 0,00 €) y M15 intermitente con Node 22. Las reproducciones están en la sección 5 del informe de integración.
- **Cliente:** aceptación de las reservas gratuitas y texto de las condiciones.
- Sin probar: lector de pantalla y zoom al 200 %.

No se inicia la 8.4B.
