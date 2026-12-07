# MONFERGRA · Informe de cambios (7 de diciembre de 2026)

Equipo 10 · Tecnologías Web · Subproblema 5. Parte de la revisión externa del 2/12 sobre el repositorio.

## 1. Resumen

La vista ya está conectada con el controlador en los recorridos de visitante y administración. De los 11 puntos de la revisión, **la parte de la vista queda hecha**; los puntos 6 y 8, y parte del 4, son del servidor y siguen pendientes.

## 2. Avances del equipo

| Quién | Fecha | Aportación en el repositorio |
|---|---|---|
| Marcos | 23–26/11 | API del controlador (Node.js y Express). |
| Hiba | 2/12 | Carpeta `sistemas/`: entorno común, informe y revisión de seguridad (9 hallazgos pendientes). |
| Marcos | 4/12 | Modelo de datos corregido y obras destacadas en la API. |
| Juan | 7/12 | Cambios de la vista descritos en este informe. |

A 7/12 no había nada posterior al 4/12 en GitHub.

## 3. Puntos de la revisión

| # | Punto | Estado | Qué se ha hecho |
|---|---|---|---|
| 1 | Contacto y encuesta sin conectar | Hecho | Campos `nombre`, `contacto`, `mensaje`; encuesta con `puntuacion` y desplegable de servicio. |
| 2 | Pedido y pago solo simulados en la vista | Hecho | La vista crea el pedido y registra el pago. La pasarela del servidor sigue siendo simulada. |
| 3 | Bloqueo de fotos | Hecho | Las fotos se suben; si el servidor las rechaza, la solicitud no se queda a medias. |
| 4 | Se pierden datos de contacto | **Parcial** | La facturación se rellena con el contacto de la primera solicitud. El servidor sigue descartando el contacto de cada una. |
| 5 | Carrito desincronizado | Hecho | Con servidor, manda el carrito de la sesión. |
| 6 | Un solo pedido por sesión | **Pendiente (Marcos)** | La vista avisa si hay un pedido sin pagar, pero no lo soluciona. |
| 7 | Administración en demo | Hecho, salvo el chat del visitante | Obras, ofertas, encuestas, contactos, conversaciones e históricos conectados. |
| 8 | Configuración antes de producción | **Pendiente (Marcos y Hiba)** | Sin cambios. |
| 9 | Contenido provisional | **Parcial** | Quitada la foto repetida y descritas las imágenes. Siguen siendo ilustrativas hasta tener obras reales. |
| 10 | Accesibilidad | Hecho | Errores anunciados y enlace «Saltar al contenido». |
| 11 | `package-lock.json` vacío | Hecho | Borrado. |

Sobre la duda de la revisión: **el carrito y el pago se mantienen**. La propuesta de diseño dice que sirven para cobrar un importe fijo (visita técnica o reserva del socorrista).

## 4. Mejoras añadidas según la propuesta y el subproblema 5

- Menú lateral del panel con submenús y un tercer nivel, desplegables y retráctiles.
- Indicador de pasos: Carrito, Tus datos, Pago y Confirmación.
- NIF (opcional) y casilla de condiciones al confirmar el pedido; privacidad en Contacto.
- Resultado del pago con número de operación, importe, fecha y botón de justificante (impresión o PDF).
- Inicio con nota media, nota por servicio, últimas opiniones y ofertas del momento.
- Importe de la visita o de la reserva en cada formulario.
- Panel con contadores, «Pendiente hoy» y accesos rápidos.

**Filtros de entrada.** La vista valida para ayudar al usuario (obligatorios, correo, teléfono, NIF, fechas, tipo y tamaño de fotos) y el servidor vuelve a validar, que es lo que protege. Los textos se muestran con `textContent`, sin interpretar HTML.

## 5. Qué se ha comprobado

En el navegador, con las rutas, validadores, sesiones y subida de archivos reales del controlador, **sustituyendo la base de datos por datos en memoria** (en este equipo no hay MariaDB):

- Visitante: errores de contacto y encuesta, presupuesto con foto, foto falsa rechazada, socorrismo con fecha pasada, pedido, pago rechazado, reintento y aprobado.
- Administración: acceso incorrecto y correcto, confirmación de socorrismo y de cita, buscador, respuesta en una conversación, contacto respondido, alta, edición y destacado de obra, alta y retirada de oferta, publicación de opinión e históricos.
- Demostración sin servidor y vista móvil de 375 px sin desbordes.

**Sin comprobar:** las consultas SQL contra MariaDB, el recorrido solo con teclado, un lector de pantalla, la impresión del justificante, el borrado de obras con servidor, la edición de una oferta y GitHub Pages.

## 6. Pendiente

**Marcos**
- Permitir más de un pedido sin pagar por sesión (punto 6).
- Guardar el nombre, correo y teléfono de cada solicitud (punto 4). En la prueba, una solicitud de socorrismo quedó a nombre de quien hizo el presupuesto.
- Ruta para que el administrador vea las fotos de una solicitud (la propuesta las pide en «Confirmar presupuesto»).
- Secreto de sesión, cookie `secure`, `trust proxy` y almacén de sesiones (punto 8).

**Jose**
- Modelo para el contacto por solicitud, y texto y estado publicado/oculto de las obras (hoy solo se pueden borrar).

**Hiba**
- La contraseña del administrador de prueba está en un comentario de `semilla_admin_local.sql` y el repositorio es público.

**Javi**
- Repetir el recorrido completo con XAMPP y con teclado.

**Decidir entre todos (o con MONFERGRA)**
- Teléfono, WhatsApp, correo, textos legales, condiciones de la reserva y certificados.
- Importes reales y títulos, años y fotos de las obras.
- WhatsApp o chat interno: la propuesta habla de WhatsApp y el servidor tiene un chat propio. El panel ya lo muestra, pero el visitante no tiene pantalla para escribir.
- Si el NIF es obligatorio y la nota media cuenta todas las valoraciones.
- Pestaña «Noticias» de la propuesta: no existe en el servidor.

## 7. Autoría

Juan encargó la revisión y las correcciones y aprobó la descarga de dependencias para las pruebas. Claude Code contrastó la revisión con el código, programó los cambios de la vista, los probó y redactó este informe. El controlador, el modelo y la configuración no se han modificado.
