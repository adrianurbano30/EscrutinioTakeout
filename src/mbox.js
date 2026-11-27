const fs = require('fs');
const readline = require('readline');



async function* leerCorreos(ruta){

    const stream = fs.createReadStream(ruta,{encoding:'utf-8'});
    const rl = readline.createInterface({
        input:stream,
        crlfDelay:Infinity
    });

    let lineas = [];
    let yaEmpezo = false;

    for await (const linea of rl){

        if (linea.startsWith('From ')) {
            
            if (yaEmpezo) {
                yield lineas.join('\n');
                lineas = [];
            }

            yaEmpezo = true;
            continue;

        }

        if (!yaEmpezo) {
            continue;
        }

        lineas.push(linea);

    }

    if (lineas.length>0) {
        yield lineas.join('\n');
    }


}

module.exports = {leerCorreos}