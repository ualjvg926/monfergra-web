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
  process.exitCode = fallos.length ? 1 : 0;
}

main().catch((e) => { console.error(`No se han podido pasar las pruebas: ${e.message}`); process.exitCode = 1; });
