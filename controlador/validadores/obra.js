// Validación de obras realizadas (gestión del administrador). Campos = columnas de obra_realizada.
// "Destacada" NO existe en el DBML v5: pendiente de decidir con Jose.
const { validarCampos, entero } = require('./comun');
const REGLAS = { titulo: { obligatorio: true, max: 150, mensaje: 'Escribe el título de la obra.' } };
function validar(entrada = {}) {
  const { datos, errores } = validarCampos(REGLAS, entrada);
  datos.servicio_id = entero(entrada.servicio_id);
  if (!datos.servicio_id) errores.servicio_id = 'Elige el servicio de la obra.';
  const a = String(entrada.anio ?? '').trim();
  const maximo = new Date().getFullYear() + 1;
  if (a === '') datos.anio = null;
  else if (!/^\d{4}$/.test(a) || Number(a) < 1950 || Number(a) > maximo) errores.anio = `Escribe un año entre 1950 y ${maximo}.`;
  else datos.anio = Number(a);
  return { datos, errores };
}
module.exports = { validar };
