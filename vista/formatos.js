// Formatos compartidos por registro y contacto, como en validadores/comun.js.
const PATRON_TELEFONO = /^(?=(?:[^0-9]*[0-9]){9,15}[^0-9]*$)\+?[0-9 ]+$/;
const PATRON_CORREO = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

// La base devuelve fechas de calendario en texto. No convertirlas a la zona del navegador.
function fechaCorta(valor) {
  return valor ? valor.slice(0, 10).split('-').reverse().join('/') : '';
}
