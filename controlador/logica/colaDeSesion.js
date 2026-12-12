// Cambios del carrito en orden, uno a uno por sesión. Cada petición trae su propia copia de la sesión y la
// guarda al terminar: si dos peticiones del mismo navegador se cruzan (dos subidas de fotos a la vez), la última
// en guardar borraba lo que había hecho la otra. Dentro de la cola se relee la sesión, se cambia y se guarda.
//   enCola(clave, tarea) -> lo que devuelva tarea(); espera a que acabe la tarea anterior con la misma clave
//   recargar(req)        -> relee la sesión del almacén (una sesión nueva, aún sin guardar, se deja como está)
//   guardar(req)         -> guarda la sesión ya, antes de responder
// La cola vive en la memoria de este proceso: con varios procesos no serviría (ver README, «un solo proceso»).
const colas = new Map();

function enCola(clave, tarea) {
  const actual = (colas.get(clave) || Promise.resolve()).then(() => tarea());
  const hecho = actual.then(() => {}, () => {});
  colas.set(clave, hecho);
  hecho.then(() => { if (colas.get(clave) === hecho) colas.delete(clave); });
  return actual;
}

const recargar = (req) => new Promise((bien, mal) => req.session.reload((e) => {
  if (e && e.message !== 'failed to load session') return mal(e);
  bien(); // sin error, o una sesión que aún no se había guardado: no hay nada que releer
}));
const guardar = (req) => new Promise((bien, mal) => req.session.save((e) => (e ? mal(e) : bien())));

module.exports = { enCola, recargar, guardar };
