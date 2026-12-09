'use strict';

const crypto = require('node:crypto');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { compareVersions, UPDATE_APP_ID, UPDATE_TRUSTED_KEYS } = require('./manual-updater.cjs');

const MAGIC = Buffer.from('EQUPD1\r\n');
const HEADER_SIZE = MAGIC.length + 4;
const MAX_MANIFEST = 4096;
const MAX_INSTALLER = 1024 ** 3;
const FORMAT = 'equilibrio-windows-installer-v1';
const RELEASE_KEY_ID = 'equilibrio-ed25519-desktop-2026-11';
const RELEASE_KEYS = Object.freeze({ [RELEASE_KEY_ID]: UPDATE_TRUSTED_KEYS[RELEASE_KEY_ID] });
const VERSION = /^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}$/;

function canonicalManifest(manifest) {
  return Buffer.from(JSON.stringify({
    format: manifest.format, appId: manifest.appId, target: manifest.target,
    version: manifest.version, size: manifest.size, sha256: manifest.sha256, keyId: manifest.keyId,
  }));
}

function validateManifest(manifest, currentVersion, keys) {
  if (!manifest || manifest.format !== FORMAT || manifest.appId !== UPDATE_APP_ID || manifest.target !== 'win-x64' ||
      typeof manifest.version !== 'string' || !VERSION.test(manifest.version) ||
      !Number.isSafeInteger(manifest.size) || manifest.size < 2 || manifest.size > MAX_INSTALLER ||
      typeof manifest.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(manifest.sha256)) {
    throw Error('O ficheiro não contém uma atualização válida do Equilíbrio para Windows.');
  }
  const key = typeof manifest.keyId === 'string' && Object.hasOwn(keys, manifest.keyId) && keys[manifest.keyId];
  const signature = typeof manifest.signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(manifest.signature)
    ? Buffer.from(manifest.signature, 'base64') : null;
  if (!key || !signature || signature.toString('base64') !== manifest.signature ||
      !crypto.verify(null, canonicalManifest(manifest), key, signature)) {
    throw Error('A assinatura digital desta atualização é inválida ou desconhecida.');
  }
  if (compareVersions(manifest.version, currentVersion) <= 0) {
    throw Error(`A atualização ${manifest.version} tem de ser mais recente do que a versão instalada (${currentVersion}).`);
  }
}

async function transfer(input, start, size, output, destination = 0) {
  const hash = crypto.createHash('sha256');
  const buffer = Buffer.allocUnsafe(256 * 1024);
  let copied = 0;
  while (copied < size) {
    const { bytesRead } = await input.read(buffer, 0, Math.min(buffer.length, size - copied), start + copied);
    if (!bytesRead) throw Error('O instalador terminou antes do tamanho esperado.');
    hash.update(buffer.subarray(0, bytesRead));
    let written = 0;
    while (output && written < bytesRead) {
      const { bytesWritten } = await output.write(buffer, written, bytesRead - written, destination + copied + written);
      if (!bytesWritten) throw Error('Não foi possível guardar o instalador.');
      written += bytesWritten;
    }
    copied += bytesRead;
  }
  return hash.digest('hex');
}

async function stageInstallerUpdate(filePath, userDataPath, currentVersion, keys = RELEASE_KEYS) {
  const bundle = await fsp.open(filePath, 'r');
  let installerPath;
  try {
    const stat = await bundle.stat();
    const header = Buffer.alloc(HEADER_SIZE);
    const { bytesRead } = await bundle.read(header);
    const length = header.readUInt32LE(MAGIC.length);
    if (!stat.isFile() || bytesRead !== HEADER_SIZE || !header.subarray(0, MAGIC.length).equals(MAGIC) ||
        length < 2 || length > MAX_MANIFEST || stat.size > HEADER_SIZE + MAX_MANIFEST + MAX_INSTALLER) {
      throw Error('Formato de atualização inválido.');
    }
    const json = Buffer.alloc(length);
    const metadata = await bundle.read(json);
    let manifest;
    try {
      if (metadata.bytesRead !== length) throw Error('Incompleto');
      manifest = JSON.parse(json.toString('utf8'));
    } catch { throw Error('O ficheiro tem um manifesto inválido.'); }
    validateManifest(manifest, currentVersion, keys);
    const start = HEADER_SIZE + length;
    if (stat.size !== start + manifest.size) throw Error('O ficheiro da atualização está incompleto ou foi alterado.');

    const exe = Buffer.alloc(2);
    if ((await bundle.read(exe, 0, exe.length, start)).bytesRead !== exe.length || exe.toString('ascii') !== 'MZ') {
      throw Error('A atualização não contém um instalador Windows.');
    }
    const target = path.join(userDataPath, `Equilibrio-Setup-${manifest.version}-${crypto.randomUUID()}.exe`);
    const installer = await fsp.open(target, 'wx+');
    installerPath = target;
    try {
      if (await transfer(bundle, start, manifest.size, installer) !== manifest.sha256) {
        throw Error('O instalador foi alterado ou está corrompido.');
      }
      await installer.sync();
      if (await transfer(installer, 0, manifest.size) !== manifest.sha256) throw Error('A gravação do instalador não pôde ser verificada.');
    } finally { await installer.close(); }
    return { installerPath, version: manifest.version };
  } catch (error) {
    if (installerPath) await fsp.rm(installerPath, { force: true }).catch(() => {});
    throw error;
  } finally {
    await bundle.close();
  }
}

async function writeInstallerUpdate({ installerPath, output, version, keyId = RELEASE_KEY_ID, privateKey, keys = RELEASE_KEYS }) {
  const input = await fsp.open(installerPath, 'r');
  const temp = `${output}.${crypto.randomUUID()}.tmp`;
  try {
    const { size } = await input.stat();
    if (size < 2 || size > MAX_INSTALLER) throw Error('Tamanho de instalador inválido.');
    const prefix = Buffer.alloc(2);
    await input.read(prefix);
    if (prefix.toString('ascii') !== 'MZ') throw Error('O ficheiro de origem tem de ser um instalador Windows.');
    const sha256 = await transfer(input, 0, size);
    const manifest = { format: FORMAT, appId: UPDATE_APP_ID, target: 'win-x64', version, size, sha256, keyId };
    manifest.signature = crypto.sign(null, canonicalManifest(manifest), privateKey).toString('base64');
    validateManifest(manifest, '0.0.0', keys);
    const json = Buffer.from(JSON.stringify(manifest));
    const header = Buffer.alloc(HEADER_SIZE);
    MAGIC.copy(header);
    header.writeUInt32LE(json.length, MAGIC.length);

    const out = await fsp.open(temp, 'wx');
    try {
      await out.writeFile(Buffer.concat([header, json]));
      if (await transfer(input, 0, size, out, HEADER_SIZE + json.length) !== manifest.sha256 || (await input.stat()).size !== size) {
        throw Error('O instalador mudou durante a preparação da atualização.');
      }
      await out.sync();
    } finally { await out.close(); }
    // Validar o pacote pela mesma via que a aplicação utiliza.
    const { installerPath: checked } = await stageInstallerUpdate(temp, path.dirname(temp), '0.0.0', keys);
    await fsp.unlink(checked);
    await fsp.rename(temp, output);
    return manifest;
  } finally {
    await input.close();
    await fsp.rm(temp, { force: true }).catch(() => {});
  }
}

function resolveInstallerStatus(status, currentVersion) {
  if (status?.state === 'installer-opened' && currentVersion === status.toVersion) {
    return { ...status, state: 'success' };
  }
  return status;
}

async function removeStagedInstaller(userDataPath, status) {
  const filename = status?.installer;
  if (typeof filename === 'string' && /^Equilibrio-Setup-\d{1,6}\.\d{1,6}\.\d{1,6}-[a-f0-9-]{36}\.exe$/.test(filename)) {
    await fsp.rm(path.join(userDataPath, filename), { force: true }).catch(() => {});
  }
}

module.exports = { RELEASE_KEY_ID, stageInstallerUpdate, writeInstallerUpdate, resolveInstallerStatus, removeStagedInstaller };
