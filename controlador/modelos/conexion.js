// Conexión a MariaDB. Datos en .env (ver .env.ejemplo).
const mysql = require('mysql2/promise');
const pool = mysql.createPool({
  host: process.env.BD_HOST,
  port: process.env.BD_PUERTO,
  user: process.env.BD_USUARIO,
  password: process.env.BD_CLAVE,
  database: process.env.BD_NOMBRE,
  dateStrings: true, // fechas como texto 'YYYY-MM-DD HH:mm:ss', sin conversiones de zona horaria
  waitForConnections: true,
  connectionLimit: 10
});

// Zona horaria de la base: la misma que Node (Europe/Madrid salvo que TZ diga otra, ver servidor.js). Así NOW(),
// CURDATE() y las fechas TIMESTAMP dan la hora de España aunque el servidor de la base esté en otra zona (UTC en
// muchos hostings): de eso dependen «hoy», las ofertas vigentes y las fechas de los PDF.
// Si la base tiene cargadas las zonas horarias (lo mira prepararZona al arrancar) se usa el nombre y la base
// cambia sola de hora en marzo y octubre. Si no, el desfase del momento (+01:00 en invierno, +02:00 en verano),
// que se revisa cada vez que se toma una conexión: una conexión abierta en invierno se corrige en verano.
let zonaConNombre = null;
function zonaActual() {
  if (zonaConNombre) return zonaConNombre;
  const minutos = -new Date().getTimezoneOffset();
  const abs = Math.abs(minutos), dos = (n) => String(n).padStart(2, '0');
  return `${minutos < 0 ? '-' : '+'}${dos(Math.floor(abs / 60))}:${dos(abs % 60)}`;
}
function fijarZona(con) {
  const zona = zonaActual();
  if (con.zonaFijada === zona) return;
  con.zonaFijada = zona; // la orden va por delante de la consulta que espera esta conexión
  con.query('SET time_zone = ?', [zona], (err) => {
    if (!err) return;
    con.zonaFijada = null;
    console.error(`No se pudo fijar la zona horaria de la base (${err.code}).`);
  });
}
pool.on('connection', fijarZona);
pool.on('acquire', fijarZona);

pool.prepararZona = async () => {
  const zona = process.env.TZ;
  if (!zona) return;
  const [[f]] = await pool.query("SELECT CONVERT_TZ('2026-01-01 12:00:00', '+00:00', ?) AS x", [zona]);
  zonaConNombre = f.x ? zona : null; // NULL: la base no conoce la zona por su nombre y se sigue con el desfase
};

module.exports = pool;
