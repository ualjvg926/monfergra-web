// Utilidades de las pruebas: base temporal, servidor aparte y cliente HTTP con cookies.
// Solo crean y borran bases que empiezan por `monfergra_pruebas_`; nunca tocan `monfergra`
// ni controlador/subidas.

// Las fechas de las pruebas («hoy», «dentro de 200 días») se calculan en la misma zona que usa el servidor
process.env.TZ ||= 'Europe/Madrid';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const util = require('util');
const zlib = require('zlib');
const { spawn } = require('child_process');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const CONTROLADOR = path.join(__dirname, '..');
const RAIZ = path.join(CONTROLADOR, '..');
const PUERTO = Number(process.env.PRUEBAS_PUERTO || 3111);
// Las pruebas crean y borran bases: necesitan un usuario con permiso (en XAMPP local, root sin clave)
const SERVIDOR_BD = {
  host: process.env.PRUEBAS_BD_HOST || 'localhost',
  port: Number(process.env.PRUEBAS_BD_PUERTO || 3306),
  user: process.env.PRUEBAS_BD_USUARIO || 'root',
  password: process.env.PRUEBAS_BD_CLAVE || ''
};
// Usuario con el que corren el servidor y las herramientas durante las pruebas (ver prepararUsuarioDeLaApp)
const USUARIO_DE_LA_APP = 'monfergra_pruebas_app';
let appBD = { user: SERVIDOR_BD.user, password: SERVIDOR_BD.password, minimo: false };

// ---------- resultados ----------
const resultado = { hechas: 0, fallos: [] };
const resumir = (x) => (typeof x === 'string' ? x : util.inspect(x, { depth: 3, breakLength: Infinity })).slice(0, 600);

function ok(texto, condicion, detalle = '') {
  resultado.hechas += 1;
  if (!condicion) resultado.fallos.push(`${texto}  [${resumir(detalle)}]`);
  console.log((condicion ? 'ok  ' : 'MAL ') + texto + (condicion ? '' : `   -> ${resumir(detalle)}`));
}
const seccion = (nombre) => console.log(`\n== ${nombre}`);
const igual = util.isDeepStrictEqual;
const contar = (lista) => lista.reduce((c, x) => ({ ...c, [x]: (c[x] || 0) + 1 }), {});
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
// Espera a que se cumpla una condición (puede ser asíncrona), mirando cada 25 ms. Devuelve false si en maxMs
// no se ha cumplido. Sustituye a las esperas fijas, que fallan en un equipo lento y alargan las pruebas en uno rápido.
async function hasta(condicion, maxMs = 5000) {
  const fin = Date.now() + maxMs;
  for (;;) {
    if (await condicion()) return true;
    if (Date.now() >= fin) return false;
    await dormir(25);
  }
}

// ---------- base de datos temporal ----------
const nombreDeBase = (cual) => `monfergra_pruebas_${cual}_${process.pid}`;
function comprobarNombre(nombre) {
  if (!/^monfergra_pruebas_[a-z0-9_]+$/.test(nombre)) throw new Error(`No toco la base ${nombre}.`);
}
const conectar = (extra = {}) => mysql.createConnection({ ...SERVIDOR_BD, charset: 'utf8mb4', ...extra });

async function comprobarBaseDeDatos() {
  try {
    await (await conectar()).end();
  } catch (e) {
    throw new Error(`No puedo conectar con MariaDB en ${SERVIDOR_BD.host}:${SERVIDOR_BD.port} como ` +
      `${SERVIDOR_BD.user} (${e.code || e.message}). ¿Está MySQL arrancado en XAMPP? Otro usuario: ` +
      'variables PRUEBAS_BD_USUARIO y PRUEBAS_BD_CLAVE.');
  }
}

// El servidor de las pruebas no usa el usuario que crea las bases, sino uno que solo puede SELECT, INSERT, UPDATE y
// DELETE en las bases de pruebas (monfergra_pruebas_*): lo mismo que el informe de hosting pide para la web. Así cada
// prueba comprueba también que el servidor no necesita más permisos. Si no se puede crear (el usuario de las pruebas
// no puede crear usuarios, o la base no es local), todo sigue con el mismo usuario que crea las bases.
// PRUEBAS_APP_USUARIO y PRUEBAS_APP_CLAVE indican otro usuario ya creado. Devuelve una frase para el resumen.
async function prepararUsuarioDeLaApp() {
  if (process.env.PRUEBAS_APP_USUARIO) {
    appBD = { user: process.env.PRUEBAS_APP_USUARIO, password: process.env.PRUEBAS_APP_CLAVE || '', minimo: false };
    return `el usuario ${appBD.user} (PRUEBAS_APP_USUARIO)`;
  }
  const mismo = (motivo) => `el mismo que crea las bases (${motivo})`;
  if (!['localhost', '127.0.0.1', '::1'].includes(SERVIDOR_BD.host)) return mismo('la base de datos no es local');
  const clave = crypto.randomBytes(18).toString('base64url');
  const quitar = `DROP USER IF EXISTS '${USUARIO_DE_LA_APP}'@'localhost'`;
  const c = await conectar();
  try {
    await c.query(quitar);
    await c.query(`CREATE USER '${USUARIO_DE_LA_APP}'@'localhost' IDENTIFIED BY ?`, [clave]);
    await c.query('GRANT SELECT, INSERT, UPDATE, DELETE ON `monfergra\\_pruebas\\_%`.* TO \'' + USUARIO_DE_LA_APP + '\'@\'localhost\'');
    appBD = { user: USUARIO_DE_LA_APP, password: clave, minimo: true };
    return 'un usuario que solo puede SELECT, INSERT, UPDATE y DELETE';
  } catch (e) {
    await c.query(quitar).catch(() => {});
    return mismo(`no se pudo crear un usuario con permisos mínimos: ${e.code || e.message}`);
  } finally {
    await c.end();
  }
}

async function quitarUsuarioDeLaApp() {
  if (!appBD.minimo) return;
  const c = await conectar();
  try { await c.query(`DROP USER IF EXISTS '${USUARIO_DE_LA_APP}'@'localhost'`); } finally { await c.end(); }
  appBD = { user: SERVIDOR_BD.user, password: SERVIDOR_BD.password, minimo: false };
}
const usuarioDeLaApp = () => ({ ...appBD });

// Guion de modelo/ o de bd/ redirigido a la base temporal. Vale también para lo que exporta
// Workbench (`monfergra`.`tabla`, CREATE SCHEMA…). Si queda una referencia a otra base, no se
// ejecuta: así un cambio en el guion nunca puede acabar escribiendo en `monfergra`.
const CADENAS = /'(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.|"")*"/g;
const CADENA_O_COMENTARIO = new RegExp(`${CADENAS.source}|/\\*[\\s\\S]*?\\*/|(?:--(?=\\s)|#).*$`, 'gm');
const NOMBRA_BASE = '\\b(USE|(?:DATABASE|SCHEMA)(?:\\s+IF(?:\\s+NOT)?\\s+EXISTS)?)(\\s+)';

function guion(archivo, bd) {
  comprobarNombre(bd);
  const texto = fs.readFileSync(archivo, 'utf8').replace(/^﻿/, '')
    .replace(CADENA_O_COMENTARIO, (t) => (t[0] === "'" || t[0] === '"' ? t : ' '))
    .replace(new RegExp(`${NOMBRA_BASE}(\`?)monfergra\\3(?![\\w\`])`, 'gi'), `$1$2${bd}`)
    .replace(/(?<![\w@.'"])(`?)monfergra\1(?=\s*\.\s*[`\w])/gi, bd);
  // Comprobación final, sin contar lo que va entre comillas
  const codigo = texto.replace(CADENAS, "''");
  const otras = [...codigo.matchAll(new RegExp(`${NOMBRA_BASE}\`?([\\w$]+)`, 'gi'))].filter((m) => m[3] !== bd);
  if (otras.length || /\b(monfergra|mydb)\b/i.test(codigo))
    throw new Error(`${path.basename(archivo)} nombra otra base de datos; por seguridad no lo ejecuto.`);
  return texto;
}

// El administrador de las pruebas se crea en cada base con una contraseña nueva en cada ejecución:
// no hay ninguna contraseña escrita en el repositorio.
const CLAVE_DE_ADMIN = `${crypto.randomBytes(9).toString('base64url')}a1`;

// Base nueva a partir de modelo/monfergra.sql + sesiones.sql + el administrador + semillas locales
async function crearBase(bd) {
  comprobarNombre(bd);
  const c = await conectar({ multipleStatements: true });
  try {
    const [ya] = await c.query('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [bd]);
    if (ya.length) throw new Error(`La base ${bd} ya existe; no la toco.`);
    const esquema = [path.join(RAIZ, 'modelo', 'monfergra.sql'), path.join(RAIZ, 'modelo', 'sesiones.sql')];
    const semillas = ['semilla_local', 'semilla_solicitudes_local', 'semilla_chat_local']
      .map((n) => path.join(CONTROLADOR, 'bd', `${n}.sql`));
    try {
      for (const archivo of esquema) await c.query(guion(archivo, bd));
      await c.query(`INSERT INTO ${bd}.administrador (usuario, contrasena_hash) VALUES ('admin', ?)`,
        [bcrypt.hashSync(CLAVE_DE_ADMIN, 10)]); // antes que las semillas del chat, que lo usan
      for (const archivo of semillas) await c.query(guion(archivo, bd));
    } catch (e) {
      await c.query(`DROP DATABASE IF EXISTS ${bd}`); // a medio crear: es nuestra
      throw e;
    }
  } finally {
    await c.end();
  }
}

async function borrarBase(bd) {
  comprobarNombre(bd);
  const c = await conectar();
  await c.query(`DROP DATABASE IF EXISTS ${bd}`);
  await c.end();
}

// Contraseña del administrador de esta ejecución
const claveDeAdmin = () => CLAVE_DE_ADMIN;

// Las fotos de las pruebas van a una carpeta temporal, nunca a controlador/subidas
let subidas;
const carpetaDeSubidas = () => {
  if (!subidas) subidas = fs.mkdtempSync(path.join(os.tmpdir(), 'monfergra-pruebas-'));
  return subidas;
};
function borrarSubidas() {
  if (subidas) fs.rmSync(subidas, { recursive: true, force: true });
  subidas = undefined;
}

// Variables con las que arrancan el servidor y las herramientas. Se fijan todas (también las vacías)
// para que el .env de cada uno no cambie el resultado.
function entorno(bd, extra = {}) {
  return {
    ...process.env,
    PUERTO: String(PUERTO),
    BD_HOST: SERVIDOR_BD.host, BD_PUERTO: String(SERVIDOR_BD.port), BD_NOMBRE: bd,
    BD_USUARIO: appBD.user, BD_CLAVE: appBD.password,
    PASARELA: 'simulada', PASARELA_DEMO: '', SESION_SECRETO: 'secreto-solo-para-pruebas',
    NODE_ENV: '', SESIONES: '', PROXY: '', PORT: '', CARPETA_SUBIDAS: carpetaDeSubidas(),
    CORREO_MODO: 'desactivado', CORREO_DE: '', CORREO_DE_NOMBRE: '', CORREO_AVISOS: '',
    SMTP_HOST: '', SMTP_PUERTO: '', SMTP_USUARIO: '', SMTP_CLAVE: '', SMTP_SEGURO: '', SMTP_NOMBRE_LOCAL: '',
    EMPRESA_NOMBRE: '', EMPRESA_NIF: '', EMPRESA_DIRECCION: '', EMPRESA_TELEFONO: '', EMPRESA_CORREO: '',
    ...extra
  };
}

// ---------- servidor ----------
class Servidor {
  constructor(bd, extra = {}) {
    this.texto = '';
    this.p = spawn(process.execPath, ['servidor.js'], { cwd: CONTROLADOR, env: entorno(bd, extra) });
    for (const salida of [this.p.stdout, this.p.stderr]) salida.setEncoding('utf8').on('data', (t) => { this.texto += t; });
    this.fin = new Promise((r) => this.p.on('close', r));
  }

  get terminado() { return this.p.exitCode !== null || this.p.signalCode !== null; }

  // true cuando él mismo dice que escucha; false si termina antes
  async esperar() {
    for (let i = 0; i < 120; i += 1) {
      if (this.texto.includes('MONFERGRA en http')) return true;
      if (this.terminado) { await this.fin; return false; }
      await dormir(250);
    }
    return false;
  }

  async parar() {
    if (!this.terminado) this.p.kill();
    await this.fin;
  }
}

// ---------- cliente HTTP con cookies ----------
class Cliente {
  constructor() {
    this.base = `http://localhost:${PUERTO}`;
    this.cookies = new Map();
    this.cabeceras = new Headers();
  }

  // Devuelve [estado, cuerpo]: el JSON si lo es y, si no, los bytes
  async pedir(metodo, ruta, cuerpo, { crudo, tipo, extra, rutaCompleta } = {}) {
    const cabeceras = { ...extra };
    if (tipo) cabeceras['Content-Type'] = tipo;
    else if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
    if (this.cookies.size && !cabeceras.Cookie)
      cabeceras.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    const r = await fetch(this.base + (rutaCompleta ? '' : '/api') + ruta, {
      method: metodo,
      headers: cabeceras,
      body: crudo ?? (cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined),
      redirect: 'manual',
      signal: AbortSignal.timeout(30000)
    });
    this.cabeceras = r.headers;
    for (const galleta of r.headers.getSetCookie()) {
      const [par] = galleta.split(';');
      const corte = par.indexOf('=');
      this.cookies.set(par.slice(0, corte).trim(), par.slice(corte + 1));
    }
    const bytes = Buffer.from(await r.arrayBuffer());
    try { return [r.status, JSON.parse(bytes.toString('utf8'))]; } catch { return [r.status, bytes]; }
  }

  // Solo el código de estado
  async estado(...args) { return (await this.pedir(...args))[0]; }

  // Identificador de sesión guardado en la cookie, o null
  get sesion() {
    const valor = this.cookies.get('connect.sid');
    return valor ? decodeURIComponent(valor).slice(2).split('.')[0] : null;
  }
}

// ---------- archivos ----------
function png() {
  const bloque = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
    const largo = Buffer.alloc(4), suma = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    suma.writeUInt32BE(zlib.crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0); // 2 x 2 píxeles, 8 bits, color
  ihdr.writeUInt32BE(2, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const filas = Buffer.from([0, 0, 128, 255, 0, 128, 255, 0, 0, 128, 255, 0, 128, 255]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloque('IHDR', ihdr),
    bloque('IDAT', zlib.deflateSync(filas)), bloque('IEND', Buffer.alloc(0))]);
}

// Formulario con campos y n fotos
function formulario(campos = {}, fotos = 1, nombreCampo = 'fotos') {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.append(k, String(v));
  for (let i = 0; i < fotos; i += 1) f.append(nombreCampo, new Blob([png()], { type: 'image/png' }), `a${i}.png`);
  return f;
}

// Todo lo que hay dentro de una carpeta (rutas relativas, ordenadas)
const contenido = (carpeta) =>
  (fs.existsSync(carpeta) ? fs.readdirSync(carpeta, { recursive: true }).sort() : []);

module.exports = {
  CONTROLADOR, RAIZ, PUERTO, resultado, ok, seccion, igual, contar, dormir, hasta, nombreDeBase, conectar,
  comprobarBaseDeDatos, guion, crearBase, borrarBase, claveDeAdmin, carpetaDeSubidas, borrarSubidas,
  prepararUsuarioDeLaApp, quitarUsuarioDeLaApp, usuarioDeLaApp,
  entorno, Servidor, Cliente, png, formulario, contenido
};
