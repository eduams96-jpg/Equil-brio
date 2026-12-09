'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, browserLaunchOptions } = require('./_browser.cjs');
const { createServer } = require('../serve.cjs');

async function main() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const output = path.join(__dirname, '../validacao/catalogo-embalagens');
    fs.mkdirSync(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      data = F.empty();
      data.presentation = { theme: 'dark', density: 'comfortable', hiddenMetrics: [] };
      CasaFinance.saveProduct(data, { name: 'Arroz integral', unit: 'kg' });
      const store = CasaFinance.saveStore(data, { name: 'Loja A' });
      const milk = CasaFinance.saveProduct(data, { name: 'Leite meio-gordo', unit: 'L' });
      CasaFinance.setOffer(data, milk, store, { packageQty: 1, price: .89 });
      const counted = CasaFinance.saveProduct(data, { name: 'Água Castelo', unit: 'un' });
      CasaFinance.setOffer(data, counted, store, { packageQty: 1, price: 1.39 });
      render();
    });
    await page.locator('#topPrimaryNavigation [data-area=Casa]').hover();
    await page.locator('#topHousePages').getByRole('button', { name: 'Produtos', exact: true }).click();
    const catalog = page.locator('#casaProducts');
    await catalog.locator('.catalog-page-head').getByRole('button', { name: '+ Novo produto', exact: true }).click();
    const modal = page.locator('#modal');
    await modal.getByLabel('Nome', { exact: true }).fill('Água das Pedras');
    await modal.getByLabel('Unidade de stock').selectOption('L');
    const offers = modal.locator('[data-catalog-offer]');
    const fillOffer = async (index, store, count, content, price) => {
      const row = offers.nth(index);
      await row.getByLabel('Loja', { exact: true }).fill(store);
      await row.getByLabel('N.º de unidades').fill(count);
      await row.getByLabel('Conteúdo por unidade').fill(content);
      await row.getByLabel('Preço da embalagem (€)').fill(price);
    };
    await fillOffer(0, 'Loja A', '6', '0.25 L', '1.39');
    await modal.getByRole('button', { name: 'Adicionar supermercado' }).click();
    await fillOffer(1, 'Loja B', '6', '0,5 L', '1.80');
    await offers.nth(1).getByLabel('Link na loja').fill('https://example.com/agua-500');
    assert.match(await offers.nth(0).locator('output').innerText(), /1,5 L.*0,93\s*€\s*\/\s*L/s);
    assert.match(await offers.nth(1).locator('output').innerText(), /3 L.*0,60\s*€\s*\/\s*L.*Melhor preço/s);
    const submit = modal.getByRole('button', { name: 'Guardar', exact: true });
    await submit.click();
    await modal.waitFor({ state: 'hidden' });
    const water = catalog.getByRole('article').filter({ hasText: 'Água das Pedras' });
    assert.match(await water.locator('.catalog-row-price').innerText(), /0,60\s*€.*Loja B/s);
    await water.getByRole('button', { name: 'Abrir ficha de Água das Pedras' }).click();
    assert.match(await page.locator('#catalogProductPreview .is-best').innerText(), /Loja B.*0,60\s*€/s);
    await catalog.screenshot({path:path.join(output,'01-produtos.png')});
    await page.locator('#catalogProductPreview').getByRole('button', { name: 'Ver ficha completa' }).click();
    const best = modal.locator('.catalog-comparison-row.is-best');
    assert.match(await best.innerText(), /Loja B.*6 × 0,5 L.*1,80\s*€.*0,60\s*€\s*\/\s*L/s);
    await modal.screenshot({path:path.join(output,'02-comparacao.png')});
    await modal.getByRole('button', { name: 'Editar produto', exact: true }).click();
    assert.equal(await offers.nth(0).getByLabel('N.º de unidades').inputValue(), '6');
    assert.equal(await offers.nth(0).getByLabel('Conteúdo por unidade').inputValue(), '0,25 L');
    assert.equal(await offers.nth(1).getByLabel('Conteúdo por unidade').inputValue(), '0,5 L');
    await modal.screenshot({path:path.join(output,'03-editar-produto.png')});
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await modal.evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth + 2));
    await modal.getByRole('button', { name: 'Cancelar', exact: true }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    await water.getByRole('button', { name: 'Abrir ficha de Água das Pedras' }).click();
    await modal.getByRole('button', { name: 'Editar preço em Loja B' }).click();
    assert.match(await modal.locator('[name=offerStore] option:checked').innerText(), /Loja B/);
    assert.equal(await modal.getByLabel('Link na loja').inputValue(), 'https://example.com/agua-500');
    assert.equal(await modal.getByLabel('N.º de unidades').inputValue(), '6');
    assert.equal(await modal.getByLabel('Conteúdo por unidade').inputValue(), '0,5 L');
    await modal.getByLabel('Conteúdo por unidade').fill('250 g');
    assert.match(await modal.locator('output').innerText(), /compatível/);
    await submit.click();
    assert.match(await modal.locator('#formError').innerText(), /compatível/);
    await modal.getByLabel('Conteúdo por unidade').fill('0,5 L');
    await modal.getByRole('button', { name: 'Cancelar', exact: true }).click();

    const counted = catalog.getByRole('article').filter({ hasText: 'Água Castelo' });
    await counted.getByRole('button', { name: 'Editar', exact: true }).click();
    assert.equal(await modal.getByLabel('Unidade de stock').inputValue(), 'un');
    await offers.nth(0).getByLabel('N.º de unidades').fill('6');
    await offers.nth(0).getByLabel('Conteúdo por unidade').fill('250 ml');
    assert.equal(await offers.nth(0).getByLabel('Quantidade a acrescentar ao stock').inputValue(), '1');
    await modal.getByRole('button', { name: 'Adicionar supermercado' }).click();
    await fillOffer(1, 'Loja B', '6', '500 ml', '1.80');
    await offers.nth(1).getByLabel('Quantidade a acrescentar ao stock').fill('1');
    assert.match(await offers.nth(1).locator('output').innerText(), /3 L.*1 un no stock.*0,60\s*€\s*\/\s*L/s);
    await submit.click();
    await modal.waitFor({ state: 'hidden' });
    assert.match(await counted.locator('.catalog-row-price').innerText(), /0,60\s*€.*Loja B/s);
    const saved = await page.evaluate(() => {
      const product = data.casa.catalog.find(p => p.name === 'Água Castelo');
      return [product.unit, ...Object.values(product.offers).map(o => o.packageQty)];
    });
    assert.deepEqual(saved, ['un', 1, 1]);

    await page.setViewportSize({width:1440,height:960});
    await page.locator('#topPrimaryNavigation [data-area=Casa]').hover();
    await page.locator('#topHousePages').getByRole('button',{name:'Preços',exact:true}).click();
    const priceView=page.locator('#casaPrices');
    const countedRow=priceView.getByRole('row').filter({hasText:'Água Castelo'});
    await priceView.locator('#priceTableSearch').fill('Água');
    assert.match(await countedRow.locator('.is-best').innerText(),/6 × 500 ml.*0,60\s*€\s*\/\s*L/s);
    const storeA=countedRow.getByRole('spinbutton',{name:/Loja A/});
    await storeA.fill('0.60');
    assert.match(await countedRow.locator('.is-best').innerText(),/6 × 250 ml.*0,40\s*€\s*\/\s*L/s);
    await storeA.fill('1.39');
    assert.match(await countedRow.locator('.is-best').innerText(),/0,60\s*€\s*\/\s*L/s);
    await priceView.screenshot({path:path.join(output,'04-tabela-precos.png')});
    await countedRow.getByRole('button',{name:'Comparar lojas',exact:true}).click();
    assert.equal(await priceView.getByRole('combobox',{name:'Produto',exact:true}).locator('option:checked').textContent(),'Água Castelo');
    assert.match(await priceView.locator('.casa-price-card.is-best').innerText(),/Loja B.*0,60\s*€\s*\/\s*L/s);
    await priceView.getByRole('button',{name:'Comparar com histórico',exact:true}).click();
    await modal.getByRole('combobox',{name:'Produto',exact:true}).selectOption({label:'Água Castelo'});
    assert.match(await modal.locator('#priceEvidenceRows p').first().innerText(),/Loja B.*0,60\s*€\s*\/\s*L/s);
    await modal.locator('#modalContent').getByRole('button',{name:'Fechar',exact:true}).click();
    await page.evaluate(()=>navigate('casaStores'));
    const storeCards=page.locator('#casaStoreGrid .cat-store');
    for(const [name,wins] of [['Loja A',1],['Loja B',2]]){
      const card=storeCards.filter({has:page.getByRole('heading',{name,exact:true})});
      const cheaperCount=card.locator('dl div').filter({hasText:'Melhor preço'}).locator('dd');
      assert.equal(await cheaperCount.isVisible(),true);
      assert.equal(await cheaperCount.innerText(),String(wins));
    }
    await page.evaluate(()=>navigate('casaAnalytics'));
    await page.locator('[data-home-analysis=prices]').click();
    const analytics=page.locator('[data-home-analysis-panel=prices] .ca-price').filter({hasText:'Água Castelo'});
    assert.match(await analytics.filter({hasText:'Melhor:'}).innerText(),/Melhor: Loja B \(0,60\s*€\/L\).*Mais caro: Loja A \(0,93\s*€\/L\)/s);
    await page.evaluate(()=>navigate('casaProducts'));

    await page.evaluate(() => {
      CasaFinance.change(data, draft => {
        for (let index = 0; index < 120; index++) {
          draft.casa.catalog.push({id:'extra-'+index,name:'Produto adicional '+String(index).padStart(3,'0'),unit:'un',category:'',archived:false,offers:{}});
        }
      });
      render();
    });
    assert.equal(await catalog.locator('.catalog-list-row').count(), 48);
    await catalog.locator('#casaCatalogCardPages').getByRole('button', { name: 'Seguinte' }).click();
    assert.match(await catalog.locator('#casaCatalogCardPages').innerText(), /Página 2 de 3/);
    await catalog.getByRole('searchbox').fill('Produto adicional 119');
    assert.equal(await catalog.locator('.catalog-list-row').count(), 1);
    assert.match(await catalog.locator('.catalog-list-row').innerText(), /Produto adicional 119/);
    assert.deepEqual(errors, []);
    console.log('Catálogo: edição de multipacks, comparação por litro, dados guardados e ecrã estreito verificados.');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(error => { console.error(error.stack); process.exitCode = 1; });
