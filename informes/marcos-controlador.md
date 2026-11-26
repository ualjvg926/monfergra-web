# Informe individual de Marcos · Controlador de MONFERGRA

Mi responsabilidad es el controlador y la lógica de negocio: API REST, sesiones y roles, carrito, pedidos, pago, citas y las operaciones asíncronas entre la vista y la base de datos. Trabajo con ayuda de Claude Code. En cada apartado distingo lo que decidí o probé yo y lo que implementó la herramienta. Todo el código está en `controlador/`. No se ha modificado nada de `vista/` ni del modelo de Jose.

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

## Qué no se ha comprobado

- **Integración con la vista.** Ningún endpoint nuevo se ha probado desde las pantallas de Juan ni en navegador. Todo se probó con `curl`.
- **Pruebas automáticas.** No hay una batería de pruebas guardada; las comprobaciones fueron manuales.
- **Seguridad en el servidor real.** Falta la revisión de Hiba y Javi.
- **Pasarela real, correo y PDF.** No existen todavía.

## Asuntos pendientes y decisiones

**Para Juan.** Cambiar los nombres de campo de contacto (`nombre`, `contacto`, `mensaje`) y encuesta (`puntuacion`, `servicio_id`). La encuesta necesita un desplegable de servicio. Enviar las fotos al endpoint propio tras crear la línea. En el pago, reintentar sobre el mismo `pedido_id`. Hay que acordar el texto de error de «fecha de inicio anterior a hoy».

**Para Jose.** Columnas o cambios que necesita el modelo: `obra_realizada.destacada`, `documento.emitido_por` que admita nulo, un campo para adjuntos en `mensaje_chat`, teléfono en `conversacion` y un campo de técnico en la cita.

**Para el equipo.** Elegir los tres valores añadidos (correo y PDF son los que ya encajan), decidir si la nota media cuenta todas las valoraciones o solo las publicadas, y fijar la pasarela de pago real y el hosting.

**Mío.** Correo de confirmación de cita, PDF de presupuestos y facturas, y login de cliente y «Mi área» (fase 2).

**Seguridad antes de producción.** Cambiar la contraseña del administrador de prueba (`controlador/bd/semilla_admin_local.sql`), desactivar la pasarela simulada y fijar un secreto de sesión propio.
