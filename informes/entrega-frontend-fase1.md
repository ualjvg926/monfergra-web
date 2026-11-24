# MONFERGRA · Entrega del frontend de fase 1

Documento para Juan (vista), Marcos (controlador), José (modelo), Javi (pruebas) e Hiba (seguridad). Compartid este documento junto con la misma revisión del repositorio. El proyecto usa HTML, CSS y JavaScript nativos. El servidor Express sirve directamente vista/. El área privada del cliente corresponde a la fase 2.

## Dos formas de probarlo

- Demostración: abrir vista/index.html o su versión en GitHub Pages. Los formularios funcionan con datos ficticios. En admin.html, elegir «Explorar el panel con datos ficticios». Para ver encuestas, pagos de prueba y obras destacadas entre páginas, usar el mismo origen y la misma pestaña (preferiblemente HTTP). La demostración de administración usa solicitudes precargadas.
- Integración: arrancar el controlador con su configuración de sesión y MariaDB. Abrir /index.html o /admin.html desde ese servidor, normalmente localhost:3000. Evitar introducir credenciales reales en la copia estática. La vista comprueba /api/salud y conserva el modo local si no detecta la API al abrir la página.

## Cambios y responsabilidades

| Recorrido | Implementación entregada | Falta para uso real |
|---|---|---|
| Inicio, Empresa, servicios y galerías | Navegación por fragmentos, imágenes de la propuesta, galerías y presupuesto del servicio elegido. En demo se muestran obras añadidas desde Administración. | MONFERGRA debe facilitar certificados, contactos, títulos y años autorizados. Conectar contenido publicado por el servidor. |
| Presupuestos y carrito | Obras y Piscinas comparten los campos del validador. Socorrismo recoge dirección, fechas, horario y observaciones. El modo estático contiene los tres servicios en memoria. Con API, carga y modifica el carrito de sesión. | El controlador actual rechaza Socorrismo y carece de subida de fotos. Acordar validación y almacenamiento antes de habilitar esas operaciones. |
| Facturación y pago | Resumen, datos de facturación, simulación de rechazo, reintento y justificante de prueba. El rechazo conserva el carrito. Probar con datos ficticios. | Crear pedido, fijar el importe de reserva, integrar pasarela y confirmar en servidor. La simulación nunca cobra ni convierte el carrito del servidor en pedido. |
| Contacto y encuesta | Formulario de contacto validado, puntuación 1–5 y comentario opcional. El panel demo calcula la media de las respuestas de la pestaña. | El contacto solo valida. Acordar entrega de mensajes, persistencia de encuestas y publicación de opiniones. |
| Acceso y solicitudes de Administración | Acceso real con sesión, listado de pendientes y confirmación de visita para presupuestos. Socorrismo se confirma sin visita. Búsqueda e histórico consultan los estados del controlador. | Verificar con MariaDB, gestionar las fotos y completar el correo de confirmación. |
| Contenidos, WhatsApp, encuestas y pagos | Alta de obra con servicio, título, año, foto y marca de destacado. Conversación ficticia y consultas de encuestas y pagos simulados. | Definir rutas, permisos y persistencia. Configurar la cuenta de WhatsApp con el cliente. |

## Contrato existente

Todas las rutas parten de /api. Las respuestas correctas llevan ok y data. Los errores llevan ok:false, error y, para validación, campos con los nombres de los controles.

| Método y ruta | Entrada o resultado usado |
|---|---|
| GET /salud y GET /servicios | Comprobar disponibilidad y obtener id, nombre, tipo_solicitud e importe_fijo. No fijar IDs en la vista. |
| GET /carrito | data.lineas y total_lineas en la sesión del visitante. |
| POST /carrito | servicio_id, nombre, telefono, correo, localidad, descripcion, privacidad. Devuelve línea con id. |
| DELETE /carrito/:id | Eliminar por ID de línea, distinto del ID de servicio. |
| GET /auth/yo, POST /auth/admin/login, POST /auth/logout | Ver rol; iniciar con usuario y contrasena; cerrar sesión. |
| GET /admin/solicitudes?estado=… | Admite pendiente, confirmada, completada y rechazada. Consultar con sesión de administrador. |
| PATCH /admin/solicitudes/:id/confirmar | Presupuesto: fecha_hora en formato YYYY-MM-DDTHH:mm. Socorrismo: objeto vacío. Los conflictos devuelven 409. |

## Pruebas para el equipo

1. Javi: en móvil y escritorio recorrer cada servicio con teclado. Enviar vacío, corregir un campo, comprobar que el resto conserva su valor y que el foco llega al primer error. Probar fechas invertidas en Socorrismo.
2. Marcos y José: con catálogo y BD de desarrollo, añadir dos presupuestos, recargar, retirar uno y verificar que la sesión conserva el otro. Probar un servicio inexistente. Crear las tablas antes de cargar las semillas.
3. Juan y Javi: en demo, probar un pago rechazado, reintentar y aprobar. Valorar el servicio y visitar el panel de demostración en la misma pestaña. Añadir una obra destacada y volver al inicio.
4. Hiba y Marcos: verificar con sesiones de prueba que el servidor exige el rol administrador, que la sesión caducada vuelve al acceso y que la segunda confirmación de una solicitud ya resuelta se rechaza.
5. Equipo: cuando exista creación de pedidos, repetir visitante → carrito → pedido → solicitud pendiente → cita → recarga con datos guardados. Solo entonces dar por verificado el recorrido real completo.

## Texto para pegar a la IA del equipo

Lee AGENTS.md, README.md y este documento. Inspecciona el código actual antes de editarlo: las rutas bajo controlador/rutas, el formato en controlador/respuestas.js, los validadores y las consultas de los modelos. Trabaja en la capa que tiene asignada mi integrante del equipo. Conserva las rutas y campos que la vista ya consume. Si una función solo existe en modo demo, identifica qué entrada, respuesta y error necesita para funcionar con el servidor y acuerda el contrato antes de sustituir la simulación. No uses importes de semilla como precios reales ni copies contraseñas al cliente. Prueba el recorrido desde su pantalla, incluye un error recuperable y una recarga, y registra qué se comprobó con datos reales de desarrollo y qué sigue simulado.

## Verificación de esta entrega

En Edge sin interfaz se probó añadir un presupuesto local, detectar facturación incompleta, simular rechazo y aprobación, registrar una encuesta, abrir el panel ficticio y buscar sus dos solicitudes. Se comprobó la sintaxis de los scripts. Quedan por verificar MariaDB, las integraciones externas, la revisión visual completa en dispositivos y las pruebas manuales de teclado del equipo.
