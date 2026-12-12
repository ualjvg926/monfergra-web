// ALMACÉN de fotos de solicitudes (archivos en disco; las filas de foto_solicitud las crea el modelo
// cuando exista el pedido). Las fotos NO se sirven como archivos públicos.
//   guardar(lineaId, buffer, orden) -> { archivo, tipo } | lanza Error si no es imagen válida
//   borrarLinea(lineaId)            -> borra la carpeta de esa línea
//   existentes(lineaId, lista)      -> las fotos [{ archivo }] de la lista que siguen en disco
//   moverASolicitud(lineaId, solicitudId) -> mueve a subidas/solicitudes/<id>/ y devuelve rutas relativas
//   limpiarAntiguas()               -> borra pendientes de más de 24 h (sesiones abandonadas)
//   borrarDeSolicitud(solicitudId)  -> borra subidas/solicitudes/<id>/ (pedido cancelado por no pagarse)
//   Al guardar, a las fotos se les quitan los metadatos (EXIF con la posición GPS, XMP…): ver logica/metadatos.js
//   esFotoDeSolicitud(ruta)         -> true si la ruta (relativa a RAIZ) es de una foto de solicitud
const fs = require('fs/promises');
const path = require('path');
const { sinMetadatos } = require('../logica/metadatos');

// Carpeta de subidas: controlador/subidas, o la que diga CARPETA_SUBIDAS (para el hosting)
const RAIZ = path.resolve(__dirname, '..', process.env.CARPETA_SUBIDAS || 'subidas');
const PENDIENTES = path.join(RAIZ, 'pendientes');
const SOLICITUDES = path.join(RAIZ, 'solicitudes');
const OBRAS = path.join(RAIZ, 'obras');
const ARCHIVO_OBRA = /^[a-f0-9]{16}\.(jpg|png|webp)$/;
const FOTO_SOLICITUD = /^solicitudes\/\d+\/[1-5]-[a-f0-9]{16}\.(jpg|png|webp)$/;
const ID_VALIDO = /^[a-f0-9]{12}$/;
const esFotoDeSolicitud = (ruta) => FOTO_SOLICITUD.test(ruta);

// Tipo real por el contenido (no por el nombre ni por lo que diga el navegador)
function tipoReal(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

function carpeta(lineaId) {
  if (!ID_VALIDO.test(lineaId)) throw new Error('Id de línea no válido');
  return path.join(PENDIENTES, lineaId);
}

async function guardar(lineaId, buffer, orden) {
  const tipo = tipoReal(buffer);
  if (!tipo) throw new Error('Formato no válido');
  const dir = carpeta(lineaId);
  await fs.mkdir(dir, { recursive: true });
  const archivo = `${orden}-${require('crypto').randomBytes(8).toString('hex')}.${tipo}`;
  await fs.writeFile(path.join(dir, archivo), sinMetadatos(buffer, tipo));
  return { archivo, tipo };
}

async function borrarLinea(lineaId) {
  await fs.rm(carpeta(lineaId), { recursive: true, force: true });
}

async function existentes(lineaId, lista) {
  if (!lista.length) return lista;
  const enDisco = await fs.readdir(carpeta(lineaId)).catch(() => []);
  return lista.filter((f) => enDisco.includes(f.archivo));
}

async function moverASolicitud(lineaId, solicitudId) {
  const origen = carpeta(lineaId);
  const destino = path.join(SOLICITUDES, String(Number(solicitudId)));
  await fs.mkdir(destino, { recursive: true });
  const archivos = await fs.readdir(origen);
  for (const a of archivos) await fs.rename(path.join(origen, a), path.join(destino, a));
  await fs.rm(origen, { recursive: true, force: true });
  return archivos.map((a) => ['solicitudes', String(Number(solicitudId)), a].join('/'));
}

async function limpiarAntiguas() {
  try {
    const limite = Date.now() - 24 * 60 * 60 * 1000;
    for (const d of await fs.readdir(PENDIENTES)) {
      const ruta = path.join(PENDIENTES, d);
      if ((await fs.stat(ruta)).mtimeMs < limite) await fs.rm(ruta, { recursive: true, force: true });
    }
  } catch { /* la carpeta aún no existe */ }
}
async function borrarDeSolicitud(solicitudId) {
  const id = Number(solicitudId);
  if (!Number.isSafeInteger(id) || id < 1) return;
  await fs.rm(path.join(SOLICITUDES, String(id)), { recursive: true, force: true });
}
// Fotos de obras realizadas (contenido PÚBLICO que sube el administrador; se sirve desde /api/obras/imagenes)
async function guardarObra(buffer) {
  const tipo = tipoReal(buffer);
  if (!tipo) throw new Error('Formato no válido');
  await fs.mkdir(OBRAS, { recursive: true });
  const archivo = `${require('crypto').randomBytes(8).toString('hex')}.${tipo}`;
  await fs.writeFile(path.join(OBRAS, archivo), sinMetadatos(buffer, tipo)); // son públicas: sin la posición GPS
  return archivo;
}
async function borrarObra(archivo) {
  if (!ARCHIVO_OBRA.test(archivo)) return; // nunca se borra nada fuera de la carpeta de obras
  await fs.rm(path.join(OBRAS, archivo), { force: true });
}
module.exports = { guardarObra, borrarObra, CARPETA_OBRAS: OBRAS, RAIZ, esFotoDeSolicitud, guardar, borrarLinea,
  existentes, moverASolicitud, limpiarAntiguas, borrarDeSolicitud, tipoReal };
