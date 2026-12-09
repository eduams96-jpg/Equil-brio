'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { stageInstallerUpdate, writeInstallerUpdate, resolveInstallerStatus, removeStagedInstaller } = require('../desktop/installer-update.cjs');

test('Atualização Windows valida origem, versão e todos os bytes antes de abrir o instalador', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'equilibrio-installer-update-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const keys = { test: publicKey };
  const installerPath = path.join(root, 'source.exe');
  const profile = path.join(root, 'profile');
  const output = path.join(root, 'sample.equpdate');
  const original = Buffer.concat([Buffer.from('MZ'), crypto.randomBytes(320 * 1024)]);
  await fs.writeFile(installerPath, original);
  await fs.mkdir(profile);
  await writeInstallerUpdate({ installerPath, output, version: '1.0.51', keyId: 'test', privateKey, keys });
  const verified = await stageInstallerUpdate(output, profile, '1.0.50', keys);
  assert.equal(verified.version, '1.0.51');
  assert.deepEqual(await fs.readFile(verified.installerPath), original);
  const status = { state: 'installer-opened', fromVersion: '1.0.50', toVersion: '1.0.51', installer: path.basename(verified.installerPath) };
  assert.equal(resolveInstallerStatus(status, '1.0.50').state, 'installer-opened');
  assert.equal(resolveInstallerStatus(status, '1.0.51').state, 'success');
  await removeStagedInstaller(profile, { installer: '../source.exe' });
  assert.deepEqual(await fs.readFile(installerPath), original);
  await removeStagedInstaller(profile, status);

  await assert.rejects(stageInstallerUpdate(output, profile, '1.0.51', keys), /mais recente/);
  await assert.rejects(stageInstallerUpdate(output, profile, '1.0.52', keys), /mais recente/);
  await assert.rejects(stageInstallerUpdate(output, profile, '1.0.50'), /assinatura/);
  const bytes = await fs.readFile(output);
  const changedVersion = Buffer.from(bytes);
  changedVersion.write('1.0.52', changedVersion.indexOf('1.0.51'));
  const malformed = path.join(root, 'malformed.equpdate');
  await fs.writeFile(malformed, changedVersion);
  await assert.rejects(stageInstallerUpdate(malformed, profile, '1.0.50', keys), /assinatura/);
  await fs.writeFile(malformed, bytes.subarray(0, -1));
  await assert.rejects(stageInstallerUpdate(malformed, profile, '1.0.50', keys), /incompleto/);
  bytes[bytes.length - 1] ^= 0xff;
  await fs.writeFile(malformed, bytes);
  await assert.rejects(stageInstallerUpdate(malformed, profile, '1.0.50', keys), /corrompido/);
  assert.deepEqual(await fs.readdir(profile), []);
});
