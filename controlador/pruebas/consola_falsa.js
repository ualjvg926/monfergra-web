// Solo para las pruebas (node -r): hace pasar una tubería por una consola real para comprobar
// que `crear-admin` no muestra la contraseña al escribirla.
const { PassThrough } = require('stream');

const entrada = new PassThrough();
entrada.isTTY = true;
entrada.setRawMode = () => entrada;
Object.defineProperty(process, 'stdin', { value: entrada, configurable: true });

const respuestas = JSON.parse(process.env.RESPUESTAS);
let i = 0;
function siguiente() {
  if (i >= respuestas.length) return;
  for (const letra of respuestas[i++]) entrada.write(letra);
  entrada.write('\r');
  setTimeout(siguiente, 250);
}
setTimeout(siguiente, 250);
