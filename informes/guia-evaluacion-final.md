# Guía para la evaluación final · MONFERGRA · 18/12/2026

Esta guía sigue la hoja «EVALUACIÓN FINAL TEC WEB» criterio a criterio. Para cada uno indica dónde está en la web y cómo enseñarlo en uno o dos minutos. La preparó Claude, por encargo de Marcos, con las pruebas del 18/12. ChatGPT programó la versión en inglés y la sección de servicios del panel.

## 1. Cómo queda cada criterio

| Criterio (peso) | Estado | Dónde se ve |
| --- | --- | --- |
| MVC (obligatorio, no puntúa) | Hecho | `modelo/` (esquema SQL), `controlador/` (rutas, controladores, validadores y `modelos/` con todo el SQL) y `vista/` |
| Filtros de entrada y mensajes de error (0,05) | Hecho | Mensajes junto a cada campo en todos los formularios, y la misma comprobación en el servidor (`controlador/validadores/`) |
| Administrador: alta, modificación, borrado y listados (0,1) | Hecho | Panel `admin.html`: ofertas, obras, servicios, solicitudes, mensajes, encuestas, buscador e históricos con filtros |
| Al menos 5 elementos de seguridad (0,05) | 12 elementos | `sistemas/revision-seguridad.md` |
| PDF desde la base y envío por correo («ESTA») | Hecho | Justificante de pago y confirmación de cita en PDF, adjuntos al correo del cliente |
| Pago del carrito anotado en las tablas («ESTA») | Hecho, con pasarela simulada | Tablas `pedido`, `solicitud`, `pago`, `documento` y `actividad` |
| Web multi-idioma («ESTA») | Hecho el 18/12 | Botones «Español» y «English» en la cabecera |
| Cookies y política de privacidad («ESTA») | Hecho, faltan los datos de la empresa | Aviso de cookies y `privacidad.html` con la tabla de cookies |
| AJAX con JSON («ESTA») | Hecho | Todas las llamadas a `/api/…` devuelven JSON |
| Accesibilidad WAI («ESTA POSIBLE») | Reserva | `informes/accesibilidad-final.md` (11/12) |
| Responsive («ESTA POSIBLE») | Reserva | `informes/responsive-final.md` (11/12) |
| Reserva de cita («ESTA NO SE PUEDE») | No se presenta | Decisión del equipo en la hoja |
| Evaluación del cliente (0,1) | Depende de la demostración | Guion del apartado 3 |

La hoja solo valora 5 de las 8 tareas de valor añadido. Se presentan las cinco marcadas «ESTA». WAI y responsive quedan de reserva por si el evaluador pregunta.

## 2. Antes de empezar

1. **Base de datos.** La web necesita la base v2. La base local `monfergra` del ordenador de Marcos ya está en la v2: se migró el 18/12, con una copia de seguridad previa guardada fuera del repositorio. Si otro ordenador aún tiene la v1, sigue el README («Si ya tienes una base v1»). Si la demostración es en el hosting, la base del panel ya debe estar en la v2.
2. **Arranque en local.** Arranca MySQL desde XAMPP y ejecuta `npm run dev` en `controlador/`. La web queda en `http://localhost:3000`. Si falta algo importante, el servidor lo dice al arrancar.
3. **Pago.** En desarrollo, `PASARELA=simulada`. En el hosting, `PASARELA_DEMO=si`. No se cobra nada y el justificante lo indica.
4. **Correo.** Con una cuenta real, `CORREO_MODO=smtp` y los datos `SMTP_*` y `CORREO_DE` en el `.env` (nunca en Git). Pruébalo la víspera con `npm run probar-correo -- tucorreo@ejemplo.es`. Sin cuenta, `CORREO_MODO=archivo`, también con `CORREO_DE` puesto: cada correo se guarda como `.eml` en `controlador/subidas/correos/` y se abre con el programa de correo, con el PDF adjunto.
5. **Cuentas.** El administrador `admin` aún tiene la contraseña de la antigua semilla. Cámbiala con `npm run crear-admin`: usuario `admin` y una contraseña de 12 caracteres o más. En desarrollo solo avisa; en producción no arranca. La cuenta de cliente se crea durante la demostración con «Crear cuenta».
6. **Navegador.** Usa una ventana privada nueva para que salga el aviso de cookies. Ten abiertas las herramientas de desarrollo (pestaña Red, filtro Fetch/XHR) y phpMyAdmin en otra pestaña.
7. **Plan B.** `admin.html?demo=1` enseña el panel con datos ficticios, sin base de datos ni sesión.
8. No lances `npm test` durante la demostración. Las pruebas se pasaron el 18/12 (apartado 6).

## 3. Guion de la demostración (unos 15 minutos)

1. **Inicio.** En la ventana privada sale el aviso de cookies. «Más información» lleva a la tabla de cookies de la política. Después, «Entendido». Las ofertas y las opiniones de la portada llegan por AJAX.
2. **Filtros.** Piscinas → «Pedir presupuesto» → «Añadir al carrito» con todo vacío: sale un mensaje junto a cada campo. Escribe un correo incompleto y letras en el teléfono: cada campo muestra un mensaje concreto y lo ya escrito se conserva. Completa los datos y añade la solicitud: se ve el importe de la reserva con la oferta aplicada.
3. **Idioma.** Pulsa «English»: la misma página en inglés, también los errores. Vuelve a «Español».
4. **Pago.** «Tramitar pedido» → datos de facturación y condiciones → «Confirmar y pagar» → «Simular pago aprobado». El resultado muestra el número de operación. «Descargar justificante» abre el PDF hecho con los datos de la base.
5. **Correo.** Enseña el correo del cliente con el justificante adjunto (en la bandeja de entrada o en el `.eml`).
6. **Tablas.** En phpMyAdmin: `pedido` pagado; `solicitud` con importe base, descuento, importe final y oferta; `pago` aceptado; `documento` con su número `FAC-…`; `actividad` con lo que hace el administrador.
7. **Panel.** Entra en `admin.html`. El resumen muestra los pendientes y las ventas del mes. En «Pendientes y citas», confirma la solicitud con fecha y hora: se generan el PDF de la cita y el correo al cliente.
8. **Altas, cambios y bajas.** En Contenidos → Ofertas: crear, editar, quitar, reactivar y borrar. En Obras: alta con foto, destacada y borrado. En Servicios: un importe de 0 da error junto al campo y un importe válido se guarda.
9. **Listados con criterios.** En el Buscador y en Históricos (Presupuestos y Pagos): filtra por estado, texto, fechas y servicio y pasa de página. Históricos → Pagos suma los pagos aceptados que cumplen el filtro, de todas las páginas.
10. **Seguridad.** Enseña los elementos del apartado 4.
11. **Responsive y teclado.** En las herramientas de desarrollo, a 375 px: menú móvil, contador del carrito visible y tablas del panel que se desplazan dentro de su caja. Recorre un formulario solo con el teclado (Tab, Intro y Escape para cerrar el menú).
12. **Área de cliente.** «Crear cuenta» y, después, «Mi área» con los pedidos, las solicitudes y los PDF.

## 4. Seguridad: cinco elementos en dos minutos

- **Contraseñas cifradas.** En phpMyAdmin, la columna `contrasena_hash` de `administrador` y `cliente` empieza por `$2` (bcrypt). No se guarda la contraseña.
- **Permisos por rol.** Abre `/api/admin/solicitudes` en una pestaña sin sesión: «Debes iniciar sesión» (401).
- **Cabeceras.** En Red, la respuesta de la página lleva `Content-Security-Policy: default-src 'self'…`, `X-Content-Type-Options: nosniff` y `X-Frame-Options: SAMEORIGIN`. La cookie `connect.sid` es `HttpOnly` y `SameSite=Lax`.
- **Validación en el servidor.** Aunque alguien se salte la vista, el servidor responde 400 con un mensaje por campo (`controlador/validadores/`).
- **Consultas con parámetros.** Todo el SQL está en `controlador/modelos/` con `?`, sin juntar texto del usuario: no hay inyección SQL.

**Opcional: freno de intentos.** El sexto intento de acceso fallido da 429 durante 15 minutos **desde ese equipo**. Si lo enseñas, hazlo al final o el administrador no podrá entrar. Reiniciar el servidor quita el freno. El documento `sistemas/revision-seguridad.md` lista los 12 elementos y dónde está cada uno.

## 5. Si algo falla

| Problema | Qué hacer |
| --- | --- |
| El servidor no arranca | Lee el mensaje. En producción, el `SESION_SECRETO` debe tener 32 caracteres o más. Si un administrador conserva la contraseña de la antigua semilla, se cambia con `npm run crear-admin`. Si dice que falta la migración, la base sigue en v1 |
| El pago responde 501 | En producción falta `PASARELA_DEMO=si` |
| No llega el correo | Comprueba `CORREO_MODO` y prueba `npm run probar-correo`. Mientras tanto, enseña el `.eml` o el PDF descargado |
| Acceso bloqueado (429) | Espera 15 minutos o reinicia el servidor |
| Una oferta no se reactiva (409) | Con el importe actual la reserva saldría gratis. Edita el descuento o sube el importe en Servicios |
| Cae la base de datos | Enseña el panel con `admin.html?demo=1` |

## 6. Qué se comprobó el 18/12

- `npm test`: 678 comprobaciones y 0 fallos, sobre bases temporales y con un usuario de la base que solo puede leer y escribir filas.
- Mutaciones: 111 de 111 detectadas, incluidas las nuevas S15a, S15b y S15c. Son errores introducidos a propósito para comprobar que las pruebas los cazan.
- Ensayo de despliegue en local siguiendo `sistemas/despliegue.md`: 54 comprobaciones y 0 fallos, con copia de seguridad restaurada.
- Migración de la base local de Marcos a la v2: primero se ensayó en una copia restaurada de la copia de seguridad. No dio errores. La estructura quedó idéntica a la de una instalación nueva y se conservaron todos los datos.
- Navegador, con el servidor real y una base temporal con datos ficticios: compra completa en español y en inglés, área de cliente, panel de servicios, bloqueo de ofertas que dejarían la reserva gratis y pantallas de 320 y 375 px.
- Traducciones: 400 textos de 3 páginas y 8 scripts, 0 fallos.

## 7. Pendiente

- **Juan y el cliente:** datos de la empresa (NIF, dirección y teléfono) y textos legales, que aún tienen huecos marcados. También los importes reales de reserva, que ya se cambian desde el panel, y la revisión de las traducciones (y si la versión española prevalece).
- **Hiba:** hosting con HTTPS, MySQL 8 (aún sin probar) y copias de la base y de las subidas.
- **Marcos:** cambiar la contraseña del administrador `admin` con `npm run crear-admin`, escribir los datos SMTP en el `.env` y subir los cambios a GitHub. Cuando todo esté comprobado, borrar a mano las 18 tablas `v1_*` en el orden que indica el final de `modelo/migrar_a_v2.sql`.
- **Sin probar:** lector de pantalla, zoom al 200 % y móvil físico. Las auditorías de accesibilidad y responsive son del 11/12; lo añadido el 18/12 se comprobó a mano.
