// Autenticación. Roles en sesión: req.session.usuario = { id, nombre, rol: 'administrador' | 'cliente' }
// (el cliente lleva además visitante_id, que no sale del servidor). El visitante no tiene sesión de usuario.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const administradores = require('../modelos/administradorModelo');
const clientes = require('../modelos/clienteModelo');
const chat = require('../modelos/chatModelo');
const { reservar, olvidar } = require('../middleware/limite');
const { texto } = require('../validadores/comun');
const { validarRegistro } = require('../validadores/cliente');
const { registrar } = require('../logica/registro');
const { exito, fallo, invalido } = require('../respuestas');

// Freno contra fuerza bruta: 5 intentos fallidos por equipo (IP) cada 15 minutos.
// No se mira el usuario: cambiar mayúsculas o acentos no puede dar intentos nuevos.
const INTENTOS_MAX = 5, VENTANA_MS = 15 * 60 * 1000;
// Clientes: 10 intentos por equipo y 10 por cuenta cada 15 minutos (ver loginCliente)
const INTENTOS_CLIENTE = 10;
const DEMASIADOS = 'Demasiados intentos. Espera 15 minutos.';
// Si el usuario no existe se compara con este hash, para tardar lo mismo que si existiera
const HASH_DE_RELLENO = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10);

exports.loginAdmin = async (req, res) => {
  const usuario = texto(req.body.usuario).trim();
  const contrasena = texto(req.body.contrasena);
  const errores = {};
  if (!usuario) errores.usuario = 'Escribe tu usuario.';
  if (!contrasena) errores.contrasena = 'Escribe tu contraseña.';
  if (Object.keys(errores).length) return invalido(res, errores);

  // El intento se apunta antes de comprobarlo, así los envíos simultáneos también cuentan
  const clave = `login|${req.ip}`;
  const devolver = reservar(clave, INTENTOS_MAX, VENTANA_MS);
  if (!devolver) return fallo(res, 'Demasiados intentos. Espera 15 minutos.', 429);
  try {
    const admin = usuario.length <= 50 ? await administradores.buscarPorUsuario(usuario) : null;
    const correcta = await bcrypt.compare(contrasena, admin ? admin.contrasena_hash : HASH_DE_RELLENO);
    if (!admin || !correcta) return fallo(res, 'Usuario o contraseña incorrectos.', 401);
    // Aquí un acierto sí borra los fallos del equipo: para aprovecharlo habría que saber ya la contraseña de
    // un administrador. (En los clientes no se hace: cualquiera puede crearse una cuenta propia.)
    olvidar(clave);
    // Nueva sesión al entrar (evita fijación de sesión)
    req.session.regenerate((err) => {
      if (err) { registrar(err); return fallo(res, 'No se pudo iniciar sesión'); }
      req.session.usuario = { id: admin.id, nombre: admin.usuario, rol: 'administrador' };
      req.session.inicio = Date.now(); // para la caducidad máxima (middleware/caducidad.js)
      exito(res, { id: admin.id, usuario: admin.usuario, rol: 'administrador' });
    });
  } catch (e) {
    devolver(); // un fallo del servidor no gasta intentos
    registrar(e); fallo(res, 'No se pudo iniciar sesión');
  }
};

// Abre la sesión de un cliente con una sesión nueva (evita la fijación de sesión). Lo que el visitante ya
// tenía —carrito, pedidos y chat— se conserva: registrarse o entrar a mitad de una compra no la pierde.
function abrirSesionDeCliente(req, res, c, estado = 200) {
  const previo = { carrito: req.session.carrito, pedidos: req.session.pedidos, chatToken: req.session.chatToken };
  req.session.regenerate((err) => {
    if (err) { registrar(err); return fallo(res, 'No se pudo iniciar sesión'); }
    for (const [clave, valor] of Object.entries(previo)) if (valor !== undefined) req.session[clave] = valor;
    req.session.usuario = { id: c.id, nombre: c.nombre, rol: 'cliente', visitante_id: c.visitante_id };
    req.session.inicio = Date.now(); // para la caducidad máxima (middleware/caducidad.js)
    exito(res, { id: c.id, nombre: c.nombre, rol: 'cliente' }, estado);
  });
}

// POST /api/auth/registro   { nombre, correo, telefono?, contrasena, privacidad }
exports.registro = async (req, res) => {
  if (req.session.usuario) return fallo(res, 'Ya has iniciado sesión. Ciérrala para crear otra cuenta.', 409);
  const { datos, errores } = validarRegistro(req.body);
  if (Object.keys(errores).length) return invalido(res, errores);
  try {
    const hash = await bcrypt.hash(datos.contrasena, 10);
    // Los pedidos hechos antes de registrarse, en este mismo navegador, pasan a la cuenta
    const pedidosDeSesion = req.session.pedidos || (req.session.pedidoId ? [req.session.pedidoId] : []);
    const cliente = await clientes.crear({ nombre: datos.nombre, correo: datos.correo, telefono: datos.telefono,
      hash, pedidosDeSesion });
    if (!cliente) return invalido(res, { correo: 'Ya existe una cuenta con este correo. Inicia sesión.' });
    // Y la conversación de chat que ya tuviera abierta
    if (req.session.chatToken) await chat.asociarACliente(req.session.chatToken, cliente.id).catch(registrar);
    abrirSesionDeCliente(req, res, cliente, 201);
  } catch (e) { registrar(e); fallo(res, 'No se pudo crear la cuenta'); }
};

// POST /api/auth/login   { correo, contrasena }   (clientes; el administrador entra por /auth/admin/login)
// Dos topes de 10 intentos cada 15 minutos: por equipo (IP) y por cuenta (frena a quien prueba una misma cuenta
// desde muchos equipos). Un acierto no gasta intento, pero tampoco borra los fallos anteriores: si los borrara,
// quien tiene una cuenta propia podría entrar en ella cada 9 intentos contra otra y probar sin límite.
exports.loginCliente = async (req, res) => {
  const correo = texto(req.body.correo).trim().toLowerCase();
  const contrasena = texto(req.body.contrasena);
  const errores = {};
  if (!correo) errores.correo = 'Escribe tu correo.';
  if (!contrasena) errores.contrasena = 'Escribe tu contraseña.';
  if (Object.keys(errores).length) return invalido(res, errores);

  const devolverEquipo = reservar(`login-cliente|${req.ip}`, INTENTOS_CLIENTE, VENTANA_MS);
  if (!devolverEquipo) return fallo(res, DEMASIADOS, 429);
  let devolverCuenta = null;
  try {
    const cliente = correo.length <= 150 ? await clientes.buscarPorCorreo(correo) : null;
    // La cuenta se cuenta por su número (así variantes del mismo correo no dan intentos nuevos); un correo
    // sin cuenta, por el texto escrito, para que el 429 no delate qué correos tienen cuenta.
    devolverCuenta = reservar(cliente ? `login-cuenta|${cliente.id}` : `login-correo|${correo}`, INTENTOS_CLIENTE, VENTANA_MS);
    if (!devolverCuenta) { devolverEquipo(); return fallo(res, DEMASIADOS, 429); }
    const correcta = await bcrypt.compare(contrasena, cliente ? cliente.contrasena_hash : HASH_DE_RELLENO);
    if (!cliente || !correcta) return fallo(res, 'Correo o contraseña incorrectos.', 401);
    devolverEquipo(); devolverCuenta(); // el acierto no cuenta; los fallos de antes siguen contando
    // La conversación de chat que tuviera abierta como visitante pasa a la cuenta, igual que al registrarse
    // (solo si aún no tiene dueño): así el equipo ve quién escribe y la recupera desde otro navegador
    if (req.session.chatToken) await chat.asociarACliente(req.session.chatToken, cliente.id).catch(registrar);
    abrirSesionDeCliente(req, res, cliente);
  } catch (e) {
    devolverEquipo(); if (devolverCuenta) devolverCuenta(); // un fallo del servidor no gasta intentos
    registrar(e); fallo(res, 'No se pudo iniciar sesión');
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => { res.clearCookie('connect.sid'); exito(res, { sesion: 'cerrada' }); });
};

// Quién está conectado (la Vista lo usa para pintar el menú)
exports.yo = async (req, res) => {
  const u = req.session.usuario;
  if (!u) return fallo(res, 'No has iniciado sesión', 401);
  const datos = { id: u.id, nombre: u.nombre, rol: u.rol };
  try {
    if (u.rol === 'administrador') datos.correo = await administradores.correoDe(u.id);
    exito(res, datos);
  } catch (error) {
    registrar(error);
    fallo(res, 'No se pudo consultar la sesión');
  }
};
