// MODELO de servicio. Es el ÚNICO sitio con SQL para esta entidad.
// Cuando Jose entregue el modelo real, solo hay que sustituir el cuerpo de estas
// funciones manteniendo nombres y lo que devuelven:
//   listar()        -> [{ id, nombre, tipo_solicitud, importe_fijo }]
//   buscarPorId(id) -> { id, nombre, tipo_solicitud, importe_fijo } | null
// Los nombres de campo son los de monfergra.dbml.
const bd = require('./conexion');

async function listar() {
  const [filas] = await bd.query(
    'SELECT id, nombre, tipo_solicitud, importe_fijo FROM servicio ORDER BY id');
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await bd.query(
    'SELECT id, nombre, tipo_solicitud, importe_fijo FROM servicio WHERE id = ?', [id]);
  return filas[0] || null;
}

module.exports = { listar, buscarPorId };
