// LÓGICA de la pasarela de pago: decide si el cobro es simulado (de pruebas, sin cargo) o no.
// Pasarela real: sustituir cobrar() de pagoControlador por la llamada a la pasarela elegida y confirmar
// el resultado en el servidor; el resto del flujo (pedido, pago, factura, correo) no cambia.
//   PASARELA=simulada          (por defecto) cobro de pruebas
//   PASARELA_DEMO=si           permite el cobro simulado también con NODE_ENV=production
//                              (demostración en el hosting: se avisa al arrancar y la factura lo indica)
// En producción, sin PASARELA_DEMO=si, el pago responde 501 hasta que haya una pasarela real.
const simulada = () =>
  (process.env.PASARELA || 'simulada') === 'simulada'
  && (process.env.NODE_ENV !== 'production' || process.env.PASARELA_DEMO === 'si');

const demoEnProduccion = () => process.env.NODE_ENV === 'production' && simulada();

module.exports = { simulada, demoEnProduccion };
