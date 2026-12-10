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

## Controlador (Marcos) · estado a 09/12

Carpeta `controlador/` (Node.js + Express, JavaScript) y base de datos en `modelo/`. No se ha modificado nada de `vista/`. Informe detallado: `informes/marcos-controlador.md`.

**Qué hace el servidor hoy**
- **Visitante:** catálogo, carrito, fotos, pedido (puede tener varios a la vez), pago, contacto, encuestas, ofertas, obras y chat.
- **Cliente (registro, acceso y «Mi área»):** cuenta con correo y contraseña. Sus pedidos, solicitudes, facturas y chat quedan en la cuenta y los ve desde cualquier navegador. Lo que hizo antes de registrarse (pedidos y chat de esa sesión) pasa a la cuenta.
- **Administrador:** pendientes, buscador, confirmar, rechazar y completar solicitudes, chat, contacto, encuestas, ofertas, obras e históricos (con la suma de los pagos).
- **PDF:** la factura (justificante de pago) se emite al aceptarse el pago y la confirmación de cita al confirmarla el administrador. Se guardan en `controlador/subidas/documentos/` con su número (`FAC-2026-000007`, `PRE-2026-000012`).
- **Correo:** justificante de pago y confirmación de cita al cliente (con el PDF adjunto), aviso de rechazo y avisos internos de contactos y pagos. Sin configurar, no se envía nada y todo lo demás funciona igual.

**Entorno**
- Configuración común: XAMPP 8.2.x (MariaDB 10.4.32), base `monfergra` en `utf8mb4`, tablas InnoDB, puerto 3306, usuario `monfergra_app` limitado a esa base, y la misma versión LTS de Node.js.
- Arrancar: `cd controlador`, copiar `.env.ejemplo` a `.env`, `npm install` y `npm run dev`. Servidor en `http://localhost:3000` (sirve la API y `vista/`). Sin `PUERTO` usa `PORT`, que es lo que suelen dar los hostings.
- Base de datos local: importar `modelo/monfergra.sql` (en phpMyAdmin, pestaña «Importar»; crea la base `monfergra` y sus 18 tablas), después `modelo/sesiones.sql` (tabla de sesiones) y cargar, en este orden, `controlador/bd/usuario_local.sql`, `semilla_local.sql` y `semilla_solicitudes_local.sql`; crear el administrador con `npm run crear-admin` y, al final, `semilla_chat_local.sql` (el chat ficticio usa al administrador número 1). Son **datos ficticios solo para desarrollo** (importes de 50 €): hay que cambiarlos antes de producción. Ya no hay un administrador de prueba con la contraseña escrita en un archivo.
- **Si ya tenías la base `monfergra`**, importa `modelo/sesiones.sql` (si no lo hiciste) y `modelo/actualizar_09-12.sql`. El segundo añade a `solicitud` las columnas del contacto de cada solicitud: no borra nada y se puede importar más de una vez. Sin esas columnas el servidor arranca en desarrollo con un aviso, y en producción no arranca. Sin la tabla `sesion`, en desarrollo guarda las sesiones en memoria. `monfergra.sql` no sobrescribe una base existente: se detiene sin borrar nada.
- Pasarela de pago: `PASARELA=simulada` en `.env` (solo desarrollo). Con `NODE_ENV=production`, `POST /api/pagos` responde 501 mientras no haya una pasarela real, diga lo que diga el `.env`. Excepción: con `PASARELA_DEMO=si` el pago sigue siendo simulado también en producción (no se cobra nada, la factura lo dice y el servidor avisa al arrancar). Sirve para enseñar la demostración en el hosting; se quita cuando haya pasarela real.
- Correo y facturas: variables `CORREO_*`, `SMTP_*` y `EMPRESA_*` del `.env` (ver `.env.ejemplo`). Con `CORREO_MODO=archivo` los correos se guardan como `.eml` en `controlador/subidas/correos/`, para ver cómo quedan sin servidor de correo. El envío por SMTP no usa librerías nuevas: admite el puerto 587 (STARTTLS) y el 465 (TLS directo), comprueba siempre el certificado y no manda la contraseña sin cifrar. Para probar el envío de verdad: `npm run probar-correo -- tucorreo@ejemplo.es` manda un correo con dos PDF de ejemplo usando esa misma configuración y, si falla, dice en español qué revisar (nunca escribe la contraseña). En producción, el servidor avisa al arrancar si el correo no está en modo `smtp`.
- **Pruebas automáticas:** con MySQL arrancado, `npm test` en `controlador/` (347 comprobaciones sobre bases temporales, con el servidor funcionando con un usuario de la base que solo puede `SELECT`, `INSERT`, `UPDATE` y `DELETE`; no tocan `monfergra`). Conviene pasarlas antes de subir cambios del controlador o del modelo. Detalles en `controlador/pruebas/README.md`.

**Sesiones, límites y seguridad**
- Las sesiones se guardan en la base y sobreviven a un reinicio. Caducan tras 8 h sin actividad (administrador) o 24 h (visitante y cliente); la cookie se borra al cerrar el navegador.
- Acceso de administrador: 5 intentos fallidos por equipo (IP) cada 15 minutos. Acceso de clientes: 10. Registro: 5 cuentas por equipo y hora. Contraseñas de cliente: de 8 a 72 bytes, con letras y números, guardadas con bcrypt.
- Máximos por sesión / por equipo: contacto 5 / 20 cada 10 min, encuesta 3 / 15 cada 10 min, chat 10 / 30 por minuto. Carrito: 20 solicitudes, 60 altas y 20 subidas de fotos por equipo cada 10 min. Son valores propuestos y se pueden cambiar en `rutas/`.
- Las fotos de los presupuestos solo las puede ver el administrador. Los PDF solo los descarga quien hizo el pedido (su sesión o su cuenta) y el administrador; un pedido o documento ajeno responde 404.
- Cabeceras: política de contenido (`default-src 'self'`, sin objetos ni marcos ajenos) y HSTS cuando la conexión es HTTPS.

**Antes de publicar en el servidor real**
1. `NODE_ENV=production` y un `SESION_SECRETO` propio de 32 caracteres o más (sin él no arranca).
2. HTTPS. Si hay un proxy delante (lo habitual en un hosting), `PROXY=1`; sin ello todos los visitantes parecen el mismo equipo y la cookie no se marca como segura.
3. Base de datos. En un hosting la base ya existe con otro nombre y no se pueden crear bases, así que `monfergra.sql` y `sesiones.sql` (empiezan con `CREATE DATABASE monfergra`) no se pueden importar tal cual. Dentro de la base que dé el panel y **sin las semillas `*_local.sql`**, importar `modelo/monfergra_hosting.sql` (las 18 tablas del modelo más la de sesiones; si cambia el modelo se regenera con `npm run sql-hosting`) y después `controlador/bd/servicios_produccion.sql`: los tres servicios, sin los cuales la web no tiene catálogo. En ese archivo hay que sustituir antes los marcadores `__IMPORTE_…__` por los importes reales, que confirma el cliente (se preguntan a Juan); con un marcador sin sustituir la importación falla y no guarda nada. Los dos archivos se han probado en MariaDB 10.4 (XAMPP), no en MySQL 8 ni en un hosting real. Por último, crear el administrador con `npm run crear-admin`; si el hosting no deja abrir una consola, `npm run crear-admin -- --sql` (en tu equipo, sin base de datos) escribe la sentencia SQL con el hash de la contraseña, para pegarla en la pestaña SQL de phpMyAdmin.
4. Usuario de la base con solo `SELECT, INSERT, UPDATE, DELETE` (`npm test` ya corre el servidor con un usuario así, así que no necesita más permisos), zona horaria `Europe/Madrid` y copia de seguridad de la base y de `controlador/subidas/` (fotos y PDF). Si el hosting reemplaza la carpeta del código en cada despliegue, `CARPETA_SUBIDAS` con una ruta absoluta fuera de ella evita perder esas fotos y PDF.
5. Correo y facturas: `CORREO_MODO=smtp` con la cuenta del dominio (`SMTP_*`, `CORREO_DE`), `CORREO_AVISOS` con el correo interno y `EMPRESA_*` con el nombre, NIF, dirección y teléfono que deben salir en los PDF. Después, `npm run probar-correo -- tucorreo@ejemplo.es` para comprobar que el correo sale de verdad.
6. Pago: la pasarela real cuando exista o, para enseñar la demostración, `PASARELA_DEMO=si`.

**Estructura (MVC)**: `rutas/` (mapa de la API), `controladores/` (lógica), `modelos/` (**todo el SQL**), `validadores/` (reglas y mensajes), `logica/` (importes, ofertas, PDF, correo y pasarela), `almacen/` (fotos, PDF y sesiones), `middleware/` (permisos, frenos y subida de fotos), `herramientas/` (crear administrador y generar el SQL para hosting), `pruebas/` (pruebas automáticas).

**Respuestas**: siempre `{ ok, data }` o `{ ok:false, error, campos? }`, salvo los PDF y las fotos, que devuelven el archivo. Errores de validación: 400 con `campos: { campo: "mensaje" }`. Además: 401 (sin sesión), 403 (rol no permitido), 404 (no existe o no es tuyo), 409 (ya hecho, o no se puede en este momento), 413 (envío demasiado grande), 429 (demasiados intentos) y 501 (pasarela sin configurar); el texto de `error` se puede mostrar tal cual.

**API disponible**

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `GET /api/servicios` | Público | Catálogo |
| `GET/POST /api/carrito`, `DELETE /api/carrito/:id` | Público | Carrito en sesión (presupuesto y socorrismo; aplica la oferta vigente) |
| `POST /api/carrito/:id/fotos` | Público | 1 a 5 fotos (JPG, PNG, WebP, 5 MB) solo en presupuestos; `multipart`, campo `fotos` |
| `POST /api/pedidos`, `GET /api/pedidos`, `GET /api/pedidos/:id` | Público | Convierte el carrito en pedido (`titular`, `domicilio`, `emailfactura`, `nif?`). La lista trae los pedidos de la sesión, o de la cuenta si es cliente |
| `GET /api/pedidos/:id/factura` | Quien hizo el pedido | PDF de la factura. 409 si el pedido no tiene un pago aceptado |
| `POST /api/pagos`, `GET /api/pagos/:id` | Público | Pago simulado (`pedido_id`, `resultado?`); rechazado se puede reintentar. Si se acepta, la respuesta trae `factura_url` |
| `POST /api/contacto` | Público | `nombre`, `contacto`, `mensaje` (si es cliente, queda en su cuenta) |
| `POST /api/encuestas`, `GET /api/encuestas/resumen`, `GET /api/encuestas/publicadas` | Público | Valoración, nota media y opiniones publicadas |
| `GET /api/ofertas/activas` | Público | Ofertas vigentes con el importe ya descontado |
| `GET /api/obras?servicio=` | Público | Obras realizadas con URLs de fotos (`/api/obras/imagenes/...`) |
| `GET/POST /api/chat/mensajes` | Público | Chat interno (por sesión; si es cliente, una sola conversación en su cuenta) |
| `POST /api/auth/registro`, `POST /api/auth/login` | Público | Alta y acceso de clientes (`nombre`, `correo`, `telefono?`, `contrasena`, `privacidad`; el acceso solo `correo` y `contrasena`) |
| `POST /api/auth/admin/login`, `POST /api/auth/logout`, `GET /api/auth/yo` | Todos | Sesión y rol: `yo` devuelve `{ id, nombre, rol }` con `rol` `cliente` o `administrador`, y 401 si no hay sesión |
| `GET/PUT /api/mi/datos`, `PUT /api/mi/contrasena` | Cliente | Sus datos (`nombre`, `telefono`, `nif`, `direccion`) y cambio de contraseña (`actual`, `nueva`) |
| `GET /api/mi/pedidos`, `GET /api/mi/solicitudes?estado=&limite=&offset=` | Cliente | Sus pedidos y solicitudes |
| `GET /api/mi/documentos`, `GET /api/mi/documentos/:id/pdf` | Cliente | Sus facturas y citas, y el PDF de cada una (`url` en cada fila) |
| `GET /api/admin/solicitudes?estado=&q=`, `PATCH /api/admin/solicitudes/:id/confirmar` | Admin | Pendientes, buscador y confirmación de cita. Cada fila trae `pedido_id`, `pedido_estado` y `fotos: [{ orden, url }]`; el nombre, correo y teléfono son los de esa solicitud |
| `PATCH /api/admin/solicitudes/:id/rechazar`, `PATCH /api/admin/solicitudes/:id/completar` | Admin | Rechazar una pendiente (avisa al cliente; no devuelve el dinero) y completar una confirmada |
| `GET /api/admin/solicitudes/:id/documento`, `GET /api/admin/pedidos/:id/factura` | Admin | PDF de la confirmación de cita y de la factura |
| `GET /api/admin/solicitudes/:id/fotos/:orden` | Admin | Una foto de la solicitud (se puede usar como `src` de una imagen) |
| `GET /api/admin/chats`, `GET/POST /api/admin/chats/:id/mensajes` | Admin | Chat interno con no leídos |
| `GET /api/admin/contactos`, `PATCH /api/admin/contactos/:id/respondido` | Admin | Mensajes de contacto |
| `GET /api/admin/encuestas`, `PATCH /api/admin/encuestas/:id` | Admin | Interruptor «En inicio» (`publicada`) |
| `GET/POST /api/admin/ofertas`, `PUT /:id`, `PATCH /:id/activa`, `DELETE /:id` | Admin | Gestión de ofertas |
| `GET/POST /api/admin/obras` (`multipart`), `PUT /:id`, `DELETE /:id` | Admin | Gestión de obras con fotos y casilla `destacada` |
| `GET /api/admin/historicos/presupuestos`, `GET /api/admin/historicos/pagos` | Admin | Históricos con `estado`, `q`, `desde`, `hasta`, `limite`, `offset`. Los presupuestos admiten también `servicio` (nombre del servicio). Los pagos traen `suma`: el importe de todos los pagos aceptados que cumplen el filtro, de todas las páginas |

**Para Juan: nombres de campo de la API**
- Contacto: `remitente` pasa a `nombre`, `respuesta` a `contacto`, `consulta` a `mensaje`.
- Encuesta: `nota` pasa a `puntuacion` y hace falta un desplegable de servicio (`servicio_id`, obligatorio en la base de datos).
- Carrito: se crea la línea con `POST /api/carrito` (JSON) y las fotos se envían después a `/api/carrito/:id/fotos`. Esto ya lo hace `carrito-api.js` y se ha comprobado en el navegador (09/12).
- Teléfono: el servidor exige de 9 a 15 cifras (los espacios no cuentan).
- Pago: el carrito se vacía al crear el pedido. Si el pago falla, se reintenta sobre el mismo `pedido_id`. Un navegador puede tener varios pedidos; `GET /api/pedidos` los lista.
- **Descargar justificante:** hoy el botón llama a `window.print()`. Al aceptarse el pago, la respuesta trae `factura_url` (`/api/pedidos/<id>/factura`): abrir ese enlace en una pestaña nueva muestra el PDF de la factura.
- **Panel, fotos:** el texto «Las fotos adjuntas aún no se pueden ver: falta una ruta en el servidor» ya no es cierto. Cada solicitud trae `fotos[].url` y se puede usar como `src` de una imagen (`/api/admin/solicitudes/<id>/fotos/<orden>`; solo con la sesión del administrador).
- **Panel, acciones nuevas:** «Rechazar» y «Completar» solicitudes, y «Ver documento» de la cita (`/api/admin/solicitudes/<id>/documento`) y de la factura (`/api/admin/pedidos/<id>/factura`). El servidor ya las admite; la vista aún no tiene los botones.
- **Panel, suma de pagos:** el histórico de pagos devuelve `suma` de todas las páginas, solo con pagos aceptados. La tarjeta «Ventas del mes» suma en el navegador como máximo 200 pagos (lo dice un comentario de `panel.js`): con `suma` el total es exacto. El histórico de presupuestos filtra hoy por servicio en el navegador sobre las 200 filas más recientes (otro comentario de `panel.js`): se puede enviar `servicio=<nombre>` al servidor y quitar ese filtro local.
- **Contacto de cada solicitud:** nombre, correo y teléfono son los de ese formulario, no los de facturación; el panel ya los muestra así.
- **Cliente:** registro (`POST /api/auth/registro`), acceso (`POST /api/auth/login`) y «Mi área» (`/api/mi/...`) están en el servidor, pero no hay pantallas: hay que decidir con el equipo si entran en esta entrega. Con la sesión de cliente, `GET /api/auth/yo` devuelve `rol: "cliente"`.
- **Política de contenido:** el servidor envía `default-src 'self'` (con `img-src 'self' data:`). La vista de hoy funciona sin errores, pero no admite scripts en línea (`<script>…</script>`), atributos `style="…"` ni imágenes, tipos de letra o scripts de otros dominios. Si hace falta alguno, hay que avisar para ajustar la política.
- **Privacidad y cookies:** hay un borrador en `informes/legal/`. `privacidad.html` es una página lista para copiar a `vista/` (política de privacidad y de cookies; usa `estilo.css` y no lleva scripts ni estilos en línea) y `borrador-textos-legales.md` trae los pasos, el aviso de cookies, los datos que faltan y el esqueleto de las condiciones de la reserva. Faltan los datos de la empresa y enlazarla desde las cuatro casillas «Acepto la política de privacidad» y desde el pie.
- Fecha de inicio de Socorrismo: el servidor no admite fechas anteriores a hoy.
- Obras: el alta es `multipart` con el campo `fotos`; `destacada` es opcional (`true`/`false`) y las consultas la devuelven como booleano.

**Para Jose**
- Todo el SQL está en `controlador/modelos/`; basta sustituir el cuerpo de las funciones manteniendo lo que reciben y devuelven (está documentado al inicio de cada archivo).
- **Modelo actualizado (04/12)** en `modelo/`: `monfergra.mwb` (MySQL Workbench) y `monfergra.sql`. Partiendo del diseño de Workbench: base `monfergra` (sin el esquema vacío `mydb`), columnas nuevas `mensaje_contacto.fecha_respuesta` y `obra_realizada.destacada`, `documento.emitido_por` admite nulo y no se pueden borrar ofertas usadas ni visitantes o pedidos con pagos.
- **Modelo actualizado (09/12):** `solicitud.contacto_nombre`, `contacto_correo` y `contacto_telefono` (admiten nulo): los datos de contacto de cada solicitud, que antes se perdían si eran distintos de los de facturación. Están en `monfergra.sql` y en `monfergra.mwb`, y `actualizar_09-12.sql` los añade a una base ya creada. El `.mwb` se retocó sin abrirlo en Workbench (no está instalado en mi equipo): falta abrirlo para confirmar que carga bien; si es así, seguid trabajando sobre él.
- El rol de cliente usa las tablas que ya existían (`cliente`, con `visitante_id` para unir la cuenta con sus pedidos); las facturas y citas, la tabla `documento`.
- Por decidir entre todos: adjuntos en `mensaje_chat`, teléfono en `conversacion`, técnico en la cita y fecha de aceptación de la privacidad.
- Faltan los datos iniciales reales: los tres servicios con sus importes de reserva (a confirmar con Juan). `controlador/bd/servicios_produccion.sql` los carga en un hosting, con marcadores `__IMPORTE_…__` que hay que sustituir antes de importarlo.
- Nueva tabla `sesion` en `modelo/sesiones.sql`, aparte del diseño de Workbench: es técnica y la usa solo el servidor.

**Pendiente**
- **Vista (Juan):** acceso, registro y «Mi área»; botones de rechazar, completar y ver documento; enlace del justificante; fotos de las solicitudes; aviso de cookies y textos legales.
- **Accesibilidad (Javi y Juan):** no consta que se haya pasado TAW, WAVE o Lighthouse, ni una prueba solo con teclado o con lector de pantalla. Javi: informe de `index.html` y de `admin.html?demo=1`, y recorrido con teclado en móvil y en escritorio. Juan: el gris del indicador de pasos del pedido (`#767676`, `vista/estilo.css` línea 45) tiene un contraste de 4,35 a 1 sobre el fondo de la página y el mínimo es 4,5 a 1; subirlo a `#595959`.
- **Pruebas (Javi):** repetir con XAMPP el recorrido de «Pruebas para el equipo» de `informes/entrega-frontend-fase1.md` (es del 7/12) y añadir lo nuevo del 9/12: abrir la factura en PDF tras pagar (`factura_url`); con `CORREO_MODO=archivo`, abrir los `.eml` de `controlador/subidas/correos/` y ver el PDF adjunto; rechazar y completar una solicitud (hoy solo por la API: los botones los pone Juan). Anotar qué se probó y qué falló.
- **Seguridad (Hiba y Javi):** la hoja pide «al menos 5 elementos de seguridad» y el servidor ya tiene más: contraseñas con bcrypt, SQL con parámetros, validación en el servidor, roles y propiedad de pedidos y PDF, cookie `httpOnly` con `SameSite=Lax` y sesión nueva al entrar, freno de intentos, cabeceras de seguridad, fotos validadas por su firma real y usuario de la base con permisos mínimos. Falta contrastarlos con la lista que se hizo en clase (no está en el repositorio) y preparar cómo enseñarlos, con los mensajes reales: acceso incorrecto, 401 «Usuario o contraseña incorrectos.» (clientes: «Correo o contraseña incorrectos.»); sexto intento fallido del administrador, 429 «Demasiados intentos. Espera 15 minutos.»; sin sesión, 401 «Debes iniciar sesión»; con otro rol, 403 «No tienes permiso para esto».
- **Con datos que no tenemos:** pasarela de pago real (necesita las claves de la entidad; el punto donde enchufarla es `cobrar()` de `pagoControlador.js`), cuenta de correo del dominio, y NIF y dirección de la empresa para los PDF. Hasta entonces: pago y facturas de pruebas.
- **Facturas:** los PDF son justificantes de pago de reservas, sin desglose de IVA ni numeración fiscal. Si deben valer como factura, hay que decidir con la empresa cómo se numeran y qué datos llevan.
- **Rechazar solicitudes** no devuelve el dinero: la devolución se haría con la pasarela real o a mano.
- **Despliegue** (Hiba): su informe de hosting ya está contrastado con el controlador (ver `informes/marcos-controlador.md`). Quedan contratar el hosting, importar `modelo/monfergra_hosting.sql` y `controlador/bd/servicios_produccion.sql` (con los importes reales), HTTPS, copia de seguridad y variables de producción (lista de arriba), y comprobar que el panel deja usar `controlador/` como carpeta raíz con `npm start`.
- **Decisiones del equipo:** si la nota media cuenta todas las valoraciones o solo las publicadas, si una solicitud sin pagar debe verse y poder confirmarse, y cuál es el tercer valor añadido (con el correo y los PDF ya hay dos).
