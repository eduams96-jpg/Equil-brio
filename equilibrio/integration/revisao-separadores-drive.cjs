'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, browserLaunchOptions } = require('./_browser.cjs');
const { createServer } = require('../serve.cjs');

async function main() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch(browserLaunchOptions());
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
    await page.goto('http://127.0.0.1:' + server.address().port + '/#casaPurchases');
    await page.locator('#casaShopping.active').waitFor();
    await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      document.body.dataset.theme = 'dark';
      data = F.empty();
      data.accounts = [{ id: 'bank', name: 'Conta principal', type: 'Banco', balance: 1000 }];
      F.migrateLedgerCore(data);
      F.add(data, { id: 'expense', date: F.today(), account: 'Conta principal', type: 'expense', description: 'Mercearia', category: 'Alimentação', amount: 25 });
      FinancePlus.saveBudget(data, '', F.today().slice(0,7), {category:'Alimentação',limit:30});
      data.wealthHistory = [{ date: '2025-01-15', net: 700 }, { date: '2026-09-10', net: 900 }, { date: '2026-11-18', net: 965, cash: 965, investments: 0, assets: 0, debts: 0 }];
      const store = CasaFinance.saveStore(data, { name: 'Loja do bairro' });
      const product = CasaFinance.saveProduct(data, { name: 'Arroz', unit: 'kg' });
      CasaFinance.setOffer(data, product, store, { price: 2, packageQty: 1 });
      CasaFinance.queueProduct(data, { catalogId: product, storeId: store, requestedQty: 1 });
      CasaFinance.addPurchase(data, { store: 'Mercearia do Mercado', date: F.today(), items: [{ name: 'Fruta', total: 3 }] });
      const lot = CasaLife.lot(data, { catalogId: product, qty: 3, location: 'Despensa' });
      CasaLife.record(data, { lotId: lot, type: 'consume', qty: 1, note: 'Almoço' });
      CasaLife.record(data, { lotId: lot, type: 'adjust', qty: 3, note: 'Contagem' });
      GiftFinance.save(data, { person: 'Ana', title: 'Livro', occasion: 'Natal', year: 2026, status: 'idea' });
      GiftFinance.save(data, { person: 'Rui', title: 'Puzzle', occasion: 'Natal', year: 2026, status: 'idea' });
      for (const year of ['2025', '2026']) DossiersFinance.saveUtilityReading(data, {
        kind: 'monthly', utility: 'water', periodStart: year + '-11-01', periodEnd: year + '-11-30', reading: 4, billAmount: 12,
      });
      render();
      navigate('transactions');
    });
    const go = route => page.evaluate(route => navigate(route), route);
    const snapshot = await page.evaluate(() => JSON.stringify(data));
    const out = path.resolve(__dirname, '../validacao/revisao-separadores-drive');
    await fs.mkdir(out, { recursive: true });

    const table = page.locator('#transactionsTable');
    assert.equal(await table.getByText('Estado', { exact: true }).isVisible(), true);
    assert.equal(await table.getByText('Saldo', { exact: true }).isVisible(), true);
    assert.match(await table.locator('.movement-balance-cell').innerText(), /975/);
    assert.equal(await table.locator('.movement-balance-cell .is-in-credit').isVisible(), true);
    const inline = table.locator('.movement-extra-action[data-action="duplicate"]');
    assert.equal(await inline.isVisible(), true);
    await table.locator('details.movement-more summary').click();
    await page.locator('.movement-menu-portal').waitFor();
    assert.equal(await page.locator('.movement-menu-portal [data-action="duplicate"]').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.screenshot({ path: path.join(out, 'movimentos.png') });
    await page.setViewportSize({ width: 390, height: 880 });
    assert.equal(await inline.isVisible(), false);
    await table.locator('details.movement-more summary').click();
    await page.locator('.movement-menu-portal [data-action="duplicate"]').waitFor();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1440, height: 900 });

    assert.equal(await page.evaluate(()=>DossiersFinance.notices(data,{area:'budgets'}).rows.length),1);
    const bell=page.locator('#topNoticesBtn');
    assert.ok(Number(await bell.getAttribute('data-active-count'))>0);
    await bell.click();
    await page.locator('#noticeAreaFilter').selectOption('budgets');
    assert.match(await page.locator('#noticesListPanel').innerText(), /Perto do limite/);
    await page.getByRole('button',{name:'Ver movimentos',exact:true}).click();
    assert.match(await page.locator('#reportDeskDrill').innerText(), /Mercearia/);
    await page.keyboard.press('Escape');

    await go('reports');
    await page.locator('[data-report-mode="accounts"]').click();
    await page.locator('[data-report-account-help]').click();
    assert.equal(await page.locator('#modal .r-account-explanation').isVisible(),true);
    await page.keyboard.press('Escape');

    await go('planner');
    const months = page.locator('#agendaMonthPicker');
    await months.fill('2026-10');
    assert.equal(await months.inputValue(), '2026-10');
    await page.locator('[data-agenda-step="1"]').click();
    assert.equal(await months.inputValue(), '2026-11');

    await go('wealth');
    const history = page.locator('#wealthHistoryOutput');
    const saved=history.locator('.wealth-history-table');
    assert.equal(await saved.locator(':scope > summary small').textContent(),'3 registos');
    await saved.locator(':scope > summary').click();
    await saved.locator('.wealth-saved-record summary').first().click();
    assert.match(await saved.locator('.wealth-saved-record[open] dl').innerText(),/Liquidez[\s\S]*965,00/);
    await page.locator('[data-wealth-range="3m"]').click();
    assert.equal(await saved.locator(':scope > summary small').textContent(),'1 registo');
    await page.locator('.wealth-history-custom summary').click();
    await page.locator('[name="wealthFrom"]').fill('2026-09-01');
    await page.locator('[name="wealthTo"]').fill('2026-11-30');
    assert.equal(await saved.locator(':scope > summary small').textContent(),'2 registos');
    assert.match(await history.innerText(), /65,00/);
    await page.screenshot({ path: path.join(out, 'patrimonio.png') });

    await go('casaHome');
    const aDay = page.locator('[data-home-meals="2026-12-04"]');
    await aDay.click();
    assert.equal(await page.locator('#casaMeals .meal-day-controls input').inputValue(), '2026-12-04');
    await page.locator('[data-meal-day-step="1"]').click();
    assert.equal(await page.locator('#casaMeals .meal-day-controls input').inputValue(), '2026-12-05');

    await go('casaStock');
    await page.locator('.pantry-history summary').click();
    assert.match(await page.locator('.pantry-timeline').innerText(), /Almoço/);
    assert.match(await page.locator('.pantry-timeline').innerText(), /Contagem/);
    await page.locator('[name="pantryEventType"]').selectOption('adjust');
    assert.match(await page.locator('.pantry-timeline').innerText(), /Contagem/);
    assert.doesNotMatch(await page.locator('.pantry-timeline').innerText(), /Almoço/);
    await page.screenshot({ path: path.join(out, 'despensa.png') });

    await go('casaPurchases');
    assert.equal(await page.locator('#casaPurchases').count(), 0);
    const row = page.locator('#casaShopping [data-shop-row]').first();
    for (const name of ['Quantidade', 'Mudar loja', 'Remover']) {
      assert.equal(await row.getByRole('button', { name }).isVisible(), true);
    }
    await page.screenshot({ path: path.join(out, 'lista-de-compras.png') });
    await page.locator('#inlineGlobalQuery').fill('Mercearia do Mercado');
    await page.locator('#inlineGlobalResults .search-result', { hasText: 'Compra Casa' }).click();
    assert.match(await page.locator('#modal').innerText(), /Fruta/);
    await page.keyboard.press('Escape');

    await go('casaGifts');
    const gifts = page.locator('.gift-record');
    assert.equal(await gifts.count(), 2);
    await gifts.last().click();
    assert.equal(await gifts.last().getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('ArrowUp');
    assert.equal(await gifts.first().getAttribute('aria-pressed'), 'true');

    await go('casaConsumos');
    await page.locator('[data-utility-view="history"]').click();
    await page.locator('#utilityHistoryYear').selectOption('2025');
    assert.match(await page.locator('[data-utility-service="water"]').innerText(), /2025/);
    assert.doesNotMatch(await page.locator('[data-utility-service="water"]').innerText(), /2026/);
    await go('casaAnalytics');
    const monthValue=await page.locator('#casaMonth').inputValue();
    await page.locator('[data-casa-month-step="-1"]').click();
    assert.notEqual(await page.locator('#casaMonth').inputValue(),monthValue);
    assert.equal(await page.evaluate(() => JSON.stringify(data)), snapshot);
    assert.deepEqual(errors, []);
    console.log('Movimentos, Agenda, evolução do Património, stock, compras, prendas e consumos verificados.');
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error.stack); process.exitCode = 1; });
