const servicios = require('../modelos/servicioModelo');
const { registrar } = require('../logica/registro');
const { exito, fallo } = require('../respuestas');

exports.listar = async (req, res) => {
  try { exito(res, await servicios.listar()); }
  catch (e) { registrar(e); fallo(res, 'No se pudo leer el catálogo'); }
};
