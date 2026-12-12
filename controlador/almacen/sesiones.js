// Almacén de sesiones de express-session sobre la base de datos (el SQL está en modelos/sesionModelo.js).
const session = require('express-session');
const sesiones = require('../modelos/sesionModelo');

// Segundos sin actividad hasta que la sesión caduca en el servidor: 8 h el administrador, 24 h el resto.
// (La cookie, además, se borra al cerrar el navegador.) La caducidad máxima, aunque haya actividad, la pone
// middleware/caducidad.js.
const OCHO_HORAS = 8 * 60 * 60, UN_DIA = 24 * 60 * 60;
const duracion = (datos) => (datos.usuario?.rol === 'administrador' ? OCHO_HORAS : UN_DIA);

class AlmacenSesiones extends session.Store {
  get(id, fin) {
    sesiones.leer(id).then((texto) => {
      let datos = null;
      try { datos = texto ? JSON.parse(texto) : null; } catch (e) { return fin(e); }
      fin(null, datos);
    }, fin);
  }
  set(id, datos, fin = () => {}) {
    sesiones.guardar(id, JSON.stringify(datos), duracion(datos)).then(() => fin(null), fin);
  }
  touch(id, datos, fin = () => {}) {
    sesiones.renovar(id, duracion(datos)).then(() => fin(null), fin);
  }
  destroy(id, fin = () => {}) {
    sesiones.borrar(id).then(() => fin(null), fin);
  }
  // No es de express-session: cierra las sesiones de un usuario salvo una (cambio de contraseña)
  cerrarDeUsuario(rol, usuarioId, excepto) {
    return sesiones.borrarDeUsuario(rol, usuarioId, excepto);
  }
}
module.exports = AlmacenSesiones;
