// MODELO de servicio. Es el ÚNICO sitio con SQL para esta entidad.
// Si cambia el modelo, solo hay que sustituir el cuerpo de estas
// funciones manteniendo nombres y lo que devuelven:
//   listar()        -> [{ id, nombre, tipo_solicitud, importe_fijo }]
//   buscarPorId(id) -> { id, nombre, tipo_solicitud, importe_fijo } | null
// Los nombres de campo son los de monfergra.dbml.
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');
const { importeConOferta } = require('../logica/importes');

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

// También cuentan las programadas, aunque aún no se apliquen al carrito.
const PENDIENTES = 'activa = 1 AND fecha_fin >= CURDATE()';

async function listarAdmin() {
  const [filas] = await bd.query(
    `SELECT s.id, s.nombre, s.tipo_solicitud, s.importe_fijo,
       (SELECT COUNT(*) FROM oferta WHERE servicio_id = s.id AND ${PENDIENTES}) AS ofertas_activas
     FROM servicio s ORDER BY s.id`);
  return filas;
}

function cambiarImporte(id, importe, administradorId) {
  return transaccion(async (con) => {
    const [[servicio]] = await con.query(
      'SELECT id, nombre, tipo_solicitud, importe_fijo FROM servicio WHERE id = ? FOR UPDATE', [id]);
    if (!servicio) return null;
    const [ofertas] = await con.query(
      `SELECT titulo, tipo_descuento, valor FROM oferta WHERE servicio_id = ? AND ${PENDIENTES} FOR UPDATE`, [id]);
    const conflicto = ofertas.find(o => importeConOferta(importe, o) <= 0);
    if (conflicto) return { conflicto };

    await con.query('UPDATE servicio SET importe_fijo = ? WHERE id = ?', [importe, id]);
    await actividad.anotar(con, { administradorId, accion: 'servicio.importe', entidad: 'servicio',
      entidadId: id, detalle: `${servicio.importe_fijo} → ${importe}` });
    return { servicio: { ...servicio, importe_fijo: importe, ofertas_activas: ofertas.length } };
  });
}

module.exports = { listar, buscarPorId, listarAdmin, cambiarImporte };
