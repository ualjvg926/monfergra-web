# MONFERGRA · Tecnologías Web

La entrega actual y las pruebas están en [Entrega del frontend de fase 1](informes/entrega-frontend-fase1.md). La demo empieza en vista/index.html y el panel ficticio en vista/admin.html?demo=1. El controlador sirve las dos páginas desde el mismo origen.

## Qué construimos

| Orden propuesto | Pantallas de fase 1 | Cómo comprobarlas |
|---|---|---|
| 1 | Piscinas, solicitud y carrito | Provocar un error en cada campo, corregirlo, añadir y quitar la solicitud. |
| 2 | Inicio, empresa, obras y mantenimiento, galerías y socorrismo | Llegar a cada servicio desde el menú y abrir su formulario con el servicio elegido. |
| 3 | Opiniones, encuesta y contacto | Probar una valoración, un mensaje válido y los errores de los campos abiertos. |
| 4 | Confirmación, pasarela y resultado | Recorrer el pago de prueba y volver a intentarlo si falla. Acordar importes y pasarela con el equipo. |
| 5 | Administración | Empezar por acceso, pendientes y confirmación de cita. Continuar con búsqueda, contenidos, encuestas, WhatsApp e históricos. |

El área privada de Cliente corresponde a la fase 2 opcional. Los diseños están en la propuesta MONFERGRA y su enlace a Figma. Antes de implementar una pantalla, revisar su número y maqueta. Las guías de la asignatura están en la carpeta TW de Juan.

## Equipo

Juan prepara la vista. Marcos recibe las peticiones y devuelve el resultado desde el controlador en JavaScript. Jose organiza y guarda los datos en el modelo. Javi apoya a quien lo necesite y puede probar los recorridos. Hiba revisa la seguridad con el equipo.

Para conectar la primera prueba, Juan y Marcos deben acordar los nombres de los campos, cómo enviar las fotos y cómo devolver errores asociados a cada campo. Jose concretará qué se guarda y en qué momento. La demostración actual funciona solo en el navegador.

## Primera prueba en clase

1. En Piscinas pulsa Pedir presupuesto y luego Añadir al carrito con el formulario vacío. Comprueba el texto junto a cada campo obligatorio.
2. Escribe un correo incompleto y letras en el teléfono. Corrige uno y comprueba que se mantienen los demás datos.
3. Completa los datos, marca la casilla y añade la solicitud. Comprueba el contador. Quita la solicitud y vuelve al servicio.
4. Abre admin.html. Despliega Presupuestos e Históricos con el ratón y con el teclado.

Para esta prueba se consideran obligatorios nombre, teléfono, correo, localidad, descripción y aceptación de privacidad. Las fotos son opcionales. Confirmar con el equipo los campos obligatorios y formatos definitivos.

## Trabajar con Codex y Claude Code

Ambos trabajan sobre esta carpeta. Una herramienta cambia la pantalla y la otra revisa el resultado. Guardad cada cambio comprobado en Git para que los demás puedan recuperarlo.

**Encargo para Codex:** «Lee AGENTS.md y README.md. Implementa la siguiente pantalla de Visitante tomando como referencia su maqueta. Reutiliza los estilos. Si faltan datos de MONFERGRA, indícalo. Enséñame cómo probarla».

**Encargo para Claude Code:** «Revisa la pantalla que acaba de cambiar Codex y compárala con la maqueta. Prueba la navegación, el teclado y cada error de formulario. Dime qué pasos seguiste, qué ocurrió y qué habría que corregir».

## Controlador y modelo (Marcos) · estado a 16/12

El controlador de `controlador/` (Node.js y Express) usa la **base v2** de `modelo/`. Conserva la API de la vista. Cada pedido guarda su facturación y cada solicitud conserva el importe, la oferta aplicada y si se cobró. Consulta [el informe de la v2](informes/modelo-15-12.md) y [el diario del controlador](informes/marcos-controlador.md).

**Qué hace el servidor hoy**
- **Visitante:** catálogo, carrito, fotos, pedido (puede tener varios a la vez), pago, contacto, encuestas, ofertas, obras y chat. Un pedido que no se paga en 7 días se cancela y se borran sus fotos (el servidor lo mira al arrancar y cada hora).
- **Cliente (registro, acceso y «Mi área»):** cuenta con correo y contraseña. Sus pedidos, solicitudes, facturas y chat quedan en la cuenta y los ve desde cualquier navegador. Lo que hizo antes de registrarse (pedidos y chat de esa sesión) pasa a la cuenta.
- **Administrador:** pendientes, buscador, confirmar, rechazar y completar solicitudes, chat, contacto, encuestas, ofertas, obras e históricos (con la suma de los pagos). Las solicitudes de pedidos sin pagar salen en pendientes con `pedido_estado: "pendiente_pago"`: se pueden rechazar, pero no confirmar hasta que se paguen. Las de pedidos cancelados no salen.
- **PDF:** el justificante de pago (se titula «Justificante de pago», no «Factura») se emite al aceptarse el pago y la confirmación de cita al confirmarla el administrador. Se guardan en `controlador/subidas/documentos/` con su número (`FAC-2026-000007`, `PRE-2026-000012`).
- Los justificantes nuevos muestran «Total (IVA incluido)». La confirmación de cita no lleva importe. No se guarda un desglose fiscal. Si falla el guardado de un PDF nuevo, `documento.anular` deja constancia del número y del motivo. El número no se reutiliza.
- **Correo:** justificante de pago y confirmación de cita al cliente (con el PDF adjunto), aviso de rechazo y avisos internos de contactos y pagos. Sin configurar, no se envía nada y todo lo demás funciona igual.

**Entorno**
- Configuración común: XAMPP 8.2.x (MariaDB 10.4.32), base `monfergra` en `utf8mb4`, tablas InnoDB, puerto 3306, usuario `monfergra_app` limitado a esa base, y la misma versión LTS de Node.js (22.2 o posterior; `package.json` lo dice en `engines`).
- Preparación local desde `controlador/`. Copia `.env.ejemplo` a `.env`, configura la conexión e instala las dependencias con `npm install`. Prepara la base antes de arrancar.
- **Instalación local nueva.** Importa `modelo/monfergra.sql` (20 tablas) y después `modelo/sesiones.sql` (tabla técnica `sesion`). No apliques las actualizaciones de v1 ni la migración.
- Solo para desarrollo, importa desde `controlador/bd/`, en orden, `usuario_local.sql`, `semilla_local.sql` y `semilla_solicitudes_local.sql`. Crea el administrador con `npm run crear-admin`. Después importa `semilla_chat_local.sql`, que usa al administrador número 1. Los datos son ficticios y los importes de 50 € son de prueba.
- Para indicar el correo que se verá en la cabecera del administrador, usa `npm run crear-admin -- --correo DIRECCIÓN`. Sustituye DIRECCIÓN por el correo real. Si omites la opción al cambiar la contraseña, se conserva el correo anterior. También puedes combinarla con `--sql`.

**Si ya tienes una v2 del 15/12**

Para la web y haz una copia de seguridad. Selecciona la base local o la del panel e importa el bloque completo de `modelo/actualizar_16-12.sql` una sola vez. Necesita permisos de instalación y tablas temporales. Si ya existe `devuelta_en`, el control `ck_ya_existe_devuelta_en` detiene la segunda importación. Comprueba el esquema antes de volver a arrancar. La instalación nueva ya incluye las devoluciones.

**Si ya tienes una base v1**

La base real aún necesita las dos actualizaciones. En una copia, la migración se detuvo con `ck_falta_actualizar_14_12`. Tras aplicar ambas en orden, la copia migró bien. La base real sigue pendiente.

1. Para la web. **Haz una copia de seguridad externa** con `mysqldump` o «Exportar» de phpMyAdmin. Comprueba que se puede restaurar. Conserva también los archivos de `controlador/subidas/`.
2. Comprueba que existe `sesion`. Si falta en local, importa `modelo/sesiones.sql`. Aplica las actualizaciones que falten, primero `modelo/actualizar_09-12.sql` y después `modelo/actualizar_14-12.sql`. Revisa los pagos dudosos y los documentos repetidos. Si hay errores, detente. Si faltan las zonas horarias, el segundo script usa `+01:00` en invierno. En verano cambia ese valor por `+02:00`.
3. En una conexión nueva, selecciona la base e migra directamente con `modelo/migrar_a_v2.sql` una sola vez. Ya contiene las dos columnas de devolución. Omite `actualizar_16-12.sql` en este caso. Usa una cuenta de instalación con permisos para cambiar la estructura y crear tablas temporales. Detente al primer error, sin `--force`. Se cierran todas las sesiones y se pierden los carritos abiertos.
4. Comprueba los pedidos, cobros, documentos y «Mi área». La migración conserva 18 tablas `v1_*`. Bórralas a mano solo cuando todo esté comprobado, siguiendo el orden indicado al final del script. Conserva la copia externa.

**Arranque y pruebas**

- Arranca con `npm run dev` en `controlador/`. El servidor sirve la API y `vista/` en `http://localhost:3000`. Si no se indica `PUERTO`, usa `PORT` cuando esté disponible. Si falta la migración, en desarrollo avisa y en producción no arranca.
- Pasarela de pago: `PASARELA=simulada` en `.env` (solo desarrollo). Con `NODE_ENV=production`, `POST /api/pagos` responde 501 mientras no haya una pasarela real, diga lo que diga el `.env`. Excepción: con `PASARELA_DEMO=si` el pago sigue siendo simulado también en producción (no se cobra nada, la factura lo dice y el servidor avisa al arrancar). Sirve para enseñar la demostración en el hosting; se quita cuando haya pasarela real.
- Correo y facturas: variables `CORREO_*`, `SMTP_*` y `EMPRESA_*` del `.env` (ver `.env.ejemplo`). Con `CORREO_MODO=archivo` los correos se guardan como `.eml` en `controlador/subidas/correos/`, para ver cómo quedan sin servidor de correo. El envío por SMTP no usa librerías nuevas: admite el puerto 587 (STARTTLS) y el 465 (TLS directo), comprueba siempre el certificado y no manda la contraseña sin cifrar. Para probar el envío de verdad: `npm run probar-correo -- tucorreo@ejemplo.es` manda un correo con dos PDF de ejemplo usando esa misma configuración y, si falla, dice en español qué revisar (nunca escribe la contraseña). En producción, el servidor avisa al arrancar si el correo no está en modo `smtp`.
- **Pruebas automáticas:** con MySQL arrancado, `npm test` en `controlador/` (comprobaciones sobre bases temporales, con el servidor funcionando con un usuario de la base que solo puede `SELECT`, `INSERT`, `UPDATE` y `DELETE`; no tocan `monfergra`). Conviene pasarlas antes de subir cambios del controlador o del modelo. Detalles en `controlador/pruebas/README.md`. El 15/12 se completaron 606 comprobaciones con 0 fallos y se cazaron 95 de 95 mutaciones.

**Conservación de datos**

Con el esquema al día, al arrancar y cada hora se aplican los plazos del 16/12. Comprueba las fechas y las copias antes del primer arranque.

- Se eliminan los pedidos pagados o cancelados que lleven **más de seis años** sin cambios y sin solicitudes abiertas. En pedidos pagados se consideran abiertas las solicitudes pendientes o confirmadas. En pedidos cancelados, las pendientes no cuentan como abiertas. Cuenta la fecha más reciente entre pedido, pago, cancelación, confirmación, rechazo, finalización y devolución. Se eliminan también pagos, solicitudes y documentos. Tras confirmar los cambios se borran sus PDF y fotos. Si falla un archivo, el servidor registra el error y continúa.
- Se borran los contactos con más de un año desde el mensaje o la respuesta más reciente y los chats con más de un año desde el último mensaje o, si están vacíos, desde su inicio. Los registros de correo y actividad caducan al superar un año, salvo `documento.anular`, que se conserva seis años para explicar los huecos en la serie de justificantes. Cada pasada que borra datos deja un único resumen de recuentos en `actividad`.
- Cuentas, encuestas y obras quedan fuera de esta limpieza. Las copias externas y las tablas `v1_*` se gestionan por separado.

**Sesiones, límites y seguridad**
- Las sesiones se guardan en la base y sobreviven a un reinicio. Caducan tras 8 h sin actividad (administrador) o 24 h (visitante y cliente), y como mucho a las 12 h (administrador) o a los 7 días (visitante y cliente) aunque se usen sin parar; la cookie se borra al cerrar el navegador. Cambiar la contraseña cierra las demás sesiones de esa cuenta.
- Acceso de administrador: 5 intentos fallidos por equipo (IP) cada 15 minutos. Acceso de clientes: 10 fallos por equipo y 10 por cuenta cada 15 minutos; entrar bien no borra los fallos de antes, y una cuenta con 10 fallos queda frenada 15 minutos, también para su dueño. Cambio de contraseña: 5 intentos cada 15 minutos. Registro: 5 cuentas por equipo y hora. Contraseñas de cliente: de 8 a 72 bytes, con letras y números, guardadas con bcrypt.
- Máximos por sesión / por equipo: contacto 5 / 20 cada 10 min, encuesta 3 / 15 por hora, chat 10 / 30 por minuto, pedidos 5 / 20 por hora y pagos 10 / 30 por hora. Carrito: 20 solicitudes y 60 altas por equipo cada 10 min. Fotos: 10 subidas por sesión y 30 por equipo cada hora (las rechazadas también cuentan) y como mucho 2 a la vez por equipo. Son valores propuestos y se pueden cambiar en `rutas/`. Los contadores viven en la memoria del proceso (ver «Antes de publicar», punto 7).
- Las fotos de los presupuestos solo las puede ver el administrador. A las fotos de presupuestos y de obras se les quitan al subirlas los metadatos (posición GPS, fecha, cámara y textos); se conservan la orientación y el perfil de color. Los PDF solo los descarga quien hizo el pedido (su sesión o su cuenta) y el administrador; un pedido o documento ajeno responde 404.
- Cabeceras: política de contenido (`default-src 'self'`, sin objetos ni marcos ajenos) y HSTS cuando la conexión es HTTPS. Los envíos a la API (`POST`, `PUT`, `PATCH`, `DELETE`) que llegan desde otra web, también desde otro subdominio del mismo hosting, responden 403 «Petición rechazada: no se ha enviado desde esta web.».
- Textos: los nombres y las direcciones no admiten enlaces ni direcciones web, y los correos, solo los caracteres que acepta cualquier servidor de correo (sin tildes ni espacios). En los buscadores, `%` y `_` se buscan como letras. Si falla la base, el registro del servidor dice qué error fue y dónde, pero no copia la consulta ni el mensaje de la base, que pueden llevar datos personales.

**Antes de publicar en el servidor real**
1. `NODE_ENV=production` y un `SESION_SECRETO` propio de 32 caracteres o más (sin él no arranca). Tampoco arranca si algún administrador tiene la contraseña de la antigua semilla, que está en el historial del repositorio: se cambia con `npm run crear-admin`.
2. HTTPS. Si hay un proxy delante (lo habitual en un hosting), `PROXY=1`; sin ello todos los visitantes parecen el mismo equipo y la cookie no se marca como segura. Sin un proxy delante no se pone: cualquiera podría inventarse su IP con la cabecera `X-Forwarded-For` y saltarse los frenos por equipo.
3. **Base del hosting.** Selecciona la base del panel. Si está vacía, importa `modelo/monfergra_hosting.sql` (20 tablas y `sesion`, generado con `npm run sql-hosting`). No importes las semillas locales. Sustituye los marcadores `__IMPORTE_…__` por los importes de reserva confirmados por Juan en `controlador/bd/servicios_produccion.sql` e importa el archivo. Crea el administrador con `npm run crear-admin` o genera el SQL en tu equipo con `npm run crear-admin -- --sql` para pegarlo en phpMyAdmin.
   Si el hosting ya tiene la v1, sigue los pasos de copia, actualizaciones pendientes y migración anteriores dentro de la base del panel. En copias de las actualizaciones quita `USE monfergra;` y, si falta `sesion`, quita también `CREATE DATABASE` y `USE` de la copia de `sesiones.sql`. `migrar_a_v2.sql` no elige base. Comprueba antes los permisos y la versión del motor. Las pruebas se hicieron con MariaDB 10.4 en XAMPP. Queda probar MySQL 8 y un hosting real.
4. Usuario de la base con solo `SELECT, INSERT, UPDATE, DELETE` (`npm test` ya corre el servidor con un usuario así, así que no necesita más permisos) y copia de seguridad de la base y de `controlador/subidas/` (fotos y PDF). Si el hosting reemplaza la carpeta del código en cada despliegue, `CARPETA_SUBIDAS` con una ruta absoluta fuera de ella evita perder esas fotos y PDF.
5. Correo y facturas: `CORREO_MODO=smtp` con la cuenta del dominio (`SMTP_*`, `CORREO_DE`), `CORREO_AVISOS` con el correo interno y `EMPRESA_*` con el nombre, NIF, dirección y teléfono que deben salir en los PDF. Después, `npm run probar-correo -- tucorreo@ejemplo.es` para comprobar que el correo sale de verdad.
6. Pago: la pasarela real cuando exista o, para enseñar la demostración, `PASARELA_DEMO=si`.
7. Mantén un solo proceso de Node. Los límites de peticiones y la protección frente al doble envío dependen de la memoria del proceso. La v2 reserva los números de PDF en `contador_documento` y evita duplicados mediante las claves únicas de `documento`.
8. Hora: el servidor usa la de España (`TZ`, por defecto `Europe/Madrid`) y se la impone a la base en cada conexión, así que no depende del reloj del hosting. Si la base tiene cargadas las zonas horarias (`mysql_tzinfo_to_sql`), cambia sola de hora en marzo y octubre; si no, se usa el desfase del momento (+01:00 o +02:00), que se revisa cada vez que se toma una conexión.

**Estructura (MVC)**: `rutas/` (mapa de la API), `controladores/` (lógica), `modelos/` (**todo el SQL**), `validadores/` (reglas y mensajes), `logica/` (importes, ofertas, PDF, correo y pasarela), `almacen/` (fotos, PDF y sesiones), `middleware/` (permisos, frenos y subida de fotos), `herramientas/` (crear administrador y generar el SQL para hosting), `pruebas/` (pruebas automáticas).

**Respuestas**: siempre `{ ok, data }` o `{ ok:false, error, campos? }`, salvo los PDF y las fotos, que devuelven el archivo. Errores de validación: 400 con `campos: { campo: "mensaje" }`. Además: 401 (sin sesión), 403 (rol no permitido, o envío desde otra web), 404 (no existe o no es tuyo), 409 (ya hecho, o no se puede en este momento: por ejemplo, confirmar una solicitud sin pagar o pagar un pedido de 0,00 €), 413 (envío demasiado grande), 429 (demasiados intentos) y 501 (pasarela sin configurar); el texto de `error` se puede mostrar tal cual.

**API disponible**

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `GET /api/servicios` | Público | Catálogo |
| `GET/POST /api/carrito`, `DELETE /api/carrito/:id` | Público | Carrito en sesión (presupuesto y socorrismo; aplica la oferta vigente) |
| `POST /api/carrito/:id/fotos` | Público | 1 a 5 fotos (JPG, PNG, WebP, 5 MB) solo en presupuestos; `multipart`, campo `fotos` |
| `POST /api/pedidos`, `GET /api/pedidos`, `GET /api/pedidos/:id` | Público | Convierte el carrito en pedido (`titular`, `domicilio`, `emailfactura`, `nif?` y `condiciones` obligatoria y marcada). Si falta o no se acepta, 400 con `campos.condiciones`. La lista y el detalle incluyen `cobrada` en cada solicitud. En pedidos pagados, `total` es lo cobrado |
| `GET /api/pedidos/:id/factura` | Quien hizo el pedido | PDF del justificante de pago. 409 si el pedido no tiene un pago aceptado |
| `POST /api/pagos`, `GET /api/pagos/:id` | Público | Pago simulado (`pedido_id`, `importe` obligatorio, el total mostrado y confirmado por el visitante, y `resultado?`). Si cambia el total, 409 con el nuevo `importe` sin registrar pago. Mostrarlo y pedir otra confirmación. Un pago rechazado admite reintento. Si se acepta, devuelve `factura_url`. También da 409 si está pagado, cancelado, todo rechazado o suma 0,00 € |
| `POST /api/contacto` | Público | `nombre`, `contacto`, `mensaje` y `privacidad` (obligatoria: `true` o `"on"`, que es lo que manda la casilla). Si es cliente, queda en su cuenta |
| `POST /api/encuestas`, `GET /api/encuestas/resumen`, `GET /api/encuestas/publicadas` | Público | Valoración, nota media y opiniones publicadas |
| `GET /api/ofertas/activas` | Público | Ofertas vigentes con el importe ya descontado |
| `GET /api/obras?servicio=` | Público | Obras realizadas con URLs de fotos (`/api/obras/imagenes/...`) |
| `GET/POST /api/chat/mensajes` | Público | Chat interno (por sesión; si es cliente, una sola conversación en su cuenta) |
| `POST /api/auth/registro`, `POST /api/auth/login` | Público | Alta y acceso de clientes (`nombre`, `correo`, `telefono?`, `contrasena`, `privacidad`; el acceso solo `correo` y `contrasena`) |
| `POST /api/auth/admin/login`, `POST /api/auth/logout`, `GET /api/auth/yo` | Todos | Sesión y rol: `yo` devuelve `{ id, nombre, rol }` con `rol` `cliente` o `administrador`, y 401 si no hay sesión |
| `GET/PUT /api/mi/datos`, `PUT /api/mi/contrasena` | Cliente | Sus datos (`nombre`, `telefono`, `nif`, `direccion`) y cambio de contraseña (`actual`, `nueva`) |
| `GET /api/mi/pedidos`, `GET /api/mi/solicitudes?estado=&limite=&offset=` | Cliente | Sus pedidos y solicitudes. En la lista de pedidos, cada solicitud lleva `cobrada` y el `total` de un pedido pagado conserva lo cobrado |
| `GET /api/mi/documentos`, `GET /api/mi/documentos/:id/pdf` | Cliente | Sus facturas y citas, y el PDF de cada una (`url` en cada fila) |
| `GET /api/admin/solicitudes?estado=&q=`, `PATCH /api/admin/solicitudes/:id/confirmar` | Admin | Pendientes, buscador y confirmación de cita. Cada fila trae `pedido_id`, `pedido_estado` (`pagado` o `pendiente_pago`: confirmar una sin pagar responde 409) y `fotos: [{ orden, url }]`; el nombre, correo y teléfono son los de esa solicitud |
| `PATCH /api/admin/solicitudes/:id/devolver` | Admin | Anota la devolución externa de una solicitud rechazada y cobrada. Devuelve 200 con la solicitud, 404 si falta y 409 si no procede o ya se anotó. El panel recibe `devuelta_en` y `devuelta_por`. «Mi área» solo recibe la fecha. No mueve dinero, cambia el justificante ni envía correo. |
| `PATCH /api/admin/solicitudes/:id/rechazar`, `PATCH /api/admin/solicitudes/:id/completar` | Admin | Rechazar una pendiente, aunque su pedido no esté pagado (avisa al cliente; no devuelve el dinero ni modifica el justificante de un pedido pagado), y completar una confirmada. Con el pedido cancelado, 409 |
| `GET /api/admin/solicitudes/:id/documento`, `GET /api/admin/pedidos/:id/factura` | Admin | PDF de la confirmación de cita y de la factura |
| `GET /api/admin/solicitudes/:id/fotos/:orden` | Admin | Una foto de la solicitud (se puede usar como `src` de una imagen) |
| `GET /api/admin/chats`, `GET/POST /api/admin/chats/:id/mensajes` | Admin | Chat interno con no leídos |
| `GET /api/admin/contactos`, `PATCH /api/admin/contactos/:id/respondido` | Admin | Mensajes de contacto |
| `GET /api/admin/encuestas`, `PATCH /api/admin/encuestas/:id` | Admin | Interruptor «En inicio» (`publicada`) |
| `GET/POST /api/admin/ofertas`, `PUT /:id`, `PATCH /:id/activa`, `DELETE /:id` | Admin | Gestión de ofertas. Un porcentaje de 100 o más, o un descuento fijo igual o mayor que el importe de la reserva, da 400. Al crear o editar también se rechaza con 400 cualquier descuento que deje 0,00 € tras redondear a céntimos. Las ofertas antiguas se mantienen y un total cero sigue dando 409 al pagar. `PUT` sin `activa` la deja como estaba |
| `GET/POST /api/admin/obras` (`multipart`), `PUT /:id`, `DELETE /:id` | Admin | Gestión de obras con fotos y casilla `destacada` |
| `GET /api/admin/historicos/presupuestos`, `GET /api/admin/historicos/pagos` | Admin | Históricos con `estado`, `q`, `desde`, `hasta`, `limite`, `offset`. Los presupuestos admiten también `servicio` (nombre del servicio). Los pagos traen `suma`: el importe de todos los pagos aceptados que cumplen el filtro, de todas las páginas |

**Para Juan: nombres de campo de la API**
- Contacto: `remitente` pasa a `nombre`, `respuesta` a `contacto`, `consulta` a `mensaje`.
- Encuesta: `nota` pasa a `puntuacion` y hace falta un desplegable de servicio (`servicio_id`, obligatorio en la base de datos).
- Carrito: se crea la línea con `POST /api/carrito` (JSON) y las fotos se envían después a `/api/carrito/:id/fotos`. Esto ya lo hace `carrito-api.js` y se ha comprobado en el navegador (09/12).
- Teléfono: el servidor exige de 9 a 15 cifras (los espacios no cuentan).
- Pago: el carrito se vacía al crear el pedido. Si el pago falla, se reintenta sobre el mismo `pedido_id`. Un navegador puede tener varios pedidos; `GET /api/pedidos` los lista.
- **Descargar justificante:** hoy el botón llama a `window.print()`. Al aceptarse el pago, la respuesta trae `factura_url` (`/api/pedidos/<id>/factura`): abrir ese enlace en una pestaña nueva muestra el PDF del justificante.
- **Panel, fotos:** el texto «Las fotos adjuntas aún no se pueden ver: falta una ruta en el servidor» ya no es cierto. Cada solicitud trae `fotos[].url` y se puede usar como `src` de una imagen (`/api/admin/solicitudes/<id>/fotos/<orden>`; solo con la sesión del administrador).
- **Panel, acciones nuevas:** «Rechazar» y «Completar» solicitudes, y «Ver documento» de la cita (`/api/admin/solicitudes/<id>/documento`) y de la factura (`/api/admin/pedidos/<id>/factura`). El servidor ya las admite; la vista aún no tiene los botones.
- **Panel, suma de pagos:** el histórico de pagos devuelve `suma` de todas las páginas, solo con pagos aceptados. La tarjeta «Ventas del mes» suma en el navegador como máximo 200 pagos (lo dice un comentario de `panel.js`): con `suma` el total es exacto. El histórico de presupuestos filtra hoy por servicio en el navegador sobre las 200 filas más recientes (otro comentario de `panel.js`): se puede enviar `servicio=<nombre>` al servidor y quitar ese filtro local.
- **Contacto de cada solicitud:** nombre, correo y teléfono son los de ese formulario, no los de facturación; el panel ya los muestra así.
- **Cliente:** registro (`POST /api/auth/registro`), acceso (`POST /api/auth/login`) y «Mi área» (`/api/mi/...`) están en el servidor, pero no hay pantallas: hay que decidir con el equipo si entran en esta entrega. Con la sesión de cliente, `GET /api/auth/yo` devuelve `rol: "cliente"`.
- **Política de contenido:** el servidor envía `default-src 'self'` (con `img-src 'self' data:`). La vista de hoy funciona sin errores, pero no admite scripts en línea (`<script>…</script>`), atributos `style="…"` ni imágenes, tipos de letra o scripts de otros dominios. Si hace falta alguno, hay que avisar para ajustar la política.
- **Privacidad y cookies:** hay un borrador en `informes/legal/`. `privacidad.html` es una página lista para copiar a `vista/` (política de privacidad y de cookies; usa `estilo.css` y no lleva scripts ni estilos en línea) y `borrador-textos-legales.md` trae los pasos, el aviso de cookies, los datos que faltan y el esqueleto de las condiciones de la reserva. Faltan los datos de la empresa y enlazarla desde las cuatro casillas «Acepto la política de privacidad» y desde el pie.
- **Fechas:** Socorrismo admite desde hoy hasta un año vista («La fecha de inicio no puede estar a más de un año vista.»). La cita que pone el administrador tiene que ser a una hora que no haya pasado («Esa hora de hoy ya ha pasado. Elige una hora posterior.») y como mucho a un año.
- **Pedido y condiciones:** la vista ya envía `condiciones`. Si falta o llega sin marcar, el servidor responde 400 «Debes aceptar las condiciones de la reserva.».
- **Contacto:** el servidor exige `privacidad` (400 «Debes aceptar la política de privacidad.»); la vista ya la manda con la casilla.
- **Panel, solicitudes sin pagar:** llegan con `pedido_estado: "pendiente_pago"`. Conviene una etiqueta «Sin pagar» y no ofrecer «Confirmar» (el servidor responde 409 «El pedido aún no está pagado. Se podrá confirmar cuando se pague.»); «Rechazar» sí se puede.
- **Mensajes nuevos:** nombres y direcciones con enlaces (400 con el campo marcado), correos con tildes o espacios (400 «Escribe un correo válido, por ejemplo nombre@dominio.es.»), 429 en pedidos, pagos y fotos con su propio texto, y 403 «Petición rechazada: no se ha enviado desde esta web.». Todos se pueden mostrar tal cual.
- Obras: el alta es `multipart` con el campo `fotos`; `destacada` es opcional (`true`/`false`) y las consultas la devuelven como booleano.

**Para Jose**
- Todo el SQL está en `controlador/modelos/`; basta sustituir el cuerpo de las funciones manteniendo lo que reciben y devuelven (está documentado al inicio de cada archivo).
- **Modelo v2 (16/12).** `monfergra.sql` define el esquema. `monfergra.mwb` reproduce sus tablas y relaciones. Los `CHECK` figuran en los comentarios de cada tabla. Falta abrir el modelo en Workbench.
- `cliente` guarda el perfil. `pedido.cliente_id` puede quedar vacío si no hay cuenta. Cada solicitud guarda su contacto y separa confirmación, rechazo, finalización y cobro.
- `documento` guarda el número y la ruta del PDF. `contador_documento` separa las series por tipo y año.
- Por decidir entre todos: adjuntos en `mensaje_chat`, teléfono en `conversacion` y técnico en la cita.
- `actividad` guarda las acciones y `correo_enviado` registra el resultado por destinatario. Detalles y migración en `informes/modelo-15-12.md`.
- Faltan los datos iniciales reales: los tres servicios con sus importes de reserva (a confirmar con Juan). `controlador/bd/servicios_produccion.sql` los carga en un hosting, con marcadores `__IMPORTE_…__` que hay que sustituir antes de importarlo.
- Nueva tabla `sesion` en `modelo/sesiones.sql`, aparte del diseño de Workbench: es técnica y la usa solo el servidor.

**Pendiente**
- **Vista (Juan):** enviar `importe` en `POST /api/pagos` (sin él se recibe 400). Ante un 409 con `importe`, actualizar el desglose y pedir confirmación. Si está rechazada, `cobrada` es verdadero y `devuelta_en` es nulo, el administrador puede anotar la devolución una vez realizada fuera de la web. Quedan el acceso, registro y «Mi área» y completar los textos legales.
- **Accesibilidad (Javi y Juan):** no consta que se haya pasado TAW, WAVE o Lighthouse, ni una prueba solo con teclado o con lector de pantalla. Javi: informe de `index.html` y de `admin.html?demo=1`, y recorrido con teclado en móvil y en escritorio. Juan: el gris del indicador de pasos del pedido (`#767676`, `vista/estilo.css` línea 45) tiene un contraste de 4,35 a 1 sobre el fondo de la página y el mínimo es 4,5 a 1; subirlo a `#595959`.
- **Pruebas (Javi):** repetir con XAMPP el recorrido de «Pruebas para el equipo» de `informes/entrega-frontend-fase1.md` (es del 7/12) y añadir lo nuevo del 9/12: abrir la factura en PDF tras pagar (`factura_url`); con `CORREO_MODO=archivo`, abrir los `.eml` de `controlador/subidas/correos/` y ver el PDF adjunto; rechazar y completar una solicitud (hoy solo por la API: los botones los pone Juan). Anotar qué se probó y qué falló. Además, repetir con la versión del 12/12 las pruebas de la revisión del 10/12: acceso de clientes (C3), topes de pedidos y pagos (I1), subida de fotos (I2) y envíos desde otra web (M14).
- **Seguridad (Hiba y Javi):** la hoja pide «al menos 5 elementos de seguridad» y el servidor ya tiene más: contraseñas con bcrypt, SQL con parámetros, validación en el servidor, roles y propiedad de pedidos y PDF, cookie `httpOnly` con `SameSite=Lax` y sesión nueva al entrar, freno de intentos por equipo y por cuenta, caducidad máxima de las sesiones, envíos solo desde la propia web, cabeceras de seguridad, fotos validadas por su firma real y sin metadatos, y usuario de la base con permisos mínimos. Falta contrastarlos con la lista que se hizo en clase (no está en el repositorio) y preparar cómo enseñarlos, con los mensajes reales: acceso incorrecto, 401 «Usuario o contraseña incorrectos.» (clientes: «Correo o contraseña incorrectos.»); sexto intento fallido del administrador, 429 «Demasiados intentos. Espera 15 minutos.»; sin sesión, 401 «Debes iniciar sesión»; con otro rol, 403 «No tienes permiso para esto». Limitación conocida: el registro responde «Ya existe una cuenta con este correo. Inicia sesión.», así que deja saber si un correo tiene cuenta (está frenado a 5 registros por equipo y hora). Se ha decidido dejarlo así y anotarlo en la lista de seguridad.
- **Con datos que no tenemos:** pasarela de pago real (necesita las claves de la entidad; el punto donde enchufarla es `cobrar()` de `pagoControlador.js`), cuenta de correo del dominio, y NIF y dirección de la empresa para los PDF. Hasta entonces: pago y facturas de pruebas.
- **Despliegue** (Hiba): su informe de hosting, que se pasó por chat, se contrastó con el controlador el 9/12 (ver `informes/marcos-controlador.md`), pero no está en el repositorio: falta subirlo a `sistemas/` y poner al día `sistemas/revision-seguridad.md` (sus puntos 1, 3, 4, 5 y 7 ya están hechos). Quedan contratar el hosting, importar `modelo/monfergra_hosting.sql` y `controlador/bd/servicios_produccion.sql` (con los importes reales), HTTPS, copia de seguridad y variables de producción (lista de arriba), y comprobar que el panel deja usar `controlador/` como carpeta raíz con `npm start`.
- **Decisiones:** el 12/12 se decidió que la nota media cuenta solo las valoraciones publicadas, que las solicitudes de pedidos sin pagar se ven marcadas y no se confirman hasta el pago, que un pedido sin pagar se cancela a los 7 días y que las citas y reservas se admiten como mucho a un año vista. Falta decidir en equipo qué cinco tareas de valor añadido se declaran: de las 8 de la hoja solo cuentan 5, y la revisión del 09/12 recomienda AJAX y JSON, pago, cita, responsive, y PDF y correo.
