const servicios = require('../modelos/servicioModelo');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');
const { entero } = require('../validadores/comun');
const { validar } = require('../validadores/servicio');

exports.adminListar = async (req, res) => {
  try { exito(res, await servicios.listarAdmin()); }
  catch (e) { registrar(e); fallo(res, 'No se pudieron leer los servicios'); }
};

exports.cambiarImporte = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !/^\d+$/.test(req.params.id)) return fallo(res, 'Identificador de servicio no válido', 400);
    const { datos, errores } = validar(req.body);
    if (errores.importe_fijo) return invalido(res, errores);
    const resultado = await servicios.cambiarImporte(id, datos.importe_fijo, req.session.usuario.id);
    if (!resultado) return fallo(res, 'Servicio no encontrado', 404);
    const o = resultado.conflicto;
    if (o) {
      const descuento = Number(o.valor).toFixed(2).replace('.', ',') + (o.tipo_descuento === 'importe' ? ' €' : ' %');
      return invalido(res, { importe_fijo: `La oferta «${o.titulo}» con un descuento de ${descuento} dejaría la reserva gratis. Aumenta el importe.` });
    }
    exito(res, resultado.servicio);
  } catch (e) { registrar(e); fallo(res, 'No se pudo cambiar el importe'); }
};

exports.listar = async (req, res) => {
  try { exito(res, await servicios.listar()); }
  catch (e) { registrar(e); fallo(res, 'No se pudo leer el catálogo'); }
};
