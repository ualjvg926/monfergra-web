// LÓGICA DE NEGOCIO de importes. Las ofertas descuentan sobre el importe fijo del servicio
// (tipo_descuento porcentaje | importe). Nunca hay precios de servicio, solo importes de reserva.
const redondear = (n) => Math.round(n * 100) / 100;

// importe tras aplicar UNA oferta
function importeConOferta(importeFijo, oferta) {
  const base = Number(importeFijo);
  const descuento = oferta.tipo_descuento === 'porcentaje' ? base * Number(oferta.valor) / 100 : Number(oferta.valor);
  return Math.max(0, redondear(base - descuento));
}

// De varias ofertas activas de un servicio, aplica la más favorable al cliente (a igualdad, la de menor orden)
function aplicarMejorOferta(importeFijo, ofertas = []) {
  let mejor = null, importe = redondear(Number(importeFijo));
  for (const o of ofertas) {
    const candidato = importeConOferta(importeFijo, o);
    if (candidato < importe) { importe = candidato; mejor = o; }
  }
  return { importe: importe.toFixed(2), oferta_id: mejor ? mejor.id : null };
}
module.exports = { importeConOferta, aplicarMejorOferta };
