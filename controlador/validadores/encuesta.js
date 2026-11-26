// Validación de la encuesta. Campos = columnas de encuesta del DBML.
// Vista (Juan): nota -> puntuacion, comentario -> comentario. Falta que pregunte el servicio (servicio_id).
const { validarCampos } = require('./comun');
const REGLAS = {
  comentario:      { obligatorio: false, max: 2000, mensaje: 'Escribe el comentario.' },
  nombre_mostrado: { obligatorio: false, max: 100, mensaje: 'Escribe tu nombre.' }
};
function validar(entrada = {}) {
  const { datos, errores } = validarCampos(REGLAS, entrada);
  const p = String(entrada.puntuacion ?? '').trim();
  if (!/^[1-5]$/.test(p)) errores.puntuacion = 'Elige una valoración del 1 al 5.';
  else datos.puntuacion = Number(p);
  const s = String(entrada.servicio_id ?? '').trim();
  if (!/^[0-9]+$/.test(s) || Number(s) < 1) errores.servicio_id = 'Elige el servicio que quieres valorar.';
  else datos.servicio_id = Number(s);
  return { datos, errores };
}
module.exports = { validar };
