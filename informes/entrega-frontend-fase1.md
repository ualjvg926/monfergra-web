# MONFERGRA · Entrega del frontend de fase 1

Actualizado el 7 de diciembre de 2026. Documento para Juan (vista), Marcos (controlador), Jose (modelo), Javi (pruebas) e Hiba (seguridad). El proyecto usa HTML, CSS y JavaScript nativos y el servidor Express sirve directamente `vista/`. El área privada del cliente corresponde a la fase 2. El detalle de los últimos cambios está en [el informe del 7/12](informe-cambios-2026-12-07.md).

## Dos formas de probarlo

- **Demostración:** abrir `vista/index.html` o su versión en GitHub Pages. Para el panel, `admin.html?demo=1`. Los datos son ficticios y solo viven en la pestaña.
- **Integración:** arrancar el controlador con MariaDB y abrir `http://localhost:3000`. La vista comprueba `/api/salud` y usa la API si responde.

## Estado de cada recorrido

| Recorrido | Conectado con la API | Falta para uso real |
|---|---|---|
| Inicio, servicios y galerías | Opiniones, ofertas, obras y destacados en directo; imágenes ilustrativas mientras no haya obras. | Teléfono, WhatsApp, correo, textos legales y certificados de MONFERGRA. |
| Presupuestos, socorrismo y carrito | Alta y baja de líneas, fotos, importes con oferta y total. | Importes reales (hoy son los de la semilla). |
| Pedido y pago | Crea el pedido, cobra en la pasarela simulada, permite reintentar y muestra operación, importe y fecha. | Pasarela real y envío del justificante por correo. |
| Contacto y encuesta | Guardan en la base de datos. | Texto de la política de privacidad. |
| Panel de administración | Resumen, pendientes y citas, buscador, conversaciones, contactos, obras, ofertas, encuestas e históricos. | Ver las fotos de una solicitud (falta ruta en el servidor). |

## Archivos de la vista

| Archivo | Contenido |
|---|---|
| `index.html`, `vista.js` | Pantallas del visitante, solicitudes y carrito. |
| `carrito-api.js` | Llamadas a la API del visitante y carrito. |
| `visitante.js` | Contacto, encuesta, pedido, pago y contenidos publicados. |
| `admin.html`, `admin.js` | Sesión y menú lateral del panel. |
| `panel.js` | Pantallas del panel. |
| `demo.js`, `demo-admin.js` | Utilidades comunes y datos ficticios de la demostración. |

Las rutas y sus campos están en la tabla «API disponible» del [README](../README.md). La vista no fija identificadores de servicio: los lee de `GET /api/servicios`.

## Pruebas para el equipo (con MariaDB)

1. **Javi:** en móvil y escritorio, recorrer cada servicio solo con teclado. Enviar vacío, corregir un campo y comprobar que el resto conserva su valor.
2. **Javi y Marcos:** presupuesto con foto → carrito → pedido → pago rechazado → reintento → pago aprobado → el panel muestra la solicitud pendiente → confirmar cita → recargar y revisar los históricos.
3. **Juan:** publicar una obra destacada, una oferta y una opinión, y comprobar que salen en el inicio.
4. **Hiba y Marcos:** las pruebas de [la revisión de seguridad](../sistemas/revision-seguridad.md).

## Texto para pegar a la IA del equipo

Lee AGENTS.md, README.md y este documento. Inspecciona el código actual antes de editarlo: las rutas bajo controlador/rutas, el formato en controlador/respuestas.js, los validadores y las consultas de los modelos. Trabaja en la capa que tiene asignada mi integrante del equipo. Conserva las rutas y campos que la vista ya consume. No uses importes de semilla como precios reales ni copies contraseñas al cliente. Prueba el recorrido desde su pantalla, incluye un error recuperable y una recarga, y registra qué se comprobó con datos reales de desarrollo y qué sigue simulado.
