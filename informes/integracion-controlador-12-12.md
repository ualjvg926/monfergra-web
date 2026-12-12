# MONFERGRA · Integración con el controlador del 12/12 (fase 9)

12 de diciembre de 2026 · Rama `vista-correcciones-finales` · Equipo 10 de Tecnologías Web

## Resumen

| Pregunta | Respuesta |
| --- | --- |
| ¿Se ha integrado el controlador de Marcos? | **Sí.** `origin/main` (`76c848c`, «Parte de repaso 12/12») se fusionó sin conflictos en el merge `207a044`. No se ha tocado ningún archivo de `controlador/` ni de `modelo/`. |
| ¿Qué había incompatible en la vista? | Cuatro puntos obligatorios: pedidos de 0,00 €, confirmación de solicitudes sin pagar, límites de fecha y la casilla de condiciones. Además, el formulario de ofertas no impedía crear descuentos que el servidor rechaza o que, por redondeo, dejan la reserva en 0,00 €. |
| ¿Está corregido? | **Sí**, en los commits locales `067ec17` (adaptaciones) y `7808d43` (foco tras errores sin campo, sección 7). Comprobado en el navegador con el controlador fusionado, una MariaDB temporal y datos ficticios. |
| ¿Pasa la batería del controlador? | **Sí: 464/464 con Node 24.22.3 oficial** (SHA-256 verificado), salida 0, incluidas las 5 comprobaciones de PDF y las 2 de M15 (sección 6). |
| ¿Quedan dependencias del controlador? | **Sí, para Marcos:** C1-a, C1-b, C1-c (ofertas del 100 % y descuentos que redondean a cero) y M15 intermitente con Node 22 (sección 5). |

## 1. Preservación del trabajo anterior

- Se incorporó el informe de Codex `verificacion-final-pedidos-gratuitos.md` en el commit documental `3a8047a`. Antes se revisó que no contuviera credenciales, rutas locales ni datos personales: solo enlaces públicos al repositorio y hashes.
- Se creó la rama local de respaldo **`respaldo-vista-pre-12-12`** en `3a8047a`. Conserva la vista verificada antes de incorporar el nuevo controlador.
- Integración: `git fetch` y `git merge --no-ff origin/main`. No se usaron rebase ni `reset --hard`. No se ha hecho push.

## 2. Matriz de compatibilidad

Cada cambio se ha comprobado en el código fusionado. «Oblig.» significa que es obligatorio para que la vista funcione con el nuevo servidor. «Opc.» significa que es una mejora opcional que no se ha hecho.

| Cambio del controlador | Origen | Vista afectada | Antes de adaptar | Adaptación | Prioridad | Prueba de aceptación (resultado) |
| --- | --- | --- | --- | --- | --- | --- |
| No cobra pedidos de 0,00 € (409 `IMPORTE_CERO`) | [pagoModelo.js:31](../controlador/modelos/pagoModelo.js#L31), [pagoControlador.js:38](../controlador/controladores/pagoControlador.js#L38) | [visitante.js:21](../vista/visitante.js#L21), [:196](../vista/visitante.js#L196) | **Incompatible**: ofrecía pagar y, al recibir el 409, borraba la referencia del pedido | Con total 0,00 € se muestran el desglose y una explicación con enlace a Contacto. No se deja pagar, no se simula el pago y no hay justificante. La referencia se conserva | Oblig. | Oferta del 100 % anterior al cambio → pedido nº 4 de 0,00 €. Ninguno de los dos botones envía un POST, ni siquiera forzándolos. Tras recargar sigue igual. En la base: 0 pagos y 0 documentos ✔ |
| Cualquier 409 del pago (pagado, cancelado, todo rechazado, 0 €) | [pagoControlador.js](../controlador/controladores/pagoControlador.js) | [visitante.js:361](../vista/visitante.js#L361) | Retiraba la referencia sin comprobar el motivo | Se conserva la referencia, se muestra el motivo del servidor y se vuelve a consultar el pedido. El detalle decide si se retira con aviso o se muestra sin dejar pagar | Oblig. | Pedido de 50 € + 0 € con la línea de 50 € rechazada por el administrador con la pasarela abierta → 409. La vista se queda en el pedido nº 7, con el desglose de 0,00 € y la explicación ✔ |
| Pedidos sin pagar a los 7 días → `cancelado` | [servidor.js](../controlador/servidor.js), [pedidoModelo.js](../controlador/modelos/pedidoModelo.js) | [visitante.js:155](../vista/visitante.js#L155) | Mostraba un aviso genérico («ya no está pendiente de pago (cancelado)») | Aviso específico: pedido cancelado a los 7 días, con la alternativa de volver a solicitar o contactar indicando el número | Oblig. | Pedido nº 5 cancelado en la base con la pasarela abierta → 409, aviso de cancelación y vuelta al carrito ✔ |
| Ofertas: porcentaje < 100 e importe < reserva | [oferta.js:25](../controlador/validadores/oferta.js#L25), [ofertaControlador.js:32](../controlador/controladores/ofertaControlador.js#L32) | [panel.js:402](../vista/panel.js#L402) | El servidor devolvía el error en `valor` (se mostraba junto al campo) | Se comprueba antes de enviar con el mismo cálculo en céntimos que `logica/importes.js`, incluido el redondeo. Las ofertas activas que dejan la reserva en 0,00 € se señalan en el listado | Oblig. (formulario) | 100 %, 50 € sobre 50 € y 99,99 % sobre 0,40 €: error junto al campo, foco y ningún POST. 20 % se guarda. La oferta antigua del 100 % aparece como «deja la reserva en 0,00 €» ✔ |
| Confirmar solo pedidos pagados (409). Rechazar, también sin pagar. Los pedidos cancelados no se listan | [adminSolicitudControlador.js:50](../controlador/controladores/adminSolicitudControlador.js#L50), [solicitudModelo.js](../controlador/modelos/solicitudModelo.js) | [panel.js:98](../vista/panel.js#L98), detalle y listados, [demo-admin.js](../vista/demo-admin.js) | **Incompatible**: ofrecía «Confirmar» y el formulario de cita para pedidos sin pagar, y el servidor lo rechazaba | Estado «pendiente · sin pagar», botón «Ver» en lugar de «Confirmar», aviso del motivo y del plazo de 7 días, y solo «Rechazar». El importe aparece como «Importe (sin pagar)». La demostración aplica la misma regla | Oblig. | Las solicitudes nº 4, 6 y 7 aparecen como sin pagar, sin formulario de cita y con «Rechazar» (el rechazo funciona). La nº 5 (pedido cancelado) no aparece. Confirmar por API la nº 9 → 409 con el mismo texto. La nº 10, pagada, se confirma ✔ |
| Casilla de privacidad obligatoria en Contacto | [contacto.js](../controlador/validadores/contacto.js) | [index.html](../vista/index.html), [visitante.js](../vista/visitante.js) | **Compatible**: ya se enviaba `"privacidad":"on"` | Ninguna | — | Sin casilla: aviso junto a ella y foco. Con casilla: 201 y mensaje guardado ✔ |
| Campo `condiciones` (hoy `CONDICIONES_OBLIGATORIAS = false`) | [pedido.js:18](../controlador/validadores/pedido.js#L18) | [visitante.js:106](../vista/visitante.js#L106) | La vista borraba el campo antes de enviarlo | Se envía el valor real de la casilla (`condiciones: true/false`). El texto de las condiciones sigue sin redactar y no se ha inventado | Oblig. | El JSON capturado incluye `"condiciones":true` y el servidor responde 201 ✔ |
| Socorrismo: fechas de inicio y fin hasta dentro de un año | [solicitudSocorrismo.js](../controlador/validadores/solicitudSocorrismo.js), [comun.js](../controlador/validadores/comun.js) | [vista.js:135](../vista/vista.js#L135), [demo.js:27](../vista/demo.js#L27) | Solo había `min`; las fechas lejanas las rechazaba el servidor | `max` igual al mismo día del año siguiente y mensajes que lo indican | Oblig. | 13/12/2027 → error junto a la fecha y foco. 12/12/2027 → aceptada por el servidor ✔ |
| Cita: ni horas pasadas ni más de un año | [confirmarCita.js](../controlador/validadores/confirmarCita.js) | [panel.js:215](../vista/panel.js#L215) | `min` = hoy a las 00:00 y sin `max` | `min` = ahora y `max` = mismo día del año siguiente a las 23:59 | Oblig. | Hace una hora y 13/12/2027 → error del navegador junto al campo. 15/12/2026 → confirmada. El servidor rechaza 13/12/2027 y acepta 12/12/2027 ✔ |
| Nombres y direcciones sin enlaces; correo más estricto | [comun.js](../controlador/validadores/comun.js), [pedido.js](../controlador/validadores/pedido.js) | Formularios de solicitud y de facturación | **Compatible**: el 400 con `campos` se muestra junto al campo y lleva el foco | Ninguna. Repetir la regla de enlaces en la vista sería opcional | Opc. | Nombre «Ana visita www.ejemplo.com» → mensaje del servidor junto al campo, foco y datos conservados ✔ |
| Topes 429 (pedidos, pagos, fotos y valoraciones) | [rutas/](../controlador/rutas/), [limite.js](../controlador/middleware/limite.js) | Todos los formularios | **Compatible**: se muestra el mensaje del servidor y se conserva lo escrito | Ninguna | — | Cuarta valoración en la hora → «Has enviado demasiados mensajes…» y el comentario se conserva ✔ |
| Comprobación de origen (403) y caducidad máxima de la sesión | [origen.js](../controlador/middleware/origen.js), [caducidad.js](../controlador/middleware/caducidad.js) | [admin.js](../vista/admin.js), [carrito-api.js](../vista/carrito-api.js) | **Compatible**: el panel vuelve al acceso con 401 o 403 y el visitante avisa del 404 del pedido | Ninguna. La vista usa el mismo origen, así que el 403 solo aparece ante envíos de otras webs | — | Sesiones borradas → el panel muestra el acceso con el foco en «Usuario». El pedido del visitante → «No encontramos el pedido nº 9…» ✔. El 403 no se reprodujo en el navegador; lo cubre la batería M14 de Marcos |
| Fotos: 2 subidas a la vez, 10 por sesión y 30 por equipo cada hora | [rutas/carrito.js](../controlador/rutas/carrito.js) | [carrito-api.js](../vista/carrito-api.js) | **Compatible**: si falla la subida, se retira la línea y se muestra el mensaje | Ninguna | — | Por lectura del código. No se reprodujo |

Quedan fuera de la vista: metadatos de las fotos, registro de errores, zona horaria, documentos con clave única, topes de acceso de clientes y cierre de sesiones al cambiar la contraseña. Son cambios internos del servidor y no cambian el contrato que usa la vista.

## 3. Pedidos gratuitos: criterio seguido

La aceptación definitiva de reservas gratuitas sigue pendiente de acuerdo con Marcos y el cliente, así que no se ha cambiado esa regla. La vista sigue el contrato vigente y es fácil de revertir: un solo predicado, `pagable`. Se conserva el trabajo de `04a8e0b`: un total de 0,00 € sigue siendo un desglose válido y se muestra, pero no se deja pagar. Si se decide aceptar las reservas gratuitas, basta con que el controlador las admita y quitar la condición `> 0` de `pagable`.

## 4. Dependencias C1-a y C1-b: estado en `76c848c`

Comprobado leyendo el código fusionado. C1-a no se ha vuelto a reproducir en esta fase con la secuencia 120 € → 70 €. Sí se observó una variante: 50 € mostrados que pasan a 0,00 € y el pago devuelve 409 (sección 2). Las fichas completas para Marcos están en la sección 5.

## 5. Dependencias para Marcos (no se ha modificado el controlador)

### C1-a · El importe autorizado puede no ser el cobrado

- **Archivos:** [pagoControlador.js:20](../controlador/controladores/pagoControlador.js#L20), [pagoModelo.js:31](../controlador/modelos/pagoModelo.js#L31) y [adminSolicitudControlador.js:71](../controlador/controladores/adminSolicitudControlador.js#L71).
- **Reproducción** (fase 8.4A.1, con `f04b7d6`):
  1. Crear un pedido con dos líneas de 70 € y 50 €. `GET /api/pedidos/:id` devuelve `total 120.00`.
  2. Con la pasarela abierta, el administrador ejecuta `PATCH /api/admin/solicitudes/<línea de 50>/rechazar`. En `76c848c` sigue permitido, porque el pedido aún no está pagado.
  3. `POST /api/pagos { pedido_id, resultado: "aceptado" }`.
- **Observado:** 201 con `importe 70.00`. El visitante había autorizado 120 €, y la vista solo puede avisar después, porque la petición no lleva el importe.
  - En `76c848c` el resultado es el mismo y aparece una variante nueva. Con un pedido de 50 € + 0 €, si se rechaza la línea de 50 €, el pago responde **409** («El total del pedido es 0,00 €…»). La vista lo gestiona: vuelve a consultar el pedido y explica la situación (sección 2).
- **Esperado:** cobrar solo el importe autorizado. Propuesta: que `POST /api/pagos` reciba el total mostrado y devuelva 409 sin crear el pago si no coincide con el calculado. La vista ya vuelve a pedir el desglose cuando recibe un 409.

### C1-b · Se alteran el importe histórico y el justificante regenerado

- **Archivos:** [adminSolicitudControlador.js:71-80](../controlador/controladores/adminSolicitudControlador.js#L71), [documentoControlador.js](../controlador/controladores/documentoControlador.js) y [pedidoModelo.js](../controlador/modelos/pedidoModelo.js).
- **Reproducción** (fase 8.4A.1):
  1. Pagar un pedido de 70 € + 50 € por 120 €.
  2. `PATCH /api/admin/solicitudes/<línea de 50>/rechazar` → 200.
  3. `GET /api/pedidos/:id` → `total 70.00`.
  4. Borrar el PDF guardado y pedir `GET /api/pedidos/:id/factura`.
- **Observado:** sale un justificante con el mismo número, 70 € y sin el concepto cobrado. En `76c848c`, `rechazar` solo bloquea los pedidos cancelados, así que se sigue pudiendo rechazar una solicitud de un pedido pagado.
  - Ahora es **más probable**: como solo se confirma lo pagado, todo rechazo hecho al revisar la solicitud ocurre sobre un pedido ya pagado.
- **Esperado:** que el total y el justificante de un pedido pagado reflejen lo cobrado. Las opciones son devolver 409 al rechazar en un pedido pagado, o calcular el histórico a partir del pago. La decisión es de Marcos, junto con la gestión de la devolución.

### C1-c · Ofertas del 100 % anteriores y descuentos que redondean a cero

- **Archivos:** [oferta.js:25](../controlador/validadores/oferta.js#L25), [ofertaControlador.js:32](../controlador/controladores/ofertaControlador.js#L32), [importes.js](../controlador/logica/importes.js) (`centimosConOferta`) y [ofertaModelo.js](../controlador/modelos/ofertaModelo.js).
- **Reproducción A (redondeo):**
  1. Un servicio con un importe de 0,40 € (en la base temporal).
  2. `POST /api/admin/ofertas { servicio_id, tipo_descuento: "porcentaje", valor: "99.99", … }`.
- **Observado A:** 201. `GET /api/ofertas/activas` publica `importe_con_oferta: "0.00"`, un pedido nuevo se crea por 0,00 € y su pago devuelve 409. Con los importes actuales de 50 € no ocurre: el 99,99 % deja 0,01 €.
- **Reproducción B (ofertas anteriores):**
  1. Una oferta del 100 % creada antes del 12/12. Se simuló con un `INSERT` en la base temporal.
  2. Solicitar ese servicio y confirmar el pedido.
- **Observado B:** la oferta sigue activa y publicada con 0,00 €. El pedido se crea por 0,00 € y no se puede pagar (409). Al editarla, el validador la rechaza.
- **Esperado:** que ninguna oferta activa deje la reserva por debajo de 0,01 €. Propuesta:
  - validar `centimosConOferta(importe_fijo, oferta) >= 1` al crear y editar;
  - ignorar o desactivar las ofertas existentes que no lo cumplan;
  - en el caso B, decidir qué hacer con los pedidos de 0,00 € ya creados. Depende del acuerdo con el cliente sobre las reservas gratuitas.
- **Vista:** el formulario del panel ya lo impide y el listado señala esas ofertas. La pasarela explica los pedidos de 0,00 € sin cobrarlos.

### M15 · Prueba nueva intermitente con Node 22

- **Archivo:** [pruebas/arreglos.js:574](../controlador/pruebas/arreglos.js#L574) (`facturaConDosProcesos`): dos servidores (puertos 3111 y 3112) piden a la vez la misma factura.
- **Reproducción:** `npm test` con Node 22.20.0 sobre una MariaDB 10.4.32 temporal.
- **Observado con Node 22.20.0** (tres ejecuciones, sin repetir hasta conseguir una favorable):
  - 1.ª: fallo, `TypeError: terminated` (undici, `Fetch.onAborted`), y las dos comprobaciones de M15 no llegaron a ejecutarse.
  - 2.ª: el mismo fallo.
  - 3.ª: pasó. En esa ejecución el archivo de pruebas llevaba **un cambio temporal de diagnóstico** (solo un `console.log` en el `catch`), retirado después y comprobado con `git status`.
  - Conclusión: la conexión se corta a mitad de la respuesta de uno de los servidores.
- **Observado con Node 24.22.3 oficial:** pasa en la única ejecución realizada («5 de 5 veces» y «sin errores en el registro»).
- **Esperado:** que pase siempre con la versión de Node acordada.
- **Recomendación:** fijar Node 24 como versión del equipo. Ahora `package.json` admite `>=22.2`. Si Marcos quiere admitir Node 22, conviene investigar el corte con la salida de los dos servidores.
- **Evidencia:** extracto del primer fallo:

```
MAL no se ha podido completar «facturaConDosProcesos»   -> TypeError: terminated
    at Fetch.onAborted (node:internal/deps/undici/undici:11132:53)
    at Fetch.emit (node:events:519:28)
    at Fetch.terminate (node:internal/deps/undici/undici:10290:14)
    at Object.onError (node:internal/deps/undici/undici:11253:38)
```

## 6. Batería del controlador

| Ejecución | Node | Resultado |
| --- | --- | --- |
| 1.ª | 22.20.0 (el del sistema) | 463 comprobaciones, 6 fallos: 5 de PDF y M15 |
| 2.ª | 22.20.0 | 463 comprobaciones, 6 fallos: 5 de PDF y M15 |
| 3.ª, con el cambio temporal de diagnóstico en M15 | 22.20.0 | 464 comprobaciones, 5 fallos: 5 de PDF |
| **Definitiva** | **24.22.3 oficial** | **464 comprobaciones, 0 fallos, salida 0** |

**Por qué 463 o 464.** M15 tiene 2 comprobaciones. Cuando aborta con una excepción, esas dos no se ejecutan y el arnés anota en su lugar una sola, «no se ha podido completar». Por eso queda 464 − 2 + 1 = 463. **El total real es 464.**

**Las cinco comprobaciones de PDF** pasan con Node 24:
- «detalla cada solicitud con su importe en euros y el total»;
- «el justificante no lista la rechazada y su total es lo cobrado»;
- «el total suma todas las líneas»;
- «con una sola línea cabe en una página»;
- «los caracteres que no están en WinAnsi…».

Con Node 22 fallan al leer el texto del PDF. Es el mismo fallo de entorno que en las fases anteriores.

**Cómo se ejecutó la definitiva:**
- Node: `node-v24.22.3-win-x64.zip` descargado de nodejs.org con autorización de Juan, con estos SHA-256 iguales a `SHASUMS256.txt`:
  - zip: `e612af99…5f7d9f`;
  - `node.exe`: `86fc4785…4afa6`.
- Se usó por ruta absoluta, sin tocar el PATH, sin `NODE_OPTIONS` y sin parches.
- El código fue una copia del commit `067ec17` hecha con `git archive`, sin `.env` ni `subidas`, con `node_modules` copiado físicamente (0 enlaces simbólicos o junctions).
- La base fue una MariaDB 10.4.32 propia en el puerto 3317, con su propio directorio de datos.

El node.exe del runtime de Codex (24.22.3, firmado por OpenAI), usado en las fases 8.1 a 8.4A.1, **no coincide** con el SHA-256 oficial, así que no se usó.

## 7. Comprobaciones localizadas de la vista (complemento)

Se probaron con el controlador fusionado ejecutado con Node 24 desde la copia aislada, una base temporal, una carpeta de subidas temporal, el correo desactivado y datos ficticios. Navegador integrado de Claude a **375 × 812 px**. Se usó **axe-core 4.14.1**, descargado de npm con autorización de Juan e integridad sha512 verificada por npm, inyectado solo en la copia.

| Estado | Resultado | axe |
| --- | --- | --- |
| Pasarela con un pedido de 0,00 € | Sin desbordamiento. El aviso está en `role="status"`, los botones de pago están deshabilitados y el foco va al título | 0 violaciones |
| Enlace «escríbenos desde Contacto» con el teclado | Un Tab desde el título llega al enlace, con foco visible (contorno sólido de 3 px). Intro abre Contacto con el foco en su título, y el pedido nº 4 sigue guardado en la pestaña | — |
| Aviso de pedido cancelado (carrito) | Pedido cancelado en la base con la pasarela abierta; al pulsar el pago, el aviso aparece en `role="status"` y el foco va al título | 0 violaciones |
| Fechas de socorrismo fuera de plazo | Mensajes junto a cada fecha, `aria-invalid` y foco en el primer campo inválido | 0 violaciones |
| Panel: listado con solicitudes sin pagar | «pendiente · sin pagar» y un botón «Ver» con nombre accesible propio | 0 violaciones |
| Panel: detalle de una solicitud sin pagar | Aviso del motivo y del plazo, solo «Rechazar» y sin desbordamiento | 0 violaciones |
| Panel: confirmación de cita | `min` = ahora y `max` = 12/12/2027 23:59. Una hora pasada o el 13/12/2027 dan error junto al campo (`aria-live`), `aria-invalid` y foco. El 15/12/2026 confirma | 0 violaciones con error |
| Panel: ofertas | 100 % e importe igual a la reserva dan error junto al campo y foco, sin ningún POST ni PUT. Un 15 % se guarda. La oferta antigua del 100 % sale señalada | 0 violaciones (listado y error) |
| **HTTP 403 por origen** | Respuesta real del servidor (`curl` con `Sec-Fetch-Site: cross-site` o un `Origin` ajeno → 403 «Petición rechazada…») **inyectada** en la página, porque el navegador no permite forjar esas cabeceras en la propia web. En Contacto, el mensaje sale en `role="status"`, se conservan los datos y el reintento envía el mensaje. En el panel vuelve el acceso, con el mensaje y el foco en «Usuario» | 0 violaciones |
| **HTTP 429 real** | Cuarta valoración en la hora: «Has enviado demasiados mensajes…», con el comentario conservado. Sexto intento de acceso fallido al panel: «Demasiados intentos. Espera 15 minutos.», con el usuario conservado y el foco en el campo. Al añadir al carrito (429 inyectado): mensaje, datos conservados y foco en el botón | 0 violaciones |

**Corrección (commit `7808d43`).** En los formularios del visitante, al pulsar el botón y recibir un error del servidor sin campo asociado (403 o 429), el foco caía en `<body>`. Ocurría porque el botón se desactiva durante el envío. Ahora vuelve al botón, igual que en `panel.js`. Se comprobó con pulsaciones reales en Contacto, Valoración y Añadir al carrito, y en el envío correcto el foco sigue yendo al título del carrito. Archivos: `vista/visitante.js` y `vista/vista.js`.

No hubo excepciones de JavaScript en la consola.

**No se ha hecho:**
- lector de pantalla real (los avisos usan `role="status"` o `aria-live`, pero no se han escuchado);
- zoom al 200 %;
- un 403 «natural» desde otra web contra la vista;
- la auditoría completa de accesibilidad, que no se ha repetido.

Al terminar se cerraron el servidor y la MariaDB y se borraron la base, el usuario de prueba, la copia, Node, axe y la carpeta de subidas de esta ejecución. No se tocaron ni la base `monfergra` ni `controlador/subidas`.

## 8. Primera pasada de navegador (servidor con Node 22.20.0)

Se probó contra el controlador fusionado con un usuario de base limitado y solo datos ficticios:

- Visitante: solicitudes, validaciones del servidor, carrito, condiciones, pedidos de 0,00 €, 0,00 € tras un rechazo, cancelación, pago rechazado y aceptado, justificante PDF, contacto, 429 y sesión caducada.
- Panel: listados, solicitudes sin pagar, rechazo, límites de la cita, ofertas y 401.
- Demostración del panel: confirmación y oferta del 100 %.
- La base final quedó coherente: los pedidos 4, 6, 7 y 9 tienen 0 pagos y 0 documentos, y el 8 tiene un pago rechazado y uno aceptado de 50 € y un justificante. En la consola no hubo excepciones de JavaScript. Solo aparecieron las respuestas HTTP provocadas a propósito: 400, 401, 404, 409 y 429.
