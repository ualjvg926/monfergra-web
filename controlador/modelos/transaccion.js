// Ejecuta el cambio y su actividad en la misma conexión. Devuelve el resultado del trabajo.
const bd = require('./conexion');

async function transaccion(trabajo) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const resultado = await trabajo(con);
    await con.commit();
    return resultado;
  } catch (e) {
    await con.rollback();
    throw e;
  } finally { con.release(); }
}

module.exports = { transaccion };
