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
    await page.clock.setFixedTime(new Date('2026-12-07T12:00:00Z'));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      data = F.empty();
      data.presentation = { theme: 'dark', density: 'comfortable', hiddenMetrics: [] };
      data.accounts = [{ id: 'bank', name: 'Conta de ensaio', type: 'Banco', balance: 1000 }];
      F.migrateLedgerCore(data);
      const storeA = CasaFinance.saveStore(data, { name: 'Continente' });
      const storeB = CasaFinance.saveStore(data, { name: 'Pingo Doce' });
      const rice = CasaFinance.saveProduct(data, { name: 'Arroz basmati', unit: 'kg' });
      const water = CasaFinance.saveProduct(data, { name: 'Água com gás', unit: 'L' });
      const oil = CasaFinance.saveProduct(data, { name: 'Azeite', unit: 'L' });
      CasaFinance.setOffer(data, rice, storeA, { price: 2.45, packageQty: 1, date: F.today() });
      CasaFinance.setOffer(data, rice, storeB, { price: 1.95, packageQty: 1, date: F.today() });
      CasaFinance.setOffer(data, water, storeA, { price: 1.39, packageQty: 1.5 });
      CasaFinance.setOffer(data, water, storeB, { price: 1.80, packageQty: 3, date: F.today() });
      CasaFinance.setOffer(data, oil, storeB, { price: 0, packageQty: 1, url: 'https://example.com/azeite' });
      CasaFinance.change(data, draft=>{ draft.casa.catalog.find(product=>product.id===water).offers[storeA].date='2026-08-03'; });
      CasaLife.lot(data, { catalogId: rice, qty: 2, location: 'Armário' });
      CasaLife.lot(data, { catalogId: water, qty: 2.5, location: 'Garagem' });
      CasaFinance.queueProduct(data, { catalogId: rice, storeId: storeB, requestedQty: 1 });
      const recipe = CasaLife.saveRecipe(data, { name: 'Arroz de legumes', servings: 2, ingredients: [{ catalogId: rice, qty: .2 }] });
      CasaLife.plan(data, { date: F.today(), meal: 'lunch', recipeId: recipe, servings: 2 });
      PracticalFinance.saveEquipment(data, { name: 'Máquina de lavar', date: '2026-12-21', cost: 50, purchaseDate: '2024-12-18', warranty: '2026-12-18' });
      const oven = PracticalFinance.saveEquipment(data, { name: 'Forno', purchaseDate: '2026-04-04', warranty: '2029-04-04' });
      DossiersFinance.saveRoutine(data,{title:'Limpar filtro',area:'Lavandaria',nextDate:'2026-12-05',checklist:'Abrir a tampa\nLimpar o filtro'});
      DossiersFinance.saveRoutine(data,{title:'Limpar forno',area:'Cozinha',nextDate:'2026-12-10',equipmentId:oven.id});
      DossiersFinance.saveVehicle(data, { name: 'Utilitário', plate: '11-AA-22', fuelType: 'diesel', nextInspectionDate: '2026-12-15' });
      DossiersFinance.saveVehicle(data, { name: 'Carrinha de família', plate: '33-BB-44', fuelType: 'diesel', insuranceDate: '2027-01-19' });
      DossiersFinance.saveHousing(data, { name: 'Apartamento', kind: 'own', typology: 'T2', insuranceDate: '2026-12-18', imiDate: '2027-05-30', equipmentIds: [oven.id] });
      F.add(data, { id: 'food', date: F.today(), account: 'Conta de ensaio', type: 'expense', description: 'Continente', category: 'Alimentação / Mercearias', amount: 25 });
      F.add(data, { id: 'cleaning', date: F.today(), account: 'Conta de ensaio', type: 'expense', description: 'Pingo Doce', category: 'Casa / Limpeza', amount: 14.8 });
      render();
    });
    const snapshot = await page.evaluate(() => JSON.stringify(data));
    const go = route => page.evaluate(route => { navigate(route); window.scrollTo(0,0); }, route);
    const out = path.resolve(__dirname, '../validacao/casa-layout');
    await fs.mkdir(out, { recursive: true });
    const capture = name => page.screenshot({path:path.join(out,name+'.png')});

    await go('casaHome');
    const overview = page.locator('#casaHome .ch-priorities');
    assert.equal(await overview.evaluate(el => getComputedStyle(el).borderLeftWidth), '1px');
    await capture('compras-e-stock');

    await go('casaMeals');
    const meals = page.locator('#casaMeals');
    assert.match(await meals.locator('.cm-slot.is-planned').innerText(),/Arroz de legumes/);
    assert.equal(await meals.locator('.cm-agenda .cm-slot').count(),6);
    await meals.getByRole('button',{name:'Semana',exact:true}).click();
    assert.equal(await meals.locator('.cm-agenda .cm-day').count(),7);
    assert.equal(await meals.locator('.cm-agenda .cm-slot').count(),14);
    await capture('refeicoes');

    await go('casaEquipment');
    const equipment = page.locator('#casaEquipment');
    await equipment.locator('[data-eq-filter=soon]').click();
    assert.equal(await equipment.locator('.equipment-register button').count(),1);
    assert.match(await equipment.locator('.equipment-register button').innerText(),/Máquina de lavar/);
    await capture('equipamentos');
    assert.ok(await equipment.locator('#equipmentCostSummary').evaluate(el=>el.getBoundingClientRect().height<110));
    await equipment.getByRole('button',{name:'Rotinas domésticas',exact:true}).click();
    const routines=equipment.locator('#practicalRoutinesSection');
    await routines.locator('[data-routine-filter=late]').click();
    assert.match(await routines.locator('[data-routine-register]').innerText(),/Limpar filtro/);
    assert.equal(await routines.locator('.routine-card:visible').count(),1);
    assert.ok(await routines.locator('.routine-card:visible').evaluate(el=>el.clientWidth>=el.parentElement.clientWidth-2));
    await routines.locator('[data-routine-filter=all]').click();
    await routines.locator('[data-routine-query]').fill('Cozinha');
    assert.match(await routines.locator('.routine-card:visible').innerText(),/Limpar forno/);
    await routines.locator('[data-routine-query]').fill('');
    await routines.screenshot({path:path.join(out,'rotinas.png')});

    await go('casaVehicles');
    const vehicles = page.locator('#casaVehicles');
    await vehicles.locator('.house-register-choice').filter({hasText:'Carrinha de família'}).click();
    await vehicles.getByRole('button',{name:'Prazos',exact:true}).click();
    assert.match(await vehicles.locator('.is-dates').innerText(),/Seguro[\s\S]*19/);
    await capture('veiculos');
    await go('casaHousing');
    const housing = page.locator('#casaHousing');
    await housing.getByRole('button',{name:'Equipamentos e despesas'}).click();
    assert.equal(await housing.getByText('Forno',{exact:true}).isVisible(),true);
    await housing.getByRole('button',{name:'Visão geral',exact:true}).click();
    await capture('habitacao');

    await go('casaProducts');
    const catalog = page.locator('#casaProducts');
    assert.equal(await catalog.getAttribute('data-catalog-layout'),'cards');
    await catalog.getByRole('button',{name:'Lista',exact:true}).click();
    assert.equal(await catalog.locator('.catalog-list-heading').isVisible(),true);
    await catalog.getByRole('button',{name:'Cartões',exact:true}).click();
    await capture('produtos');

    await go('casaStores');
    const stores = page.locator('#casaStores');
    await stores.locator('#casaStoreFilter').selectOption('review');
    assert.equal(await stores.locator('.cat-store').count(),2);
    await stores.locator('#casaStoreOrder').selectOption('wins');
    assert.match(await stores.locator('.cat-store').first().innerText(),/Pingo Doce/);
    await capture('lojas');

    await go('casaPrices');
    const prices = page.locator('#casaPrices');
    await prices.getByRole('row').filter({hasText:'Água com gás'}).getByRole('button',{name:'Comparar lojas'}).click();
    assert.match(await prices.locator('.price-best-summary').innerText(),/0,60\s*€\s*\/\s*L.*Pingo Doce/s);
    await capture('precos');

    await go('casaStock');
    const pantry = page.locator('#casaStock');
    await pantry.getByRole('button',{name:'Armário',exact:true}).click();
    assert.equal(await pantry.locator('[data-pantry-product]').count(),1);
    await pantry.getByRole('button',{name:'Todos os locais',exact:true}).click();
    await capture('despensa');

    await go('casaAnalytics');
    const analytics = page.locator('#casaAnalytics');
    assert.match(await analytics.locator('.ca-summary').innerText(),/39,80\s*€/);
    await analytics.getByRole('button',{name:'Mês anterior',exact:true}).click();
    await analytics.getByRole('button',{name:'Mês atual',exact:true}).click();
    assert.equal(await analytics.locator('#casaMonth').inputValue(),'2026-12');
    await capture('analises');

    await page.setViewportSize({width:390,height:844});
    for (const route of ['casaHome','casaMeals','casaEquipment','casaVehicles','casaHousing','casaProducts','casaStores','casaPrices','casaStock','casaAnalytics']) {
      await go(route);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+2), `Deslocamento horizontal em ${route}`);
    }
    assert.equal(await page.evaluate(() => JSON.stringify(data)),snapshot);
    assert.deepEqual(errors,[]);
    console.log('Casa: dez vistas, comandos de seleção e de comparação, layout estreito e dados preservados.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
}

main().catch(error=>{console.error(error.stack);process.exitCode=1;});
