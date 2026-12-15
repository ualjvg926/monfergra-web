// Crea un administrador o cambia su contraseña.   Uso:  npm run crear-admin
//   npm run crear-admin -- --correo dirección   fija o cambia el correo. Si se omite, conserva el anterior.
// Se puede combinar con --sql. La contraseña se escribe en el momento (no se ve) y en la base solo se guarda su hash.
//   npm run crear-admin -- --sql   no usa la base de datos: escribe el SQL con el hash, para ejecutarla
//                                  en phpMyAdmin cuando el hosting no deja abrir una consola.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcryptjs');

const { validarCampos, CONTACTO } = require('../validadores/comun');

const SOLO_SQL = process.argv.includes('--sql');
// Con --sql no se toca la base de datos: ni se carga el modelo ni se abre la conexión
const administradores = SOLO_SQL ? null : require('../modelos/administradorModelo');
const bd = SOLO_SQL ? null : require('../modelos/conexion');

const MINIMO = 12;
const USUARIO_SQL = /^[\p{L}\p{N}._@-]+$/u; // sin comillas ni barras: la sentencia no necesita escapes

// Pregunta por pantalla. Con oculta = true no se muestra lo que se escribe.
function crearPreguntas() {
  if (!process.stdin.isTTY) { // entrada redirigida: una respuesta por línea
    let lineas = null;
    return { preguntar: async () => {
      if (!lineas) {
        let texto = '';
        for await (const trozo of process.stdin) texto += trozo;
        lineas = texto.split(/\r?\n/);
      }
      return lineas.shift() ?? '';
    }, cerrar: () => {} };
  }
  let silencio = false;
  const salida = new Writable({ write(trozo, cod, fin) { if (!silencio) process.stdout.write(trozo, cod); fin(); } });
  const rl = readline.createInterface({ input: process.stdin, output: salida, terminal: true });
  rl.on('SIGINT', () => process.exit(130));
  return {
    preguntar: (pregunta, oculta) => new Promise((resolver) => {
      rl.question(pregunta, (respuesta) => {
        silencio = false;
        if (oculta) process.stdout.write('\n');
        resolver(respuesta);
      });
      silencio = Boolean(oculta);
    }),
    cerrar: () => rl.close()
  };
}

async function main() {
  const { preguntar, cerrar } = crearPreguntas();
  try {
    const pos = process.argv.indexOf('--correo');
    let correo = null;
    if (pos !== -1) {
      const { datos, errores } = validarCampos({ correo: CONTACTO.correo }, { correo: process.argv[pos + 1] });
      if (errores.correo) throw new Error('Correo del administrador: ' + errores.correo);
      correo = datos.correo.toLowerCase();
    }
    const usuario = (await preguntar('Usuario del administrador: ')).trim();
    if (usuario.length < 3 || usuario.length > 50) throw new Error('El usuario debe tener entre 3 y 50 caracteres.');
    if (SOLO_SQL && !USUARIO_SQL.test(usuario)) throw new Error('Con --sql el usuario solo puede llevar letras, números y . _ @ -');
    const contrasena = await preguntar(`Contraseña (mínimo ${MINIMO} caracteres): `, true);
    if (contrasena.length < MINIMO) throw new Error(`La contraseña debe tener al menos ${MINIMO} caracteres.`);
    if (Buffer.byteLength(contrasena) > 72) throw new Error('La contraseña es demasiado larga (máximo 72).');
    if (await preguntar('Repite la contraseña: ', true) !== contrasena) throw new Error('Las contraseñas no coinciden.');
    const hash = await bcrypt.hash(contrasena, 10);
    if (SOLO_SQL) {
      console.log(`Ejecuta el SQL siguiente en la base de la web (phpMyAdmin, pestaña SQL). Crea el administrador «${usuario}» o le cambia la contraseña. Solo lleva el hash, no la contraseña, y no se ha usado la base de datos.\n`);
      // El patrón del registro excluye barras inversas. Las comillas simples se duplican en SQL.
      if (correo) {
        const valor = correo.replaceAll("'", "''");
        // La clave única del correo dará 1062 si pertenece a otro usuario. Nunca actualizamos por correo.
        console.log('Si aparece el error 1062 en uq_administrador_correo, el correo ya pertenece a otro administrador.');
        console.log(`UPDATE administrador SET contrasena_hash = '${hash}', correo = '${valor}' WHERE usuario = '${usuario}';`);
        console.log(`INSERT INTO administrador (usuario, contrasena_hash, correo) SELECT '${usuario}', '${hash}', '${valor}' WHERE NOT EXISTS (SELECT 1 FROM administrador WHERE usuario = '${usuario}');`);
      } else {
        console.log(`INSERT INTO administrador (usuario, contrasena_hash) VALUES ('${usuario}', '${hash}') ON DUPLICATE KEY UPDATE contrasena_hash = '${hash}';`);
      }
      return;
    }
    await administradores.guardar(usuario, hash, correo);
    console.log(`Administrador «${usuario}» guardado.`);
  } finally {
    cerrar();
    if (bd) await bd.end();
  }
}

main().catch((e) => { console.error(`No se ha guardado nada: ${e.message}`); process.exitCode = 1; });
