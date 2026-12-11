# MONFERGRA · Resolución de la auditoría de Codex (fases 8.1 a 8.4)

Equipo 10 · Tecnologías Web · Rama `vista-correcciones-finales` · Entrega 14/12/2026  
Auditoría de origen: [`auditoria-codex-final.md`](auditoria-codex-final.md) (HEAD auditado `5956dc4`; se conserva intacta). 13 hallazgos: 0 P0, 1 P1, 8 P2, 4 P3.

| Subfase | Hallazgos | Estado |
| --- | --- | --- |
| 8.1 | A-01 (P1) | **Resuelto** (11/12/2026), commit local «Vista: garantiza la coherencia del pedido ante errores de consulta» |
| 8.2 – 8.4 | A-02 … A-13 | Pendientes. No se han tocado en la 8.1 |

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
- No se corrigió A-09 («✓ Pago» tras un rechazo), que sigue pendiente para la 8.2.

### Estado final

**A-01 resuelto y verificado.** Hash: el del commit local «Vista: garantiza la coherencia del pedido ante errores de consulta», hijo de `5956dc4` (ver `git log`; un commit no puede contener su propio hash). Sin push ni merge.
