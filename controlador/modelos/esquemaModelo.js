// MODELO del esquema: comprueba que la base de datos tiene lo que el controlador necesita.
// Sirve para avisar al arrancar si falta importar algún script de modelo/ (en producción, para no arrancar).
//   faltan(requisitos) -> [{ tabla, columna? }]   los requisitos que NO se cumplen
//     requisitos: [{ tabla, columna? }]  (sin columna: basta con que exista la tabla)
const bd = require('./conexion');

async function faltan(requisitos) {
  const [f] = await bd.query(
    'SELECT TABLE_NAME AS tabla, COLUMN_NAME AS columna FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()');
  const columnas = new Set(f.map((x) => `${x.tabla}.${x.columna}`));
  const tablas = new Set(f.map((x) => x.tabla));
  return requisitos.filter((r) => !(r.columna ? columnas.has(`${r.tabla}.${r.columna}`) : tablas.has(r.tabla)));
}
module.exports = { faltan };
