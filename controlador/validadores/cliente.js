// Validación de las cuentas de cliente: registro, datos personales y cambio de contraseña.
// La vista pinta cada mensaje junto a su campo (campos = nombres de los campos del formulario).
const { texto, validarCampos, privacidadAceptada, MENSAJE_PRIVACIDAD, PATRON_TELEFONO, PATRON_CORREO,
  MENSAJE_CORREO } = require('./comun');

const REGLA_NOMBRE = { obligatorio: true, max: 100, mensaje: 'Escribe tu nombre.' };
const REGLA_TELEFONO = { obligatorio: false, max: 20, patron: PATRON_TELEFONO,
  mensaje: 'Escribe un teléfono válido, solo números (9 a 15 cifras).' };

// De 8 a 72 caracteres (bcrypt solo lee los 72 primeros bytes), con letras y números
function errorDeContrasena(c) {
  if (!c) return 'Escribe una contraseña.';
  if (c.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (Buffer.byteLength(c) > 72) return 'La contraseña es demasiado larga (máximo 72 caracteres).';
  if (!/\p{L}/u.test(c) || !/\d/.test(c)) return 'La contraseña debe llevar letras y números.';
  return '';
}

// POST /api/auth/registro   { nombre, correo, telefono?, contrasena, privacidad }
function validarRegistro(entrada = {}) {
  const { datos, errores } = validarCampos({
    nombre: REGLA_NOMBRE,
    correo: { obligatorio: true, max: 150, patron: PATRON_CORREO, mensaje: MENSAJE_CORREO },
    telefono: REGLA_TELEFONO
  }, entrada);
  datos.correo = datos.correo.toLowerCase();
  datos.contrasena = texto(entrada.contrasena); // las contraseñas no se recortan
  const e = errorDeContrasena(datos.contrasena);
  if (e) errores.contrasena = e;
  if (!privacidadAceptada(entrada.privacidad)) errores.privacidad = MENSAJE_PRIVACIDAD;
  return { datos, errores };
}

// PUT /api/mi/datos   { nombre, persona_contacto?, telefono?, nif?, direccion? }   (lo que se deja vacío se borra)
function validarDatos(entrada = {}) {
  return validarCampos({
    nombre: REGLA_NOMBRE,
    persona_contacto: { obligatorio: false, max: 100, mensaje: 'Escribe el nombre de la persona de contacto.' },
    telefono: REGLA_TELEFONO,
    nif: { obligatorio: false, max: 15, patron: /^[A-Za-z0-9-]{8,15}$/, mensaje: 'El NIF o CIF no es válido.' },
    direccion: { obligatorio: false, max: 255, mensaje: 'Escribe la dirección de facturación.' }
  }, entrada);
}

// PUT /api/mi/contrasena   { actual, nueva }
function validarCambioDeContrasena(entrada = {}) {
  const errores = {};
  const datos = { actual: texto(entrada.actual), nueva: texto(entrada.nueva) };
  if (!datos.actual) errores.actual = 'Escribe tu contraseña actual.';
  const e = errorDeContrasena(datos.nueva);
  if (e) errores.nueva = e;
  else if (datos.nueva === datos.actual) errores.nueva = 'La contraseña nueva debe ser distinta de la actual.';
  return { datos, errores };
}
module.exports = { validarRegistro, validarDatos, validarCambioDeContrasena, errorDeContrasena };
