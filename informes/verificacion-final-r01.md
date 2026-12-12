# MONFERGRA · Verificación independiente final de R-01

12 de diciembre de 2026 · Rama `vista-correcciones-finales` · `556838a`

## Dictamen

1. **¿Está cerrado R-01? Sí.** En los casos reproducidos, la respuesta de un pago antiguo no alteró el pedido nuevo ni pudo interrumpir su pago.
2. **¿Se conserva la corrección original de A-01? Sí, en el recorrido de oferta retirada, 503, recarga y recuperación.** Queda abierta una regresión de A-01 ante un detalle HTTP 200 cuyo total falta o es inválido.
3. **¿Queda algún P1 atribuible al FrontEnd? Sí.** En ese escenario reproducido con una respuesta inyectada, la pasarela permite confirmar un pago mientras muestra «Total a pagar: NaN €». El controlador auditado devolvió un total válido en las peticiones sin intervención.
4. **¿Está preparada la vista para compartirla con el equipo? Sí, como rama de revisión con este informe.** El cierre como entrega final queda pendiente del P1 de validación del total y de C1.
5. **¿Las únicas dependencias P1 restantes pertenecen al controlador? No.** C1-a y C1-b corresponden a Marcos en el controlador. También queda el P1 de validación en la vista.

## Fuentes y estado de Git

Se leyeron las instrucciones del repositorio y el README, la reauditoría independiente, la sección 8.4A.1 de la resolución, las últimas entradas de Juan y el diff completo de `vista/visitante.js` entre `f72cad2` y `556838a`. [AGENTS.md](../AGENTS.md) · [README](../README.md) · [Reauditoría](reauditoria-codex-final.md) · [Resolución](resolucion-auditoria-codex.md) · [Registro de Juan](juan-frontend.md)

El árbol inicial estaba limpio. `HEAD` era `556838a`, con el merge de integración `5493e8f` y la reauditoría documental `7f96d13` en la historia. La consulta en vivo con `git ls-remote origin` confirmó `main` en `f04b7d6` y `vista-conexion-api` en `5c4fcbb`. La divergencia frente a `origin/main` era de 14 commits por delante y 0 por detrás. `f04b7d6` es el último commit publicado en `main` e incluido en la rama probada. Excluye líneas rechazadas del importe de los pagos y los pedidos y de los conceptos de factura, y amplía las pruebas del controlador. El diff entre ese commit y `HEAD` en `controlador/` y `modelo/` estaba vacío.

## R-01 · Respuesta tardía de un pago

Cada pareja se creó desde los formularios en una misma pestaña. A era un pedido de Piscinas de 50,00 € y B era un pedido posterior de Obras y mantenimiento de 70,00 €. Se confirmó B y se comprobó su desglose antes de entregar a la pestaña la respuesta antigua de A.

| Respuesta de A | Pedidos A → B | Resultado observado |
| --- | --- | --- |
| Aceptación real, entrega demorada | 4 → 5 | B conservó su pasarela y su referencia incluso tras recargar. Se pagó por 70,00 €. |
| Rechazo real, entrega demorada | 6 → 7 | B siguió pendiente hasta su propio pago. El aviso identificó el rechazo de A. |
| Error de red inyectado antes de llegar al servidor | 8 → 9 | B siguió pendiente y pudo pagarse. MariaDB no registró un pago de A. |
| 404 inyectado | 10 → 11 | La rama de error conservó el pedido B y su pasarela. |
| 409 real, con todas las líneas de A rechazadas | 12 → 13 | La rama de error conservó B. El servidor no creó un pago de A. |
| Aceptación de A mientras B esperaba su respuesta | 14 → 15 | Los dos botones de B siguieron desactivados. Las pulsaciones repetidas no emitieron otro POST. |
| Error de red inyectado tras registrar la aceptación de A | 16 → 17 | A constó como pagado en MariaDB. El error que recibió la pestaña no cambió B. |
| 409 real de A mientras B esperaba su respuesta | 18 → 19 | Los dos botones de B siguieron desactivados al terminar el `catch` y el `finally` de A. B terminó con un solo pago. |
| Aceptación de A entregada después de mostrar el resultado de B | 20 → 21 | Se conservaron la ruta, la operación, el resultado y el enlace del justificante de B. El botón descargó su factura de 70,00 €. |

En cada entrega tardía se comparó el estado anterior y posterior. Coincidieron la referencia y el contenido de `sessionStorage`, las líneas, el total, el indicador del pago, el resultado y su justificante, los botones, la sección visible y la ruta. El mensaje de A se escribió en el aviso de la pasarela con su propio número. Cuando el resultado de B ya estaba visible, ese aviso quedó oculto en la pasarela. La lectura del código confirmó que tanto el resultado como el `catch` comprueban la identidad del pedido y que el `finally` usa la misma comprobación antes de tocar los botones. [Protección del pago](../vista/visitante.js#L282)

Como control, se sirvió solo `visitante.js` de `f72cad2` con el mismo controlador aislado. Al liberar la aceptación del pedido 22, la pestaña cambió a su resultado y eliminó de `sessionStorage` el pedido 23. La API aún mostraba el pedido 23 pendiente. Así se reprodujo el fallo original con el mismo método.

En la pasada de navegador se registraron 25 pedidos esperados, 17 pagos aceptados y un pago rechazado, incluidos los controles. El recuento en MariaDB coincidió por pedido con los POST enviados y los resultados esperados. Hubo un solo pedido por doble pulsación del formulario y un solo pago aceptado por pedido pagado. La batería automática confirmó que el controlador también evita duplicados ante peticiones simultáneas.

## A-01 · Oferta retirada y recuperación tras 503

1. Una oferta real del 10 % dejó Piscinas a **45,00 €** en el carrito. Se desactivó por la API de Administración y se confirmó desde el formulario el pedido 24 por **50,00 €**.
2. Se entregaron dos HTTP 503 al GET del detalle, uno inicial y otro tras recargar. Ambas veces la pantalla mantuvo la referencia y el total confirmado de 50,00 €, dejó vacío el desglose, bloqueó los dos botones de pago y ofreció «Reintentar». Las pulsaciones no emitieron un POST de pago.
3. Al restablecer el GET real, «Reintentar» recuperó una línea de **50,00 €** y el total a pagar de **50,00 €**. Los 45,00 € aparecieron solo en el aviso que los identifica como el importe anterior del carrito.
4. Un único POST registró un pago simulado de **50,00 €**. El resultado, MariaDB y el contenido de la factura descargada coincidieron.

## Nuevo bloqueo de FrontEnd · P1 en la validación del total

**Reproducido con una respuesta inyectada.** Se tomó el detalle HTTP 200 real de un pedido de Piscinas de 50,00 € y se modificó únicamente `data.total`. En el pedido 27 se omitió el campo y en el 28 se sustituyó por el texto `"no disponible"`. En ambos casos `556838a` mostró una línea por 50,00 €, «Total a pagar: NaN €» y los dos botones habilitados. Al aprobar desde esa pantalla, el servidor registró un pago simulado de 50,00 € y emitió el PDF correspondiente. La advertencia del resultado llegó después del pago.

Con el archivo de `f72cad2` y un detalle sin `total`, la pasarela conservó el total confirmado, rechazó el desglose y bloqueó el pago. Como control adicional, `556838a` bloqueó un detalle cuyo total numérico decía 45,00 € pese a tener una línea de 50,00 €. La regresión está en la comparación nueva. Cuando `Number(guardado.total)` es `NaN`, la diferencia también es `NaN` y la comprobación `> 0.005` da falso. Una suma de líneas válida permite entonces guardar el desglose y habilitar el pago. [Validación de la vista](../vista/visitante.js#L114)

La pérdida de la comprobación y el pago con un total inválido están demostrados en navegador. La posible llegada de ese JSON desde el controlador actual queda como riesgo, pues su GET real devolvió un decimal válido en estas pruebas y el modelo serializa el total con `toFixed(2)`. La prioridad P1 corresponde al incumplimiento del requisito de bloquear el pago si el visitante carece de un total válido que pueda confirmar. [Total del pedido en el modelo](../controlador/modelos/pedidoModelo.js#L79)

## C1-a y C1-b · Abiertas, asignadas a Marcos

| Incidencia | Evidencia contrastada |
| --- | --- |
| **C1-a · Importe mostrado frente al registrado** | La sección 8.4A.1 y el registro de Juan documentan una confirmación de 120,00 € y un pago de 70,00 € tras rechazar la línea de 50,00 € con la pasarela abierta. El controlador recibe el identificador del pedido y calcula el importe con las líneas vigentes al registrar el pago. El contrato carece del total que vio el visitante. [Controlador de pago](../controlador/controladores/pagoControlador.js#L29) · [Modelo de pago](../controlador/modelos/pagoModelo.js#L17) |
| **C1-b · Importe histórico y regeneración de factura** | Ambos informes documentan un pago de 120,00 € cuyo pedido pasa a mostrar 70,00 € si se rechaza después una línea de 50,00 €. Si falta el PDF original, el regenerado pierde el concepto y también suma 70,00 €. El rechazo comprueba el estado de la solicitud, y tanto el detalle como la regeneración usan las líneas vigentes. [Rechazo](../controlador/controladores/adminSolicitudControlador.js#L63) · [Detalle](../controlador/modelos/pedidoModelo.js#L79) · [Factura](../controlador/controladores/documentoControlador.js#L39) |

La asignación a Marcos está explícita en los dos documentos. Se contrastaron sus reproducciones con el código integrado. El 409 real por rechazo de todas las solicitudes sí se ejercitó en R-01. La verificación de C1-a y C1-b fue documental y de código, y el remoto no mostró commits posteriores a `f04b7d6` en `main`. [Resolución, sección 8.4A.1](resolucion-auditoria-codex.md) · [Registro de Juan](juan-frontend.md#12-de-diciembre-de-2026--r-01-e-integración-de-c1-de-marcos-fase-84a1)

## Pruebas automáticas, aislamiento y límites

- **351/351 comprobaciones, 0 fallos, salida 0.** Se ejecutó `controlador/pruebas/todas.js`, el punto de entrada de `npm test`, con las baterías `api`, `cuentas`, `admin` y `hosting`. Se usó **Node 24.22.3** por ruta absoluta, sin parches, precargas ni `NODE_OPTIONS`. El controlador de pruebas usó el usuario limitado a `SELECT`, `INSERT`, `UPDATE` y `DELETE`. [Batería automática](../controlador/pruebas/todas.js)
- **15 casos de navegador**, incluidos los controles y las dos reproducciones del nuevo fallo. Se ejecutaron en Edge **159.0.4402.55**, con Playwright, perfil temporal y ancho de 375 px. Se usaron el controlador y los formularios reales, una pasarela simulada y datos ficticios. El 404, los 503, los errores de red y las variantes de detalle inválido fueron inyectados. El 409, las aceptaciones y el rechazo de pago que se demoraron procedieron del servidor aislado.
- Antes de arrancar se verificaron la copia de `556838a` sin `.env` local, la copia física de `node_modules` con versiones del lockfile, la ausencia de enlaces y junctions y las rutas absolutas de subidas bajo el directorio temporal. La instancia de **MariaDB 10.4.32** tuvo su propio directorio de datos, puerto y bases de prueba. Los PDF y las fotos usaron los almacenes temporales. Los correos automáticos se probaron en archivo temporal o contra el SMTP de prueba, y el recorrido de navegador mantuvo el correo desactivado.
- Tras la ejecución coincidieron la ruta, el tamaño, la fecha de modificación y la huella SHA-256 de los **56 archivos** de `controlador/subidas/` habitual. Se cerraron los procesos iniciados para la verificación y se eliminó el entorno temporal.

El alcance fue el flujo de pedido y pago indicado y la asignación de C1. El único cambio del repositorio es este informe. No se hicieron commits, push ni merge.
