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
    const output = path.join(__dirname, '../validacao/precos-e-calendario');
    fs.mkdirSync(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Lisbon' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-03T11:30:00Z'));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      data=F.empty();
      const link='https://www.continente.pt/produto/agua-com-gas-pedras-salgadas-8777812.html';
      CasaFinance.saveProductOffers(data,{name:'Água Pedras Salgadas',unit:'L'},[{storeName:'Continente',packageQty:1.98,packageSpec:'6 × 33 cl',price:2.99,url:link}]);
      data.casa.catalog[0].offers[data.casa.stores[0].id].date='2026-06-10';
      const status={configured:false,connected:false,calendarReady:false};
      window.calendarSends=[];
      window.priceReads=0;
      window.financasDesktop={
        consultContinentePrice:async url=>{
          if(url!==link)throw Error('Link inesperado');
          window.priceReads++;
          return {url,name:'Água com Gás Pedras Salgadas',packaging:'6 x 33 cl',price:2.99,recommended:3.69,deposit:.60,observedOn:F.today()};
        },
        calendarStatus:async()=>({...status}),
        configureCalendar:async()=>({...status,configured:status.configured=true}),
        connectCalendar:async()=>({...status,connected:status.connected=true}),
        disconnectCalendar:async()=>({...status,connected:status.connected=false,revoked:true}),
        syncCalendar:async payload=>{
          window.calendarSends.push(payload);
          return {created:payload.rows.length,updated:0,remaining:0};
        },
      };
      navigate('casaProducts');
    });
    const modal=page.locator('#modal');
    const product=page.locator('#casaCatalogCards article').filter({hasText:'Água Pedras Salgadas'});
    await page.getByRole('button',{name:'1 com preços antigos'}).click();
    await product.locator('.cat-more summary').click();
    await product.getByRole('button',{name:'Ver preços'}).click();
    assert.equal(await page.evaluate(()=>window.priceReads),0);
    await modal.getByRole('button',{name:'Consultar preço'}).click();
    const details=modal.locator('[data-price-inspection]');
    await details.getByRole('button',{name:'Usar este preço'}).waitFor();
    const shown=await details.innerText();
    for (const pattern of [/2,99\s*€/,/6 x 33 cl/,/PVPR: 3,69\s*€/,/Depósito reembolsável: 0,60\s*€/,/03\/12\/2026/]) assert.match(shown,pattern);
    await modal.screenshot({path:path.join(output,'01-consulta-continente.png')});
    await details.getByRole('button',{name:'Usar este preço'}).click();
    assert.equal(await page.evaluate(()=>Object.values(data.casa.catalog[0].offers)[0].date),'2026-06-10');
    await modal.getByRole('button',{name:'Guardar',exact:true}).click();
    await modal.waitFor({state:'hidden'});
    assert.deepEqual(await page.evaluate(()=>{
      const offer=Object.values(data.casa.catalog[0].offers)[0];
      return [offer.price,offer.packageQty,offer.date,data.casa.priceHistory.length];
    }),[2.99,1.98,'2026-12-03',1]);
    assert.equal(await page.locator('#casaCatalogCards article').count(),0);

    await page.evaluate(()=>{
      data.pendingPayments=[
        {id:'utility',description:'Conta da água 1 234,50 €',date:'2026-12-05',amount:1234.50,type:'expense',account:'Conta'},
        {id:'insurance',description:'Renovação do seguro',date:'2026-12-08',amount:456,type:'expense',account:'Conta'},
        {id:'old',description:'Aviso em atraso',date:'2026-12-01',amount:4,type:'expense',account:'Conta'},
      ];
      render();
    });
    await page.locator('#topNoticesBtn').click();
    await page.getByRole('button',{name:'Google Calendar',exact:true}).click();
    const send=modal.getByRole('button',{name:'Sincronizar selecionados'});
    assert.equal(await send.isDisabled(),true);
    await modal.getByRole('button',{name:'Importar credenciais JSON'}).click();
    await modal.getByRole('button',{name:'Ligar conta Google'}).click();
    await modal.getByRole('checkbox',{name:/Conta da água/}).check();
    assert.doesNotMatch(await modal.locator('#noticeCalendarForm').innerText(),/1 234|456|Aviso em atraso/);
    await modal.screenshot({path:path.join(output,'02-avisos-google-calendar.png')});
    assert.deepEqual(await page.evaluate(()=>window.calendarSends),[]);
    await send.click();
    await modal.waitFor({state:'hidden'});
    const [payload]=await page.evaluate(()=>window.calendarSends);
    assert.deepEqual(payload.rows,[{id:'pending:utility',title:'Conta da água',date:'2026-12-05'}]);
    assert.equal(payload.reminder,900);
    assert.deepEqual(errors,[]);
    console.log('Continente: pré-visualização e confirmação. Google Calendar: ligação de ensaio e envio só dos avisos selecionados.');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error=>{console.error(error.stack);process.exitCode=1;});
