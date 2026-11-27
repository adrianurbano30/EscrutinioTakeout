const fs = require('fs');
const path = require('path');
const { nombreSeguro, nombreArchivoSeguro } = require('./utils');

function esAdjuntoReal(adjunto) {
  if (!adjunto || !adjunto.filename || !adjunto.content) return false;
  if (adjunto.cid && adjunto.contentDisposition === 'inline') return false;
  return true;
}

function nombreCarpetaCorreo(numero, mail) {
  const n = String(numero).padStart(4, '0');

  const fechaValida = mail.date instanceof Date && !isNaN(mail.date);
  const fecha = fechaValida
    ? mail.date.toLocaleDateString('sv-SE', { timeZone: 'America/Bogota' })
    : 'sin-fecha';

  return `${n}_${fecha}_${nombreSeguro(mail.subject, 60)}`;
}

async function guardarAdjuntos(mail, carpeta) {
  const reales = (mail.attachments || []).filter(esAdjuntoReal);

  if (reales.length === 0) {
    return 0;
  }

  await fs.promises.mkdir(carpeta, { recursive: true });

  const usados = new Set();

  for (const adjunto of reales) {
    const nombre = nombreArchivoSeguro(adjunto.filename);
    const extension = path.extname(nombre);
    const base = path.basename(nombre, extension);

    let candidato = nombre;
    let i = 1;

    while (usados.has(candidato.toLowerCase())) {
      candidato = `${base} (${i})${extension}`;
      i++;
    }

    usados.add(candidato.toLowerCase());

    await fs.promises.writeFile(path.join(carpeta, candidato), adjunto.content);
  }

  return reales.length;
}

module.exports = { esAdjuntoReal, nombreCarpetaCorreo, guardarAdjuntos };