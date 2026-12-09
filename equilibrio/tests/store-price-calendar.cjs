'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const F = require('../finance.js');
const C = require('../casa-model.js');
const { parseProductPage, consultContinentePrice } = require('../desktop/continente-price.cjs');
const { createGoogleCalendar, calendarEvent } = require('../desktop/google-calendar.cjs');

const link = 'https://www.continente.pt/produto/agua-com-gas-pedras-salgadas-8777812.html';
const schema = {'@type':'Product',sku:'8777812',name:'Água com Gás Pedras Salgadas',gtin13:'5601195101159',offers:{'@type':'Offer',priceCurrency:'EUR',price:'2.99',availability:'https://schema.org/InStock',url:link}};
const fiche = product => `<script type="application/ld+json">${JSON.stringify(product)}</script><span class="ct-pdp--unit col-pdp--unit">emb. 6 x 33 cl</span>
  <div class="price js-product-price"><span class="pvpr-info">PVPR</span> 3,69&euro;<span class="pwc-tile--price-primary">2<span>,99&euro;</span></span>
  <div class="pwc-tile--price-secondary">1,51&euro;/lt</div><div class="pwc-tile--price-sdr">+ 0,60&euro; dep&oacute;sito</div></div>`;

test('Continente: distingue preço atual, unidade, PVPR e depósito na ficha certa', () => {
  const now=new Date('2026-07-14T23:15:00Z');
  const result=parseProductPage(fiche(schema),link,now);
  assert.deepEqual(result,{url:link,sku:'8777812',name:schema.name,barcode:schema.gtin13,packaging:'6 x 33 cl',price:2.99,recommended:3.69,deposit:.60,observedOn:'2026-07-15'});
  assert.throws(()=>parseProductPage(fiche({...schema,sku:'9999999'}),link),/preço válido/);
  assert.throws(()=>parseProductPage(fiche({...schema,offers:{...schema.offers,availability:'https://schema.org/OutOfStock'}}),link),/disponível/);
  assert.throws(()=>parseProductPage(fiche({...schema,offers:{...schema.offers,priceCurrency:'GBP'}}),link),/preço válido/);
});

test('Continente: a consulta aceita só fichas oficiais e nunca segue redirecionamentos', async () => {
  let requests=0;
  const fetchPage=async(url,options)=>{
    requests++;
    assert.equal(url,link);
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    return new Response(fiche(schema),{headers:{'content-type':'text/html'}});
  };
  for(const other of ['http://www.continente.pt/produto/agua-8777812.html','https://www.continente.pt.evil.example/produto/agua-8777812.html','https://localhost/produto/agua-8777812.html','https://www.continente.pt:8080/produto/agua-8777812.html'])
    await assert.rejects(consultContinentePrice(other,fetchPage),/ficha de produto/);
  assert.equal(requests,0);
  const observed=await consultContinentePrice(link+'?utm_source=exemplo#overview',fetchPage);
  assert.equal(observed.price,2.99);
  await assert.rejects(consultContinentePrice(link,async()=>new Response('Indisponível',{status:403})),/não disponibilizou/);
});

test('Continente: confirmar um preço igual atualiza a data sem duplicar o histórico', () => {
  const data=F.empty(),id=C.saveProductOffers(data,{name:'Água',unit:'L'},[{storeName:'Continente',packageQty:1.98,packageSpec:'6 x 33 cl',price:2.99,url:link}]);
  const store=data.casa.stores[0].id;
  data.casa.catalog[0].offers[store].date='2026-01-01';
  C.setOffer(data,id,store,{packageQty:1.98,packageSpec:'6 x 33 cl',price:2.99,url:link,confirmPrice:true});
  assert.equal(data.casa.catalog[0].offers[store].date,F.today());
  assert.equal(data.casa.priceHistory.length,1);
});

test('Google Calendar: o mesmo aviso usa o mesmo ID quando a data muda', () => {
  const row={id:'pending:123',title:'Seguro',date:'2026-12-31',amount:150};
  const initial=calendarEvent('pessoal',row,900),moved=calendarEvent('pessoal',{...row,date:'2027-01-05'},0);
  assert.equal(initial.id,moved.id);
  assert.notEqual(initial.id,calendarEvent('casa',row,900).id);
  assert.match(initial.id,/^[a-v\d]{5,}$/);
  assert.deepEqual(initial.end,{date:'2027-01-01'});
  assert.deepEqual(initial.reminders.overrides,[{method:'popup',minutes:900}]);
  assert.equal('amount' in initial,false);
  assert.throws(()=>calendarEvent('pessoal',{...row,date:'2026-02-31'},900),/inválida/);
});

test('Google Calendar: autorização, gravação protegida, criação única, retry e atualização de eventos',async()=>{
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'equilibrio-google-test-'));
  const secret={client_id:'00000000-desktop-example.apps.googleusercontent.com',client_secret:'secret-desktop-test'};
  const storage={isEncryptionAvailable:()=>true,encryptString:value=>Buffer.from(value).map(byte=>byte^0x73),decryptString:value=>value.map(byte=>byte^0x73).toString()};
  const scope='https://www.googleapis.com/auth/calendar.app.created';
  const googleResponse=(body,status=200)=>Response.json(body,{status});
  const events=new Map();let calendars=0,sendFailed=false;
  let verifyChallenge;
  const fakeGoogle=async (url,options)=>{
    if(url.endsWith('/token')){
      assert.equal(options.body.get('client_id'),secret.client_id);
      if(options.body.get('grant_type')==='authorization_code'){
        assert.equal(options.body.get('code'),'test-authorization');
        verifyChallenge(options.body.get('code_verifier'));
        return googleResponse({access_token:'access-for-test',refresh_token:'refresh-for-test',scope});
      }
      assert.equal(options.body.get('refresh_token'),'refresh-for-test');
      return googleResponse({access_token:'access-for-test'});
    }
    if(url.endsWith('/revoke'))return googleResponse({});
    assert.equal(options.headers.Authorization,'Bearer access-for-test');
    if(url.endsWith('/calendars')){
      assert.deepEqual(JSON.parse(options.body),{summary:'Equilíbrio',timeZone:'Europe/Lisbon'});
      calendars++;return googleResponse({id:'agenda-test@example.com'});
    }
    const body=options.body?JSON.parse(options.body):null;
    if(options.method==='POST'){
      if(body.summary==='Segundo aviso'&&!sendFailed){sendFailed=true;return googleResponse({},503);}
      if(events.has(body.id))return googleResponse({},409);
      events.set(body.id,body);return googleResponse(body);
    }
    const id=new URL(url).pathname.split('/').at(-1);
    if(options.method==='GET')return googleResponse(events.get(id));
    const updated={id,...body};events.set(id,updated);return googleResponse(updated);
  };
  const browser=async target=>{
    const {createHash}=require('node:crypto'),url=new URL(target),params=url.searchParams;
    assert.equal(url.origin,'https://accounts.google.com');
    assert.equal(params.get('scope'),scope);
    assert.equal(params.get('code_challenge_method'),'S256');
    verifyChallenge=verifier=>assert.equal(createHash('sha256').update(verifier).digest('base64url'),params.get('code_challenge'));
    const redirect=new URL(params.get('redirect_uri'));
    redirect.searchParams.set('state','incorrecto');
    assert.equal((await fetch(redirect)).status,400);
    redirect.searchParams.set('state',params.get('state'));
    redirect.searchParams.set('code','test-authorization');
    assert.equal((await fetch(redirect)).status,200);
  };
  try{
    const calendar=createGoogleCalendar(directory,{safeStorage:storage,fetchRequest:fakeGoogle,openBrowser:browser});
    assert.equal((await calendar.status()).configured,false);
    await assert.rejects(calendar.configure(JSON.stringify({web:secret})),/Aplicação de computador/);
    await calendar.configure(JSON.stringify({installed:secret}));
    assert.equal((await calendar.connect()).connected,true);
    const bytes=await fs.readFile(path.join(directory,'google-calendar.dat'));
    assert.equal(bytes.includes('refresh-for-test'),false);
    const first={id:'pending:one',title:'Primeiro aviso',date:'2026-12-22'};
    const second={id:'recurring:two',title:'Segundo aviso',date:'2026-12-24'};
    assert.deepEqual(await calendar.sync('casa',[first,second],900),{created:1,updated:0,remaining:1});
    assert.deepEqual(await calendar.sync('casa',[{...first,date:'2026-12-23'},second],900),{created:1,updated:1,remaining:0});
    assert.equal(calendars,1);
    assert.equal(events.size,2);
    assert.equal(events.get(calendarEvent('casa',first,900).id).start.date,'2026-12-23');
    assert.equal((await calendar.disconnect()).connected,false);
  }finally{
    if(path.dirname(directory)===os.tmpdir()&&path.basename(directory).startsWith('equilibrio-google-test-'))await fs.rm(directory,{recursive:true,force:true});
  }
});
