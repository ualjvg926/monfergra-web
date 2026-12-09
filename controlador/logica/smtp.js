// Cliente SMTP mínimo y sin dependencias (RFC 5321): conecta, negocia el cifrado, se identifica y entrega UN mensaje.
//   enviar({ host, puerto, seguro, usuario, clave, de, para, mensaje, tiempoMs, nombreLocal }) -> Promise<{ respuesta }>
//     seguro:  true = TLS desde el primer byte (puerto 465). Si no se indica, se usa en el 465.
//              En los demás puertos se pasa a TLS con STARTTLS si el servidor lo ofrece.
//     usuario/clave: se mandan solo con la conexión ya cifrada (o con un servidor local sin usuario).
//     para:    lista de direcciones (solo ASCII). mensaje: texto completo con cabeceras (MIME).
//   El certificado del servidor se comprueba siempre; esto no se puede desactivar.
const net = require('net');
const tls = require('tls');

// Lector de respuestas: una respuesta SMTP son una o más líneas «NNN-texto» y una final «NNN texto»
function crearLector(socket) {
  let buffer = '', fallo = null, espera = null;
  const revisar = () => {
    if (!espera) return;
    if (fallo) { const e = espera; espera = null; return e.mal(fallo); }
    const lineas = buffer.split(/\r?\n/);
    for (let i = 0; i < lineas.length - 1; i += 1) {
      if (!/^\d{3}( |$)/.test(lineas[i])) continue;
      const respuesta = { codigo: Number(lineas[0].slice(0, 3)), lineas: lineas.slice(0, i + 1) };
      buffer = lineas.slice(i + 1).join('\n');
      const e = espera; espera = null;
      return e.bien(respuesta);
    }
  };
  const alDato = (d) => { buffer += d.toString('latin1'); revisar(); };
  const alError = (e) => { fallo = e; revisar(); };
  const alCerrar = () => { fallo ||= new Error('El servidor de correo ha cerrado la conexión'); revisar(); };
  socket.on('data', alDato);
  socket.on('error', alError);
  socket.on('close', alCerrar);
  return {
    leer: () => new Promise((bien, mal) => { espera = { bien, mal }; revisar(); }),
    soltar: () => { socket.off('data', alDato); socket.off('error', alError); socket.off('close', alCerrar); }
  };
}

// Espera a que el socket esté listo (conectado, o con el cifrado negociado)
const listo = (socket, evento) => new Promise((bien, mal) => {
  socket.once(evento, bien);
  socket.once('error', mal);
});

const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
// Una línea que empieza por punto se duplica, y todo el texto usa CRLF (RFC 5321, 4.5.2)
const prepararDatos = (m) => m.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
const direccionSegura = (a) => /^[^\s<>"(),;:\\@\x00-\x1f]+@[^\s<>"(),;:\\@\x00-\x1f]+$/.test(a) && /^[\x21-\x7e]+$/.test(a);

async function enviar({ host, puerto = 587, seguro, usuario, clave, de, para, mensaje, tiempoMs = 20000, nombreLocal = 'localhost' }) {
  const cifradoDesdeElPrincipio = seguro ?? puerto === 465;
  const direcciones = [de, ...para];
  if (!host) throw new Error('Falta SMTP_HOST');
  if (!direcciones.every(direccionSegura)) throw new Error('Dirección de correo no válida');

  let socket = cifradoDesdeElPrincipio ? tls.connect({ host, port: puerto, servername: host }) : net.connect({ host, port: puerto });
  socket.setTimeout(tiempoMs, () => socket.destroy(new Error('El servidor de correo no responde (tiempo agotado)')));
  let lector = crearLector(socket);
  const esperar = async (...buenos) => {
    const r = await lector.leer();
    if (!buenos.includes(r.codigo)) throw new Error(`El servidor de correo respondió: ${r.lineas[r.lineas.length - 1]}`);
    return r;
  };
  const decir = (linea) => socket.write(`${linea}\r\n`);

  try {
    await listo(socket, cifradoDesdeElPrincipio ? 'secureConnect' : 'connect');
    await esperar(220);
    decir(`EHLO ${nombreLocal}`);
    let r = await esperar(250);
    const ofrece = (x) => r.lineas.some((l) => new RegExp(`^250[- ]${x}\\b`, 'i').test(l));

    if (!cifradoDesdeElPrincipio && ofrece('STARTTLS')) {
      decir('STARTTLS');
      await esperar(220);
      lector.soltar();
      socket.on('error', () => {}); // los fallos del socket de debajo llegan por el socket TLS
      socket = tls.connect({ socket, servername: host });
      socket.setTimeout(tiempoMs, () => socket.destroy(new Error('El servidor de correo no responde (tiempo agotado)')));
      lector = crearLector(socket);
      await listo(socket, 'secureConnect');
      decir(`EHLO ${nombreLocal}`);
      r = await esperar(250);
    } else if (!cifradoDesdeElPrincipio && usuario) {
      throw new Error('El servidor no ofrece cifrado (STARTTLS): no se envía la contraseña sin cifrar');
    }

    if (usuario) {
      const metodos = r.lineas.filter((l) => /^250[- ]AUTH[ =]/i.test(l)).join(' ').toUpperCase();
      if (metodos.includes('PLAIN')) {
        decir(`AUTH PLAIN ${b64(`\0${usuario}\0${clave}`)}`);
        await esperar(235);
      } else if (metodos.includes('LOGIN')) {
        decir('AUTH LOGIN');
        await esperar(334);
        decir(b64(usuario));
        await esperar(334);
        decir(b64(clave));
        await esperar(235);
      } else {
        throw new Error('El servidor de correo no ofrece un método de identificación compatible (PLAIN o LOGIN)');
      }
    }

    decir(`MAIL FROM:<${de}>`);
    await esperar(250);
    for (const destinatario of para) { decir(`RCPT TO:<${destinatario}>`); await esperar(250, 251); }
    decir('DATA');
    await esperar(354);
    socket.write(`${prepararDatos(mensaje)}\r\n.\r\n`);
    const fin = await esperar(250);
    // Despedida cortés: se manda QUIT y se espera (poco) a que el servidor cierre
    decir('QUIT');
    await new Promise((cerrado) => { socket.once('close', cerrado); socket.end(); setTimeout(cerrado, 1000).unref(); });
    return { respuesta: fin.lineas.join(' ') };
  } finally {
    socket.destroy();
  }
}
module.exports = { enviar, direccionSegura };
