// WinAnsi de los PDF. Los cinco bytes sin asignar conservan su código de control.
const especiales = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

function leerWin1252(bytes) {
  return bytes.toString('latin1').replace(/[\x80-\x9f]/g, (c) => especiales[c.charCodeAt(0) - 0x80]);
}

module.exports = { leerWin1252 };
