// Pruebas de `npm run crear-admin` sobre una base temporal.
const crypto = require('crypto');
const path = require('path');
const { spawnSync } = require('child_process');
const a = require('./arnes');
const { ok, seccion } = a;

const BD = a.nombreDeBase('admin');

// La herramienta lee de una tubería (una respuesta por línea)…
function ejecutar(env, opciones = {}, antes = [], args = []) {
  return spawnSync(process.execPath, [...antes, 'herramientas/crear_admin.js', ...args],
    { cwd: a.CONTROLADOR, env, encoding: 'utf8', timeout: 60000, ...opciones });
}
const tuberia = (...lineas) => ejecutar(a.entorno(BD), { input: `${lineas.join('\n')}\n` });
// …o de una consola, que aquí se imita para comprobar que la contraseña no se ve
const consola = (...respuestas) => ejecutar(a.entorno(BD, { RESPUESTAS: JSON.stringify(respuestas) }), {},
  ['-r', path.join(__dirname, 'consola_falsa.js')]);

module.exports = async function bateriaDeCrearAdmin() {
  seccion('Herramienta crear-admin');
  await a.crearBase(BD);
  let consultas, servidor;
  try {
    consultas = await a.conectar({ database: BD });
    const filas = async (sql) => (await consultas.query(sql))[0];
    const cuantos = async () => (await filas('SELECT id FROM administrador')).length;

    const [uno, dos] = [0, 1].map(() => crypto.randomBytes(14).toString('base64url'));
    const dePartida = await cuantos();
    for (const [texto, lineas] of [
      ['usuario demasiado corto', ['ab', uno, uno]],
      ['contraseña corta', ['jefa', 'corta', 'corta']],
      ['contraseña de más de 72 bytes', ['jefa', 'x'.repeat(80), 'x'.repeat(80)]],
      ['contraseñas distintas', ['jefa', uno, dos]]]) {
      const r = tuberia(...lineas);
      ok(`${texto}: no guarda nada y avisa`, r.status === 1 && await cuantos() === dePartida
        && r.stderr.includes('No se ha guardado'), [r.status, r.stdout, r.stderr]);
    }
    let r = tuberia('jefa', uno, uno);
    ok('crea un administrador nuevo', r.status === 0 && await cuantos() === dePartida + 1, r.stderr);
    const [guardado] = await filas("SELECT contrasena_hash FROM administrador WHERE usuario = 'jefa'");
    ok('en la base solo está el hash', Boolean(guardado) && !guardado.contrasena_hash.includes(uno));
    r = consola('admin', dos, dos);
    ok('modo consola: cambia la contraseña del admin existente',
      r.status === 0 && await cuantos() === dePartida + 1, [r.status, r.stdout, r.stderr]);
    ok('modo consola: la contraseña no se muestra en pantalla',
      !r.stdout.includes(dos) && r.stdout.includes('Contraseña') && r.stdout.includes('Repite'), r.stdout);

    const conCorreo = (usuario, clave) => ejecutar(a.entorno(BD), {
      input: [usuario, clave, clave, ''].join('\n')
    }, [], ['--correo', 'jefa@ejemplo.es']);
    const alta = conCorreo('jefa', uno);
    const antes = await filas('SELECT * FROM administrador ORDER BY id');
    for (const nombre of ['admin', 'nueva']) {
      const intento = conCorreo(nombre, dos);
      ok(`correo ajeno al guardar ${nombre}: error claro y ninguna cuenta modificada`,
        alta.status === 0 && intento.status === 1 && intento.stderr.includes('otro administrador')
        && a.igual(antes, await filas('SELECT * FROM administrador ORDER BY id')));
    }
    servidor = new a.Servidor(BD);
    if (!await servidor.esperar()) throw new Error(`el servidor no arranca: ${servidor.texto}`);
    const entrar = (usuario, contrasena) =>
      new a.Cliente().estado('POST', '/auth/admin/login', { usuario, contrasena });
    ok('el nuevo administrador entra', await entrar('jefa', uno) === 200);
    ok('admin entra con la contraseña nueva', await entrar('admin', dos) === 200);
    ok('y ya no con la de prueba', await entrar('admin', a.claveDeAdmin()) === 401);
  } finally {
    if (servidor) await servidor.parar();
    if (consultas) await consultas.end();
    await a.borrarBase(BD);
  }
};
