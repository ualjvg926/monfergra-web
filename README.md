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

## Avance del Controlador (Marcos) · 23/11

Carpeta nueva `controlador/` (Node.js + Express). No se ha modificado nada de `vista/`.

**Entorno**
- XAMPP 8.2.12 (MariaDB 10.4.32) y Node.js LTS v26 instalados. Base `monfergra` con las 18 tablas del DBML v5 (copia local para ver el diagrama; el modelo oficial es el de Jose).
- Apache sirve la vista en `http://localhost:8080` y reenvía `/api` al backend (puerto 3000).
- Para arrancar el backend: `cd controlador`, copiar `.env.ejemplo` a `.env` y `npm install`, luego `npm run dev`. Servidor en `http://localhost:3000`.
- Usuario de BD de la aplicación `monfergra_app` (script en `controlador/bd/usuario_local.sql`) y datos ficticios en `controlador/bd/semilla_local.sql`. Los importes de 50 € son de prueba hasta que Juan confirme los reales.

**API disponible** (respuesta siempre `{ ok, data | error }`)
| Método y ruta | Qué hace |
|---|---|
| `GET /api/servicios` | Catálogo desde la BD |
| `GET /api/carrito` | Ver el carrito (sesión) |
| `POST /api/carrito` | Añadir solicitud de presupuesto; valida en servidor |
| `DELETE /api/carrito/:id` | Quitar una solicitud |

Errores de validación: código 400 con `{ ok:false, error, campos:{ campo: "mensaje" } }`, para pintar cada mensaje junto a su campo.

**Campos que espera el carrito:** `servicio_id`, `nombre`, `telefono`, `correo`, `localidad`, `descripcion`, `privacidad`. Las fotos aún no se envían.

**Cómo adaptarlo a Modelo y Vista**
- Jose: todo el SQL está en `controlador/modelos/`. Solo hay que cambiar el cuerpo de las funciones manteniendo nombres y lo que devuelven.
- Juan: obligatorios, formatos y mensajes están en `controlador/validadores/solicitudPresupuesto.js`. Hay que acordar los nombres de campo y cómo enviar las fotos.

**Pendiente:** pasar el carrito a `pedido` en la BD, conectar `vista.js` con la API (a acordar con Juan), pago, citas, roles y login.
