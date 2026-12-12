// Validación del formulario de contacto. Campos = columnas de mensaje_contacto del DBML.
// Vista (Juan): remitente -> nombre, respuesta -> contacto, consulta -> mensaje; y la casilla privacidad.
const { validarCampos, privacidadAceptada, MENSAJE_PRIVACIDAD, PATRON_TELEFONO, PATRON_CORREO } = require('./comun');
// La vista pide un correo, pero la columna admite también un teléfono
const CORREO_O_TELEFONO = { test: (v) => PATRON_CORREO.test(v) || PATRON_TELEFONO.test(v) };
const REGLAS = {
  nombre:   { obligatorio: true, max: 100, mensaje: 'Escribe tu nombre.' },
  contacto: { obligatorio: true, max: 150, patron: CORREO_O_TELEFONO,
              mensaje: 'Escribe un correo válido (nombre@dominio.es) o un teléfono de 9 a 15 cifras.' },
  mensaje:  { obligatorio: true, max: 2000, mensaje: 'Escribe tu mensaje.' }
};
function validar(entrada = {}) {
  const { datos, errores } = validarCampos(REGLAS, entrada);
  if (!privacidadAceptada(entrada.privacidad)) errores.privacidad = MENSAJE_PRIVACIDAD;
  return { datos, errores };
}
module.exports = { validar, REGLAS };
