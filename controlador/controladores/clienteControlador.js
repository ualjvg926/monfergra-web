// Mi área del cliente (todo bajo /api/mi, solo rol cliente): sus datos, su contraseña y sus solicitudes.
// Los pedidos y los documentos salen de pedidoControlador y documentoControlador, con el mismo patrón.
const bcrypt = require('bcryptjs');
const clientes = require('../modelos/clienteModelo');
const solicitudes = require('../modelos/solicitudModelo');
const { reservar } = require('../middleware/limite');
const { validarDatos, validarCambioDeContrasena } = require('../validadores/cliente');
const { entero, fechaReal } = require('../validadores/comun');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

// Cambio de contraseña: 5 intentos con la contraseña actual por cuenta cada 15 minutos (quien tenga una
// sesión ajena abierta no puede probar contraseñas sin límite)
const INTENTOS_CAMBIO = 5, VENTANA_MS = 15 * 60 * 1000;

const ESTADOS = ['pendiente', 'confirmada', 'rechazada', 'completada'];

// Lo que ve el cliente de sí mismo (sin identificadores internos)
const perfil = (c) => ({ nombre: c.nombre, persona_contacto: c.persona_contacto, correo: c.correo, telefono: c.telefono, nif: c.nif,
  direccion: c.direccion, fecha_alta: c.fecha_alta });

// La cuenta puede haberse borrado con la sesión abierta
const cuentaPerdida = (res) => fallo(res, 'La cuenta ya no existe. Vuelve a iniciar sesión.', 401);

// GET /api/mi/datos
exports.datos = async (req, res) => {
  try {
    const c = await clientes.buscarPorId(req.session.usuario.id);
    if (!c) return cuentaPerdida(res);
    exito(res, perfil(c));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer tus datos'); }
};

// PUT /api/mi/datos   { nombre, persona_contacto?, telefono?, nif?, direccion? }   (el correo no se cambia desde aquí)
exports.actualizarDatos = async (req, res) => {
  try {
    const { datos, errores } = validarDatos(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    const c = await clientes.actualizar(req.session.usuario.id, datos);
    if (!c) return cuentaPerdida(res);
    req.session.usuario.nombre = c.nombre;
    exito(res, perfil(c));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron guardar tus datos'); }
};

// Cierra las demás sesiones de este cliente (otros navegadores): tras cambiar la contraseña, quien entró con
// la antigua deja de tener acceso. La sesión desde la que se cambia sigue abierta.
function cerrarOtrasSesiones(req) {
  const almacen = req.sessionStore, id = req.session.usuario.id;
  if (almacen.cerrarDeUsuario) return almacen.cerrarDeUsuario('cliente', id, req.sessionID);
  // Sesiones en memoria (solo en desarrollo)
  return new Promise((bien) => almacen.all((err, todas) => {
    for (const [sid, s] of Object.entries(todas || {}))
      if (sid !== req.sessionID && s.usuario?.rol === 'cliente' && s.usuario.id === id) almacen.destroy(sid);
    bien();
  }));
}

// PUT /api/mi/contrasena   { actual, nueva }
exports.cambiarContrasena = async (req, res) => {
  const { datos, errores } = validarCambioDeContrasena(req.body);
  if (Object.keys(errores).length) return invalido(res, errores);
  const id = req.session.usuario.id;
  // El intento se apunta antes de comprobarlo; solo siguen contando los de contraseña actual incorrecta
  const devolver = reservar(`cambio-contrasena|${id}`, INTENTOS_CAMBIO, VENTANA_MS);
  if (!devolver) return fallo(res, 'Demasiados intentos. Espera 15 minutos.', 429);
  try {
    const hash = await clientes.contrasenaDe(id);
    if (!hash) { devolver(); return cuentaPerdida(res); }
    if (!await bcrypt.compare(datos.actual, hash)) return invalido(res, { actual: 'La contraseña actual no es correcta.' });
    devolver();
    await clientes.cambiarContrasena(id, await bcrypt.hash(datos.nueva, 10));
    await cerrarOtrasSesiones(req).catch(registrar);
    exito(res, { contrasena: 'cambiada' });
  } catch (e) { devolver(); registrar(e); fallo(res, 'No se pudo cambiar la contraseña'); }
};

// GET /api/mi/solicitudes?estado=&servicio=&desde=&hasta=&limite=&offset=   (visitas técnicas y reservas de socorrista de sus pedidos)
exports.solicitudes = async (req, res) => {
  try {
    const { estado, servicio, desde, hasta } = req.query;
    const errores = {};
    if (estado && !ESTADOS.includes(estado)) errores.estado = `Estado no válido. Usa: ${ESTADOS.join(', ')}.`;
    if (servicio && (!entero(servicio) || !/^\d+$/.test(servicio))) errores.servicio = 'Elige un servicio válido.';
    for (const [campo, fecha] of Object.entries({ desde, hasta })) {
      if (fecha && (typeof fecha !== 'string' || !fechaReal(fecha))) errores[campo] = 'Escribe una fecha válida en formato AAAA-MM-DD.';
    }
    if (desde && hasta && !errores.desde && !errores.hasta && desde > hasta)
      errores.hasta = 'La fecha final no puede ser anterior a la inicial.';
    if (Object.keys(errores).length) return invalido(res, errores);
    const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 50, 1), 100);
    const offset = Math.min(Math.max(parseInt(req.query.offset, 10) || 0, 0), 1000000);
    const { filas, total } = await solicitudes.delCliente(req.session.usuario.id, { estado, servicio: entero(servicio), desde, hasta, limite, offset });
    // Sin datos internos: quién la confirmó no se muestra, y de las fotos solo cuántas hay
    const items = filas.map(({ confirmada_por, rechazada_por, completada_por, devuelta_por, fotos, ...s }) => ({ ...s, total_fotos: fotos.length }));
    exito(res, { total, limite, offset, items });
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer tus solicitudes'); }
};
