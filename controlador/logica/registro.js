// Registro de errores sin datos personales. Un error de la base trae la consulta con sus valores (e.sql) y un
// mensaje que puede repetirlos («Duplicate entry 'ana@…' for key…»): de esos se escribe el código y dónde
// ocurrió, nada más. Los demás errores (fallos del programa) se escriben enteros, como antes.
//   registrar(error)  -> lo escribe en la salida de errores; se puede pasar tal cual a .catch(registrar)
function registrar(e) {
  if (e && (e.sqlState !== undefined || e.sql !== undefined || e.sqlMessage !== undefined)) {
    const donde = String(e.stack || '').split('\n').slice(1).join('\n');
    console.error(`Error de la base: ${e.code || 'sin código'} (errno ${e.errno ?? '-'}, sqlState ${e.sqlState ?? '-'})`
      + (donde ? `\n${donde}` : ''));
  } else console.error(e);
}
module.exports = { registrar };
