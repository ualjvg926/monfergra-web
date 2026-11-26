// Freno por sesión: como máximo `max` envíos GUARDADOS cada `ventanaMs`.
// Los envíos con errores de validación no gastan cupo. Uso: router.post('/', limitar('contacto', 5, 600000), ...)
const { fallo } = require('../respuestas');
exports.limitar = (clave, max, ventanaMs) => (req, res, next) => {
  const ahora = Date.now();
  const marcas = (req.session.limites ||= {});
  marcas[clave] = (marcas[clave] || []).filter((t) => ahora - t < ventanaMs);
  if (marcas[clave].length >= max)
    return fallo(res, 'Has enviado demasiados mensajes. Inténtalo más tarde.', 429);
  // Se anota solo si el envío se guardó (201)
  res.on('finish', () => { if (res.statusCode === 201) { marcas[clave].push(Date.now()); req.session.save?.(() => {}); } });
  next();
};
