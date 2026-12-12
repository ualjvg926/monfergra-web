# MONFERGRA · Verificación independiente de importes

12 de diciembre de 2026 · Equipo 10 de Tecnologías Web · Fase 8.4A.2  
Rama `vista-correcciones-finales` · `ce4c42d` · Entrega académica del 14 de diciembre de 2026

## Dictamen

| Pregunta | Respuesta |
| --- | --- |
| 1. ¿Está cerrado el P1 de importes inválidos? | **Sí.** Un detalle inválido queda bloqueado, conserva la referencia y permite recuperar el desglose. Forzar los dos botones de pago tampoco emite un POST. |
| 2. ¿Se mantienen A-01, R-01 y A-09? | **Sí**, en los recorridos representativos de 503 con recarga, respuesta tardía de un pedido anterior y rechazo del pago con reintento. |
| 3. ¿Existe algún P0 o P1 pendiente atribuible al FrontEnd? | **P0, ninguno observado en el alcance revisado. P1, uno.** La vista impide completar un pedido válido de **0,00 €** cuando una oferta del 100 % deja una solicitud pendiente sin importe a cobrar. El bloqueo es anterior a `ce4c42d`. |
| 4. ¿Está preparado el FrontEnd para su entrega académica e integración? | **Sí para revisión e integración de equipo en el entorno académico.** Para dar por cerrada la entrega académica del flujo de pago queda por resolver el pedido válido de 0,00 € y coordinar C1-a y C1-b. El uso en producción queda pendiente. |
| 5. ¿Cuáles son las dependencias pendientes del controlador? | **C1-a**, mantener el importe confirmado frente a un rechazo administrativo concurrente. **C1-b**, preservar el total histórico y el contenido de la factura regenerada tras un rechazo posterior al pago. Ambas siguen abiertas y corresponden a Marcos. |
| 6. ¿Recomiendo publicar la rama para revisión? | **Sí, como rama de revisión**, con el P1 de 0,00 € y las dos dependencias abiertas visibles para el equipo. |

## Contrato y corrección

- El detalle `GET /api/pedidos/:id` devuelve el identificador, el estado, las solicitudes y un total decimal de dos posiciones. El controlador suma las líneas vigentes y excluye las rechazadas. Las líneas rechazadas siguen presentes en el detalle para poder distinguir un pedido sin solicitudes pagables. `POST /api/pagos` recibe `pedido_id` y el resultado simulado. [Contrato HTTP](../README.md) · [Modelo de pedido](../controlador/modelos/pedidoModelo.js#L72) · [Controlador de pago](../controlador/controladores/pagoControlador.js#L20)
- En la MariaDB aislada, tanto `solicitud.importe` como `pago.importe` eran `DECIMAL(8,2) NOT NULL`, igual que en los esquemas local y de hosting. El máximo positivo almacenable es **999.999,99 €**. El total del pedido se calcula y no tiene columna propia. La vista aplica al total el límite de `pago.importe` y rechaza los importes negativos. El límite superior se aceptó en un detalle inyectado coherente y el primer céntimo fuera de rango se rechaza por el tamaño permitido. [Esquema local](../modelo/monfergra.sql#L163) · [Esquema de hosting](../modelo/monfergra_hosting.sql#L166) · [Validación monetaria](../vista/visitante.js#L7)
- El filtro acepta números y cadenas decimales sin signo de hasta seis dígitos enteros y dos decimales. Convierte cada importe a céntimos enteros y compara la suma exacta de las líneas cobradas con el total. La aceptación de **0,10 + 0,20 + 0,30 = 0,60 €** y el rechazo de una diferencia de un céntimo se comprobaron en navegador. La validación también exige que coincida el identificador y que el estado de pedido sea `pendiente_pago`, `pagado` o `cancelado`. Un estado desconocido conserva el pedido para reintentar. Por lectura del código, un detalle coherente ya pagado o cancelado retira la pasarela con aviso. [Validación y estados](../vista/visitante.js#L130)
- En un detalle inválido se oculta el desglose y solo se conserva en pantalla el total previamente confirmado por la creación del pedido, con su rótulo. Si ese importe guardado tampoco es válido, se muestra «importe sin confirmar». El manejador de pago comprueba de nuevo que haya un desglose antes del POST. [Pasarela](../vista/visitante.js#L175) · [Manejador de pago](../vista/visitante.js#L302)

## Pruebas independientes

Ejecuté **34 escenarios de navegador** con formularios reales, un controlador aislado y Edge **159.0.4402.55** a **375 × 812 px**. Los escenarios terminaron según las observaciones descritas abajo, incluidos los que reproducen defectos. Las variantes de HTTP 200 inválido se inyectaron sobre respuestas reales. Los rechazos administrativos y los pagos que se verificaron en MariaDB procedieron del controlador aislado.

| Caso | Resultado |
| --- | --- |
| HTTP 200 sin total, con `null`, vacío o texto | Las cuatro variantes bloquearon el pago y ofrecieron reintentar. También se bloquearon un booleano y un decimal con tres posiciones. |
| Total negativo, fuera de rango o no finito | Bloqueados `-50.00`, `1000000.00`, el literal JSON `1e999` y un cuerpo JSON mal formado con `NaN`. |
| Importe de línea inválido | Línea sin importe, con `null` o negativa bloqueada. |
| Diferencia de un céntimo | Con una línea de 50,00 € y total de 49,99 €, el detalle quedó bloqueado. |
| Varias líneas válidas | El detalle aceptó cadenas y números mezclados con el total de 0,60 €. El pedido real de dos líneas de R-01 se pagó por 100,00 €. |
| Una solicitud rechazada | Pedido 24 con tres líneas al crearse. El rechazo real retiró una del desglose. Las dos restantes sumaron **100,00 €**, con un único pago aceptado y un PDF disponible. |
| Todas las solicitudes rechazadas | Pedido 25 con detalle real de **0,00 €**. Volvió al carrito con «no hay nada que pagar», retiró la referencia pendiente de la pestaña y no emitió pago. Con todas rechazadas y total `null` inyectado, conservó la referencia y ofreció recuperar el detalle. |
| Identidad ajena o estado de pedido desconocido | La pasarela conservó la referencia original y mantuvo bloqueado el pago. |
| Recarga y recuperación | En el pedido 21, dos consultas consecutivas sin total, separadas por una recarga, dejaron la pasarela bloqueada. Restituida la respuesta real, el botón de recuperación mostró 50,00 €. Se emitió un POST, se registró un pago aceptado de **50,00 €**, el pedido pasó a `pagado` y el PDF respondió correctamente. |

En cada variante de detalle bloqueado comprobé los botones deshabilitados, la lista vacía, la referencia conservada y el pedido pendiente en la API. Reactivé y pulsé ambos botones por separado, con **cero POST a `/api/pagos` y cero filas de pago** durante esos intentos. El texto visible de la pasarela carecía de `NaN`, `Infinity` y `undefined`. En el lugar del importe solo aparecía el total confirmado por el POST de creación o el aviso de importe sin confirmar.

### Desglose en sessionStorage

- Un desglose guardado con una diferencia de un céntimo o con importe de línea `null` se descartó al leerlo. Tras recargar, la vista volvió a consultar el detalle y, con el GET todavía inválido, conservó la referencia y mantuvo el bloqueo. Un total confirmado guardado como `null` mostró «importe sin confirmar».
- Un desglose guardado válido se reutilizó tras recargar, sin repetir el GET. Por tanto, la aceptación de una caché coherente confirma su consistencia interna, y su vigencia frente a cambios del servidor queda sujeta al contrato de pago y a C1-a.
- **Defecto de recuperación con almacenamiento mal formado.** Al guardar a propósito `solicitudes: { length: 1 }` o `solicitudes: [null]` y recargar, la validación lanza una excepción y `leerPedido()` devuelve `null`. La interfaz vuelve al carrito aunque el identificador siga en el JSON original. No consulta el detalle y no ofrece recuperar el pedido. No hubo POST. Lo clasifico como **P2** porque se reprodujo al alterar el almacenamiento y el serializador normal guarda un array de objetos completos. [Lectura de sessionStorage](../vista/visitante.js#L19)

### P1 pendiente · Pedido válido de 0,00 €

1. Creé una oferta vigente del **100 %** para Piscinas mediante la API de Administración. Tramité una solicitud desde los formularios del visitante. El pedido 37 se creó correctamente con total **0,00 €**.
2. El GET real y sin inyección devolvió `pendiente_pago`, una solicitud `pendiente` con importe `"0.00"` y total `"0.00"`. La vista mostró «El servidor ha devuelto una respuesta inesperada», ocultó el desglose y bloqueó los dos botones. La comprobación de la vista aplica el mismo bloqueo a cada respuesta idéntica.
3. Como control separado de las pulsaciones de la vista, envié el pago simulado de ese pedido directamente a la API de la sesión aislada. Respondió **201** y MariaDB registró `aceptado` por **0,00 €**. La oferta, el importe y el pedido se obtuvieron por el recorrido normal, sin modificar respuestas ni datos en SQL.
4. `cuadra()` exige una suma mayor que cero cuando queda alguna línea pagable. El mismo requisito ya estaba en `556838a`. Es un **P1 de FrontEnd** porque una configuración admitida por Administración impide finalizar un pedido válido y la recuperación vuelve al mismo bloqueo. Es un caso distinto de todas las solicitudes rechazadas, donde ninguna línea queda pagable. [Validación de la oferta](../controlador/validadores/oferta.js#L20) · [Cálculo de descuentos](../controlador/logica/importes.js#L6) · [Comprobación de la vista](../vista/visitante.js#L12) · [Registro del pago](../controlador/modelos/pagoModelo.js#L17)

## Regresiones localizadas

| Comprobación | Resultado |
| --- | --- |
| **A-01** | Una oferta real dejó Piscinas a 45,00 € en el carrito. Se retiró y se confirmó el pedido 32 a 50,00 €. Dos GET 503 inyectados, separados por una recarga, mantuvieron la referencia, el total confirmado y el bloqueo sin POST. Al restituir el GET, el reintento mostró el desglose de 50,00 €. Los 45,00 € figuraron como importe anterior. Hubo un solo pago por 50,00 € y un PDF disponible. |
| **R-01** | Entregué la aceptación real del pedido 34 después de que la pestaña ya mostrara el pedido 35 y este esperara su propio pago. El desglose, `sessionStorage`, la ruta y los botones deshabilitados del pedido 35 se conservaron. Llegó el resultado de 35 por 100,00 €, con un POST y un pago aceptado por cada pedido. |
| **A-09** | El pedido 33 mostró «✗ Pago rechazado», importe de 50,00 €, reintento visible y justificante oculto. MariaDB registró el intento rechazado y el pedido permaneció pendiente. El reintento terminó con un único pago aceptado y su PDF. |
| **Demostración** | Forcé la indisponibilidad de `/api/salud` para activar el modo sin API. Los formularios permitieron rechazar, volver a intentar y simular aceptación. El importe del resultado quedó «Pendiente de confirmar», con cero POST de pago. |
| **Aviso de cookies, 375 px** | Al desplazar «Reintentar la consulta del pedido» hasta la parte inferior, el centro del botón quedaba bajo el aviso y la pulsación no iniciaba la consulta. «Entendido» cerró el aviso y la pulsación siguiente recuperó el detalle en la misma página. Es un solapamiento temporal y el cierre permite continuar. |

## Git y dependencias del controlador

El árbol inicial estaba limpio en `ce4c42d`, inmediatamente después de `aa400c0`. La consulta en vivo de las ramas publicadas confirmó `main` en `f04b7d6` y `vista-conexion-api` en `5c4fcbb`. La rama revisada estaba **16 commits por delante y 0 por detrás** de `origin/main` y aún no figuraba entre las ramas publicadas. El último commit publicado de Marcos seguía siendo `f04b7d6`, ya integrado. Su alcance es excluir de los importes y conceptos de factura las solicitudes rechazadas y ampliar pruebas de esa exclusión. `controlador/` y `modelo/` coinciden entre ese commit y `ce4c42d`. [Commit de Marcos](https://github.com/ualjvg926/monfergra-web/commit/f04b7d62252aa2c796beca1b6104e6b5479b1196)

| Dependencia | Estado y evidencia |
| --- | --- |
| **C1-a · Rechazo concurrente** | **Abierta, Marcos.** El controlador vuelve a calcular el cobro a partir de las líneas vigentes bajo bloqueo. La petición no lleva el importe visto por el visitante. La reproducción anterior documenta 120,00 € mostrados y 70,00 € registrados. [Contrato de pago](../controlador/controladores/pagoControlador.js#L20) · [Modelo de pago](../controlador/modelos/pagoModelo.js#L17) |
| **C1-b · Histórico y factura regenerada** | **Abierta, Marcos.** La operación de rechazo comprueba el estado de la solicitud, y el detalle y la regeneración se calculan con las líneas vigentes. La reproducción anterior documenta un pago de 120,00 € y un detalle y factura regenerada de 70,00 € tras rechazar una de las líneas, de 50,00 €. [Rechazo](../controlador/controladores/adminSolicitudControlador.js#L63) · [Detalle](../controlador/modelos/pedidoModelo.js#L72) · [Factura](../controlador/controladores/documentoControlador.js#L39) |

Para C1-a y C1-b contrasté las reproducciones anteriores con el código integrado y las referencias remotas. La prueba dinámica de rechazo parcial de esta fase ocurrió antes de mostrar el detalle pagable. [Verificación previa de R-01](verificacion-final-r01.md) · [Resolución, fases 8.4A.1 y 8.4A.2](resolucion-auditoria-codex.md) · [Revisión del 9 de diciembre, sección 24](revision-final-09-12.md#24-fase-84a2--validación-del-detalle-del-pedido-12122026-rama-vista-correcciones-finales)

## Batería automática, aislamiento y límites

- **351/351 comprobaciones, 0 fallos, salida 0.** Ejecuté `controlador/pruebas/todas.js`, el punto de entrada de `npm test`, después de terminar y cerrar el navegador. Pasaron las baterías `api`, `cuentas`, `admin` y `hosting`. Se ejecutaron las pruebas originales y el servidor usó un usuario limitado a `SELECT`, `INSERT`, `UPDATE` y `DELETE`. [Pruebas del controlador](../controlador/pruebas/todas.js)
- Node **24.22.3** oficial, verificado por SHA-256, sin parches ni `NODE_OPTIONS`. Usé una copia de `ce4c42d` por `git archive`, sin el `.env` habitual, y copias físicas de dependencias. Comprobé las versiones de las 93 entradas de dependencias del lockfile y la ausencia de junctions en el árbol copiado del controlador.
- MariaDB **10.4.32** arrancó con su propio directorio de datos y un puerto local temporal. Las subidas del navegador se configuraron por ruta absoluta en el entorno aislado, con correo desactivado. La batería automática empleó sus directorios temporales para documentos, fotografías y correos, y su SMTP de prueba. La comparación de ruta, tamaño, modificación y SHA-256 de los **56 archivos** de `controlador/subidas/` habitual dio cero diferencias.
- Las variantes inválidas y las de decimales fraccionarios y límite máximo se inyectaron para probar la vista. Los pagos, rechazos administrativos y la oferta del 100 % se ejecutaron con el controlador real en el entorno aislado. Esta pasada no repitió axe-core ni hizo pruebas con lector de pantalla. Los **48/48** de navegador y **0 violaciones** de axe-core son los resultados comunicados en la fase anterior. [Sección 8.4A.2](resolucion-auditoria-codex.md#84a2--validación-del-detalle-del-pedido-12122026)
- Al terminar se cerraron los procesos de la prueba y se eliminó el entorno temporal. El único cambio del árbol de trabajo es este informe, pendiente de añadir a Git. No se modificaron código ni pruebas. No se hicieron commit, push ni merge.

