// Quita los metadatos de las fotos antes de guardarlas: el EXIF de un móvil lleva la posición GPS donde se hizo
// la foto (la casa del cliente), la fecha y el modelo del teléfono; el XMP y el IPTC, más datos parecidos.
//   sinMetadatos(buffer, tipo) -> Buffer   tipo: 'jpg' | 'png' | 'webp' (el de almacen/fotos.tipoReal)
// No cambia los píxeles. Del EXIF se conserva solo la orientación (si no, las fotos hechas en vertical se verían
// tumbadas), y el perfil de color. Si la imagen está cortada (le falta el final), se limpia lo que hay delante y el
// resto se guarda tal cual. Si ni siquiera se puede recorrer su principio (está rota), se guarda tal cual.
const zlib = require('zlib');

// ---------- Orientación (EXIF) ----------
// Lee la orientación (etiqueta 0x0112, valores 1 a 8) de un bloque TIFF, con o sin «Exif\0\0» delante; o null
function orientacionTiff(datos) {
  let t = datos;
  if (t.length >= 6 && t.toString('latin1', 0, 6) === 'Exif\0\0') t = t.subarray(6);
  if (t.length < 8) return null;
  const le = t.toString('latin1', 0, 2) === 'II';
  if (!le && t.toString('latin1', 0, 2) !== 'MM') return null;
  const u16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  const ifd = u32(4);
  if (ifd + 2 > t.length) return null;
  const n = u16(ifd);
  for (let i = 0; i < n; i += 1) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > t.length) return null;
    if (u16(e) === 0x0112 && u16(e + 2) === 3) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : null; }
  }
  return null;
}
// Un segmento APP1 de JPG es EXIF solo si empieza por «Exif\0\0» (también los hay de XMP)
const orientacionExif = (datos) => (datos.toString('latin1', 0, 6) === 'Exif\0\0' ? orientacionTiff(datos) : null);

// Bloque TIFF mínimo que solo dice la orientación
const tiffSoloOrientacion = (v) => Buffer.from([
  0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // TIFF big-endian, primera tabla en 8
  0x00, 0x01, // una entrada
  0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, v, 0x00, 0x00, // Orientation (SHORT) = v
  0x00, 0x00, 0x00, 0x00 // no hay más tablas
]);
// Solo merece la pena guardarla si gira la imagen (1 es «tal cual»)
const giraLaImagen = (v) => Boolean(v) && v !== 1;

// ---------- JPG ----------
// Segmentos que se conservan: APP0 (JFIF), APP2 solo si es el perfil de color ICC, APP14 (Adobe) y todos los
// que no son APPn ni comentarios (tablas, cabecera de la imagen, datos). Se quitan APP1 (EXIF y XMP), APP13
// (IPTC), los demás APPn y los comentarios. Lo que hay después del final de la imagen (las imágenes extra que
// añaden algunos móviles, cada una con su propio EXIF) también se quita.
function exifSoloOrientacion(v) {
  const datos = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiffSoloOrientacion(v)]);
  const cabecera = Buffer.from([0xff, 0xe1, 0x00, 0x00]);
  cabecera.writeUInt16BE(datos.length + 2, 2);
  return Buffer.concat([cabecera, datos]);
}

function jpgSinMetadatos(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const partes = [b.subarray(0, 2)];
  let i = 2, orientacion = null, sitioDelExif = null;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    while (b[i] === 0xff && b[i + 1] === 0xff) i += 1; // bytes de relleno
    const marca = b[i + 1];
    if (marca === undefined) return null;
    if (marca === 0xd9) { partes.push(b.subarray(i, i + 2)); break; } // fin de la imagen: lo de después, fuera
    if (marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) { partes.push(b.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > b.length) return null;
    const largo = b.readUInt16BE(i + 2);
    if (largo < 2 || i + 2 + largo > b.length) return null;
    const fin = i + 2 + largo;
    const datos = b.subarray(i + 4, fin);
    const firma = datos.toString('latin1', 0, 12);
    const quitar = marca === 0xfe // comentario
      || (marca >= 0xe1 && marca <= 0xef && marca !== 0xee && !(marca === 0xe2 && firma === 'ICC_PROFILE\0'));
    if (marca === 0xe1 && orientacion === null) {
      orientacion = orientacionExif(datos);
      if (orientacion && sitioDelExif === null) sitioDelExif = partes.length;
    }
    if (!quitar) partes.push(b.subarray(i, fin));
    i = fin;
    if (marca === 0xda) { // inicio de los datos de la imagen: van hasta la siguiente marca de verdad
      let j = i;
      for (;;) {
        j = b.indexOf(0xff, j);
        if (j < 0 || j + 1 >= b.length) { j = b.length; break; } // imagen cortada: lo que queda va tal cual
        const s = b[j + 1]; // FF00 es un byte de datos; FFD0-FFD7, reinicios; FFFF, relleno: todo sigue
        if (s === 0x00 || s === 0xff || (s >= 0xd0 && s <= 0xd7)) j += 1; else break;
      }
      partes.push(b.subarray(i, j));
      i = j;
    }
  }
  if (giraLaImagen(orientacion)) partes.splice(sitioDelExif, 0, exifSoloOrientacion(orientacion));
  return Buffer.concat(partes);
}

// ---------- PNG ----------
// Fuera los trozos de texto (tEXt, zTXt, iTXt: ahí van XMP y comentarios), la fecha (tIME) y lo que haya después
// de IEND. El EXIF (eXIf) se cambia por uno que solo lleva la orientación, si la imagen va girada.
const PNG_FUERA = new Set(['tEXt', 'zTXt', 'iTXt', 'tIME']);
function trozoPng(tipo, datos) {
  const cabecera = Buffer.alloc(8);
  cabecera.writeUInt32BE(datos.length, 0);
  cabecera.write(tipo, 4, 'latin1');
  const suma = Buffer.alloc(4);
  suma.writeUInt32BE(zlib.crc32(Buffer.concat([cabecera.subarray(4), datos])), 0);
  return Buffer.concat([cabecera, datos, suma]);
}
function pngSinMetadatos(b) {
  const partes = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const largo = b.readUInt32BE(i);
    const tipo = b.toString('latin1', i + 4, i + 8);
    const fin = i + 12 + largo;
    if (fin > b.length) break; // cortado: ver abajo
    if (tipo === 'eXIf') {
      const v = orientacionTiff(b.subarray(i + 8, i + 8 + largo));
      if (giraLaImagen(v)) partes.push(trozoPng('eXIf', tiffSoloOrientacion(v)));
    } else if (!PNG_FUERA.has(tipo)) partes.push(b.subarray(i, fin));
    i = fin;
    if (tipo === 'IEND') return Buffer.concat(partes);
  }
  // Sin IEND (archivo cortado): lo que queda va tal cual, salvo que sea uno de los trozos que se quitan
  const resto = b.subarray(i);
  const tipoDelResto = resto.length >= 8 ? resto.toString('latin1', 4, 8) : '';
  if (!PNG_FUERA.has(tipoDelResto) && tipoDelResto !== 'eXIf') partes.push(resto);
  return Buffer.concat(partes);
}

// ---------- WebP ----------
// Fuera el trozo «XMP »; el EXIF se cambia por uno que solo lleva la orientación, si la imagen va girada. En VP8X
// se ajustan los avisos de que los hay y se recalcula el tamaño del RIFF.
function trozoRiff(tipo, datos) {
  const cabecera = Buffer.alloc(8);
  cabecera.write(tipo, 0, 'latin1');
  cabecera.writeUInt32LE(datos.length, 4);
  return Buffer.concat([cabecera, datos, Buffer.alloc(datos.length % 2)]);
}
function webpSinMetadatos(b) {
  const partes = [Buffer.from(b.subarray(0, 12))];
  let i = 12, cambiado = false, conExif = false;
  while (i + 8 <= b.length) {
    const tipo = b.toString('latin1', i, i + 4);
    const largo = b.readUInt32LE(i + 4);
    if (i + 8 + largo > b.length) { // cortado: lo que queda va tal cual, salvo que sea EXIF o XMP
      if (tipo === 'EXIF' || tipo === 'XMP ') cambiado = true;
      else if (!cambiado) return b; // no había nada que quitar
      else partes.push(Buffer.from(b.subarray(i)));
      break;
    }
    const fin = Math.min(i + 8 + largo + (largo % 2), b.length);
    if (tipo === 'EXIF' || tipo === 'XMP ') {
      cambiado = true;
      const v = tipo === 'EXIF' ? orientacionTiff(b.subarray(i + 8, i + 8 + largo)) : null;
      if (giraLaImagen(v)) { partes.push(trozoRiff('EXIF', tiffSoloOrientacion(v))); conExif = true; }
    } else partes.push(Buffer.from(b.subarray(i, fin)));
    i = fin;
  }
  if (!cambiado) return b;
  for (const p of partes) { // bits de EXIF (0x08) y XMP (0x04) de VP8X
    if (p.length > 8 && p.toString('latin1', 0, 4) === 'VP8X') p[8] = (p[8] & ~0x0c) | (conExif ? 0x08 : 0);
  }
  const salida = Buffer.concat(partes);
  salida.writeUInt32LE(salida.length - 8, 4);
  return salida;
}

const LIMPIADORES = { jpg: jpgSinMetadatos, png: pngSinMetadatos, webp: webpSinMetadatos };

function sinMetadatos(buffer, tipo) {
  const limpiar = LIMPIADORES[tipo];
  if (!limpiar) return buffer;
  try { return limpiar(buffer) || buffer; } catch { return buffer; }
}
module.exports = { sinMetadatos, orientacionTiff };
