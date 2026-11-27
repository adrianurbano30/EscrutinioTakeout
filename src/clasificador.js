
const libmime = require('libmime');
const {simpleParser} = require('mailparser');
const {leerCorreos} = require('./mbox');


function obtenerEtiquetas(correo){

    const raw = correo.headers.get('x-gmail-labels') || '';

    const valor = libmime.decodeWords(raw);

    return valor.split(',').map((e)=>e.trim()).filter(Boolean);

} 


function clasificar(correo){

    const etiquetas = obtenerEtiquetas(correo).map((e) => e.toLowerCase());
    const remitente = correo.from?.text || '';

    if (/mailer-daemon|postmaster/i.test(remitente)) {
        return 'rebote';
    }

    // Ignorar chats (Hangouts / Google Chat)
    if (etiquetas.some((e) => e === 'chat' || e === 'chats')) {
        return 'chat';
    }

    // Detectar enviados tanto en español como en inglés o variantes
    if (etiquetas.some((e) => e === 'enviado' || e === 'enviados' || e === 'sent')) {
        return 'enviado';
    }

    // if (etiquetas.includes('Chat')) {
    //     return 'chat';
    // }

    return 'recibido';

}

async function analizarEtiquetas(ruta) {
  const etiquetas = new Map();
  let procesados = 0;

  for await (const textoCorreo of leerCorreos(ruta)) {
    const correo = await simpleParser(textoCorreo);
    procesados++;

    const lista = obtenerEtiquetas(correo);
    for (const etiqueta of lista) {
      etiquetas.set(etiqueta, (etiquetas.get(etiqueta) || 0) + 1);
    }
  }

  return { procesados, etiquetas };
}

module.exports = {analizarEtiquetas,clasificar,obtenerEtiquetas};