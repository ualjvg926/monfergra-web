// Carrito guardado en la sesión. Cada línea es una SOLICITUD (no hay precios de servicio):
// solo se guarda el importe fijo de reserva del servicio.
// Cuando exista el modelo de pedido, "confirmar" pasará estas líneas a la BD.
const servicios = require('../modelos/servicioModelo');
const { validar } = require('../validadores/solicitudPresupuesto');
const { exito, fallo, invalido } = require('../respuestas');

const carrito = (req) => (req.session.carrito ||= []);

exports.ver = (req, res) => {
  const lineas = carrito(req);
  exito(res, { lineas, total_lineas: lineas.length });
};

exports.anadir = async (req, res) => {
  try {
    const servicio = await servicios.buscarPorId(Number(req.body.servicio_id));
    if (!servicio) return invalido(res, { servicio_id: 'Servicio no válido.' });
    if (servicio.tipo_solicitud !== 'presupuesto')
      return invalido(res, { servicio_id: 'Este servicio no admite solicitud de presupuesto.' });
    const { datos, errores } = validar(req.body);
    if (Object.keys(errores).length) return invalido(res, errores);
    const linea = {
      id: Date.now().toString(36),
      servicio_id: servicio.id,
      servicio: servicio.nombre,
      importe: servicio.importe_fijo,
      ...datos
    };
    carrito(req).push(linea);
    exito(res, linea, 201);
  } catch (e) { console.error(e); fallo(res, 'No se pudo añadir al carrito'); }
};

exports.quitar = (req, res) => {
  const antes = carrito(req).length;
  req.session.carrito = carrito(req).filter((l) => l.id !== req.params.id);
  if (req.session.carrito.length === antes) return fallo(res, 'La solicitud no está en el carrito', 404);
  exito(res, { total_lineas: req.session.carrito.length });
};
