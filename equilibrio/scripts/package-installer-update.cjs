'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { writeInstallerUpdate } = require('../desktop/installer-update.cjs');
const { APP_VERSION } = require('../desktop/version.cjs');

async function main() {
  const [installerArg, destinationArg] = process.argv.slice(2);
  const keyArg = process.env.EQUILIBRIO_UPDATE_SIGNING_KEY;
  if (!installerArg || !destinationArg || !keyArg || !path.isAbsolute(keyArg)) {
    throw Error('Indica o instalador, a pasta de entrega e o caminho absoluto da chave em EQUILIBRIO_UPDATE_SIGNING_KEY.');
  }
  const installerPath = path.resolve(installerArg);
  if (path.basename(installerPath) !== `Equilibrio-Setup-${APP_VERSION}.exe`) throw Error('A versão do instalador não coincide com a versão da aplicação.');
  const keyPath = await fs.realpath(keyArg);
  const project = await fs.realpath(path.resolve(__dirname, '..', '..'));
  const relative = path.relative(project, keyPath);
  if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..') throw Error('A chave privada tem de ficar fora do projeto.');
  const destination = path.resolve(destinationArg);
  await fs.mkdir(destination, { recursive: true });
  const output = path.join(destination, `Equilibrio-${APP_VERSION}.equpdate`);
  const privateKey = await fs.readFile(keyPath);
  try {
    const manifest = await writeInstallerUpdate({ installerPath, output, version: APP_VERSION, privateKey });
    console.log(`${path.basename(output)} · instalador verificado com assinatura ${manifest.keyId}.`);
  } finally { privateKey.fill(0); }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
