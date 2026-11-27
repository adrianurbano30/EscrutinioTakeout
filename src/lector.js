const fs = require("fs");
const readline = require("readline");

async function contarCorreos(ruta){

    const stream = fs.createReadStream(ruta,{encoding:'utf-8'});

    const rl = readline.createInterface({
        input:stream,
        crlfDelay:Infinity
    });

    let cont = 0;

    for await(const linea of rl){

        if (linea.startsWith('From ')) {
            
            cont ++;

        }

    }

    return cont;

}

async function mostrarAsuntos(ruta){
    const stream = fs.createReadStream(ruta,{encoding:'utf-8'});
    const rl = readline.createInterface({
        input:stream,
        crlfDelay:Infinity
    });

    let enCabeceras = false;
    let mostrados = 0;
    for await (const linea of rl){

         if (linea.startsWith('From')) {
            
            enCabeceras = true;
            continue;

        }

        if (!enCabeceras) {
            continue;
        }

        if (linea === '') {
            enCabeceras = false;
            continue;
        }

        if (linea.toLowerCase().startsWith('subject:')) {
         
           // console.log(linea.slice(8).trim());
            console.log(mostrados + 1, "[" + linea.slice(8).trim() + "]");
            mostrados++;   
            
            if (mostrados===5) {
                break;
            }

        }

    }
    stream.destroy();

}

async function diagnosticarAsuntos(ruta) {
    const stream = fs.createReadStream(ruta, { encoding: 'utf-8' });

    const rl = readline.createInterface({
        input: stream,
        crlfDelay: Infinity
    });

    let enCabeceras = false;
    let desde = 0;
    let conAsunto = 0;

    for await (const linea of rl) {

        if (linea.startsWith('From ')) {
            desde++;
            enCabeceras = true;
            continue;
        }

        if (!enCabeceras) {
            continue;
        }

        if (linea === '') {
            enCabeceras = false;
            continue;
        }

        if (linea.toLowerCase().startsWith('subject:')) {
            conAsunto++;
        }
    }

    console.log("Lineas From:", desde);
    console.log("Lineas Subject:", conAsunto);
}

module.exports = {contarCorreos,mostrarAsuntos,diagnosticarAsuntos};