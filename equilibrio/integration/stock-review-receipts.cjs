'use strict';
const assert = require('node:assert/strict');
const { chromium, browserLaunchOptions } = require('./_browser.cjs');
const { createServer } = require('../serve.cjs');

(async () => {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const pdfPage = await browser.newPage();
    await pdfPage.setContent('<p>MERCEARIA DO BAIRRO</p><p>ARROZ 500 g 1,20</p><p>LEITE 1 L 2,15</p><p>TOTAL 3,35</p>');
    const pdf = await pdfPage.pdf();
    await pdfPage.close();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(base64 => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      const ledger = Finance.empty();
      ledger.accounts = [
        {id:'bank', name:'Conta à ordem', type:'Banco', balance:250},
        {id:'saving', name:'Poupança', type:'Banco', balance:2000},
      ];
      Finance.migrateLedgerCore(ledger);
      const catalogId=CasaFinance.saveProduct(ledger,{name:'Arroz',unit:'kg'});
      const lot=CasaLife.lot(ledger,{catalogId,qty:3,location:'Despensa'});
      ledger.casa.stock.find(row=>row.id===lot).expiry='2020-01-01';
      CasaFinance.saveStore(ledger,{name:'Mercearia do Bairro'});
      const today=Finance.today(), receiptDate=FinancePlus.dayAdd(today,-2);
      Finance.add(ledger,{id:'receipt',type:'expense',account:'Conta à ordem',category:'Alimentação',date:receiptDate,
        amount:3.35,description:'Compra',beneficiary:'Mercearia do Bairro',
        attachment:{name:'talao.pdf',type:'application/pdf',data:'data:application/pdf;base64,'+base64}});
      ledger.pendingPayments=[{id:'scheduled',description:'Pagamento da conta',type:'expense',date:FinancePlus.dayAdd(today,5),
        account:'Conta à ordem',amount:90,category:'Casa'}];
      data=ledger;
      month=dashboardMonthOffset(today.slice(0,7),-1);
      render();
      navigate('weeklyHub');
    }, pdf.toString('base64'));

    const openReview=async route=>{
      await page.locator('#topPrimaryNavigation [data-area="Resumo"]').hover();
      await page.locator('#topSummaryPages [data-top-destination="'+route+'"]').click();
    };
    await openReview('reviewMonthHub');
    const conclusion=page.locator('.monthly-note');
    await conclusion.getByLabel('Conclusões').fill('Controlar as compras');
    await conclusion.getByLabel('Próximos passos').fill('Rever as subscrições.');
    await conclusion.getByRole('button',{name:'Guardar conclusões'}).click();
    await page.locator('#weeklyHub .u-split-period').getByRole('button',{name:'Mês seguinte'}).click();
    const followUp=page.locator('.review-follow-up');
    assert.match(await followUp.innerText(),/Rever as subscrições/);
    await followUp.getByRole('button',{name:'Marcar como tratado'}).click();
    assert.equal(await followUp.getByRole('button',{name:'Marcar por tratar'}).getAttribute('aria-pressed'),'true');
    await openReview('weeklyHub');
    assert.equal(await followUp.isVisible(),true);
    await followUp.getByRole('button',{name:'Marcar por tratar'}).click();
    assert.equal(await followUp.getByRole('button',{name:'Marcar como tratado'}).getAttribute('aria-pressed'),'false');

    await page.evaluate(()=>navigate('casaStock'));
    const stock=page.locator('#casaStock');
    assert.match(await stock.innerText(),/Arroz/);
    assert.doesNotMatch(await stock.innerText(),/Validade|Expirados|A vencer/);
    assert.equal(await page.evaluate(()=>CasaLife.available(CasaFinance.state(data),data.casa.catalog[0].id)),3);
    await stock.getByRole('button',{name:'Adicionar stock'}).click();
    assert.equal(await page.locator('[name=lotExpiry]').count(),0);
    await page.locator('#modal [data-modal-cancel]').click();

    await page.evaluate(()=>navigate('decisionsHub'));
    await page.locator('#simAccount').selectOption('bank');
    await page.locator('#simAmount').fill('100');
    await page.locator('#simAccountMargin').fill('100');
    const decision=await page.evaluate(()=>FinancePlus.dayAdd(Finance.today(),3));
    await page.locator('#simDecisionDate').fill(decision);
    const breach=await page.evaluate(()=>dateLabel(FinancePlus.dayAdd(Finance.today(),5)));
    await page.locator('.sim-account-impact').getByText(breach,{exact:true}).waitFor();
    assert.match(await page.locator('.sim-account-impact').innerText(),/Conta à ordem[\s\S]*56,65\s*€/);
    await page.locator('#simAccount').selectOption('saving');
    await page.locator('.sim-account-impact').getByText(/Poupança/).waitFor();
    assert.match(await page.locator('.sim-account-impact').innerText(),/mantém-se/);

    await page.evaluate(()=>navigate('documentsHub'));
    const pdfPreview = page.locator('.document-preview canvas');
    await pdfPreview.waitFor({state:'visible'});
    assert.ok(await pdfPreview.evaluate(canvas => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i=0;i<pixels.length;i+=4) if (pixels[i]<100 && pixels[i+3]===255) return true;
      return false;
    }), 'O PDF deve mostrar o conteúdo da primeira página.');
    const before=await page.evaluate(()=>JSON.stringify([data.transactions,data.accounts,data.casa.stock,data.casa.purchases]));
    await page.getByRole('button',{name:'Propor preços para a Casa'}).click();
    await page.getByRole('heading',{name:'Rever preços do talão'}).waitFor({timeout:30000});
    assert.equal(await page.locator('[data-receipt-price]').count(),3);
    assert.equal(await page.locator('[name=receiptQuantity0]').inputValue(),'0.5');
    assert.equal(await page.locator('[name=receiptPrice0]').inputValue(),'1.2');
    assert.equal(await page.locator('[name=receiptQuantity1]').inputValue(),'1');
    await page.locator('[name=receiptPriceSelected][value="0"]').check();
    await page.locator('[name=receiptPriceSelected][value="1"]').check();
    await page.getByRole('button',{name:'Guardar no histórico'}).click();
    await page.locator('#notice').getByText('Preços confirmados no histórico da Casa.',{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>data.casa.priceHistory.map(row=>[row.packageQty,row.price,row.source])),[[0.5,1.2,'Talão'],[1,2.15,'Talão']]);
    assert.equal(await page.evaluate(()=>JSON.stringify([data.transactions,data.accounts,data.casa.stock,data.casa.purchases])),before);
    await page.locator('.top-primary-nav [data-area="Casa"]').hover();
    await page.locator('#topHousePages').getByRole('button',{name:'Preços',exact:true}).click();
    const prices=page.locator('#casaPrices');
    await prices.getByRole('button',{name:'Por produto'}).click();
    const rice=await page.evaluate(()=>data.casa.catalog.find(row=>row.name==='Arroz').id);
    await prices.locator('[name=priceProduct]').selectOption(rice);
    await prices.getByText('Histórico',{exact:true}).click();
    assert.match(await prices.getByRole('row').filter({hasText:'Talão'}).innerText(),/Mercearia do Bairro[\s\S]*0,5 kg[\s\S]*1,20\s*€/);
    assert.equal(await page.evaluate(()=>{
      const record=data.casa.priceHistory[0], product=data.casa.catalog.find(row=>row.id===record.catalogId);
      const before=JSON.stringify(data);
      try{
        CasaFinance.saveReceiptPrices(data,'receipt',{storeId:record.storeId,rows:[{catalogId:product.id,unit:product.unit,packageQty:record.packageQty,price:record.price}]});
      }catch(error){return /já constam/.test(error.message)&&JSON.stringify(data)===before;}
      return false;
    }),true);
    assert.deepEqual(errors,[]);
    console.log('Revisão, despensa, simulação por conta e leitura local de preços de um PDF verificadas.');
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
