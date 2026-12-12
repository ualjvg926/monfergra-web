// Contra CSRF: peticiones que otra web lanza en el navegador del usuario, con su cookie de sesión.
// La cookie SameSite=Lax ya frena a las webs de otros dominios, pero no a las de un subdominio hermano (otra web
// del mismo hosting, por ejemplo). Por eso los envíos que cambian algo solo se aceptan si el navegador dice que
// salen de esta misma web: Sec-Fetch-Site (navegadores actuales) u Origin (los demás). Sin ninguna de las dos
// cabeceras no es un navegador que la proteja (curl, las pruebas): se deja pasar, como antes.
const { fallo } = require('../respuestas');

const SIN_CAMBIOS = new Set(['GET', 'HEAD', 'OPTIONS']);
const MENSAJE = 'Petición rechazada: no se ha enviado desde esta web.';

function mismaWeb(req, res, next) {
  if (SIN_CAMBIOS.has(req.method)) return next();
  const sitio = req.get('sec-fetch-site');
  if (sitio) return sitio === 'same-origin' || sitio === 'none' ? next() : fallo(res, MENSAJE, 403);
  const origen = req.get('origin');
  if (!origen) return next();
  // req.host incluye el puerto; detrás de un proxy (PROXY=…) protocolo y host son los que vio el navegador
  return origen === `${req.protocol}://${req.host}` ? next() : fallo(res, MENSAJE, 403);
}
module.exports = { mismaWeb };
