const fs = require('fs');
const readline = require('readline');
const { simpleParser } = require('mailparser');


async function leerPrimerCorreo(ruta){

    const stream = fs.createReadStream(ruta,{encoding:'utf-8'});

    const rl = readline.createInterface({
        input:stream,
        crlfDelay:Infinity
    });

    const lineas = [];
    let yaEmpezo = false;


    for await (const linea of rl){

        if (linea.startsWith('From ')) {
            
           if (yaEmpezo) {
             break;
           }
           yaEmpezo = true;
           continue;

        }

         lineas.push(linea);

    }

    stream.destroy();

    const texto = lineas.join('\n');
    const correo = await simpleParser(texto);

    console.log('Asunto:', correo.subject);
    console.log('De:', correo.from?.text);
    console.log('Fecha:', correo.date);
    console.log('Adjuntos:', correo.attachments.length);


}

module.exports = {leerPrimerCorreo}