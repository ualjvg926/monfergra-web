// Desde controlador: npm run sql-migracion. Solo lee y escribe archivos.
const fs = require('fs');
const path = require('path');
const { nombraUnaBase } = require('./sql_hosting');

const modelo = path.resolve(__dirname, '../../modelo');
const destino = path.join(modelo, 'migrar_a_v2.sql');
const leer = (nombre) => fs.readFileSync(path.join(modelo, nombre), 'utf8').replace(/\r\n/g, '\n').trim();

function generar() {
  const antes = leer('migracion_v2/1_comprobar_y_renombrar.sql');
  const despues = leer('migracion_v2/2_copiar_datos.sql');
  const ddl = leer('monfergra.sql')
    .replace(/^(?:--[^\n]*\n|\s*\n)+/, '')
    .replace(/^(?:CREATE DATABASE|USE)\s+[^;]+;[ \t]*$/gim, '').trim();
  const tablas = [...antes.matchAll(/\b(\w+)\s+TO\s+v1_\1\b/gi)].map((m) => m[1]);
  if (tablas.length !== 18 || new Set(tablas).size !== 18 || ddl.match(/^CREATE TABLE /gm)?.length !== 20)
    throw new Error('Revisa el número de tablas de origen y destino.');
  // El orden del RENAME sigue las dependencias de v1. Para borrar se recorre al revés.
  const limpieza = tablas.reverse().map((t) => '-- DROP TABLE v1_' + t + ';').join('\n');
  const sql = [
    '-- ARCHIVO GENERADO con npm run sql-migracion. No editar a mano.\n' +
    '-- Migración v1 a v2 del 15/12/2026. Selecciona la base v1 ya actualizada, con la web parada.',
    antes, ddl, despues,
    '-- Solo después de comprobar la migración y guardar una copia externa, ejecutar a mano en este orden:\n' + limpieza
  ].join('\n\n');
  if (nombraUnaBase(sql)) throw new Error('La migración todavía nombra o selecciona una base.');
  return (sql + '\n').replace(/\n/g, '\r\n');
}

if (require.main === module) {
  fs.writeFileSync(destino, generar());
  console.log('Escrito ' + destino);
}

module.exports = { generar };
