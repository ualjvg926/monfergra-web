// ALMACÉN de documentos PDF (archivos en disco, en la misma carpeta de subidas que las fotos).
// Los PDF NO se sirven como archivos públicos: solo salen por las rutas que comprueban el dueño.
//   guardar(ruta, buffer) -> escribe subidas/<ruta>      ruta: 'documentos/FAC-2026-000007.pdf'
//   borrar(ruta)          -> la elimina (si existe)
//   existe(ruta)          -> true si el archivo está en disco
//   enviar(res, ruta, nombreDescarga) -> responde con el PDF (true) o false si no está
const fs = require('fs/promises');
const path = require('path');
const { RAIZ } = require('./fotos');

// Solo estas rutas: así nada puede escribir ni leer fuera de subidas/documentos
const RUTA_VALIDA = /^documentos\/(FAC|PRE)-\d{4}-\d{6}\.pdf$/;
const comprobar = (ruta) => { if (!RUTA_VALIDA.test(ruta)) throw new Error('Ruta de documento no válida'); };

async function guardar(ruta, buffer) {
  comprobar(ruta);
  await fs.mkdir(path.join(RAIZ, 'documentos'), { recursive: true });
  await fs.writeFile(path.join(RAIZ, ruta), buffer);
}

async function borrar(ruta) {
  comprobar(ruta);
  await fs.rm(path.join(RAIZ, ruta), { force: true });
}

async function existe(ruta) {
  comprobar(ruta);
  return fs.access(path.join(RAIZ, ruta)).then(() => true, () => false);
}

// Devuelve false si el archivo no está (sin haber tocado la respuesta); true si ya se ha respondido
async function enviar(res, ruta, nombre) {
  if (!await existe(ruta)) return false;
  res.type('application/pdf');
  res.set('Content-Disposition', `inline; filename="${nombre || path.basename(ruta)}"`);
  return new Promise((fin) => res.sendFile(ruta, { root: RAIZ }, () => fin(true)));
}
module.exports = { guardar, borrar, existe, enviar, RUTA_VALIDA };
