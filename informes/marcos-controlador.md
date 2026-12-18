# Informe individual de Marcos · Controlador de MONFERGRA

Mi responsabilidad es el controlador y la lógica de negocio: API REST, sesiones y roles, carrito, pedidos, pago, citas y las operaciones asíncronas entre la vista y la base de datos. Trabajo con ayuda de Claude Code. En cada apartado distingo lo que decidí o probé yo y lo que implementó la herramienta. Todo el código está en `controlador/`. No se ha modificado nada de `vista/` ni el archivo original del modelo de Jose; los cambios del modelo están en la copia de `modelo/` (4 y 9 de diciembre).

## 23 de noviembre de 2026 · Entorno y primera API

**Trabajo.** Instalé XAMPP 8.2.12 (MariaDB 10.4.32) y Node.js LTS. Se creó la base `monfergra` con las 18 tablas del DBML v5 para ver el diagrama en phpMyAdmin (copia local; el modelo oficial es el de Jose). Se configuró Apache para servir la vista en el puerto 8080 y reenviar `/api` al backend. Se creó `controlador/` con Express, sesiones y la estructura MVC (`rutas`, `controladores`, `modelos`). Primeros endpoints: `GET /api/servicios` y el carrito en sesión con validación en servidor. Preparé las directrices de XAMPP para el equipo y un resumen del avance en PDF.

**Motivo.** Tener un entorno común y un servidor mínimo para que Juan y Jose pudieran integrar sus partes. La separación MVC deja todo el SQL en `modelos/` para que Jose lo sustituya sin tocar los controladores.

**Comprobaciones reales.** Con `curl` contra MariaDB local: catálogo desde la base, errores por campo en el carrito (vacío, teléfono y correo incorrectos), alta y baja de una solicitud. Comprobé también que `localhost:8080` y phpMyAdmin responden.

**Ayuda de la herramienta.** Claude Code escribió la estructura, los scripts y los PDF; yo decidí el reparto de puertos, la estructura de carpetas y revisé cada paso.

## 24 de noviembre de 2026 · Acceso de administrador y citas

**Trabajo.** Login de administrador con contraseñas cifradas (bcrypt), sesión nueva al entrar, cierre de sesión y consulta del rol. Permisos por rol: todo `/api/admin/*` exige administrador (401 sin sesión, 403 con otro rol). Freno de fuerza bruta: el sexto intento fallido en 15 minutos devuelve 429. Solicitudes pendientes y confirmación de cita: fecha y hora obligatorias, válidas y no anteriores a hoy; la solicitud ya confirmada devuelve 409; Socorrismo se confirma sin visita.

**Motivo.** Cubrir los requisitos de gestión de tres roles y de citas. El mensaje de error no revela si falla el usuario o la contraseña.

**Comprobaciones reales.** Entrada correcta e incorrecta, bloqueo tras cinco fallos, acceso sin sesión, confirmación con fecha pasada, imposible y válida, doble confirmación y solicitud inexistente. Detecté que las fechas salían con una hora de desfase y lo corregí para que se devuelvan como texto sin conversión de zona horaria.

**Ayuda de la herramienta.** Claude Code implementó los endpoints y las pruebas; yo definí las reglas de la cita y decidí aplazar WhatsApp.

## 26 de noviembre de 2026 · Chat, Socorrismo, fotos, pedidos, pago, contenidos e históricos

Antes de empezar revisé los informes de Juan. Su vista esperaba cosas que el controlador aún no tenía (Socorrismo en el carrito, fotos, pedidos, pago, contacto, encuestas, obras, ofertas, históricos), y de ahí salió el orden de trabajo.

**Trabajo.**
1. **Chat interno de WhatsApp.** El equipo decidió un chat interno con las tablas `conversacion` y `mensaje_chat`. Lado visitante por sesión y lado administrador con lista, búsqueda, no leídos y respuestas.
2. **Socorrismo en el carrito.** Validador propio y reglas comunes compartidas; la fecha final no puede ser anterior al inicio.
3. **Fotos de presupuesto.** Subida aparte (`multipart`) de 1 a 5 imágenes. Se comprueba el tipo por el contenido del archivo, máximo 5 MB, nombres aleatorios y sin acceso público directo.
4. **Pedidos.** El carrito pasa a pedido en una transacción (visitante, pedido, solicitudes y fotos). Los importes se recalculan siempre desde la base de datos y un doble envío no duplica el pedido.
5. **Pago simulado.** Aceptado o rechazado, con reintentos sobre el mismo pedido. Solo funciona con `PASARELA=simulada`; sin ello o en producción responde 501.
6. **Contacto y encuestas.** Alta, resumen de notas, opiniones publicadas e interruptor «En inicio» del administrador, con freno anti-spam por sesión.
7. **Ofertas y obras.** Gestión del administrador y consulta pública. La oferta vigente se aplica al carrito, al pedido y al pago, y se guarda `oferta_id`. Las obras se publican con fotos.
8. **Históricos y buscador.** Presupuestos y pagos con filtros por estado, texto y fechas, paginación y buscador de pendientes.

**Motivo.** Cubrir el contrato que la vista de Juan ya consume y los requisitos de carrito, pago, citas y validación en cliente y servidor. Las reglas de validación están aisladas en `validadores/` y el SQL en `modelos/`, de modo que Juan y Jose puedan cambiar mensajes y consultas sin tocar la lógica.

**Comprobaciones reales.** Cada bloque se probó con `curl` contra MariaDB 10.4 local y datos ficticios, que se borraron después: errores de validación, sesión y permisos, casos límite (carrito vacío, doble envío, pago repetido, pedido ajeno, oferta ya usada, archivo falso con extensión `.png`, más de cinco fotos, acceso fuera de la carpeta de imágenes). Recorrido completo probado: carrito → fotos → pedido con oferta → pago rechazado → reintento aceptado → históricos. Se comprobó que el importe llega descontado de 50 € a 40 € hasta el pago.

**Incidencias.** La instalación de `multer` falló porque el cortafuegos de la red (Fortinet) intercepta el certificado de npm. No se desactivó la verificación de seguridad: lo instalé desde otra red. Los acentos de los datos de prueba salían rotos por la consola de Windows y se corrigieron importando en UTF-8.

**Ayuda de la herramienta.** Claude Code escribió y probó el código. Yo elegí el orden de trabajo, resolví la instalación de `multer`, decidí el chat interno y valido las decisiones de negocio.

## 4 de diciembre de 2026 · Revisión del modelo y base de datos corregida

**Trabajo.** Comparé el modelo de Workbench de Jose con la API y la vista. Tras recibir la confirmación para hacerlo nosotros, se generó en `modelo/` una copia corregida (`monfergra.mwb`) y su script (`monfergra.sql`), sin tocar el archivo original. Cambios: base `monfergra` y fuera el esquema vacío `mydb`; `mensaje_contacto.fecha_respuesta`; `obra_realizada.destacada`; `documento.emitido_por` admite nulo; `ON DELETE RESTRICT` en `solicitud.oferta_id`, `pedido.visitante_id` y `pago.pedido_id`. La API de obras ya guarda y devuelve `destacada`.

**Motivo.** Con el modelo anterior fallaban los mensajes de contacto, se podía borrar una oferta ya usada y borrar un visitante eliminaba sus pagos. La casilla de obra destacada de la vista no se podía guardar.

**Comprobaciones reales.** `monfergra.sql` importado en una base temporal de MariaDB 10.4: 18 tablas, las semillas cargan, una segunda importación se detiene sin borrar nada y el recorrido de la API (carrito con foto, pedido, pago, contacto, encuestas, ofertas, obras destacadas, chat, citas e históricos) responde como se esperaba. La base temporal se borró.

**Sin comprobar.** `monfergra.mwb` no se ha abierto en MySQL Workbench (no está instalado en mi equipo). Tampoco se ha probado la casilla desde la vista: el alta de obra del panel todavía no llama a la API.

**Ayuda de la herramienta.** Claude Code hizo la comparación, los cambios y las pruebas; yo pedí la revisión y decidí aplicar los cambios.

## 4 de diciembre de 2026 · Revisión general del controlador y el modelo

**Trabajo.** Se revisó todo el controlador y los modelos, se reprodujeron los fallos antes de tocarlos y se corrigieron:

| Fallo encontrado | Cómo queda |
|---|---|
| Con `NODE_ENV=production` y `PASARELA=simulada`, el pago simulado se aceptaba | En producción responde siempre 501 |
| El bloqueo del acceso se esquivaba escribiendo el usuario con mayúsculas o acentos, o enviando muchos intentos a la vez | Se cuenta por equipo y antes de comprobar la contraseña |
| El tiempo de respuesta revelaba si un usuario existía | Tarda parecido en los dos casos |
| El freno anti-spam no actuaba sin cookies ni con envíos simultáneos | Tope por sesión y por equipo en contacto, encuestas, chat, carrito y fotos |
| Dos envíos a la vez creaban dos pedidos | Solo se crea uno |
| Peticiones mal formadas daban error 500 | Responden 400, 404 o 413 |
| El administrador no podía ver las fotos de las solicitudes | Nueva ruta privada y URLs en los listados |
| Una foto caducada quedaba registrada sin archivo | Se avisa antes de crear el pedido |
| Un teléfono con 5 cifras se daba por bueno | Se exigen de 9 a 15 cifras |
| Mensaje engañoso al subir fotos con otro nombre de campo | El mensaje dice qué campo usar |
| Carrito sin límite; cabeceras que delataban el servidor; con el puerto ocupado parecía arrancar | Máximo 20 solicitudes, cabeceras básicas y aviso claro |

También se resolvieron los puntos de la revisión de seguridad de Hiba que me tocaban: sesiones guardadas en la base (`modelo/sesiones.sql`), secreto obligatorio en producción, cookie segura con HTTPS y alta del administrador real con `npm run crear-admin`. De las cabeceras se pusieron las básicas; `helmet` y una política de contenido siguen por decidir.

**Motivo.** Preparar el despliegue y cumplir la validación en servidor. Algunos de estos casos contradecían lo que yo había dado por comprobado el 26/11 (el doble envío y el pago en producción): aquellas pruebas no cubrían envíos simultáneos ni esa combinación de variables.

**Comprobaciones reales.** Batería de 123 comprobaciones sobre bases temporales de MariaDB (recorrido completo de la API, cada fallo de la tabla, 150 peticiones disparatadas, reinicio con sesiones y arranque en modo producción) y 11 de la herramienta de administrador, todas correctas. En el navegador, con las pantallas de Juan: añadir una solicitud al carrito, recargar, entrar en el panel, confirmar una cita y cerrar sesión. Las bases y archivos temporales se borraron. En mi base local se añadió la tabla `sesion` y el servidor arrancó con mi `.env`.

**Sin comprobar.** El hosting real (HTTPS y proxy se simularon con cabeceras), el acceso a través de Apache en el puerto 8080 y la escritura oculta de `crear-admin` en una consola real (se probó con una consola simulada).

**Ayuda de la herramienta.** Claude Code hizo la revisión, los cambios y las pruebas, y propuso los límites y plazos; yo pedí la revisión general.

## 4 de diciembre de 2026 · Pruebas automáticas en el repositorio

**Trabajo.** Las pruebas de la revisión estaban en una carpeta temporal de mi equipo. Ahora están en `controlador/pruebas/`, en JavaScript y sin dependencias nuevas, y se pasan con `npm test`. Crean bases temporales a partir de `modelo/`, así que también sirven para ver si un cambio del modelo rompe el controlador. Antes de darlas por buenas se corrigió un riesgo de las propias pruebas: un guion SQL escrito de otra forma (como los que exporta Workbench) podría haberse ejecutado contra la base `monfergra`. Ahora se redirige a la base temporal o no se ejecuta. La comprobación del doble cobro pasó de un intento a cinco.

**Motivo.** Que cualquiera del equipo pueda repetirlas antes de subir cambios.

**Comprobaciones reales.** 134 comprobaciones y ningún fallo, en menos de un minuto. En una copia del proyecto se estropearon a propósito ocho reglas, una cada vez (pago simulado en producción, cifras del teléfono, pagar dos veces, bloqueo del pedido al pagar, doble envío del pedido, límite de intentos de acceso, una cabecera de seguridad y sesiones en la base) y las pruebas fallaron en los ocho casos. La redirección de los guiones SQL se comprobó con 16 casos. Mi base `monfergra` quedó igual y no quedaron bases temporales.

**Sin comprobar.** Solo se han pasado en mi equipo (Windows, Node.js 26, MariaDB 10.4).

**Ayuda de la herramienta.** Claude Code las escribió, las ejecutó y comprobó que detectan fallos; yo pedí guardarlas.

## 9 de diciembre de 2026 · Lectura del trabajo del equipo y cierre del controlador

Pedí que se leyera todo lo que habían hecho los compañeros y que el trabajo quedara terminado hoy. Se leyeron la vista de Juan (hasta el 7/12) y su informe de cambios, la revisión de seguridad de Hiba y el modelo de Jose, y de ahí salió la lista de lo que faltaba en el servidor.

**Trabajo.**
1. **Contacto de cada solicitud.** Tres columnas nuevas en `solicitud` (`contacto_nombre`, `contacto_correo`, `contacto_telefono`). Antes, el nombre y el correo de cada formulario se perdían si eran distintos de los de facturación. El panel, las citas y los correos usan el contacto de cada solicitud. Para una base ya creada: `modelo/actualizar_09-12.sql`.
2. **Varios pedidos por sesión** (punto 6 del informe de Juan). Un navegador puede tener varios pedidos; `GET /api/pedidos` los lista y cada uno se paga por separado.
3. **PDF.** Factura (justificante de pago) al aceptarse el pago y confirmación de cita o reserva al confirmarla el administrador. Los PDF se generan sin librerías, se guardan una vez en `controlador/subidas/documentos/` con su número (`FAC-2026-000007`, `PRE-2026-000012`) y solo los descarga quien hizo el pedido o el administrador.
4. **Correo.** Justificante y confirmación de cita al cliente con el PDF adjunto, aviso de rechazo y avisos internos de contactos y pagos. Un cliente SMTP propio (587 con STARTTLS y 465 con TLS directo; verifica siempre el certificado y no manda la contraseña sin cifrar) y un modo «archivo» que guarda los `.eml` para probar sin servidor. Un fallo del correo nunca rompe un pago ni una confirmación. No se instaló `nodemailer`: la herramienta no pudo instalarlo en este entorno, así que se escribió el cliente propio. Si el equipo prefiere `nodemailer`, solo hay que cambiar `logica/smtp.js`.
5. **Rol de cliente.** Registro, acceso y «Mi área» (datos, contraseña, pedidos, solicitudes y documentos). Los pedidos y el chat que el visitante tenía antes de registrarse pasan a su cuenta. Freno de 10 intentos de acceso cada 15 minutos y 5 registros por hora y equipo. *Corrección del 13/12: un acceso correcto borraba los fallos del equipo, así que con una cuenta propia se podían probar contraseñas ajenas sin límite. Se arregló el 12/12 (C3, en la entrada del 12 y 13 de diciembre).*
6. **Administración.** Rechazar solicitudes pendientes (avisa al cliente; no devuelve el dinero), completar las confirmadas, y `suma` en el histórico de pagos (la vista suma como máximo 200 pagos). Filtro por servicio en el histórico de presupuestos.
7. **Producción.** El servidor no arranca en producción si a la base le faltan las columnas nuevas. `PASARELA_DEMO=si` permite el pago simulado en el hosting para enseñar la demostración (avisa al arrancar y la factura lo dice). Se acepta `PORT`. Se añadieron la política de contenido y HSTS. Se eliminó `controlador/bd/semilla_admin_local.sql` (la contraseña de prueba en claro que señaló Hiba) y las pruebas crean su propio administrador con una contraseña aleatoria.

**Motivo.** El enunciado pide tres roles, carrito y pago con justificante, y entre los valores añadidos el correo y los PDF. La vista de Juan ya esperaba varias cosas del servidor (contacto por solicitud, varios pedidos, justificante, suma de pagos) y Hiba dejó pendiente la semilla con la contraseña. Con esto el controlador cubre los recorridos de visitante, cliente y administrador.

**Comprobaciones reales.**
- `npm test`: 290 comprobaciones y ningún fallo (134 de antes y 156 nuevas), en unos 35 segundos. Con lo del informe de hosting, que se añadió después, son 332 (ver la sección siguiente). Se hacen sobre bases temporales; mi base `monfergra` y `controlador/subidas/` quedaron como estaban.
- Se estropearon a propósito 25 reglas nuevas, una cada vez, en una copia del proyecto (límite de acceso, pedidos de la sesión al registrarse, contraseña actual, permisos de «Mi área», factura de un pago rechazado, factura ajena, escape de saltos de línea y de puntos en el correo, contraseña por SMTP sin cifrar, base desactualizada en producción, pasarela de demostración, política de contenido, HSTS, rechazar y completar, suma de pagos, contacto propio, descargas simultáneas, avisos internos, documentos y solicitudes ajenos y filtro por servicio). Las pruebas fallaron en todos los casos.
- Con las pantallas de Juan en el navegador, contra el servidor real y una base temporal: presupuesto con foto, socorrismo, pedido, pago rechazado y reintento aprobado, descarga de la factura (PDF de una página), contacto, encuesta y, en el panel, confirmar la cita y la reserva, el mensaje de contacto y el histórico de pagos. La consola no mostró ningún error de la política de contenido. Se comprobó que se generaron la factura y las dos citas y que se escribieron los correos a los destinatarios correctos. *Corrección del 13/12: la factura se descargó abriendo su dirección de la API (`factura_url`); el botón «Descargar justificante» de la vista imprime la página y no abre el PDF.*
- Una factura y una cita de muestra, generadas con el mismo código, se vieron en un lector de PDF (completas y legibles), y un correo de muestra se leyó con el módulo `email` de Python (asunto con tildes, texto y adjunto PDF bien formados).
- El cifrado del correo se comprobó con un servidor de pruebas y un certificado autofirmado: funciona con el certificado de confianza (STARTTLS y TLS directo) y falla, sin enviar la contraseña, cuando no es de confianza.
- Mi base local `monfergra`: `actualizar_09-12.sql` aplicado dos veces, sin pérdida de datos. Al terminar, la base de pruebas, su carpeta temporal y la contraseña temporal se borraron.

**Sin comprobar.**
- El envío con un servidor de correo real y con la cuenta del dominio.
- La pasarela de pago real (no existe) y el hosting: HTTPS, proxy y `PORT` se imitaron.
- `monfergra.mwb` se retocó sin abrirlo en MySQL Workbench (no está instalado en mi equipo).
- Las pantallas de «Mi área», los botones de rechazar y completar, el enlace del justificante y las fotos del panel, que no están en la vista de Juan (lo único que se probó ahí es lo que ya existe).
- Los PDF solo se han visto con un lector. Las pruebas solo se han pasado en mi equipo (Windows, Node.js 26, MariaDB 10.4).

**Ayuda de la herramienta.** Claude Code leyó el trabajo del equipo, programó los cambios, las pruebas y los PDF, y propuso las decisiones de diseño: pedidos ligados a la sesión, `cliente.visitante_id` para unir la cuenta con sus pedidos, el modo de demostración del pago y no avisar por correo si no está configurado. Yo pedí terminar todo hoy; esas decisiones están por revisar conmigo y con el equipo.

## 9 de diciembre de 2026 · Informe de hosting de Hiba

Marcos pasó el informe de hosting de Hiba (recomienda hosting Node.js gestionado en Hostinger y deja los pasos de instalación) y dejó XAMPP encendido. Lo contrasté con el controlador.

**Trabajo.**
1. **Ya cubierto:** `PORT` y `PROXY`, cookie segura con HTTPS, secreto de sesión propio, administrador con `npm run crear-admin`, sin pasarela simulada en producción (el pago responde 501, salvo `PASARELA_DEMO=si`) y carpeta de subidas configurable con `CARPETA_SUBIDAS`.
2. **Fallo en su paso 3:** `monfergra.sql` y `sesiones.sql` empiezan con `CREATE DATABASE monfergra` y `USE monfergra`. En un hosting la base tiene otro nombre y no se pueden crear bases, así que la importación fallaría. Nuevo `npm run sql-hosting`, que genera `modelo/monfergra_hosting.sql` (estructura y tabla de sesiones, sin nombre de base). Su paso 3 solo nombra `monfergra.sql`; sin la tabla de sesiones el servidor no arranca en producción, y el archivo nuevo ya la incluye. Con las sesiones son 19 tablas, no 18.
3. **Falta en su lista:** sin filas en `servicio` la web no tiene catálogo. Nuevo `controlador/bd/servicios_produccion.sql` con los tres servicios y marcadores `__IMPORTE_…__` que hay que sustituir por los importes reales (los confirma el cliente); con un marcador sin sustituir la importación falla y no guarda nada.
4. **Administrador sin consola:** `npm run crear-admin -- --sql` escribe la sentencia SQL con el hash, sin usar la base de datos, para pegarla en phpMyAdmin si el hosting no deja abrir una consola. Así nadie tiene que calcular el hash en una web externa.
5. **Usuario de la base con permisos mínimos (su paso 2):** las pruebas ahora corren el servidor y `crear-admin` con un usuario que solo puede `SELECT`, `INSERT`, `UPDATE` y `DELETE` en las bases de pruebas. Toda la suite pasa así, y una batería nueva (`hosting.js`) repite un recorrido completo en producción contra una base con otro nombre, con la carpeta de subidas en una ruta que no existía.

**Comprobaciones reales.** `npm test`: 332 comprobaciones y ningún fallo (290 de antes y 42 nuevas), en unos 55 segundos; las bases, el usuario y la carpeta temporales se borraron. Se estropearon a propósito 10 reglas nuevas (SQL anticuado, `USE` sin quitar, servicios duplicados o con un importe de prueba, contraseña a la vista o base de datos usada con `--sql`, comillas en el usuario, el servidor creando tablas, `CARPETA_SUBIDAS` ignorada y la carpeta de PDF sin crear) y las pruebas fallaron en las 10.

**Sin comprobar.** Nada se ha probado en MySQL 8 ni en un hosting real; la estructura para hosting solo se ha importado en MariaDB 10.4 (XAMPP). Está por ver que el panel del hosting deje usar `controlador/` como carpeta raíz con `npm start`, y qué versión de Node ofrece (aquí solo se ha probado con la 26). El «manual breve» para el cliente que cierra su informe no se ha escrito.

**Ayuda de la herramienta.** Claude Code leyó el informe, encontró los fallos y escribió y probó los archivos nuevos. Marcos pasó el informe.

## 9 de diciembre de 2026 · Nuestra parte de la hoja de evaluación

Pedí revisar si el proyecto cumple la hoja de evaluación final y, después, hacer la parte que nos toca. De la revisión (PDF `revision_hoja_evaluacion_09-12.pdf`, fuera del repositorio) salió que las tareas de valor añadido «PDF y correo» y «Cookies y Política de Privacidad» eran las que más movían la nota.

**Trabajo.**
1. **Probar el correo de verdad.** Nuevo `npm run probar-correo -- tucorreo@ejemplo.es` (`herramientas/probar_correo.js`): manda un correo con dos PDF de ejemplo (una factura y una cita, con los datos de empresa del `.env`) usando la misma configuración que la web, y cuenta en español qué ha pasado y qué revisar si falla (puerto, cifrado, usuario y contraseña, certificado, remitente). Nunca escribe la contraseña. Con una cuenta real sirve para la prueba que faltaba.
2. **Aviso al arrancar en producción.** Si el correo no está en modo `smtp`, el servidor lo dice en su registro. Antes, una web publicada sin correo no avisaba a nadie de que no enviaba nada.
3. **Correo local en modo archivo.** En mi `.env` (que no está en el repositorio) puse `CORREO_MODO=archivo` y un remitente de ejemplo, para que en la demostración se vean los correos como `.eml` en `controlador/subidas/correos/` sin necesitar una cuenta.
4. **Borrador de privacidad y cookies**, en `informes/legal/` y fuera de `vista/`: `privacidad.html` (página lista para copiar, con la política de privacidad y la de cookies) y `borrador-textos-legales.md` (pasos para Juan, datos que faltan, aviso de cookies sugerido, qué datos guarda la web y esqueleto de las condiciones de la reserva). Sale de lo que el servidor guarda y pone de verdad: una cookie técnica (`connect.sid`), el pedido en el almacenamiento de sesión del navegador y la IP solo en memoria, para limitar intentos.

**Motivo.** La hoja puntúa el correo con PDF y las cookies con la política de privacidad. El correo estaba hecho pero nunca se había probado con un servidor real y nada avisaba si faltaba su configuración. Los cuatro formularios piden «Acepto la política de privacidad» y esa política no existe.

**Comprobaciones reales.**
- `npm test`: 347 comprobaciones y ningún fallo (332 de antes, 11 de la herramienta y 4 del aviso de arranque), en unos 59 segundos.
- Se estropearon a propósito 9 reglas nuevas (contraseña a la vista, un fallo que sale con código 0, un solo PDF adjunto, avisos internos ignorados, sin aviso de los datos de empresa que faltan, aviso también en desarrollo, aviso solo con el correo desactivado, aviso con SMTP configurado y no avisar nunca). Las pruebas fallaron en las 9.
- Servidor real con mi `.env` y mi base `monfergra`, solo con lecturas: catálogo (3 servicios), ofertas, obras, encuestas y la vista responden 200; el panel sin sesión, 401; cabeceras de seguridad presentes; ninguna cookie en esas peticiones (solo aparece al usar el carrito o entrar).
- Un correo de prueba en modo archivo se abrió con Python y sus dos PDF se vieron en un lector (la cabecera no deja huecos aunque falten los datos de empresa). Después se borró.
- `privacidad.html` se vio en el navegador con `estilo.css`: una sola `h1`, tablas con título y cabeceras, sin desborde a 375 px (las tablas se desplazan dentro de su caja).

**Sin comprobar.**
- Un envío con una cuenta de correo real: hace falta la cuenta.
- El texto legal no lo ha revisado el cliente ni nadie del equipo, y no es asesoramiento jurídico. Faltan los datos de la empresa (NIF, dirección, teléfono y correo).
- Que Juan lo integre: la vista aún no tiene los enlaces ni el aviso de cookies, así que esa tarea sigue sin darse por cumplida.
- «La web usa HTTPS» y «los datos están en la Unión Europea» solo valen si el hosting lo cumple (Hiba).

**Ayuda de la herramienta.** Claude Code escribió la herramienta, el aviso, las pruebas y los textos, y comprobó que las pruebas detectan fallos. Yo pedí hacer la parte que nos toca; qué se pasa a Juan lo decido yo.

## 12 y 13 de diciembre de 2026 · Arreglos de la revisión del 10/12

El 10/12 pedí una segunda revisión, independiente, del controlador (PDF `revision_completa_controlador_10-12.pdf`, fuera del repositorio). Encontró 36 puntos: 5 críticos (C1 a C5), 8 importantes (I1 a I8), 19 menores (M1 a M19) y 4 mejoras (X1 a X4). El 12/12 se arregló primero C1 y después todo lo demás que es del controlador; el 13/12, la documentación y un guion que comprueba los arreglos. Lo que es de la vista, del modelo o del despliegue no se ha tocado: va en las instrucciones para cada compañero (PDF `instrucciones_equipo_13-12.pdf`, fuera del repositorio).

**Decisiones mías (12/12).**
- Las solicitudes de pedidos sin pagar se ven en el panel, marcadas (`pedido_estado: "pendiente_pago"`); no se pueden confirmar hasta el pago (409) y sí rechazar. Las de pedidos cancelados no salen, y cualquier acción sobre ellas responde 409.
- La nota media solo cuenta las valoraciones publicadas.
- Un pedido sin pagar se cancela a los 7 días y se borran sus fotos. Las citas y las reservas de socorrismo se admiten como mucho a un año vista.
- Los cambios del modelo (C4, I4, M3 y M15) los hace Jose; el controlador los usará cuando estén.
- La casilla de las condiciones será obligatoria cuando la vista la envíe (`CONDICIONES_OBLIGATORIAS` en `validadores/pedido.js`).
- El registro sigue respondiendo «Ya existe una cuenta con este correo» (M7): queda como limitación conocida en la lista de seguridad.

**Trabajo.**
1. **Cobros (C1, C2, M1, X1).** Solo se cobra lo que no está rechazado; si está todo rechazado, el pago responde 409. Una solicitud de un pedido sin pagar no se puede confirmar. No se crean ofertas del 100 % ni descuentos iguales o mayores que el importe de la reserva, un pedido de 0,00 € no se cobra y los descuentos se redondean bien al céntimo, nunca por debajo de 0.
2. **Accesos y sesiones (C3, M4).** Acceso de clientes: como mucho 10 fallos por equipo y 10 por cuenta cada 15 minutos, y un acierto ya no borra los fallos (antes, con una cuenta propia se podían probar contraseñas ajenas sin límite). Una cuenta con 10 fallos queda frenada 15 minutos, también para su dueño. Cambio de contraseña: 5 intentos cada 15 minutos, y al cambiarla se cierran las demás sesiones de la cuenta. Las sesiones caducan aunque se usen: a las 12 horas la del administrador y a los 7 días las demás.
3. **Abusos (I1, I2).** Topes nuevos en pedidos (5 por sesión y 20 por equipo cada hora), pagos (10 y 30 cada hora, también los rechazados) y encuestas (3 y 15 cada hora). Nombres y direcciones sin enlaces, para que nadie use los correos de la web para mandar publicidad a otros. Las subidas de fotos rechazadas también gastan cupo y solo se admiten dos subidas a la vez por equipo.
4. **Justificante, casillas y valoraciones (I3, I4, I5).** El PDF se titula «Justificante de pago FAC-…». El contacto exige aceptar la privacidad (400 junto a la casilla) y el pedido comprueba las condiciones si llegan. La nota media y el total de valoraciones solo cuentan las publicadas.
5. **Pedidos sin pagar y fechas (M3, M12).** Al arrancar y cada hora se cancelan los pedidos sin pagar de más de 7 días y se borran sus fotos de la base y del disco. La cita no admite un día pasado, una hora de hoy que ya pasó ni más de un año vista; Socorrismo, tampoco más de un año.
6. **Fotos (M11, M13).** Las fotos se guardan sin metadatos (posición GPS, fecha, cámara, XMP, IPTC y comentarios) y conservan la orientación y el perfil de color; también las de las obras, que son públicas. Las altas simultáneas en el carrito ya no pierden fotos.
7. **Seguridad y configuración (M9, M14, M15, M16, M18).** Los envíos que cambian algo solo se aceptan si el navegador dice que salen de esta web (si no, 403). En producción el servidor no arranca si un administrador tiene la contraseña de la antigua semilla (en desarrollo, avisa de cuál es). La base usa la zona horaria de la web. Con dos procesos a la vez, una factura no se duplica. `.env.ejemplo` explica todas las variables que lee el código y `package.json` pide Node.js 22.2 o posterior.
8. **Correo, PDF, chat, búsquedas y registros (M5, M6, M10, M17, X2, X4).** El formulario rechaza los correos que el servidor de correo no aceptaría (con tildes o espacios); el nombre del remitente sale con sus tildes y, si lleva comas, entre comillas; los avisos internos van en un correo por dirección, para que una dirección rechazada no deje sin aviso a las demás. Una palabra muy larga ya no para el servidor al hacer un PDF. El chat anónimo pasa a la cuenta también al iniciar sesión. En los buscadores, `%` y `_` se buscan tal cual. Los registros de errores ya no escriben el mensaje de la base ni datos personales. Se quitó un comentario desfasado.
9. **Pruebas (I6, M19).** Nueva batería `pruebas/arreglos.js`, con una parte por hallazgo, y cambios en las de antes: la prueba que daba por bueno el reinicio del freno (C3) ya no lo hace, la fecha se calcula en el momento y las esperas fijas que importaban se cambiaron por `hasta()`, que espera a que pase lo que se comprueba. El 13/12 se guardó en el repositorio el guion de mutaciones que pedía la revisión (`npm run mutaciones`): estropea a propósito 50 reglas de estos arreglos, una cada vez, en una copia temporal, incluidas las 6 que la revisión dejó sin prueba (importe del pago tomado de la petición, cita en un día pasado, archivo que no es una imagen, sesión nueva al entrar del administrador, confirmar sin mirar el estado y descuento que deja un importe negativo).
10. **Documentación (I7).** README, `controlador/pruebas/README.md`, los borradores de `informes/legal/` (fotos sin metadatos, pedidos sin pagar, justificante, IP y correo al entrar, caducidad de la sesión) y este informe, con las frases que la revisión encontró falsas corregidas (en las entradas del 9/12 y en los pendientes).

**Motivo.** La revisión encontró fallos que se notan en la demostración (cobrar lo rechazado, confirmar citas sin pagar, adivinar contraseñas de clientes) y puntos que pide la hoja de evaluación: validación en el servidor, seguridad y una documentación que diga la verdad.

**Comprobaciones reales.**
- `npm test`: 464 comprobaciones y ningún fallo (eran 347), en menos de un minuto, sobre bases temporales; mi base `monfergra` y `controlador/subidas/` quedaron como estaban.
- `npm run mutaciones` (13/12): las 50 mutaciones, cazadas todas, en unos 8 minutos. Antes, 45 de ellas se habían pasado con un guion previo sobre una copia del proyecto, también cazadas todas.
- En el navegador (13/12), con el servidor en el puerto 3222 y una base temporal: el panel no deja confirmar la cita de un pedido sin pagar (409, «El pedido aún no está pagado. Se podrá confirmar cuando se pague.»), ni una hora de hoy que ya ha pasado ni una cita a más de un año vista (400, con el mensaje junto al campo); una cita válida se confirma. La vista aún pone «Importe pagado» y ofrece «Confirmar» en la solicitud sin pagar (lo cambia Juan).

**Sin comprobar.**
- Nada de esto se ha probado en el hosting ni en MySQL 8: solo en mi equipo (Windows, Node.js 26, MariaDB 10.4). Los envíos desde otra web se imitaron con cabeceras, no con un navegador en otro dominio.
- Los frenos, la cola del carrito y la cancelación de pedidos viven en la memoria de un proceso: con varios procesos no valen (por eso el README pide uno solo).
- C4 y la fecha de aceptación de I4 esperan al modelo de Jose: hasta entonces, registrarse o hacer otro pedido sigue cambiando los datos de facturación de los pedidos anteriores, y la aceptación no queda guardada.
- La vista aún no enseña «Sin pagar», no manda `condiciones` y no tiene los botones nuevos; el correo real y la pasarela real siguen sin probarse.

**Ayuda de la herramienta.** Claude Code arregló el código, escribió las pruebas y el guion de mutaciones, comprobó que las pruebas notan cada arreglo y redactó la documentación y las instrucciones para el equipo. Las decisiones de arriba son mías; los topes y la caducidad de las sesiones los propuso la herramienta y están por revisar con el equipo.

## 13 de diciembre de 2026 · Pagos: importe confirmado y justificantes (C1-a y C1-b)

**Qué detectó Juan.** Si el administrador rechazaba una línea mientras el visitante tenía abierta la pasarela, el servidor podía cobrar 70 € aunque el visitante hubiera confirmado 120 €. Si la rechazaba después del pago, el histórico y el justificante regenerado podían mostrar 70 € aunque se hubieran cobrado 120 €. También detectó descuentos que redondeaban la reserva a cero.

**Decisiones de Marcos.** El visitante debe confirmar el importe. Sigue permitido rechazar una solicitud pagada sin devolución automática y se conserva lo cobrado con las columnas actuales. Los pedidos de 0,00 € siguen sin poder pagarse.

**Trabajo (ampliado el 14/12).**
1. **C1-a.** El pago exige `importe`. Dentro de la transacción se compara con el total calculado en el servidor. Si cambia, se devuelve 409 con el nuevo importe sin registrar un pago. Juan debe enviarlo desde la vista y pedir otra confirmación cuando cambie.
2. **C1-b.** El rechazo bloquea el pedido. Solo si ya estaba pagado se guardan la fecha y el administrador en `fecha_confirmacion` y `confirmada_por`. El histórico indica `cobrada` y el PDF usa las líneas cobradas y el importe del pago. Si no cuadran, se registra el aviso. Los rechazos anteriores sin marca no permiten reconstruir por sí solos cuándo se rechazó cada línea. Se adaptaron la herramienta de correo y los ejemplos de PDF.
3. **C1-c.** Al crear o editar una oferta se comprueba el importe tras redondear. Por ejemplo, el 99,99 % sobre 0,40 € deja cero y se rechaza. El administrador solo puede consultar el catálogo, no cambiar el importe del servicio. Las ofertas antiguas se mantienen.
4. **I4.** La vista ya envía las condiciones. Si faltan o no están marcadas, el servidor devuelve 400 junto a la casilla.
5. **Pruebas.** Se adaptaron las cuatro baterías y se añadieron seis mutaciones a las 50 anteriores.

**Comprobaciones reales.**
- `npm test`: 488 comprobaciones, 0 fallos (antes, 464), en menos de un minuto.
- `npm run mutaciones`: 56 de 56 cazadas (las 50 anteriores más C1a, C1b1, C1b2, C1b3, C1c e I4c), en unos 4 minutos y medio.

## 14 de diciembre de 2026 · El modelo pasa a Marcos: facturación en el pedido, fechas de aceptación, hora de la visita y claves únicas (C4, I4, M3 y M15)

**Trabajo.** Desde hoy llevo también el modelo con ayuda de Claude. Cada pedido conserva su facturación y pedir con cuenta ya no cambia el perfil. Se guardan las fechas de aceptación, las visitas usan `datetime` y cada pedido o solicitud admite un solo documento de cada tipo. Se actualizaron el SQL, el archivo del alojamiento, el diseño de Workbench y el controlador. El arranque indica qué falta y qué script importar. Detalle en [el informe del modelo](modelo-14-12.md).

**Motivo.** Evitar justificantes a nombre de otra persona, dejar constancia de las aceptaciones, conservar la hora local incluso después de 2038 e impedir duplicados con dos procesos.

**Comprobaciones reales de Claude.**

1. `actualizar_14-12.sql` sobre una base temporal con el modelo anterior y datos de ejemplo (un pedido de «Comunidad Las Dunas», visitas en julio de 2026 y en 2027, una factura y un presupuesto), importado dos veces: la primera sin errores, la segunda solo con avisos de «ya estaba». Los pedidos tomaron los datos de su visitante y las horas de las visitas (10:30 y 09:15) no cambiaron. Después, la estructura de esa base (columnas en el mismo orden, tipos, nulos, valores por defecto e índices) era **idéntica** a la de una base creada con el `monfergra.sql` nuevo. Las bases temporales se borraron.
2. `.mwb`: XML bien formado, 328 identificadores sin repetir y 620 referencias que apuntan a algo que existe. Comparado con la base: las 123 columnas (orden, tipo, longitud y nulos) y los 49 índices coinciden. El zip se abre bien. No se ha abierto en Workbench.
3. `npm test`: **521 comprobaciones, 0 fallos** (antes 488; 33 nuevas). Nuevas: la parte `facturacionEnElPedido` de `cuentas_y_documentos.js` (C4 e I4 de punta a punta: invitado que pide para una comunidad y se registra; cliente que pide para otra comunidad; panel; histórico de pagos; fechas de aceptación, con la de cada solicitud anterior a la del pedido), el caso del 14/12 en `arranqueYConfiguracion` (avisos, producción, script importado dos veces sin cambiar ningún valor de siete tablas salvo el relleno de los pedidos que no tenían datos de facturación, y aviso si una clave de `documento` existe pero no es única o tiene otras columnas), M3 en `fechasDeCitas` de `arreglos.js` (la hora se lee igual desde UTC y una cita de 2040 se guarda tal cual) y M15 en `facturaConDosProcesos` (ya sin claves provisionales: la base rechaza una segunda factura del mismo pedido y un segundo presupuesto de la misma solicitud).
4. Mutaciones: ahora son **75** (56 + 19 nuevas: C4a–C4d, I4d–I4i, A14a–A14e, U14, U14b, M3e y M15b; las del modelo estropean `monfergra.sql` o `actualizar_14-12.sql` en la copia). Resultado: **las 75 cazadas**, ninguna sobrevive (unos 9 minutos, con las dos pasadas limpias).

**Qué queda.** Abrir el diseño en Workbench y consultar a Juan las dos preguntas del informe. Los datos sobrescritos no se recuperan y las aceptaciones antiguas quedan sin fecha.

**Reparto.** Yo decido, reviso y hago los commits. Claude cambió el modelo, el `.mwb`, el script y el controlador, escribió las pruebas y mutaciones y realizó las comprobaciones. ChatGPT redactó el informe del modelo y su PDF y revisó el cambio. Vio que el arranque solo miraba el nombre de las claves y que tres pruebas podían ser más estrictas: arregló el arranque, reforzó esas tres pruebas, puso los números finales y regeneró los PDF. Claude lo comprobó.

## 14 de diciembre de 2026 (tarde) · Commit de Juan: correo del administrador, pedidos antiguos y Node 22

**Qué trajo Juan.** Los commits `6f42657` y `68e8232` incorporan las cabeceras, el correo opcional del administrador en el SQL y su consulta en `/auth/yo`. Juan avisó de siete fallos falsos al leer euros con Node 22.20 y de totales inferiores a lo cobrado en pedidos antiguos.

**Trabajo.** Se añadió el correo al diseño de Workbench, la actualización del 14/12 y el aviso de arranque. `crear-admin --correo` lo valida y guarda, también con `--sql`. Cambiar solo la contraseña conserva el correo. Las pruebas leen Windows-1252 con una tabla propia, sin cambiar la versión de Node. La prueba del aviso de rechazo ahora espera hasta 5 s a que llegue el correo porque el servidor lo envía después de responder y, con el equipo cargado, la prueba dio un fallo falso.

En un pedido pagado con un único pago aceptado, si el importe incluye todas las líneas y supera lo que suman las no rechazadas, el script marca con la fecha del pago las rechazadas sin fecha. Si se cobró solo lo que seguía vigente, no cambia nada. Los casos dudosos se listan para revisión. Claude comprobó que en la base local de Marcos había cero casos.

**Comprobaciones.** `npm test` dio 532 comprobaciones y 0 fallos (44 nuevas desde las 488). Se comprueban el correo por rol, el alta y el cambio de contraseña, la base desactualizada, pagos de 120, 70 y 100 € y la lectura de euros y comillas. Se cazaron las 82 mutaciones en unos 9 minutos, incluidas J14a–J14e y U14c–U14d.

**Sin comprobar.** Falta abrir el diseño en Workbench y revisar la base de Juan. No se ha probado en MySQL 8 ni en un alojamiento real.

**Reparto.** Marcos decide y hace los commits. ChatGPT hizo la integración y las pruebas nuevas. Claude revisó el trabajo y pasó las pruebas y mutaciones.

## Qué no se ha comprobado

- **Integración con la vista.** Comprobada el 9/12 en el navegador con el recorrido de visitante y el panel (ver arriba). Faltan las pantallas de cliente, de rechazar y completar, y el enlace del justificante, que aún no existen en la vista.
- **Pruebas automáticas.** `npm test` cubre la API, el correo, los PDF, las cuentas de cliente, `crear-admin`, la instalación en un hosting y los arreglos del 12/12, y `npm run mutaciones` comprueba que esas pruebas notan cada arreglo. No cubren las pantallas de la vista.
- **Seguridad en el servidor real.** Falta la revisión de Hiba y Javi sobre estos cambios (también los del 12/12) y probar el cifrado del correo con el servidor real.
- **Varios procesos.** Los frenos, la cola del carrito y la cancelación de pedidos sin pagar viven en un proceso; el despliegue tiene que usar uno solo.
- **Pasarela real y correo real.** No hay pasarela real; el correo se ha probado con servidores falsos. Con `npm run probar-correo` se puede probar con una cuenta real en cuanto exista.

- **Modelo del 14/12.** El ZIP y el XML se revisaron sin abrir el diseño en Workbench. La actualización se probó solo en MariaDB 10.4 de XAMPP. Faltan MySQL 8 (quitar los `IF NOT EXISTS` de columnas y claves) y un alojamiento real. Sin zonas horarias, convertir con `+01:00` una visita guardada con `+02:00` desplaza una hora la cita. En verano hay que ajustar el desfase. No se guarda la versión de los textos aceptados.

## Asuntos pendientes y decisiones

**Para Juan.** Si la cuenta no tiene correo, la cabecera debe mostrar el nombre. Completar la privacidad con los datos del cliente y acordar con él el texto de las condiciones de la reserva. Mantener los scripts y estilos en archivos externos.

**Para Jose.** El modelo pasa a Marcos el 14/12. Ya están las columnas de contacto del 09/12 y los cambios C4, I4, M3 y M15.

**Para Hiba.** De su revisión, los puntos 1 (semilla con la contraseña), 3 (secreto de sesión), 4 (cookie segura), 5 (sesiones en la base) y 7 (cabeceras) están hechos. Las pruebas de su lista que son del servidor (401 sin sesión, cierre de sesión, 409 al confirmar dos veces, 429 al sexto intento y el pago en producción) están cubiertas por `npm test`. Su informe de hosting se contrastó con el controlador el 9/12 (sección de ese día), pero se pasó por chat y no está en el repositorio: falta subirlo a `sistemas/` y poner al día `sistemas/revision-seguridad.md`. Para importar hay que usar `modelo/monfergra_hosting.sql` y `controlador/bd/servicios_produccion.sql`, no `monfergra.sql`, y el administrador se puede crear con `npm run crear-admin -- --sql` si no hay consola. En el servidor: un solo proceso de Node, `TZ=Europe/Madrid`, `PROXY` solo si hay un proxy delante y `CARPETA_SUBIDAS` fuera del código. El despliegue es suyo. Usuario de la base en producción solo con `SELECT, INSERT, UPDATE, DELETE` (README, punto 4).

**Para Javi.** Repetir con la versión del 12/12 los ataques de la revisión (acceso de clientes, topes de pedidos y pagos, subida de fotos y envíos desde otra web), contrastar la lista de seguridad de clase (con la limitación del registro, M7) y pasar las pruebas de accesibilidad y el recorrido del equipo. Detalle en el README y en el PDF de instrucciones.

**Para el equipo.** Decidir los adjuntos en `mensaje_chat`, el teléfono en `conversacion`, el técnico de la cita y el texto y la visibilidad de las obras (publicadas u ocultas). Decidir qué cinco tareas de valor añadido se declaran (de las 8 de la hoja solo cuentan 5; la revisión del 09/12 recomienda AJAX y JSON, pago, cita, responsive, y PDF y correo) y si los PDF deben valer como factura (hoy son justificantes de pago de reservas, sin IVA desglosado). Ya está decidido (12/12): la nota media solo con las valoraciones publicadas; las solicitudes sin pagar se ven marcadas y no se confirman; un pedido sin pagar se cancela a los 7 días, y las citas y reservas se admiten como mucho a un año vista. Fijar la pasarela de pago real, que necesita las claves de la entidad (el punto de enlace es `cobrar()` de `pagoControlador.js`), y la cuenta de correo, el NIF y la dirección de la empresa para los PDF. Son los mismos datos que necesita el texto de privacidad (`informes/legal/borrador-textos-legales.md`, sección 2).

**Mío.** Abrir `modelo/monfergra.mwb` en Workbench. Preguntar a Juan si el primer pedido debe rellenar el NIF y la dirección cuando el perfil está vacío y si hay que guardar qué versión de los textos legales se aceptó. Probar el correo con la cuenta real (`npm run probar-correo`). Revisar con el equipo las decisiones de diseño y los topes. Rechazar una solicitud no devuelve el dinero: hay que decidir cómo se hará con la pasarela real.

**Seguridad antes de producción.** En el servidor real no cargar las semillas, crear el administrador con `npm run crear-admin`, poner `NODE_ENV=production` con un secreto propio, configurar HTTPS (y `PROXY` si hay proxy), rellenar `CORREO_*` y `EMPRESA_*`, y usar la pasarela real o `PASARELA_DEMO=si`. Un solo proceso de Node, `TZ=Europe/Madrid` y ningún administrador con la contraseña de la antigua semilla (si no, el servidor no arranca). Pasos completos en el README.

## 15 de diciembre · base de datos v2

Marcos pidió rehacer la base para conservar lo que se contrató y lo que se cobró. El perfil queda en `cliente` y la facturación en cada pedido. Las solicitudes distinguen ahora cobro, confirmación, rechazo y finalización. Los documentos se numeran por tipo y año. Se registran también las acciones y el resultado de cada correo.

Claude diseñó la v2 y revisó cada fase. ChatGPT preparó el esquema, la migración, las semillas y los cambios del controlador sin cambiar lo que espera la vista. Adaptó las pruebas, las mutaciones, el modelo de Workbench y la documentación. Tras la primera pasada, separó el correo del acceso a la base, corrigió el registro cuando desaparece el documento y cerró el proceso de pruebas. Claude corrigió las dos últimas líneas de las pruebas, una referencia ambigua al correo y la ordenación de un `ENUM`.

Claude comprobó en MariaDB que `probar_10A.js` dio 247 comprobaciones y 0 fallos. `npm test` terminó solo con 606 comprobaciones y 0 fallos en unos 1 min 28 s. `npm run mutaciones` cazó 95 de 95 en 10 min 10 s.

**La base real sigue en v1.** Claude probó una copia. Se detuvo con `ck_falta_actualizar_14_12` porque faltaban las dos actualizaciones. Tras aplicarlas, migró bien. En la real hay que parar la web, hacer una copia externa, aplicar `actualizar_09-12.sql` y `actualizar_14-12.sql`, y después `migrar_a_v2.sql`. Se cierran las sesiones y se pierden los carritos abiertos. Detalles y límites en [el informe del 15/12](modelo-15-12.md).

## 16 de diciembre · Respuestas de Juan sobre la v2

La web anota las devoluciones hechas fuera del sistema. Solo un administrador puede marcar una solicitud rechazada y cobrada. Se conservan el importe y el justificante originales. El panel ve la fecha y el responsable. En «Mi área» se muestra solo la fecha.

El controlador aplica los plazos al arrancar y cada hora. Los pedidos cerrados se conservan seis años desde la fecha más reciente. Los contactos, chats, correos y la actividad ordinaria se conservan un año. Se excluyen cuentas, encuestas y obras.

Juan aceptó los criterios de conservación y confirmó que las devoluciones no llevan aviso por correo. En la Tarea 11B se corrigieron dos detalles. Las solicitudes pendientes de pedidos cancelados por impago ya no impiden el borrado al superar los seis años. La actividad `documento.anular` se conserva seis años para explicar los números anulados de la serie de justificantes. Se añadieron pruebas y las mutaciones R12 y R13.

El justificante muestra «Total (IVA incluido)». Si falla el guardado del PDF se anota el número anulado y el motivo. Las valoraciones siguen abiertas y solo cuentan las publicadas.

ChatGPT actualizó el esquema, el controlador y el modelo de Workbench. Preparó la actualización del 16/12 para las v2 ya instaladas y regeneró la migración desde v1 y el SQL de hosting. Añadió pruebas de devolución simultánea, conservación, archivos, actualización y privacidad de `/auth/yo`, junto con las mutaciones R1 a R11.

**Pruebas del 16/12.** Claude pasó `npm test`: 644 comprobaciones y 0 fallos, y `npm run mutaciones` cazó 106 de 106. Tras los arreglos de conservación que señaló Juan (cancelados por impago y `documento.anular`), 647 comprobaciones, 0 fallos, y 108 de 108 mutaciones. No quedaron bases ni usuarios de prueba.

## 18 de diciembre · Ensayo de despliegue en local

Antes de publicar, Claude siguió `sistemas/despliegue.md` en una copia limpia de `main` (0333c8d), con base, usuario y carpeta de subidas temporales, borrados al terminar. ChatGPT escribió el script de comprobaciones (`encargo-chatgpt/ensayo_despliegue.js`, fuera del repositorio) y puso al día el README.

- **Base:** `monfergra_hosting.sql` se importa en una base vacía. El usuario de la web solo tiene `SELECT, INSERT, UPDATE, DELETE` y no puede borrar tablas. `servicios_produccion.sql` falla a propósito con los marcadores y entra con importes de prueba.
- **Código:** `npm ci` sin vulnerabilidades. En producción el servidor no arranca con un `SESION_SECRETO` débil ni con una base a la que su usuario no tiene acceso. Avisa de `PASARELA_DEMO=si` y del correo en modo archivo.
- **Administrador:** se crea con `npm run crear-admin` y también con `--sql` importado con el usuario de permisos mínimos.
- **Lista de después de publicar:** 54 comprobaciones y 0 fallos. Incluye salud, cabeceras (CSP, `nosniff`, HSTS con HTTPS), cookie `HttpOnly`, `Secure` y `SameSite=Lax`, archivos del controlador no accesibles, compra con pago de demostración y justificante, confirmación de una visita y una reserva con sus PDF, los correos `.eml` y el 401 y 429 del acceso. Con una contraseña mala el script falla, como debe.
- **Copia de seguridad:** volcado de la base y copia de la carpeta de subidas, restaurados en otra base. Las tablas coinciden en filas y suma de control. Un servidor sobre la copia deja entrar al administrador y sirve los mismos PDF.

**Queda para el hosting real:** certificado y redirección a HTTPS, correo SMTP de verdad (`npm run probar-correo`), copias del panel y MySQL 8, aún sin probar. Faltan las decisiones externas: quién contrata el hosting, los importes reales, la cuenta de correo y los datos de empresa y textos legales.

## 18 de diciembre · Evaluación final: idiomas, servicios en el panel y ofertas

Marcos pidió terminar todo lo que pide la hoja «EVALUACIÓN FINAL TEC WEB». Claude la repasó criterio a criterio y solo faltaba la web multi-idioma, que el equipo había marcado como «ESTA». También se añadió el cambio de importes desde el panel, porque hasta ahora solo se podían cambiar en la base. ChatGPT programó las dos partes a partir de un encargo de Claude, y Claude revisó y probó el resultado. Los cambios de la vista están en el diario de Juan.

- **Servicios.** Rutas nuevas: `GET /api/admin/servicios` y `PATCH /api/admin/servicios/:id`, en `rutas/admin.js`, `validadores/servicio.js`, `servicioControlador.js` y `servicioModelo.js`. Solo se puede cambiar `importe_fijo`. La transacción bloquea el servicio y sus ofertas con `FOR UPDATE`. Si con alguna oferta activa o programada la reserva saldría gratis, responde 400. Cada cambio se anota en `actividad` (`servicio.importe`) con los dos importes. Los pedidos ya creados conservan su importe; un carrito abierto toma el nuevo al confirmar el pedido.
- **Arreglo de Claude en ofertas.** Al revisar el encargo apareció un caso real. Si se bajaba el importe con una oferta quitada, al reactivarla la reserva salía gratis. Además, una oferta y un cambio de importe hechos a la vez podían cruzarse. Ahora, al crear, editar o reactivar una oferta, el importe se comprueba dentro de la transacción y con la fila del servicio bloqueada (`ofertaModelo.js`). Si la reserva saldría gratis, no se escribe nada y se responde 400 al crear o editar y 409 al reactivar (`ofertaControlador.js`). Hay una prueba nueva en `arreglos.js` y la mutación S15c.
- **Pruebas.** `npm test`: 678 comprobaciones y 0 fallos (antes, 647). Mutaciones: 111 de 111 cazadas, incluidas las nuevas S15a, S15b y S15c.
- **Navegador.** Se probaron el panel de servicios (errores, guardado, foco y pantalla de 375 px), la reactivación bloqueada con su mensaje y el modo de demostración. También una compra en la que el administrador subió el importe entre el carrito y el pago: la pasarela lo avisó y el pago simulado fue el importe nuevo.
- **Documentación.** Se actualizaron el README (idiomas, servicios y reactivación de ofertas) y `sistemas/despliegue.md` y `sistemas/entorno-comun.md` (20 tablas, no 18). Además, la nueva `informes/guia-evaluacion-final.md` recorre cada criterio de la hoja con su guion de demostración.
- **Base local migrada a la v2.** Con permiso de Marcos, Claude hizo antes una copia externa con `mysqldump`. La restauró en una base temporal y comprobó que las 19 tablas eran idénticas. En esa copia ensayó la actualización del 14/12 (la del 09/12 ya estaba) y `migrar_a_v2.sql`. Con el servidor arrancado contra la copia, solo avisó de la contraseña antigua del administrador. Después aplicó lo mismo a `monfergra`. No hubo errores, la estructura quedó idéntica a la de una instalación v2 nueva, todas las tablas conservan sus filas y se guardan las 18 tablas `v1_*`.

**Queda:** que Marcos cambie la contraseña del administrador «admin» con `npm run crear-admin` y, cuando todo esté comprobado, borre a mano las tablas `v1_*`. Juan y el cliente tienen que dar los importes reales, los datos de la empresa y los textos legales. Hiba tiene pendientes el hosting y MySQL 8, y falta la cuenta SMTP. No se ha subido nada: el commit y el push los hace Marcos.

## 18 de diciembre · Mi área del cliente como en los mockups

Marcos pidió completar la ventana de cliente como en los mockups de Figma, «tanto vista como controlador, como modelo si hiciese falta». Claude leyó los mockups, escribió los encargos (Tareas 16 y 17) y revisó y probó el resultado. ChatGPT programó los cambios. Los de la vista están en el diario de Juan. El modelo no cambia.

- **Controlador.** `GET /api/mi/solicitudes` admite además `servicio`, `desde` y `hasta` (AAAA-MM-DD, ambos días incluidos). Un valor no válido o un rango al revés responde 400 con `campos` (`clienteControlador.js`, `solicitudModelo.js`). `GET /api/mi/documentos` añade a cada documento la lista `servicios`: en el justificante, las solicitudes cobradas, y en la cita, su solicitud (`documentoModelo.js`, `documentoControlador.js`).
- **Pagar un pedido pendiente desde Mi área.** No hizo falta tocar el servidor: `pedidoPropio` ya acepta el pedido del cliente con sesión aunque se creara en otra sesión, y sigue rechazando el de otra persona (404). La vista enlaza a `index.html?pagar=<id>#pago`.
- **Pruebas.** `npm test`: 692 comprobaciones y 0 fallos (antes, 678). Mutaciones: 113 de 113 cazadas, incluidas las nuevas S16a (sin el filtro de servicio) y S16b (sin los servicios de los documentos).
- **Navegador.** Claude probó Mi área en un servidor local (puerto 3222) con una base temporal `monfergra_pruebas_*`: presupuestos, histórico con filtros y páginas, documentos, chat, datos y contraseña, en los dos idiomas, a 375 px y con teclado. Encontró cinco fallos de la vista: el foco se perdía, el chat no avisaba, un error salía repetido, faltaba «Saltar al contenido» y el aviso de pago llevaba a un carrito vacío. ChatGPT los corrigió en la Tarea 17 y Claude repitió las pruebas, con un pago simulado completo desde Mi área. Todo pasó.

**Queda:** que Marcos decida qué hacer con «Persona de contacto» del mockup (necesitaría una columna nueva en `cliente`) y que Juan diga si quiere publicar WhatsApp y un teléfono de urgencias. No se ha subido nada: el commit y el push los hace Marcos.

## 18 de diciembre · Persona de contacto en Mis datos

Marcos decidió añadir a Mis datos el campo «Persona de contacto» del mockup («Sí, añádelo»). Claude escribió el encargo (Tarea 18), revisó el código y lo probó. ChatGPT lo programó. Los cambios de la vista están en el diario de Juan.

- **Modelo.** Nueva columna `cliente.persona_contacto` (`varchar(100)`, opcional), justo después de `nombre`. Para una v2 que ya existe está `modelo/actualizar_18-12.sql`: añade la columna y deja `NULL` en las cuentas que ya hay. Si se importa dos veces, el control `ck_ya_existe_persona_contacto` lo para antes de tocar la tabla. `monfergra.sql`, `migrar_a_v2.sql`, `monfergra_hosting.sql` y `monfergra.mwb` ya la traen (20 tablas y 169 columnas).
- **Controlador.** `GET` y `PUT /api/mi/datos` admiten `persona_contacto`, con hasta 100 caracteres y sin espacios a los lados. Si se deja vacío, se guarda `NULL`. Solo lo ve el propio cliente: el panel no muestra perfiles. Al arrancar, `servidor.js` comprueba la columna y, si falta, dice qué actualizaciones importar y en qué orden. En producción no arranca. Claude solo retocó el estilo de dos líneas de `servidor.js`.
- **Ensayo con la base de Marcos.** Claude copió `monfergra` con `mysqldump` en una base temporal, sin cambiar la original, y aplicó allí el script. La columna quedó en su sitio y los 2 clientes, con `NULL`. Las demás tablas no cambiaron (misma suma de comprobación). La segunda importación se paró sin tocar nada y el servidor volvió a arrancar sin avisos de esquema.
- **Pruebas.** `npm test`: 706 comprobaciones y 0 fallos (antes, 692). Mutaciones: 119 de 119 cazadas (antes, 113), incluidas las nuevas S18a a S18f.
- **Navegador.** Claude probó Mis datos en el puerto 3222 con una base temporal: guardar, recargar, Cancelar, vaciar, el límite de 100 caracteres, los dos idiomas, el teclado y 375 px. Todo pasó.

- **Base local de Marcos.** Con su permiso, Claude hizo una copia (`copias_bd/monfergra_antes_18-12.sql`, fuera del repositorio) e importó `modelo/actualizar_18-12.sql` una vez en `monfergra`, sin errores. La columna quedó tras `nombre`, los 2 clientes con `NULL`, los pedidos y las solicitudes sin cambios, y el servidor de desarrollo arranca sin aviso de esquema.

**Queda:** Juan debería revisar la fila de privacidad de la cuenta de cliente. No se ha subido nada: el commit y el push los hace Marcos.
