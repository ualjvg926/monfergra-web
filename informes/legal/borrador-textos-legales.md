# Textos legales: borrador de Marcos (09/12/2026, puesto al día el 13/12)

**Cambios del 12/12.** Lo que hace ahora el servidor y cambia el texto: las fotos se guardan sin sus metadatos (ni posición GPS, ni fecha, ni cámara); un pedido sin pagar se cancela a los 7 días y se borran sus fotos; el contacto exige aceptar la privacidad, como ya hacían el registro, los presupuestos y el socorrismo; el PDF se titula «Justificante de pago», y el freno de accesos guarda en memoria, además de la IP, la cuenta o el correo con que se intenta entrar. Ya están en `privacidad.html` y en las secciones 4 a 6.

**Para qué sirve.** Cierra la tarea «Cookies y Política de Privacidad» de la hoja de evaluación. Hoy los cuatro formularios piden «Acepto la política de privacidad», pero esa política no existe ni hay enlace a ella, y tampoco hay información sobre cookies.

**Quién lo ha hecho.** Marcos (controlador), con ayuda de Claude Code. He leído qué datos guarda de verdad el servidor y qué cookies pone, para que el texto sea cierto. **No es asesoramiento jurídico:** lo tiene que revisar el cliente. No se ha tocado nada de `vista/`.

**Qué hay.**
- `informes/legal/privacidad.html`: página lista para copiar a `vista/privacidad.html`. Usa `estilo.css`, no lleva scripts ni estilos en línea (cumple la política de contenido del servidor). Comprobada en el navegador: una sola `h1`, tablas con título y cabeceras, sin desborde a 375 px (las tablas se desplazan dentro de su caja, que se puede enfocar con el teclado).
- Este documento: los pasos para Juan, los datos que faltan, el aviso de cookies, qué datos guarda la web y el esqueleto de las condiciones de la reserva.

## 1. Qué tiene que hacer Juan (30 a 45 minutos)

1. Copiar `informes/legal/privacidad.html` a `vista/privacidad.html`.
2. Sustituir lo que sale marcado en amarillo (`<mark>`) por los datos del cliente (tabla de la sección 2) y quitar las etiquetas `<mark>` y el comentario del principio.
3. Enlazar la política desde las **cuatro casillas** de `index.html` (privacidad, privacidad-obras, privacidad-socorrismo y contacto-privacidad). Se abre en pestaña nueva para no perder lo que ya se ha escrito:
   ```html
   Acepto la <a href="privacidad.html#privacidad" target="_blank" rel="noopener">política de privacidad</a> (se abre en otra pestaña)
   ```
4. Enlazar desde el pie de `index.html`:
   ```html
   <footer>MONFERGRA S.L. · Roquetas · <a href="privacidad.html#privacidad">Privacidad</a> · <a href="privacidad.html#cookies">Cookies</a></footer>
   ```
5. La **encuesta** y la **confirmación del pedido** recogen datos pero no tienen casilla: añadir junto al botón una línea con el enlace, por ejemplo «Tus datos se tratan según nuestra política de privacidad».
6. Aviso de cookies (sección 3): opcional, pero es lo que espera quien revise «cookies». Si se pone, la tabla de cookies ya lleva su fila; si no se pone, quitar la última fila de esa tabla.
7. Comprobar con teclado y a 375 px, y anotarlo en `informes/juan-frontend.md` (lo pide AGENTS.md).

## 2. Datos que faltan (los pone el cliente)

| Dato | Dónde se usa | Quién lo consigue |
|---|---|---|
| NIF o CIF de MONFERGRA S.L. | Responsable de la política y cabecera de los PDF (`EMPRESA_NIF`) | Juan, con el cliente |
| Dirección completa | Política y PDF (`EMPRESA_DIRECCION`) | Juan, con el cliente |
| Teléfono | Política y PDF (`EMPRESA_TELEFONO`) | Juan, con el cliente |
| Correo de contacto y de privacidad | Política, PDF (`EMPRESA_CORREO`) y ejercicio de derechos | Juan, con el cliente |
| Proveedor de alojamiento | Lista de empresas que tratan los datos | Hiba |
| Proveedor de correo (cuenta SMTP) | Idem | Hiba y Marcos |
| Entidad bancaria o pasarela de pago | Idem, cuando haya pago real | Equipo y cliente |
| Cuánto tiempo se guardan solicitudes, contactos y chat | Plazos de conservación (el borrador propone 1 año) | Cliente |
| ¿La web se publica con HTTPS y con datos dentro de la Unión Europea? | Apartados de seguridad y destinatarios | Hiba |

Los cuatro datos de empresa se escriben también en `controlador/.env` (`EMPRESA_*`) para que salgan en las facturas y las citas en PDF. Sin ellos no se escriben, y no hay ningún dato inventado.

## 3. Aviso de cookies (sugerencia, Juan decide)

Solo se usan cookies técnicas, que según el artículo 22.2 de la LSSI no necesitan consentimiento. Basta un aviso informativo, sin botones de aceptar o rechazar.

**Texto:** «Esta web usa solo cookies técnicas, necesarias para que funcionen el carrito y tu sesión. No usamos cookies de publicidad ni de seguimiento.» + enlace «Más información» a `privacidad.html#cookies` + botón «Entendido».

**HTML** (al final del `body` de `index.html`):
```html
<aside id="aviso-cookies" aria-label="Aviso de cookies" hidden>
<p>Esta web usa solo cookies técnicas, necesarias para que funcionen el carrito y tu sesión. No usamos cookies de publicidad ni de seguimiento. <a href="privacidad.html#cookies">Más información</a></p>
<button type="button">Entendido</button>
</aside>
```

**JavaScript** (archivo nuevo `aviso-cookies.js`, cargado con `defer` como los demás):
```js
(() => {
  const CLAVE = 'monfergra-aviso-cookies';
  const aviso = document.querySelector('#aviso-cookies');
  if (!aviso) return;
  let visto = false;
  try { visto = localStorage.getItem(CLAVE) === '1'; } catch { /* sin almacenamiento: se muestra siempre */ }
  if (visto) return;
  aviso.hidden = false;
  aviso.querySelector('button').addEventListener('click', () => {
    try { localStorage.setItem(CLAVE, '1'); } catch { /* nada */ }
    aviso.hidden = true;
  });
})();
```

**CSS** (al final de `estilo.css`):
```css
#aviso-cookies { position: fixed; inset: auto 0 0 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; padding: 1rem max(5vw, 1rem); background: white; border-top: 2px solid #202020; }
#aviso-cookies p { margin: 0; flex: 1 1 20rem; }
#aviso-cookies button { margin: 0; }
@media print { #aviso-cookies { display: none; } }
```
El atributo `hidden` ya funciona con `display: flex` porque `estilo.css` tiene `[hidden] { display: none !important; }`.

## 4. Qué datos guarda la web (para contestar en la defensa)

| Dato | Dónde se guarda | Quién puede verlo |
|---|---|---|
| Nombre, correo, teléfono, NIF y dirección de facturación | Tabla `visitante` | Administrador |
| Contacto de cada solicitud | `solicitud` (`contacto_*`) | Administrador; el cliente en Mi área |
| Localidad, descripción y fotos del presupuesto | `solicitud_presupuesto`, `foto_solicitud` (las fotos, sin metadatos: ni GPS, ni fecha, ni cámara) | Administrador (las fotos, solo él) |
| Dirección de la piscina, fechas, horario | `solicitud_socorrismo` | Administrador |
| Importe, estado y número de operación del pago (nunca la tarjeta) | `pago` | Administrador |
| Justificante de pago y cita en PDF | `documento` y `controlador/subidas/documentos/` | Quien hizo el pedido y el administrador |
| Pedido sin pagar | Se cancela a los 7 días y se borran sus fotos (el servidor lo mira al arrancar y cada hora) | Administrador, hasta que se cancela |
| Aceptación de la privacidad y de las condiciones | El servidor la exige, pero aún no guarda cuándo se aceptó: falta la columna en el modelo (se ha pedido a Jose) | — |
| Mensajes de contacto | `mensaje_contacto` | Administrador |
| Opiniones | `encuesta` | El público, solo si el administrador la publica (puntuación, comentario y nombre mostrado) |
| Chat | `conversacion`, `mensaje_chat` | Administrador |
| Cuentas de cliente (la contraseña, con bcrypt) | `cliente` | El propio cliente; la contraseña, nadie |
| Sesión | `sesion` (se borran las caducadas al arrancar) | Nadie: es técnica |
| Dirección IP, y la cuenta o el correo con que se intenta entrar | Solo en la memoria del servidor, para limitar intentos (como máximo una hora). No se guarda en la base | Nadie |

**Cookies reales.** Solo `connect.sid` (técnica, propia, `HttpOnly`, `SameSite=Lax`, `Secure` si hay HTTPS, se borra al cerrar el navegador) y, en el almacenamiento de sesión, `monfergra-pedido`. En las herramientas del navegador, pestaña Aplicación, se ven esas dos y nada más. Si la demostración se publica en github.io (modo demostración), se guardan además datos ficticios con claves `monfergra-demo-*`: habría que añadir esa fila a la tabla de cookies.

## 5. Esqueleto de «Condiciones de la reserva» (falta decidir)

La confirmación del pedido pide «Acepto las condiciones de la reserva», pero ese texto tampoco existe. Son reglas del negocio y las decide el cliente (AGENTS.md: se preguntan a Juan). Lo que ya está decidido por cómo funciona el servidor, y lo que falta:

- **Qué se paga:** el importe fijo de cada servicio: visita técnica en Obras y Piscinas, reserva en Socorrismo. *Falta:* si el importe de la visita se descuenta del presupuesto final.
- **Cuándo se confirma:** MONFERGRA revisa la solicitud y, si la acepta, confirma el día y la hora por correo, con el PDF de confirmación.
- **Si MONFERGRA rechaza la solicitud:** hoy el sistema avisa por correo pero **no devuelve el dinero**. *Falta decidir* si se devuelve y cómo, sobre todo cuando haya pasarela real.
- **Cambios y cancelaciones:** *falta* plazo y condiciones.
- **Justificante:** el PDF es un justificante de pago, no una factura con el IVA desglosado (desde el 12/12 se titula «Justificante de pago»). *Falta confirmar* con el cliente si debe valer como factura.
- **Plazo para pagar:** un pedido que no se paga en 7 días se cancela y se borran sus fotos (decidido el 12/12).
- **Fechas:** las reservas de socorrismo y las citas se admiten como mucho a un año vista.
- **Pago de demostración:** mientras la pasarela sea simulada, no se cobra nada y el PDF lo dice.

## 6. Avisos honestos

- **El único borrado automático es el de los pedidos sin pagar** (a los 7 días, con sus fotos). No hay pantalla de baja: los derechos (acceso, rectificación, supresión) se atienden a mano, con consultas a la base. El texto promete contestar en un mes; hay que decidir quién lo hace.
- El texto menciona el chat y la cuenta de cliente porque el servidor ya los admite, pero la vista aún no tiene esas pantallas. Si no entran en la entrega, quitar esa fila de la tabla de datos.
- Los plazos de conservación son una propuesta (las facturas, hasta seis años por las normas mercantiles y fiscales) y, salvo el de los pedidos sin pagar, no están programados en ningún sitio.
- «La web se publica con HTTPS» y «los datos se tratan dentro de la Unión Europea» son afirmaciones que solo valen si se cumplen en el hosting real. Están marcadas para confirmar con Hiba.
