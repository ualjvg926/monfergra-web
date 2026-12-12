// Caducidad máxima de una sesión aunque se use sin parar (la caducidad por inactividad la lleva el almacén):
// 12 horas la del administrador y 7 días las demás. La hora de inicio se apunta al entrar (authControlador)
// o, en las sesiones que ya existían, la primera vez que pasan por aquí.
const HORA = 60 * 60 * 1000;
const MAXIMO = { administrador: 12 * HORA };
const MAXIMO_RESTO = 7 * 24 * HORA;

function caducidadMaxima(req, res, next) {
  const s = req.session;
  // Una sesión vacía aún no se ha guardado: no se le añade nada (así no se guarda una por cada visita)
  if (!s || !Object.keys(s).some((k) => k !== 'cookie')) return next();
  if (!Number.isFinite(s.inicio)) { s.inicio = Date.now(); return next(); }
  if (Date.now() - s.inicio <= (MAXIMO[s.usuario?.rol] || MAXIMO_RESTO)) return next();
  s.regenerate((err) => next(err)); // sesión nueva y vacía: hay que volver a entrar
}
module.exports = { caducidadMaxima, MAXIMO, MAXIMO_RESTO };
