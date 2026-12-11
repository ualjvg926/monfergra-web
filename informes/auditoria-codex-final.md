# MONFERGRA · Auditoría técnica independiente

Equipo 10 · Tecnologías Web · 11 de diciembre de 2026  
Entrega prevista el 14 de diciembre · Rama `vista-correcciones-finales` · HEAD `5956dc4`

**Resultado.** 13 hallazgos, con **0 P0, 1 P1, 8 P2 y 4 P3**. El P1 afecta a los importes de línea que se muestran en pago cuando falla la lectura del pedido recién creado. El servidor conserva el total correcto. En el recorrido normal, la corrección de Claude sí actualiza los importes de un pedido de cuatro líneas con dos solicitudes del mismo servicio.

La rama está al día con la base del equipo. Las pruebas del controlador pasan **347/347 con Node 24.22.3**. Se puede ensayar la defensa con datos ficticios. El P1 debe cerrarse antes de dar por buena la entrega y publicar la rama como versión final. La explotación comercial requiere, además, condiciones de reserva, política validada, precios aprobados, alojamiento e integraciones reales.

La referencia de evaluación es el PDF «Revisión de la hoja de evaluación», Marcos, 09/12/2026, pp. 1–4, y la matriz del equipo. El PDF recoge la revisión de Marcos. El enunciado íntegro y la lista de seguridad utilizada en clase siguen sin estar disponibles. [Revisión del 09/12](../../revision_hoja_evaluacion_09-12.pdf).

## A · Git y alcance

- Rama inicial `vista-correcciones-finales`, HEAD `5956dc4`, árbol limpio, sin upstream propio. El primer fetch falló en el entorno restringido. GitHub confirmó el commit por el conector y el reintento autorizado de `git fetch origin --prune` terminó correctamente. `origin/main` en `06159a9` y `origin/vista-conexion-api` en `5c4fcbb`, ambos antecesores de HEAD. **7 commits por delante y 0 por detrás**. `HEAD..origin/main` vacío. Las referencias consultadas no mostraron cambios posteriores de los compañeros. [Main comprobado](https://github.com/ualjvg926/monfergra-web/commit/06159a92fe345c20ec85e84744ffe440bc62bb92).
- Se cotejaron los siete commits, `644ea85` (justificante), `81eeeec` (panel), `acf694e` (privacidad), `468eebb` y `61131e4` (accesibilidad), `d112306` (responsive) y `5956dc4` (integración e importes). El diff acumulado muestra **19 archivos, 1.807 inserciones y 46 eliminaciones**, solo en `vista/` e `informes/`. `git diff --check` quedó limpio. Se conserva el trabajo en controlador, modelo y Sistemas.
- Las incorporaciones incluyen dos resultados JSON de axe y cuatro capturas de visitante o panel demo. No hay `.env`, PDF generados, `.eml`, fotos adjuntas a solicitudes ni `node_modules` versionados en HEAD. Se verificaron las reglas de exclusión. Hiba y Marcos documentan una clave local de prueba en una semilla retirada del árbol activo por `0ce26bd`. Confirmar que no se reutilice y rotarla si está activa. El alcance no incluyó un escaneo exhaustivo de valores en el historial.

## B–E · Contraste del código y de las fases

- **MVC y validación.** La vista usa HTML/CSS/JS nativos y consume la API con JSON o multipart. Los modelos ejecutan las consultas y el controlador decide permisos, estados, importes y documentos. La vista filtra algunos listados, suma montos para presentación y depende de nombres literales del catálogo. Los formularios de solicitud asocian errores a obligatorios, correo, teléfono, fechas, privacidad y fotos. Conservan los datos en caso de error. Se verifican tipo declarado, cantidad y tamaño de fotos en la vista, y firma y límites en el servidor. Si falla la subida, la vista intenta retirar la línea recién creada. El primer error local recibe el foco y queda una diferencia para errores de la API. [Vista](../vista/vista.js) · [Carrito](../vista/carrito-api.js) · [Validadores](../controlador/validadores/comun.js).
- **Administrador.** CRUD de obras y ofertas. Solicitudes con contactos propios, búsqueda, filtros, fotos, documentos, confirmación/rechazo de pendientes y finalización de confirmadas. La confirmación de Obras/Piscinas exige fecha y hora y la de Socorrismo usa las fechas ya solicitadas. Contactos, encuestas, chat e históricos tienen operaciones específicas. Botones desactivados durante las peticiones, bloqueo por detalle y verificación de estado en el servidor. 401/403 devuelven al acceso. Los 404/409 de transición recargan el listado y enfocan la zona de trabajo. El borrado de ofertas exige confirmación y el servidor impide quitar del historial las ya utilizadas. La demo simula las transiciones y declara la ausencia de PDF reales. [Panel](../vista/panel.js) · [Rutas](../controlador/rutas/admin.js).
- **Pago y documentos.** El servidor recalcula ofertas y persiste importes. La transacción bloquea el pedido y comprueba su estado antes del cobro. El botón del visitante usa `factura_url` con patrón de ruta propia, misma sesión, comprobaciones HTTP/MIME, bloqueo de pulsaciones mientras espera y liberación de Blob a los 60 s. En demo imprime el justificante de prueba. El servidor protege el documento por sesión o cuenta y el panel por rol. La prueba independiente del botón verifica también la firma del archivo descargado. [Vista de pago](../vista/visitante.js) · [Modelo de pago](../controlador/modelos/pagoModelo.js) · [Documentos](../controlador/controladores/documentoControlador.js).
- **Privacidad y cookies.** Cuatro casillas enlazan la política en otra pestaña, y encuesta, facturación y pie también informan. Cerrar el aviso guarda la decisión en localStorage y enfoca el título. La política inventaría `connect.sid`, `monfergra-pedido`, `monfergra-demo-*` y `monfergra-aviso-cookies`. La pestaña mantiene el resumen del pedido, que puede incluir localidad o dirección de piscina, y merece minimización. La vista revisada no incorpora analítica ni publicidad. La página identifica claramente el borrador y los datos pendientes. [Política](../vista/privacidad.html) · [Aviso](../vista/aviso-cookies.js).
- **Accesibilidad.** Los JSON versionados contienen 35 estados antes y después, con violaciones en 6 antes y en 0 después. Queda una comprobación incompleta de axe sobre el enlace de salto en el acceso al panel. Se recalculó **6,71:1** para #595959 sobre #fafafa. Se comprobó primer Tab, foco en el título al cambiar de sección y al cerrar el aviso, y foco en errores locales. En código se revisaron semántica, ARIA, estados y retorno tras 404/409. Los **17 estados autenticados sin violaciones** y los **3 Lighthouse de 100/100** (carrito, privacidad y panel demo) constan en informes. No se repitieron todas las baterías y los 17 resultados no tienen JSON versionado propio. Quedan lector de pantalla, zoom real al 200 %, dispositivo físico y PDF sin etiquetar. La conformidad integral con WCAG 2.2 AA sigue sin acreditarse. [Informe](accesibilidad-final.md) · [Axe posterior](evidencias-accesibilidad/axe-despues.json).
- **Responsive.** Las 252 mediciones de Claude equivalen a 28 estados × 9 pasadas con siete tamaños únicos y dos orientaciones repetidas. Las 45 adicionales equivalen a 15 estados del panel autenticado × 3 anchos. Los informes declaran cero desbordes de página. Se comprobó el punto de corte entre 832 y 833 px, `aria-controls`, `aria-expanded`, Escape con vuelta del foco, ocultación de enlaces, cierre al escoger sección y enlaces móviles de 48 px. Las tablas se desplazan en su propio contenedor. Los enlaces fotográficos de 17 px registrados en fase 6 disponen del espaciado que indica su informe. [Responsive](responsive-final.md) · [Integración](integracion-final.md).


### Seguridad local y de hosting

| Control | Evidencia y alcance |
| --- | --- |
| Identidad y sesión | bcrypt, error de acceso genérico, regeneración de sesión, límite de intentos y frenos contra abuso. Sesiones en MariaDB, HttpOnly, SameSite=Lax y secreto de longitud mínima en producción. Secure requiere HTTPS y detección correcta del proxy. |
| Acceso y archivos | Guardia por rol, 401 sin sesión, 403 para rol incorrecto y 404 para documentos ajenos probados en local. Fotos de solicitudes protegidas y fotos de obras publicadas en un recurso explícitamente público. Validación de firma, tamaño y cantidad. Respuestas privadas de API con no-store. |
| XSS e integridad | Texto dinámico mediante textContent, patrones de URL propia para fotos del panel y factura del visitante, SQL parametrizado en los modelos revisados, CSP, nosniff, X-Frame-Options y Referrer-Policy. Importes y transiciones calculados en el servidor. |
| Infraestructura | El usuario de aplicación pasó la batería con cuatro permisos DML. El GRANT ALL de usuario_local.sql se limita a desarrollo. HTTPS, proxy y HSTS se probaron en condiciones sintéticas. Queda comprobar la configuración, los secretos, las copias y la persistencia en hosting real. |

El informe de Hiba corresponde a `5af52a8`. Ya se retiró la semilla de administrador del árbol activo, hay secreto aleatorio en desarrollo y requisito de longitud en producción, sesiones persistentes, cookie Secure automática con HTTPS y cabeceras. El pago simulado devuelve 501 en producción salvo habilitación explícita mediante `PASARELA_DEMO=si`. [Revisión de Hiba](../sistemas/revision-seguridad.md) · [Servidor actual](../controlador/servidor.js) · [Pruebas de roles y documentos](../controlador/pruebas/cuentas_y_documentos.js).

## Hallazgos principales

### A-01 · P1 · El pago recupera importes antiguos cuando no puede leer el pedido

**Criterio y ubicación.** Pago e integración. `vista/visitante.js:82–103,121–139,192–205`, `controlador/controladores/pedidoControlador.js:45–55,74–98`, `controlador/modelos/pedidoModelo.js:36–80`.  
**Evidencia.** Añadir Piscinas a 45 €, retirar la oferta, confirmar y provocar un 503 únicamente en el GET de detalle posterior al POST exitoso. El catch pone el detalle a null, el resumen vuelve al carrito y se guarda en sessionStorage. Edge reprodujo 45 € en la línea y 50 € en el total, también tras recargar. Con API operativa presentó el desglose correcto en el pedido de cuatro líneas.  
**Impacto.** La línea y el total pueden discrepar en pago, resultado y recarga, aunque el servidor cobra el total persistido. La asociación por posición sí es estable con un carrito inalterado, porque el servidor inserta en orden y lee con ORDER BY s.id. La coincidencia de longitudes es insuficiente si otra pestaña cambia las líneas conservando el número. Ese segundo escenario es un riesgo deducido del contrato.  
**Corrección y aceptación.** Usar descripción e importe procedentes del pedido con claves estables. Conservar ID y total confirmados cuando falle el GET, indicar que falta el desglose y ofrecer reintento. Comparar carrito, POST, GET, pasarela, recarga y resultado con una oferta retirada, precios distintos, dos líneas del mismo servicio, contactos distintos, un cambio simultáneo de carrito y un 503.  
**Responsable y bloqueo.** Juan, con Marcos si el contrato requiere campos adicionales. **Sí, para el cierre de la entrega.**

### A-02 · P2 · La validación telefónica y el foco de error difieren entre vista y servidor

**Criterio y ubicación.** Filtros y accesibilidad. `vista/vista.js:17–27,96–123` y `controlador/validadores/comun.js:35–42`.  
**Evidencia.** Edge rechaza el teléfono ficticio +123 456 789 012 345. Tiene 15 cifras y cabe en los 20 caracteres permitidos por el servidor. La vista cuenta los espacios en su máximo de 15. Además, tras un 400, el formulario marca y escribe errores de campo sin mover el foco al primero.  
**Impacto.** Se rechazan formatos internacionales válidos y la corrección por teclado tras la respuesta del servidor es menos directa. Se conservan los datos.  
**Corrección y aceptación.** Alinear el número de cifras y longitud. Tras un 400, colocar el foco en el primer campo devuelto. Probar teléfono con espacios, teléfono con letras, formulario vacío y respuesta de campo del servidor conservando datos y usando solo teclado.  
**Responsable y bloqueo.** Juan con Marcos. **No.** Conviene corregirlo antes de la defensa por el peso del criterio.

### A-03 · P2 · Los históricos y «Ventas del mes» son incompletos a partir de 200 filas

**Criterio y ubicación.** Administrador, búsqueda y exactitud. `vista/panel.js:216–225,430–447` y `controlador/controladores/historicoControlador.js:14–38`.  
**Evidencia.** «Ventas del mes» suma solo pagos.items con limite=200. El histórico de presupuestos aplica el filtro de servicio después del límite y omite ese parámetro de la consulta. La API ya devuelve suma y admite servicio.  
**Impacto.** Con 201 pagos aceptados se omite al menos uno del indicador. Un presupuesto que coincida con el servicio puede quedar fuera de las 200 primeras filas globales. La carencia es anterior a los siete commits.  
**Corrección y aceptación.** Consumir suma, enviar servicio y permitir consultar páginas restantes. Con más de 200 filas ficticias, la cifra y los resultados filtrados deben coincidir con la API.  
**Responsable y bloqueo.** Juan. **No.**

### A-04 · P2 · La pantalla exige aceptar unas condiciones de reserva aún sin texto

**Criterio y ubicación.** Reserva, privacidad y publicación. `vista/index.html:90–97`, `vista/visitante.js:82–85` y `vista/privacidad.html:15,24–27,51–77`.  
**Evidencia.** La casilla es obligatoria, carece de enlace y su valor se retira del JSON al confirmar. La política marca como pendientes los datos de empresa y proveedores.  
**Impacto.** El usuario no puede consultar lo que se le pide aceptar y el controlador carece de evidencia de esa aceptación. El borrador es identificable, pero quedan por validar plazos, borrado efectivo y proveedores.  
**Corrección y aceptación.** Señalar el carácter provisional durante la demo. Antes de reservas reales, aprobar y enlazar su texto, validar la política y acordar cómo acreditar la aceptación aplicable. La persona que reserva debe poder consultar la versión vigente desde el formulario.  
**Responsable y bloqueo.** Cliente y Juan, con Marcos e Hiba. **Bloquea el uso real.** La defensa es viable como simulación explícita.

### A-05 · P2 · Cuatro comprobaciones de PDF dependen de la versión de Node

**Criterio y ubicación.** Pruebas y PDF. `controlador/pruebas/cuentas_y_documentos.js:71–75,232,529,533,538` y `controlador/logica/pdf.js:33–64,101–109`.  
**Evidencia.** 343/347 con Node 22.20.0 y 347/347 con Node 24.22.3. Para los bytes 80, 93, 94 y 97 en hexadecimal, TextDecoder('windows-1252') devuelve U+0080/U+0093/U+0094/U+0097 en el primero y €, “, ” y — en el segundo.  
**Impacto.** El decodificador de la prueba falla al extraer texto en Node 22.20.0. El caso de una sola página combina la cuenta de páginas con la presencia del total en euros. Un entorno de defensa sin versión acordada puede hacer que la batería parezca rota.  
**Corrección y aceptación.** Fijar y documentar el Node de referencia o hacer portátil la extracción si se mantiene soporte para el entorno anterior. Ejecutar npm test completo en la versión declarada.  
**Responsable y bloqueo.** Marcos e Hiba. **No, usando Node 24.22.3 verificado.**


### A-06 · P2 · El panel carece de edición de servicios e importes

**Criterio y ubicación.** Administrador. `controlador/rutas/servicios.js:1–3`, `controlador/rutas/admin.js:7–38` e `informes/revision-final-09-12.md:367–375`.  
**Evidencia e impacto.** El catálogo solo admite GET y el panel carece de una API de edición. La dependencia está documentada. Editar importes fijos requiere operar fuera del panel. El CRUD académico sí se puede mostrar con obras y ofertas.  
**Corrección y aceptación.** Si lo exige el alcance, publicar y probar la API protegida y añadir la pantalla. Probar un cambio autorizado visible en catálogo y pedidos nuevos, con histórico intacto.  
**Responsable y bloqueo.** Marcos para API, José para modelo y Juan tras existir el contrato. **No para la defensa del CRUD disponible.**

### A-07 · P2 · La prueba de correo de rechazo puede leer el archivo demasiado pronto

**Criterio y ubicación.** Correo y fiabilidad de pruebas. `controlador/controladores/adminSolicitudControlador.js:63–70`, `controlador/controladores/documentoControlador.js:110–119`, `controlador/logica/correo.js:100–104` y `controlador/pruebas/cuentas_y_documentos.js:302–303`.  
**Evidencia e impacto.** El rechazo responde después de iniciar el aviso, mientras la escritura del .eml es asíncrona. La prueba inspecciona el directorio inmediatamente. No se repitió el fallo intermitente en las pasadas completas. El orden permite un falso negativo. HTTP 200 confirma el cambio de estado y la entrega del correo depende del trabajo posterior.  
**Corrección y aceptación.** Esperar con límite el archivo esperado en la prueba o proporcionar una señal verificable de finalización. Repetir con escritura demorada y comprobar una sola notificación al contacto correcto.  
**Responsable y bloqueo.** Marcos. **No.**

### A-08 · P2 · La apertura del PDF del panel depende de la activación del navegador

**Criterio y ubicación.** Administrador, documentos y accesibilidad. `vista/panel.js:117–135,193–199`.  
**Evidencia.** «Ver factura» y «Ver documento» esperan el Blob antes de llamar a window.open. Ante bloqueo se intenta una descarga automática y ambos caminos muestran «Documento abierto». En Edge automatizado, un clic desde el botón con respuesta simulada inmediata creó la pestaña Blob. Demorando esa respuesta 6,5 s, Edge descargó el PDF sin abrir otra pestaña. La batería verifica que la API entrega los documentos con una sesión autorizada. El recorrido completo desde Edge normal con esa sesión sigue pendiente.  
**Impacto.** Una respuesta lenta puede agotar la activación de la pulsación. El aviso puede anunciar apertura cuando solo se intentó una descarga.  
**Corrección y aceptación.** Dejar un enlace explícito para abrir o descargar si falla la apertura directa, indicar el resultado real y conservar un foco útil. Probar factura y cita en Edge normal con sesión, respuesta inmediata y lenta, bloqueo de emergentes y errores 401/404/409.  
**Responsable y bloqueo.** Juan. **No, siempre que funcione un acceso explícito al PDF en la defensa.**

### A-09 · P2 · El indicador marca «✓ Pago» después de un rechazo

**Criterio y ubicación.** Pago y accesibilidad. `vista/visitante.js:106–117,151–163`.  
**Evidencia e impacto.** Edge mostró «✓ Pago» junto a «El pago no se ha realizado». El indicador usa la posición de la ruta para determinar que el paso se completó. El texto y el estado visual contradictorios dificultan saber si se cobró y qué hacer después.  
**Corrección y aceptación.** Representar el estado pendiente o fallido y anunciar el reintento. Mostrar la marca de pago completado solo tras aceptación. Probar rechazo, recarga, reintento y éxito.  
**Responsable y bloqueo.** Juan. **No.** Conviene corregirlo antes de defender el pago.

### A-10 · P3 · El carrito muestra las fechas de Socorrismo en ISO

**Criterio y ubicación.** Legibilidad. `vista/vista.js:41–44`.  
**Evidencia e impacto.** En Edge se mostraron 2027-07-01 y 2027-07-15. Son las fechas correctas y su formato difiere del usado en el panel.  
**Corrección y aceptación.** Formatear para la vista sin desplazar el día por zona horaria. Verificar 01/07/2027 y 15/07/2027 y mantener ISO para el intercambio con el servidor.  
**Responsable y bloqueo.** Juan. **No.**

### A-11 · P3 · El contador del carrito desaparece con el menú móvil cerrado

**Criterio y ubicación.** Responsive y orientación. `vista/index.html:5–6` y `vista/vista.js:31–35,138–162`.  
**Evidencia e impacto.** En Edge a 375 px el contador valía 4, pero el elemento no tenía caja visible con el menú cerrado. Se puede acceder al carrito abriendo el menú, y al añadir la vista navega al carrito.  
**Corrección y aceptación.** Si se desea mantener esa señal visible, mostrar un indicador accesible junto al control principal. Añadir y quitar debe cambiar el valor incluso con el menú cerrado.  
**Responsable y bloqueo.** Juan. **No.**

### A-12 · P3 · Facturas y confirmaciones comparten secuencia

**Criterio y ubicación.** Trazabilidad de documentos. `controlador/modelos/documentoModelo.js:20–30` y `modelo/monfergra.sql:45–56`.  
**Evidencia e impacto.** Ambas clases usan un mismo AUTO_INCREMENT con distintos prefijos. Alternarlas deja huecos en cada serie sin generar duplicados por ese motivo. Los documentos actuales son justificantes académicos o simulados.  
**Corrección y aceptación.** Si se pasa a documentos fiscales, acordar sus requisitos y, si procede, implementar series propias con unicidad. Probar emisiones de ambos tipos y concurrencia.  
**Responsable y bloqueo.** Marcos, José y cliente. **No para la entrega académica.**

### A-13 · P3 · El menú queda visible sin JavaScript y sus secciones de destino siguen ocultas

**Criterio y ubicación.** Navegación móvil y degradación del servicio. `vista/index.html:5–7,18,77` y `vista/vista.js:75–89,134–149`.  
**Evidencia e impacto.** En Edge, al desactivar JavaScript, el menú quedó visible y Piscinas permaneció oculta. showPage es quien retira el atributo hidden al cambiar de hash. Se ofrecen enlaces cuyos destinos no aparecen. Privacidad es un documento separado.  
**Corrección y aceptación.** Mostrar las secciones navegables o dar una alternativa con acceso a la información básica. Desactivar JavaScript, seguir «Piscinas» desde el menú y comprobar que el destino o la alternativa es visible.  
**Responsable y bloqueo.** Juan. **No.**


## F · Pruebas independientes

Se probó una copia de HEAD extraída con git archive, MariaDB **10.4.32** en un directorio nuevo, subidas temporales, permisos DML mínimos y datos ficticios. La copia excluye el .env local y sus credenciales. Node, npm, Edge y las dependencias estaban instalados. El entorno restringido denegó conectarse a loopback con EACCES, y se usó la autorización de la herramienta para ejecutar las pruebas locales. Edge **158.0.4370.61** se controló mediante DevTools con un perfil limpio. Puppeteer, axe y Lighthouse eran utilidades temporales de las fases anteriores. Para esta auditoría se emplearon DevTools y los artefactos versionados.

### Navegador y persistencia

| Servicio | Resultado independiente | Cobertura adicional |
| --- | --- | --- |
| Obras y mantenimiento | Seis errores y foco en el primero al enviar vacío. Rechazo de un teléfono válido con espacios reproducido. Una foto PNG en el carrito. Una línea a 70 € en el pedido de prueba. | Las verificaciones de API cubren acceso a fotos, cita y transiciones administrativas. |
| Piscinas | Dos líneas con contactos y localidades distintos, una con foto. Ambas pasaron de 45 € en el carrito a 50 € en el pedido al retirar la oferta. En una segunda compra, una respuesta 503 simulada solo en el GET de detalle devolvió la vista a 45 € con total 50 €. Tras recargar mantuvo esa presentación, aunque un GET correcto confirmó 50 € en la línea. | La API y las pruebas previas cubren cita en el panel y documentos. |
| Socorrismo | Error y foco en fecha final al invertir fechas. Línea a 60 € en el pedido de prueba, sin fotos. El carrito mostró fechas ISO. | La confirmación de reserva sin fecha de visita y su documento están cubiertos por la batería y el informe de integración. |

El pedido común mostró 70 + 50 + 60 + 50 = **230 €**. MariaDB confirmó cuatro líneas, cuatro contactos distintos y 230 €. Facturación usó un correo distinto. Se rechazó el pago, se recargó el sitio y se reintentó desde el pedido pendiente hasta aceptarlo. El botón del visitante descargó un archivo de **4.867 bytes**, respuesta HTTP 200 y tipo application/pdf, con firma %PDF-1.4. Se creó un .eml de prueba en modo archivo. En el caso 503, el POST, los datos persistidos y la recarga fueron reales. Solo se simuló la respuesta errónea del GET de detalle.

En los estados muestreados, no hubo desborde de página a 375, 768 y 1.366 px. En el panel demo a 375 px la tabla de 637 px quedó contenida en su región de 322 px. Se verificó el cierre persistente del aviso, foco de encabezados, Escape, redimensionado y navegación sin scripts. Con el botón del panel y una API fabricada exclusivamente para esa prueba de interfaz, el PDF auténtico de la prueba de visitante abrió en un Blob con respuesta inmediata. Con **6,5 s de demora** no apareció una pestaña Blob adicional y se descargó un PDF idéntico byte a byte al justificante original. Ambos caminos anunciaron «Documento abierto». Es una prueba del botón y de la alternativa de descarga, con suplencia de las respuestas del panel. Queda la sesión autenticada en Edge normal y el recorrido completo allí. Los permisos, los estados y las descargas administrativas de la API sí están cubiertos por la batería local. [Evidencia de la fase 6](integracion-final.md).

### Pruebas automáticas

Se ejecutó `npm test` desde `controlador/` de la copia limpia una vez detenidas las pruebas de navegador que escribían datos. La batería verificó también un usuario de aplicación con permisos mínimos. La pasada de cierre volvió a dar 347/347 con Node 24.22.3.

| Node | API | Cuentas y documentos | Herramienta admin | Hosting local | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 22.20.0 | 123/123 | 167/171 | 11/11 | 42/42 | **343/347** |
| 24.22.3 | 123/123 | 171/171 | 11/11 | 42/42 | **347/347** |

Los cuatro nombres exactos con Node 22.20.0:

1. «detalla cada solicitud con su importe en euros y el total».
2. «el total suma todas las líneas».
3. «con una sola línea cabe en una página».
4. «los caracteres que no están en WinAnsi salen como «?» y los típicos (— “ ” €) se conservan».

No se reprodujo la intermitencia del correo de rechazo. El SMTP falso y el modo archivo verifican el flujo, destinatario y adjuntos en pruebas. La entrega al buzón del dominio queda pendiente. Los guiones de vista pasaron `node --check`. [Batería y alcance](../controlador/pruebas/README.md).


## G · Hosting, publicación y responsabilidades

| Estado | Dictamen |
| --- | --- |
| Demostración local | **Preparada, con salvedades.** Usar Node 24.22.3, MariaDB y semillas ficticias. Ensayar el recorrido, cerrar A-01 antes de la defensa y verificar el botón autenticado. Explicar que el cobro es simulado y que el correo de la demo puede quedar en archivo. |
| Integración con el equipo | **Viable con el contrato actual.** El diff conserva los cambios de los compañeros. Juan y Marcos deben cerrar A-01. Acordar la versión de prueba y explicar la dependencia de servicios. |
| Publicación de código | **Aplazar la publicación como entrega final hasta cerrar A-01.** El alcance y la higiene del diff permiten compartirlo para revisión. Confirmar que ninguna credencial de la semilla retirada se siga usando. |
| Producción | **Pendiente.** Faltan condiciones y política válidas, importes y datos reales, proveedor y proxy HTTPS, SMTP verificado, persistencia y restauración en el alojamiento, y pasarela real. `PASARELA_DEMO=si` habilita expresamente una demostración controlada en hosting. |

El README y el informe de integración contemplan npm ci y npm start, variables BD, PORT, NODE_ENV, secreto de sesión, PROXY, SMTP, datos de empresa y PASARELA_DEMO. Incluyen el alta de administrador por consola o SQL, una ruta persistente para subidas y copias de base y archivos. Los 42 controles de hosting comprueban en MariaDB 10.4 el SQL generado de 19 tablas, servicios con importes obligatorios, usuario limitado y recorrido contra una base con nombre distinto. Para bases antiguas se documentan sesiones.sql y actualizar_09-12.sql. GitHub Pages puede ofrecer la vista estática de demostración. La compatibilidad con MySQL 8 y el alojamiento real quedan por probar. [Despliegue](../README.md) · [Guía de integración](integracion-final.md) · [Pruebas de hosting](../controlador/pruebas/hosting.js).

| Dependencia | Quién y evidencia por cerrar |
| --- | --- |
| Importes de los tres servicios, NIF, domicilio, contactos, plazos, condiciones y política | Cliente y Juan. Precios aprobados e importación con datos válidos. Texto de condiciones y validación de la política. |
| Compra y administración | Juan y Marcos. Contrato estable del pedido, versión Node, determinismo del correo y API de servicios si el alcance la exige. |
| HTTPS, base y archivos | Hiba y José. Proveedor, proxy, permisos DML, secretos únicos, persistencia de sesiones/fotos/PDF y restauración de copias. |
| Correo y pagos reales | Hiba, Marcos y cliente. Cuenta del dominio y entrega verificada a un destinatario de prueba. Pasarela real, devoluciones y tratamiento de documentos para cobros reales. |
| Comprobaciones manuales | Juan y Javi. Lector de pantalla, zoom real al 200 %, móvil físico y botón del PDF en Edge normal con una sesión autorizada. |

## H · Matriz académica

| Criterio | Dictamen y evidencia | Puntos orientativos |
| --- | --- | ---: |
| MVC | Cumple. Capas y API separadas. Un contrato de identidad de líneas mejoraría la vista. | 0 de 0 |
| Filtros de entrada y mensajes | Cumple en gran parte. Validación en ambos lados y errores asociados. Ajustar teléfono y foco de error procedente del servidor. | 4–4,5 de 5 |
| Administrador | Cumple en gran parte. CRUD en obras/ofertas, solicitudes, contactos, encuestas, chat e históricos. Servicios sin API, históricos truncados y PDF en Edge normal pendiente. | 8,5–9,5 de 10 |
| Seguridad | Cumple el umbral orientativo de cinco controles implementados. Los controles de infraestructura se validan en el entorno real. | 4,5–5 de 5 |
| **AJAX y JSON** | **Seleccionada.** Operaciones vía fetch, respuestas JSON, multipart para fotos y binarios para PDF. | 5 de 5 |
| **Pago** | **Seleccionada.** Rechazo, reintento, aceptación y persistencia en modo simulado. Cerrar incoherencia ante fallo de lectura. | 4–4,5 de 5 |
| **Reserva de citas** | **Seleccionada.** Visita con fecha y hora para Obras/Piscinas, reserva por fechas para Socorrismo, gestión administrativa y documento. SMTP y condiciones definitivas externos. | 4,5–5 de 5 |
| **Responsive** | **Seleccionada.** Muestras independientes y evidencia del equipo en varios anchos. Queda prueba en dispositivo físico. | 4,5–5 de 5 |
| **Accesibilidad** | **Seleccionada.** Evidencia de axe, contraste y navegación por teclado. Lector, zoom real y PDF accesibles pendientes. | 4–4,5 de 5 |
| PDF y correo | Reserva. PDF desde la base, correo en archivo y SMTP simulado. Falta entrega SMTP real. | Fuera de las cinco |
| Privacidad y cookies | Reserva. Implementación técnica y página explícitamente en borrador. Faltan datos y validación. | Fuera de las cinco |
| Multiidioma | Sin implementar. El idioma único es castellano. | Fuera de las cinco |

**Estimación de 39–43 sobre 45 puntos técnicos**, usando la ponderación de la revisión del 09/12 y su supuesto de cinco tareas de valor añadido. Los otros 10 puntos de evaluación del cliente quedan fuera de esta auditoría. La evidencia y el desempeño en la defensa pueden cambiar la valoración del profesor. Se mantiene la selección provisional de AJAX/JSON, pago, reserva, responsive y accesibilidad. PDF y correo queda como reserva hasta demostrar SMTP real.

## Orden de correcciones para Claude Code

1. **A-01.** Recuperar el detalle autoritativo del pedido. Evitar importes antiguos y probar oferta retirada, varias líneas, recarga y fallo de lectura.
2. **A-09 y A-02.** Corregir el paso de pago rechazado y alinear teléfono y foco de error de servidor. Repetir con teclado.
3. **A-08.** Dar acceso explícito al PDF si el navegador bloquea la apertura y validarlo desde el botón en Edge normal.
4. **A-03.** Consumir la suma y el filtro del servidor y comprobar un volumen superior a una página.
5. **A-05, A-06, A-07 y A-04.** Coordinar Node, la API, la prueba de correo y los textos con los responsables. Aprobar las condiciones y la política y probar SMTP antes de la publicación para usuarios.
6. **A-10 a A-13.** Dejar las mejoras menores para después de asegurar el recorrido principal.

**Conclusión independiente.** Claude Code hizo una mejora sustancial y localizada de la vista. La factura del visitante, el panel, las pruebas de teclado y la navegación móvil tienen implementación y evidencia. La afirmación de que el problema de importes quedó completamente resuelto excede lo que cubrió su validación. La defensa es viable con datos ficticios y requiere cerrar la recuperación del pedido. La puesta en producción depende de decisiones del cliente y del trabajo de Sistemas.

