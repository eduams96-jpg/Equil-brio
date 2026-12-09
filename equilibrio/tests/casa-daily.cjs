const test=require('node:test'),assert=require('node:assert/strict'),F=require('../finance.js'),C=require('../casa-model.js'),L=require('../casa-life-model.js'),D=require('../casa-daily-model.js');
function fixture(){const d=F.empty();d.accounts=[{id:'bank',name:'Banco',type:'Conta',balance:1000}];const a=C.saveStore(d,{name:'Loja A'}),b=C.saveStore(d,{name:'Loja B'}),p=C.saveProduct(d,{name:'Arroz',unit:'kg'});C.setOffer(d,p,a,{packageQty:1,price:2});C.setOffer(d,p,b,{packageQty:5,price:6});F.migrateLedgerCore(d);return {d,a,b,p};}
function buy(d,p,a,qty=1,account='Banco'){const row=C.queueProduct(d,{catalogId:p,storeId:a,requestedQty:qty});C.shopping(d,'toggle',{id:row});return C.checkout(d,{ids:[row],expected:JSON.stringify(C.quote(d,[row])),date:F.today(),account,category:'Alimentação',batchId:F.id()})[0];}
test('Campanha: mínimo elegível e datas são independentes do total e do saldo posterior', () => {
  const { d, a, p } = fixture();
  D.savePromotion(d, a, { minimum: 100, balance: 20, starts: '2023-06-16', ends: '2023-06-18',
    redeemStarts: '2023-06-19', redeemEnds: '2023-06-22', redeemMinimum: 20, excludedProducts: [p] });
  const campaign = C.state(d).stores.find(store => store.id === a).shoppingPromotion;
  assert.deepEqual(D.promotionProgress(campaign, 99.99, 114.99, '2023-06-16'), { missing: 0.01, timing: 'active', unlocked: false, payable: 114.99 });
  assert.deepEqual(D.promotionProgress(campaign, 100, 115, '2023-06-18'), { missing: 0, timing: 'active', unlocked: true, payable: 115 });
  assert.deepEqual(D.promotionProgress({ ...campaign, discount: 5 }, 100, 115, '2023-06-18'), { missing: 0, timing: 'active', unlocked: true, payable: 110 });
  assert.equal(D.promotionProgress(campaign, 100, 115, '2023-06-15').timing, 'upcoming');
  assert.equal(D.promotionProgress(campaign, 100, 115, '2023-06-19').unlocked, false);
  const before = JSON.stringify(d);
  assert.throws(() => D.savePromotion(d, a, { ...campaign, redeemEnds: '2023-06-18' }), /datas/);
  assert.equal(JSON.stringify(d), before);
});
test('Planeamento: uma validade legada não exclui stock da semana',()=>{const {d,p}=fixture();const id=L.lot(d,{catalogId:p,qty:2});d.casa.stock.find(lot=>lot.id===id).expiry=F.today();const r=L.saveRecipe(d,{name:'Arroz',servings:1,ingredients:[{catalogId:p,qty:1}]});L.plan(d,{recipeId:r,date:'2099-01-01',meal:'lunch',servings:1});assert.deepEqual(L.planNeeds(d,'2099-01-01','2099-01-07'),[]);});
test('Correção: extrato volta a pendente e conta pede nova confirmação de saldo',()=>{const {d,p,a}=fixture(),id=buy(d,p,a);const tx=d.casa.purchases[0].transactionId;d.accounts[0].reconciledOn=F.today();d.statements=[{rows:[{transactionId:tx,status:'matched'}]}];C.correctPurchase(d,id,[3]);assert.equal(d.accounts[0].reconciledOn,undefined);assert.equal(d.statements[0].rows[0].transactionId,null);assert.equal(d.statements[0].rows[0].status,'pending');});
test('Comparador: custo de embalagens completas ganha a preço unitário mais baixo',()=>{const {d,a,p}=fixture();C.queueProduct(d,{catalogId:p,storeId:a,requestedQty:1});const r=D.compare(d,2);assert.equal(r.best.total,2);assert.equal(r.best.assignments[0].storeId,a);D.applyPlan(d,2,JSON.stringify(r.best));assert.equal(d.casa.shopping[0].storeId,a);});
test('Comparador: duas lojas cobrem produtos indisponíveis numa só; não aplica plano obsoleto',()=>{const {d,a,b,p}=fixture(),other=C.saveProduct(d,{name:'Leite',unit:'L'});C.setOffer(d,other,b,{packageQty:1,price:1});C.change(d,x=>delete x.casa.catalog.find(x=>x.id===p).offers[b]);C.queueProduct(d,{catalogId:p,storeId:a,requestedQty:1});C.queueProduct(d,{catalogId:other,storeId:b,requestedQty:1});assert.equal(D.compare(d,1).best,null);const r=D.compare(d,2).best;assert.equal(r.total,3);C.setOffer(d,p,a,{packageQty:1,price:3});const before=JSON.stringify(d);assert.throws(()=>D.applyPlan(d,2,JSON.stringify(r)));assert.equal(JSON.stringify(d),before);});
test('Listas reutilizáveis: descontam pendentes e conservam-se após concluir compras',()=>{const {d,p,a}=fixture();C.queueProduct(d,{catalogId:p,storeId:a,requestedQty:2});const id=D.saveList(d,'Semana');D.useList(d,id);assert.equal(d.casa.shopping.length,1);const row=d.casa.shopping[0];C.shopping(d,'toggle',{id:row.id});C.checkout(d,{ids:[row.id],expected:JSON.stringify(C.quote(d,[row.id])),date:F.today(),batchId:'list'});D.useList(d,id);assert.equal(d.casa.shopping[0].requestedQty,2);assert.equal(d.casa.lists.length,1);F.normalize(d);});
test('Listas: preço em falta e modelo inválido não deixam alterações parciais',()=>{const {d,p,a,b}=fixture();C.queueProduct(d,{catalogId:p,storeId:a,requestedQty:2});const id=D.saveList(d,'Semana');C.change(d,x=>{x.casa.shopping=[];x.casa.catalog[0].offers={};});const before=JSON.stringify(d);assert.throws(()=>D.useList(d,id));assert.throws(()=>C.change(d,x=>x.casa.lists[0].items[0].qty=-1));assert.equal(JSON.stringify(d),before);});
test('Compra: corrigir preço depois de consumir preserva stock e ajusta saldo uma vez',()=>{const {d,p,a}=fixture(),id=buy(d,p,a,2),lot=d.casa.stock[0];L.record(d,{lotId:lot.id,type:'consume',qty:.5});const tx=d.casa.purchases[0].transactionId;C.correctPurchase(d,id,[3]);assert.equal(d.accounts[0].balance,994);assert.equal(d.transactions.length,1);assert.equal(d.transactions[0].id,tx);assert.equal(d.transactions[0].amount,6);assert.equal(L.remaining(C.state(d),lot),1.5);assert.equal(d.casa.purchases[0].corrections.length,1);C.correctPurchase(d,id,[3]);assert.equal(d.accounts[0].balance,994);assert.equal(d.casa.purchases[0].corrections.length,1);F.normalize(d);});
test('Correção: mês fechado e preço inválido não alteram saldo, compra ou stock',()=>{const {d,p,a}=fixture(),id=buy(d,p,a);for(const values of [[NaN],[-1],[0],[1.001],[]]){const before=JSON.stringify(d);assert.throws(()=>C.correctPurchase(d,id,values));assert.equal(JSON.stringify(d),before);}d.closedMonths=[F.today().slice(0,7)];const before=JSON.stringify(d);assert.throws(()=>C.correctPurchase(d,id,[3]));assert.equal(JSON.stringify(d),before);});
test('Associação: despesa já registada não é duplicada nem debita outra vez',()=>{const {d}=fixture(),date=F.today();const t=F.add(d,{date,type:'expense',amount:8,account:'Banco',description:'Mercado',category:'Alimentação'}),id=C.addPurchase(d,{date,store:'Mercado',items:[{name:'Compra',total:8}]});C.attachMovement(d,id,t.id);assert.equal(d.accounts[0].balance,992);assert.equal(d.transactions.length,1);assert.equal(d.casa.purchases[0].transactionId,t.id);assert.throws(()=>C.attachMovement(d,id,t.id));assert.throws(()=>F.remove(d,t.id));F.normalize(d);});
test('Associação: data/valor errado, crédito e mês fechado são recusados atomicamente',()=>{for(const patch of [{amount:9},{debtId:'x'},{}]){const {d}=fixture(),date=F.today(),t=F.add(d,{date,type:'expense',amount:8,account:'Banco',description:'Compra'});Object.assign(t,patch);const id=C.addPurchase(d,{date,store:'Loja',items:[{name:'Compra',total:8}]});if(!Object.keys(patch).length)d.closedMonths=[date.slice(0,7)];const before=JSON.stringify(d);assert.throws(()=>C.attachMovement(d,id,t.id));assert.equal(JSON.stringify(d),before);}});
test('Análises: orçamento sem dupla contagem; desperdício comprado valorizado e inicial desconhecido',()=>{const {d,p,a}=fixture();buy(d,p,a,2);D.budget(d,100);L.record(d,{lotId:d.casa.stock[0].id,type:'waste',qty:.5,note:'Estragado'});const initial=L.lot(d,{catalogId:p,qty:1});L.record(d,{lotId:initial,type:'waste',qty:.2,note:'Inicial'});const r=D.insights(d);assert.equal(r.total,4);assert.equal(r.remaining,96);assert.equal(r.waste,1);assert.equal(r.unknownWaste,1);assert.equal(r.unlinked,0);assert.equal(d.accounts[0].balance,996);});
test('Análises: uma compra conserva a embalagem e compara o histórico apenas na mesma unidade',()=>{
 const {d,a}=fixture(),p=C.saveProduct(d,{name:'Água',unit:'un'});
 C.setOffer(d,p,a,{packageQty:1,price:1,packageSpec:'1 un'});
 C.setOffer(d,p,a,{packageQty:1,price:1.39,packageSpec:'6 × 250 ml'});
 assert.equal(D.insights(d).priceChanges.some(row=>row.id===p),false);
 const row=C.queueProduct(d,{catalogId:p,storeId:a,requestedQty:1});
 C.shopping(d,'toggle',{id:row});
 C.checkout(d,{ids:[row],date:F.today(),batchId:F.id(),expected:JSON.stringify(C.quote(d,[row])),adjustments:{[row]:{price:1.2,packages:1}}});
 const item=d.casa.purchases[0].items[0],trend=D.insights(d).priceChanges.find(row=>row.id===p);
 assert.match(item.packageSpec,/6\s*×\s*250 ml/);
 assert.equal(d.casa.stock[0].qty,1);
 assert.equal(trend.unit,'L');
 assert.ok(Math.abs(trend.from-1.39/1.5)<1e-9&&Math.abs(trend.to-.8)<1e-9);
 assert.equal(trend.byStore[0].storeId,a);
});
test('Receitas: custo estimado por porção e indicação de preços em falta',()=>{const {d,p}=fixture(),r=L.saveRecipe(d,{name:'Arroz',servings:2,ingredients:[{catalogId:p,qty:.5}]});assert.deepEqual(D.recipeCost(d,r,2),{total:.6,perServing:.3,missing:[]});C.change(d,x=>x.casa.catalog[0].offers={});assert.deepEqual(D.recipeCost(d,r,2).missing,['Arroz']);});
test('Produto: unidade não pode mudar com histórico de preços; metadados preservados',()=>{const {d,p}=fixture();C.saveProduct(d,{id:p,name:'Arroz',unit:'kg',brand:'Marca',barcode:'123',notes:'Pack'});C.saveProduct(d,{id:p,name:'Arroz novo',unit:'kg'});assert.equal(d.casa.catalog[0].brand,'Marca');const before=JSON.stringify(d);assert.throws(()=>C.saveProduct(d,{id:p,name:'Arroz',unit:'L'}));assert.equal(JSON.stringify(d),before);});
test('Simulação de seis meses: contas, recorrências, crédito, Casa, reabertura e restauro SQLite',t=>{
 const fs=require('fs'),os=require('os'),path=require('path'),{createSqliteStorage}=require('../desktop/storage-sqlite.cjs'),NativeDate=Date;
 let now='2026-03-15T12:00:00';global.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return new NativeDate(now).getTime();}};
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'casa-six-months-'));let db;
 t.after(()=>{global.Date=NativeDate;db?.close();fs.rmSync(dir,{recursive:true,force:true});});
 let {d,p,a}=fixture();d.accounts.push({id:'savings',name:'Poupança',type:'Conta',balance:0});d.debts=[{id:'loan',name:'Crédito',balance:1200,payment:110}];d.recurring=[{id:'rent',active:true,start:'2026-03-01',day:1,type:'expense',amount:400,account:'Banco',description:'Renda'}];D.budget(d,100);const recipe=L.saveRecipe(d,{name:'Arroz simples',servings:2,ingredients:[{catalogId:p,qty:.2}]});let expectedBank=1000;db=createSqliteStorage(dir);
 for(let m=3;m<=8;m++){
  const month=`2026-${String(m).padStart(2,'0')}`;now=month+'-15T12:00:00';
  F.add(d,{date:month+'-01',type:'income',amount:1500,account:'Banco',description:'Salário'});expectedBank+=1500;
  const recurrence=F.upcoming(d,month).find(x=>x.ruleId==='rent');assert.ok(recurrence);F.add(d,{...recurrence,id:F.id(),recurringRuleId:'rent',recurringDate:recurrence.date});expectedBank-=400;assert.equal(F.upcoming(d,month).length,0);
  F.add(d,{date:F.today(),type:'transfer',amount:100,account:'Banco',targetAccount:'Poupança',description:'Reserva'});expectedBank-=100;
  F.add(d,{date:F.today(),type:'expense',amount:110,account:'Banco',description:'Prestação',debtId:'loan',principal:100,interest:10,charges:0});expectedBank-=110;
  C.setOffer(d,p,a,{packageQty:1,price:2+m/10});const id=buy(d,p,a,2);expectedBank-=2*(2+m/10);const lot=d.casa.stock.find(l=>l.purchaseId===id);
  const plan=L.plan(d,{recipeId:recipe,date:F.today(),meal:'lunch',servings:4});const input={recipeId:recipe,servings:4,planId:plan,token:'month-'+m,expected:JSON.stringify(L.cookQuote(d,recipe,4))};L.cook(d,input);const before=JSON.stringify(d);assert.throws(()=>L.cook(d,input));assert.equal(JSON.stringify(d),before);
  L.record(d,{lotId:lot.id,type:'waste',qty:.1,note:'Simulação'});L.policy(d,p,20,25);L.replenish(d);L.replenish(d);assert.equal(d.casa.shopping.length,1);
  const correction=F.add(d,{date:F.today(),type:'expense',amount:9,account:'Banco',description:'Engano'});F.remove(d,correction.id);
  const proof=F.add(d,{date:F.today(),type:'expense',amount:5,account:'Banco',description:'Comprovativo',attachment:{name:'teste.pdf',type:'application/pdf',data:'data:application/pdf;base64,JVBERi0xLjQ='}});expectedBank-=5;
  assert.equal(d.accounts[0].balance,F.money(expectedBank));assert.equal(d.debts[0].balance,1200-(m-2)*100);assert.equal(L.available(C.state(d),p),F.money((m-2)*1.5));
  assert.equal(D.insights(d,month).total,2*(2+m/10));F.normalize(d);d.closedMonths.push(month);
  db.writeSpace('equilibrioData',d);const backup=db.readState();db.close();db=createSqliteStorage(dir);assert.deepEqual(db.readSpace('main').data,d);
  const corrupt=structuredClone(d);corrupt.casa.stockEvents[0].delta=-1000;assert.throws(()=>db.writeState({...backup,equilibrioData:JSON.stringify(corrupt)}));assert.deepEqual(db.readSpace('main').data,d);
  db.writeState({});db.writeState(backup);d=db.readSpace('main').data;assert.equal(d.transactions.find(t=>t.id===proof.id).attachment.data,proof.attachment.data);
 }
 assert.equal(d.casa.purchases.length,6);assert.equal(d.casa.plans.filter(p=>p.done).length,6);assert.equal(d.accounts[1].balance,600);assert.equal(d.debts[0].balance,600);assert.equal(d.transactions.length,36);
});
