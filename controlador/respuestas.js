// Formato único de respuesta: { ok, data | error }. La Vista siempre recibe esto.
const exito = (res, data, estado = 200) => res.status(estado).json({ ok: true, data });
const fallo = (res, error, estado = 500, extra) => res.status(estado).json({ ok: false, error, ...extra });
// Errores de validación: 400 con la lista de campos para que la Vista los pinte junto a cada campo
const invalido = (res, campos) =>
  res.status(400).json({ ok: false, error: 'Datos no válidos', campos });
module.exports = { exito, fallo, invalido };
