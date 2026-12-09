'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, browserLaunchOptions } = require('./_browser.cjs');
const { createServer } = require('../serve.cjs');

(async () => {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const output = path.join(__dirname, '../validacao/pedir-fatura-e-consumos');
    fs.mkdirSync(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1756, height: 900 }, timezoneId: 'Europe/Lisbon' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      data = F.empty();
      data.accounts = [{ id: 'bank', name: 'Banco de teste', type: 'Banco', balance: 500 }];
      data.presentation = { theme: 'dark', density: 'comfortable', hiddenMetrics: [] };
      F.migrateLedgerCore(data);
      const commitment = { date: F.today(), account: 'Banco de teste', amount: 25, category: 'Casa' };
      data.pendingPayments = [
        { ...commitment, id: 'utility', description: 'Conta da água', type: 'expense' },
        { ...commitment, id: 'part', description: 'Manutenção da casa', type: 'expense' },
        { ...commitment, id: 'income', description: 'Receita agendada', type: 'income' },
      ];
      data.recurring = [{ ...commitment, id: 'service', description: 'Internet', type: 'expense', frequency: 'monthly', active: true, day: 2, start: F.today() }];
      data.debts = [{ id: 'credit', name: 'Crédito de teste', account: 'Banco de teste', balance: 60, payment: 20, dueDay: 2, rate: 0 }];
      month = F.today().slice(0, 7);
      render();
    });

    await page.locator('#topPrimaryNavigation [data-area=Casa]').hover();
    await page.locator('#topHousePages').getByRole('button', { name: 'Consumos', exact: true }).click();
    await page.getByRole('heading', { name: 'Consumos', exact: true }).waitFor();
    assert.equal(await page.locator('#mainContent > .area-tabs').isVisible(), false);
    assert.equal(await page.locator('#mainContent > .area-subtabs').isVisible(), false);
    const gap = await page.evaluate(() => document.querySelector('#casaConsumos').getBoundingClientRect().top - document.querySelector('#appTopbar').getBoundingClientRect().bottom);
    assert.ok(gap >= 0 && gap < 55, 'Consumos deve começar junto à barra principal. Distância: ' + gap);
    await page.screenshot({ path: path.join(output, '01-consumos.png'), clip: { x: 0, y: 0, width: 1756, height: 275 } });

    await page.locator('#topPrimaryNavigation [data-area=Movimentos]').click();
    await page.locator('#addTransaction2').click();
    const modal = page.locator('#modal');
    const request = modal.getByRole('checkbox', { name: 'Pedir fatura', exact: true });
    const save = modal.getByRole('button', { name: 'Guardar', exact: true });
    assert.equal(await request.isChecked(), false);
    await request.check();
    await modal.locator('[data-movement-type=income]').click();
    assert.equal(await request.isVisible(), false);
    await modal.locator('[data-movement-type=expense]').click();
    assert.equal(await request.isChecked(), true);
    await modal.locator('[name=description]').fill('Compra de teste');
    await modal.locator('[name=amount]').fill('18.00');
    await modal.screenshot({ path: path.join(output, '02-novo-movimento.png') });
    await save.click();
    await modal.waitFor({ state: 'hidden' });
    const movement = await page.evaluate(() => data.transactions.find(row => row.description === 'Compra de teste'));
    assert.equal(movement.receiptRequired, true);
    assert.equal(await page.evaluate(id => F.missingReceipt(data.transactions.find(row => row.id === id)), movement.id), true);

    await page.evaluate(id => transactionForm(id), movement.id);
    assert.equal(await request.isChecked(), true);
    await request.uncheck();
    await save.click();
    await modal.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(id => F.missingReceipt(data.transactions.find(row => row.id === id)), movement.id), false);

    await page.locator('#topPrimaryNavigation [data-area=Planeamento]').hover();
    await page.locator('#topPlanningPages').getByRole('button', { name: 'Agenda', exact: true }).click();
    await page.locator('#planner [data-agenda-layout=list]').click();
    const agenda = page.locator('#planner .ex-agenda-list');
    const action = async (name, id) => {
      const selector = `[data-action="${name}"][data-id="${id}"]`;
      await agenda.locator('.agenda31-menu').filter({ has: page.locator(selector) }).locator('summary').click();
      await page.locator(`.agenda31-menu-portal ${selector}`).click();
    };
    await action('settle-pending', 'utility');
    await request.check();
    await modal.screenshot({ path: path.join(output, '03-registar-pela-agenda.png') });
    await save.click();
    await modal.waitFor({ state: 'hidden' });
    await action('settle-recurring', 'service~2026-12-02');
    await request.check();
    await save.click();
    await modal.waitFor({ state: 'hidden' });
    await action('partial-payment', 'part');
    await modal.locator('[name=amount]').fill('10');
    await request.check();
    await save.click();
    await modal.waitFor({ state: 'hidden' });
    await action('settle-pending', 'income');
    assert.equal(await request.isVisible(), false);
    await save.click();
    await modal.waitFor({ state: 'hidden' });
    await action('pay-debt', 'credit');
    await request.check();
    await save.click();
    await modal.waitFor({ state: 'hidden' });

    await page.locator('#topPrimaryNavigation [data-area=Dados]').hover();
    await page.locator('#topDataPages').getByRole('button', { name: 'Comprovativos', exact: true }).click();
    await page.locator('[data-doc-tab=missing]').click();
    const documents = page.locator('#documentsHub');
    for (const description of ['Conta da água', 'Internet', 'Manutenção da casa', 'Crédito de teste']) {
      assert.match(await documents.innerText(), new RegExp(description));
    }
    assert.doesNotMatch(await documents.innerText(), /Compra de teste|Receita agendada/);
    assert.equal(await page.evaluate(() => find('pendingPayments', 'part').amount), 15);
    assert.deepEqual(errors, []);
    console.log('Consumos sem barra residual; Pedir fatura ao criar, editar e liquidar despesas na Agenda: OK.');
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
