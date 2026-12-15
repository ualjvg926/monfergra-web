> Este informe queda sustituido por [el informe de la base de datos v2 del 15/12](modelo-15-12.md).

# Modelo de datos · 14 de diciembre de 2026

MONFERGRA S.L. · Equipo 10 · Marcos (controlador y modelo)

## 1. Resumen

Desde el 14/12 Marcos se encarga del modelo con ayuda de Claude.
Cada pedido conserva su facturación y pedir con cuenta mantiene intactos los datos del perfil.
La base registra cuándo se aceptaron la privacidad y las condiciones.
Las visitas conservan la hora local y las claves únicas impiden documentos repetidos.
Claude obtuvo 532 comprobaciones sin fallos en MariaDB 10.4 con XAMPP, y las pruebas cazan las 82 mutaciones.
Queda por confirmar la apertura del diseño en Workbench.

## 2. Por qué

| Hallazgo | Qué pasaba |
| --- | --- |
| C4 · Crítico | El titular, correo, NIF y domicilio estaban solo en `visitante`. Pedir para otra comunidad cambiaba el perfil y podía borrar el NIF. Al registrarse tras pedir como invitado, los pedidos pasaban a la ficha nueva. El justificante podía salir a nombre de otra persona y llegar a otro correo. |
| I4 · Importante | Ninguna tabla guardaba cuándo se aceptaron la privacidad o las condiciones de la reserva. |
| M3 · Menor | `timestamp` depende de la zona de la conexión y termina en enero de 2038. Una cita de 2040 quedaba en `0000-00-00 00:00:00` o provocaba un error 500 en modo estricto. |
| M15 · Menor | Dos procesos podían emitir dos justificantes del mismo pedido. La base no impedía el duplicado. |

## 3. Cambios en el modelo

Las nuevas columnas admiten nulos y llevan `DEFAULT NULL`. En `pedido` van detrás de `estado`. Los cambios están en `modelo/monfergra.sql` y en `modelo/monfergra_hosting.sql`, regenerado con `npm run sql-hosting`.

| Tabla | Columnas o claves |
| --- | --- |
| `pedido` | `factura_nombre varchar(100)`, `factura_correo varchar(150)`, `factura_nif varchar(15)`, `factura_direccion varchar(255)` y `fecha_acepta_condiciones datetime`. |
| `mensaje_contacto` | `fecha_acepta_privacidad datetime` |
| `solicitud` | `fecha_acepta_privacidad datetime` |
| `cliente` | `fecha_acepta_privacidad datetime` |
| `solicitud_presupuesto` | `fecha_hora_visita datetime DEFAULT NULL` sustituye a `timestamp`. |
| `documento` | `UNIQUE KEY uq_documento_pedido (tipo, pedido_id)` y `UNIQUE KEY uq_documento_solicitud (tipo, solicitud_id)`. |
| `administrador` | `correo varchar(150) DEFAULT NULL` después de `usuario`. Juan lo pidió para la cabecera. Se indica con `crear-admin --correo`. |

**Rechazos antiguos (C1-b).** En pedidos pagados con un solo pago aceptado, el script compara lo cobrado con la suma de todas las líneas y la de las no rechazadas. Si solo coincide con la primera, asigna la fecha del pago a las rechazadas sin fecha y conserva `confirmada_por`. Si coincide con la segunda, no cambia nada. El `SELECT` lista los casos dudosos con el pedido, el importe, ambas sumas y el número de pagos aceptados.

## 4. Cómo actualizar una base que ya existe

Selecciona la base que vas a actualizar. En el alojamiento, cambia `USE monfergra;` en los scripts por el nombre que te haya dado el proveedor o quita esa orden y elige la base en phpMyAdmin.

1. Si falta la tabla de sesiones, importa `modelo/sesiones.sql`.
2. Importa `modelo/actualizar_09-12.sql`. Añade el nombre, el correo y el teléfono de contacto de cada solicitud.
3. Revisa la zona horaria y después importa `modelo/actualizar_14-12.sql`. Ya incluye el cambio de `actualizar_correo_admin.sql`. Revisa a mano los pedidos que aparezcan en la consulta de importes dudosos. Una base nueva ya incluye las columnas y claves.

**Hora de las visitas.** La conversión lee la hora en `Europe/Madrid` si la base conoce esa zona. En otro caso el script usa `+01:00`. En verano, cambia ese valor por `+02:00` antes de importar. Comprueba las fechas y las horas antes y después.

**Pedidos existentes.** El script copia la facturación actual del visitante cuando falta el titular del pedido. Las aceptaciones anteriores quedan en `NULL`, que significa «no consta».

**Documentos.** Las dos consultas previas muestran los repetidos por pedido o solicitud. Si hay alguno, la última orden falla con el error 1062. No crea las claves ni borra documentos. Revisa los duplicados antes de repetir la actualización.

**Importaciones sucesivas.** En MariaDB 10.4 se puede volver a importar. Los avisos 1060 y 1061 indican que las columnas y claves ya existían. Para MySQL 8 quita todos los `IF NOT EXISTS` de las órdenes que añaden columnas y claves y ejecuta la actualización una sola vez.

## 5. El diseño de Workbench (`.mwb`)

Claude modificó el XML interno de `modelo/monfergra.mwb` mediante un guion porque Workbench no está instalado. Verificó el ZIP, el XML y sus referencias. Contrastó columnas e índices con la base. Falta abrir el archivo en MySQL Workbench y confirmar que carga bien.

## 6. Qué cambia en el controlador

**Facturación.** El justificante, el correo y el histórico de pagos usan los datos del pedido. El panel da prioridad al contacto de la solicitud. Si falta, muestra el titular y el correo del pedido. Su buscador también consulta la facturación. En pedidos antiguos sin esos datos se recurre al visitante.

**Aceptaciones.** El contacto y el registro guardan la hora en que se almacenan. El pedido guarda la hora de creación con las condiciones aceptadas. Cada solicitud conserva la hora del servidor al añadirla al carrito. El navegador no fija esa hora y el carrito no la muestra en sus respuestas.

**Administrador.** `npm run crear-admin -- --correo DIRECCIÓN` guarda el correo. Cambiar solo la contraseña lo conserva. El arranque comprueba `administrador.correo`. Solo el administrador recibe este campo en `/auth/yo`. Si falta la columna en desarrollo o no hay correo, recibe `null`.

**Pedidos antiguos.** La fecha recuperada permite contar la línea rechazada como cobrada en el total y el justificante.

**Arranque.** El servidor comprueba las columnas del 09/12 y del 14/12, el tipo de la hora de visita y que las dos claves existen, son únicas y tienen sus columnas. Si hay un índice con el nombre de una clave pero con otra definición, pide borrarlo antes de volver a importar (el script solo mira el nombre). Si falta algo, enumera los requisitos y los scripts que hay que importar. En desarrollo avisa y arranca. En producción detiene el arranque.

## 7. Comprobaciones

Claude realizó estas comprobaciones en el entorno local.

1. `actualizar_14-12.sql` sobre una base temporal con el modelo anterior y datos de ejemplo (un pedido de «Comunidad Las Dunas», visitas en julio de 2026 y en 2027, una factura y un presupuesto), importado dos veces: la primera sin errores, la segunda solo con avisos de «ya estaba». Los pedidos tomaron los datos de su visitante y las horas de las visitas (10:30 y 09:15) no cambiaron. Después, la estructura de esa base (columnas en el mismo orden, tipos, nulos, valores por defecto e índices) era **idéntica** a la de una base creada con el `monfergra.sql` nuevo. Las bases temporales se borraron.
2. `.mwb`: XML bien formado, 328 identificadores sin repetir y 620 referencias que apuntan a algo que existe. Comparado con la base: las 123 columnas (orden, tipo, longitud y nulos) y los 49 índices coinciden. El zip se abre bien. No se ha abierto en Workbench.
3. `npm test`: **532 comprobaciones, 0 fallos** (antes 488; 44 nuevas). Se comprueban también el correo del administrador, los pedidos antiguos con pagos de 120, 70 y 100 € y la lectura de euros y comillas en los PDF. Otras pruebas nuevas: la parte `facturacionEnElPedido` de `cuentas_y_documentos.js` (C4 e I4 de punta a punta: invitado que pide para una comunidad y se registra; cliente que pide para otra comunidad; panel; histórico de pagos; fechas de aceptación, con la de cada solicitud anterior a la del pedido), el caso del 14/12 en `arranqueYConfiguracion` (avisos, producción, script importado dos veces sin cambiar ningún valor de siete tablas salvo la facturación ausente y la fecha de la línea rechazada ya cobrada, y aviso si una clave de `documento` existe pero no es única o tiene otras columnas), M3 en `fechasDeCitas` de `arreglos.js` (la hora se lee igual desde UTC y una cita de 2040 se guarda tal cual) y M15 en `facturaConDosProcesos` (ya sin claves provisionales: la base rechaza una segunda factura del mismo pedido y un segundo presupuesto de la misma solicitud).
4. Mutaciones: ahora son **82** (56 + 26 nuevas: J14a–J14e, U14c, U14d, C4a–C4d, I4d–I4i, A14a–A14e, U14, U14b, M3e y M15b; las del modelo estropean `monfergra.sql` o `actualizar_14-12.sql` en la copia). Resultado: **las 82 cazadas**, ninguna sobrevive (unos 9 minutos, con las dos pasadas limpias).

## 8. Límites y lo que no se ha comprobado

- La actualización no recupera datos de facturación sobrescritos antes del 14/12.
- Sin zonas horarias cargadas, una visita de verano guardada con `+02:00` se desplazaría una hora al convertirla con `+01:00`. Ajusta el desfase antes de importar en verano.
- Solo se probó MariaDB 10.4 en XAMPP. Quedan pendientes MySQL 8, sin los `IF NOT EXISTS` indicados, y un alojamiento real.
- Falta abrir el diseño en Workbench.
- Solo se guarda cuándo se aceptó cada texto. No se guarda la versión aceptada.
- Las fechas de aceptación anteriores al 14/12 quedan en `NULL`.

## 9. Preguntas para Juan

1. Antes, el primer pedido de un cliente rellenaba el NIF y la dirección de su perfil. Ahora pedir no cambia esos datos. Si el perfil está vacío, ¿quiere el cliente que se rellene con el primer pedido?
2. ¿Hace falta guardar también qué versión de los textos legales se aceptó?

## 10. Quién ha hecho qué

**Marcos** decide, revisa y hace los commits. **Claude (capataz)** cambió el modelo, el diseño de Workbench, el script y el controlador. Escribió las pruebas y las mutaciones y realizó las comprobaciones. **ChatGPT (obrero)** redactó este informe y su PDF y revisó el cambio. En esa revisión encontró cuatro puntos (el arranque solo miraba el nombre de las claves, y tres pruebas que podían ser más estrictas); los arregló él y Claude lo comprobó.
