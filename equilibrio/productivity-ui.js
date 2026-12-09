(function(){
 'use strict';
 const M=ProductivityFinance;
 function variation(){
  const end=dashboardMonthEnd(month),prior=dashboardMonthEnd(dashboardMonthOffset(month,-1));
  form('Explicar a variação do saldo',field('Desde (saldo no fim do dia)','variationFrom',prior,'date','required')+field('Até','variationTo',end,'date','required')+'<div id="variationResult"></div>',()=>true,'','Fechar');
  document.getElementById('modal').classList.add('financial-detail-dialog','balance-variation-dialog');
  const draw=()=>{try{const r=M.balanceChanges(data,document.querySelector('[name=variationFrom]').value,document.querySelector('[name=variationTo]').value);document.getElementById('variationResult').innerHTML='<p>'+eur(r.opening)+' → '+eur(r.closing)+' · Variação: <b>'+eur(r.change)+'</b></p>'+(r.residual?'<p role="alert">Diferença por explicar: '+eur(r.residual)+'</p>':'')+'<div class="table-wrap"><table class="u-table"><thead><tr><th>Data</th><th>Movimento</th><th>Conta</th><th>Efeito no saldo</th></tr></thead><tbody>'+r.rows.slice(0,100).map(t=>'<tr><td>'+dateLabel(t.date)+'</td><td><button type="button" class="link-button" data-variation-movement="'+esc(t.id)+'">'+esc(t.description)+'</button></td><td>'+esc(t.account)+'</td><td>'+eur(t.amount)+'</td></tr>').join('')+'</tbody></table></div>'+(r.rows.length>100?'<p>'+r.rows.length+' linhas no intervalo. Restringe as datas para consultar as restantes.</p>':'');}catch(e){document.getElementById('variationResult').textContent=e.message;}};
  document.querySelector('[name=variationFrom]').onchange=draw;document.querySelector('[name=variationTo]').onchange=draw;document.getElementById('variationResult').onclick=e=>{const b=e.target.closest('[data-variation-movement]');if(b)openMovement(b.dataset.variationMovement);};draw();
 }
 function forecast(){
  const initial=CompleteFinance.estimatedForecast(data),before=JSON.stringify(data);
  form('Previsão e cenário temporário',number('Despesa variável estimada por mês (€)','scenarioVariable',initial.monthlyEstimate,0)+number('Despesa adicional única (€)','scenarioExtra',0,0)+field('Data da despesa adicional','scenarioDate',F.today(),'date','required')+'<div id="forecastEvidence"></div>',()=>true,'','Fechar');
  const draw=()=>{try{const variable=Number(document.querySelector('[name=scenarioVariable]').value),extra=Number(document.querySelector('[name=scenarioExtra]').value),date=document.querySelector('[name=scenarioDate]').value;if(!Number.isFinite(variable)||variable<0||!Number.isFinite(extra)||extra<0||!F.validDate(date)||date<F.today()||date>FinancePlus.dayAdd(F.today(),90))throw Error('Confirma valores positivos e uma data nos próximos 90 dias.');
   const copy={...data,pendingPayments:[...data.pendingPayments]};let allocated=0;for(let i=1;i<=90;i++){const cents=Math.round(F.cents(variable)*i/30.4375),amount=(cents-allocated)/100;allocated=cents;if(amount)copy.pendingPayments.push({id:'scenario-variable-'+i,date:FinancePlus.dayAdd(F.today(),i),amount,type:'expense',description:'Despesa variável estimada',estimated:true});}if(extra)copy.pendingPayments.push({id:'scenario-extra',date,amount:extra,type:'expense',description:'Cenário temporário',estimated:true});const result=FinancePlus.forecast(copy),base=FinancePlus.forecast(data),e=M.forecastEvidence(data,{...result,monthlyEstimate:variable});
   document.getElementById('forecastEvidence').innerHTML='<div class="mini-metrics"><p>Só compromissos agendados: <b>'+eur(base.end)+'</b></p><p>Com este cenário: <b>'+eur(result.end)+'</b></p><p>Efeito do cenário: <b>'+eur(F.money(result.end-base.end))+'</b></p></div><p>Base da estimativa: '+esc(initial.estimateBasis)+'. '+e.unknown.map(esc).join(' · ')+'</p><p>'+e.scheduled.length+' compromissos agendados · '+e.estimated.length+' valores estimados. Não inclui despesas futuras ainda desconhecidas.</p><details><summary>Compromissos e hipóteses usados</summary>'+result.events.slice(0,100).map(t=>'<p>'+esc(t.date)+' · '+esc(t.description)+' · '+eur(t.amount)+' · '+(t.estimated?'Estimativa':'Agendado')+'</p>').join('')+'</details>';
   if(JSON.stringify(data)!==before)throw Error('Os dados mudaram durante a simulação. Reabre a previsão.');
  }catch(e){document.getElementById('forecastEvidence').textContent=e.message;}};
  ['scenarioVariable','scenarioExtra','scenarioDate'].forEach(name=>document.querySelector('[name='+name+']').oninput=draw);draw();
 }
 function contribution(){const cash=data.accounts.reduce((n,a)=>n+F.cents(F.balanceAt(data,a,F.today())),0)/100,assets=LifeFinance.assetTotal(data),investments=data.investments.reduce((n,i)=>n+F.cents(i.value),0)/100,debts=data.debts.reduce((n,d)=>n+F.cents(d.balance),0)/100;form('Composição do património atual','<div id="contributionModalBody"><p>Contas '+eur(cash)+' + bens '+eur(assets)+' + investimentos '+eur(investments)+' − créditos '+eur(debts)+' = <b>'+eur(F.money(cash+assets+investments-debts))+'</b></p>'+[['Conta',data.accounts,'balance'],['Bem',data.assets||[],'value'],['Investimento',data.investments,'value'],['Crédito',data.debts,'balance']].map(([kind,rows,amount])=>'<h3>'+kind+'</h3>'+rows.map(r=>'<p><button type="button" class="link-button" data-contribution-kind="'+kind+'" data-contribution-id="'+esc(r.id)+'">'+esc(r.name||r.description)+'</button> · '+eur(kind==='Bem'?LifeFinance.assetValue(r):kind==='Conta'?F.balanceAt(data,r,F.today()):(r[amount]||0))+'</p>').join('')).join('')+'</div>',()=>true,'Valores atuais registados; não são uma avaliação histórica de mercado.','Fechar');const box=document.getElementById('contributionModalBody');if(box)box.onclick=e=>{const b=e.target.closest('[data-contribution-id]');if(b){document.getElementById('modal').close();UnifiedWorkspaceUI.openRecord(b.dataset.contributionKind,b.dataset.contributionId);}};}
 
 function casaPrices(){
  const products=data.casa.catalog.filter(p=>!p.archived);
  if(!products.length)return notice('Não há produtos no catálogo.');
  form('Preço por unidade e histórico',select('Produto','priceEvidenceProduct',products.map(p=>[p.id,p.name]))+'<div id="priceEvidenceRows"></div>',()=>true,'Confirma preços antigos antes de comprar.','Fechar');
  const input=document.querySelector('[name=priceEvidenceProduct]'),host=document.getElementById('priceEvidenceRows');
  const unitPrice=({per,label})=>CasaCatalogUI.formatUnitPrice(per,1,label);
  const draw=()=>{
   const product=products.find(p=>p.id===input.value),rows=M.priceEvidence(data,product.id);
   const {offers}=CasaFinance.compareOffers(CasaLife.prices(data,product.id),product.unit);
   const current=offers.map(o=>'<p>'+esc(data.casa.stores.find(s=>s.id===o.storeId)?.name)+' · '+unitPrice(o.comparison)+' · '+esc(o.date||'Data desconhecida')+'</p>').join('');
   const history=rows.slice(0,100).map(r=>{
    const price=r.offer?unitPrice(CasaFinance.offerComparison(r.offer,r.unit)):CasaCatalogUI.formatUnitPrice(r.per,1,r.unit);
    const source=r.purchaseId?'<button type="button" class="link-button" data-price-purchase="'+esc(r.purchaseId)+'">'+esc(r.source)+'</button>':esc(r.source);
    return '<tr><td>'+esc(r.date)+'</td><td>'+esc(r.store)+'</td><td>'+source+'</td><td>'+price+'</td></tr>';
   }).join('');
   host.innerHTML='<h3>Preços por loja</h3>'+current+'<h3>Compras e preços registados</h3><div class="table-wrap"><table class="u-table"><thead><tr><th>Data</th><th>Loja</th><th>Origem</th><th>Preço unitário</th></tr></thead><tbody>'+history+'</tbody></table></div>'+(rows.length>100?'<p>Mostramos os 100 registos mais recentes.</p>':'');
  };
  input.onchange=draw;host.onclick=e=>{const b=e.target.closest('[data-price-purchase]');if(b)CasaUI.openPurchase(b.dataset.pricePurchase);};draw();
 }
 function reserves(){
  const total=FinancePlus.reserves(data).assigned;
  const accountName=id=>data.accounts.find(a=>String(a.id)===String(id))?.name||'';
  const line=(name,saved,target,accountId,group)=>{
   const acc=accountName(accountId);
   const details=[acc?`Conta: ${esc(acc)}`:'Sem conta associada',group?`Grupo partilhado: ${esc(group)}`:''].filter(Boolean).join(' · ');
   return `<p><b>${esc(name)}</b> · ${eur(saved||0)} reservado de ${eur(target||0)} <small class="muted">(${details})</small></p>`;
  };
  form('Composição das reservas',
   '<p>Total reservado e deduplicado: <b>'+eur(total)+'</b></p>'+
   '<p>Estas atribuições identificam dinheiro nas contas e não se somam ao património. Planos na mesma conta com o mesmo grupo partilhado contam apenas uma vez pelo valor mais alto.</p>'+
   '<h3>Reservas ('+data.reserves.length+')</h3>'+
   (data.reserves.map(r=>line(r.name,r.saved,r.target,r.protectionAccountId,r.protectionGroup)).join('')||'<p class="muted">Sem reservas criadas.</p>')+
   '<h3>Objetivos ('+data.goals.length+')</h3>'+
   (data.goals.map(g=>line(g.name,g.current,g.target,g.protectionAccountId??g.accountId,g.protectionGroup)).join('')||'<p class="muted">Sem objetivos criados.</p>'),
   ()=>true,'','Fechar');
 }
 function refresh(){const add=(id,host,text,fn)=>{const target=document.querySelector(host);if(!target)return;let b=document.getElementById(id);if(!b){b=document.createElement('button');b.id=id;b.type='button';b.className='link-button';b.textContent=text;}target.append(b);b.onclick=fn;};add('balanceVariationButton','#balanceTrend','Explicar variação',variation);add('wealthContributionButton','#wealth .wealth-v3-composition','Ver composição',contribution);add('reserveEvidenceButton',document.querySelector('#plansHub .u-plan-list-heading')?'#plansHub .u-plan-list-heading':'#plansHub .u-head .u-actions','Ver reservas',reserves);}
 UILifecycle.register('productivity',{afterRender:refresh,afterNavigation:refresh},60);refresh();
 window.ProductivityUI={variation,forecast,contribution,casaPrices,reserves};
})();
