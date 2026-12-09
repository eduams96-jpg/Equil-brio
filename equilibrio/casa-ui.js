(() => {
  'use strict';
  const C = window.CasaFinance;
  const $ = (s,host=document) => host.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const eurFmt = new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
  const qtyFmt = new Intl.NumberFormat('pt-PT',{maximumFractionDigits:3});
  const eur = n => eurFmt.format(n);
  const qty = n => qtyFmt.format(Number(n)||0);
  const state = () => C.state(data);
  function purchaseForm() {
    form('Nova compra Casa', `<label>Supermercado<input name="casaStore" required maxlength="160"></label><label>Data<input name="casaDate" type="date" required max="${Finance.today()}" value="${Finance.today()}"></label><div id="casaPurchaseLines"></div><button type="button" id="casaAddLine" class="secondary">+ Adicionar artigo</button><p id="casaPurchaseTotal" role="status"></p>`, values => {
      const items = [...document.querySelectorAll('#casaPurchaseLines .casa-entry')].map(row=>({name:$('[name=casaItemName]',row).value.trim(),total:Number($('[name=casaItemTotal]',row).value)}));
      return commit(()=>C.addPurchase(data,{store:values.get('casaStore'),date:values.get('casaDate'),items}),'Compra Casa guardada.');
    },'Indica o valor total de cada artigo ou conjunto de embalagens. Este registo fica apenas na Casa e não altera os movimentos financeiros.');
    const update = () => { $('#casaPurchaseTotal').textContent = 'Total: ' + eur([...document.querySelectorAll('[name=casaItemTotal]')].reduce((sum,e)=>sum+Finance.cents(e.value),0)/100); };
    const addLine = () => {
      const row = document.createElement('div'); row.className='casa-entry two-cols';
      row.innerHTML='<label>Artigo<input name="casaItemName" required maxlength="160"></label><label>Valor total (€)<input name="casaItemTotal" type="number" min="0" step="0.01" required></label><button type="button" class="link-button">Remover artigo</button>';
      row.querySelector('button').onclick=()=>{row.remove();update();}; row.oninput=update;
      $('#casaPurchaseLines').append(row); update();
    };
    $('#casaAddLine').onclick=addLine; addLine();
  }
  function openPurchase(id) {
    const p = state().purchases.find(p=>p.id===id); if(!p) return notice('Compra não encontrada.',true);
    const t = data.transactions.find(t=>t.id===p.transactionId);
    const proof=t?.attachment||p.preservedPayment?.attachment;
    const lots = state().stock.filter(l=>l.purchaseId===p.id);
    const remainingQty = l => window.CasaLife?CasaLife.remaining(state(),l):l.qty;
    const stockHtml = lots.length
      ? `<div class="casa-link-preview casa-stock-preview"><b>Stock na Despensa (${lots.length} ${lots.length===1?'lote':'lotes'})</b><ul>${lots.map(l=>`<li>${esc(state().catalog.find(x=>x.id===l.catalogId)?.name||'Produto')} · ${qty(remainingQty(l))} / ${qty(l.qty)} ${esc(l.unit)}${l.location?' · '+esc(l.location):''}</li>`).join('')}</ul><button type="button" id="casaOpenPurchaseStock" class="secondary">Abrir na Despensa</button></div>`
      : '';
    const details = (proof?'<button type="button" id="casaOpenProof" class="secondary">Abrir comprovativo</button>':'')+`<p>${esc(p.date)} · <strong>${eur(p.total)}</strong></p><ul>${p.items.map(i=>`<li>${esc(i.name)} — ${eur(i.total)}${i.catalogId?`<br>${i.packages} ${i.packages===1?'embalagem':'embalagens'} × ${qty(i.packageQty)} ${esc(i.unit)} = ${qty(i.qty)} ${esc(i.unit)} de stock`:''}</li>`).join('')}</ul>`;
    form('Compra · '+esc(p.store), details + (t ? `<div class="casa-link-preview"><b>Movimento associado</b><p>${esc(t.description)} · ${esc(t.account)} · ${esc(t.category)} · ${eur(t.amount)}</p><button type="button" id="casaOpenMovement" class="secondary">Abrir movimento</button></div>` : '<p class="casa-independent-note">Registo exclusivo da Casa; sem despesa financeira associada.</p>') + stockHtml + '<button type="button" id="casaDeletePurchase" class="secondary">Eliminar compra…</button>',()=>true,t ? 'A compra e o movimento são guardados em conjunto. Usa “Corrigir valores” para ajustar os preços sem perder os lotes e o histórico.' : 'Esta compra não altera as contas financeiras até associares ou registares uma despesa.','Fechar');
    $('#casaOpenProof')?.addEventListener('click',()=>actions.receipt(null,proof));
    $('#casaOpenMovement')?.addEventListener('click',()=>{document.getElementById('modal')?.close();openMovement(t.id);});
    $('#casaOpenPurchaseStock')?.addEventListener('click',()=>{document.getElementById('modal')?.close();navigate('casaStock');});
    $('#casaDeletePurchase').onclick=()=>{
      form('Eliminar compra',`<p>Eliminar a compra de ${esc(p.store)} (${eur(p.total)})? ${t?'O movimento associado também será eliminado e o valor será reposto na conta.':''} ${p.stockPosted?'As entradas de stock desta compra também serão retiradas. Os artigos não regressam automaticamente à lista.':''}</p>`,()=>commit(()=>C.removePurchase(data,id),'Compra eliminada.'),'','Eliminar compra');
    };
    window.CasaDailyUI?.enhancePurchase(id);
    window.CasaCompleteUI?.enhancePurchase(id);
  }
  window.CasaUI=Object.freeze({purchaseForm,openPurchase});
  const previousNav=PremiumUI.navigation;
  PremiumUI.navigation=v=>{previousNav?.(v);if(v?.startsWith('casa')){const add=$('#addTransaction');if(add){if(v==='casaShopping'){add.hidden=false;add.textContent='+ Adicionar artigo';add.onclick=()=>$('#casaQuickItem')?.focus();}else add.hidden=true;}}else if(v==='dashboard'){const add=$('#addTransaction');if(add){add.hidden=false;add.textContent='+ Novo movimento';add.onclick=()=>transactionForm();}}};
  PremiumUI.navigation(view);
})();
