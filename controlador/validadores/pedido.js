// Validación de los datos de facturación al crear el pedido (pantalla "Confirmar pedido").
// Campos que envía la vista: titular, domicilio, emailfactura. nif es opcional.
const { validarCampos } = require('./comun');
const REGLAS = {
  titular:      { obligatorio: true,  max: 100, mensaje: 'Escribe el nombre o la razón social.' },
  domicilio:    { obligatorio: true,  max: 255, mensaje: 'Escribe la dirección de facturación.' },
  emailfactura: { obligatorio: true,  max: 150, patron: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  mensaje: 'Escribe un correo válido, por ejemplo nombre@dominio.es.' },
  nif:          { obligatorio: false, max: 15, patron: /^[A-Za-z0-9-]{8,15}$/,
                  mensaje: 'El NIF o CIF no es válido.' }
};
const validar = (entrada) => validarCampos(REGLAS, entrada);
module.exports = { validar, REGLAS };
