// Validación de obras realizadas (gestión del administrador). Campos = columnas de obra_realizada.
// destacada es opcional (casilla "Trabajos destacados"): true/false, también como texto en multipart.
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
  const d = String(entrada.destacada ?? '').trim().toLowerCase();
  if (['true', '1', 'on'].includes(d)) datos.destacada = true;
  else if (['false', '0', 'off'].includes(d)) datos.destacada = false;
  else if (d !== '') errores.destacada = 'Indica si la obra es destacada o no.';
  return { datos, errores };
}
module.exports = { validar };
