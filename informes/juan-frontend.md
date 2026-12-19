# Informe individual de Juan · Vista de MONFERGRA

## 23 de noviembre de 2026 · Primera demostración
Mi responsabilidad es preparar las pantallas de Visitante y Administración. Con ayuda de Codex, partí de la propuesta aprobada y de la maqueta de Piscinas para preparar el recorrido de solicitud de presupuesto en HTML, CSS y JavaScript. Se incluyeron los campos de contacto, localidad, descripción, fotos opcionales y aceptación de privacidad.

La vista muestra el error junto al campo y conserva los datos al corregirlo. Codex probó en Edge el envío vacío (seis avisos), el teléfono y el correo incorrectos (dos avisos), la corrección, la incorporación al carrito y la retirada de la solicitud. El carrito es local y se vacía al recargar. Queda por acordar con el equipo la validación definitiva y el envío al controlador.

También se preparó el menú lateral desplegable de Administración. El acceso y la gestión de solicitudes quedan pendientes. Se creó el repositorio del equipo y se guardaron las instrucciones de trabajo para Codex y Claude Code. Referencia de la primera versión en Git: 81a5618.

## 24 de noviembre de 2026 · Preparación del entorno
Se abrió este informe para registrar mi parte del proyecto. La revisión local encontró Node.js y npm. XAMPP no apareció en la ruta habitual ni entre los programas consultados. La vista actual se puede probar abriendo vista/index.html. Para comprobar la configuración común con mis compañeros falta recibir sus instrucciones de XAMPP.

Revisé las directrices de Marcos. Para probar la vista con datos necesito el backend en marcha. Para reproducir el entorno completo se propone XAMPP 8.2.x con MariaDB 10.4.32 y PHP 8.2, base monfergra en utf8mb4, tablas InnoDB, puerto 3306 y usuario monfergra_app limitado a esa base. Mi Node es v22.20.0. Falta confirmar la versión LTS común y recibir los dos scripts SQL de Jose y la plantilla de Marcos. Ajusté Git para admitir .env.ejemplo y seguir excluyendo .env.

## 24 de noviembre de 2026 · Inicio del visitante
Con ayuda de Codex trasladé la portada de la diapositiva 19 al navegador. Reutilicé las cuatro imágenes de la maqueta, el titular y las tarjetas de servicios. El botón principal lleva a elegir servicio y Piscinas continúa hasta su formulario. Las entradas de menú sin página propia apuntan a bloques de Inicio. Quedan pendientes las fichas completas, la encuesta, los datos de contacto y los destacados gestionados por Administración. En Edge se comprobó la carga de las cuatro imágenes, el recorrido Inicio → servicios → Piscinas → presupuesto y los seis avisos al enviar vacío.

## 24 de noviembre de 2026 — Solicitudes de los tres servicios
Con ayuda de Codex se ampliaron las tarjetas de Obras y Socorrismo y sus recorridos al carrito tomando como referencia las diapositivas 20–22, los datos ficticios y el validador de presupuestos. Cada servicio conserva su propio borrador. Socorrismo incluye dirección de la piscina, fechas, horario y observaciones opcionales. Se considera válido que inicio y fin coincidan. El importe queda pendiente de confirmación.
En una copia temporal de la vista se probó con Edge el envío vacío de los tres formularios, la corrección de un intervalo invertido, la incorporación de tres solicitudes y la retirada de una. JavaScript pasó la comprobación de sintaxis. Pendientes: galerías con trabajos identificados, conexión con el controlador y comprobación con base real.

## 24 de noviembre de 2026 — Administración y solicitudes
Con ayuda de Codex se conectó la vista admin.html con las rutas existentes de sesión, listado de pendientes y confirmación. Presupuesto solicita fecha y hora; socorrismo se confirma sin visita. El panel comunica los errores del controlador y permite actualizar el listado y cerrar sesión.
Una prueba en Edge con respuestas simuladas comprobó el acceso vacío, la entrada al panel, la fecha obligatoria, la retirada de ambas solicitudes tras la confirmación y el cierre de sesión. Se verificó la sintaxis del JavaScript. Queda probar con el controlador y MariaDB en el entorno del equipo. Para abrir el panel real, arrancar el controlador y acceder a /admin.html en su mismo servidor.

## 24 de noviembre de 2026 — Galerías de los servicios
Se añadieron con ayuda de Codex las galerías de Obras y Piscinas según las diapositivas 20 y 21. Se extrajeron las fotografías de las dos maquetas, incluida la repetida en Piscinas. El visitante puede volver al servicio o continuar al presupuesto correspondiente. Se verificaron los enlaces y la integridad de las doce imágenes mostradas. La prueba automática en Edge móvil no produjo un resultado concluyente. Faltan los títulos y años reales de los trabajos.

## Entrega de la vista de fase 1
Con ayuda de Codex se ampliaron las pantallas públicas, el carrito conectado, el pago de prueba y las herramientas de Administración. El contrato del controlador, las pruebas realizadas en Edge con datos ficticios y las integraciones pendientes se recogen en entrega-frontend-fase1.md. No se verificó el circuito completo con MariaDB ni se realizó ningún cobro.

## 7 de diciembre de 2026 — Conexión de la vista con la API
Con ayuda de Claude Code se corrigieron en `vista/` los puntos de la revisión del 2/12: contacto, encuesta, fotos, pedido, pago, carrito, panel de administración, galerías y accesibilidad. Se añadieron el menú lateral con submenús, el indicador de pasos y los contenidos en directo del inicio. Motivo: la vista y el servidor no estaban conectados en varios recorridos y faltaban elementos de la propuesta. Mi aportación fue encargar el trabajo y autorizar las pruebas; la programación y las comprobaciones las hizo la herramienta.

Comprobado en navegador con el controlador real y la base de datos sustituida por datos en memoria, en modo demostración y a 375 px. Sin comprobar con MariaDB ni solo con teclado. Pendientes y detalle en [informe-cambios-2026-12-07.md](informe-cambios-2026-12-07.md).

## 11 de diciembre de 2026 — Justificante con la factura real (fase 1)
Con ayuda de Claude Code, el botón «Descargar justificante» deja de imprimir la página y descarga el PDF que genera el servidor (`factura_url`); en modo demostración se conserva la impresión. Motivo: el justificante debía ser el documento auténtico del pedido. Mi aportación fue encargar y autorizar la fase; programación y pruebas, de la herramienta.

Comprobado en navegador con el controlador y MariaDB locales: pago rechazado, reintento, pago aceptado, descarga del PDF, factura de otro pedido (404) y 375 px; `npm test` igual que la referencia (4 fallos de entorno). Correo solo en modo archivo: SMTP y recepción sin probar. Pendientes: cuenta SMTP y datos de empresa (Hiba, Marcos, cliente). Detalle en [revision-final-09-12.md](revision-final-09-12.md).

## 11 de diciembre de 2026 — Panel del administrador completo (fase 2)
Con ayuda de Claude Code se completó el panel: rechazar y completar solicitudes (con confirmación y solo en los estados que permite el servidor), fotos adjuntas visibles, documento de confirmación y factura en PDF, listado de citas confirmadas y borrado de ofertas. Se quitó el aviso «falta una ruta en el servidor». El modo demostración imita las mismas reglas. Motivo: criterio «Administrador (CRUD y listado)» de la hoja de evaluación. Mi aportación fue encargar y autorizar la fase e iniciar la sesión de administrador; la programación y las pruebas las hizo la herramienta.

Comprobado en el navegador con el controlador y MariaDB locales y solo datos ficticios: confirmar, rechazar (doble clic real → una petición), completar, conflicto 409 con dos pestañas, cancelaciones, fotos (2 PNG de prueba y solicitud sin fotos), PDF de confirmación y factura válidos, facturas no disponibles (409), sin sesión (401), ofertas (alta, error de validación, edición, quitar, reactivar, borrado, borrado de una oferta usada → 409), filtros, 375 px y teclado. Se corrigió que el foco se perdía al pulsar un botón del panel. `npm test`: los 4 fallos de entorno conocidos y uno intermitente del correo de rechazo que no se repite (posible carrera en el controlador, hipótesis). Pendientes: API de edición de servicios e importes (Marcos), el fallo intermitente (Marcos) y ver la apertura del PDF en Edge normal. Detalle en [revision-final-09-12.md](revision-final-09-12.md), sección 15.

## 11 de diciembre de 2026 — Privacidad y cookies (fase 3)
Con ayuda de Claude Code se copió el borrador de Marcos a `vista/privacidad.html` (política de privacidad y de cookies), se enlazó desde las 4 casillas (en pestaña nueva, para no perder lo escrito), desde el pie y con una línea informativa en la encuesta y en la confirmación del pedido, y se añadió el aviso informativo de cookies (`vista/aviso-cookies.js`, cierre con «Entendido»). Motivo: las casillas pedían aceptar una política que no existía. Solo hay cookies técnicas, por eso no hay consentimiento ni botón de rechazar.

Comprobado en navegador con el servidor local y datos ficticios: enlaces, datos conservados al validar sin casilla, aviso (cierra, no reaparece al recargar), carrito con sesión, panel en demostración, 375 px sin desbordamiento (las tablas se desplazan dentro de su caja); `npm test`: 347 comprobaciones, 4 fallos conocidos de PDF. **Sin comprobar:** recorrido completo solo con teclado (solo se añadió el foco visible con CSS) y el modo demostración del visitante sin servidor.

Pendiente: datos del cliente (NIF, domicilio, correos, teléfono, proveedores, plazos) y revisión legal; la página sigue marcada como borrador académico. Las condiciones de la reserva siguen sin texto.

## 11 de diciembre de 2026 — Accesibilidad (fase 4)
Con ayuda de Claude Code se auditó la vista con axe-core 4.14.1 (35 pantallas y estados) y Lighthouse 13.8.0 (3 páginas), y con teclado real en Edge. Se corrigió: el contraste del indicador de pasos (`#767676` 4,35:1 → `#595959` 6,71:1, `estilo.css`), el borde de los campos (`#999` 2,85:1 → `#767676`, criterio 1.4.11), el foco inicial (al cargar ya no salta el enlace «Saltar al contenido», `vista.js`) y el foco al cerrar el aviso de cookies (`aviso-cookies.js`). Motivo: puntos de la hoja de evaluación y fallos reales encontrados.

Comprobado: axe pasa de 6 pantallas con fallos (15 elementos) a 0; Lighthouse 100 en carrito, privacidad y panel (demostración); sin desbordamiento a 640 y 375 px; `npm test` igual que la referencia (347 comprobaciones, 4 fallos conocidos). Detalle y evidencias en `informes/accesibilidad-final.md`.

Pendiente: lector de pantalla (Narrador o NVDA, instrucciones en el informe), panel con sesión real (fotos, PDF, error 409), WAVE y TAW sobre la web publicada, y accesibilidad interna de los PDF (Marcos).

## 11 de diciembre de 2026 — Accesibilidad del panel real (fase 4, complemento)
Con ayuda de Claude Code y con la sesión de administrador iniciada por el equipo se pasó axe (17 estados del panel real, sin violaciones) y se probaron a mano las fotos (texto alternativo), los nombres de los botones de documentos y ofertas, el anuncio del error 409 y el foco. Se corrigió que tras un error 404/409 el foco caía en `<body>`: ahora va a la zona de trabajo (`panel.js:160-163`). Comprobado con `npm test` igual que la referencia (347, 4 fallos conocidos) y axe sin regresiones en 35 estados.

Pendiente: lector de pantalla (instrucciones en `informes/accesibilidad-final.md`), zoom real al 200 % (a mano en Edge), WAVE/TAW sobre la web publicada. No se declara conformidad total con WCAG.

## 11 de diciembre de 2026 — Responsive y menú móvil (fase 5)
Con ayuda de Claude Code se midió la web en 7 resoluciones (320 a 1920 px, con tablet vertical y horizontal) y 28 estados por resolución, incluidos aviso de cookies, privacidad y panel en demostración. Confirmado: en móvil los 7 enlaces del menú ocupaban 177 px de cabecera y medían ~21 px de alto. Se añadió un menú plegable con botón «Menú» (teclado, Escape, `aria-expanded`, cierre al elegir sección, bien al redimensionar) y se ampliaron enlaces sueltos y casillas a 24 px mínimo. Cambios en `vista/index.html`, `vista.js` y `estilo.css`.

Comprobado en Edge con servidor y MariaDB locales y datos ficticios: 0 desbordes en 252 mediciones, menú probado con teclado y al redimensionar (21 comprobaciones), axe con 0 violaciones en los 35 estados y en el menú abierto y cerrado. Informe: `informes/responsive-final.md`.

Pendiente: zoom real al 200 %, lector de pantalla, prueba en móvil físico y panel con sesión real a anchos pequeños.

## 11 de diciembre de 2026 — Integración completa (fase 6)
Con ayuda de Claude Code se recorrieron de principio a fin Obras, Piscinas y Socorrismo con el servidor y MariaDB locales y datos ficticios: validaciones, fotos, carrito, pedido, pago rechazado y aceptado, factura PDF, panel (datos, fotos, cita, documento, completar y rechazar), correos `.eml` y base de datos. También casos alternativos (doble clic, 404/409, sesión caducada, documentos ajenos), contacto, encuesta, obras destacadas, ofertas, chat, históricos y el panel real a 375, 768 y 1366 px. Motivo: comprobar que todo funciona junto antes de la entrega. Mi aportación fue encargar y autorizar la fase; las pruebas y la corrección las hizo la herramienta.

Se corrigió en `vista/visitante.js` que, si la oferta cambiaba entre el carrito y el pedido, la pasarela mostrara la línea con el importe antiguo y el total con el nuevo: ahora usa los importes del pedido. Comprobado de nuevo en el navegador. `npm test`: 347 comprobaciones, los 4 fallos conocidos. La factura PDF se abre bien en Edge.

Pendiente: importes y datos de la empresa (cliente), SMTP y hosting con HTTPS (Hiba), API de servicios y PDF etiquetados (Marcos), lector de pantalla y zoom al 200 % (Javi y yo). Detalle, guía de hosting y checklists en [integracion-final.md](integracion-final.md).

## 11 de diciembre de 2026 — Corrección A-01 de la auditoría de Codex (fase 8.1)
Codex encontró que, si fallaba la consulta del pedido recién creado, la pasarela volvía a los importes del carrito: la línea a 45 € con la oferta ya retirada y el total a 50 €, también tras recargar. Con ayuda de Claude Code se confirmó la causa en `vista/visitante.js`: el fallo se convertía en «sin detalle», las líneas se rellenaban con el carrito y se emparejaban por posición. Ahora la pasarela solo usa el pedido guardado en la base, con el número de cada solicitud, sus importes, el total y el estado. Si la consulta falla, se muestran el número y el total confirmados con un aviso y el botón «Reintentar la consulta del pedido», y no se deja pagar. Si el importe confirmado no coincide con el del carrito, se avisa antes de pagar. Cambios en `vista/visitante.js`, `vista/index.html` y `vista/estilo.css`. No se ha tocado el controlador.

Comprobado con servidor y MariaDB locales y datos ficticios: pedido de una línea, de cuatro líneas con dos de Piscinas y contactos distintos, oferta retirada, error 503 en la consulta (con recarga y reintento), pago rechazado y reintentado, cambio del carrito desde otra pestaña, 404 por sesión caducada, respuestas inesperadas o tardías, dobles envíos y modo demostración. Las facturas PDF coinciden con lo mostrado. `npm test` con Node 24.22.3: 347/347. Mi aportación fue encargar y autorizar la corrección; el análisis, el código y las pruebas los hizo la herramienta. Detalle en [resolucion-auditoria-codex.md](resolucion-auditoria-codex.md).

Pendiente: A-09 y A-02 (fase 8.2) y el resto de hallazgos de la auditoría. Si Marcos añade la localidad al detalle del pedido, la pasarela podrá volver a mostrarla.

## 11 de diciembre de 2026 — Corrección A-02 y A-09 de la auditoría de Codex (fase 8.2)
Con ayuda de Claude Code, a petición mía. A-02: la vista contaba los espacios en el máximo de 15 del teléfono y rechazaba números internacionales válidos como `+123 456 789 012 345`; ahora usa la misma regla que el servidor (9 a 15 cifras, hasta 20 caracteres) en la validación, en los atributos del HTML y en el campo de contacto. Tras un error 400 del servidor, el foco pasa al primer campo inválido sin perder lo escrito. A-09: el indicador de pasos marcaba «✓ Pago» según la ruta aunque el pago se hubiera rechazado; ahora dice «Pago pendiente», «✗ Pago rechazado», «✓ Pago aceptado» (solo si el servidor lo confirma) o «? Pago sin confirmar» si falla la consulta del pedido. Archivos: `vista/vista.js`, `vista/index.html`, `vista/visitante.js`.

Comprobado con servidor y MariaDB locales y datos ficticios (el 503 se provocó con un proxy y la demostración se sirvió sin API): teléfonos válidos e inválidos iguales en vista y servidor, formulario vacío y envío real por teclado, error de campo del servidor (simulado en la página), pago pendiente, rechazado, reintento, recarga, aceptado, justificante, 503 y recuperación, modo demostración y móvil a 375 px; axe con 0 violaciones en 11 estados; `npm test` con Node 24.22.3: 347/347. Controlador sin tocar.

Pendiente: tras recargar con un rechazo previo el indicador dice «Pago pendiente» porque el servidor no informa del último intento (mejora opcional para Marcos). Sin lector de pantalla ni Edge normal. Siguen pendientes A-03 a A-08 y A-10 a A-13.

## 12 de diciembre de 2026 — Corrección A-03 y A-08 de la auditoría de Codex (fase 8.3)
Con ayuda de Claude Code, a petición mía. A-03: «Ventas del mes» solo sumaba los 200 primeros pagos del mes y el histórico de presupuestos filtraba por servicio después de recibir 200 filas, así que podían faltar ventas y presupuestos. Ahora la cifra es la suma que calcula el servidor y el histórico envía todos los filtros al servidor y se recorre por páginas de 50 con «Página anterior» y «Página siguiente». A-08: el PDF del panel podía no abrirse si el servidor tardaba, se descargaba solo y el aviso decía «Documento abierto». Ahora aparecen dos enlaces, «Abrir» y «Descargar», el aviso dice lo que ha pasado de verdad y el foco va al enlace cuando no se pudo abrir. También se arregló que tras «Filtrar» el foco se perdía y que en el móvil las tablas de los históricos no se podían desplazar con teclado. Archivos: `vista/panel.js`, `vista/admin.js`, `vista/demo-admin.js`. No se ha tocado el controlador.

Comprobado con una base MariaDB temporal (borrada al terminar) y datos ficticios: 271 pagos y 248 presupuestos; la base, la API y la pantalla dan lo mismo (3 322,50 € de ventas en diciembre; antes habría salido 2 899,75 €), filtros de servicio, estado y fechas, listas vacías, todas las páginas, errores, teclado, 375 px y demostración. El PDF, en Edge automatizado con un administrador de prueba: respuesta normal y lenta (6,5 s), ventanas bloqueadas, teclado, descarga, errores 401/404/409, respuesta que no es PDF, sin red, doble pulsación y cambio de sección, tanto en factura como en confirmación. axe: 0 violaciones. `npm test` con Node 24.22.3: 347/347. Mi aportación fue encargar y autorizar la fase; el análisis, el código y las pruebas los hizo la herramienta. Detalle en [resolucion-auditoria-codex.md](resolucion-auditoria-codex.md).

Pendiente: abrir una factura y un documento de confirmación a mano en mi Edge con el servidor normal antes de la defensa. Siguen pendientes A-04 a A-07 y A-10 a A-13 (fase 8.4).

## 12 de diciembre de 2026 — R-01 e integración de C1 de Marcos (fase 8.4A.1)
Con ayuda de Claude Code, a petición mía. Se fusionó en la rama `origin/main` con el commit de Marcos `f04b7d6` («C1 solucionado»: el pago y la factura ya no cuentan las solicitudes rechazadas). Sin conflictos; el controlador no se ha tocado.

R-01: si la respuesta de un pago llegaba tarde, cuando en la misma pestaña ya se había creado otro pedido, borraba ese pedido nuevo y llevaba al resultado del antiguo. Ahora cada respuesta, error y cierre del intento de pago se asocian al pedido que lo originó: si el pedido de la pestaña ya es otro, no se tocan su referencia, sus importes, sus botones ni su estado, y solo se avisa de cómo quedó el anterior, con su número. Integración con C1: la pasarela solo muestra y suma las solicitudes no rechazadas, comprueba que el total del servidor coincide con ellas y avisa de cuántas se rechazaron. Si están todas rechazadas, vuelve al carrito con el aviso «no hay nada que pagar»; si se rechazan con la pasarela abierta, muestra el motivo que da el servidor (409). Si el servidor cobra un importe distinto del mostrado, el resultado lo dice y, antes de reintentar, se vuelve a pedir el desglose. Archivo: `vista/visitante.js`.

Comprobado con el servidor, una copia temporal de la base local (borrada al terminar), un administrador de prueba, datos ficticios y el navegador integrado de Claude. R-01: respuestas tardías aceptadas, rechazadas, 409, 404 y de red; cierre de un intento antiguo con el pago nuevo en curso; respuestas fuera de orden; modo demostración. El pedido nuevo nunca cambió y en la base hay un solo pago aceptado por pedido. C1: con 50 € rechazados antes de abrir la pasarela, desglose, pago y factura de 70 €; todo rechazado, sin pago. Regresión de A-01 (45 € → 50 €, 503, recarga y pago): correcta. `npm test` con Node 24.22.3 sin parches: 351/351 (347 anteriores + 4 de Marcos). Mi aportación fue encargar y autorizar la fase; el análisis, el código y las pruebas los hizo la herramienta. Detalle en [resolucion-auditoria-codex.md](resolucion-auditoria-codex.md), sección 8.4A.1.

Pendiente (Marcos, C1 no cerrado): (a) si se rechaza una solicitud con la pasarela abierta, el visitante confirma 120 € y el servidor cobra 70 €; la vista solo puede avisar después, porque el pago no recibe el importe mostrado; (b) se puede rechazar una solicitud de un pedido ya pagado: el pago y la factura guardada siguen en 120 €, pero el pedido pasa a mostrar un total de 70 € y una factura regenerada pierde el concepto cobrado. En el caso fuera de orden, el aviso del pedido anterior queda en la pasarela, que ya no está a la vista.

## 12 de diciembre de 2026 — Validación de los importes del pedido (fase 8.4A.2)
Con ayuda de Claude Code, a petición mía. La verificación independiente encontró que, si el detalle del pedido llegaba sin un total válido, la pasarela mostraba «NaN €» y dejaba pagar. Se reprodujo antes de corregirlo. Ahora la vista solo enseña el desglose y deja pagar si todos los importes son válidos y suman exactamente el total; si no, conserva el número de pedido, avisa, permite reintentar y no envía ningún pago. Motivo: no cobrar nunca una cantidad que el visitante no ha podido ver. Archivo: `vista/visitante.js`.

Comprobado con una copia aislada del proyecto, una MariaDB temporal (borrada al terminar), datos ficticios y Edge automatizado: 16 casos de aceptación y las regresiones de 503, pago rechazado, respuesta tardía y demostración (48/48); axe sin violaciones en los estados de error; `npm test` con Node 24.22.3: 351/351. Mi aportación fue encargar la fase y autorizar la descarga de axe-core; el análisis, el código y las pruebas los hizo la herramienta. Detalle en [resolucion-auditoria-codex.md](resolucion-auditoria-codex.md), sección 8.4A.2.

Pendiente (Marcos, sin cambios): C1-a y C1-b.

## 12 de diciembre de 2026 — Pedidos gratuitos de 0,00 € (fase 8.4A.3)
Con ayuda de Claude Code, a petición mía. La verificación independiente encontró que, con una oferta del 100 %, el pedido quedaba en 0,00 €, el servidor lo admitía y la pasarela no dejaba terminarlo. Causa: la vista exigía que la suma fuera mayor que cero. Se ha quitado ese requisito; ahora un pedido gratuito se completa como cualquier otro (pago simulado de 0,00 € y justificante). Si todas las solicitudes están rechazadas no hay nada que pagar, y un detalle inválido o que no cuadre sigue bloqueado con reintento. Archivo: `vista/visitante.js`.

Comprobado con una copia aislada, una MariaDB temporal y datos ficticios, en Edge automatizado: 14 casos de aceptación y las regresiones A-01, R-01 y A-09 (51/51); `npm test` con Node 24.22.3: 351/351. Mi aportación fue encargar la fase y autorizar la descarga de Node; el análisis, el código y las pruebas los hizo la herramienta. Detalle y limitaciones en [resolucion-auditoria-codex.md](resolucion-auditoria-codex.md), sección 8.4A.3.

Pendiente (Marcos, sin cambios): C1-a y C1-b.

## 12 de diciembre de 2026 — Integración con el controlador del 12/12 (fase 9)
Con ayuda de Claude Code, a petición mía. Se guardó la verificación de Codex en un commit documental, se creó la rama de respaldo `respaldo-vista-pre-12-12` y se fusionó en local `origin/main` con el commit de Marcos `76c848c` («Parte de repaso 12/12»), sin conflictos y sin tocar el controlador. Motivo: el nuevo controlador trae reglas que la vista no respetaba. Se ha adaptado la vista:
- Pedidos de 0,00 €: el servidor ya no los cobra. La pasarela los muestra con su número y una explicación con enlace a Contacto, pero no deja pagar ni simula el pago, y no se pierde la referencia.
- Pagos con error 409: la pasarela vuelve a consultar el pedido en lugar de olvidarlo.
- Pedidos cancelados a los 7 días: aviso propio.
- Panel: las solicitudes de pedidos sin pagar se marcan «sin pagar» y solo se pueden rechazar.
- Fechas: la cita no admite horas pasadas ni más de un año vista, y lo mismo las fechas de socorrismo.
- Ofertas: el formulario impide descuentos que dejan la reserva en 0,00 €, también por redondeo, y señala las ofertas antiguas que ya lo hacen.
- Condiciones: la casilla se envía con su valor real.

Archivos: `vista/visitante.js`, `vista/panel.js`, `vista/vista.js`, `vista/demo.js` y `vista/demo-admin.js`.

Comprobado con el controlador fusionado, una MariaDB temporal (borrada al terminar) y datos ficticios, en el navegador integrado de Claude:
- Pedido gratuito: nunca se envía un pago, tampoco forzando los botones. En la base no hay pago ni justificante.
- Una línea de 50 € rechazada con la pasarela abierta da un 409 y la vista se queda en el pedido de 0,00 €.
- Pedido cancelado, pago normal y justificante PDF correctos.
- Contacto con privacidad y `condiciones: true` en el JSON.
- Límites de fecha iguales en la vista y en el servidor.
- Panel: solicitudes sin pagar, rechazo, ofertas, 401 y demostración. Errores 400 y 429 junto al campo, sin perder lo escrito.

`npm test` con Node 22.20.0: 464 comprobaciones. Fallan las 5 de PDF conocidas con Node 22 y, de forma intermitente, la nueva M15 de Marcos (2 de 3 ejecuciones). Mi aportación fue encargar y autorizar la fase; el análisis, el código y las pruebas los hizo la herramienta. Detalle y matriz de compatibilidad en [integracion-controlador-12-12.md](integracion-controlador-12-12.md).

Pendiente (Marcos): C1-a y C1-b siguen abiertas. Nuevo: el servidor acepta ofertas como un 99,99 % sobre importes pequeños, que dejan la reserva en 0,00 €. Las ofertas del 100 % anteriores siguen activas. M15 es intermitente. Pendiente de decidir con el cliente: aceptar o no las reservas gratuitas y el texto de las condiciones. Sin pasar: axe, lector de pantalla y 375 px de los nuevos avisos.

## 12 de diciembre de 2026 — Fase 9, comprobaciones pendientes
Con ayuda de Claude Code, a petición mía.

**Controlador con Node 24.** Autoricé descargar Node 24.22.3 oficial; su SHA-256 se comprobó con la lista de nodejs.org. Con él, la batería del controlador pasa **464/464**. Las 463 comprobaciones que salían con Node 22 se deben a que M15 aborta allí y sus dos comprobaciones se cuentan como una sola. Con Node 22, M15 falló 2 de 3 veces; con Node 24 pasa.

**Vista.** Autoricé descargar axe-core 4.14.1. Se probaron a 375 px:
- el aviso del pedido de 0,00 € y su enlace a Contacto con el teclado;
- el pedido cancelado y las fechas;
- en el panel: las solicitudes sin pagar, la cita y las ofertas;
- el 403 por origen, con la respuesta real del servidor inyectada;
- el 429 real.

axe no encontró violaciones.

**Corrección.** Tras un 403 o un 429 el foco se perdía. Ahora vuelve al botón (`vista/visitante.js` y `vista/vista.js`, commit `7808d43`).

Mi aportación fue encargar la fase y autorizar las descargas; las pruebas y el código los hizo la herramienta. Detalle en [integracion-controlador-12-12.md](integracion-controlador-12-12.md).

**Pendiente.**
- Marcos: C1-a, C1-b y C1-c (ofertas del 100 % y redondeo a cero), y M15 con Node 22. Las reproducciones están en el informe.
- Con el cliente: reservas gratuitas y texto de las condiciones.
- Lector de pantalla y zoom al 200 %.

## 14 de diciembre de 2026 — Pago con importe confirmado (controlador del 14/12, C1-a)
Con ayuda de Claude Code, a petición mía. He integrado `origin/main` en `vista-correcciones-finales`, incluido el commit de Marcos `130b3ee` («Revision 14/12»), sin conflictos y sin tocar el controlador. La rama no tenía cambios locales. Motivo: `POST /api/pagos` exige ahora `importe` (el total que el visitante ha visto) y, si el total ha cambiado, responde 409 con el nuevo `importe` sin registrar ningún pago.

Cambios en la vista:
- `vista/visitante.js`: los dos botones de pago simulado (aprobado y rechazado) envían `importe: pedido.total`.
- Ante un 409 con `importe` se muestra el mensaje del servidor tal cual y el nuevo total aparece enseguida. Después se vuelve a pedir el detalle del pedido, con las líneas rechazadas fuera y el aviso «MONFERGRA ha rechazado una solicitud…». La vista no reintenta sola: el pago con el total nuevo solo sale cuando el visitante vuelve a pulsar. El foco pasa al título de la pasarela para no perderse.
- Los demás 409 (pedido pagado, cancelado, todo rechazado o de 0,00 €) se tratan igual que antes.
- `vista/carrito-api.js`: el error de `recurso()` incluye el `importe` de la respuesta.
- Se ha quitado el aviso «el servidor ha registrado X y no los Y», porque el servidor ya no puede cobrar un importe distinto del confirmado.
- La comprobación del detalle de un pedido pagado cuenta las líneas con `cobrada: true`, igual que el `total` del servidor. Así, una línea rechazada después del pago no hace que la respuesta parezca inválida.
- Sigue igual: se envía `condiciones` con su valor real (solo se ha actualizado el comentario) y se mantiene el aviso de devolución del panel al rechazar una solicitud pagada (`vista/panel.js`).

Comprobado en el navegador integrado de Claude, con el controlador fusionado, XAMPP y la base local `monfergra` (datos ficticios):
- **Pago normal:** pedido 22 de 50 €. Un intento rechazado y otro aprobado: los dos `POST /api/pagos` dieron 201 y en la base constan los dos con 50,00 €. Se mostró el justificante.
- **120 € → 70 €:** pedido 24, con la solicitud 28 de 50 € y la 29 de 70 €.
  - Para tener una línea de 70 €, Socorrismo se puso a 70,00 € solo mientras se creaba el pedido y después se devolvió a 50,00 €.
  - Con la pasarela abierta mostrando 120,00 €, yo rechacé la solicitud 28 desde `admin.html`, en otro navegador.
  - Primera pulsación: el cuerpo del POST fue `{"pedido_id":24,"importe":"120.00","resultado":"aceptado"}` y el servidor respondió 409 «El importe del pedido ha cambiado: ahora es 70,00 €…». La pasarela mostró «Total a pagar: 70,00 €» con solo la solicitud 29.
  - Durante los 10 s siguientes no salió ningún otro POST, solo `GET /api/pedidos/24`.
  - Segunda pulsación: el cuerpo fue `{"pedido_id":24,"importe":"70.00","resultado":"aceptado"}` y el servidor dio 201. En la base hay un único pago del pedido 24: 70,00 €, aceptado.
- Queda un pedido de prueba sin pagar (el 23, de 100 €) de un primer intento en el que el precio de 70 € no llegó a aplicarse. Se cancelará solo a los 7 días.

No probado en esta fase: el botón «Simular pago rechazado» ante el 409 (usa la misma función y el mismo cuerpo), axe, lector de pantalla y 375 px del aviso nuevo.

Mi aportación fue encargar la fase y rechazar la solicitud desde el panel durante la prueba. El análisis, el código y el resto de pruebas los hizo la herramienta.

**Pendiente.**
- **Histórico de cliente / «Mi área» (fase 2):** en esta rama no hay pantallas de cliente ni un histórico donde aparezcan sus solicitudes, así que no se ha añadido «Rechazada · cobrada. La devolución se gestiona aparte» para `estado === 'rechazada' && cobrada === true`. Hay que añadirlo cuando se haga «Mi área» (`GET /api/mi/pedidos` ya trae `cobrada`).
- **Devoluciones:** siguen fuera de la web, con la pasarela real o a mano.

## 14 de diciembre de 2026 - Identidad de administrador y acceso de cliente

Juan pidió mostrar el correo de la cuenta en la esquina superior derecha del panel de administración y añadir el acceso de cliente en la portada. Codex implementó ambas cabeceras y conectó la pantalla «Mi área» con el acceso existente del controlador. La portada muestra «Iniciar sesión» o «Mi área» según la sesión. El cliente puede consultar su cuenta, sus pedidos y sus PDF, y cerrar la sesión.

El panel de administración toma el correo de la cuenta autenticada. En una base existente se aplica [actualizar_correo_admin.sql](../modelo/actualizar_correo_admin.sql) y se ejecuta el `UPDATE` del ejemplo con el usuario y el correo real de cada administrador. Hasta configurar ese dato, la cabecera oculta el correo. En la demostración se usa un correo ficticio. El acceso de cliente requiere el servidor de MONFERGRA.

En Edge y con MariaDB temporal se comprobaron las cabeceras a 320, 375 y 1280 px, la entrada por teclado, los errores de acceso, la recarga con sesión, el cierre y el correo de demostración. La API devolvió el correo solo al administrador de la cuenta. También se comprobó el acceso con el esquema anterior y la aplicación repetida de la migración.

La suite general reprodujo siete fallos de PDF que también se obtuvieron al ejecutarla sobre la revisión anterior.

## 16 de diciembre de 2026 — Devoluciones en el panel (controlador del 16/12)
Con ayuda de Claude Code, a partir de la respuesta del equipo del 16/12. He integrado `origin/main` (commit de Marcos `25a17a3`, avance rápido, sin conflictos). Motivo: el servidor ya permite anotar que una solicitud rechazada y cobrada se ha devuelto (`PATCH /api/admin/solicitudes/:id/devolver`) y faltaba el botón.

Cambios en la vista (`vista/panel.js`):
- El detalle de una solicitud rechazada, cobrada y sin `devuelta_en` muestra «Marcar como devuelta», con una confirmación que aclara que no mueve dinero, no avisa al cliente y no se puede deshacer.
- Una vez anotada se ve la fecha de la devolución y desaparece el botón.
- En los listados, el estado añade «por devolver» o «devuelta».

Comprobado en el navegador integrado, con el servidor real contra una copia temporal de la base local ya migrada a v2 (borrada al terminar):
- Solicitud 18: confirmación, mensaje «Devolución de la solicitud nº 18 anotada.», estado «rechazada · devuelta» y fecha en el detalle.
- Repetir la petición devuelve 409 «La solicitud ya consta como devuelta».
- Una rechazada sin cobrar no muestra el botón.

No probado: móvil, teclado, lector de pantalla. El panel de demostración no tiene solicitudes cobradas, así que allí no aparece el botón.

Mi aportación fue traer la respuesta del equipo. El análisis, el código y las pruebas los hizo la herramienta.

**Pendiente.**
- Base local migrada a v2 el 16/12 (copia de seguridad previa fuera del repositorio, `actualizar_09-12.sql`, `actualizar_14-12.sql` y `migrar_a_v2.sql`). Mismo número de pedidos, solicitudes, pagos y documentos. Las tablas `v1_*` se conservan hasta revisarla a mano. El pedido 2, de prueba, consta pagado sin ningún pago.
- Avisar a Marcos: los pedidos cancelados por impago conservan sus solicitudes en `pendiente` y por eso la limpieza de los 6 años no los borra.

## 18 de diciembre de 2026 — Registro, Mi área y correcciones para el despliegue

Por encargo de Marcos, el equipo de Marcos (Claude y ChatGPT) preparó esta entrega para el despliegue del fin de semana. Juan no realizó estos cambios. Claude preparó el encargo y ChatGPT implementó la vista y las comprobaciones locales.

Cambios en la vista:
- «Crear cuenta» junto al acceso, validación por campo, confirmación de contraseña y privacidad. El alta correcta abre «Mi área». Los errores conservan los datos y permiten consultar una sesión ya abierta.
- «Mis solicitudes» consulta todas las páginas y muestra servicio, tipo, estado, fechas, cita y devolución. Cada pedido muestra el total que devuelve el servidor.
- A-10, A-11 y A-13. El carrito presenta las fechas en día/mes/año y el contador queda visible con el menú móvil cerrado. Sin JavaScript se explican los servicios y cómo acceder a Contacto.
- R-03, R-04 y R-05 seguían abiertos. Se acotaron las ventas al mes de Madrid, se descartaron respuestas y errores de PDF obsoletos y se ajustó Contacto para aceptar espacios exteriores.

Comprobado sin navegador ni base de datos:
- Sintaxis de los cinco JavaScript modificados o añadidos. Revisión de identificadores, etiquetas y referencias de accesibilidad en ambas páginas.
- Con datos simulados en Node, validación y envío del registro, errores 400, 409 y 429, alta 201 y entrada al área. También formatos de contacto, fechas, cita, devoluciones, paginación, límites de mes y errores de PDF al cambiar de sección o pedir otro documento.

Comprobado por Claude en el navegador integrado, con el servidor real y una base temporal con datos ficticios (borrada al terminar):
- Alta vacía: aviso junto a cada campo y foco en el primero. Alta por teclado con un teléfono de 7 cifras: aviso en el teléfono y datos conservados. Con el teléfono vacío, `POST /api/auth/registro` 201 y entrada directa en «Mi área».
- Pedido de dos solicitudes pagado en simulación. El panel confirmó la visita y rechazó la reserva cobrada. «Mi área» mostró el total, la cita, las fechas en dd/mm/aaaa, los dos PDF y «Rechazada · cobrada. La devolución se gestiona aparte».
- A 375 px y solo con teclado, «Marcar como devuelta» en el panel: confirmación con el importe, aviso «Devolución de la solicitud nº 4 anotada.» y estado «rechazada · devuelta». La tabla se desplaza dentro de su caja y la página no se sale. Después «Mi área» mostró «Rechazada · importe devuelto el 18/12/2026».
- A 375 px, «Carrito (1)» visible con el menú cerrado. Se abrió con Intro, mostró 01/07/2027 y 15/07/2027 y al quitar la línea los dos contadores pasaron a 0. El menú se abre con Intro y se cierra con Escape, con el foco de vuelta al botón.
- Contacto con «  +34 600 123 456  »: 201 y guardado sin espacios exteriores.
- Sin JavaScript (marco sin permiso de scripts): aviso con servicios, Contacto y privacidad. Menú oculto y ningún enlace visible a secciones ocultas.
- «Ventas del mes» pide `desde=2026-12-01&hasta=2026-12-31`. Un pago del 1/1 no cuenta y uno del 31/12 a las 23:30 sí.
- Un error tardío de PDF no aparece si se ha cambiado de sección. Sin cambiar, sí se muestra.

**Pendiente.**
- Lector de pantalla, zoom al 200 % y móvil físico.
- Juan y el cliente deben confirmar los datos de contacto y completar los textos legales. No se añadieron datos ni condiciones provisionales.

## 18 de diciembre de 2026 — Web pública en español e inglés

Por encargo de Marcos, el equipo de Marcos (Claude y ChatGPT) preparó la versión en inglés. El equipo la había marcado como «ESTA» en la hoja de evaluación final, pero faltaba. Juan no realizó estos cambios. Claude preparó el encargo y revisó el resultado en el navegador. ChatGPT implementó la vista y un comprobador de traducciones (fuera del repositorio).

Cambios en la vista:
- `vista/idioma.js` (nuevo). Contiene un glosario y un diccionario cuya clave es el texto en español. Traduce el texto de la página, las etiquetas y los atributos accesibles (`aria-label`, `title`, `alt`, `placeholder`), además de los mensajes del servidor. También pone `lang` en la página y, en inglés, escribe los euros con formato británico.
- Botones «Español» y «English» en la cabecera de `index.html`, `cliente.html` y `privacidad.html`, con `aria-pressed`. Al pulsar uno se recarga la página y se guarda la cookie técnica `idioma` durante un año. Mientras no se elige, la web sale en español y no se crea la cookie.
- `vista.js`, `carrito-api.js`, `visitante.js`, `cliente.js` y `demo.js` pasan sus mensajes por la traducción. Los textos de la empresa y de los clientes (obras, ofertas y opiniones) se quedan en español con `lang="es"`.
- Si se cambia de idioma en el resultado de un pago, la página vuelve a pedir el pago con GET y no lo repite.
- `privacidad.html`: nueva fila para la cookie `idioma` y explicación de por qué no necesita consentimiento.

Comprobado por ChatGPT sin navegador: el comprobador de traducciones (3 páginas, 8 scripts, 400 textos, 0 fallos) y `node --check`. Con datos simulados en Node revisó la cookie, los huecos de los textos, los importes y la recuperación del pago.

Comprobado por Claude en el navegador integrado, con el servidor real y una base temporal con datos ficticios (borrada al terminar):
- Sin cookie, la web sale en español. Al elegir «English» con el teclado se conserva la sección y la página pasa a `lang="en"`, con el título y el menú traducidos y sin textos sueltos en español.
- Piscinas: los errores salen en inglés junto a cada campo. El carrito muestra «Amount: €45.00 (offer applied)» y el servidor sigue recibiendo el nombre del servicio en español.
- Confirmación, pasarela y pago rechazado y aceptado en inglés. Al cambiar de idioma en el resultado solo se pide `GET /api/pagos/:id`, y el justificante se descarga en PDF (en español).
- Área de cliente: errores de registro en inglés y «Order no. 4 · Paid · Total €45.00». Los enlaces a los PDF llevan `hreflang="es"`.
- Política de privacidad en inglés con la fila de la cookie. A 320 px no hay desplazamiento lateral y el menú se abre con Intro y se cierra con Escape.
- Encuesta, contacto y socorrismo muestran sus errores en inglés. En los recorridos normales no aparece ningún aviso «Sin traducción».

**Pendiente.**
- Por decisión de alcance, el panel, los PDF y los correos siguen en español. Tampoco se traducen los mensajes del servidor que solo ve el administrador.
- Juan y el cliente deben revisar las traducciones y decidir si la política en inglés indica qué versión prevalece.
- Falta probar con lector de pantalla, con zoom al 200 % y en un móvil físico.

## 18 de diciembre de 2026 — Servicios e importes de reserva en el panel

Por encargo de Marcos, el equipo de Marcos (Claude y ChatGPT) añadió esta sección. Juan no realizó estos cambios. Claude preparó el encargo, revisó el código y corrigió el caso de las ofertas en el controlador. ChatGPT implementó la sección. Motivo: la hoja de evaluación pide que el administrador modifique elementos, y los importes de reserva solo se podían cambiar en la base.

Cambios en la vista:
- `admin.html`: nueva entrada «Servicios» en el menú Contenidos.
- `panel.js`: tabla con el servicio, el tipo, el importe de reserva y las ofertas activas. «Cambiar importe» abre un formulario con el valor ya seleccionado. Los errores salen junto al campo y, al guardar o cancelar, el foco vuelve al botón de la fila.
- `demo-admin.js`: las dos rutas en la demostración. Claude cambió el importe ficticio de 0 a 50 € para que la demostración cumpla la misma regla que el servidor: una reserva no puede salir gratis.
- `visitante.js` e `idioma.js`: cuando el total cambia entre el carrito y la pasarela, el aviso ahora nombra los precios además de las ofertas, en los dos idiomas.

Comprobado por Claude en el navegador integrado, con el servidor real y la misma base temporal:
- Con un importe de 0 aparece «Escribe un importe entre 0,01 y 999999,99 € con dos decimales como máximo.» junto al campo. Con 60,50 se guarda, sale «Importe de «Piscinas» actualizado: 60,50 €.» y el foco vuelve al botón.
- Con una oferta de 40 € quitada y el importe bajado a 30 €, «Reactivar» responde 409. El panel muestra «Con el importe actual del servicio, esta oferta dejaría la reserva gratis. Cambia el descuento antes de reactivarla.»
- En la demostración se rechaza una oferta de 50 € sobre una reserva de 50 €. Con una de 40 €, bajar el importe a 40 da un error que nombra la oferta, y 40,01 se guarda. A 375 px la tabla se desplaza dentro de su caja, la página no se sale de la pantalla y «Cancelar» devuelve el foco.
- Un visitante tenía Piscinas en el carrito a 54,45 € y el administrador subió el importe a 70 €. La pasarela mostró «Total a pagar: 63,00 €» con el aviso, en español y en inglés. El pago simulado fue de 63,00 € y la base guardó 70,00 − 7,00 = 63,00.

**Pendiente.**
- Juan y el cliente deben fijar los importes reales, que ya se pueden cambiar desde el panel.
- Falta probar con lector de pantalla y en un móvil físico.

## 18 de diciembre de 2026 — Mi área como en los mockups

Por encargo de Marcos, Claude leyó los mockups de la página Cliente de Figma, preparó el encargo y revisa el resultado. ChatGPT implementó los cambios. Juan no realizó estos cambios.

**Motivo.** Organizar la cuenta según los recorridos del diseño. El cliente puede consultar citas y presupuestos, buscar documentos, comunicar incidencias y mantener sus datos sin salir de Mi área.

**Cambios en la vista.**

- `cliente.html` y `cliente.js` incorporan la cabecera de cuenta, las cuatro tarjetas, las migas y la navegación por anclas. Los presupuestos incluyen visitas y socorrismo, con histórico de diez en diez. Las citas enlazan a su PDF y los justificantes se encuentran en Documentos.
- Incidencias usa la conversación interna y la actualización manual. Mis datos permite editar el perfil y cambiar la contraseña. El correo sigue siendo el usuario de acceso y se muestra en solo lectura.
- `estilo.css` adapta las tablas, las tarjetas, los estados y los formularios al móvil. `idioma.js` incluye los textos en inglés. La API incorpora filtros de servicio y fechas y los nombres de los servicios en los documentos.

**Comprobaciones de ChatGPT.**

- Pasaron `node --check` en los ocho JavaScript modificados y el comprobador de traducciones (468 textos únicos y 0 fallos).
- En copias temporales en Edge a 375 px, con respuestas simuladas en español e inglés, se comprobaron las seis secciones, el foco, el ancla desconocida, la paginación, las fechas invertidas, el enlace PDF, el filtro de documentos, el chat con 429 y reenvío, la edición del nombre, las contraseñas distintas, el error de contraseña actual, el envío correcto y la salida. Se corrigió el desbordamiento de los números ocultos de los PDF y se repitió el recorrido sin desbordamiento de página.
- Con una conexión simulada se comprobaron la validación de filtros, los parámetros de las consultas y la agrupación de servicios.

### Arreglos tras la prueba real

Claude detectó estos cinco problemas. ChatGPT los corrigió por encargo de Marcos. Juan no realizó estos cambios.

- **Foco.** Al reactivar los botones de consulta y envío se recupera el foco perdido durante la espera, sin apartarlo de un campo con error ni devolverlo a una sección oculta.
- **Incidencias.** Una zona de estado anuncia el envío o cuántas respuestas nuevas hay al actualizar. Así se sabe que la consulta terminó sin que el lector de pantalla vuelva a leer toda la conversación.
- **Errores.** Cada aviso general se muestra en una sola zona. Si el mismo error ya está junto al campo, se evita repetirlo.
- **Saltar al contenido.** El primer enlace de la página lleva al título visible sin cambiar el ancla, para evitar recorrer toda la cabecera con el teclado.
- **Pagos pendientes.** Presupuestos e Histórico ofrecen un enlace por pedido pendiente de las filas visibles. Al abrirlo, la web recupera el pedido por su número aunque se haya creado en otra pestaña. Si ya está guardado ese pedido, conserva el desglose.

### Comprobaciones de Claude

El 18/12, en un servidor local de pruebas (puerto 3222) con una base temporal, en español e inglés y con el teclado:

- Pasaron `node --check`, `git diff --check` y el comprobador de traducciones (474 textos, 0 fallos).
- **Foco.** Tras «Ver respuestas nuevas», «Guardar cambios» y «Cambiar contraseña», el foco vuelve al botón. Con un error va al campo que falla y, tras enviar al chat, al cuadro de texto.
- **Incidencias.** Al entrar no se anuncia nada. Con 0, 1 y 2 respuestas nuevas el aviso dice «No new replies.», «1 new reply.» y «2 new replies.» en inglés, y «No hay respuestas nuevas.» en español. Al enviar sale «Message sent.» y el cuadro se vacía. Si se envía vacío, el error sale solo junto al campo.
- **Errores.** Con la contraseña actual mal, el aviso general («Invalid details.») sale una sola vez, en el formulario, y el error concreto junto al campo. Lo escrito se conserva.
- **Saltar al contenido.** Aparece al recibir el foco y lleva al título de la sección visible (Mi área e Incidencias) sin cambiar la dirección.
- **Pagos pendientes.** Con dos pedidos sin pagar creados en otras sesiones, Presupuestos e Histórico muestran «You have 2 unpaid orders.» y un enlace por pedido. El enlace abre la pasarela con el desglose y deja la dirección en `index.html#pago`. Un `?pagar=abc` se quita sin tocar el pedido guardado. El pedido de otra persona muestra «We could not find order no. 11…» y no se puede pagar. Tras un pago simulado, el aviso pasa a «Tienes un pedido sin pagar.» y el justificante aparece en Documentos.
- A 375 px no se desborda nada. En la consola solo aparecen los dos errores provocados a propósito (400 y 404).
- **Retoque de Claude.** `cliente.js` pone a cero el recuento de respuestas al vaciar el área. Así, otra cuenta que entre en la misma pestaña no hereda el número de la anterior.

**Pendiente.** Probar con un lector de pantalla real y en un móvil físico. Confirmar con Juan si quiere facilitar WhatsApp y teléfono de urgencias.

## 18 de diciembre de 2026 — Persona de contacto en Mis datos

Marcos decidió incorporar este campo del mockup para que una comunidad pueda indicar quién la representa. ChatGPT programó los cambios por encargo de Claude. Juan no realizó estos cambios.

**Trabajo realizado.** En Mis datos, Persona de contacto aparece después del nombre de la comunidad o cliente. Es opcional y admite hasta 100 caracteres. Solo la propia cuenta puede consultarlo o editarlo. Guardar recorta los espacios exteriores, vaciar el campo borra el valor y Cancelar repone el último dato guardado. Se actualizaron el perfil de la API, el modelo, la fila de privacidad y los textos en inglés. La rejilla existente admite los seis campos sin cambiar los estilos.

**Comprobaciones de ChatGPT.** Pasaron `node --check` en los nueve JavaScript modificados y el comprobador de traducciones con 475 textos y 0 fallos. En memoria se comprobó el orden de los campos, el límite de longitud, el recorte, la reposición del perfil y el error del servidor junto al campo con el foco y el texto conservado. Se regeneraron los SQL de migración y hosting y el modelo de Workbench, que pasó la comprobación del generador con 169 columnas.

### Comprobaciones de Claude

Claude revisó todos los cambios de ChatGPT antes de probarlos. Solo retocó el estilo de dos líneas de `servidor.js`. El 18/12 lo probó en un servidor local de pruebas (puerto 3222) con una base temporal y un cliente ficticio, en español e inglés y con el teclado:

- **Guardar.** Con «  María Pérez  » se guarda «María Pérez», sin los espacios, y sale «Datos actualizados.». El dato sigue ahí al volver a cargar la página.
- **Cancelar.** Tras cambiar el campo sin guardar, Cancelar vuelve a Mi área y repone el dato guardado. Si había un aviso de error, también lo quita.
- **Vaciar.** Al borrar el campo y guardar, la API devuelve `null`.
- **Límite.** El campo no deja escribir más de 100 caracteres. Si se fuerzan 101, sale «Máximo 100 caracteres.» («Maximum 100 characters.» en inglés) junto al campo, el foco va a él, lo escrito se conserva y no se envía nada. Al corregirlo y pulsar Intro, se guarda.
- **Inglés y privacidad.** La etiqueta es «Contact person (optional)». En privacidad, la fila de la cuenta de cliente nombra la persona de contacto en los dos idiomas.
- **Teclado.** El tabulador recorre Nombre, Persona de contacto, CIF / NIF, Teléfono, Dirección y Correo, el mismo orden que en el mockup.
- A 375 px los campos van en una sola columna y no se desborda nada. Durante esta prueba, la consola solo mostró el 401 esperado al abrir la página sin sesión.

La actualización de la base, las pruebas automáticas y las mutaciones están en el informe de Marcos.

**Pendiente.** Probar con un lector de pantalla real y en un móvil físico. Abrir el modelo en Workbench. Que Juan revise la fila de privacidad de la cuenta de cliente: no nombra el NIF ni la dirección, que el perfil también guarda.

## 19 de diciembre de 2026 — Fila de privacidad de la cuenta de cliente

Revisé lo que Marcos dejó pendiente para mí. Con ayuda de Claude, la fila «Usas el chat o tu cuenta de cliente» de `privacidad.html` nombra ahora el CIF / NIF y la dirección, que el perfil también guarda. Se actualizó su traducción en `idioma.js` y `node --check` pasa.

**Pendiente de decidir con el equipo y el cliente.** Datos de contacto y textos legales (marcados en la política), importes reales, WhatsApp y teléfono de urgencias, qué versión de la política prevalece y la revisión de las traducciones al inglés.

## 19 de diciembre de 2026 — Revisión de traducciones, zoom y móvil

Revisé con Claude los puntos pendientes del 18/12, salvo el despliegue.

**Trabajo realizado.**
- Se leyeron las 607 entradas de `idioma.js`. Respetan el glosario y no hay errores de sentido. Solo se unificó el apóstrofo tipográfico en «contact person’s».
- Los datos de la empresa, los textos legales, los importes reales, WhatsApp y el teléfono de urgencias siguen pendientes del cliente. No se añadieron datos provisionales.

**Comprobado por Claude en el navegador integrado**, con la vista servida en local y el modo de demostración (sin base de datos):
- A 640 px de ancho, equivalente al zoom del 200 % en una pantalla de 1280 px, `index.html`, Piscinas, `cliente.html`, `privacidad.html` y `admin.html?demo=1` no se desbordan en español ni en inglés.
- En inglés, Contacto y la encuesta muestran sus errores traducidos junto a cada campo, y la consola no avisa de textos sin traducción.
- A 375 px el menú se abre, se cierra con Escape y devuelve el foco al botón. El carrito sigue visible y la página no se desborda.

**Pendiente.** Lector de pantalla real, un móvil físico y decidir si la política en inglés indica que prevalece la versión en español.
