# MONFERGRA · Reauditoría independiente de las correcciones finales

Equipo 10 · Tecnologías Web · Fase 8.4A · 12 de diciembre de 2026

Entrega prevista para el 14 de diciembre de 2026 · Rama auditada en **f72cad2**

## Resumen ejecutivo

**A-01 queda parcialmente resuelto.** El flujo de la oferta retirada y el 503 del detalle está corregido. El pedido y sus 50,00 € sobrevivieron a la recarga, el pago se habilitó al recuperar el desglose y el justificante coincidió con MariaDB. También se reprodujo un P1. Una respuesta tardía de un pago anterior puede borrar la referencia al pedido que se acaba de crear en esa misma pestaña.

**A-09 está resuelto y verificado.** A-02, A-03 y A-08 corrigen sus casos principales y conservan discrepancias acotadas. En el controlador que acompaña a la rama se reprodujo además **C1**, un cobro simulado que incluye una solicitud ya rechazada. Marcos subió una corrección de C1 a `origin/main`. La compatibilidad del conjunto queda pendiente.

La batería del controlador pasó **347/347 con Node 24.22.3**. El recorrido principal está disponible para ensayar y la estimación es **40–44 de 45 puntos técnicos**. Recomiendo cerrar el P1 de la vista, coordinar la integración del controlador y comprobar la coherencia de los importes antes de publicar la entrega final. El estado actual puede compartirse como rama de revisión.

## Estado de Git y commits revisados

- Al inicio, `git status --short --branch` mostró el árbol limpio en `vista-correcciones-finales`. `HEAD` era `f72cad2`, `main` local y `origin/main` apuntaban a `06159a9` y la divergencia era `11 0`.
- El primer `git fetch origin --prune` falló en el resolver de red del sandbox. El reintento autorizado actualizó `origin/main` a `f04b7d6`. `git branch -vv` mostró `main` local un commit por detrás de su remoto. El `HEAD` auditado siguió en `f72cad2`, sin upstream.
- `git rev-list --left-right --count HEAD...origin/main` devolvió **11 1**. La base común es `06159a9`. `git log -15 --oneline` y el registro de la divergencia identificaron un único commit remoto fuera de la rama auditada. `origin/vista-conexion-api` sigue en `5c4fcbb`, ancestro de `HEAD`.
- `git diff --stat 5956dc4..HEAD` dio **14 archivos, 978 inserciones y 57 eliminaciones**, todos en `vista/` e `informes/`. Desde la base común hay 25 rutas en esas mismas carpetas. El listado de rutas por lado de la divergencia carece de intersecciones. Los commits previos del equipo quedan en la historia, y el nuevo commit de Marcos se conserva en `origin/main`.
- `git diff --check 5956dc4..HEAD` devolvió código 2 por 48 avisos documentales. En la auditoría original hay 46 finales con espacios de salto Markdown y una línea vacía al final. El aviso restante corresponde a la cabecera de la resolución. La comprobación limitada a `vista/` devolvió código 0. La auditoría original coincide byte a byte con su blob `93f469f57996e0133cfc7502f91b1ad93bc4b2b5`.
- Se revisaron las rutas añadidas, los cambios textuales y las capturas del alcance. Son archivos de vista, informes y evidencias de interfaz. No se hallaron altas de `.env`, credenciales, fotografías privadas, PDF generados, correos, SQL de datos, bases ni guiones temporales en esos commits. La configuración y las subidas locales están ignoradas. El examen se limita al diff de la rama y a sus evidencias.
- La reauditoría entrega este informe como archivo local. No hubo cambios de código ni operaciones de commit, push, merge o rebase.

| Commit | Alcance revisado |
| --- | --- |
| `9590beb` | A-01. Referencia del pedido, desglose, aviso y reintento. |
| `ef89ad4` | A-02 y A-09. Teléfonos, foco y estados del pago. |
| `aeae37c` | Incorporación de la auditoría anterior. |
| `f72cad2` | A-03 y A-08. Históricos, resumen, acceso a PDF y evidencias. |
| `f04b7d6` | «C1 solucionado». Cambio remoto en cinco archivos del controlador y sus pruebas, examinado mediante el diff. Queda fuera del árbol y de la ejecución de esta fase. |

Se contrastaron las instrucciones del proyecto, el README, la auditoría anterior, la resolución, las secciones 20–22 de la revisión final, las entradas de Juan de las fases 8.1–8.3 y las evidencias adjuntas. [AGENTS.md](../AGENTS.md) · [CLAUDE.md](../CLAUDE.md) · [Auditoría original](auditoria-codex-final.md) · [Resolución](resolucion-auditoria-codex.md) · [Revisión final](revision-final-09-12.md) · [Informe de Juan](juan-frontend.md)

## Entorno y pruebas independientes

Node **24.22.3** se ejecutó por ruta absoluta desde el runtime de Codex. MariaDB se inicializó en una carpeta temporal con su propio puerto y tablas de prueba. El controlador usó una cuenta limitada a las operaciones DML del arnés. Edge **158.0.4370.61** se ejecutó con ventana, Playwright y un perfil temporal. Se emplearon datos ficticios, pasarela simulada y correo desactivado en el recorrido de navegador. La batería del controlador terminó antes de las pruebas de navegador que escribían datos. Al acabar se cerraron las instancias creadas para la auditoría y se eliminaron sus bases, archivos y guiones temporales.

En el navegador se dejó pasar la API real salvo en los casos de fallo o demora indicados. El retraso de un pago se aplicó a la entrega de la respuesta en la página, una vez confirmada la operación por el controlador. Los accesos PDF se hicieron desde los controles de Administración con una sesión auténtica de la instancia aislada. El perfil habitual de Edge de Juan queda fuera de esta prueba.

| Prueba | Evidencia propia |
| --- | --- |
| Compra y persistencia a 375 px | 45,00 € en el carrito, 50,00 € en el pedido nº 4, seis GET de detalle con fallos y reintentos, un POST de pedido, un intento rechazado y uno aceptado, ambos por 50,00 €. El PDF contiene «Total: 50,00 €». |
| Carrito en dos pestañas | Cuatro líneas persistidas con contactos diferenciados, dos de Piscinas, y la sustitución efectuada desde la segunda pestaña. Total 230,00 € y coincidencia de los identificadores y líneas con la API. |
| Envíos concurrentes | Dos POST simultáneos de creación obtuvieron 201/409. Dos POST simultáneos de aceptación del mismo pedido obtuvieron 201/409. Doble pulsación sobre aprobar en el flujo principal, una petición de aceptación. |
| Teléfonos y 400 | Matriz HTML/JavaScript/API para tres solicitudes y Contacto. Respuestas reales con petición modificada y 400 de varios campos simulado con orden distinto al del formulario. |
| Históricos | Semilla adicional de 250 pagos y 284 solicitudes de presupuesto. Cinco páginas de pagos y dos de Piscinas confirmadas. Comparación de referencias y orden con la semilla o MariaDB. |
| Factura y cita | PDF auténticos desde la API y el botón. Apertura en pestaña y descarga mediante Enter, espera de 6,55 s, bloqueo de emergentes simulado, errores y navegación con una petición en curso. |
| Demostración | Visitante con la API deliberadamente ausente y administrador mediante `?demo=1`. Datos ficticios mantenidos en su pestaña. |

La primera pasada se ajustó para extraer las cadenas hexadecimales del PDF, esperar a la ruta visible y al pedido guardado, seleccionar los controles correctos y respetar las cuotas de Contacto usando sesiones distintas. Los errores iniciales del guion se descartaron tras repetir los casos.

## A-01 · Coherencia del pedido · P1

**Parcialmente resuelto.** Con Piscinas a 45,00 €, se retiró la oferta mediante la API de Administración y se creó el pedido de 50,00 €. Solo el GET posterior del detalle recibió el 503. La vista mostró la referencia y el total confirmados, dejó la lista de líneas vacía, desactivó los dos botones de pago y ofreció «Reintentar la consulta del pedido». La recarga con el 503 activo conservó referencia y total y repitió la consulta. Los 45,00 € volvieron a aparecer al recuperar el detalle únicamente dentro del aviso que identifica de forma explícita el precio anterior del carrito. La única línea pagable y el total fueron 50,00 €, igual que la aceptación persistida y el PDF. [Vista del visitante](../vista/visitante.js#L82) · [Consulta del desglose](../vista/visitante.js#L114)

- Un detalle con identificador ajeno al pedido, un 502 con HTML y una respuesta con la lista de solicitudes vacía mantuvieron el pedido y bloquearon el pago. El GET demorado del pedido nº 8 se descartó una vez preparado el nº 9.
- Con la cookie conservada y la sesión caducada en la tabla de MariaDB, el servidor devolvió un 404 real. La vista mostró la referencia y volvió al carrito. Con dos pestañas, las líneas se obtuvieron de MariaDB aunque la segunda sustituyera una solicitud de Piscinas por otra del mismo servicio. Las dos líneas de Piscinas conservaron números distintos.
- Se perdió deliberadamente la respuesta de un POST que había devuelto 201 al guion. El pedido quedó en `GET /api/pedidos`, la vista se quedó sin referencia y la repetición devolvió 409 con el carrito vacío. La recuperación de ese caso sigue siendo una limitación documentada que por sí sola no bloquea la defensa. En R-01, la aplicación ya había recibido y guardado la referencia nueva antes de borrarla.
- **R-01** se origina en instrucciones presentes desde antes de la corrección. La validación ante un GET tardío sí funciona. El pago pendiente de respuesta carece de una comprobación equivalente.
- El controlador que acompaña a `f72cad2` conserva el comportamiento **C1** si el administrador rechaza una línea antes del pago. Está descrito en R-02 y tiene una corrección remota que queda por integrar y validar.

La [captura aportada en A-01](evidencias-a01/pago-503.jpg) ilustra el bloqueo con otro pedido y total de 70,00 €. La cifra de 50,00 € procede de la prueba independiente descrita arriba.

## A-02 · Teléfono y foco · P2

**Parcialmente resuelto.** Los tres formularios aceptaron `+123 456 789 012 345` y `600111222`. La vista y la API rechazaron letras, 8 cifras, 16 cifras y vacío. Los teléfonos de solicitud aplican 9–15 cifras, espacios, un `+` inicial y 20 caracteres después del recorte en JavaScript y en servidor. En Contacto el máximo del campo es 150, como en su propio validador del servidor. Un teléfono de 11 cifras con espacios y 22 caracteres está permitido en Contacto y rechazado en una solicitud. Esa diferencia entre formularios corresponde al contrato. En las solicitudes, los valores asignados por programa que superan `maxlength` se rechazan con la comprobación JavaScript. [Campos HTML](../vista/index.html#L34) · [Validación de solicitudes](../vista/vista.js#L20) · [Validador común](../controlador/validadores/comun.js#L11) · [Validador de Contacto](../controlador/validadores/contacto.js#L4)

- Al enviar vacíos los cuatro formularios con Enter, el foco fue a su primer campo, «Nombre», y se marcaron respectivamente 6, 6, 8 y 4 campos.
- Un 400 devuelto por el controlador al modificar solamente el JSON saliente de Carrito llevó el foco a `telefono` y conservó el valor original. `aria-describedby` siguió apuntando a `error-telefono`.
- Con un 400 simulado que devolvió `correo`, `nombre` y `telefono` en ese orden, el foco fue a `nombre`, el primer control inválido en el DOM. Tab avanzó a `telefono`. Se conservó lo escrito.
- Un 400 real de Contacto llevó el foco a `contacto-respuesta`, conservó el valor introducido y mantuvo la asociación con `aviso-contacto-respuesta`. El envío válido posterior mostró la confirmación. En Contacto persiste la diferencia de normalización descrita en R-05. [Gestión de errores de solicitud](../vista/vista.js#L119) · [Gestión de errores de Contacto](../vista/visitante.js#L38)

## A-03 · Históricos y ventas del mes · P2

**Parcialmente resuelto.** El contrato real devuelve `items`, `total`, `limite` y `offset` en ambos históricos y `suma` en pagos. `servicio` se aplica en SQL al histórico de presupuestos. Los modelos filtran por fechas y estado antes de paginar. El agregado suma únicamente pagos aceptados sobre todo el filtro, con independencia del tamaño de la página. El panel de inicio pide una sola fila y consume `suma`. [Controlador de históricos](../controlador/controladores/historicoControlador.js#L11) · [Modelo de solicitudes](../controlador/modelos/solicitudModelo.js#L55) · [Modelo de pagos](../controlador/modelos/pagoModelo.js#L37)

- La semilla propia incluyó 223 pagos aceptados del mes a 11,25 €, 22 rechazados, 3 pendientes, un aceptado del mes anterior y uno del mes siguiente. El listado por `AUD-` dio 250 referencias únicas y el conjunto esperado en cinco páginas. En una consulta directa de 200 filas se comprobó el tope de API.
- Se añadieron 222 presupuestos de Obras más recientes que 57 de Piscinas confirmados, y 5 de Piscinas fuera del periodo y estado elegidos. El filtro por servicio, estado y fechas viajó en la consulta. La pantalla mostró 50 + 7, con el orden exacto de los 57 identificadores en SQL. Cambiar el texto del formulario sin pulsar «Filtrar» conservó el filtro aplicado al avanzar. Se comprobaron vuelta atrás, «Sin resultados» y un HTTP 503 simulado que sustituyó las filas por un aviso.
- El resumen excluyó el mes anterior y los estados pendientes y rechazados. El importe del mes en SQL, contando también los pagos del recorrido en la misma base, fue **2.778,75 €** para 227 aceptados. La API y el panel mostraron **3.766,40 €**, con 987,65 € de enero añadidos. Falta el límite superior del periodo, como se detalla en R-03.
- La demostración filtró Piscinas y devolvió ese resultado. Con 53 pagos ficticios del día a 2 €, su contrato de consulta devolvió 50 + 3 y una suma de 106,00 €. [Resumen y paginación](../vista/panel.js#L250) · [Datos de demostración](../vista/demo-admin.js#L83)

## A-08 · PDF del administrador · P2

**Parcialmente resuelto.** En Edge con ventana se abrieron ambos PDF desde sus botones con sesión autorizada. En ambos casos se observó una nueva pestaña en la respuesta inmediata. La espera de 6,55 s y el bloqueo de `window.open` simulado dejaron los enlaces de apertura y descarga a la vista, con el foco en «Abrir». Enter abrió otra pestaña desde el enlace. La descarga explícita mediante teclado completó un archivo con cabecera `%PDF-` de 3.411 bytes para confirmación y 3.915 para factura. Los avisos distinguieron «Documento abierto», «Documento preparado», «Descarga iniciada» y error. La pulsación doble durante la espera emitió una petición por documento. [Acceso al PDF](../vista/panel.js#L126) · [Botones de factura y cita](../vista/panel.js#L222)

- En la API real ambos documentos devolvieron 200 a la sesión de administrador, 401 sin sesión y 403 a la cuenta con rol de cliente. Los identificadores inexistentes devolvieron 404. La solicitud pendiente y el pedido pendiente de pago devolvieron 409 en sus respectivas rutas. En la pantalla se provocaron 404, 409, HTML en vez de PDF y fallo de red para ambos botones. Con un 401 provocado se mostró el acceso y el foco fue al usuario. Una pasada adicional reprodujo ese efecto con un 401 real al caducar la sesión del administrador en MariaDB.
- Al cambiar de sección con un documento preparado desaparecieron los enlaces. Las URL anteriores se vigilaron con instrumentación de `createObjectURL` y `revokeObjectURL`. Se observaron seis revocaciones, incluida la última aproximadamente 60 s después de abandonar la sección. No se detectó revocación inmediata. Al llegar un PDF correcto de la sección que se había abandonado, ni el documento ni el aviso reaparecieron.
- Se reprodujo una excepción a la protección anterior. Un 404 demorado de la antigua sección apareció en el aviso global cuando «Resumen» ya estaba visible. El mismo patrón del código alcanza a las excepciones de red y al tratamiento de 401/403. Solo el 404 tardío se confirmó en ese escenario. Véase R-04.
- La demostración informa de que el PDF se obtiene desde el servidor. [Rutas de administración](../controlador/rutas/admin.js#L3) · [Documentos del controlador](../controlador/controladores/documentoControlador.js#L139)

El primer JSON de Claude recoge como inválidos los casos de cambio durante carga y revocación. En el primero se pulsó un control oculto por un menú cerrado. En el segundo, un `fetch(blob:)` no podía distinguir entre una URL revocada y un bloqueo de la política de contenido. La resolución identifica ambos como fallos del guion. El segundo JSON verifica el cambio con respuesta exitosa y registra revocaciones a los 60 s del descarte. Ninguno de esos ensayos verifica el error tardío de R-04. [Primera pasada](evidencias-a03-a08/edge-a08-documentos.json) · [Pasada corregida](evidencias-a03-a08/edge-a08-liberacion-blob.json) · [Explicación](resolucion-auditoria-codex.md)

## A-09 · Estado del pago · P2

**Resuelto y verificado.** Con desglose y antes del intento se mostró «Pago pendiente». El rechazo real produjo «Pago rechazado» en el resultado y al volver desde él a la pasarela. Al recargar se volvió a «Pago pendiente», de acuerdo con `pendiente_pago` en el GET, que carece del último resultado. Con 503 el indicador mostró «Pago sin confirmar» y bloqueó el pago. La aceptación solo se mostró tras la confirmación real del POST o tras aceptar expresamente en la demostración, identificada como simulada. La recarga de la página de resultado aceptado volvió al carrito, con la referencia pendiente eliminada. El justificante estuvo disponible desde el resultado aceptado. La prueba principal de A-01 y sus bloqueos siguieron funcionando. En R-01 sí se recibió una confirmación, pero su respuesta tardía desplazó el contexto del pedido más reciente. [Indicador de pasos](../vista/visitante.js#L163) · [Resultado del pago](../vista/visitante.js#L266)

## Accesibilidad y responsive

- En escritorio a 1.024 px, Enter en «Filtrar» dejó el foco en «Filtrar» tras la respuesta y los controles de paginación quedaron dentro de una navegación con nombre. Al avanzar, el foco fue al resumen de rango de la página nueva.
- A 375 px, la región «Tabla de resultados» recibió foco y `ArrowRight` desplazó 40 px una tabla de 496 px dentro de 322 px disponibles. El pago y su aviso de 503 se ejercitaron a ese ancho, con estados escritos y símbolos. Los mensajes de campo mantuvieron `aria-describedby` y los avisos globales indicados son regiones de estado.
- Los enlaces de PDF identificaron su acción, tipo de documento y número. En el caso de respuesta demorada se pudo abrir y descargar por teclado desde el panel.
- Se revisaron los JSON versionados de axe-core de la fase 4. Contienen 35 estados antes y después, con 6 estados afectados antes y 0 después. Queda un estado con comprobación incompleta. Para 8.2 y 8.3, la resolución aporta el resultado narrado de axe-core 4.14.1 a 1.024 y 375 px, incluida la corrección de las tablas desplazables. En esta fase no se volvió a ejecutar axe ni se hizo una evaluación con lector de pantalla, zoom al 200 % o móvil físico. [Axe antes](evidencias-accesibilidad/axe-antes.json) · [Axe después](evidencias-accesibilidad/axe-despues.json) · [Accesibilidad](accesibilidad-final.md) · [Revisión de las correcciones](resolucion-auditoria-codex.md)


## Hallazgos de la reauditoría

| Hallazgo y estado | Evidencia, ubicación e impacto | Corrección propuesta y aceptación |
| --- | --- | --- |
| **R-01 · P1 · No resuelto**. Una respuesta tardía de pago borra el pedido actual. | Con el nº 10 pagado realmente por 50,00 €, se demoró únicamente la entrega de su respuesta. En la misma pestaña se creó y verificó el nº 11, de 70,00 €. Al liberar la respuesta del nº 10, su resultado sustituyó la pasarela y el nº 11 desapareció de `sessionStorage`. Tras recargar, la vista volvió al carrito. API y MariaDB conservan el nº 11 pendiente. El guardado y la navegación incondicionales estaban presentes en el flujo anterior. [visitante.js](../vista/visitante.js#L274) | Asociar cada respuesta y error de pago a la referencia que originó el intento. Con un pedido más reciente activo, conservarlo y mantener su pasarela. Repetir con aceptación tardía y con 404/409 tardíos. Verificar que se puede pagar el pedido nuevo y que existe un solo pago aceptado por pedido. |
| **R-02 · P1 · Dependencia externa**. C1 en el controlador de la rama. | Una solicitud de Piscinas de 50,00 € se rechazó antes de pagar un pedido que contenía otra de Obras de 70,00 €. Detalle, pago simulado y factura mantuvieron 120,00 €. El controlador envía el total íntegro al modelo y el PDF incluye las solicitudes del pedido. [Pago](../controlador/controladores/pagoControlador.js#L29) · [Factura](../controlador/controladores/documentoControlador.js#L39) | Coordinar la integración de `f04b7d6` con Marcos. Verificar que detalle, conceptos mostrados, pago y factura son coherentes con 70,00 €. Si se rechazan todas las líneas, la UI debe representar ese estado y el servidor debe devolver 409 sin crear un pago. El diff remoto filtra el total, pero la vista actual lista todas las solicitudes y considera inesperado un total cero. La interacción conjunta queda por probar. |
| **R-03 · P2 · No resuelto**. «Ventas del mes» incorpora importes posteriores al mes. | En diciembre, un pago aceptado fechado el 1 de enero elevó la tarjeta en 987,65 €. La consulta solo envía `desde`. El defecto de límite superior ya existía antes del cambio de agregado. [Consulta del resumen](../vista/panel.js#L253) | Enviar el primer y último día del mismo mes con el calendario acordado para la demostración. Repetir con aceptados en ambos extremos y en los meses anterior y posterior, y comparar con SQL. |
| **R-04 · P2 · No resuelto**. El error demorado de un PDF escribe en otra sección. | Se inició el PDF de la cita, se abrió «Resumen» y se entregó un 404 al botón anterior. El aviso del documento se mostró en «Resumen». La validez de la solicitud se comprueba después de lanzar los errores de HTTP y contenido. El botón genérico trata esas excepciones como actuales. [PDF](../vista/panel.js#L138) · [Botón](../vista/panel.js#L8) · [Aviso del panel](../vista/admin.js#L36) | Ignorar la finalización de la petición obsoleta en éxito y error, incluidos errores de red y 401/403. Mantener el tratamiento del error activo. Repetir al cambiar de sección y al iniciar otro PDF, con éxito, 404, error de red y 401. |
| **R-05 · P3 · No resuelto**. Contacto rechaza espacios exteriores que admite el controlador. | Un teléfono internacional con espacios al inicio y un correo rodeado de espacios recibieron 201 en API y quedaron inválidos en Contacto. El `pattern` se aplica al valor crudo. El controlador recorta antes de validar. [Campo](../vista/index.html#L86) · [Comprobación de formulario](../vista/visitante.js#L22) · [Normalización del controlador](../controlador/validadores/comun.js#L11) | Alinear la validación del valor normalizado y mantener mensaje y foco. Repetir con pegado de teléfono y correo con espacios exteriores, formato nacional e internacional y un valor realmente inválido. |

No se detectó P0. R-01 bloquea el cierre de la compra. R-02 afecta a la integración que se presentará como final. Los P2 de la reauditoría tienen impacto acotado y no bloquean por sí mismos la entrega académica.

## Pruebas automáticas del controlador

Se ejecutó mediante Node 24.22.3 el mismo punto de entrada de `npm test`, `controlador/pruebas/todas.js`, sobre MariaDB aislada y con las cuatro baterías `api`, `cuentas`, `admin` y `hosting`. **347 comprobaciones, 0 fallos, código de salida 0**. El arnés confirmó el usuario limitado a `SELECT`, `INSERT`, `UPDATE` y `DELETE`. La referencia 343/347 con Node 22.20.0 procede de la auditoría anterior y se conserva como contexto de A-05. Las comprobaciones añadidas en el commit remoto quedan fuera de ese resultado. [Punto de entrada](../controlador/pruebas/todas.js) · [Resultados de referencia](auditoria-codex-final.md)

## Estado de los trece hallazgos originales

| ID | Prioridad | Estado | Responsable y efecto en la entrega |
| --- | --- | --- | --- |
| A-01 | P1 | Parcialmente resuelto | Juan. El 503 del detalle queda cubierto. R-01 impide el cierre del flujo. Coordinar C1 con Marcos. |
| A-02 | P2 | Parcialmente resuelto | Juan. Formatos habituales y foco cubiertos. R-05 tiene alcance menor. |
| A-03 | P2 | Parcialmente resuelto | Juan. Agregado y paginación verificados. Queda acotar el mes. |
| A-04 | P2 | Dependencia externa | Juan y cliente. Revisar texto y enlace de condiciones, política, datos y prueba de aceptación aplicable antes de reservas reales. |
| A-05 | P2 | Parcialmente resuelto | Marcos e Hiba. Versión de referencia probada, pendiente acordarla y declararla para un entorno reproducible. |
| A-06 | P2 | Dependencia externa | Marcos y José para el contrato y el modelo, Juan para la vista si se incorpora al alcance. La defensa puede mostrar el CRUD de obras y ofertas. |
| A-07 | P2 | Dependencia externa | Marcos. Asegurar la espera del aviso de rechazo en la prueba. La pasada dio verde y el riesgo asíncrono sigue documentado. Hiba y Marcos para verificar SMTP real. |
| A-08 | P2 | Parcialmente resuelto | Juan. Apertura, descarga, foco y acceso protegidos comprobados. R-04 queda abierto. |
| A-09 | P2 | Resuelto y verificado | Juan. La indicación de aceptación siguió la confirmación correspondiente. |
| A-10 | P3 | Mejora opcional aplazada | Juan. Fechas ISO legibles con el día correcto. |
| A-11 | P3 | Mejora opcional aplazada | Juan. El carrito sigue accesible al desplegar el menú. |
| A-12 | P3 | Mejora opcional aplazada | Marcos, José y cliente. La secuencia compartida es suficiente para justificantes académicos. Antes de usar documentos fiscales se deben acordar sus requisitos. |
| A-13 | P3 | Mejora opcional aplazada | Juan. La aplicación académica exige JavaScript. Sigue pendiente ofrecer una navegación básica funcional sin él. |

## Dependencias por persona y destino de la entrega

| Responsable | Pendiente |
| --- | --- |
| Juan | Resolver R-01 y comprobar con Marcos el efecto de C1 sobre el desglose. Ajustes acotados de periodo, contactos y avisos PDF. Recabar del cliente importes, identidad, condiciones y política. Ensayar los recorridos con Javi. |
| Marcos | Coordinar el commit de C1 y acordar qué líneas cuentan en el detalle y el pago. Fijar con el equipo la versión Node, revisar A-07 y la pasarela y correo reales cuando tengan datos. API de servicios si entra en alcance. |
| José | Apoyar la comprobación de las líneas e importes persistidos, preparar esquema y semillas autorizadas para el destino elegido y verificar persistencia y restauración con Hiba. Modelo de servicios si se acuerda su edición. |
| Hiba | Validar alojamiento, HTTPS, proxy y secretos, DML, persistencia de archivos y copias con José. Configurar el modo de demostración del alojamiento y verificar SMTP con Marcos. |
| Javi | Repetir compra y documentos con el equipo en XAMPP, comprobar teclado, móvil físico, ampliación y lector de pantalla para la defensa. |
| Cliente y equipo | Cliente confirma precios, datos, condiciones, proveedores e integraciones para uso real. Equipo y profesor confirman las cinco tareas de valor añadido que se puntúan. |

| Destino | Dictamen |
| --- | --- |
| Entrega académica | Se puede ensayar localmente con datos ficticios. El FrontEnd queda pendiente de R-01 y el conjunto final debe comprobar C1. A-04 a A-07 y A-10 a A-13 no añaden bloqueos de FrontEnd académico por sí mismos. |
| Publicación del código | Apta para revisión en GitHub. Para publicar la versión final, primero cerrar R-01 y validar con Marcos el cambio ya presente en `origin/main`. La divergencia es real aunque el alcance por archivos sea disjunto. |
| Despliegue de demostración | Local verificado en los recorridos indicados. El alojamiento requiere una prueba con su base, persistencia, HTTPS y configuración expresa de pasarela simulada, además de verificar la versión integrada. |
| Explotación comercial | Pendiente de las dependencias de empresa y condiciones, infraestructura, correo real, política validada, precios aprobados y cobro real. Los PDF y pagos verificados aquí proceden de una demostración. |

## Matriz académica actualizada

Se mantiene la ponderación de la revisión original y la selección provisional de cinco tareas de valor añadido. Los criterios ajenos al diff se apoyan en la auditoría anterior y en las comprobaciones pertinentes de esta fase. [Matriz de referencia](auditoria-codex-final.md#h--matriz-académica)

| Criterio | Evidencia y reserva | Puntos |
| --- | --- | ---: |
| MVC | Vista, controlador y modelo conservan sus responsabilidades. | 0 de 0 |
| Filtros de entrada y mensajes | Formatos comunes y recuperación tras 400 acreditados. Diferencia de normalización en Contacto. | 4,5–5 de 5 |
| Administrador | CRUD académico, históricos de varias páginas y documentos autenticados. R-03 y R-04 acotan la valoración. | 9–9,5 de 10 |
| Seguridad | Sesiones y roles de documentos contrastados también en API real. La verificación de la infraestructura sigue pendiente. | 4,5–5 de 5 |
| **AJAX y JSON** | Contratos verificados con datos reales de prueba y fallos controlados. | 5 de 5 |
| **Pago** | 503, rechazo, reintento, persistencia y factura comprobados. R-01 y C1 condicionan el cierre. | 3,5–4,5 de 5 |
| **Reserva de citas** | Confirmación y PDF reales en instancia aislada. Condiciones definitivas y SMTP dependen de terceros. | 4,5–5 de 5 |
| **Responsive** | A 375 px y en escritorio, pago, formulario, paginación y tabla desplazable comprobados. | 4,5–5 de 5 |
| **Accesibilidad** | Foco, nombres accesibles y uso por teclado. Pendientes las pruebas manuales complementarias. | 4,5–5 de 5 |
| PDF y correo | Reserva. PDF autenticado verificado. SMTP real pendiente. | Fuera de las cinco |
| Privacidad y cookies | Reserva. Datos y textos definitivos pendientes. | Fuera de las cinco |
| Multiidioma | Aplicación en castellano. | Fuera de las cinco |

**Estimación orientativa de 40–44 de 45 puntos técnicos**. Aumenta por el foco comprobado, el histórico completo y el PDF autenticado. La amplitud del intervalo recoge la coherencia del pago y la evidencia manual pendiente. Los otros 10 puntos de evaluación del cliente y la nota oficial quedan fuera de la estimación.

## Dictamen obligatorio

1. **¿Está cerrado A-01?** Parcialmente. El caso del 503 pasa. R-01 deja abierto el hallazgo en la concurrencia del flujo de pago.
2. **¿Están corregidos los cinco prioritarios?** Los cinco tienen correcciones funcionales. A-09 se cierra. A-01, A-02, A-03 y A-08 quedan parcialmente resueltos por los casos documentados.
3. **¿Existen P0 o P1 pendientes?** Ningún P0. Permanecen el P1 de pago tardío y la dependencia P1 de C1 en el controlador de esta rama. C1 cuenta ya con un cambio en el remoto.
4. **¿Hay P2 que bloqueen la entrega académica?** Ninguno de los P2 revisados bloquea por sí solo esa entrega.
5. **¿Pasan las 347 pruebas?** Sí. 347/347 con Node 24.22.3 en el commit auditado.
6. **¿Se conserva el trabajo de los compañeros?** Sí. Los cambios de la rama se limitan a vista e informes, y el commit nuevo de Marcos sigue disponible en `origin/main`.
7. **¿Está terminado el FrontEnd para la entrega académica?** Está listo para ensayo. Falta cerrar R-01 y verificar el recorrido del conjunto con la corrección de C1.
8. **¿Recomiendas publicar la rama en GitHub?** Como rama de revisión, sí. La publicación como entrega final queda condicionada al cierre de los P1 aplicables y a la comprobación del conjunto.
9. **¿Qué dependencias quedan?** Juan tiene la corrección de coherencia en vista y los ajustes descritos. Marcos coordina C1, Node y correo. José apoya modelo y persistencia. Hiba verifica infraestructura y configuración. Javi completa los ensayos manuales. Cliente y equipo acuerdan los datos y el alcance final.
10. **¿Cuál es la estimación académica?** 40–44/45 puntos técnicos bajo la rúbrica y la selección provisional indicadas.
