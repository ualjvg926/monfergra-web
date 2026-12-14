// MODELO del esquema: comprueba que la base de datos tiene lo que el controlador necesita.
// Sirve para avisar al arrancar si falta importar algún script de modelo/ (en producción, para no arrancar).
//   faltan(requisitos) -> [ requisito ]   los que faltan o no cumplen la definición, con su script
//     requisito: { tabla, columna?, tipo?, indice?, columnas?, script?, distinta? }
//       sin columna ni indice: basta con que exista la tabla
//       columna: que exista; con tipo, además que sea de ese tipo (DATA_TYPE: 'datetime', 'varchar'…)
//       indice: debe existir con ese nombre. Con columnas, debe ser único sobre ese conjunto, en cualquier orden.
//       distinta: true solo en la respuesta si el índice existe pero su definición no coincide.
const bd = require('./conexion');

async function faltan(requisitos) {
  const [f] = await bd.query(
    `SELECT TABLE_NAME AS tabla, COLUMN_NAME AS columna, DATA_TYPE AS tipo
     FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()`);
  const [i] = await bd.query(
    `SELECT TABLE_NAME AS tabla, INDEX_NAME AS indice, NON_UNIQUE AS no_unico, COLUMN_NAME AS columna
     FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE()`);
  const tipos = new Map(f.map((x) => [`${x.tabla}.${x.columna}`, String(x.tipo).toLowerCase()]));
  const tablas = new Set(f.map((x) => x.tabla));
  const indices = new Map();
  for (const fila of i) {
    const clave = `${fila.tabla}.${fila.indice}`;
    if (!indices.has(clave)) indices.set(clave, { unico: Number(fila.no_unico) === 0, columnas: new Set() });
    indices.get(clave).columnas.add(fila.columna);
  }
  const faltaColumna = (r) => {
    const tipo = tipos.get(`${r.tabla}.${r.columna}`);
    return tipo === undefined || (r.tipo !== undefined && tipo !== r.tipo.toLowerCase());
  };
  const pendientes = [];
  for (const r of requisitos) {
    if (!r.indice) {
      if (r.columna ? faltaColumna(r) : !tablas.has(r.tabla)) pendientes.push(r);
      continue;
    }
    const indice = indices.get(`${r.tabla}.${r.indice}`);
    if (!indice) pendientes.push(r);
    else if (r.columnas) {
      const mismas = indice.columnas.size === r.columnas.length && r.columnas.every((c) => indice.columnas.has(c));
      if (!indice.unico || !mismas) pendientes.push({ ...r, distinta: true });
    }
  }
  return pendientes;
}
module.exports = { faltan };
