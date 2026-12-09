const test=require('node:test'),assert=require('node:assert/strict'),F=require('../finance.js'),C=require('../casa-model.js');
function fixture(){const d=F.empty();d.accounts=[{id:'a',name:'Banco',type:'Conta',balance:100}];const store=C.saveStore(d,{name:'Loja A'}),product=C.saveProduct(d,{name:'Arroz',category:'Mercearia',unit:'kg'});C.setOffer(d,product,store,{packageQty:.5,price:1.29});const row=C.queueProduct(d,{catalogId:product,storeId:store,requestedQty:1.2});C.shopping(d,'toggle',{id:row});F.migrateLedgerCore(d);return {d,store,product,row};}
function options(d){const ids=d.casa.shopping.filter(s=>s.done).map(s=>s.id);return {ids,expected:JSON.stringify(C.quote(d,ids)),batchId:F.id(),date:F.today(),account:'Banco',category:'Alimentação'};}
test('Catálogo: mesma regra Casa 0.3.9, embalagens completas e custos em cêntimos',()=>{const {d,row}=fixture();const q=C.quote(d,[row]);assert.equal(q[0].items[0].packages,3);assert.equal(q[0].items[0].qty,1.5);assert.equal(q[0].total,3.87);const before=JSON.stringify(d);C.quote(d,[row]);assert.equal(JSON.stringify(d),before);});
test('Catálogo: frações exatas não compram embalagem extra',()=>{const {d,product,store,row}=fixture();C.setOffer(d,product,store,{packageQty:.1,price:.1});C.queueProduct(d,{id:row,catalogId:product,storeId:store,requestedQty:.3});assert.equal(C.quote(d,[row])[0].items[0].packages,3);assert.equal(C.quote(d,[row])[0].total,.3);});
test('Catálogo: multipacks mantêm a descrição e alimentam a comparação e a lista com a quantidade total',()=>{
  const d=F.empty(),L=require('../casa-life-model.js');
  const small=C.parseOfferPackage('6x0,25 L','L'),large=C.parseOfferPackage('6 × 500 ml','L');
  assert.deepEqual(small,{qty:1.5,spec:'6 × 0,25 L'});
  assert.deepEqual(large,{qty:3,spec:'6 × 500 ml'});
  assert.equal(C.parseOfferPackage('2x750 g','kg').qty,1.5);
  assert.throws(()=>C.parseOfferPackage('6 × 250 g','L'),/compatível/);
  assert.throws(()=>C.parseOfferPackage('0 × 250 ml','L'));
  assert.throws(()=>C.parseOfferPackage('1,5 ml','L'),/representada/);
  assert.deepEqual(C.parseOfferPackage('6 × 500 ml','un',1),{qty:1,spec:'6 × 500 ml',comparisonQty:3,comparisonUnit:'L'});
  assert.equal(C.parseOfferPackage('6 × 500 ml','un').qty,6);
  assert.equal(C.parseOfferPackage('6 × 500 ml','pack').qty,1);
  assert.deepEqual(C.offerPackageParts('6 x 0.25 L','L'),{count:6,amount:.25,unit:'L'});
  assert.deepEqual(C.offerPackageParts('2 × 6 × 250 ml','L'),{count:2,amount:1500,unit:'ml'});
  const countedOffers=[{storeId:'a',price:1.39,packageQty:1,packageSpec:'6 × 250 ml'},{storeId:'b',price:1.8,packageQty:1,packageSpec:'6 × 500 ml'}];
  assert.equal(C.compareOffers(countedOffers,'un').best.storeId,'b');
  assert.equal(C.compareOffers([...countedOffers,{storeId:'c',price:1,packageQty:1}],'un').best,null);
  const product=C.saveProductOffers(d,{name:'Água das Pedras',unit:'L'},[
    {storeName:'Loja A',packageQty:small.qty,packageSpec:small.spec,price:1.39},
    {storeName:'Loja B',packageQty:large.qty,packageSpec:large.spec,price:1.80},
  ]);
  const saved=F.normalize(JSON.parse(JSON.stringify(d)));
  const [best,other]=L.prices(saved,product);
  assert.equal(F.money(best.per),.60);
  assert.equal(F.money(other.per),.93);
  assert.equal(best.packageSpec,large.spec);
  const cart=C.queueProduct(saved,{catalogId:product,storeId:best.storeId,requestedQty:3});
  C.shopping(saved,'toggle',{id:cart});
  const {items:[item],total}=C.quote(saved,[cart])[0];
  assert.deepEqual([item.packages,item.qty,total],[1,3,1.8]);
  const before=JSON.stringify(saved);
  assert.throws(()=>C.setOffer(saved,product,best.storeId,{packageQty:4,packageSpec:large.spec,price:1.8}),/corresponde/);
  assert.equal(JSON.stringify(saved),before);
  C.setOffer(saved,product,best.storeId,{packageQty:4,price:1.8});
  assert.equal(L.prices(saved,product)[0].packageSpec,undefined);
});
test('Checkout: grupos por loja, um débito por talão, stock e remoção da lista atómicos',()=>{const {d,product}=fixture();const s=C.saveStore(d,{name:'Loja B'});C.setOffer(d,product,s,{packageQty:1,price:2});const r=C.queueProduct(d,{catalogId:product,storeId:s,requestedQty:1});C.shopping(d,'toggle',{id:r});const o=options(d);C.checkout(d,o);assert.equal(d.casa.purchases.length,2);assert.equal(d.transactions.length,2);assert.equal(d.accounts[0].balance,94.13);assert.equal(d.casa.stock.reduce((s,x)=>s+x.qty,0),2.5);assert.equal(d.casa.shopping.length,0);assert.throws(()=>C.checkout(d,o));F.normalize(d);});
test('Checkout: preços/quantidades alterados após pré-visualização requerem reconfirmação',()=>{const {d,product,store}=fixture(),o=options(d);C.setOffer(d,product,store,{packageQty:.5,price:2});const before=JSON.stringify(d);assert.throws(()=>C.checkout(d,o),/mudaram/);assert.equal(JSON.stringify(d),before);});
test('Checkout: conta inválida, mês fechado e artigo livre não deixam alterações',()=>{const {d}=fixture();let before=JSON.stringify(d);assert.throws(()=>C.checkout(d,{...options(d),account:'Ausente'}));assert.equal(JSON.stringify(d),before);d.closedMonths=[F.today().slice(0,7)];before=JSON.stringify(d);assert.throws(()=>C.checkout(d,options(d)));assert.equal(JSON.stringify(d),before);C.shopping(d,'add',{name:'Livre',qty:'2'});const free=d.casa.shopping.at(-1);C.shopping(d,'toggle',{id:free.id});assert.throws(()=>C.quote(d,[free.id]),/Associa/);});
test('Checkout: sem movimento, ligação posterior e eliminação retiram stock e repõem saldo',()=>{const {d}=fixture();const [id]=C.checkout(d,{...options(d),account:''});assert.equal(d.accounts[0].balance,100);C.link(d,id,'Banco','Casa');assert.equal(d.accounts[0].balance,96.13);C.removePurchase(d,id);assert.equal(d.accounts[0].balance,100);assert.equal(d.casa.stock.length,0);assert.equal(d.casa.purchases.length,0);});
test('Catálogo: preserva unidade usada, nomes únicos, valores inválidos e arquivo',()=>{const {d,product,store}=fixture();assert.throws(()=>C.saveProduct(d,{id:product,name:'Arroz',unit:'L'}));assert.throws(()=>C.saveStore(d,{name:' loja a '}));for(const packageQty of [0,-1,.0001,Infinity])assert.throws(()=>C.setOffer(d,product,store,{packageQty,price:1}));C.saveStore(d,{id:store,name:'Loja A',archived:true});assert.throws(()=>options(d));});
test('Casa v1: leitura não migra e primeira escrita preserva compras antigas',()=>{const d=F.empty();d.casa={version:1,purchases:[{id:'old',date:F.today(),store:'Antiga',items:[{name:'A',total:5}],total:5}],shopping:[]};const before=JSON.stringify(d);C.validate(d);C.state(d);assert.equal(JSON.stringify(d),before);C.saveStore(d,{name:'Nova'});assert.equal(d.casa.version,4);assert.equal(d.casa.purchases[0].total,5);});
test('Casa: rejeita formatos malformados sem substituir dados por listas vazias',()=>{for(const casa of [[],{},'texto',null,{version:2},{version:2,purchases:[],shopping:null}]){const d=F.empty();d.casa=casa;assert.throws(()=>F.normalize(d));assert.throws(()=>C.saveStore(d,{name:"Nova"}));}});
test('Stock: rejeita duplicação, compra sem entrada e quantidade adulterada',()=>{for(const mutate of [d=>d.casa.stock.push({...d.casa.stock[0],id:'duplicado'}),d=>d.casa.stock.splice(0),d=>d.casa.stock[0].qty=999]){const {d}=fixture();C.checkout(d,options(d));mutate(d);assert.throws(()=>F.normalize(d));}});
test('SQLite: catálogo, compras e stock sobrevivem à reabertura; restauro inválido é revertido',()=>{const fs=require('fs'),os=require('os'),path=require('path'),{createSqliteStorage}=require('../desktop/storage-sqlite.cjs');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'casa-catalog-'));let db;try{const {d}=fixture();C.checkout(d,options(d));db=createSqliteStorage(dir);db.writeSpace('equilibrioData',d);const before=db.readState(),bad=structuredClone(d);bad.casa.stock[0].qty=9;assert.throws(()=>db.writeState({...before,equilibrioData:JSON.stringify(bad)}));assert.deepEqual(db.readState(),before);db.close();db=createSqliteStorage(dir);assert.deepEqual(db.readSpace('main').data,d);}finally{db?.close();if(path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('casa-catalog-'))fs.rmSync(dir,{recursive:true,force:true});}});

test('Checkout rápido: quantidade real, preço e desconto alteram stock e conta atomicamente',()=>{const {d,row,store,product}=fixture();const input={...options(d),adjustments:{[row]:{packages:2,price:1.5}},discounts:{[store]:.5}};C.checkout(d,input);assert.equal(d.accounts[0].balance,97.5);assert.equal(d.casa.stock[0].qty,1);assert.equal(d.casa.purchases[0].total,2.5);assert.equal(d.casa.catalog.find(p=>p.id===product).offers[store].price,1.29);assert.equal(d.casa.version,4);F.normalize(d);assert.throws(()=>C.checkout(d,input));});
test('Checkout rápido: rejeita quantidades, preços, descontos e confirmação desatualizada sem mutação',()=>{for(const edit of [{packages:0,price:1},{packages:1.5,price:1},{packages:1,price:-1},{packages:1,price:.001}]){const {d,row}=fixture(),before=JSON.stringify(d);assert.throws(()=>C.checkout(d,{...options(d),adjustments:{[row]:edit}}));assert.equal(JSON.stringify(d),before);}for(const discount of [-1,4,.001,NaN]){const {d,store}=fixture(),before=JSON.stringify(d);assert.throws(()=>C.checkout(d,{...options(d),discounts:{[store]:discount}}));assert.equal(JSON.stringify(d),before);}const {d,row,store,product}=fixture(),input=options(d);C.setOffer(d,product,store,{packageQty:.5,price:2});const before=JSON.stringify(d);assert.throws(()=>C.checkout(d,{...input,adjustments:{[row]:{packages:1,price:1}}}),/mudaram/);assert.equal(JSON.stringify(d),before);});
