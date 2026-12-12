# MONFERGRA · Integración con el controlador del 12/12 (fase 9)

12 de diciembre de 2026 · Rama `vista-correcciones-finales` · Equipo 10 de Tecnologías Web

## Resumen

| Pregunta | Respuesta |
| --- | --- |
| ¿Se ha integrado el controlador de Marcos? | **Sí.** `origin/main` (`76c848c`, «Parte de repaso 12/12») se fusionó sin conflictos en el merge `207a044`. No se ha tocado ningún archivo de `controlador/` ni de `modelo/`. |
| ¿Qué había incompatible en la vista? | Cuatro puntos obligatorios: pedidos de 0,00 €, confirmación de solicitudes sin pagar, límites de fecha y la casilla de condiciones. Además, el formulario de ofertas no impedía crear descuentos que el servidor rechaza o que, por redondeo, dejan la reserva en 0,00 €. |
| ¿Está corregido? | **Sí**, en `vista/` (cambios sin commit al cerrar esta fase). Comprobado en el navegador con el controlador fusionado, una MariaDB temporal y datos ficticios. |
| ¿Quedan dependencias del controlador? | **Sí.** C1-a y C1-b siguen abiertas, y aparece una nueva: una oferta del 99,99 % sobre un importe pequeño deja la reserva en 0,00 € (detalle al final). |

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

## 4. Dependencias C1-a y C1-b

| Dependencia | Estado en `76c848c` |
| --- | --- |
| **C1-a**: importe ante un rechazo concurrente | **Abierta.** `POST /api/pagos` sigue sin recibir el importe mostrado y el servidor cobra la suma de las líneas vigentes al pagar. El cambio solo añade el rechazo de 0,00 €. |
| **C1-b**: histórico y justificante regenerado | **Abierta y ahora más probable.** `rechazar` solo bloquea los pedidos cancelados ([adminSolicitudControlador.js:71](../controlador/controladores/adminSolicitudControlador.js#L71)), así que se puede rechazar una solicitud de un pedido pagado. Como ahora solo se confirma lo pagado, todo rechazo posterior a la revisión ocurre ya sobre un pedido pagado. |

*El encargo de esta fase llegó cortado en el apartado 5 («C1-a: El administrador rechaza…»). Se ha comprobado el estado de ambas dependencias en el código, pero no se han podido contrastar las instrucciones que faltaban.*

## 5. Nuevo asunto para Marcos (no corregido en el controlador)

**Oferta que deja la reserva en 0,00 € por redondeo.** El validador acepta cualquier porcentaje menor que 100. Con un 99,99 % sobre un importe de 0,40 €, `centimosConOferta` redondea a 0 céntimos. El alta devolvió 201, `ofertas/activas` publicó `importe_con_oferta: "0.00"` y el pedido nº 9 se creó por 0,00 €. Después, el pago se rechazaría con el 409 de importe cero. Con los importes actuales de 50 € el redondeo nunca llega a cero, pero sí con importes pequeños. El panel ya lo impide, pero el servidor debería validar el importe resultante (`centimosConOferta(...) >= 1`). Tampoco se desactivan las ofertas del 100 % que ya existían: siguen generando pedidos de 0,00 €, y el panel ahora las señala para editarlas o quitarlas.

## 6. Pruebas

**Controlador fusionado.** `npm test` con Node 22.20.0, con una MariaDB 10.4.32 temporal (puerto y datos propios, borrada al terminar):

- Dos ejecuciones dieron **463 comprobaciones con 6 fallos** y una tercera dio **464 con 5 fallos**.
- Cinco fallos son de lectura de PDF y siempre aparecen con Node 22. Es el mismo caso que los «fallos de entorno» de las fases anteriores, que pasaban con Node 24.22.3, hoy no disponible en este equipo.
- El sexto es la prueba nueva **M15** («Factura pedida a la vez a dos procesos»), que falló 2 de 3 veces con `TypeError: terminated`. Hay que repetirla con Node 24.22.3 y, si se mantiene, revisarla con Marcos.

**Vista en el navegador integrado.** Se probó contra el controlador fusionado con un usuario de base limitado y solo datos ficticios:

- Visitante: solicitudes, validaciones del servidor, carrito, condiciones, pedidos de 0,00 €, 0,00 € tras un rechazo, cancelación, pago rechazado y aceptado, justificante PDF, contacto, 429 y sesión caducada.
- Panel: listados, solicitudes sin pagar, rechazo, límites de la cita, ofertas y 401.
- Demostración del panel: confirmación y oferta del 100 %.
- La base final quedó coherente: los pedidos 4, 6, 7 y 9 tienen 0 pagos y 0 documentos, y el 8 tiene un pago rechazado y uno aceptado de 50 € y un justificante. En la consola no hubo excepciones de JavaScript. Solo aparecieron las respuestas HTTP provocadas a propósito: 400, 401, 404, 409 y 429.

**No se hizo:** axe/Lighthouse, lector de pantalla, la prueba a 375 px de los nuevos avisos ni el 403 de origen en el navegador.

Se cerraron el servidor y la MariaDB temporales y se borraron la base, el usuario de prueba y las carpetas de subidas de esta sesión.
