// LÓGICA DE NEGOCIO de importes. Las ofertas descuentan sobre el importe fijo del servicio
// (tipo_descuento porcentaje | importe). Nunca hay precios de servicio, solo importes de reserva.
// Las cuentas se hacen en céntimos enteros: con decimales binarios, 1,15 € con un 50 % daba 0,57 € y no 0,58 €.
const aCentimos = (euros) => Math.round(Number(euros) * 100);
const aEuros = (centimos) => (centimos / 100).toFixed(2);

// Importe en céntimos tras aplicar UNA oferta (nunca menos de 0)
function centimosConOferta(importeFijo, oferta) {
  const base = aCentimos(importeFijo);
  const queda = oferta.tipo_descuento === 'porcentaje'
    ? Math.round(base * (10000 - aCentimos(oferta.valor)) / 10000) // lo que queda, redondeado al céntimo
    : base - aCentimos(oferta.valor);
  return Math.max(0, queda);
}

// importe (en euros, número) tras aplicar UNA oferta
const importeConOferta = (importeFijo, oferta) => centimosConOferta(importeFijo, oferta) / 100;

// De varias ofertas activas de un servicio, aplica la más favorable al cliente (a igualdad, la de menor orden)
function desglosarOferta(importeFijo, ofertas = []) {
  let mejor = null, centimos = aCentimos(importeFijo);
  for (const o of ofertas) {
    const candidato = centimosConOferta(importeFijo, o);
    if (candidato < centimos) { centimos = candidato; mejor = o; }
  }
  return { importe: aEuros(centimos), oferta_id: mejor ? mejor.id : null, oferta_titulo: mejor?.titulo ?? null,
    importe_base: aEuros(aCentimos(importeFijo)), descuento: aEuros(aCentimos(importeFijo) - centimos) };
}

// El carrito solo necesita el importe final y el identificador de la oferta.
function aplicarMejorOferta(importeFijo, ofertas) {
  const { importe, oferta_id } = desglosarOferta(importeFijo, ofertas);
  return { importe, oferta_id };
}

// Suma exacta de importes ('12.50', 7.3…): devuelve el texto con 2 decimales
const sumar = (importes) => aEuros(importes.reduce((suma, x) => suma + aCentimos(x), 0));

module.exports = { importeConOferta, aplicarMejorOferta, desglosarOferta, sumar };
