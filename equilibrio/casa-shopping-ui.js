(() => {
  'use strict';
  const C=CasaFinance,E=CasaComplete,L=CasaLife,$=(s,r=document)=>r.querySelector(s);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const eurFmt=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
  const qtyFmt=new Intl.NumberFormat('pt-PT',{maximumFractionDigits:3});
  const eur=n=>eurFmt.format(n);
  const qty=n=>qtyFmt.format(n);
  const state=()=>C.state(data);
  const I=name=>window.InterfaceUI?.icon(name)||'';
  let store='',status='all',search='',inStore=false,space='';
  const campaignFilters=new Map();
  const field=(label,name,value,type='text',extra='')=>`<label>${esc(label)}<input name="${esc(name)}" value="${esc(value)}" type="${type}" ${extra}></label>`;
  const unitPriceFormat=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR',maximumFractionDigits:4});
  const promotionBenefits={discount:'Desconto imediato',coupon:'Cupão',balance:'Saldo',fuel:'Combustível'};
  function shoppingPrice(estimate){
    if(!estimate)return '<div class="casa-shop-price"><small>Preço por definir</small></div>';
    const {per,label}=C.offerComparison(estimate,estimate.unit);
    return '<div class="casa-shop-price"><strong>'+eur(estimate.total)+'</strong><small>'+
      unitPriceFormat.format(per)+' / '+esc(label)+'</small></div>';
  }
  function promotionSummaries(c,rows,prices,activeStore){
    return c.stores.filter(shop=>!shop.archived&&shop.shoppingPromotion&&(!activeStore||shop.id===activeStore)).map(shop=>{
      const items=rows.filter(row=>row.storeId===shop.id&&!row.notFound);
      const promotion=shop.shoppingPromotion;
      const excluded=new Set(promotion.excludedProducts||[]);
      const eligible=items.filter(row=>!excluded.has(row.catalogId));
      const sum=values=>values.reduce((n,row)=>n+Finance.cents(prices.get(row.id)?.total||0),0)/100;
      const subtotal=sum(eligible),cart=sum(eligible.filter(row=>row.done));
      const total=sum(items),cartTotal=sum(items.filter(row=>row.done));
      return {shop,promotion,items,eligible,subtotal,cart,partial:items.some(row=>!prices.has(row.id)),
        excludedCount:items.length-eligible.length,
        progress:CasaDaily.promotionProgress(promotion,subtotal,total),cartProgress:CasaDaily.promotionProgress(promotion,cart,cartTotal),
        benefits:Object.entries(promotionBenefits).filter(([type])=>promotion[type]>0)};
    });
  }
  function campaignStatus(progress){
    if(progress.timing==='ended')return 'Campanha terminada';
    if(progress.timing==='upcoming')return 'Por começar';
    return progress.missing?'Faltam '+eur(progress.missing):'Mínimo atingido';
  }
  function campaignTerms(promotion){
    const period=(from,to)=>[from&&'de '+dateLabel(from),to&&'até '+dateLabel(to)].filter(Boolean).join(' ');
    const earn=period(promotion.starts,promotion.ends),redeem=period(promotion.redeemStarts,promotion.redeemEnds);
    return [earn&&'Campanha '+earn,redeem&&'Usar benefício '+redeem,promotion.redeemMinimum&&'Mínimo para usar '+eur(promotion.redeemMinimum),promotion.notes].filter(Boolean).join(' · ');
  }
  function excludedFromCampaign(summaries,row){
    return summaries.find(({shop})=>shop.id===row.storeId)?.promotion.excludedProducts?.includes(row.catalogId)===true;
  }
  function promotionCards(summaries,prices){
    const cards=summaries.map(({shop,promotion,items,eligible,subtotal,cart,partial,excludedCount,progress,cartProgress,benefits:activeBenefits})=>{
      const pct=Math.min(100,Math.floor(Finance.cents(subtotal)*100/Finance.cents(promotion.minimum)));
      const cartPct=Math.min(100,Math.floor(Finance.cents(cart)*100/Finance.cents(promotion.minimum)));
      const benefitPills=activeBenefits.map(([key,label])=>{
        const applicable=inStore?cartProgress:progress;
        const hint=applicable.unlocked?(key==='discount'?'Aplicável na caixa':'Disponível para usar depois'):applicable.timing==='active'?'Por desbloquear':campaignStatus(applicable);
        return `<span class="shopping-promo-pill ${applicable.unlocked?'is-unlocked':'is-pending'}"><span>${esc(label)}: <b>${eur(promotion[key])}</b></span><small>${esc(hint)}</small></span>`;
      }).join('');
      const itemWord=items.length===1?'1 artigo na lista':items.length?items.length+' artigos na lista':'Sem artigos na lista';
      const current=inStore?cartProgress:progress;
      const statusBadge=`<span class="shopping-promo-status ${current.unlocked?'is-reached':'is-missing'}">${current.unlocked?I('check'):''}${campaignStatus(current)}</span>`;
      const logo=window.ProviderIcons?.html?ProviderIcons.html(shop.name):'';
      const terms=campaignTerms(promotion);
      const eligibleIds=new Set(eligible.map(row=>row.id));
      return `<article class="panel shopping-promotion ${current.unlocked?'is-reached':'is-missing'}" data-campaign-store="${esc(shop.id)}">
        <div class="shopping-promotion-head">
          <div class="shopping-promo-store">${logo||`<span class="casa-page-icon">${I('store')}</span>`}<div><strong>${esc(shop.name)}</strong><small>Compra mínima de ${eur(promotion.minimum)} · ${esc(itemWord)}</small></div></div>
          <div class="shopping-promo-actions">${statusBadge}<button type="button" class="secondary" data-shop-promo="${esc(shop.id)}">Editar campanha</button><button type="button" class="secondary danger" data-shop-promo-remove="${esc(shop.id)}">Retirar</button></div>
        </div>
        <div class="shopping-promo-body"><div class="shopping-promo-progress">
          ${[['Lista',subtotal,pct,progress],['Carrinho',cart,cartPct,cartProgress]].map(([label,amount,percent,state])=>`<div class="promo-progress-stage ${state.unlocked?'is-unlocked':'is-pending'}"><span>${I(label==='Lista'?'list':'cart')}${label} <strong class="amount">${eur(amount)} de ${eur(promotion.minimum)}</strong></span><progress max="100" value="${percent}" aria-label="${label} elegível" title="${campaignStatus(state)}"></progress><small>${campaignStatus(state)}</small></div>`).join('')}
        </div><div class="shopping-promo-grid">
          <div class="shopping-promo-cell"><span>Lista elegível</span><strong>${eur(subtotal)}</strong><small>Carrinho elegível: ${eur(cart)} · ${campaignStatus(cartProgress)}${excludedCount?' · '+excludedCount+' '+(excludedCount===1?'artigo excluído':'artigos excluídos'):''}</small></div>
          <div class="shopping-promo-cell"><span>Valor estimado a pagar</span><strong>${eur(progress.payable)}</strong><small>${progress.unlocked&&promotion.discount>0?'Lista com '+eur(promotion.discount)+' de desconto imediato · ':''}Carrinho a pagar: ${eur(cartProgress.payable)}</small></div>
          <div class="shopping-promo-cell is-benefits"><span>Benefício da campanha</span><div class="shopping-promo-pills">${benefitPills}</div></div>
        </div></div>
        ${partial?'<small class="shopping-promo-partial">Estimativa parcial: há artigos sem preço nesta loja.</small>':''}
        ${terms?`<small class="shopping-promo-partial">${esc(terms)}</small>`:''}
        ${items.length?`<details class="shopping-promo-eligibility" ${campaignFilters.has(shop.id)?'open':''}><summary>Elegibilidade dos artigos (${eligible.length} de ${items.length})</summary><label>Mostrar <select aria-label="Filtrar artigos da campanha" data-campaign-filter><option value="all">Todos</option><option value="eligible">Elegíveis</option><option value="excluded">Excluídos</option><option value="unpriced">Sem preço</option></select></label><p class="muted" data-campaign-empty hidden>Não há artigos neste filtro.</p><ul>${items.map(row=>{
          const itemPrice=prices.get(row.id);
          const eligible=eligibleIds.has(row.id),status=!eligible?'Excluído':!itemPrice?'Preço em falta':row.done?'No carrinho':'Por comprar';
          const tone=status==='Excluído'?'is-excluded':row.done&&itemPrice?'is-eligible':'is-pending';
          return `<li data-campaign-eligible="${eligible}" data-campaign-priced="${!!itemPrice}"><span>${esc(row.name)}${itemPrice?' · '+eur(itemPrice.total):''}</span><b class="${tone}">${status}</b></li>`;
        }).join('')}</ul></details>`:''}
      </article>`;
    });
    return cards.length?'<section class="shopping-promotions" aria-label="Campanhas por supermercado"><h3>Campanhas por supermercado</h3>'+cards.join('')+'</section>':'';
  }
  function bindCampaignFilters(host){
    for(const campaign of host.querySelectorAll('[data-campaign-store]')){
      const filter=$('[data-campaign-filter]',campaign);if(!filter)continue;
      const id=campaign.dataset.campaignStore,details=filter.closest('details');
      filter.value=campaignFilters.get(id)||'all';
      const apply=()=>{
        const selected=filter.value;
        let visible=0;
        for(const row of campaign.querySelectorAll('[data-campaign-eligible]')){
          row.hidden=!(selected==='all'||(selected==='unpriced'?row.dataset.campaignPriced==='false':(row.dataset.campaignEligible==='true')===(selected==='eligible')));
          if(!row.hidden)visible++;
        }
        $('[data-campaign-empty]',campaign).hidden=visible>0;
      };
      filter.onchange=()=>{campaignFilters.set(id,filter.value);apply();};
      details.ontoggle=()=>{if(!details.isConnected)return;if(details.open)campaignFilters.set(id,filter.value);else campaignFilters.delete(id);};
      apply();
    }
  }
  function shoppingQuantity(row,product){
    return product?qty(row.requestedQty)+' '+product.unit:row.qty||'';
  }
  const sectionNames=['Fruta','Legumes','Padaria','Carne e peixe','Laticínios e ovos','Mercearia','Bebidas','Congelados','Higiene e limpeza','Outros artigos'];
  function shoppingSection(row,product){
    const category=product?.storeCategories?.[row.storeId]||product?.category;
    if(category)return Finance.categoryParts(category).at(-1)||category;
    const name=PracticalFinance.norm(row.name);
    if(/^(agua|sumo|refrigerante|cerveja|vinho|nectar|sidra)\b/.test(name))return 'Bebidas';
    if(/\b(congelad[oa]s?|ultracongelad[oa]s?|gelad[oa]s?)\b/.test(name))return 'Congelados';
    if(/^(leite|iogurtes?|queijo|manteiga|natas|ovos?|kefir|requeijao)\b/.test(name))return 'Laticínios e ovos';
    if(/^(detergente|lava tudo|lixivia|champ[oou]+|sabonete|gel de banho|papel higienico|sacos do lixo)\b/.test(name))return 'Higiene e limpeza';
    if(/^(bananas?|macas?|peras?|laranjas?|tangerinas?|kiwis?|mangas?|uvas?|morangos?|ananas|meloes?|melancia|pessegos?|ameixas?|abacates?|limoes?)\b/.test(name))return 'Fruta';
    if(/^(cenouras?|batatas?|cebolas?|tomates?|alface|alhos?|brocolos|curgetes?|courgettes?|couves?|espinafres?|pepinos?|pimentos?|beringelas?|abobora|nabos?|repolho)\b/.test(name))return 'Legumes';
    if(/^(pao|baguete|carcacas?|croissants?|broa|regueifa)\b/.test(name))return 'Padaria';
    if(/^(frango|peru|carne|bifes?|costeletas?|porco|vaca|sardinhas?|salmao|bacalhau|pescada|dourada)\b/.test(name))return 'Carne e peixe';
    if(/^(arroz|massa|esparguete|farinha|azeite|sal|acucar|cereais|nestum|aveia|sopa|bolachas?|cafe|cha|feijao|grao|lentilhas?|atum|conservas?)\b/.test(name))return 'Mercearia';
    return 'Outros artigos';
  }
  function shoppingSections(rows,products){
    const groups=new Map();
    for(const row of rows){
      const section=shoppingSection(row,products.get(row.catalogId));
      if(!groups.has(section))groups.set(section,[]);
      groups.get(section).push(row);
    }
    const rank=section=>section==='Outros artigos'?sectionNames.length:sectionNames.indexOf(section)<0?sectionNames.length-1:sectionNames.indexOf(section);
    return [...groups].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b,'pt-PT'));
  }
  function shoppingGroups(c,rows){
    const groups=new Map();
    for(const row of rows){
      const id=row.storeId||'';
      if(!groups.has(id))groups.set(id,{id,name:c.stores.find(shop=>shop.id===id)?.name||'Sem loja',rows:[]});
      groups.get(id).rows.push(row);
    }
    return [...groups.values()].sort((a,b)=>Number(!a.id)-Number(!b.id)||a.name.localeCompare(b.name,'pt-PT')).map(group=>{
      group.rows.sort((a,b)=>Number(a.done)-Number(b.done)||a.name.localeCompare(b.name,'pt-PT'));
      return group;
    });
  }
  function exportShoppingChecklist(groups,products,prices){
    const listId=Finance.id();
    const html=`<!DOCTYPE html>
<html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Lista de compras</title>
<style>
  :root{color-scheme:light dark;font:16px/1.45 system-ui,sans-serif;--paper:#fff;--ink:#17231e;--muted:#515e57;--soft:#eef3f0;--line:#c8d6ce;--accent:#17694e}
  @media(prefers-color-scheme:dark){:root{--paper:#141a17;--ink:#edf5ef;--muted:#b0c1b6;--soft:#202b24;--line:#42564a;--accent:#82d8b2}}
  *{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink)}main{max-width:680px;margin:auto;padding:16px}
  h1{font-size:clamp(25px,6vw,34px);line-height:1.13;margin:0}header p{margin:5px 0;color:var(--muted)}
  h2{font-size:20px;margin:20px 0 7px}h3{font-size:15px;margin:0;padding:7px 10px;background:var(--soft)}
  .section{border:1px solid var(--line);border-radius:8px;overflow:hidden;margin:0 0 8px}
  .item{display:grid;grid-template-columns:24px minmax(0,1fr) max-content;gap:8px;align-items:center;padding:9px 10px;min-height:44px;cursor:pointer}
  .item+.item{border-top:1px solid var(--line)}.item input,.tools input{accent-color:var(--accent);width:19px;height:19px;margin:0}
  .item b,.item small{display:block;overflow-wrap:anywhere}.item small,.amount{color:var(--muted)}.amount{font-variant-numeric:tabular-nums;font-size:13px}
  .item input:checked~span{text-decoration:line-through;color:var(--muted)}.item:has(input:checked){background:var(--soft)}
  .tools{display:flex;flex-wrap:wrap;gap:8px 13px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}
  .tools label{display:flex;align-items:center;gap:6px;min-height:38px}button{padding:7px 10px;min-height:38px;border:1px solid var(--line);background:var(--soft);color:var(--ink);border-radius:7px;font:inherit}
  input:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}[hidden]{display:none!important}
</style></head>
<body data-list="${esc(listId)}"><main><header><h1>Lista de compras</h1><p>${esc(dateLabel(Finance.today()))}</p><p id="progress" role="status" hidden></p></header>
<div class="tools" id="tools" hidden><label><input id="pendingOnly" type="checkbox">Só por comprar</label><button id="saveCopy" type="button">Guardar cópia</button></div>
${groups.map(group=>`<section class="store"><h2>${esc(group.name)}</h2>${shoppingSections(group.rows,products).map(([section,items])=>`<section class="section"><h3>${esc(section)}</h3>${items.map(row=>{
  const quantity=shoppingQuantity(row,products.get(row.catalogId));
  const estimate=row.notFound?null:prices.get(row.id);
  const detail=[quantity,row.notFound?'Não encontrado':'',row.note].filter(Boolean).join(' · ');
  return `<label class="item"><input type="checkbox" ${row.done?'checked':''}><span><b>${esc(row.name)}</b>${detail?`<small>${esc(detail)}</small>`:''}</span>${estimate?`<span class="amount">${eur(estimate.total)}</span>`:''}</label>`;
}).join('')}</section>`).join('')}</section>`).join('')}
<p id="finished" role="status" hidden>Todos os artigos estão marcados.</p></main>
<script>
  const items=Array.from(document.querySelectorAll('.item input'));
  const pending=document.getElementById('pendingOnly');
  const storageKey='equilibrio-compras-'+document.body.dataset.list;
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(saved)&&saved.length===items.length)items.forEach((item,index)=>{item.checked=saved[index]===true;});
  }catch{}
  function draw(){
    const remaining=items.filter(item=>!item.checked).length;
    document.getElementById('progress').textContent=remaining+' de '+items.length+' por comprar';
    items.forEach(item=>{item.closest('.item').hidden=pending.checked&&item.checked;});
    for(const group of document.querySelectorAll('.section, .store'))group.hidden=!group.querySelector('.item:not([hidden])');
    document.getElementById('finished').hidden=!(pending.checked&&remaining===0);
  }
  for(const item of items)item.addEventListener('change',()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(items.map(box=>box.checked)));}catch{}
    draw();
  });
  pending.addEventListener('change',draw);
  document.getElementById('saveCopy').addEventListener('click',()=>{
    const copy=document.documentElement.cloneNode(true);
    copy.querySelectorAll('.item input').forEach((item,index)=>item.toggleAttribute('checked',items[index].checked));
    copy.querySelectorAll('.item, .section, .store').forEach(el=>{el.hidden=false;});
    copy.querySelectorAll('#finished, #progress, #tools').forEach(el=>{el.hidden=true;});
    copy.querySelector('body').dataset.list+='-copia-'+Date.now();
    const url=URL.createObjectURL(new Blob(['<!DOCTYPE html>'+copy.outerHTML],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='Lista-de-compras-marcada.html';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  document.getElementById('tools').hidden=false;
  document.getElementById('progress').hidden=false;
  draw();
</script></body></html>`;
    download(html,'Lista-de-compras-'+Finance.today()+'.html','text/html;charset=utf-8');
  }
  let printingPdf=false;
  async function exportShoppingPdf(c,groups,prices,summaries,{pending,cart,storeName},trigger){
    if(printingPdf||!groups.length)return;
    printingPdf=true;
    trigger.disabled=true;
    const sheet=document.createElement('section');
    sheet.id='shoppingPrint';
    const clean=()=>{
      sheet.remove();
      document.body.classList.remove('printing-shopping');
      printingPdf=false;
      trigger.disabled=false;
    };
    const campaignNotes=summaries.map(({shop,promotion,subtotal,cart,partial,excludedCount,progress,cartProgress,benefits})=>{
      const terms=campaignTerms(promotion);
      return `<section class="shopping-print-campaign"><h3>${esc(shop.name)}</h3>
        <p>Mínimo ${eur(promotion.minimum)} · Lista elegível ${eur(subtotal)} · ${campaignStatus(progress)}${excludedCount?' · Artigos excluídos: '+excludedCount:''}</p>
        <p>A pagar pela lista ${eur(progress.payable)} · Carrinho elegível ${eur(cart)} (${campaignStatus(cartProgress)}) · A pagar pelo carrinho ${eur(cartProgress.payable)}</p>
        <p>${benefits.map(([type,label])=>esc(label)+' '+eur(promotion[type])+(type==='discount'?' na caixa':' para usar depois')).join(' · ')}</p>
        ${terms?`<p>${esc(terms)}</p>`:''}
        ${partial?'<p>Estimativa parcial. Há artigos sem preço.</p>':''}</section>`;
    }).join('');
    const rows=groups.flatMap(group=>group.rows),productById=new Map(c.catalog.map(p=>[p.id,p]));
    const missing=rows.filter(row=>row.notFound).length;
    const available=rows.filter(row=>!row.notFound);
    const estimates=available.flatMap(row=>prices.has(row.id)?[prices.get(row.id)]:[]);
    const estimatedTotal=estimates.reduce((sum,price)=>sum+Finance.cents(price.total),0)/100;
    sheet.innerHTML=`<header class="shopping-print-head"><div><h1>Lista de compras</h1><p>${esc(storeName)} · ${dateLabel(Finance.today())}</p></div>${estimates.length?`<div class="shopping-print-estimate"><span>${estimates.length<available.length?'Total parcial':'Total estimado'}</span><b>${eur(estimatedTotal)}</b></div>`:''}</header>
      <div class="shopping-print-totals"><span><b>${pending}</b> por comprar</span><span><b>${cart}</b> no carrinho</span>${missing?`<span><b>${missing}</b> ${missing===1?'não encontrado':'não encontrados'}</span>`:''}</div>
      ${groups.map(({name,rows})=>`<section class="shopping-print-group"><table><caption>${esc(name)} <small>${rows.length} ${rows.length===1?'artigo':'artigos'}</small></caption><thead><tr><th scope="col">Artigo</th><th scope="col">Quantidade</th><th scope="col">Estimativa</th></tr></thead>${shoppingSections(rows,productById).map(([section,items])=>`<tbody><tr class="shopping-print-section"><th scope="rowgroup" colspan="3">${esc(section)}</th></tr>${items.map(row=>{
        const estimate=row.notFound?null:prices.get(row.id);
        const amount=shoppingQuantity(row,productById.get(row.catalogId));
        const label=row.done?'No carrinho':row.notFound?'Não encontrado':'Por comprar';
        const extra=Math.round((estimate?.packages||0)*(estimate?.packageQty||0)*1000)>Math.round(row.requestedQty*1000);
        return `<tr class="${row.done?'is-done':row.notFound?'is-missing':''}"><td><div class="shopping-print-item"><i aria-hidden="true">${row.done?'✓':row.notFound?'–':''}</i><div><strong>${esc(row.name)}</strong>${excludedFromCampaign(summaries,row)?'<small>Excluído da campanha</small>':''}${row.notFound?`<small>${label}</small>`:''}${row.note?`<small>${esc(row.note)}</small>`:''}</div></div></td><td>${estimate?`${estimate.packages} × ${qty(estimate.packageQty)} ${esc(estimate.unit)}`:(amount?esc(amount):'—')}${estimate&&amount&&extra?`<small>Necessário: ${esc(amount)}</small>`:''}</td><td>${estimate?eur(estimate.total):row.notFound?'—':'Sem preço'}</td></tr>`;
      }).join('')}</tbody>`).join('')}</table></section>`).join('')}
      ${campaignNotes?`<section><h2>Campanhas</h2>${campaignNotes}<p>Valores estimados. Confirma as condições da campanha e o desconto no talão.</p></section>`:''}`;
    document.body.append(sheet);
    document.body.classList.add('printing-shopping');
    if(!window.financasDesktop?.saveShoppingPdf){
      window.addEventListener('afterprint',clean,{once:true});
      try{window.print();}catch(error){window.removeEventListener('afterprint',clean);clean();notice(error.message,true);}
      return;
    }
    try{
      const result=await window.financasDesktop.saveShoppingPdf();
      if(!result.canceled)notice('Lista de compras guardada em PDF.');
    }catch(error){notice(error.message||'Não foi possível guardar a lista em PDF.',true);}
    finally{clean();}
  }
  function promotionForm(targetStoreId=''){
    const c=state(),stores=c.stores.filter(shop=>!shop.archived);
    if(!stores.length)return notice('Cria primeiro um supermercado.',true);
    const initial=stores.find(shop=>shop.id===(targetStoreId||store))||stores[0];
    const fields={minimum:'Compra mínima (€)',...promotionBenefits};
    const dates={starts:'Campanha começa',ends:'Campanha termina',redeemStarts:'Benefício utilizável desde',redeemEnds:'Benefício utilizável até'};
    form('Campanhas por supermercado',
      '<label>Supermercado<select name="promotionStore">'+stores.map(shop=>'<option value="'+esc(shop.id)+'" '+(shop===initial?'selected':'')+'>'+esc(shop.name)+(shop.shoppingPromotion?' (configurada)':'')+'</option>').join('')+'</select></label>'+
      '<div class="two-cols">'+Object.entries(fields).map(([key,label])=>field(label,'promotion-'+key,'','number','min="0" step="0.01"')).join('')+'</div>'+
      '<details class="workflow-detail" id="shoppingCampaignTerms"><summary>Datas e condições</summary><div class="two-cols">'+Object.entries(dates).map(([key,label])=>field(label,'promotion-'+key,'','date')).join('')+
      field('Compra mínima para usar o benefício (€)','promotion-redeemMinimum','','number','min="0" step="0.01"')+'</div><label>Condições a confirmar<textarea name="promotion-notes" rows="2" maxlength="500"></textarea></label></details>'+
      '<details class="workflow-detail" id="shoppingCampaignExclusions"><summary>Artigos excluídos do mínimo</summary><div></div></details>'+
      '<label class="checkbox"><input type="checkbox" name="removePromotion"> Retirar campanha deste supermercado</label>',
      values=>commit(()=>CasaDaily.savePromotion(data,values.get('promotionStore'),values.has('removePromotion')?null:
        {...Object.fromEntries([...Object.keys(fields),...Object.keys(dates),'redeemMinimum','notes'].map(key=>[key,values.get('promotion-'+key)])),
          excludedProducts:values.getAll('promotion-excluded')}),values.has('removePromotion')?'Campanha retirada.':'Campanha guardada.'),
      'Regista uma campanha por loja. O desconto imediato reduz o preço a pagar; saldo, cupões e combustível ficam para usar depois. Confirma a aplicação no talão.');
    const shopSelect=$('[name=promotionStore]');
    const load=()=>{
      const promotion=stores.find(shop=>shop.id===shopSelect.value)?.shoppingPromotion;
      for(const key of [...Object.keys(fields),...Object.keys(dates),'redeemMinimum','notes'])$('[name="promotion-'+key+'"]').value=promotion?.[key]||'';
      const excluded=new Set(promotion?.excludedProducts||[]);
      const relevant=new Set([...excluded,...c.shopping.filter(row=>row.storeId===shopSelect.value).map(row=>row.catalogId)]);
      const products=c.catalog.filter(product=>relevant.has(product.id));
      $('#shoppingCampaignExclusions>div').innerHTML=products.length?products.map(product=>`<label class="checkbox"><input type="checkbox" name="promotion-excluded" value="${esc(product.id)}" ${excluded.has(product.id)?'checked':''}> ${esc(product.name)}</label>`).join(''):'<p>Adiciona artigos do catálogo a esta loja para indicar exclusões.</p>';
      $('[name=removePromotion]').checked=false;
    };
    shopSelect.onchange=load;
    load();
  }
  function editItem(id){
    const c=state(),row=c.shopping.find(r=>r.id===id);if(!row)return;
    const p=c.catalog.find(p=>p.id===row.catalogId),offer=p?.offers[row.storeId],o=row.purchaseOverride;
    const stores=c.stores.filter(s=>!s.archived&&(!p||p.offers[s.id]));
    form(p?'Conferir artigo na loja':'Editar artigo',
      `<p>${esc(row.name)}${p?' · precisas de '+qty(row.requestedQty)+' '+esc(p.unit):''}</p>`+
      (p?'':field('Nome','itemName',row.name,'text','required maxlength="160"')+field('Quantidade','itemQty',row.qty,'text','maxlength="80"'))+
      `<label>Supermercado<select name="itemStore"><option value="">Sem loja</option>${stores.map(s=>`<option value="${esc(s.id)}" ${s.id===row.storeId?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>`+
      (offer?`<div class="two-cols">${field('Embalagens no carrinho','itemPackages',o?.packages??Math.ceil(Math.round(row.requestedQty*1000)/Math.round(offer.packageQty*1000)),'number','required min="1" step="1"')}${field('Preço por embalagem (€)','itemPrice',o?.price??offer.price,'number','min="0" step="0.01"')}</div><p id="casaItemSize">${qty(offer.packageQty)} ${esc(p.unit)} por embalagem</p>`:'')+
      `${field('Guardar em','itemLocation',row.location||'','text','maxlength="80" placeholder="Ex.: Despensa"')}`+
      field('Nota','itemNote',row.note||'','text','maxlength="500"'),
      v=>{
        const nextStore=v.get('itemStore')||'';
        const chosenOffer=p?.offers?.[nextStore||row.storeId];
        const defaultPkgs=chosenOffer?Math.ceil(Math.round(row.requestedQty*1000)/Math.round(chosenOffer.packageQty*1000)):1;
        const pkgRaw=v.get('itemPackages'),priceRaw=v.get('itemPrice');
        const nextPkgs=Number(pkgRaw),nextPrice=priceRaw===''||priceRaw===null?NaN:Number(priceRaw);
        const changedOffer=chosenOffer&&pkgRaw!==null&&Number.isFinite(nextPkgs)&&Number.isFinite(nextPrice)&&nextPrice>=0&&(nextPkgs!==defaultPkgs||nextPrice!==Number(chosenOffer.price));
        return commit(()=>E.updateShopping(data,id,{...(!p?{storeId:nextStore,name:v.get('itemName'),qty:v.get('itemQty')}:nextStore?{storeId:nextStore}:{}),note:v.get('itemNote'),location:v.get('itemLocation'),...(changedOffer?{purchaseOverride:{packages:nextPkgs,price:nextPrice}}:{purchaseOverride:null})}),'Artigo atualizado.');
      },
      'O preço conferido fica nesta compra. O catálogo mantém o preço de referência; o local acompanha o artigo até à despensa.');
    const selector=$('[name=itemStore]');if(p){selector.querySelector('option[value=""]')?.remove();selector.onchange=()=>{const next=p.offers[selector.value];if(!next)return;const pkgIn=$('[name=itemPackages]'),priceIn=$('[name=itemPrice]'),sizeEl=$('#casaItemSize');if(pkgIn)pkgIn.value=Math.ceil(Math.round(row.requestedQty*1000)/Math.round(next.packageQty*1000));if(priceIn)priceIn.value=next.price;if(sizeEl)sizeEl.textContent=`${qty(next.packageQty)} ${p.unit} por embalagem`;};}
  }
  function moveItem(id){editItem(id);}
  function bindMissingActions(host){
    for(const button of host.querySelectorAll('[data-shop-missing]'))button.onclick=()=>{
      const {shopMissing:id}=button.dataset;
      const row=state().shopping.find(item=>item.id===id);
      if(row&&commit(()=>E.updateShopping(data,id,{notFound:!row.notFound})))
        [...host.querySelectorAll('[data-shop-missing]')].find(item=>item.dataset.shopMissing===id)?.focus({preventScroll:true});
    };
  }
  function shoppingHead(title, icon, actions){
    return `<div class="section-head cs-head casa-pane-head"><div class="casa-pane-title"><span class="casa-page-icon">${I(icon)}</span><h2>${title}</h2></div><div class="casa-actions">${actions}</div></div>`;
  }
  function storeHeading({id,name,rows}){
    return `<h3><span class="cs-store-label"><span class="cs-store-icon">${I(id?'store':'pin')}</span>${esc(name)}</span><small>${rows.length} ${rows.length===1?'artigo':'artigos'}</small></h3>`;
  }
  function shoppingMetric(icon,label,value,partial){
    return `<div class="cs-metric"><span class="cs-metric-icon">${I(icon)}</span><div><span>${label}</span><strong>${eur(value)}</strong></div>${partial?'<small class="cs-metric-partial">Parcial</small>':''}</div>`;
  }
  function shoppingCart(rows,prices){
    const selected=rows.filter(row=>row.done);
    const total=selected.reduce((sum,row)=>sum+Finance.cents(prices.get(row.id)?.total||0),0)/100;
    return {selected,total,partial:selected.some(row=>!prices.has(row.id))};
  }
  function setShoppingChecked(box,host){
    const id=box.dataset.casaToggle;
    if(!commit(()=>C.shopping(data,'toggle',{id})))box.checked=!box.checked;
    else [...host.querySelectorAll('[data-casa-toggle]')].find(input=>input.dataset.casaToggle===id)?.focus({preventScroll:true});
  }
  function render(){
    const host=$('#casaShopping');if(!host)return;
    if(space!==key){space=key;store='';status='all';search='';inStore=false;campaignFilters.clear();}
    const c=state();if(store&&!c.stores.some(s=>s.id===store))store='';
    const products=new Map(c.catalog.map(p=>[p.id,p]));
    const selected=c.shopping.filter(row=>!store||row.storeId===store);
    const pending=selected.filter(row=>!row.done&&!row.notFound).length;
    const missing=selected.filter(row=>row.notFound).length;
    const prices=new Map();
    for(const row of selected){
      const p=products.get(row.catalogId),offer=p?.offers[row.storeId],override=row.purchaseOverride;
      if(!offer||override&&override.packageQty!==offer.packageQty||!override&&!(offer.price>0))continue;
      const packages=override?.packages??Math.ceil(Math.round(row.requestedQty*1000)/Math.round(offer.packageQty*1000));
      const price=override?.price??offer.price;
      prices.set(row.id,{...offer,price,packages,total:packages*Finance.cents(price)/100,unit:p.unit});
    }
    const cart=shoppingCart(selected,prices),done=cart.selected.length;
    const checkout=()=>CasaCatalogUI.checkoutForm(cart.selected.map(row=>row.id));
    const campaigns=promotionSummaries(c,selected,prices,store),promotions=promotionCards(campaigns,prices);
    const checkoutButton=`<button type="button" class="primary" id="casaCheckout" ${done?'':'disabled'}>${I('check')}Concluir compras</button>`;
    const missingButton=row=>`<button type="button" class="secondary" data-shop-missing="${esc(row.id)}">${I(row.notFound?'recurring':'search')}${row.notFound?'Voltar a procurar':'Não encontrei'}</button>`;
    const rowCheckbox=(row,extra='')=>`<label class="casa-shop-check"><input type="checkbox" data-casa-toggle="${esc(row.id)}" ${row.done?'checked':''}><span><b>${esc(row.name)}</b><small>${esc(shoppingQuantity(row,products.get(row.catalogId)))}${row.notFound?' · Não encontrado':''}${extra}</small></span></label>`;
    host.classList.toggle('casa-in-store',inStore);
    if(inStore){
      const groups=shoppingGroups(c,selected);
      host.innerHTML=shoppingHead('Modo compras','cart',`<button type="button" class="secondary" id="casaStoreMode">${I('back')}Voltar à lista</button><button type="button" class="secondary" id="casaPromotions">${I('star')}Campanhas</button><button type="button" class="secondary" id="casaShoppingChecklist" ${groups.length?'':'disabled'}>${I('check')}Lista interativa</button><button type="button" class="secondary" id="casaShoppingPdf" ${groups.length?'':'disabled'}>${I('document')}Guardar PDF</button>`)+
        `<div class="cs-groups cs-store-groups">${groups.map(group=>`<section class="casa-shop-group cs-group">${storeHeading(group)}${shoppingSections(group.rows,products).map(([section,rows])=>`<section class="cs-category"><h4>${esc(section)}</h4>${rows.map(row=>
          `<article data-shop-row="${esc(row.id)}" class="casa-shop-row ${row.done?'is-done':''}">${rowCheckbox(row,excludedFromCampaign(campaigns,row)?' · Excluído da campanha':'')}${shoppingPrice(prices.get(row.id))}<div class="casa-actions"><button type="button" class="secondary" data-shop-edit="${esc(row.id)}">${I('tag')}Preço</button>${missingButton(row)}</div></article>`
        ).join('')}</section>`).join('')}</section>`).join('')||'<p class="casa-empty">Não há artigos para comprar.</p>'}</div>${promotions}
        <footer class="cs-cartbar" aria-label="Resumo do carrinho">${shoppingMetric('cart','No carrinho',cart.total,cart.partial)}<p>${done} ${done===1?'marcado':'marcados'} · ${pending} por comprar${missing?' · '+missing+' não encontrados':''}</p>${checkoutButton}</footer>`;
      $('#casaStoreMode',host).onclick=()=>{inStore=false;render();$('#casaStoreMode',host)?.focus({preventScroll:true});};
      $('#casaShoppingPdf',host).onclick=event=>exportShoppingPdf(c,groups,prices,campaigns,{
        pending,cart:done,storeName:c.stores.find(shop=>shop.id===store)?.name||'Todas as lojas',
      },event.currentTarget);
      $('#casaShoppingChecklist',host).onclick=()=>exportShoppingChecklist(groups,products,prices);
    }else{
      const total=[...prices.values()].reduce((sum,entry)=>sum+Finance.cents(entry.total),0)/100;
      const counts={all:selected.length,pending,done,missing};
      const statuses=[['all','Todos','list'],['pending','Por comprar','clock'],['done','No carrinho','check'],['missing','Não encontrados','search']];
      const storeCounts=new Map();
      for(const row of c.shopping)storeCounts.set(row.storeId,(storeCounts.get(row.storeId)||0)+1);
      const storeChips=[['','Todas as lojas',c.shopping.length],...c.stores.map(s=>[s.id,s.name,storeCounts.get(s.id)||0]).filter(([id,,n])=>n||id===store)];
      host.innerHTML=shoppingHead('Lista de compras','list',`<button type="button" class="secondary" id="casaStoreMode">${I('cart')}Modo compras</button>${checkoutButton}`)+
        `<div class="cs-list-overview">${shoppingMetric('receipt','Lista estimada',total,prices.size<selected.length)}${shoppingMetric('cart','No carrinho',cart.total,cart.partial)}</div>
        <div class="cs-preparation-tools">
          <form id="casaShoppingForm" class="casa-shop-add cs-add"><label><span class="visually-hidden">Artigo livre</span><input id="casaQuickItem" required maxlength="160" placeholder="Artigo a acrescentar" aria-label="Artigo livre"></label><label><span class="visually-hidden">Quantidade</span><input id="casaQuickQty" maxlength="80" placeholder="Quantidade" aria-label="Quantidade"></label><button type="submit" class="primary">${I('plus')}Adicionar</button><button type="button" class="secondary cs-add-catalog" id="casaPickProduct">${I('box')}Do catálogo</button></form>
          <div class="cs-list-filters"><label class="cs-search">${I('search')}<input id="casaShopSearch" type="search" placeholder="Pesquisar na lista" value="${esc(search)}" aria-label="Pesquisar"></label>
          <details class="cs-more cs-list-actions"><summary>${I('more')}Mais ações</summary><div><button type="button" class="secondary" id="casaPromotions">${I('star')}Campanhas</button><button type="button" class="secondary" id="casaCompare">${I('chart')}Comparar lojas</button><button type="button" class="secondary" id="casaSavedLists">${I('document')}Listas guardadas</button><button type="button" class="secondary" id="casaNewPurchase">${I('plus')}Registar compra</button></div></details></div>
          <div class="cs-stores" role="group" aria-label="Supermercado">${storeChips.map(([id,name,n])=>`<button type="button" class="${store===id?'active':''}" data-shop-store="${esc(id)}" aria-pressed="${store===id}">${esc(name)}<small>${n}</small></button>`).join('')}<select id="casaShopStore" hidden aria-hidden="true"><option value="">Todas as lojas</option>${c.stores.map(s=>`<option value="${esc(s.id)}" ${store===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div>
          <div class="cs-pills" role="group" aria-label="Mostrar">${statuses.map(([id,name,icon])=>`<button type="button" class="${status===id?'active':''}" data-shop-status="${id}" aria-pressed="${status===id}">${I(icon)}${name}<small>${counts[id]}</small></button>`).join('')}</div>
        </div>
        ${promotions}<div id="casaShopGroups" class="cs-groups"></div>`;
      const categoryOf=row=>shoppingSection(row,products.get(row.catalogId));
      const paint=()=>{
        const query=PracticalFinance.norm(search),filters={
          all:()=>true,pending:row=>!row.done&&!row.notFound,done:row=>row.done,missing:row=>row.notFound,
        };
        const items=selected.filter(row=>filters[status](row)&&PracticalFinance.norm(`${row.name} ${categoryOf(row)} ${row.note||''}`).includes(query));
        const layout=$('#casaShopGroups',host);
        layout.innerHTML=shoppingGroups(c,items).map(group=>{
          return `<section class="casa-shop-group cs-group" data-shopping-group="${esc(group.id)}">${storeHeading(group)}${shoppingSections(group.rows,products).map(([name,articles])=>`
           <section class="cs-category"><h4>${esc(name)}</h4>${articles.map(row=>{
            const p=products.get(row.catalogId),price=prices.get(row.id);
            return `<article class="casa-shop-row ${row.done?'is-done':''}" data-shop-row="${esc(row.id)}">${rowCheckbox(row)}${shoppingPrice(price)}${row.note?`<p class="casa-shop-note">${esc(row.note)}</p>`:''}
              <div class="casa-actions"><button type="button" class="secondary" data-shop-edit="${esc(row.id)}">${I('edit')}Editar</button>${p?'':`<button type="button" class="secondary" data-shop-link="${esc(row.id)}">${I('box')}Associar produto</button>`}${missingButton(row)}
              <button type="button" class="secondary" data-shop-move="${esc(row.id)}">${I('transfer')}Mudar loja</button>${p?`<button type="button" class="secondary" data-shop-quantity="${esc(row.id)}">${I('sliders')}Quantidade</button>`:''}<button type="button" class="secondary cs-remove-item" data-casa-remove="${esc(row.id)}" aria-label="Remover ${esc(row.name)}" title="Remover">${I('trash')}<span>Remover</span></button></div></article>`;
           }).join('')}</section>`).join('')}</section>`;
        }).join('')||'<div class="casa-empty cs-empty"><strong>'+(selected.length?'Nenhum artigo com estes filtros':'A lista está vazia')+'</strong></div>';
        bindShoppingRows(layout);
        for(const b of layout.querySelectorAll('[data-shop-move]'))b.onclick=()=>moveItem(b.dataset.shopMove);
        for(const b of layout.querySelectorAll('[data-shop-link]'))b.onclick=()=>CasaCatalogUI.queueProductForm(b.dataset.shopLink);
        for(const b of layout.querySelectorAll('[data-shop-quantity]'))b.onclick=()=>CasaCatalogUI.adjustShoppingItem(b.dataset.shopQuantity);
        for(const b of layout.querySelectorAll('[data-casa-remove]'))b.onclick=()=>commit(()=>C.shopping(data,'remove',{id:b.dataset.casaRemove}));
      };
      $('#casaShopStore',host).onchange=e=>{store=e.target.value;render();};
      for(const b of host.querySelectorAll('[data-shop-status]'))b.onclick=()=>{
        status=b.dataset.shopStatus;
        for(const other of host.querySelectorAll('[data-shop-status]')){
          other.classList.toggle('active',other===b);
          other.setAttribute('aria-pressed',String(other===b));
        }
        paint();
      };
      for(const b of host.querySelectorAll('[data-shop-store]'))b.onclick=()=>{
        store=b.dataset.shopStore;render();
        [...host.querySelectorAll('[data-shop-store]')].find(other=>other.dataset.shopStore===store)?.focus({preventScroll:true});
      };
      $('#casaShopSearch',host).oninput=e=>{search=e.target.value;paint();};
      $('#casaStoreMode',host).onclick=()=>{inStore=true;render();$('#casaStoreMode',host)?.focus({preventScroll:true});};
      $('#casaPickProduct',host).onclick=()=>CasaCatalogUI.queueProductForm();
      $('#casaCompare',host).onclick=()=>CasaDailyUI.compareForm();
      $('#casaSavedLists',host).onclick=()=>CasaDailyUI.listsForm();
      $('#casaNewPurchase',host).onclick=()=>CasaUI.purchaseForm();
      $('#casaShoppingForm',host).onsubmit=e=>{
        e.preventDefault();
        const name=$('#casaQuickItem',host).value,quantity=$('#casaQuickQty',host).value;
        if(commit(()=>{C.shopping(data,'add',{name,qty:quantity});if(store)E.updateShopping(data,data.casa.shopping.at(-1).id,{storeId:store});}))
          $('#casaQuickItem',host)?.focus({preventScroll:true});
      };
      paint();
    }
    if(inStore)bindShoppingRows(host);
    bindCampaignFilters(host);
    $('#casaCheckout',host).disabled=!done;
    $('#casaCheckout',host).onclick=checkout;
    $('#casaPromotions',host).onclick=()=>promotionForm();
    for(const b of host.querySelectorAll('[data-shop-promo]'))b.onclick=()=>promotionForm(b.dataset.shopPromo);
    for(const b of host.querySelectorAll('[data-shop-promo-remove]'))b.onclick=()=>commit(()=>CasaDaily.savePromotion(data,b.dataset.shopPromoRemove,null),'Campanha retirada.');
  }
  function bindShoppingRows(host){
    for(const box of host.querySelectorAll('[data-casa-toggle]'))box.onchange=()=>setShoppingChecked(box,$('#casaShopping'));
    for(const b of host.querySelectorAll('[data-shop-edit]'))b.onclick=()=>editItem(b.dataset.shopEdit);
    bindMissingActions(host);
  }
  window.CasaShoppingUI=Object.freeze({render,editItem});
  const nav=PremiumUI.navigation;PremiumUI.navigation=v=>{nav?.(v);if(v==='casaShopping'){const add=$('#addTransaction');if(add)add.onclick=()=>{inStore=false;render();$('#casaQuickItem')?.focus();};}};
  render();
})();
