// Genera modelo/monfergra_hosting.sql: la estructura de la base lista para importar en un hosting.
//   Uso, en controlador/:  npm run sql-hosting
// monfergra.sql y sesiones.sql empiezan con CREATE DATABASE monfergra y USE monfergra. En un hosting la base ya
// existe con otro nombre y el usuario no puede crear bases, así que esas dos sentencias hacen fallar la importación.
// Aquí se quitan y las dos partes se juntan en un solo archivo. Los originales no se tocan.
const fs = require('fs');
const path = require('path');

const MODELO = path.join(__dirname, '..', '..', 'modelo');
const ORIGENES = ['monfergra.sql', 'sesiones.sql'];
const DESTINO = path.join(MODELO, 'monfergra_hosting.sql');

// Comentarios y textos entre comillas: no cuentan al buscar nombres de base
const TEXTO_O_COMENTARIO = /'(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.|"")*"|\/\*[\s\S]*?\*\/|(?:--(?=\s)|#).*$/gm;

// true si el guion elige o crea una base, o escribe `monfergra`.tabla: en un hosting la base tiene otro nombre
function nombraUnaBase(sql) {
  const codigo = sql.replace(TEXTO_O_COMENTARIO, ' ');
  return /\b(?:USE|CREATE\s+(?:DATABASE|SCHEMA))\b|\b(?:monfergra|mydb)\b/i.test(codigo);
}

// El guion sin sus comentarios de cabecera y sin las sentencias que nombran la base
function cuerpo(texto) {
  return texto.replace(/^﻿/, '').replace(/\r\n/g, '\n')
    .replace(/^(?:[ \t]*(?:--[^\n]*)?\n)+/, '')
    .replace(/^[ \t]*(?:CREATE[ \t]+(?:DATABASE|SCHEMA)|USE)\b[^;]*;[ \t]*\n?/gim, '')
    .trim();
}

// originales: el texto de ORIGENES, en ese orden. Devuelve el texto del archivo para hosting.
function generar(originales) {
  const fin = originales[0].includes('\r\n') ? '\r\n' : '\n';
  const sql = originales.map(cuerpo).join('\n\n');
  if (nombraUnaBase(sql))
    throw new Error('quitando CREATE DATABASE y USE sigue habiendo una referencia a la base; revisa los originales.');
  const tablas = (sql.match(/^[ \t]*CREATE[ \t]+TABLE\b/gim) || []).length;
  if (!tablas) throw new Error('no se ha encontrado ninguna tabla.');
  const cabecera = [
    '-- MONFERGRA · Equipo 10 · Estructura de la base de datos para un HOSTING (probada en MariaDB 10.4).',
    '-- ARCHIVO GENERADO con `npm run sql-hosting` (en controlador/) a partir de modelo/monfergra.sql y modelo/sesiones.sql.',
    '-- No lo edites a mano: cambia los originales y vuelve a generarlo (las pruebas avisan si dejan de coincidir).',
    '--',
    '-- A diferencia de monfergra.sql, no crea ni elige ninguna base: se importa DENTRO de la que da el panel del hosting.',
    '-- En phpMyAdmin: elegir esa base en la columna de la izquierda, pestaña «Importar» y este archivo. En consola:',
    '--   mysql -u USUARIO -p NOMBRE_DE_LA_BASE < monfergra_hosting.sql',
    `-- Crea las tablas del modelo y la de sesiones del servidor (${tablas} en total). No incluye datos: faltan`,
    '-- los servicios (controlador/bd/servicios_produccion.sql) y el administrador (npm run crear-admin).',
    '-- No borra nada: si las tablas ya existen, la importación se detiene con un error.'
  ].join('\n');
  return `${cabecera}\n\n${sql}\n`.replace(/\n/g, fin);
}

function main() {
  const textos = ORIGENES.map((nombre) => fs.readFileSync(path.join(MODELO, nombre), 'utf8'));
  fs.writeFileSync(DESTINO, generar(textos));
  console.log(`Escrito ${path.relative(process.cwd(), DESTINO) || DESTINO}.`);
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(`No se ha escrito nada: ${e.message}`); process.exitCode = 1; }
}

module.exports = { ORIGENES, DESTINO, generar, nombraUnaBase };
