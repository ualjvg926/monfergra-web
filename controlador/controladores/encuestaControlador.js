const encuestas = require('../modelos/encuestaModelo');
const servicios = require('../modelos/servicioModelo');
const { validar } = require('../validadores/encuesta');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

// POST /api/encuestas   { servicio_id, puntuacion, comentario?, nombre_mostrado? }
exports.crear = async (req, res) => {
  try {
    const { datos, errores } = validar(req.body);
    if (!errores.servicio_id && !(await servicios.buscarPorId(datos.servicio_id)))
      errores.servicio_id = 'El servicio elegido no existe.';
    if (Object.keys(errores).length) return invalido(res, errores);
    const id = await encuestas.crear({ ...datos, clienteId: req.session.usuario?.rol === 'cliente' ? req.session.usuario.id : null });
    req.session.haEnviado = true; // la sesión se conserva para el freno anti-spam
    exito(res, { id }, 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo guardar la valoración'); }
};

// GET /api/encuestas/resumen
exports.resumen = async (req, res) => {
  try { exito(res, await encuestas.resumen()); }
  catch (e) { registrar(e); fallo(res, 'No se pudo calcular el resumen'); }
};

// GET /api/encuestas/publicadas?limite=6   (máx. 20)
exports.publicadas = async (req, res) => {
  try {
    const n = Math.min(Math.max(parseInt(req.query.limite, 10) || 6, 1), 20);
    exito(res, await encuestas.listarPublicadas(n));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer las opiniones'); }
};

// GET /api/admin/encuestas?publicada=0|1
exports.adminListar = async (req, res) => {
  try {
    const p = req.query.publicada;
    if (p !== undefined && !['0', '1'].includes(p)) return invalido(res, { publicada: 'Usa 0 o 1.' });
    exito(res, await encuestas.listarAdmin(p === undefined ? null : p === '1'));
  } catch (e) { registrar(e); fallo(res, 'No se pudieron leer las encuestas'); }
};

// PATCH /api/admin/encuestas/:id   { publicada: true|false }   (interruptor "En inicio")
exports.adminPublicar = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return fallo(res, 'Encuesta no encontrada', 404);
    if (typeof req.body.publicada !== 'boolean') return invalido(res, { publicada: 'Indica true o false.' });
    const r = await encuestas.cambiarPublicada(id, req.body.publicada, req.session.usuario.id);
    if (!r) return fallo(res, 'Encuesta no encontrada', 404);
    exito(res, r);
  } catch (e) { registrar(e); fallo(res, 'No se pudo actualizar la encuesta'); }
};
