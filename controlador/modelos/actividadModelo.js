// anotar(conexionOPool, datos) -> Promise<void>. El detalle solo admite ids, estados e importes.
async function anotar(conexionOPool, { administradorId = null, clienteId = null, accion, entidad,
  entidadId = null, detalle = null }) {
  const breve = detalle == null ? null : Array.from(String(detalle)).slice(0, 255).join('');
  await conexionOPool.query(
    `INSERT INTO actividad (administrador_id, cliente_id, accion, entidad, entidad_id, detalle)
     VALUES (?, ?, ?, ?, ?, ?)`, [administradorId, clienteId, accion, entidad, entidadId, breve]);
}

module.exports = { anotar };
