const ofertas = require('../modelos/ofertaModelo');
const servicios = require('../modelos/servicioModelo');
const { validar } = require('../validadores/oferta');
const { entero } = require('../validadores/comun');
const { importeConOferta } = require('../logica/importes');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

// Lo que ve el público: oferta + importe de reserva ya descontado
const publica = (o) => ({ id: o.id, servicio_id: o.servicio_id, servicio: o.servicio, titulo: o.titulo,
  descripcion: o.descripcion, tipo_descuento: o.tipo_descuento, valor: o.valor,
  fecha_inicio: o.fecha_inicio, fecha_fin: o.fecha_fin,
  importe_reserva: o.importe_fijo, importe_con_oferta: importeConOferta(o.importe_fijo, o).toFixed(2) });

// GET /api/ofertas/activas
exports.activas = async (req, res) => {
  try { exito(res, (await ofertas.listarActivas()).map(publica)); }
  catch (e) { registrar(e); fallo(res, 'No se pudieron leer las ofertas'); }
};

// GET /api/admin/ofertas
exports.adminListar = async (req, res) => {
  try { exito(res, await ofertas.listarTodas()); }
  catch (e) { registrar(e); fallo(res, 'No se pudieron leer las ofertas'); }
};

// Lo detecta el modelo si el importe del servicio ha bajado entre esta validación y el guardado.
const IMPORTE_CAMBIADO = 'El importe del servicio acaba de cambiar y con este descuento la reserva saldría gratis. Revisa el descuento.';

async function validarCompleta(body) {
  const { datos, errores } = validar(body);
  if (datos.servicio_id && !errores.servicio_id) {
    const sv = await servicios.buscarPorId(datos.servicio_id);
    if (!sv) errores.servicio_id = 'El servicio elegido no existe.';
    else if (!errores.tipo_descuento && !errores.valor && importeConOferta(sv.importe_fijo, datos) <= 0) {
      errores.valor = datos.tipo_descuento === 'importe'
        ? `El descuento tiene que ser menor que el importe de la reserva (${sv.importe_fijo} €): la reserva no puede salir gratis.`
        : 'Con este descuento la reserva quedaría en 0,00 €: no puede salir gratis.';
    }
  }
  return { datos, errores };
}

// POST /api/admin/ofertas
exports.crear = async (req, res) => {
  try {
    const { datos, errores } = await validarCompleta(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    const id = await ofertas.crear(datos, req.session.usuario.id);
    if (id === ofertas.GRATIS) return invalido(res, { valor: IMPORTE_CAMBIADO });
    exito(res, await ofertas.buscarPorId(id), 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo crear la oferta'); }
};

// PUT /api/admin/ofertas/:id
exports.actualizar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    const actual = id && await ofertas.buscarPorId(id);
    if (!actual) return fallo(res, 'Oferta no encontrada', 404);
    const { datos, errores } = await validarCompleta(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    // Si no se manda «activa», se conserva (antes, editar una oferta desactivada la volvía a activar)
    if (req.body.activa === undefined) datos.activa = Boolean(actual.activa);
    const oferta = await ofertas.actualizar(id, datos, req.session.usuario.id);
    if (oferta === ofertas.GRATIS) return invalido(res, { valor: IMPORTE_CAMBIADO });
    exito(res, oferta);
  } catch (e) { registrar(e); fallo(res, 'No se pudo actualizar la oferta'); }
};

// PATCH /api/admin/ofertas/:id/activa   { activa: true|false }   (quitar o reactivar)
exports.cambiarActiva = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (typeof req.body.activa !== 'boolean') return invalido(res, { activa: 'Indica true o false.' });
    const r = id && await ofertas.cambiarActiva(id, req.body.activa, req.session.usuario.id);
    if (r === ofertas.GRATIS) {
      return fallo(res, 'Con el importe actual del servicio, esta oferta dejaría la reserva gratis. Cambia el descuento antes de reactivarla.', 409);
    }
    if (!r) return fallo(res, 'Oferta no encontrada', 404);
    exito(res, r);
  } catch (e) { registrar(e); fallo(res, 'No se pudo actualizar la oferta'); }
};

// DELETE /api/admin/ofertas/:id   (si ya la usa una solicitud, hay que desactivarla en su lugar)
exports.eliminar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !(await ofertas.eliminar(id, req.session.usuario.id))) return fallo(res, 'Oferta no encontrada', 404);
    exito(res, { eliminada: id });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') return fallo(res, 'La oferta ya se ha usado en solicitudes. Desactívala en lugar de borrarla.', 409);
    registrar(e); fallo(res, 'No se pudo borrar la oferta');
  }
};
