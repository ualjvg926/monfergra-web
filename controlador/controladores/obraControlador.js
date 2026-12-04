const multer = require('multer');
const obras = require('../modelos/obraModelo');
const servicios = require('../modelos/servicioModelo');
const almacen = require('../almacen/fotos');
const { validar } = require('../validadores/obra');
const { entero } = require('../validadores/comun');
const { exito, fallo, invalido } = require('../respuestas');

const MAX_FOTOS = 10, MAX_BYTES = 5 * 1024 * 1024;
const subida = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: MAX_FOTOS } })
  .array('fotos', MAX_FOTOS);

// La Vista recibe una URL, no la ruta interna del archivo
const publica = ({ fotos, ...o }) => ({ ...o,
  fotos: fotos.map((f) => ({ orden: f.orden, url: '/api/obras/imagenes/' + f.ruta.replace(/^obras\//, '') })) });

// GET /api/obras?servicio=<id o nombre>
exports.listar = async (req, res) => {
  try {
    let servicioId = null;
    const q = String(req.query.servicio ?? '').trim();
    if (q) {
      servicioId = entero(q) || (await servicios.listar()).find((s) => s.nombre.toLowerCase() === q.toLowerCase())?.id;
      if (!servicioId) return invalido(res, { servicio: 'Servicio no encontrado.' });
    }
    exito(res, (await obras.listar(servicioId)).map(publica));
  } catch (e) { console.error(e); fallo(res, 'No se pudieron leer las obras'); }
};

// POST /api/admin/obras   multipart: servicio_id, titulo, anio?, destacada?, fotos (1 a 10 imágenes JPG/PNG/WebP, 5 MB)
exports.crear = (req, res) => {
  subida(req, res, async (err) => {
    const guardadas = [];
    try {
      if (err) return invalido(res, { fotos: err.code === 'LIMIT_FILE_SIZE'
        ? 'Cada foto puede pesar como máximo 5 MB.' : `Puedes subir como máximo ${MAX_FOTOS} fotos.` });
      const { datos, errores } = validar(req.body);
      if (datos.servicio_id && !errores.servicio_id && !(await servicios.buscarPorId(datos.servicio_id)))
        errores.servicio_id = 'El servicio elegido no existe.';
      const ficheros = req.files || [];
      if (!ficheros.length) errores.fotos = 'Sube al menos una foto de la obra.';
      else if (ficheros.some((f) => !almacen.tipoReal(f.buffer))) errores.fotos = 'Solo se admiten imágenes JPG, PNG o WebP.';
      if (Object.keys(errores).length) return invalido(res, errores);
      for (const f of ficheros) guardadas.push(await almacen.guardarObra(f.buffer));
      const id = await obras.crear({ ...datos, rutas: guardadas.map((a) => 'obras/' + a) }, req.session.usuario.id);
      exito(res, publica(await obras.buscarPorId(id)), 201);
    } catch (e) {
      for (const a of guardadas) await almacen.borrarObra(a).catch(() => {}); // sin obra, no quedan fotos sueltas
      console.error(e); fallo(res, 'No se pudo guardar la obra');
    }
  });
};

// PUT /api/admin/obras/:id   { servicio_id, titulo, anio?, destacada? }
exports.actualizar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    if (!id || !(await obras.buscarPorId(id))) return fallo(res, 'Obra no encontrada', 404);
    const { datos, errores } = validar(req.body);
    if (datos.servicio_id && !errores.servicio_id && !(await servicios.buscarPorId(datos.servicio_id)))
      errores.servicio_id = 'El servicio elegido no existe.';
    if (Object.keys(errores).length) return invalido(res, errores);
    exito(res, publica(await obras.actualizar(id, datos)));
  } catch (e) { console.error(e); fallo(res, 'No se pudo actualizar la obra'); }
};

// DELETE /api/admin/obras/:id   (borra también sus fotos)
exports.eliminar = async (req, res) => {
  try {
    const id = entero(req.params.id);
    const rutas = id && await obras.eliminar(id);
    if (!rutas) return fallo(res, 'Obra no encontrada', 404);
    for (const r of rutas) await almacen.borrarObra(r.replace(/^obras\//, '')).catch(console.error);
    exito(res, { eliminada: id });
  } catch (e) { console.error(e); fallo(res, 'No se pudo borrar la obra'); }
};
