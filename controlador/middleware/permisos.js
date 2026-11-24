// Control de permisos por rol. Uso: router.use(exigirRol('administrador'))
const { fallo } = require('../respuestas');
exports.exigirRol = (...roles) => (req, res, next) => {
  const u = req.session.usuario;
  if (!u) return fallo(res, 'Debes iniciar sesión', 401);
  if (!roles.includes(u.rol)) return fallo(res, 'No tienes permiso para esto', 403);
  next();
};
