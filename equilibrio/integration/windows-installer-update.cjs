'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright-core');

const accountId = 'installer-update-test-account';
const movementId = 'installer-update-test-movement';

async function launch(executablePath, profile) {
  const application = await _electron.launch({
    executablePath,
    args: ['--equilibrio-validation', '--headless'],
    cwd: path.dirname(executablePath),
    env: { ...process.env, EQUILIBRIO_VALIDATION_ROOT: profile },
  });
  try {
    const page = await application.firstWindow();
    await page.waitForFunction(() => window.equilibrioStartup &&
      (!equilibrioStartup.awaitingChoice || document.querySelector('#welcomeContinue')?.getClientRects().length));
    if (await page.locator('#welcomeContinue').isVisible()) {
      await page.locator('#welcomeDialog [name="welcomeSpace"]').first().check();
      await page.locator('#welcomeContinue').click();
    }
    await page.waitForFunction(() => !window.equilibrioStartup.awaitingChoice);
    await page.evaluate(() => navigate('settings'));
    await page.locator('[data-u-settings=backup]').click();
    return { application, page };
  } catch (error) {
    await application.close().catch(() => {});
    throw error;
  }
}

async function main() {
  const [previous, next, bundle, installer] = process.argv.slice(2).map(value => path.resolve(value));
  if (![previous, next, bundle, installer].every(Boolean)) throw Error('Indica os executáveis de origem e destino, o pacote e o instalador que inclui.');
  const fromVersion = require(path.join(path.dirname(previous), 'resources', 'app', 'desktop', 'version.cjs')).APP_VERSION;
  const toVersion = require(path.join(path.dirname(next), 'resources', 'app', 'desktop', 'version.cjs')).APP_VERSION;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'equilibrio-installer-flow-'));
  fs.writeFileSync(path.join(profile, '.equilibrio-validation'), '');
  const userData = path.join(profile, 'Financas Pessoais');
  const expectedHash = crypto.createHash('sha256').update(fs.readFileSync(installer)).digest('hex');
  let running;
  try {
    running = await launch(previous, profile);
    const { application, page } = running;
    await application.evaluate(({ app, dialog, shell }, { bundle, profile, userData, expectedHash }) => {
      const fs = process.getBuiltinModule('node:fs');
      const path = process.getBuiltinModule('node:path');
      if (app.getPath('userData') !== userData) throw Error('Perfil de ensaio incorreto.');
      // Só o Windows é simulado: seleção do pacote, UAC e execução do instalador.
      const probe = path.join(path.dirname(app.getPath('exe')), 'Uninstall Equilibrio.exe');
      const exists = fs.existsSync;
      fs.existsSync = file => file === probe || exists(file);
      let confirmation = false;
      let allowLaunch = false;
      shell.openPath = async file => {
        if (path.dirname(file) !== userData) throw Error('Instalador de teste fora do perfil.');
        const hash = process.getBuiltinModule('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        if (hash !== expectedHash) throw Error('Instalador preparado divergente.');
        if (!allowLaunch) return 'Cancelled';
        fs.writeFileSync(path.join(profile, 'installer-opened'), path.basename(file));
        return '';
      };
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [bundle] });
      dialog.showMessageBox = async () => ({ response: confirmation ? 0 : 1 });
      globalThis.allowInstallerConfirmation = value => { confirmation = value; };
      globalThis.allowInstallerLaunch = value => { allowLaunch = value; };
    }, { bundle, profile, userData, expectedHash });
    await page.evaluate(({ accountId, movementId }) => {
      const ok = commit(() => {
        data.accounts.push({ id: accountId, name: 'Conta do ensaio de atualização', type: 'Banco', balance: 300 });
        F.add(data, { id: movementId, account: 'Conta do ensaio de atualização', type: 'expense', date: F.today(), amount: 12.34, category: 'Casa', description: 'Movimento do ensaio de atualização' });
      });
      if (!ok) throw Error('Não foi possível guardar os dados de ensaio.');
    }, { accountId, movementId });
    const button = page.locator('#desktopUpdateButton');
    assert.equal(await page.locator('#settingsInstalledVersion').textContent(), fromVersion);

    await button.click();
    await page.waitForFunction(() => document.querySelector('#desktopUpdateButton').disabled === false);
    assert.equal(await page.evaluate(() => financasDesktop.getUpdateStatus()), null);
    assert.equal(fs.readdirSync(userData).some(name => name.endsWith('.exe')), false);

    await application.evaluate(() => globalThis.allowInstallerConfirmation(true));
    await button.click();
    await page.locator('#notice').getByText(/O instalador não abriu/).waitFor();
    assert.equal((await page.evaluate(() => financasDesktop.getUpdateStatus())).state, 'failed-before-install');
    assert.equal(fs.readdirSync(userData).some(name => name.endsWith('.exe')), false);

    await application.evaluate(() => globalThis.allowInstallerLaunch(true));
    const closed = application.waitForEvent('close');
    await button.click();
    await closed;
    running = null;
    const receipt = JSON.parse(fs.readFileSync(path.join(userData, 'update-status.json')));
    assert.equal(receipt.state, 'installer-opened');
    assert.equal(receipt.toVersion, toVersion);
    assert.equal(fs.readFileSync(path.join(profile, 'installer-opened'), 'utf8'), receipt.installer);
    const backups = path.join(userData, 'safety-backups', 'pre-update');
    const backup = fs.readdirSync(backups).filter(name => name.endsWith('.json')).at(-1);
    assert(backup, 'Cópia anterior à atualização em falta.');
    assert(fs.readFileSync(path.join(backups, backup), 'utf8').includes(movementId));

    running = await launch(next, profile);
    const updated = running.page;
    assert.equal(await updated.locator('#settingsInstalledVersion').textContent(), toVersion);
    await updated.locator('#desktopUpdateStatus').getByText(`Última atualização concluída: ${fromVersion} → ${toVersion}.`).waitFor();
    assert.equal(await updated.evaluate(id => data.transactions.find(transaction => transaction.id === id)?.amount, movementId), 12.34);
    assert.equal(fs.existsSync(path.join(userData, receipt.installer)), false);
    console.log(`${fromVersion} → ${toVersion}: cancelamento, verificação, cópia, fecho, reabertura e movimento preservado no perfil de ensaio.`);
  } finally {
    await running?.application.evaluate(({ app }) => app.exit(0)).catch(() => {});
    if (path.dirname(profile) === os.tmpdir() && path.basename(profile).startsWith('equilibrio-installer-flow-')) {
      await fs.promises.rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 180 });
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
