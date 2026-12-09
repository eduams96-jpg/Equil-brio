/* Texto pesquisável e revisão dos preços lidos dos talões. */
(() => {
  'use strict';
  const R=ReceiptFinance,$=(s,r=document)=>r.querySelector(s);
  let indexController;
  async function indexDocument(id, prices = false) {
    const tx=data.transactions.find(t=>String(t.id)===String(id));if(!tx?.attachment)return;
    const origin=key,stamp=JSON.stringify(tx),a=tx.attachment;
    if(prices&&tx.receiptText?.trim())return reviewPrices(tx,tx.receiptText);
    if(!prices&&data.closedMonths.includes(tx.date.slice(0,7)))return notice('Reabre o mês antes de guardar texto neste movimento.',true);
    form('Ler texto do comprovativo','<p id="documentIndexProgress" role="status">A preparar leitura local…</p>',()=>true,'','Fechar');
    indexController?.abort();indexController=new AbortController();const own=indexController;
    try{
      if(!/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=\r\n]+$/.test(a.data||''))throw Error('O ficheiro não está disponível para leitura.');
      const mime=a.type||(a.data.match(/^data:([^;]+);/)?.[1]||'application/octet-stream');
      const base64=a.data.slice(a.data.indexOf(',')+1),binary=atob(base64),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),file=new File([bytes],a.name||'comprovativo',{type:mime});
      const result=await ReceiptReader.read(file,s=>{const p=$('#documentIndexProgress');if(p)p.textContent=s;},own.signal,{attachment:false});
      if(own.signal.aborted||key!==origin||!$('#documentIndexProgress')||JSON.stringify(data.transactions.find(t=>t.id===tx.id))!==stamp)return;
      R.validateText(result.text);
      if(prices)return reviewPrices(tx,result.text);
      form('Confirmar texto para pesquisa','<label>Texto lido<textarea name="documentText" rows="9" maxlength="200000">'+esc(result.text)+'</textarea></label><label class="checkbox"><input name="confirmText" type="checkbox" required> Conferi o texto</label>',f=>commit(()=>{if(key!==origin||JSON.stringify(data.transactions.find(t=>t.id===tx.id))!==stamp)throw Error('O movimento mudou. Lê novamente o documento.');if(!f.has('confirmText'))throw Error('Confirma o texto.');R.validateText(f.get('documentText'));data.transactions.find(t=>t.id===tx.id).receiptText=f.get('documentText');},'Texto guardado para pesquisa.'),'Guarda apenas texto. Mantém os valores, categorias e conta do movimento.','Guardar texto');
    }catch(error){if(!own.signal.aborted)notice(error.message,true);}
  }
  function reviewPrices(tx,text) {
    const c=CasaFinance.state(data), stores=c.stores.filter(store=>!store.archived);
    const products=c.catalog.filter(product=>!product.archived).sort((a,b)=>a.name.localeCompare(b.name,'pt-PT'));
    const merchant=tx.receiptMerchant||tx.documentEntity||tx.beneficiary||'';
    const suggestedStore=stores.find(store=>R.nameKey(store.name)===R.nameKey(merchant));
    const rows=R.priceSuggestions(text);
    rows.push({name:'',price:null,quantity:null,unit:'',raw:''});
    const options=products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.unit)}</option>`).join('');
    const unitOptions=CasaFinance.stockUnits;
    const productFor=row=>{
      const clean=R.nameKey(row.name.replace(/\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|l|un)\b/giu,''));
      const matches=products.filter(p=>[R.nameKey(row.name),clean].includes(R.nameKey(p.name)));
      return matches.length===1?matches[0]:null;
    };
    const inputBase=state=>JSON.stringify([state.date,state.receiptDate,state.attachment]);
    const stamp=inputBase(tx);
    form('Rever preços do talão',
      `<div class="two-cols"><label>Loja<select name="receiptStore"><option value="">Indicar nova loja</option>${stores.map(store=>`<option value="${esc(store.id)}" ${store===suggestedStore?'selected':''}>${esc(store.name)}</option>`).join('')}</select></label><label>Nome da nova loja<input name="receiptStoreName" maxlength="160" value="${esc(merchant.slice(0,160))}"></label></div>`+
      rows.map((row,i)=>{
        const existing=productFor(row), unit=existing?.unit||row.unit||'un';
        const amount=row.quantity&&row.unit&&CasaLife.sameKind(row.unit,unit)?CasaFinance.convertCompatibleQty(row.quantity,row.unit,unit):existing?.offers[suggestedStore?.id]?.packageQty??null;
        return `<fieldset class="receipt-price-candidate" data-receipt-price="${i}"><legend>${esc(row.raw||'Adicionar artigo manualmente')}</legend>
          <label class="checkbox"><input type="checkbox" name="receiptPriceSelected" value="${i}"> Guardar este preço</label>
          <div class="two-cols"><label>Produto do catálogo<select name="receiptProduct${i}"><option value="">Criar produto</option>${options}</select></label><label>Novo produto<input name="receiptProductName${i}" maxlength="160" value="${esc(row.name)}"></label></div>
          <div class="two-cols"><label>Unidade<select name="receiptUnit${i}">${unitOptions.map(([value,label])=>`<option ${value===unit?'selected':''} value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label><label>Tamanho da embalagem<input name="receiptQuantity${i}" type="number" step="any" value="${amount??''}"></label><label>Preço por embalagem (€)<input name="receiptPrice${i}" type="number" step="any" value="${row.price??''}"></label></div></fieldset>`;
      }).join(''),fields=>commit(()=>{
        const current=data.transactions.find(row=>row.id===tx.id);
        if(!current||inputBase(current)!==stamp)throw Error('O talão mudou. Abre-o novamente para rever os preços.');
        const records=fields.getAll('receiptPriceSelected').map(i=>({catalogId:fields.get('receiptProduct'+i),name:fields.get('receiptProductName'+i),unit:fields.get('receiptUnit'+i),packageQty:Number(fields.get('receiptQuantity'+i)),price:Number(fields.get('receiptPrice'+i))}));
        CasaFinance.saveReceiptPrices(data,tx.id,{storeId:fields.get('receiptStore'),storeName:fields.get('receiptStoreName'),rows:records});
      },'Preços confirmados no histórico da Casa.'),
      'Confirma a loja, a embalagem e o preço pago por embalagem. Seleciona apenas as linhas que conferiste.', 'Guardar no histórico');
    for(const [i,row] of rows.entries()){
      const product=$(`[name=receiptProduct${i}]`),unit=$(`[name=receiptUnit${i}]`),amount=$(`[name=receiptQuantity${i}]`),name=$(`[name=receiptProductName${i}]`);
      const existing=productFor(row);
      if(existing)product.value=existing.id;
      name.closest('label').hidden=Boolean(existing);
      product.onchange=()=>{
        const selected=products.find(p=>p.id===product.value);
        name.closest('label').hidden=Boolean(selected);
        if(selected)unit.value=selected.unit;
        amount.value=row.quantity&&row.unit&&CasaLife.sameKind(row.unit,unit.value)?CasaFinance.convertCompatibleQty(row.quantity,row.unit,unit.value):selected?.offers[$('[name=receiptStore]').value]?.packageQty??'';
      };
    }
  }
  function documentDetail() {
    const preview=$('#documentsHub .document-inspector .document-preview');if(!preview)return;
    const select=$('#documentsHub .document-select[aria-pressed=true]'),tx=data.transactions.find(t=>String(t.id)===select?.dataset.documentSelect);if(!tx)return;
    preview.parentElement.querySelectorAll('.receipt-search-content,.receipt-price-action').forEach(node=>node.remove());
    const detail=document.createElement('details');detail.className='receipt-search-content workflow-detail';
    const summary=document.createElement('summary');summary.textContent='Texto e artigos pesquisáveis';detail.append(summary);
    const body=document.createElement('pre');body.textContent=[tx.receiptText,...(tx.receiptItems||[]).map(i=>i.name+' · '+i.category)].filter(Boolean).join('\n')||'Este comprovativo ainda não tem texto lido.';detail.append(body);
    const read=document.createElement('button');read.type='button';read.className='secondary';read.textContent=tx.receiptText?'Voltar a ler texto':'Ler texto para pesquisa';read.onclick=()=>indexDocument(tx.id);detail.append(read);preview.after(detail);
    if(tx.type==='expense'){
      const prices=document.createElement('button');prices.type='button';prices.className='secondary receipt-price-action';prices.textContent='Propor preços para a Casa';prices.onclick=()=>indexDocument(tx.id,true);
      preview.parentElement.querySelector('.document-selected-actions .decision-actions')?.append(prices);
    }
  }
  function render(){if(view!=='dataHub')return;if(UnifiedWorkspaceUI.dataTask()==='documents')documentDetail();}
  $('#modal').addEventListener('close',()=>{if(!$('#documentIndexProgress'))return;indexController?.abort();});
  UILifecycle.register('receipt-assistance',{afterRender:render,afterNavigation:render},40);
  window.ReceiptAssistanceUI=Object.freeze({render,indexDocument,refreshDocuments:documentDetail});render();
})();
