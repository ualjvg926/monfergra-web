// Autenticación. Roles en sesión: req.session.usuario = { id, rol: 'administrador' | 'cliente' }.
// De momento solo administrador; cliente se añadirá con el mismo patrón.
const bcrypt = require('bcryptjs');
const administradores = require('../modelos/administradorModelo');
const { exito, fallo, invalido } = require('../respuestas');

// Freno simple contra fuerza bruta: 5 fallos por IP+usuario cada 15 min (en memoria).
const INTENTOS_MAX = 5, VENTANA_MS = 15 * 60 * 1000;
const fallos = new Map();
const clave = (req, usuario) => `${req.ip}|${usuario}`;
function bloqueado(k) {
  const f = fallos.get(k);
  if (!f) return false;
  if (Date.now() - f.desde > VENTANA_MS) { fallos.delete(k); return false; }
  return f.n >= INTENTOS_MAX;
}
function anotarFallo(k) {
  const f = fallos.get(k);
  if (!f || Date.now() - f.desde > VENTANA_MS) fallos.set(k, { n: 1, desde: Date.now() });
  else f.n++;
}

exports.loginAdmin = async (req, res) => {
  try {
    const usuario = String(req.body.usuario ?? '').trim();
    const contrasena = String(req.body.contrasena ?? '');
    const errores = {};
    if (!usuario) errores.usuario = 'Escribe tu usuario.';
    if (!contrasena) errores.contrasena = 'Escribe tu contraseña.';
    if (Object.keys(errores).length) return invalido(res, errores);

    const k = clave(req, usuario);
    if (bloqueado(k)) return fallo(res, 'Demasiados intentos. Espera 15 minutos.', 429);

    const admin = await administradores.buscarPorUsuario(usuario);
    // Se compara siempre con un hash para no revelar si el usuario existe
    const hash = admin ? admin.contrasena_hash : '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali';
    const correcta = await bcrypt.compare(contrasena, hash);
    if (!admin || !correcta) {
      anotarFallo(k);
      return fallo(res, 'Usuario o contraseña incorrectos.', 401);
    }
    fallos.delete(k);
    // Nueva sesión al entrar (evita fijación de sesión)
    req.session.regenerate((err) => {
      if (err) return fallo(res, 'No se pudo iniciar sesión');
      req.session.usuario = { id: admin.id, nombre: admin.usuario, rol: 'administrador' };
      exito(res, { id: admin.id, usuario: admin.usuario, rol: 'administrador' });
    });
  } catch (e) { console.error(e); fallo(res, 'No se pudo iniciar sesión'); }
};

exports.logout = (req, res) => {
  req.session.destroy(() => { res.clearCookie('connect.sid'); exito(res, { sesion: 'cerrada' }); });
};

// Quién está conectado (la Vista lo usa para pintar el menú)
exports.yo = (req, res) => {
  if (!req.session.usuario) return fallo(res, 'No has iniciado sesión', 401);
  exito(res, req.session.usuario);
};
