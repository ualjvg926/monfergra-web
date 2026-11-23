const servicios = require('../modelos/servicioModelo');
const { exito, fallo } = require('../respuestas');

exports.listar = async (req, res) => {
  try { exito(res, await servicios.listar()); }
  catch (e) { console.error(e); fallo(res, 'No se pudo leer el catálogo'); }
};
