// Frenos contra abusos, en memoria (se reinician al reiniciar el servidor).
// El hueco se reserva ANTES de atender la petición, para que muchas simultáneas no se cuelen,
// y se devuelve si al final no se guarda nada (respuesta distinta de 201), salvo con contarFallidos.
const { fallo } = require('../respuestas');

const huecos = new Map(); // clave -> { marcas: [{ t }], ventanaMs }

// Reserva un hueco. Devuelve una función para devolverlo, o null si no queda ninguno.
function reservar(clave, max, ventanaMs) {
  const ahora = Date.now();
  const e = huecos.get(clave) || { marcas: [], ventanaMs };
  e.marcas = e.marcas.filter((m) => ahora - m.t < ventanaMs);
  if (e.marcas.length >= max) return null;
  const marca = { t: ahora };
  e.marcas.push(marca);
  huecos.set(clave, e);
  return () => { e.marcas = e.marcas.filter((m) => m !== marca); };
}
const olvidar = (clave) => huecos.delete(clave);

// Limpieza periódica de claves ya caducadas
setInterval(() => {
  for (const [clave, e] of huecos)
    if (!e.marcas.some((m) => Date.now() - m.t < e.ventanaMs)) huecos.delete(clave);
}, 10 * 60 * 1000).unref();

// Uso: router.post('/', limitar('contacto', { porSesion: 5, porIp: 20, ventanaMs: 600000 }), ...)
// El tope por IP frena también a quien no devuelve la cookie.
// contarFallidos: también gastan cupo los envíos rechazados (las fotos cuestan lo mismo al servidor aunque
// luego no valgan). Un fallo del servidor (5xx) no gasta cupo nunca.
function limitar(nombre, { porSesion, porIp, ventanaMs, contarFallidos = false,
  mensaje = 'Has enviado demasiados mensajes. Inténtalo más tarde.' }) {
  return (req, res, next) => {
    const topes = [];
    if (porIp) topes.push([`${nombre}|ip|${req.ip}`, porIp]);
    if (porSesion) topes.push([`${nombre}|sesion|${req.sessionID}`, porSesion]);
    const reservas = [];
    const devolver = () => reservas.forEach((d) => d());
    for (const [clave, max] of topes) {
      const d = reservar(clave, max, ventanaMs);
      if (!d) { devolver(); return fallo(res, mensaje, 429); }
      reservas.push(d);
    }
    // Los envíos con errores de validación no gastan cupo (salvo con contarFallidos)
    res.on('finish', () => { if (res.statusCode >= 500 || (!contarFallidos && res.statusCode !== 201)) devolver(); });
    next();
  };
}

// Peticiones a la vez por equipo (IP). Para la subida de fotos, que tiene los archivos en memoria mientras llegan.
// Uso: router.post('/:id/fotos', aLaVez('fotos', { porIp: 2, mensaje }), ...)
const enCurso = new Map(); // clave -> nº de peticiones sin terminar
function aLaVez(nombre, { porIp, mensaje = 'Espera a que termine tu envío anterior.' }) {
  return (req, res, next) => {
    const clave = `${nombre}|${req.ip}`;
    const n = enCurso.get(clave) || 0;
    if (n >= porIp) return fallo(res, mensaje, 429);
    enCurso.set(clave, n + 1);
    let soltada = false;
    const soltar = () => { // al responder o al cortarse la conexión, lo que pase antes
      if (soltada) return;
      soltada = true;
      const quedan = (enCurso.get(clave) || 1) - 1;
      if (quedan > 0) enCurso.set(clave, quedan); else enCurso.delete(clave);
    };
    res.on('finish', soltar);
    res.on('close', soltar);
    next();
  };
}
module.exports = { limitar, aLaVez, reservar, olvidar };
