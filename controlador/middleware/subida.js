// Subida de imágenes (multipart, campo 'fotos'), compartida por el carrito y las obras.
const multer = require('multer');
const MAX_BYTES = 5 * 1024 * 1024;

function mensajeDe(err, max) {
  if (err.code === 'LIMIT_FILE_SIZE') return 'Cada foto puede pesar como máximo 5 MB.';
  if (err.code === 'LIMIT_UNEXPECTED_FILE' && err.field !== 'fotos') return 'Envía las fotos en el campo «fotos».';
  if (['LIMIT_FILE_COUNT', 'LIMIT_UNEXPECTED_FILE', 'LIMIT_PART_COUNT'].includes(err.code))
    return `Puedes adjuntar como máximo ${max} fotos.`;
  return 'No se han podido leer las fotos. Vuelve a intentarlo.';
}

// recibirFotos(max) -> recibir(req, res, fin): deja los archivos en req.files y llama a fin(mensaje | null)
function recibirFotos(max) {
  const subir = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: max, fields: 10, parts: max + 10 }
  }).array('fotos', max);
  return (req, res, fin) => subir(req, res, (err) => fin(err ? mensajeDe(err, max) : null));
}
module.exports = { recibirFotos };
