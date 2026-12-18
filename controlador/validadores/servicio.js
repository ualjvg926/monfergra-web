const { texto } = require('./comun');

function validar(entrada = {}) {
  const valor = texto(entrada.importe_fijo).trim().replace(',', '.');
  const datos = {}, errores = {};
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(valor) || Number(valor) <= 0) {
    errores.importe_fijo = 'Escribe un importe entre 0,01 y 999999,99 € con dos decimales como máximo.';
  } else datos.importe_fijo = Number(valor).toFixed(2);
  return { datos, errores };
}

module.exports = { validar };
