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

## Controlador (Marcos) · estado a 04/12

Carpeta `controlador/` (Node.js + Express, JavaScript) y base de datos en `modelo/`. No se ha modificado nada de `vista/`. Informe detallado: `informes/marcos-controlador.md`.

**Entorno**
- Configuración común: XAMPP 8.2.x (MariaDB 10.4.32), base `monfergra` en `utf8mb4`, tablas InnoDB, puerto 3306, usuario `monfergra_app` limitado a esa base, y la misma versión LTS de Node.js.
- Arrancar: `cd controlador`, copiar `.env.ejemplo` a `.env`, `npm install` y `npm run dev`. Servidor en `http://localhost:3000` (sirve la API y `vista/`).
- Base de datos local: importar `modelo/monfergra.sql` (en phpMyAdmin, pestaña «Importar»; crea la base `monfergra` y sus 18 tablas) y cargar, en este orden, `controlador/bd/usuario_local.sql`, `semilla_local.sql`, `semilla_admin_local.sql`, `semilla_solicitudes_local.sql` y `semilla_chat_local.sql`. Son **datos ficticios solo para desarrollo** (importes de 50 €, administrador de prueba): hay que cambiarlos antes de producción.
- Si ya tenías una base `monfergra`, la importación se detiene sin borrar nada: haz una copia, elimínala y vuelve a importar.
- Pasarela de pago: `PASARELA=simulada` en `.env` (solo desarrollo). Sin ella, o con `NODE_ENV=production`, `POST /api/pagos` responde 501.

**Estructura (MVC)**: `rutas/` (mapa de la API), `controladores/` (lógica), `modelos/` (**todo el SQL**), `validadores/` (reglas y mensajes), `logica/` (importes y ofertas), `almacen/` (fotos), `middleware/` (permisos y frenos).

**Respuestas**: siempre `{ ok, data }` o `{ ok:false, error, campos? }`. Errores de validación: 400 con `campos: { campo: "mensaje" }`.

**API disponible**

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `GET /api/servicios` | Público | Catálogo |
| `GET/POST /api/carrito`, `DELETE /api/carrito/:id` | Público | Carrito en sesión (presupuesto y socorrismo; aplica la oferta vigente) |
| `POST /api/carrito/:id/fotos` | Público | 1 a 5 fotos (JPG, PNG, WebP, 5 MB) solo en presupuestos; `multipart`, campo `fotos` |
| `POST /api/pedidos`, `GET /api/pedidos/:id` | Público | Convierte el carrito en pedido (`titular`, `domicilio`, `emailfactura`, `nif?`) |
| `POST /api/pagos`, `GET /api/pagos/:id` | Público | Pago simulado (`pedido_id`, `resultado?`); rechazado se puede reintentar |
| `POST /api/contacto` | Público | `nombre`, `contacto`, `mensaje` |
| `POST /api/encuestas`, `GET /api/encuestas/resumen`, `GET /api/encuestas/publicadas` | Público | Valoración, nota media y opiniones publicadas |
| `GET /api/ofertas/activas` | Público | Ofertas vigentes con el importe ya descontado |
| `GET /api/obras?servicio=` | Público | Obras realizadas con URLs de fotos (`/api/obras/imagenes/...`) |
| `GET/POST /api/chat/mensajes` | Público | Chat interno del visitante (por sesión) |
| `POST /api/auth/admin/login`, `POST /api/auth/logout`, `GET /api/auth/yo` | Todos | Sesión y rol |
| `GET /api/admin/solicitudes?estado=&q=`, `PATCH /api/admin/solicitudes/:id/confirmar` | Admin | Pendientes, buscador y confirmación de cita |
| `GET /api/admin/chats`, `GET/POST /api/admin/chats/:id/mensajes` | Admin | Chat interno con no leídos |
| `GET /api/admin/contactos`, `PATCH /api/admin/contactos/:id/respondido` | Admin | Mensajes de contacto |
| `GET /api/admin/encuestas`, `PATCH /api/admin/encuestas/:id` | Admin | Interruptor «En inicio» (`publicada`) |
| `GET/POST /api/admin/ofertas`, `PUT /:id`, `PATCH /:id/activa`, `DELETE /:id` | Admin | Gestión de ofertas |
| `GET/POST /api/admin/obras` (`multipart`), `PUT /:id`, `DELETE /:id` | Admin | Gestión de obras con fotos y casilla `destacada` |
| `GET /api/admin/historicos/presupuestos`, `GET /api/admin/historicos/pagos` | Admin | Históricos con `estado`, `q`, `desde`, `hasta`, `limite`, `offset` |

**Para Juan: nombres de campo de la API**
- Contacto: `remitente` pasa a `nombre`, `respuesta` a `contacto`, `consulta` a `mensaje`.
- Encuesta: `nota` pasa a `puntuacion` y hace falta un desplegable de servicio (`servicio_id`, obligatorio en la base de datos).
- Carrito: se crea la línea con `POST /api/carrito` (JSON) y las fotos se envían después a `/api/carrito/:id/fotos`.
- Pago: el carrito se vacía al crear el pedido. Si el pago falla, se reintenta sobre el mismo `pedido_id`.
- Fecha de inicio de Socorrismo: el servidor no admite fechas anteriores a hoy.
- Obras: el alta es `multipart` con el campo `fotos`; `destacada` es opcional (`true`/`false`) y las consultas la devuelven como booleano.

**Para Jose**
- Todo el SQL está en `controlador/modelos/`; basta sustituir el cuerpo de las funciones manteniendo lo que reciben y devuelven (está documentado al inicio de cada archivo).
- **Modelo actualizado (04/12)** en `modelo/`: `monfergra.mwb` (MySQL Workbench) y `monfergra.sql`. Partiendo del diseño de Workbench: base `monfergra` (sin el esquema vacío `mydb`), columnas nuevas `mensaje_contacto.fecha_respuesta` y `obra_realizada.destacada`, `documento.emitido_por` admite nulo y no se pueden borrar ofertas usadas ni visitantes o pedidos con pagos. Falta abrir el `.mwb` en Workbench para confirmar que carga bien; si es así, seguid trabajando sobre él.
- Por decidir entre todos: adjuntos en `mensaje_chat`, teléfono en `conversacion`, técnico en la cita y fecha de aceptación de la privacidad.
- Faltan los datos iniciales reales (tres servicios con sus importes de reserva, a confirmar con Juan).

**Pendiente**
- Correo de confirmación de cita y generación de PDF (valores añadidos, por decidir).
- Login, registro y «Mi área» del cliente (fase 2).
- Pasarela de pago real y despliegue.
- Decisiones del equipo: si la nota media cuenta todas las valoraciones o solo las publicadas, y cuáles son los tres valores añadidos.
