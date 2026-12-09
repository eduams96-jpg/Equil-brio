(() => {
 'use strict';
 const C=CasaFinance,L=CasaLife,$=(s,r=document)=>r.querySelector(s),c=()=>C.state(data);
 const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const eurFmt=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}),qtyFmt=new Intl.NumberFormat('pt-PT',{maximumFractionDigits:3});
 const eur=n=>eurFmt.format(n),qty=n=>qtyFmt.format(n);
 const day=(date,n)=>{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 const monday=(date=Finance.today())=>day(date,-((new Date(date+'T12:00:00').getDay()+6)%7));
 let week=monday(),priceProduct='',recipeFilter='all',recipeQuery='';
 const field=(label,name,value='',type='text',attrs='')=>`<label>${label}<input name="${name}" value="${esc(value)}" type="${type}" ${attrs}></label>`;
 const select=(label,name,rows,value='')=>`<label>${label}<select name="${name}">${rows.map(([id,text])=>`<option value="${esc(id)}" ${String(id)===String(value)?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
 const number=(label,name,value,min='0.001')=>field(label,name,value,'number',`required min="${min}" step="0.001"`);
 const empty=(title,text)=>`<div class="casa-empty"><strong>${title}</strong><p>${text}</p></div>`;
 const I=name=>window.InterfaceUI?.icon(name)||'';
 const header=(title,text,buttons='',icon='')=>`<div class="section-head cp-head${icon?' casa-pane-head':''}"><div${icon?' class="casa-pane-title"':''}>${icon?`<span class="casa-page-icon">${I(icon)}</span><div>`:''}<h2>${title}</h2>${text?'<p>'+text+'</p>':''}${icon?'</div>':''}</div><div class="casa-actions">${buttons}</div></div>`;
 const button=(id,text,primary=false)=>`<button type="button" id="${id}" class="${primary?'primary':'secondary'}">${text}</button>`;
 function foldTable(viewId, label){
  const host=$('#'+viewId), heading=[...host.querySelectorAll('h3')].find(node=>node.textContent.trim()===label), table=heading?.nextElementSibling;
  if(!heading||!table?.classList.contains('casa-table-wrap'))return;
  const disclosure=document.createElement('details');disclosure.className='casa-history-disclosure';
  const count=[...table.querySelectorAll('tbody tr')].filter(r=>!r.querySelector('td[colspan]')).length;
  const summary=document.createElement('summary');summary.innerHTML=`<span>${esc(label)}</span><small>${count} ${count===1?'registo':'registos'}</small>`;
  disclosure.append(summary,table);heading.replaceWith(disclosure);
 }
 function compactRecipeCards(){
  document.querySelectorAll('#casaRecipes .casa-product-card>ul:not(.cr-ingredients)').forEach(list=>{
   const count=list.querySelectorAll('li').length;if(count<=3)return;
   const details=document.createElement('details'),summary=document.createElement('summary');
   details.className='casa-card-details';summary.textContent=`${count} ingredientes`;list.replaceWith(details);details.append(summary,list);
  });
 }
 const product=id=>c().catalog.find(p=>p.id===id);
 function lotForm(id,defaults={}){const lot=c().stock.find(l=>l.id===id),products=c().catalog.filter(p=>!p.archived);if(!lot&&!products.length)return notice('Cria primeiro um produto.',true);
  const location=lot?(lot.location||''):(defaults.location??'Despensa');
  form(lot?'Editar lote':defaults.catalogId?'Repor stock · '+esc(product(defaults.catalogId).name):'Stock inicial',(!lot?select('Produto','lotProduct',products.map(p=>[p.id,p.name+' · '+p.unit]),defaults.catalogId)+number('Quantidade na unidade do produto','lotQty',1):`<p>${esc(product(lot.catalogId).name)} · ${qty(L.remaining(c(),lot))} ${esc(lot.unit)} disponíveis</p>`)+field('Local de destino (frigorífico, congelador, despensa…)','lotLocation',location,'text','maxlength="80"')+select('Estado da embalagem','lotOpened',[['no','Fechada'],['yes','Aberta']],lot?.opened?'yes':'no'),v=>commit(()=>L.lot(data,{id,catalogId:v.get('lotProduct'),qty:Number(v.get('lotQty')),location:v.get('lotLocation'),opened:v.get('lotOpened')==='yes'}),'Lote guardado.'),'Cada entrada manual cria um lote com a sua localização; não regista uma compra nem um pagamento. Para uma compra, usa Compras. Para corrigir um lote existente, usa “Acertar”.');
 }
 function stockForm(id,type){const lot=c().stock.find(l=>l.id===id),p=product(lot.catalogId),remaining=L.remaining(c(),lot);
  form(({consume:'Registar consumo',waste:'Registar desperdício',adjust:'Acertar quantidade'})[type],`<p>${esc(p.name)} · ${qty(remaining)} ${esc(p.unit)} disponíveis</p>`+number(type==='adjust'?`Quantidade real em stock (${esc(p.unit)})`:`Quantidade a retirar (${esc(p.unit)})`,'stockQty',type==='adjust'?remaining:Math.min(1,remaining),type==='adjust'?'0':'0.001')+select('Unidade da quantidade','stockInputUnit',(['kg','g'].includes(p.unit)?[['kg','kg'],['g','g']]:['L','ml','cl'].includes(p.unit)?[['L','L'],['ml','ml'],['cl','cl']]:[[p.unit,p.unit]]),p.unit)+field('Motivo / nota','stockNote','','text',`${type==='consume'?'':'required'} maxlength="500"`),v=>commit(()=>L.record(data,{lotId:id,type,qty:Number(v.get('stockQty'))===0?0:ProductivityFinance.unitQuantity(Number(v.get('stockQty')),v.get('stockInputUnit'),p.unit),note:v.get('stockNote')}),'Stock atualizado.'),'O histórico da compra mantém-se. Este registo altera apenas o stock.');
 }
 function policyForm(id){const p=product(id);form('Reposição · '+esc(p.name),number('Avisar quando o stock for igual ou inferior a ('+esc(p.unit)+')','minimum',p.minimum??0,'0')+number('Quantidade alvo ('+esc(p.unit)+')','target',p.target??1,'0'),v=>commit(()=>L.policy(data,id,Number(v.get('minimum')),Number(v.get('target'))),'Reposição configurada.'));}
 function needsForm(needs,title,refresh){if(!needs.length)return notice('Não há artigos em falta; o stock e a lista atual já cobrem as necessidades.');const expected=JSON.stringify(needs);form(title,`<ul>${needs.map(n=>`<li>${esc(product(n.catalogId).name)} · ${qty(n.qty)} ${esc(product(n.catalogId).unit)}</li>`).join('')}</ul>`,()=>{const now=refresh();if(JSON.stringify(now)!==expected)throw Error('As necessidades mudaram. Abre novamente a pré-visualização.');return commit(()=>L.queueNeeds(data,now),'Artigos adicionados à lista.');},'As quantidades já pendentes são descontadas. Será escolhida a loja com menor preço por unidade entre as configuradas.','Adicionar à lista');}
 function recipeForm(id){const r=c().recipes.find(r=>r.id===id),products=c().catalog.filter(p=>!p.archived||r?.ingredients.some(i=>i.catalogId===p.id)).sort((a,b)=>a.name.localeCompare(b.name,'pt-PT',{sensitivity:'base',numeric:true}));if(!products.length)return notice('Cria produtos antes da receita.',true);
  form(r?'Editar receita':'Nova receita',field('Nome','recipeName',r?.name,'text','required maxlength="160"')+field('Porções da receita','recipeServings',r?.servings||2,'number','required min="1" max="1000" step="1"')+'<label>Pesquisar ingredientes<input type="search" id="casaIngredientSearch" placeholder="Nome do produto"></label><div id="casaIngredientRows"></div>'+button('casaAddIngredient','+ Ingrediente')+`<label>Preparação e notas<textarea name="recipeNotes" maxlength="10000">${esc(r?.notes||'')}</textarea></label>`,v=>{const ingredients=[...document.querySelectorAll('.casa-ingredient-row')].map(row=>({catalogId:$('[name=ingredientProduct]',row).value,amount:Number($('[name=ingredientQty]',row).value),unit:$('[name=ingredientUnit]',row).value,per:row.perValue?.()}));return commit(()=>L.saveRecipe(data,{id,name:v.get('recipeName'),servings:Number(v.get('recipeServings')),notes:v.get('recipeNotes'),ingredients}),'Receita guardada.');},'Indica as quantidades totais da receita e escolhe a unidade de cada uma (por exemplo 50 g de um produto vendido ao kg, ou 2 un de bananas vendidas ao kg indicando quanto pesa cada uma). As porções serão ajustadas ao cozinhar.');
  const ingredientFilter=$('#casaIngredientSearch');
  const filterOptions=()=>{
   const match=PracticalFinance.norm(ingredientFilter.value);
   for(const sel of document.querySelectorAll('#casaIngredientRows select[name=ingredientProduct]'))
    for(const option of sel.options)option.hidden=option.value!==sel.value&&!PracticalFinance.norm(option.textContent).includes(match);
  };
  ingredientFilter.oninput=filterOptions;
  const add=ing=>{const row=document.createElement('div');row.className='casa-ingredient-row';const shown=ing?L.ingredientQty(ing,product(ing.catalogId).unit):null;row.innerHTML=select('Ingrediente','ingredientProduct',products.map(p=>[p.id,p.name]),ing?.catalogId||products.find(p=>!p.archived&&PracticalFinance.norm(p.name).includes(PracticalFinance.norm(ingredientFilter.value))&&!Array.from(document.querySelectorAll('#casaIngredientRows [name=ingredientProduct]')).some(sel=>sel.value===p.id))?.id)+number('Quantidade','ingredientQty',shown?.qty||1)+'<label>Unidade<select name="ingredientUnit"></select></label><button type="button" class="secondary casa-ingredient-remove">Remover</button><label class="casa-ingredient-per" hidden><span></span><input type="number" name="ingredientPer" min="0.000001" step="any" inputmode="decimal"></label>';
   const perBox=$('.casa-ingredient-per',row),perIn=$('[name=ingredientPer]',row),unitSel=()=>$('[name=ingredientUnit]',row);
   // Equivalência para unidades de outro tipo: pergunta sempre "1 un = x" (ou "1 <unidade do produto> = x <escolhida>"); internamente guarda unidades do produto por 1 unidade escolhida.
   const flip=(pu,u)=>u!=='un';
   const syncPer=(per)=>{const p=product($('[name=ingredientProduct]',row).value),u=unitSel().value,cross=!L.sameKind(u,p.unit);perBox.hidden=!cross;perIn.required=cross;if(!cross)return;const f=flip(p.unit,u);$('span',perBox).textContent=f?`Equivalência: 1 ${p.unit} = quantos ${u}?`:`Equivalência: 1 ${u} = quantos ${p.unit}?`;if(per>0)perIn.value=String(+(f?1/per:per).toPrecision(6));};
   row.perValue=()=>{if(perBox.hidden)return undefined;const p=product($('[name=ingredientProduct]',row).value),x=Number(perIn.value);return x>0?(flip(p.unit,unitSel().value)?1/x:x):undefined;};
   const units=(keep)=>{const p=product($('[name=ingredientProduct]',row).value),list=L.allUnits(p.unit),pick=keep&&list.includes(keep)?keep:({kg:'g',L:'ml'})[p.unit]||p.unit;unitSel().innerHTML=list.map(u=>`<option value="${esc(u)}" ${u===pick?'selected':''}>${esc(u)}</option>`).join('');perIn.value='';syncPer();};
   units(shown?.unit);syncPer(shown?.per);unitSel().onchange=()=>{perIn.value='';syncPer();};$('[name=ingredientProduct]',row).onchange=()=>units(unitSel().value);$('.casa-ingredient-remove',row).onclick=()=>row.remove();$('#casaIngredientRows').append(row);filterOptions();};
  $('#casaAddIngredient').type='button';$('#casaAddIngredient').onclick=()=>add();(r?.ingredients||[null]).forEach(add);
 }
 function prepareCook(id,servings,planId,templateMeal=null){const r=c().recipes.find(r=>r.id===id);try{const allocation=L.cookQuote(data,id,servings),expected=JSON.stringify(allocation),token=Finance.id();form('Preparar · '+esc(r.name),`<p>${servings} porções. Serão usados os seguintes lotes:</p><ul>${allocation.map(a=>{const l=c().stock.find(l=>l.id===a.lotId);return `<li>${esc(product(l.catalogId).name)} · ${qty(a.qty)} ${esc(l.unit)} · ${esc(l.location||'Sem localização')}</li>`;}).join('')}</ul>`,()=>commit(()=>{let targetPlanId=planId;if(!targetPlanId&&templateMeal){targetPlanId=L.plan(data,{date:templateMeal.date,meal:templateMeal.meal,recipeId:id,servings});}L.cook(data,{recipeId:id,servings,planId:targetPlanId,expected,token});},'Refeição preparada e stock descontado.'),'O consumo atualiza o stock.','Confirmar consumo');}catch(e){if($('#modal').open)throw e;notice(e.message,true);}}
 function cookForm(id){const r=c().recipes.find(r=>r.id===id);form('Cozinhar · '+esc(r.name),field('Porções','cookServings',r.servings,'number','required min="1" max="1000" step="1"'),v=>{prepareCook(id,Number(v.get('cookServings')));return false;},'Na próxima etapa vais conferir os lotes a consumir.','Ver consumo');}
 function planForm(id,preset={}){const p=c().plans.find(p=>p.id===id),recipes=c().recipes.filter(r=>!r.archived||r.id===p?.recipeId);if(!recipes.length)return notice('Cria primeiro uma receita.',true);form('Planear refeição',field('Data','mealDate',p?.date||preset.date||Finance.today(),'date','required')+select('Refeição','mealSlot',L.meals,p?.meal||preset.meal||'lunch')+select('Receita','mealRecipe',recipes.map(r=>[r.id,r.name]),p?.recipeId||preset.recipeId)+field('Porções','mealServings',p?.servings||preset.servings||recipes[0].servings,'number','required min="1" max="1000" step="1"'),v=>commit(()=>L.plan(data,{id,date:v.get('mealDate'),meal:v.get('mealSlot'),recipeId:v.get('mealRecipe'),servings:Number(v.get('mealServings'))}),'Refeição planeada.'));}
 const pantryViews=new Map();
 const stockIcon=name=>window.InterfaceUI?.icon(name)||'';
 const pantryPlace=lot=>String(lot.location||'').trim()||'Sem localização';
 const pantryQuantity=lots=>lots.reduce((total,row)=>total+Math.round(row.remaining*1000),0)/1000;

 function pantryLot(row,purchase){
  const {lot,remaining}=row;
  return `<article class="pantry-lot-row" data-stock-lot="${esc(lot.id)}">
    <div><strong>${qty(remaining)} ${esc(lot.unit)}</strong><small class="pantry-lot-state${lot.opened?' is-opened':''}">${lot.opened?'Aberta':'Fechada'}${!remaining?' · Esgotada':''}</small></div>
    ${purchase?`<p class="casa-lot-origin"><small>${esc(purchase.store)} · ${esc(dateLabel(purchase.date))}</small> <button type="button" class="link-button" data-lot-purchase="${esc(purchase.id)}">Ver compra</button></p>`:''}
    <div class="casa-actions"><button type="button" class="secondary" data-lot-consume="${esc(lot.id)}" ${remaining?'':'disabled'}>${stockIcon('minus')}Consumir</button><button type="button" class="secondary" data-lot-edit="${esc(lot.id)}">${stockIcon('edit')}Editar lote</button>
    <details class="pantry-lot-actions"><summary>Mais ações</summary><div class="casa-actions"><button type="button" class="secondary" data-lot-waste="${esc(lot.id)}" ${remaining?'':'disabled'}>Desperdício</button><button type="button" class="secondary" data-lot-adjust="${esc(lot.id)}">Acertar</button></div></details></div>
  </article>`;
 }

 function renderStock(){
  const state=c(),alerts=L.suggestions(data),host=$('#casaStock');
  if(!pantryViews.has(key))pantryViews.set(key,{query:'',mode:'active',place:'',opened:new Set(),history:false,eventType:''});
  const settings=pantryViews.get(key);
  const products=new Map(state.catalog.map(p=>[p.id,p]));
  const purchases=new Map(state.purchases.map(p=>[p.id,p]));
  const stock=new Map(state.stock.map(lot=>[lot.id,lot]));
  const lots=state.stock.flatMap(lot=>{
   const p=products.get(lot.catalogId);
   return p?[{lot,product:p,remaining:L.remaining(state,lot),place:pantryPlace(lot)}]:[];
  });
  const places=[...new Set(lots.map(row=>row.place))].sort((a,b)=>a.localeCompare(b,'pt-PT'));
  const activeLots=lots.filter(row=>row.remaining>0);
  if(!places.includes(settings.place))settings.place='';
  const actions=button('casaInitialStock',stockIcon('plus')+'Adicionar stock',true)+button('casaReplenish',stockIcon('recurring')+`Reposição sugerida (${alerts.length})`);
  host.innerHTML=`<div class="section-head cp-head casa-pane-head"><div class="casa-pane-title"><span class="casa-page-icon">${stockIcon('box')}</span><h2>Despensa</h2></div><div class="casa-actions">${actions}</div></div>
   <div class="pantry-overview"><div>${stockIcon('box')}<strong>${new Set(activeLots.map(row=>row.product.id)).size}</strong><span>Produtos com stock</span></div><div>${stockIcon('pin')}<strong>${new Set(activeLots.map(row=>row.place)).size}</strong><span>Locais com stock</span></div><div>${stockIcon('recurring')}<strong>${alerts.length}</strong><span>Sugestões de reposição</span></div></div>
   <div class="pantry-tools">
    <label>Pesquisar stock<span class="pantry-search">${stockIcon('search')}<input id="casaStockSearch" type="search" placeholder="Produto ou localização" value="${esc(settings.query)}"></span></label>
    <label>Mostrar<select id="casaStockFilter"><option value="active">Com stock</option><option value="all">Todos os lotes</option><option value="opened">Abertos</option></select></label>
    <div class="casa-pantry-locations" role="group" aria-label="Locais da despensa">${['',...places].map(place=>`<button type="button" class="secondary" data-pantry-place="${esc(place)}" aria-pressed="${place===settings.place}">${stockIcon(place?'pin':'all')}${esc(place||'Todos os locais')}</button>`).join('')}</div>
   </div>
   <div class="pantry-stock-status"><h3>Inventário</h3><span class="casa-stock-count" role="status"></span></div>
   <div class="pantry-products"></div>
   <details class="panel pantry-history" ${settings.history?'open':''}><summary>${stockIcon('history')}Histórico de saídas e acertos <small>${state.stockEvents.length} registos</small></summary>
    <div class="pantry-history-tools"><label>Operação<select name="pantryEventType"><option value="">Todas</option><option value="consume">Consumo</option><option value="waste">Desperdício</option><option value="adjust">Acerto</option><option value="return">Devolução</option></select></label></div><div class="pantry-timeline"></div>
   </details>`;
  const search=$('#casaStockSearch',host),mode=$('#casaStockFilter',host),list=$('.pantry-products',host);
  mode.value=settings.mode;
  const history=$('.pantry-history',host);
  history.ontoggle=()=>{if(history.isConnected)settings.history=history.open;};
  const eventType=$('[name=pantryEventType]',history);
  eventType.value=settings.eventType||'';
  const eventLabels={consume:'Consumo',waste:'Desperdício',adjust:'Acerto',return:'Devolução'};
  const drawHistory=()=>{
   const events=state.stockEvents.slice().reverse().filter(e=>!settings.eventType||e.type===settings.eventType).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,100);
   const groups=Map.groupBy(events,e=>e.date);
   $('.pantry-timeline',history).innerHTML=[...groups].map(([date,rows])=>`<section><h4>${dateLabel(date)}</h4><ul>${rows.map(e=>{
    const lot=stock.get(e.lotId),p=lot&&products.get(lot.catalogId);
    if(!p)return '';
    return `<li><div><strong>${esc(p.name)}</strong>${e.note?`<small>${esc(e.note)}</small>`:''}</div><span class="pantry-event-kind is-${esc(e.type)}">${eventLabels[e.type]||'Movimento'}</span><b class="${e.delta<0?'negative':e.delta>0?'positive':''}">${e.delta>0?'+':''}${qty(e.delta)} ${esc(lot.unit)}</b></li>`;
   }).join('')}</ul></section>`).join('')||'<p class="muted">Sem movimentos de stock para esta operação.</p>';
  };
  eventType.onchange=()=>{settings.eventType=eventType.value;drawHistory();};
  drawHistory();

  function paint(){
   const query=PracticalFinance.norm(settings.query),groups=new Map();
   for(const row of lots){
    if(settings.place&&row.place!==settings.place)continue;
    if(settings.mode!=='all'&&row.remaining<=0||settings.mode==='opened'&&!row.lot.opened)continue;
    if(!PracticalFinance.norm([row.product.name,row.product.brand,row.place].filter(Boolean).join(' ')).includes(query))continue;
    if(!groups.has(row.product.id))groups.set(row.product.id,{product:row.product,lots:[],locations:new Map()});
    const group=groups.get(row.product.id);
    group.lots.push(row);
    if(!group.locations.has(row.place))group.locations.set(row.place,[]);
    group.locations.get(row.place).push(row);
   }
   const visible=[...groups.values()].sort((a,b)=>a.product.name.localeCompare(b.product.name,'pt-PT'));
   const totalLots=visible.reduce((sum,g)=>sum+g.lots.length,0);
   $('.casa-stock-count',host).textContent=`${visible.length} ${visible.length===1?'produto':'produtos'} · ${totalLots} ${totalLots===1?'lote':'lotes'}`;
   list.innerHTML=visible.map(group=>{
    const p=group.product;
    const remaining=pantryQuantity(group.lots),opened=group.lots.filter(row=>row.lot.opened&&row.remaining>0).length;
    return `<section class="panel pantry-product" data-pantry-product="${esc(p.id)}"><header><div class="pantry-product-label"><span class="pantry-product-icon">${stockIcon(['L','ml'].includes(p.unit)?'drop':'box')}</span><div><h3>${esc(p.name)}</h3><small>${p.brand?esc(p.brand)+' · ':''}${group.lots.length} ${group.lots.length===1?'lote':'lotes'}${opened?' · '+opened+' '+(opened===1?'aberto':'abertos'):''}</small></div></div><span class="pantry-amount"><strong>${qty(remaining)}</strong> ${esc(p.unit)}<small>${remaining?'Disponível':'Esgotado'}</small></span></header>
     ${[...group.locations].sort(([a],[b])=>a.localeCompare(b,'pt-PT')).map(([place,rows])=>{
      const groupKey=JSON.stringify([p.id,place]),available=rows.filter(row=>row.remaining>0);
      const consume=available.length===1?available[0].lot.id:'';
      return `<div class="pantry-location"><div class="pantry-location-line"><span>${stockIcon('pin')}${esc(place)} <strong>${qty(pantryQuantity(rows))} ${esc(p.unit)}</strong></span>
       <div class="casa-actions"><button type="button" class="primary" data-pantry-consume="${esc(consume)}" ${available.length?'':'disabled'}>${stockIcon('minus')}Consumir</button><button type="button" class="secondary" data-pantry-replenish="${esc(p.id)}" data-pantry-location="${esc(rows[0].lot.location||'')}" ${p.archived?'disabled':''}>${stockIcon('plus')}Repor</button></div></div>
       <details class="pantry-lots" data-pantry-lots="${esc(groupKey)}" ${settings.opened.has(groupKey)?'open':''}><summary>Ver ${rows.length} ${rows.length===1?'lote':'lotes'}</summary>
       ${rows.map(row=>pantryLot(row,purchases.get(row.lot.purchaseId))).join('')}</details></div>`;
     }).join('')}</section>`;
   }).join('')||empty(lots.length?'Nenhum stock corresponde aos filtros':'A despensa está vazia',lots.length?'Experimenta outro local ou pesquisa.':'Adiciona stock ou conclui uma compra do catálogo.');
   window.CasaCompleteUI?.enhanceStock(list,stock);
   for(const details of list.querySelectorAll('[data-pantry-lots]'))details.ontoggle=()=>{
    if(!details.isConnected)return;
    const id=details.dataset.pantryLots;
    if(details.open)settings.opened.add(id);
    else settings.opened.delete(id);
   };
  }
  search.oninput=()=>{settings.query=search.value;paint();};
  mode.onchange=()=>{settings.mode=mode.value;paint();};
  for(const control of host.querySelectorAll('[data-pantry-place]'))control.onclick=()=>{
   settings.place=control.dataset.pantryPlace;
   for(const other of host.querySelectorAll('[data-pantry-place]'))other.setAttribute('aria-pressed',String(other===control));
   paint();
  };
  $('#casaInitialStock',host).onclick=()=>lotForm();
  $('#casaReplenish',host).onclick=()=>needsForm(L.suggestions(data),'Reposição sugerida',()=>L.suggestions(data));
  list.onclick=event=>{
   const button=event.target.closest('button');
   if(!button)return;
   const d=button.dataset;
   if(d.pantryConsume!==undefined){
    if(d.pantryConsume){stockForm(d.pantryConsume,'consume');return;}
    const lots=button.closest('.pantry-location').querySelector('.pantry-lots');
    lots.open=true;
    lots.querySelector('[data-lot-consume]:not(:disabled)')?.focus();
   }
   if(d.pantryReplenish)lotForm(undefined,{catalogId:d.pantryReplenish,location:d.pantryLocation});
   if(d.lotConsume)stockForm(d.lotConsume,'consume');
   if(d.lotEdit)lotForm(d.lotEdit);
   if(d.lotWaste)stockForm(d.lotWaste,'waste');
   if(d.lotAdjust)stockForm(d.lotAdjust,'adjust');
   if(d.lotPurchase)window.CasaUI?.openPurchase?.(d.lotPurchase);
  };
  paint();
 }
 function removeRecipe(id) {
  const r=c().recipes.find(r=>r.id===id&&!r.archived);
  if(!r)return;
  form('Eliminar receita','<p>Eliminar <strong>'+esc(r.name)+'</strong> do catálogo de receitas?</p><p>As refeições já planeadas, a lista de compras e o histórico ficam guardados. A semana-tipo deixa de sugerir esta receita.</p>',
   ()=>commit(()=>L.removeRecipe(data,id),'Receita retirada do catálogo.'),'','Eliminar receita');
 }
 function renderRecipes(){const state=c(),recipes=state.recipes.filter(r=>!r.archived),I=n=>window.InterfaceUI?.icon?InterfaceUI.icon(n):'';
  const info=recipes.map(r=>{let missing=[];try{missing=L.requirements(data,r.id,r.servings).filter(x=>x.missing>0);}catch{missing=[];}return {r,missing};});
  const ready=info.filter(x=>!x.missing.length).length,q=recipeQuery.trim().toLocaleLowerCase('pt');
  const visible=info.filter(({r,missing})=>(recipeFilter==='all'||(recipeFilter==='ready'?!missing.length:missing.length))&&(!q||(r.name+' '+r.ingredients.map(i=>product(i.catalogId)?.name||'').join(' ')).toLocaleLowerCase('pt').includes(q)));
  const hue=s=>{let h=0;for(const ch of String(s||''))h=(h*31+ch.charCodeAt(0))%360;return h;};
  const tile=(tone,icon,label,value,note)=>`<article class="ch-tile is-${tone}"><span class="ch-tile-icon">${I(icon)}</span><div><span>${label}</span><strong>${value}</strong><small>${note}</small></div></article>`;
  const recipeContent=()=>{
   const cards=visible.map(({r,missing})=>`<article class="casa-product-card cr-card ${missing.length?'is-missing':'is-ready'}"><header class="cr-band" style="--h:${hue(r.name)}"><span>${I('meal')}</span><em>${missing.length?'Faltam '+missing.length:'Disponível'}</em></header><h3>${esc(r.name)}</h3><p class="cr-meta">${r.servings} porções · ${r.ingredients.length} ${r.ingredients.length===1?'ingrediente':'ingredientes'}</p><ul class="cr-ingredients">${r.ingredients.map(i=>{const p=product(i.catalogId),m=missing.some(x=>x.catalogId===i.catalogId);const s=p?L.ingredientQty(i,p.unit):{qty:i.qty,unit:''};return `<li class="${m?'is-missing':''}">${esc(p?.name||'Produto')} · ${qty(s.qty)} ${esc(s.unit)}</li>`;}).join('')}</ul>${r.notes?`<p class="casa-recipe-notes">${esc(r.notes)}</p>`:''}<div class="casa-actions"><button type="button" class="secondary" data-recipe-edit="${esc(r.id)}">Editar</button><button type="button" class="secondary" data-recipe-remove="${esc(r.id)}">Eliminar</button><button type="button" class="secondary" data-recipe-missing="${esc(r.id)}" ${missing.length?'':'disabled'}>Falta à lista</button><button type="button" class="primary" data-recipe-cook="${esc(r.id)}">Cozinhar</button></div></article>`).join('');
   return cards||(recipes.length?`<div class="casa-empty cr-empty">${I('search')}<strong>Nenhuma receita com estes filtros</strong><p>Altera a pesquisa ou o filtro.</p></div>`:`<div class="casa-empty cr-empty">${I('meal')}<strong>Cria a tua primeira receita</strong><p>Adiciona os ingredientes do catálogo e as quantidades da receita. Depois podes planear refeições e juntar o que falta à lista.</p></div>`);
  };
  const wireRecipeCards=()=>{
   for(const b of document.querySelectorAll('#casaRecipes [data-recipe-remove]'))b.onclick=()=>removeRecipe(b.dataset.recipeRemove);
   document.querySelectorAll('[data-recipe-edit]').forEach(b=>b.onclick=()=>recipeForm(b.dataset.recipeEdit));
   document.querySelectorAll('[data-recipe-cook]').forEach(b=>b.onclick=()=>cookForm(b.dataset.recipeCook));
   document.querySelectorAll('[data-recipe-missing]').forEach(b=>b.onclick=()=>{const r=c().recipes.find(r=>r.id===b.dataset.recipeMissing);const get=()=>L.requirements(data,r.id,r.servings).filter(x=>x.missing>0).map(x=>({catalogId:x.catalogId,qty:x.missing}));needsForm(get(),'Ingredientes em falta',get);});
  };
  $('#casaRecipes').innerHTML=header('Receitas','Ingredientes ligados ao catálogo e consumo ajustado às porções.',button('casaNewRecipe','+ Receita',true))+
   (recipes.length?`<div class="cp-tiles cr-tiles">${tile('blue','star','Receitas',recipes.length,'guardadas neste espaço')}${tile('green','check','Posso cozinhar',ready,'com o stock atual')}${tile(recipes.length-ready?'amber':'green','cart','Faltam ingredientes',recipes.length-ready,'junta-os à lista num clique')}${tile('purple','meal','Planeadas esta semana',L.weekPlans(data,monday(),day(monday(),6)).length,'refeições com receita')}</div>
   <div class="cs-toolbar cr-toolbar"><div class="cs-pills" role="group" aria-label="Mostrar receitas">${[['all','Todas',info.length],['ready','Posso cozinhar',ready],['missing','Faltam ingredientes',info.length-ready]].map(([id,label,n])=>`<button type="button" class="${recipeFilter===id?'active':''}" data-recipe-filter="${id}" aria-pressed="${recipeFilter===id}">${label}<small>${n}</small></button>`).join('')}</div><label class="cs-search">${I('search')}<input id="casaRecipeSearch" type="search" placeholder="Pesquisar receita ou ingrediente" value="${esc(recipeQuery)}" aria-label="Pesquisar receitas"></label></div>`:'')+
   `<div id="casaRecipeGrid" class="casa-card-grid cr-grid">${recipeContent()}</div>`;
  wireRecipeCards();
  $('#casaNewRecipe').onclick=()=>recipeForm();
  document.querySelectorAll('[data-recipe-filter]').forEach(b=>b.onclick=()=>{recipeFilter=b.dataset.recipeFilter;renderRecipes();window.CasaDailyUI?.render?.('casaRecipes');});
  const search=$('#casaRecipeSearch');if(search)search.oninput=e=>{recipeQuery=e.target.value;const fq=recipeQuery.trim().toLocaleLowerCase('pt'),grid=$('#casaRecipeGrid');if(grid){const filtered=info.filter(({r,missing})=>(recipeFilter==='all'||(recipeFilter==='ready'?!missing.length:missing.length))&&(!fq||(r.name+' '+r.ingredients.map(i=>product(i.catalogId)?.name||'').join(' ')).toLocaleLowerCase('pt').includes(fq)));grid.innerHTML=filtered.map(({r,missing})=>`<article class="casa-product-card cr-card ${missing.length?'is-missing':'is-ready'}"><header class="cr-band" style="--h:${hue(r.name)}"><span>${I('meal')}</span><em>${missing.length?'Faltam '+missing.length:'Disponível'}</em></header><h3>${esc(r.name)}</h3><p class="cr-meta">${r.servings} porções · ${r.ingredients.length} ${r.ingredients.length===1?'ingrediente':'ingredientes'}</p><ul class="cr-ingredients">${r.ingredients.map(i=>{const p=product(i.catalogId),m=missing.some(x=>x.catalogId===i.catalogId);const s=p?L.ingredientQty(i,p.unit):{qty:i.qty,unit:''};return `<li class="${m?'is-missing':''}">${esc(p?.name||'Produto')} · ${qty(s.qty)} ${esc(s.unit)}</li>`;}).join('')}</ul>${r.notes?`<p class="casa-recipe-notes">${esc(r.notes)}</p>`:''}<div class="casa-actions"><button type="button" class="secondary" data-recipe-edit="${esc(r.id)}">Editar</button><button type="button" class="secondary" data-recipe-remove="${esc(r.id)}">Eliminar</button><button type="button" class="secondary" data-recipe-missing="${esc(r.id)}" ${missing.length?'':'disabled'}>Falta à lista</button><button type="button" class="primary" data-recipe-cook="${esc(r.id)}">Cozinhar</button></div></article>`).join('')||`<div class="casa-empty cr-empty">${I('search')}<strong>Nenhuma receita com estes filtros</strong><p>Altera a pesquisa ou o filtro.</p></div>`;wireRecipeCards();window.CasaDailyUI?.render?.('casaRecipes');}else renderRecipes();};}
 let mealView='today',mealSpace='',mealDate='';
 function renderMeals(){
  if(mealSpace!==key){mealSpace=key;mealView='today';mealDate='';week=monday();}
  const host=$('#casaMeals'),state=c(),activeRecipes=state.recipes.filter(r=>!r.archived);
  const today=Finance.today(),todayView=mealView==='today',end=day(week,6),tpl=state.weekTemplate;
  const selectedDay=mealDate||today,from=todayView?selectedDay:week,to=todayView?selectedDay:end;
  const plans=L.weekPlans(data,from,to),recipeNames=new Map(state.recipes.map(recipe=>[recipe.id,recipe.name]));
  const slots=new Map(plans.map(plan=>[plan.date+'|'+plan.meal,plan]));
  let needs=[];try{needs=L.planNeeds(data,from,to);}catch{needs=[];}
  const label=d=>new Date(d+'T12:00:00').toLocaleDateString('pt-PT',{day:'numeric',month:'short'});
  const capitalise=text=>text.charAt(0).toUpperCase()+text.slice(1);
  const dateLabels=date=>{
   const when=new Date(date+'T12:00:00');
   return [capitalise(when.toLocaleDateString('pt-PT',{weekday:'long'})),todayView?label(date):when.getDate()];
  };
  const periods=[['today',todayView&&selectedDay!==today?'Dia':'Hoje','clock'],['week','Semana','calendar']];
  const switcher=`<div class="cat-seg" role="group" aria-label="Vista de refeições">${periods.map(([id,text,icon])=>`<button type="button" class="${mealView===id?'active':''}" data-meal-view="${id}" aria-pressed="${mealView===id}">${I(icon)}${text}</button>`).join('')}</div>`;
  const weekTools=todayView?'':`<details class="meal-week-tools"><summary>${I('recurring')}Semana-tipo</summary><div>
   ${tpl?`<p>Ativa desde ${label(tpl.since)}</p>`:''}
   ${button('casaWeekTemplate',tpl?'Atualizar com esta semana':'Repetir esta semana')}
   ${tpl?button('casaWeekTemplateOff','Deixar de repetir'):''}</div></details>`;
  const actions=button('casaNewMeal',I('plus')+'Planear refeição',true)+button('casaMealShopping',I('cart')+(todayView?'Ingredientes do dia à lista':'Ingredientes da semana à lista'))+weekTools;
  const periodHead=todayView?`<div class="meal-day-controls"><button type="button" class="secondary" data-meal-day-step="-1" aria-label="Dia anterior">${I('chevron-left')}</button><label>Dia<input id="casaMealDate" type="date" value="${selectedDay}"></label><button type="button" class="secondary" data-meal-day-step="1" aria-label="Dia seguinte">${I('chevron-right')}</button>${selectedDay!==today?'<button type="button" class="secondary" data-meal-today>Voltar a hoje</button>':''}</div>`:`<div class="cm-weekbar"><button type="button" class="secondary" data-week-step="-7" aria-label="Semana anterior">${I('chevron-left')}</button><div><b>${label(week)} — ${label(end)}</b><small>${week<=today&&today<=end?'Esta semana':week>today?'Semana futura':'Semana passada'}</small></div><button type="button" class="secondary" data-week-step="7" aria-label="Semana seguinte">${I('chevron-right')}</button><button type="button" class="secondary" data-week-today>Semana atual</button><label class="casa-search-label">Semana a partir de<input id="casaWeek" type="date" value="${week}"></label></div>`;
  const days=(todayView?[selectedDay]:Array.from({length:7},(_,i)=>day(week,i))).map(date=>{
   const [dayName,dayNumber]=dateLabels(date);
   const dayPlans=L.meals.filter(([meal])=>todayView||meal==='lunch'||meal==='dinner'||slots.has(date+'|'+meal)).map(([meal,mealName])=>{
    const p=slots.get(date+'|'+meal);
    const label=`<b class="meal-slot-label">${I('meal')}${mealName}</b>`;
    if(!p)return `<section class="cm-slot is-open-slot">${label}${activeRecipes.length?`<button type="button" class="secondary cm-day-add" data-plan-new="${date}|${meal}" aria-label="Planear ${esc(mealName.toLocaleLowerCase('pt'))}">${I('plus')}Planear</button>`:'<p>Por planear</p>'}</section>`;
    return `<section class="casa-meal cm-slot ${p.done?'is-done':'is-planned'}">${label}<p>${esc(recipeNames.get(p.recipeId)||'Receita removida')}<small>${p.servings} ${p.servings===1?'porção':'porções'}${p.template?' · Semana-tipo':''}</small></p>${p.done?`<span class="casa-connection">${I('check')}Preparada</span>`:`<div class="casa-actions"><button type="button" class="primary" data-plan-cook="${esc(p.id)}">Preparar</button><button type="button" class="secondary" data-plan-edit="${esc(p.id)}" aria-label="Editar refeição" title="Editar">${I('edit')}</button><button type="button" class="secondary" data-plan-remove="${esc(p.id)}" aria-label="Remover refeição" title="Remover">${I('trash')}</button></div>`}</section>`;
   });
   return `<article class="casa-product-card cm-day${date===today?' is-today':''}${date<today?' is-past':''}"><h3><b>${dayNumber}</b><small>${dayName}</small></h3><div class="cm-day-agenda">${dayPlans.join('')}</div></article>`;
  }).join('');
  const prepared=plans.filter(plan=>plan.done).length;
  host.dataset.mealView=mealView;
  host.innerHTML=header('Refeições','',actions,'meal')+`<div class="meal-toolbar">${switcher}<div class="meal-counts"><span>${plans.length} ${plans.length===1?'planeada':'planeadas'}</span><span>${prepared} ${prepared===1?'preparada':'preparadas'}</span>${needs.length?`<span>${needs.length} ${needs.length===1?'ingrediente':'ingredientes'} em falta</span>`:''}</div></div>`+
   periodHead+(activeRecipes.length?'':`<section class="panel cm-norecipes"><p><b>Ainda não tens receitas</b>Cria uma receita para a poderes planear.</p><button type="button" class="primary" data-cm-new-recipe>+ Criar receita</button></section>`)+
   `<div class="casa-meal-grid cm-grid cm-agenda">${days}</div>`+
   (needs.length?`<section class="panel cm-needs"><div class="cm-needs-head"><h3>Ingredientes em falta ${todayView?(selectedDay===today?'hoje':'neste dia'):'esta semana'}</h3><button type="button" class="secondary" data-week-needs>Juntar à lista</button></div><div class="cm-chips">${needs.map(n=>{const p=product(n.catalogId);return `<span>${esc(p?.name||'Produto')} · ${qty(n.qty)} ${esc(p?.unit||'')}</span>`;}).join('')}</div></section>`:'');
  const refreshMeals=()=>{renderMeals();window.CasaCompleteUI?.enhanceMeals();window.CasaDailyUI?.render?.('casaMeals');};
  const reweek=value=>{week=monday(value);refreshMeals();};
  for(const toggle of host.querySelectorAll('[data-meal-view]'))toggle.onclick=()=>{
   mealView=toggle.dataset.mealView;if(mealView==='today')mealDate='';refreshMeals();host.querySelector(`[data-meal-view=${mealView}]`)?.focus({preventScroll:true});
  };
  const selectMealDay=(date,focusTarget)=>{mealDate=date;week=monday(date);refreshMeals();$(focusTarget,host)?.focus({preventScroll:true});};
  $('#casaMealDate',host)?.addEventListener('change',e=>{if(Finance.validDate(e.target.value))selectMealDay(e.target.value,'#casaMealDate');});
  for(const control of host.querySelectorAll('[data-meal-day-step]'))control.onclick=()=>selectMealDay(day(selectedDay,Number(control.dataset.mealDayStep)),`[data-meal-day-step="${control.dataset.mealDayStep}"]`);
  $('[data-meal-today]',host)?.addEventListener('click',()=>selectMealDay(today,'#casaMealDate'));
  $('#casaWeek',host)?.addEventListener('change',e=>{if(Finance.validDate(e.target.value))reweek(e.target.value);});
  for(const control of host.querySelectorAll('[data-week-step]'))control.onclick=()=>reweek(day(week,Number(control.dataset.weekStep)));
  $('[data-week-today]',host)?.addEventListener('click',()=>reweek(today));
  $('#casaNewMeal',host).onclick=()=>planForm(undefined,{date:todayView?selectedDay:today>=week&&today<=end?today:week});
  const weekNeeds=()=>{const get=()=>L.planNeeds(data,from,to);needsForm(get(),todayView?'Ingredientes do dia':'Ingredientes da semana',get);};
  $('#casaMealShopping',host).onclick=weekNeeds;$('[data-week-needs]',host)?.addEventListener('click',weekNeeds);
  $('[data-cm-new-recipe]',host)?.addEventListener('click',()=>{navigate('casaRecipes');recipeForm();});
  for(const control of host.querySelectorAll('[data-plan-new]'))control.onclick=()=>{
   const [date,meal]=control.dataset.planNew.split('|');planForm(undefined,{date,meal});
  };
  const tplOf=id=>{if(!id.startsWith('tpl|'))return null;const [,date,meal]=id.split('|');return L.weekPlans(data,date,date).find(p=>p.meal===meal&&p.template)||null;};
  for(const b of host.querySelectorAll('[data-plan-edit]'))b.onclick=()=>{const t=tplOf(b.dataset.planEdit);t?planForm(undefined,t):planForm(b.dataset.planEdit);};
  for(const b of host.querySelectorAll('[data-plan-remove]'))b.onclick=()=>{
   const t=tplOf(b.dataset.planRemove);
   if(t)form('Saltar este dia','<p>A refeição mantém-se nos outros dias da semana-tipo.</p>',()=>commit(()=>L.skipTemplate(data,t.date,t.meal)),'','Saltar');
   else form('Remover refeição','<p>A refeição sairá do planeamento.</p>',()=>commit(()=>L.plan(data,{id:b.dataset.planRemove,remove:true})),'','Remover');
  };
  for(const b of host.querySelectorAll('[data-plan-cook]'))b.onclick=()=>{
   const t=tplOf(b.dataset.planCook);
   if(t){if(!Finance.validDate(t.date))return notice('Data da refeição inválida.',true);return prepareCook(t.recipeId,t.servings,null,t);}
   const p=c().plans.find(p=>p.id===b.dataset.planCook);if(p)prepareCook(p.recipeId,p.servings,p.id);
  };
  $('#casaWeekTemplate',host)?.addEventListener('click',()=>form('Semana-tipo','<p>As refeições planeadas nesta semana repetem-se nos mesmos dias das semanas seguintes.</p>',()=>commit(()=>L.saveTemplate(data,week),'Semana-tipo guardada.'),'','Repetir'));
  $('#casaWeekTemplateOff',host)?.addEventListener('click',()=>form('Deixar de repetir','<p>As refeições já planeadas ou preparadas mantêm-se.</p>',()=>commit(()=>L.clearTemplate(data),'Semana-tipo desligada.'),'','Deixar de repetir'));
 }
 let priceMode='',priceSearch='',priceOnlyMissing=false,priceOnlyStale=false,pricePage=0,priceSpace='';
 const priceNarrow=matchMedia('(max-width: 760px)');
 const priceEdits=new Map(),pricePageSize=40;
 priceNarrow.addEventListener('change',()=>{if(view==='casaPrices'&&!priceMode&&!priceEdits.size)renderPrices();});
 const pricePer=comparison=>window.CasaCatalogUI.formatUnitPrice(comparison.per,1,comparison.label);
 const pricePackage=(row,product)=>C.storedOfferPackage(row,product.unit)?.spec||qty(row.packageQty)+' '+product.unit;
 const equivalentPrice=(a,b)=>a.label===b.label&&Math.abs(a.per-b.per)<1e-9;
 function renderPrices(){if(priceSpace!==key){priceEdits.clear();priceSearch='';priceOnlyMissing=false;priceOnlyStale=false;pricePage=0;priceProduct='';priceMode='';priceSpace=key;}const state=c(),host=$('#casaPrices');
  const mode=priceMode||(priceNarrow.matches&&!priceEdits.size?'product':'table');
  host.dataset.priceView=mode;
  const seg=`<div class="cat-seg price-view-switch" role="group" aria-label="Vista de preços">${[['table','Tabela de preços','list'],['product','Por produto','box']].map(([id,l,icon])=>`<button type="button" class="${mode===id?'active':''}" data-price-mode="${id}" aria-pressed="${mode===id}">${I(icon)}${l}</button>`).join('')}</div>`;
  if(mode==='table'){renderPriceTable(state,host,seg);return;}
  if(!state.catalog.some(p=>p.id===priceProduct))priceProduct=state.catalog.find(p=>!p.archived)?.id||state.catalog[0]?.id||'';
  const p=product(priceProduct);
  const {offers,best}=p?C.compareOffers(L.prices(data,p.id),p.unit):{offers:[]};
  const history=p?[...state.priceHistory.filter(h=>h.catalogId===p.id),...state.purchases.flatMap(r=>r.items.filter(i=>i.catalogId===p.id).map(i=>({...i,storeId:r.storeId,date:r.date,source:'compra'})))].sort((a,b)=>b.date.localeCompare(a.date)):[];
  const cards=offers.map(o=>{
    const wins=offers.length>1&&best&&equivalentPrice(o.comparison,best.comparison);
    const comparison=best&&offers.length>1?(wins?'Melhor preço unitário':`+${Math.round((o.comparison.per/best.comparison.per-1)*100)}% face ao mais barato`):'';
    const isOld=!o.date||o.date<day(Finance.today(),-90);
    return `<article class="casa-product-card casa-price-card${wins?' is-best':''}"><header><span class="casa-page-icon">${I('store')}</span><h3>${esc(state.stores.find(s=>s.id===o.storeId).name)}</h3>${comparison?`<span class="casa-connection ${wins?'is-best':'is-other'}">${comparison}</span>`:''}</header>
      <div class="cp-price-facts"><div><small>Por unidade de medida</small><strong>${pricePer(o.comparison)}</strong></div><div><small>Por embalagem</small><b>${eur(o.price)}</b><span>${esc(pricePackage(o,p))}</span></div></div>
      <p class="cp-price-date${isOld?' is-old':''}">${I(isOld?'clock':'check')}${o.date?`Confirmado em ${dateLabel(o.date)}${isOld?' · há mais de 90 dias':''}`:'Sem data de confirmação'}</p></article>`;
  }).join('');
  const historyRows=history.map(h=>`<tr><td>${dateLabel(h.date)}</td><td>${esc(state.stores.find(s=>s.id===h.storeId)?.name||'')}</td><td>${esc(pricePackage(h,p))}</td><td>${eur(h.price)}</td><td>${h.packageQty>0?pricePer(C.offerComparison(h,p.unit)):'—'}</td><td>${esc(h.source)}</td></tr>`).join('');
  host.innerHTML=header('Preços','',seg,'tag')+(p?`<div class="cat-toolbar price-product-tools">${select('Produto','priceProduct',state.catalog.filter(x=>!x.archived||x.id===p.id).slice().sort((a,b)=>a.name.localeCompare(b.name,'pt')).map(p=>[p.id,p.name]),p.id)}<button type="button" class="secondary" data-price-edit-product="${esc(p.id)}">${I('edit')}Editar preços deste produto</button>${best?`<div class="price-best-summary">${I('tag')}<span>Melhor preço unitário<strong>${pricePer(best.comparison)} · ${esc(state.stores.find(s=>s.id===best.storeId)?.name||'')}</strong></span></div>`:''}</div>
   ${offers.length&&!best?'<p>Usa medidas do mesmo tipo para comparar os preços das lojas.</p>':''}<div class="casa-card-grid cat-price-cards">${cards||empty('Ainda não há preços','Usa a tabela de preços ou edita o produto.')}</div>
   <h3>Histórico</h3><div class="casa-table-wrap"><table class="casa-life-table"><thead><tr><th>Data</th><th>Loja</th><th>Embalagem</th><th>Preço</th><th>Preço unitário</th><th>Origem</th></tr></thead><tbody>${historyRows||'<tr><td colspan="6">Sem histórico.</td></tr>'}</tbody></table></div>`:empty('Sem produtos','Cria produtos e configura preços por loja.'));
  bindPriceMode(host);if(p){foldTable('casaPrices','Histórico');$('[name=priceProduct]',host).onchange=e=>{priceProduct=e.target.value;renderPrices();};$('[data-price-edit-product]',host).onclick=()=>window.CasaCatalogUI?.productForm(p.id);}}
 function bindPriceMode(host){
  host.querySelectorAll('[data-price-mode]').forEach(b=>b.onclick=()=>{const mode=b.dataset.priceMode;if(mode===host.dataset.priceView){priceMode=mode;return;}if(priceEdits.size&&!confirm('Tens alterações por guardar na tabela. Sair sem guardar?'))return;priceEdits.clear();priceMode=mode;renderPrices();host.querySelector(`[data-price-mode=${mode}]`)?.focus({preventScroll:true});});
  const history=document.createElement('button');
  history.id='casaPriceEvidenceButton';history.type='button';history.className='secondary';history.innerHTML=I('history')+'Comparar com histórico';
  history.onclick=()=>window.ProductivityUI?.casaPrices();
  $('.section-head .casa-actions',host).append(history);
 }
 // perUnit movido para antes de renderPrices().
 function renderPriceTable(state,host,seg){
   const storeCounts=new Map(state.stores.map(s=>[s.id,0]));
   for(const p of state.catalog)for(const sid of Object.keys(p.offers||{}))storeCounts.set(sid,(storeCounts.get(sid)||0)+1);
   const stores=state.stores.filter(s=>!s.archived).sort((a,b)=>(storeCounts.get(b.id)||0)-(storeCounts.get(a.id)||0)||a.name.localeCompare(b.name,'pt'));
   const defaultQty=p=>{const qs=Object.values(p.offers||{}).map(o=>o.packageQty).filter(n=>n>0);if(!qs.length)return 1;const freq=new Map();for(const n of qs)freq.set(n,(freq.get(n)||0)+1);return [...freq].sort((a,b)=>b[1]-a[1])[0][0];};
   const drawPriceBody=currentState=>{
    const q=priceSearch.trim().toLocaleLowerCase('pt');
    const cutoff=day(Finance.today(),-90);
    const products=currentState.catalog.filter(p=>{
     if(p.archived||q&&![p.name,p.brand].some(x=>String(x||'').toLocaleLowerCase('pt').includes(q)))return false;
     const offers=stores.map(s=>p.offers?.[s.id]).filter(Boolean);
     if(priceOnlyMissing)return !offers.length||offers.some(o=>!(o.price>0));
     if(priceOnlyStale)return offers.some(o=>o.price>0&&(!o.date||o.date<cutoff));
     return true;
    }).sort((a,b)=>a.name.localeCompare(b.name,'pt'));
    const lastPage = Math.max(0, Math.ceil(products.length / pricePageSize) - 1);
    pricePage = Math.max(0, Math.min(pricePage, lastPage));
    const start = pricePage * pricePageSize;
    const pageProducts = products.slice(start, start + pricePageSize);
    const keyOf=(pid,sid)=>pid+'|'+sid;
    const defaultQtys=new Map(pageProducts.map(p=>[p.id,defaultQty(p)]));
    const rowOffers=p=>stores.map(store=>{
      const saved=p.offers?.[store.id],key=keyOf(p.id,store.id),edited=priceEdits.has(key);
      const value=edited?priceEdits.get(key):saved?.price||'';
      return {...saved,storeId:store.id,key,saved,edited,value,price:Number(value),packageQty:saved?.packageQty||defaultQtys.get(p.id)||1};
    });
    const rowBest=(offers,p)=>{
      const {offers:priced,best}=C.compareOffers(offers,p.unit);
      return priced.length>1?best:null;
    };
    function cellStatus(p,offer,best){
      const compare=offer.price>0?C.offerComparison(offer,p.unit):null;
      const winner=compare&&best&&equivalentPrice(compare,best.comparison);
      const old=offer.saved?.price>0&&!offer.edited&&(!offer.date||offer.date<cutoff);
      const missing=offer.saved&&!(offer.price>0)&&!offer.edited;
      const cls='pt-cell'+(offer.saved?'':' is-new')+(offer.edited?' is-edited':'')+(winner?' is-best':'')+(missing?' is-missing':'')+(old?' is-old':'');
      const packaging=pricePackage(offer,p);
      return {cls,packaging,caption:esc(packaging)+(compare?' · '+pricePer(compare):'')+(winner?' <b class="pt-winner">Melhor</b>':'')};
    }
    const rows=pageProducts.map(p=>{
      const offers=rowOffers(p),best=rowBest(offers,p);
      return `<tr><th scope="row"><button type="button" class="link-button" data-pt-product="${esc(p.id)}">${esc(p.name)}</button><small>${esc([p.brand,p.unit].filter(Boolean).join(' · '))}</small><button type="button" class="link-button price-row-compare" data-pt-compare="${esc(p.id)}">${I('chart')}Comparar lojas</button></th>${offers.map((offer,index)=>{
        const {cls,packaging,caption}=cellStatus(p,offer,best);
        return `<td class="${cls}"><input type="number" min="0" step="0.01" inputmode="decimal" value="${esc(offer.value)}" data-pt="${esc(offer.key)}" aria-label="${esc(p.name)} em ${esc(stores[index].name)} (${esc(packaging)})" placeholder="${offer.saved?'falta':'—'}"><small>${caption}</small></td>`;
      }).join('')}</tr>`;
    }).join('');
    const countEl=$('#priceTableCount',host); if(countEl)countEl.textContent=`${products.length} produtos × ${stores.length} lojas`;
    const bodyEl=$('#priceTableBody',host); if(!bodyEl)return;
    bodyEl.innerHTML=`<p class="pt-legend"><span class="is-best">Melhor preço unitário</span><span class="is-edited">Alterado</span><span class="is-missing">Falta preço</span><span class="is-old">Mais de 90 dias ou sem data</span><span>Introduz o preço da embalagem. Abre o produto para mudar o conteúdo por loja.</span></p>`+
     (stores.length&&lastPage?`<div class="cat-toolbar" role="group" aria-label="Páginas da tabela de preços"><button type="button" class="secondary" data-price-page="-1" ${pricePage===0?'disabled':''}>Anterior</button><span>Página ${pricePage+1} de ${lastPage+1}</span><button type="button" class="secondary" data-price-page="1" ${pricePage===lastPage?'disabled':''}>Seguinte</button></div>`:'')+
     (stores.length&&products.length?`<div class="pt-wrap"><table class="pt-table"><thead><tr><th scope="col">Produto</th>${stores.map(s=>`<th scope="col">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:empty(stores.length?'Nenhum produto':'Sem lojas',stores.length?'Ajusta o filtro ou cria produtos.':'Cria primeiro uma loja.'))+
     `<div class="pt-savebar" ${priceEdits.size?'':'hidden'}><span><b>${priceEdits.size}</b> preço(s) alterado(s)</span><button type="button" class="secondary" id="priceTableDiscard">Descartar</button><button type="button" class="primary" id="priceTableSave">Guardar preços</button></div>`;
    const refreshBody=()=>{const scroll=$('.pt-wrap',host)?.scrollLeft||0,y=window.scrollY;drawPriceBody(c());const w=$('.pt-wrap',$('#casaPrices'));if(w)w.scrollLeft=scroll;window.scrollTo(0,y);};
    bodyEl.querySelectorAll('[data-price-page]').forEach(button => {
     button.onclick = () => {
      const step = Number(button.dataset.pricePage);
      pricePage += step;
      refreshBody();
      const targetStep = pricePage === 0 || pricePage === lastPage ? -step : step;
      bodyEl.querySelector('[data-price-page="'+targetStep+'"]')?.focus();
     };
    });
    bodyEl.querySelectorAll('[data-pt-product]').forEach(b=>b.onclick=()=>window.CasaCatalogUI?.openProductDetail(b.dataset.ptProduct));
    bodyEl.querySelectorAll('[data-pt-compare]').forEach(b=>b.onclick=()=>{
     if(priceEdits.size&&!confirm('Tens alterações por guardar na tabela. Sair sem guardar?'))return;
     priceEdits.clear();priceProduct=b.dataset.ptCompare;priceMode='product';renderPrices();
     $('[name=priceProduct]',host)?.focus({preventScroll:true});
    });
    bodyEl.querySelectorAll('[data-pt]').forEach(input=>{
     const [pid,sid]=input.dataset.pt.split('|'),p=currentState.catalog.find(row=>row.id===pid);
     const original=p.offers?.[sid]?.price||'',row=input.closest('tr');
     const update=()=>{
      const norm=input.value===''?'':String(Finance.money(input.valueAsNumber));
      if(norm===String(original))priceEdits.delete(input.dataset.pt);else priceEdits.set(input.dataset.pt,norm);
      const offers=rowOffers(p),best=rowBest(offers,p);
      offers.forEach((offer,index)=>{
       const td=row.cells[index+1],status=cellStatus(p,offer,best);
       td.className=status.cls;$('small',td).innerHTML=status.caption;
      });
      const bar=$('.pt-savebar',host);bar.hidden=!priceEdits.size;$('b',bar).textContent=priceEdits.size;
     };
     input.oninput=()=>{if(input.validity.valid)update();};
     input.onchange=()=>{if(!input.validity.valid)input.value=priceEdits.get(input.dataset.pt)??original;update();};
     input.onkeydown = e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const inputs = [...bodyEl.querySelectorAll('[data-pt]')];
      const cols = stores.length, index = inputs.indexOf(input);
      const step = e.shiftKey ? -1 : 1;
      let next = inputs[index + step * cols];
      input.dispatchEvent(new Event('change'));
      if (!next && pricePage + step >= 0 && pricePage + step <= lastPage) {
       const col = index % cols;
       pricePage += step;
       refreshBody();
       const cells = bodyEl.querySelectorAll('[data-pt]');
       next = cells[step > 0 ? col : cells.length - cols + col];
      }
      if (next) { next.focus(); next.select(); }
     };
    });
    $('#priceTableDiscard',bodyEl).onclick=()=>{priceEdits.clear();refreshBody();};
    $('#priceTableSave',bodyEl).onclick=()=>{const activeStoreIds=new Set(currentState.stores.filter(s=>!s.archived).map(s=>s.id));const changes=[...priceEdits].flatMap(([k,v])=>{const [pid,sid]=k.split('|'),p=product(pid);if(!p||p.archived||!activeStoreIds.has(sid))return[];const o=p.offers?.[sid];return[{pid,sid,price:v===''?0:Number(v),packageQty:o?.packageQty||defaultQty(p),url:o?.url||''}];});if(!changes.length){priceEdits.clear();return refreshBody();}commit(()=>{if(typeof C.setOffersBatch==='function')C.setOffersBatch(data,changes);else for(const ch of changes)C.setOffer(data,ch.pid,ch.sid,{packageQty:ch.packageQty,price:ch.price,url:ch.url});priceEdits.clear();},changes.length+' preço(s) guardado(s).');};
   };
   const activeStoreIds=new Set(stores.map(s=>s.id)),activeProducts=state.catalog.filter(p=>!p.archived),cutoff=day(Finance.today(),-90);
   const offers=activeProducts.flatMap(p=>Object.entries(p.offers||{}).filter(([id])=>activeStoreIds.has(id)).map(([,offer])=>offer));
   const toReview=offers.filter(o=>!(o.price>0)||!o.date||o.date<cutoff).length;
   const coverage=`<div class="price-overview"><div>${I('box')}<strong>${activeProducts.length}</strong><span>Produtos ativos</span></div><div>${I('store')}<strong>${stores.length}</strong><span>Lojas ativas</span></div><div>${I('clock')}<strong>${toReview}</strong><span>Ofertas a rever</span></div></div>`;
   host.innerHTML=header('Preços','',seg,'tag')+coverage+
    `<div class="cat-toolbar cp-price-filters"><label class="cat-search">${I('search')}<input id="priceTableSearch" type="search" placeholder="Filtrar produtos…" value="${esc(priceSearch)}" aria-label="Filtrar produtos"></label><div class="cat-seg" role="group" aria-label="Estado do preço"><button type="button" data-price-filter="all" aria-pressed="${!priceOnlyMissing&&!priceOnlyStale}">Todos</button><button type="button" id="priceOnlyMissing" data-price-filter="missing" aria-pressed="${priceOnlyMissing}">${I('alert')}Em falta</button><button type="button" data-price-filter="stale" aria-pressed="${priceOnlyStale}">${I('clock')}Por atualizar</button></div><span class="cat-count" id="priceTableCount"></span></div>`+
    `<div id="priceTableBody"></div>`;
   bindPriceMode(host);
   drawPriceBody(state);
   $('#priceTableSearch',host).oninput=e=>{priceSearch=e.target.value;pricePage=0;const scroll=$('.pt-wrap',host)?.scrollLeft||0,y=window.scrollY;drawPriceBody(c());const w=$('.pt-wrap',$('#casaPrices'));if(w)w.scrollLeft=scroll;window.scrollTo(0,y);};
   for(const control of host.querySelectorAll('[data-price-filter]'))control.onclick=()=>{
    priceOnlyMissing=control.dataset.priceFilter==='missing';priceOnlyStale=control.dataset.priceFilter==='stale';
    for(const button of host.querySelectorAll('[data-price-filter]'))button.setAttribute('aria-pressed',String(button===control));
    pricePage=0;drawPriceBody(c());
   };
  }
 function renderAnalytics(){const state=c(),month=Finance.today().slice(0,7),purchases=state.purchases.filter(p=>p.date.startsWith(month));const activity=[...state.stockEvents.filter(e=>e.type!=='adjust').map(e=>({catalogId:state.stock.find(l=>l.id===e.lotId).catalogId,type:e.type,date:e.date,qty:-e.delta})),...state.legacyActivity].filter(e=>e.date.startsWith(month));const total=purchases.reduce((n,p)=>n+Finance.cents(p.total),0)/100;
  $('#casaAnalytics').innerHTML=header('Análises Casa',`Compras, consumo e desperdício reais · ${month}`)+`<div class="casa-summary-grid"><article class="casa-summary-card"><span>Compras do mês</span><strong>${eur(total)}</strong><small>${purchases.length} talões</small></article><article class="casa-summary-card"><span>Produtos a repor</span><strong>${L.suggestions(data).length}</strong><small>Descontando a lista pendente</small></article></div><div class="casa-table-wrap"><table class="casa-life-table"><thead><tr><th>Produto</th><th>Stock disponível</th><th>Consumido no mês</th><th>Desperdício no mês</th></tr></thead><tbody>${state.catalog.map(p=>{const sum=t=>activity.filter(e=>e.catalogId===p.id&&e.type===t).reduce((n,e)=>n+Math.round(e.qty*1000),0)/1000;return `<tr><td>${esc(p.name)}</td><td>${qty(L.available(state,p.id))} ${esc(p.unit)}</td><td>${qty(sum('consume'))} ${esc(p.unit)}</td><td>${qty(sum('waste'))} ${esc(p.unit)}</td></tr>`;}).join('')||'<tr><td colspan="4">Ainda não há dados.</td></tr>'}</tbody></table></div><h3>Compras por supermercado</h3><div class="casa-card-grid">${[...new Set(purchases.map(p=>p.store))].map(name=>`<article class="casa-store-card"><h3>${esc(name)}</h3><strong>${eur(purchases.filter(p=>p.store===name).reduce((n,p)=>n+p.total,0))}</strong></article>`).join('')||'<p>Sem compras neste mês.</p>'}</div>`;
 
}
 function render(target){if(!target||target==='casaStock')renderStock();if(!target||target==='casaRecipes'){renderRecipes();compactRecipeCards();}if(!target||target==='casaMeals')renderMeals();if(!target||target==='casaPrices')renderPrices();if((!target||target==='casaAnalytics')&&!window.CasaDailyUI)renderAnalytics();document.querySelectorAll('[data-product-edit]').forEach(b=>{const id=b.dataset.productEdit,action=document.createElement('button');if(b.closest('.cat-actions,.casa-actions')?.querySelector('[data-product-policy]')||[...b.parentElement.children].some(x=>x.textContent==='Reposição'))return;action.type='button';action.className='secondary';action.textContent='Reposição';action.onclick=()=>policyForm(id);b.parentElement.append(action);});}
 function openMeals(date){
  mealSpace=key;mealDate=Finance.validDate(date)?date:'';
  week=monday(mealDate||Finance.today());mealView=mealDate?'today':'week';
  navigate('casaMeals');
 }
 window.CasaLifeUI=Object.freeze({render,lotForm,recipeForm,planForm,policyForm,openMeals});
const nav=PremiumUI.navigation;PremiumUI.navigation=v=>{nav?.(v);const b=$('#addTransaction');const actions={casaStock:['+ Stock inicial',()=>lotForm()],casaRecipes:['+ Receita',()=>recipeForm()],casaMeals:['+ Refeição',()=>planForm()]};if(actions[v]){b.hidden=false;b.textContent=actions[v][0];b.onclick=actions[v][1];}if(v==='casaPrices'||v==='casaAnalytics')b.hidden=true;};if(view?.startsWith('casa'))render(view);PremiumUI.navigation(view);
})();
