// Mi área del cliente (todo bajo /api/mi, solo rol cliente): sus datos, su contraseña y sus solicitudes.
// Los pedidos y los documentos salen de pedidoControlador y documentoControlador, con el mismo patrón.
const bcrypt = require('bcryptjs');
const clientes = require('../modelos/clienteModelo');
const solicitudes = require('../modelos/solicitudModelo');
const { validarDatos, validarCambioDeContrasena } = require('../validadores/cliente');
const { exito, fallo, invalido } = require('../respuestas');

const ESTADOS = ['pendiente', 'confirmada', 'rechazada', 'completada'];

// Lo que ve el cliente de sí mismo (sin identificadores internos)
const perfil = (c) => ({ nombre: c.nombre, correo: c.correo, telefono: c.telefono, nif: c.nif,
  direccion: c.direccion, fecha_alta: c.fecha_alta });

// La cuenta puede haberse borrado con la sesión abierta
const cuentaPerdida = (res) => fallo(res, 'La cuenta ya no existe. Vuelve a iniciar sesión.', 401);

// GET /api/mi/datos
exports.datos = async (req, res) => {
  try {
    const c = await clientes.buscarPorId(req.session.usuario.id);
    if (!c) return cuentaPerdida(res);
    exito(res, perfil(c));
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer tus datos'); }
};

// PUT /api/mi/datos   { nombre, telefono?, nif?, direccion? }   (el correo no se cambia desde aquí)
exports.actualizarDatos = async (req, res) => {
  try {
    const { datos, errores } = validarDatos(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    const c = await clientes.actualizar(req.session.usuario.id, datos);
    if (!c) return cuentaPerdida(res);
    req.session.usuario.nombre = c.nombre;
    exito(res, perfil(c));
  } catch (e) { console.error(e); fallo(res, 'No se pudieron guardar tus datos'); }
};

// PUT /api/mi/contrasena   { actual, nueva }
exports.cambiarContrasena = async (req, res) => {
  try {
    const { datos, errores } = validarCambioDeContrasena(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    const id = req.session.usuario.id;
    const hash = await clientes.contrasenaDe(id);
    if (!hash) return cuentaPerdida(res);
    if (!await bcrypt.compare(datos.actual, hash)) return invalido(res, { actual: 'La contraseña actual no es correcta.' });
    await clientes.cambiarContrasena(id, await bcrypt.hash(datos.nueva, 10));
    exito(res, { contrasena: 'cambiada' });
  } catch (e) { console.error(e); fallo(res, 'No se pudo cambiar la contraseña'); }
};

// GET /api/mi/solicitudes?estado=&limite=&offset=   (visitas técnicas y reservas de socorrista de sus pedidos)
exports.solicitudes = async (req, res) => {
  try {
    const estado = req.query.estado || undefined;
    if (estado && !ESTADOS.includes(estado)) return invalido(res, { estado: `Estado no válido. Usa: ${ESTADOS.join(', ')}.` });
    const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 50, 1), 100);
    const offset = Math.min(Math.max(parseInt(req.query.offset, 10) || 0, 0), 1000000);
    const { filas, total } = await solicitudes.delVisitante(req.session.usuario.visitante_id, { estado, limite, offset });
    // Sin datos internos: quién la confirmó no se muestra, y de las fotos solo cuántas hay
    const items = filas.map(({ confirmada_por, fotos, ...s }) => ({ ...s, total_fotos: fotos.length }));
    exito(res, { total, limite, offset, items });
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer tus solicitudes'); }
};
