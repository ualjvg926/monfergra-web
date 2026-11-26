// Validación del formulario de contacto. Campos = columnas de mensaje_contacto del DBML.
// Vista (Juan): remitente -> nombre, respuesta -> contacto, consulta -> mensaje.
const { validarCampos } = require('./comun');
const REGLAS = {
  nombre:   { obligatorio: true, max: 100, mensaje: 'Escribe tu nombre.' },
  // La vista pide un correo, pero la columna admite también un teléfono
  contacto: { obligatorio: true, max: 150, patron: /^([^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9 ]{9,15})$/,
              mensaje: 'Escribe un correo válido (nombre@dominio.es) o un teléfono de 9 a 15 cifras.' },
  mensaje:  { obligatorio: true, max: 2000, mensaje: 'Escribe tu mensaje.' }
};
module.exports = { validar: (entrada) => validarCampos(REGLAS, entrada), REGLAS };
