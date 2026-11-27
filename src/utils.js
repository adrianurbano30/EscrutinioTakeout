const path = require('path');

function nombreSeguro(texto, maxLargo = 80) {

    let limpio = String(texto || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');

     if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i.test(limpio)) {
        limpio = '_' + limpio;
    }

    return limpio.slice(0, maxLargo) || 'sin_nombre';

}

function nombreArchivoSeguro(nombre, maxLargo = 80) {
    const extension = path.extname(nombre || '');
    const base = path.basename(nombre || '', extension);

    return nombreSeguro(base, maxLargo) + nombreSeguro(extension, 10).replace(/^sin_nombre$/, '');
}

module.exports = { nombreSeguro, nombreArchivoSeguro };