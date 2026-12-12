# MONFERGRA · Verificación final de pedidos gratuitos

12 de diciembre de 2026 · Fase 8.4A.3  
Rama `vista-correcciones-finales` · Commit funcional `04a8e0b`

## Dictamen

| Pregunta | Resultado |
| --- | --- |
| 1. ¿Está corregido el pedido gratuito? | **Sí, con el controlador incluido en `04a8e0b`.** Un pedido válido de 0,00 € se completa, queda `pagado` y genera un justificante de 0,00 €. |
| 2. ¿Se conserva el bloqueo de importes inválidos? | **Sí.** Los totales ausentes, inválidos o incoherentes bloquearon los dos botones de pago. Forzar su activación tampoco emitió un POST. |
| 3. ¿Se conservan las correcciones anteriores? | **Sí.** Pasaron las comprobaciones localizadas de A-01, R-01 y A-09 y los controles de validación de `ce4c42d` incluidos abajo. |
| 4. ¿Existe algún bloqueo demostrado directamente relacionado? | **Sí, con el controlador publicado por Marcos en `76c848c`.** Un pedido gratuito anterior recibe HTTP 409 y queda pendiente, sin pago ni justificante. En la rama verificada, con su controlador integrado, el pedido gratuito se completa. |
| 5. ¿Está preparado el FrontEnd para compartirlo con el equipo? | **Sí, para revisión de `04a8e0b`.** La integración con el `main` publicado queda bloqueada para el flujo gratuito mientras siga vigente la incompatibilidad demostrada. C1-a y C1-b siguen abiertas como dependencias externas. |

## Contrato y alcance del cambio

El contrato de la rama devuelve en `GET /api/pedidos/:id` el estado, el total y las solicitudes del pedido. El total suma las solicitudes vigentes y el detalle conserva también las rechazadas. La vista envía `pedido_id` y el resultado simulado a `POST /api/pagos`. El controlador calcula el importe y devuelve la referencia al justificante cuando acepta el pago. [Contrato HTTP](../README.md) · [Modelo de pedido](../controlador/modelos/pedidoModelo.js#L72) · [Controlador de pago](../controlador/controladores/pagoControlador.js#L20)

El único cambio funcional de `04a8e0b` elimina de `cuadra()` la exigencia de una suma positiva cuando hay líneas vigentes. Sigue exigiendo importes decimales válidos y la igualdad exacta del total con la suma en céntimos. En el GET se siguen validando la identidad, el estado del pedido, la presencia de solicitudes y los datos e importes de cada línea, incluidas las rechazadas. Si todas están rechazadas, el control que detecta la lista cobrable vacía devuelve al carrito. Si el detalle está bloqueado, el manejador exige un desglose válido antes de emitir el POST. El almacenamiento de la pestaña vuelve a validar la suma antes de reutilizar el desglose. [Validación monetaria y lectura de la pestaña](../vista/visitante.js#L7) · [Validación del detalle](../vista/visitante.js#L131) · [Manejador de pago](../vista/visitante.js#L303)

## Comprobaciones independientes de `04a8e0b`

| Caso | Resultado observado |
| --- | --- |
| 1. Pedido normal | Una solicitud de **50,00 €**, un POST, pago aceptado de 50,00 €, pedido `pagado` y PDF con el mismo total y número de operación. |
| 2. Oferta del 100 % | Alta real de la oferta mediante la API de Administración y solicitud desde el formulario. El detalle devolvió `"0.00"` y la pasarela habilitó el flujo simulado con una línea vigente. |
| 3. Varias solicitudes gratuitas | Tres líneas de 0,00 €, un POST, un pago aceptado y un justificante con los tres conceptos y total 0,00 €. |
| 4. Gratuita más rechazada | Se rechazó por la API la línea de 50,00 € antes de entregar el primer detalle. Se mostró el aviso y solo la línea gratuita. El pago quedó en 0,00 € y el PDF excluyó la línea rechazada y los 50,00 €. |
| 5. Todas rechazadas | El detalle devolvió 0,00 € con todas las líneas rechazadas. La vista regresó al carrito con «no hay nada que pagar», retiró la referencia pendiente y no hubo POST ni fila de pago. |
| 6. Total ausente o inválido | Se inyectaron total ausente, `null`, vacío, texto, `false`, `"-0.00"`, tres decimales y valor fuera de rango. Se mantuvieron el bloqueo, la referencia pendiente y la opción de reintentar. |
| 7. Desglose incoherente | Se inyectaron importe de línea ausente o `null`, una diferencia de un céntimo alterando el total o la línea, identidad ajena, estado desconocido y lista vacía. También se probó un desglose guardado con diferencia de un céntimo. La respuesta real permitió recuperar la pasarela. |
| 8. Recarga y finalización | El pedido de 0,00 € siguió pagable tras recargar con el desglose guardado y tras eliminarlo y obtenerlo otra vez mediante GET. Después se completó y se retiró la referencia pendiente de la pestaña. |
| 9. Importe, pago y justificante | Coincidieron los 0,00 € en la pasarela, el resultado, la API, MariaDB y el PDF descargado. El justificante contenía el número de la operación registrada. |
| 10. Duplicados | Las pulsaciones dobles de confirmar y de pagar generaron un solo POST de pedido y un solo POST de pago en el navegador. El estado final fue un pago aceptado y un justificante en MariaDB. Un POST adicional directo al mismo pedido ya pagado devolvió 409 y mantuvo un pago y un justificante. |

En las **15 variantes HTTP 200 inválidas** se observaron el desglose vacío y ambos botones deshabilitados. Se reactivaron y ejecutaron ambos manejadores por separado, con **cero POST de pago y cero filas de pago**. Tampoco aparecieron `NaN`, `Infinity` ni `undefined`.

## Regresiones localizadas

| Referencia | Resultado observado |
| --- | --- |
| **A-01** | Una oferta real dejó 45,00 € en el carrito. Se retiró antes de confirmar y el pedido quedó en 50,00 €. Dos GET 503 inyectados, separados por una recarga, conservaron la referencia y el total confirmado y bloquearon el pago. El reintento recuperó el desglose con el aviso del importe anterior. Hubo un único pago de 50,00 € y un PDF coherente. |
| **R-01** | La aceptación real del pedido gratuito llegó a la pestaña cuando el pedido nuevo de 50,00 € esperaba su propia respuesta de pago. Se mantuvieron la ruta, el desglose, `sessionStorage` y los botones deshabilitados del segundo pedido. Cada pedido terminó con un POST y un pago aceptado por su propio importe. |
| **A-09** | El rechazo del pago gratuito mostró «Pago rechazado», dejó el pedido pendiente y habilitó el reintento con el justificante oculto. Quedaron un intento rechazado y, tras reintentar, un único pago aceptado de 0,00 € con su justificante. |

## Cambios publicados por Marcos

La consulta en vivo de ramas mostró `main` en **`76c848c`**, «Parte de repaso 12/12», de Marcos Sánchez García, y `vista-conexion-api` en `5c4fcbb`. `76c848c` es el único commit de `main` posterior a `f04b7d6`. Se obtuvo en un repositorio temporal independiente. [Commit publicado](https://github.com/ualjvg926/monfergra-web/commit/76c848c5c80cbd606ca6fe5c493d6333b6bb2c4a)

Para verificar el efecto sobre esta corrección, creé un pedido gratuito válido con el controlador original y después arranqué el controlador publicado con la misma base ficticia y la vista de `04a8e0b`. Tras recargar, el GET real seguía devolviendo `"0.00"` y la vista ofrecía pagar. Al hacerlo, el servidor respondió **HTTP 409**. La vista mostró el aviso y retiró la referencia de la pestaña. La API y MariaDB confirmaron que el pedido seguía pendiente, sin pago ni justificante. También comprobé que el alta de una nueva oferta del 100 % devuelve **HTTP 400** con un error en `valor`. [Validación del descuento publicado](https://github.com/ualjvg926/monfergra-web/blob/76c848c5c80cbd606ca6fe5c493d6333b6bb2c4a/controlador/validadores/oferta.js#L25) · [Bloqueo de pago publicado](https://github.com/ualjvg926/monfergra-web/blob/76c848c5c80cbd606ca6fe5c493d6333b6bb2c4a/controlador/modelos/pagoModelo.js#L31)

| Dependencia externa | Estado |
| --- | --- |
| **C1-a · Importe ante un rechazo concurrente** | **Abierta.** La revisión localizada del cambio publicado sigue mostrando que la petición no comunica el importe confirmado y que el controlador calcula el total al pagar a partir de las líneas vigentes. [Controlador de pago publicado](https://github.com/ualjvg926/monfergra-web/blob/76c848c5c80cbd606ca6fe5c493d6333b6bb2c4a/controlador/controladores/pagoControlador.js#L20) |
| **C1-b · Histórico y justificante regenerado** | **Abierta.** El rechazo de una solicitud pendiente sigue admitido en un pedido pagado. El detalle y el justificante regenerado siguen usando las líneas vigentes. [Rechazo publicado](https://github.com/ualjvg926/monfergra-web/blob/76c848c5c80cbd606ca6fe5c493d6333b6bb2c4a/controlador/controladores/adminSolicitudControlador.js#L70) · [Justificante publicado](https://github.com/ualjvg926/monfergra-web/blob/76c848c5c80cbd606ca6fe5c493d6333b6bb2c4a/controlador/controladores/documentoControlador.js#L51) |

El estado de C1-a y C1-b se contrastó con el código publicado y con las reproducciones previas. [Verificación previa de importes](verificacion-final-importes.md#git-y-dependencias-del-controlador)

## Entorno y pruebas anteriores

Usé un archivo de `04a8e0b` extraído con `git archive`, sin el `.env` habitual, y copias físicas de dependencias con las 93 versiones del lockfile verificadas. Ejecuté Node oficial **24.22.3**, con el SHA-256 comprobado, sin parches ni `NODE_OPTIONS`. Edge **159.0.4402.55** se ejecutó en contextos nuevos a **375 × 812 px**. MariaDB **10.4.32** usó un directorio de datos y un puerto propios. El controlador usó una cuenta limitada y el correo estuvo desactivado. Los formularios, pagos, rechazos y justificantes utilizaron datos ficticios. El guion inyectó las anomalías del detalle y los 503, y retuvo respuestas reales para R-01.

La pasada final completó los **nueve escenarios agrupados de la rama** y **un escenario de compatibilidad con el controlador publicado**, con salida 0. No repetí las **351 pruebas del controlador** porque los árboles Git de `controlador/` y `modelo/` son idénticos entre `ce4c42d` y `04a8e0b`. Las **51/51** comprobaciones de navegador y las **351/351** del controlador de la fase 8.4A.3 son las comunicadas por Claude. Esos resultados corresponden al controlador integrado en la rama. [Verificación de importes](verificacion-final-importes.md) · [Resolución de la fase 8.4A.3](resolucion-auditoria-codex.md#84a3--pedidos-válidos-de-importe-cero-12122026)

Cerré los procesos y eliminé el entorno temporal. El único cambio del árbol de trabajo es este informe. No se hicieron commit, push ni merge.
