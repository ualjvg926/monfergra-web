// `npm test`: pasa las baterías sobre bases temporales. Necesita MariaDB arrancada (XAMPP).
// `npm test -- cuentas` pasa solo la batería cuyo nombre contiene ese texto (api, cuentas, admin, hosting,
// arreglos).
const a = require('./arnes');

const BATERIAS = [['api', './api'], ['cuentas', './cuentas_y_documentos'], ['admin', './crear_admin'], ['hosting', './hosting'],
  ['arreglos', './arreglos']];

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('las pruebas no se ejecutan en producción.');
  const filtro = process.argv[2];
  const elegidas = BATERIAS.filter(([nombre]) => !filtro || nombre.includes(filtro));
  if (!elegidas.length) throw new Error(`ninguna batería se llama «${filtro}» (hay: ${BATERIAS.map(([n]) => n).join(', ')}).`);
  await a.comprobarBaseDeDatos();
  console.log(`El servidor de las pruebas usa ${await a.prepararUsuarioDeLaApp()}.`);
  try {
    for (const [nombre, ruta] of elegidas) {
      try { await require(ruta)(); } catch (e) { a.ok(`la batería «${nombre}» no se ha podido completar`, false, e.stack); }
    }
  } finally {
    a.borrarSubidas();
    await a.quitarUsuarioDeLaApp();
  }
  const { hechas, fallos } = a.resultado;
  console.log(`\n${hechas} comprobaciones, ${fallos.length} fallos`);
  for (const f of fallos) console.log('  -', f);
  return fallos.length ? 1 : 0;
}

async function terminar() {
  let codigo = 1;
  try { codigo = await main(); }
  catch (e) { console.error(`No se han podido pasar las pruebas: ${e.message}`); }
  // Limitar solo el cierre, nunca la duración de las baterías.
  const limite = setTimeout(() => {
    console.error('Tiempo agotado al cerrar las pruebas.');
    process.exit(1);
  }, 10000);
  const pool = require.cache[require.resolve('../modelos/conexion')]?.exports;
  if (pool) {
    try { await pool.end(); }
    catch (e) { console.error('Error al cerrar la base:', e.message); codigo = 1; }
  }
  // El lanzador de mutaciones lee el resumen a través de una tubería.
  await Promise.all([process.stdout, process.stderr].map((flujo) => new Promise((fin) => flujo.write('', fin))));
  clearTimeout(limite);
  process.exit(codigo);
}
terminar();
