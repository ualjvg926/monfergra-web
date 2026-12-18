# Base de datos v2 · 18 de diciembre de 2026

MONFERGRA · Equipo 10 · Marcos · Controlador y modelo

## 1. Resumen

**El 15/12 se probó la v2 en una copia.** Marcos migró la base local a v2 el 18/12. Para incorporar la persona de contacto a esa base se usa la actualización del apartado 9.

El nuevo modelo separa el perfil del cliente, los datos de cada pedido y el contacto de cada solicitud. Permite reconstruir qué se reservó, cuánto se cobró y quién cambió el estado. La vista conserva los campos y las rutas que ya utilizaba.

| Alcance | Resultado |
| --- | --- |
| Modelo | 20 tablas de negocio, 169 columnas y 34 claves externas. La tabla técnica `sesion` se instala aparte. |
| Integridad | 20 claves primarias, 14 claves únicas, 38 índices adicionales y 33 restricciones `CHECK`. |
| Pruebas del 16/12 | 647 comprobaciones de la aplicación, con 0 fallos, y 108 de 108 mutaciones cazadas. El 15/12, 247 del esquema y la migración, con 0 fallos. |

**Instalación nueva.** En local se importan `monfergra.sql` y `sesiones.sql`, en ese orden. En una base vacía del panel se usa `monfergra_hosting.sql`, que reúne las dos estructuras. Para actualizar una v1 ya en uso, sigue el apartado 5.

**Si ya se instaló una v2**, para la web, haz una copia de seguridad y selecciona la base. Para la v2 del 15/12 importa `actualizar_16-12.sql` y después `actualizar_18-12.sql`. Si ya hay devoluciones, solo hace falta el segundo para añadir la persona de contacto. El servidor indica al arrancar qué scripts faltan. Importa cada bloque completo una sola vez, sin `--force`. Las instalaciones nuevas y la migración desde v1 ya llevan ambos cambios.

## 2. Qué fallaba en la v1

1. **Datos duplicados.** Cada pedido sin cuenta creaba un visitante con datos ya presentes en la factura. Las cuentas repetían nombre, teléfono y correo. El NIF y el domicilio del perfil estaban en otra tabla.
2. **Una fecha con dos significados.** En una solicitud rechazada, la fecha y el responsable de la confirmación servían para indicar que ya se había cobrado. Era difícil distinguir una cita confirmada de un rechazo posterior al pago.
3. **Historial incompleto.** Faltaban fechas de pago y cancelación, responsables de rechazos, cierres y revisiones, descuentos originales y la marca de pago simulado. Tampoco quedaba un registro completo de accesos, correos y cambios de obras y ofertas.
4. **Saltos en la numeración.** Las facturas y los presupuestos usaban el mismo identificador interno. Emitir un presupuesto entre dos facturas dejaba un hueco en la serie de facturas.
5. **Reglas fuera de la base.** Faltaban límites para los importes, las notas y las fechas. Dos fotos podían ocupar la misma posición. Los campos `TIMESTAMP` tenían el límite de 2038.
6. **Estados sin uso.** Un pedido podía figurar como carrito y un pago como pendiente. El carrito vive en la sesión y la pasarela devuelve aceptación o rechazo.

## 3. Las 20 tablas y sus reglas

| Tabla | Qué guarda y qué exige |
| --- | --- |
| administrador | Usuario, correo opcional, hash de la contraseña, estado y accesos. Usuario y correo son únicos. Solo entran las cuentas activas. |
| cliente | Perfil, persona de contacto opcional, NIF, domicilio, alta, privacidad y último acceso. El correo identifica una sola cuenta. |
| servicio | Nombre único, tipo de solicitud e importe de reserva positivo. El importe corresponde a la reserva. |
| oferta | Servicio, título, descuento, vigencia y autor. El valor es positivo, el porcentaje inferior a 100 y el orden va de 1 a 99. El fin no precede al inicio. |
| pedido | Cliente opcional, facturación, teléfono, condiciones y estado. Solo admite fecha de pago si está pagado y datos de cancelación si está cancelado. |
| solicitud | Contacto, servicio, importe base menos descuento, cobro y estados. Solo una línea rechazada y cobrada admite devolución. `devuelta_en` guarda la fecha y `devuelta_por` identifica al administrador. |
| solicitud_presupuesto | Una fila por solicitud de visita. Guarda localidad, descripción y cita en hora local con `DATETIME`. |
| solicitud_socorrismo | Una fila por reserva. Guarda piscina, horario y observaciones. El fin no puede ser anterior al inicio. |
| obra_realizada | Servicio, título, autor y última edición. Si se indica un año, va de 1950 a 2100. La marca de destacada vale 0 o 1. |
| foto_obra | Ruta única y posición de 1 a 20, sin repetir posición dentro de la obra. |
| foto_solicitud | Foto de una solicitud de presupuesto. La ruta es única y el orden de 1 a 20 no se repite en esa solicitud. |
| encuesta | Servicio, cliente opcional, comentario y revisión. La nota va de 1 a 5. Solo las publicadas entran en la media pública. |
| mensaje_contacto | Mensaje, contacto, privacidad y responsable. Tiene fecha de respuesta si y solo si está respondido. |
| conversacion | Hilo asociado a una cuenta o a una sesión de invitado. El identificador de visitante es único cuando existe. |
| mensaje_chat | Conversación, texto, fecha y lectura. Solo los mensajes del administrador llevan su identificador. |
| pago | Intento aceptado o rechazado, importe positivo y marca de simulación. El número de operación no se repite cuando consta. |
| documento | Número único, ruta PDF, fecha, emisor e importe. La factura apunta solo al pedido y el presupuesto solo a la solicitud. Un documento por tipo y origen. |
| contador_documento | Último número reservado. La clave combina tipo y año. Cada serie avanza por separado. |
| actividad | Acción, fecha, entidad y autor cuando se conoce. El detalle se limita a identificadores, estados e importes. |
| correo_enviado | Una fila por destinatario con asunto, modo, resultado, motivo y referencias disponibles. Se omiten el cuerpo y los adjuntos. |

## 4. Qué datos nuevos se guardan y para qué sirven

**Persona de contacto.** Una comunidad puede guardar el nombre de quien la representa en `cliente.persona_contacto`. Editar este dato del perfil conserva intactos la facturación de los pedidos y el contacto de cada solicitud.

**Una reserva conserva su precio.** La solicitud guarda el importe base, el descuento, el importe final y el título de la oferta. Si se cambia la promoción, el pedido anterior sigue mostrando lo pactado. La aplicación calcula en céntimos y la base comprueba la igualdad.

**Un rechazo y un cobro son hechos distintos.** Al aceptar el pago se guarda la fecha y se marcan las líneas cobradas en la misma transacción. Cada confirmación, rechazo y finalización tiene fecha y responsable. El rechazo posterior no modifica el dinero cobrado.

| Ejemplo con dos líneas de 70 y 50 € | Total del justificante |
| --- | --- |
| Se rechaza la de 50 € antes de pagar. | 70 €. Solo se cobra la primera. |
| Se rechaza la de 50 € después de pagar. | 120 €. Se conserva lo cobrado. La devolución se hace fuera de la web. |

**Seguimiento.** El sistema fecha la cancelación por impago a los siete días. Guarda el último acceso, las revisiones de encuestas y las ediciones de obras. Permite distinguir cobros simulados nuevos y comprobar si se envió cada aviso. Un fallo del registro de correo no invalida un pago.

## 5. Cómo pasar de v1 a v2

1. **Para la web y haz una copia externa.** Usa `mysqldump` o «Exportar» de phpMyAdmin. Verifica que puedes restaurarla y conserva también las fotos y los PDF de `controlador/subidas/`.
2. **Prepara la v1.** Comprueba que existe `sesion`. Comprueba si faltan `actualizar_09-12.sql` y `actualizar_14-12.sql`. Importa desde `modelo/` los que falten en ese orden. Revisa antes de seguir los documentos repetidos y los cobros dudosos. Si el servidor carece de zonas horarias, el segundo script usa +01:00 en invierno y requiere +02:00 en verano.
3. **Importa `migrar_a_v2.sql` una vez.** Selecciona la base en una conexión nueva y detente al primer error. Hace falta permiso para crear tablas temporales y modificar la estructura. En el hosting selecciona la base del panel y quita `USE monfergra;` de las copias de las dos actualizaciones.
4. **Comprueba antes de borrar.** Contrasta los recuentos, los totales y las citas. Abre «Mi área» y varios justificantes. Solo después elimina a mano las 18 tablas `v1_*` en el orden comentado al final del script. Conserva la copia externa.

**Qué se pierde.** Se cierran todas las sesiones y se pierden los carritos abiertos. Los cambios de estructura no se deshacen con la transacción que protege la copia de las filas. Si falla tras renombrar tablas, mantén la web parada y revisa la copia antes de intervenir.

**Cómo interpretar los datos migrados**

- **Historial aproximado.** Si había oferta y el importe guardado era inferior al de reserva del servicio, se usa ese importe de reserva como `importe_base` y la diferencia como descuento. En los demás casos se conserva el importe final como base y se asigna descuento cero. El título disponible puede haber cambiado.
- **Fechas desconocidas.** El alta de administradores y la creación de ofertas antiguas reflejan la migración. No se inventan fechas de cierre o cancelación. Los rechazos cobrados recuperan el marcador antiguo. Los pagos de v1 pasan con `simulado = 0` porque se desconoce el modo original.
- **Datos ausentes.** Las semillas tenían tres pedidos sin dirección y ninguno sin teléfono. Se usa una cadena vacía cuando falta el dato. Estas cifras son de las semillas. La actividad y el registro de correo empiezan vacíos.

## 6. Cómo se ha probado

| Prueba en MariaDB 10.4.32 de XAMPP | Resultado del 15/12 |
| --- | --- |
| `probar_10A.js` | 247 comprobaciones, 0 fallos. Restricciones, datos migrados, copias, bloqueos y segundo intento. |
| `npm test` | 647 comprobaciones, 0 fallos el 16/12 (606 el 15/12). El proceso termina solo. |
| `npm run mutaciones` | 108 de 108 mutaciones cazadas el 16/12 (95 de 95 el 15/12). Las pruebas detectaron cada cambio deliberado. |

En una copia de la base real, la migración se detuvo con `ck_falta_actualizar_14_12`. Tras aplicar las dos actualizaciones en orden, la copia migró bien. Se comprobó también que repetir la migración se detiene sin alterar las tablas ni sus filas.

Las pruebas incluyen pagos simultáneos, series por tipo y año, permisos mínimos, correos fallidos y registros sin datos personales en el detalle. El SQL para hosting se importó en una base local con otro nombre.

**Qué se conserva al migrar.** Se mantienen los identificadores, las rutas de las fotos y los números de los documentos. Las series continúan desde el máximo de cada tipo y año. La fecha de pago se toma del primer cobro aceptado. El importe de la factura se reconstruye sumando los cobros aceptados y queda vacío si no constan.

**16/12 · Pendiente de ejecución.** Las pruebas nuevas cubren devoluciones simultáneas, conservación, archivos, actualización de la v2, IVA y números anulados. Se añadieron 11 mutaciones y dos casos de `/auth/yo` que exigen 401 sin correo, antes de entrar y tras cerrar sesión.

## 7. Límites

- **Facturación anterior.** Si un pedido carecía de factura propia, se usan los datos disponibles del visitante. No se pueden recuperar datos que ya se habían sobrescrito en la v1.
- **Entorno.** Queda probar MySQL 8 y un hosting real. El XML del modelo se comparó con el SQL, pero no se abrió el archivo `.mwb` en Workbench. Los `CHECK` aparecen como comentarios en el modelo. Para instalar se usa el SQL.

## 8. Respuestas de Juan (16/12)

1. **IVA.** Los importes incluyen IVA. El justificante muestra «Total (IVA incluido)». No se guardan por separado la base imponible y el impuesto. La cita no muestra importes.
2. **Devoluciones.** Tras devolver el dinero fuera de la web, el administrador usa `PATCH /api/admin/solicitudes/:id/devolver`. Se anota una vez y queda actividad con el importe. El cliente ve la fecha. Se conserva el justificante y no se envía aviso por correo.
3. **Conservación.** Seis años para pedidos, pagos y documentos. Un año para contactos, chats, el resto de la actividad y correos. La limpieza se ejecuta al arrancar y cada hora.
4. **Valoraciones.** Cualquiera puede valorar un servicio. Solo se cuentan las valoraciones publicadas.
5. **Numeración.** Se mantiene «Justificante de pago». Si falla el guardado, `documento.anular` registra el número y el motivo. El contador no retrocede. Esa anotación se conserva seis años, como la serie.

**Criterios aceptados por Juan (16/12).** Se borran los pedidos pagados o cancelados con más de seis años desde su fecha más reciente (pedido, pago, cancelación, confirmación, rechazo, finalización o devolución). En los pagados lo impide una solicitud pendiente o confirmada; en los cancelados por impago, no. Después se borran sus PDF y fotos. Contactos y chats cuentan desde la última respuesta o mensaje. Cuentas, encuestas y obras no se borran.

## 9. Cambio del 18/12: persona de contacto

Marcos decidió incorporar la persona de contacto que figura en el mockup de Mis datos. Solo el propio cliente puede consultarla y cambiarla desde su cuenta. Es opcional, admite hasta 100 caracteres y queda a `NULL` cuando se vacía. El panel de administración no muestra este dato.

En una v2 sin esa columna, importa `modelo/actualizar_18-12.sql` siguiendo las precauciones del apartado 1. Añade `persona_contacto` después de `nombre` y deja el valor a `NULL` en las cuentas existentes. Es independiente de la actualización de devoluciones. El control `ck_ya_existe_persona_contacto` bloquea una segunda importación antes del cambio de estructura.

## 10. Anexo · Diagrama entidad-relación

Cada flecha parte de una clave externa y llega a la clave referenciada. La tabla técnica de sesiones queda fuera del modelo.

```mermaid
erDiagram
    administrador {
        int id PK
    }
    cliente {
        int id PK
        varchar persona_contacto
    }
    servicio {
        int id PK
    }
    oferta {
        int id PK
        int servicio_id FK
        int creada_por FK
    }
    pedido {
        int id PK
        int cliente_id FK
    }
    solicitud {
        int id PK
        int pedido_id FK
        int servicio_id FK
        int oferta_id FK
        int confirmada_por FK
        int rechazada_por FK
        int completada_por FK
        int devuelta_por FK
    }
    solicitud_presupuesto {
        int solicitud_id PK,FK
    }
    solicitud_socorrismo {
        int solicitud_id PK,FK
    }
    obra_realizada {
        int id PK
        int servicio_id FK
        int creada_por FK
        int actualizada_por FK
    }
    foto_obra {
        int id PK
        int obra_id FK
    }
    foto_solicitud {
        int id PK
        int solicitud_id FK
    }
    encuesta {
        int id PK
        int servicio_id FK
        int cliente_id FK
        int revisada_por FK
    }
    mensaje_contacto {
        int id PK
        int cliente_id FK
        int atendido_por FK
    }
    conversacion {
        int id PK
        int cliente_id FK
    }
    mensaje_chat {
        int id PK
        int conversacion_id FK
        int administrador_id FK
    }
    pago {
        int id PK
        int pedido_id FK
    }
    documento {
        int id PK
        int solicitud_id FK
        int pedido_id FK
        int emitido_por FK
    }
    contador_documento {
        enum tipo PK
        smallint anio PK
    }
    actividad {
        bigint id PK
        int administrador_id FK
        int cliente_id FK
    }
    correo_enviado {
        int id PK
        int pedido_id FK
        int solicitud_id FK
        int documento_id FK
    }
    oferta }o--|| servicio : "servicio_id"
    oferta }o--|| administrador : "creada_por"
    pedido }o--o| cliente : "cliente_id"
    solicitud }o--|| pedido : "pedido_id"
    solicitud }o--|| servicio : "servicio_id"
    solicitud }o--o| oferta : "oferta_id"
    solicitud }o--o| administrador : "confirmada_por"
    solicitud }o--o| administrador : "rechazada_por"
    solicitud }o--o| administrador : "completada_por"
    solicitud }o--o| administrador : "devuelta_por"
    solicitud_presupuesto |o--|| solicitud : "solicitud_id"
    solicitud_socorrismo |o--|| solicitud : "solicitud_id"
    obra_realizada }o--|| servicio : "servicio_id"
    obra_realizada }o--|| administrador : "creada_por"
    obra_realizada }o--o| administrador : "actualizada_por"
    foto_obra }o--|| obra_realizada : "obra_id"
    foto_solicitud }o--|| solicitud_presupuesto : "solicitud_id"
    encuesta }o--|| servicio : "servicio_id"
    encuesta }o--o| cliente : "cliente_id"
    encuesta }o--o| administrador : "revisada_por"
    mensaje_contacto }o--o| cliente : "cliente_id"
    mensaje_contacto }o--o| administrador : "atendido_por"
    conversacion }o--o| cliente : "cliente_id"
    mensaje_chat }o--|| conversacion : "conversacion_id"
    mensaje_chat }o--o| administrador : "administrador_id"
    pago }o--|| pedido : "pedido_id"
    documento }o--o| solicitud : "solicitud_id"
    documento }o--o| pedido : "pedido_id"
    documento }o--o| administrador : "emitido_por"
    actividad }o--o| administrador : "administrador_id"
    actividad }o--o| cliente : "cliente_id"
    correo_enviado }o--o| pedido : "pedido_id"
    correo_enviado }o--o| solicitud : "solicitud_id"
    correo_enviado }o--o| documento : "documento_id"
```
