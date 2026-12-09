// Validación de un mensaje de chat. Reglas en un solo sitio.
const { texto } = require('./comun');
const MAX_MENSAJE = 1000, MAX_NOMBRE = 100;

// Devuelve { datos: { contenido, nombre }, errores }
function validar(entrada = {}, { pedirNombre = false } = {}) {
  const errores = {};
  const contenido = texto(entrada.contenido).trim();
  const nombre = texto(entrada.nombre).trim();
  if (!contenido) errores.contenido = 'Escribe un mensaje.';
  else if (contenido.length > MAX_MENSAJE) errores.contenido = `Máximo ${MAX_MENSAJE} caracteres.`;
  if (pedirNombre && !nombre) errores.nombre = 'Escribe tu nombre.';
  else if (nombre.length > MAX_NOMBRE) errores.nombre = `Máximo ${MAX_NOMBRE} caracteres.`;
  return { datos: { contenido, nombre }, errores };
}
module.exports = { validar };
