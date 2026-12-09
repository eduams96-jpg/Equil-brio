(function(){
  'use strict';
  const C=CasaFinance,L=CasaLife,{compareOffers:comparablePrices,storedOfferPackage:storedPackaging,offerComparison}=C;
  const I=name=>window.InterfaceUI?.icon(name)||'';
  let search='',storeSearch='',catalogStatus='active',catalogPage=0;
  let catalogSelection='',catalogSelectionSpace='';
  let catalogLayout='cards',storeFilter='all',storeOrder='name';
  const catalogWide=matchMedia('(min-width: 1080px)');
  const catalogPageSize = 48;
  const field=(l,n,v='',t='text',a='')=>`<label>${esc(l)}<input name="${esc(n)}" type="${t}" value="${esc(v)}" ${a}></label>`;
  const select=(l,n,items,v='')=>`<label>${esc(l)}<select name="${esc(n)}">${items.map(([id,text])=>`<option value="${esc(id)}" ${String(id)===String(v)?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
  const quantityFormat = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 3 });
  const microEurFormat = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 3, maximumFractionDigits: 4 });
  const qty = n => quantityFormat.format(Number(n));
  const units=C.stockUnits;
  const inspectedPrices = new WeakMap(), acceptedPrices = new WeakMap();
  function isContinenteProduct(link) {
    try { const url=new URL(link);return url.protocol==='https:'&&['www.continente.pt','continente.pt'].includes(url.host)&&/^\/produto\/[a-z\d][a-z\d-]*-\d{5,12}\.html$/i.test(url.pathname); }
    catch { return false; }
  }
  function formatUnitPrice(price,packageQty,unit){
  const {per:val,label}=offerComparison({price,packageQty},unit);
  const formatted=val>0&&Math.abs(val)<0.01?microEurFormat.format(val):eur(val);
  return formatted+' / '+esc(label);
 }
  const packageTotal=(amount,unit)=>qty(amount)+' '+unit;
  const offerPackageText=(offer,unit)=>storedPackaging(offer,unit)?.spec||(offer?packageTotal(offer.packageQty,unit):'');
  function packageInputs(row,unit){
    const countField=row.querySelector('[data-offer-count]'),content=row.querySelector('[data-offer-content]').value.trim();
    if(!countField.validity.valid)throw Error('Indica um número inteiro de unidades por embalagem.');
    if(/^(?:\d+\s*[x×])|×/i.test(content))throw Error('Coloca o número de unidades no primeiro campo e o conteúdo de uma só unidade no segundo.');
    const count=countField.valueAsNumber||1;
    const size=content||(countField.value&&/^(un|garrafa|lata|frasco|saco|pack|caixa|dose|rolo|par)$/.test(unit)?'1 '+unit:'');
    if(!size&&countField.value)throw Error('Indica o conteúdo de cada unidade, por exemplo 250 ml.');
    return size?(count>1?count+' × ':'')+size:'';
  }
  function offerFields(index,offer,unit){
    const pack=offer?C.offerPackageParts(offerPackageText(offer,unit),unit):null;
    return '<div class="catalog-offer-fields">'+
      field('N.º de unidades','offerCount_'+index,pack?.count??'','number','data-offer-count min="1" step="1" inputmode="numeric" placeholder="1"')+
      field('Conteúdo por unidade','offerContent_'+index,pack?packageTotal(pack.amount,pack.unit):'','text','data-offer-content maxlength="55" placeholder="Ex.: 250 ml"')+
      field('Preço da embalagem (€)','offerPrice_'+index,offer?.price||'','number','data-offer-price min="0" step="0.01" placeholder="Opcional"')+
      '<div class="catalog-offer-metric"><span>Preço comparável</span><output class="catalog-offer-total" data-offer-unit aria-live="off"></output></div></div>'+
      '<div class="catalog-offer-stock" data-offer-stock hidden>'+field('Quantidade a acrescentar ao stock','offerStock_'+index,offer?.packageQty??'','number','data-stock-qty min="0.001" step="0.001" disabled')+'</div>'+
      field('Link na loja','offerUrl_'+index,offer?.url||'','url','data-offer-url placeholder="https://…"')+
      (window.financasDesktop?.consultContinentePrice?'<button type="button" class="secondary catalog-consult-price" data-consult-price hidden>Consultar preço</button><div class="catalog-price-inspection" data-price-inspection hidden></div>':'');
  }
  function readOffer(row,unit){
    const input=row.querySelector('[data-offer-price]');
    if(!input.validity.valid)throw Error('Indica um preço válido para a embalagem.');
    const price=Number(input.value||0);
    const raw=packageInputs(row,unit);
    const stock=row.querySelector('[data-stock-qty]');
    const pack=raw||price>0?C.parseOfferPackage(raw,unit,stock.value===''?undefined:stock.valueAsNumber):{qty:1};
    const url=row.querySelector('[data-offer-url]').value.trim(),accepted=acceptedPrices.get(row);
    const confirmPrice=accepted?.url===url&&accepted.price===price&&accepted.count===row.querySelector('[data-offer-count]').value&&accepted.content===row.querySelector('[data-offer-content]').value.trim();
    return {packageQty:pack.qty,packageSpec:pack.spec,price,url,confirmPrice,comparison:offerComparison({price,packageQty:pack.qty},unit,pack)};
  }
  function updatePriceControls(row) {
    const button=row.querySelector('[data-consult-price]');if(!button)return;
    const url=row.querySelector('[data-offer-url]').value.trim();
    button.hidden=!isContinenteProduct(url);
    const review=row.querySelector('[data-price-inspection]');
    if(review.dataset.link!==url){review.hidden=true;review.replaceChildren();inspectedPrices.delete(row);}
  }
  async function handlePriceAction(event, refresh) {
    const button=event.target.closest('[data-consult-price],[data-apply-observed-price]');
    if(!button)return;
    const row=button.closest('[data-catalog-offer],#catalogSingleOffer');
    const url=row.querySelector('[data-offer-url]').value.trim(),review=row.querySelector('[data-price-inspection]');
    if(button.hasAttribute('data-apply-observed-price')){
      const observed=inspectedPrices.get(row);
      if(!observed||observed.link!==url)return;
      const count=row.querySelector('[data-offer-count]'),content=row.querySelector('[data-offer-content]');
      if(observed.packaging){
        try{
          const parts=C.offerPackageParts(observed.packaging);
          count.value=parts.count;
          content.value=packageTotal(parts.amount,parts.unit);
        }catch{}
      }
      row.querySelector('[data-offer-price]').value=observed.price.toFixed(2);
      const store=row.querySelector('[data-offer-store]');if(store&&!store.value.trim())store.value='Continente';
      acceptedPrices.set(row,{url,price:observed.price,count:count.value,content:content.value.trim()});
      review.textContent='Preço colocado no formulário. Guarda para o confirmar no catálogo.';
      refresh();
      return;
    }
    button.disabled=true;button.textContent='A consultar…';review.hidden=false;review.dataset.link=url;
    review.textContent='A consultar a ficha do Continente…';
    try{
      const observed=await window.financasDesktop.consultContinentePrice(url);
      if(!review.isConnected||row.querySelector('[data-offer-url]').value.trim()!==url)return;
      inspectedPrices.set(row,{...observed,link:url});
      const details=[observed.packaging?'Embalagem: '+observed.packaging:'Embalagem por confirmar','Consulta: '+dateLabel(observed.observedOn)];
      if(observed.recommended!==null)details.push('PVPR: '+eur(observed.recommended));
      if(observed.deposit!==null)details.push('Depósito reembolsável: '+eur(observed.deposit));
      review.innerHTML=`<strong>${esc(observed.name)} · ${eur(observed.price)}</strong><p>${details.map(esc).join(' · ')}</p><button type="button" class="secondary" data-apply-observed-price>Usar este preço</button>`;
    }catch(error){
      if(review.isConnected&&row.querySelector('[data-offer-url]').value.trim()===url)review.textContent=String(error.message||error).replace(/^Error invoking remote method '[^']+': Error: /,'');
    }finally{button.disabled=false;button.textContent='Consultar preço';}
  }
  function previewOffer(row,unit){
    const output=row.querySelector('[data-offer-unit]');
    const stock=row.querySelector('[data-offer-stock]'),stockInput=stock.querySelector('input');
    output.textContent='—';row.classList.remove('has-best-price');stock.hidden=true;stockInput.disabled=true;
    updatePriceControls(row);
    try{
      const spec=packageInputs(row,unit);
      if(!spec)return null;
      const parsed=C.parseOfferPackage(spec,unit);
      if(parsed.comparisonUnit){stock.hidden=false;stockInput.disabled=false;stockInput.placeholder=packageTotal(parsed.qty,unit);}
      const offer=readOffer(row,unit),{amount,basis}=offer.comparison;
      const total=document.createElement('span');total.textContent=packageTotal(amount,basis)+' no total'+(parsed.comparisonUnit?' · '+packageTotal(offer.packageQty,unit)+' no stock':'');
      const comparable=document.createElement('strong');
      comparable.innerHTML=offer.price>0?formatUnitPrice(offer.price,amount,basis):'Preço em falta';
      output.replaceChildren(total,comparable);
      return offer.price>0?offer.comparison:null;
    }catch(error){output.textContent=error.message;return null;}
  }


  function parseHtmlOrTextRows(htmlText,plainText){
    if(htmlText&&/<table|<tr|<td/i.test(htmlText)){
      const doc=new DOMParser().parseFromString(htmlText,'text/html');
      const records=[...doc.querySelectorAll('tr')].map((tr,i)=>{const cells=[...tr.querySelectorAll('th,td')];return{values:cells.map(c=>c.textContent.replace(/\s+/g,' ').trim()),urls:cells.map(c=>c.querySelector('a[href]')?.getAttribute('href')||''),rowNumber:i+1};});
      const rows=C.catalogTableRows(records);if(rows.length)return rows;
    }
    return C.catalogTableRows(C.delimitedTable(String(plainText||'')));
  }

  async function parseXlsxFile(file){
    if(file.size>10*1024*1024)throw Error('O Excel excede o limite de 10 MB.');
    const buf=await file.arrayBuffer();
    if(buf.byteLength>10*1024*1024||buf.byteLength<22)throw Error('Ficheiro Excel inválido ou demasiado grande.');
    const view=new DataView(buf),bytes=new Uint8Array(buf);
    let eocd=-1;
    for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){
      if(view.getUint32(i,true)===0x06054b50){eocd=i;break;}
    }
    if(eocd<0)throw Error('O ficheiro selecionado não é um ficheiro Excel (.xlsx) válido.');
    const cdCount=view.getUint16(eocd+10,true),cdOffset=view.getUint32(eocd+16,true);
    if(cdCount>5000||cdOffset>eocd)throw Error('Estrutura do Excel inválida.');
    const entries=new Map();let totalSize=0;
    let pos=cdOffset;
    for(let i=0;i<cdCount;i++){
      if(pos+46>eocd||view.getUint32(pos,true)!==0x02014b50)throw Error('Estrutura do Excel incompleta.');
      const method=view.getUint16(pos+10,true),compSize=view.getUint32(pos+20,true),nameLen=view.getUint16(pos+28,true),extraLen=view.getUint16(pos+30,true),commentLen=view.getUint16(pos+32,true),localOffset=view.getUint32(pos+42,true);
      const size=view.getUint32(pos+24,true);totalSize+=size;if(size>20*1024*1024||totalSize>80*1024*1024||pos+46+nameLen+extraLen+commentLen>eocd||localOffset+30>cdOffset||view.getUint16(pos+8,true)&1)throw Error('Excel demasiado grande, encriptado ou inválido.');
      const name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+nameLen));
      entries.set(name,{method,compSize,localOffset,size});
      pos+=46+nameLen+extraLen+commentLen;
    }
    async function readEntryText(name){
      const e=entries.get(name);if(!e)return '';
      const lNameLen=view.getUint16(e.localOffset+26,true),lExtraLen=view.getUint16(e.localOffset+28,true);
      const start=e.localOffset+30+lNameLen+lExtraLen;
      if(start+e.compSize>cdOffset||view.getUint32(e.localOffset,true)!==0x04034b50)throw Error('Estrutura do Excel inválida.');
      const slice=bytes.subarray(start,start+e.compSize);
      if(e.method===0)return new TextDecoder().decode(slice);
      if(e.method===8&&typeof DecompressionStream!=='undefined'){
        const stream=new Blob([slice]).stream().pipeThrough(new DecompressionStream('deflate-raw')),reader=stream.getReader(),chunks=[];let size=0;
        try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>20*1024*1024||size>e.size)throw Error('Folha de cálculo demasiado grande.');chunks.push(value);}if(size!==e.size)throw Error('Folha de cálculo incompleta.');}catch(error){await reader.cancel().catch(()=>{});throw error;}
        const out=new Uint8Array(size);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length;}return new TextDecoder().decode(out);
      }
      throw Error('Método de compressão do Excel não suportado neste ambiente.');
    }
    const sstXml=await readEntryText('xl/sharedStrings.xml');
    const sharedStrings=[];
    if(sstXml){
      const sstDoc=new DOMParser().parseFromString(sstXml,'application/xml');
      for(const si of sstDoc.getElementsByTagName('si')){
        const ts=[...si.getElementsByTagName('t')].map(t=>t.textContent||'').join('');
        sharedStrings.push(ts);
      }
    }
    let sheetName=[...entries.keys()].find(k=>/^xl\/worksheets\/sheet\d+\.xml$/i.test(k))||'xl/worksheets/sheet1.xml';
    const workbookXml=await readEntryText('xl/workbook.xml'),workbookRels=await readEntryText('xl/_rels/workbook.xml.rels');
    if(workbookXml&&workbookRels){const wb=new DOMParser().parseFromString(workbookXml,'application/xml'),rels=new DOMParser().parseFromString(workbookRels,'application/xml'),first=[...wb.getElementsByTagName('sheet')].find(n=>!n.getAttribute('state')||n.getAttribute('state')==='visible'),id=first?.getAttribute('r:id'),rel=[...rels.getElementsByTagName('Relationship')].find(n=>n.getAttribute('Id')===id&&!n.getAttribute('TargetMode'));
      if(rel){const target=new URL(rel.getAttribute('Target'),'https://local/xl/workbook.xml');const name=target.pathname.slice(1);if(target.origin==='https://local'&&entries.has(name))sheetName=name;}
    }
    const sheetBase=sheetName.split('/').pop();
    const relsName=`xl/worksheets/_rels/${sheetBase}.rels`;
    const sheetXml=await readEntryText(sheetName);
    if(!sheetXml)throw Error('Não foi possível encontrar a folha de cálculo dentro do ficheiro .xlsx.');
    const relsXml=await readEntryText(relsName);
    const relMap=new Map();
    if(relsXml){
      const relsDoc=new DOMParser().parseFromString(relsXml,'application/xml');
      for(const rel of relsDoc.getElementsByTagName('Relationship')){
        const id=rel.getAttribute('Id'),target=rel.getAttribute('Target');
        if(id&&target)relMap.set(id,target);
      }
    }
    const sheetDoc=new DOMParser().parseFromString(sheetXml,'application/xml');
    const cellLinks=new Map();
    for(const hl of sheetDoc.getElementsByTagName('hyperlink')){
      const ref=hl.getAttribute('ref');
      const rId=hl.getAttribute('r:id')||hl.getAttribute('id');
      const target=rId?relMap.get(rId):(hl.getAttribute('location')||'');
      if(ref&&target&&/^https?:\/\//i.test(target))cellLinks.set(ref,target);
    }
    const colIndex=ref=>{
      const m=String(ref||'').match(/^[A-Z]+/);if(!m)return 0;
      let idx=0;for(const ch of m[0])idx=idx*26+(ch.charCodeAt(0)-64);
      return idx-1;
    };
    const outRows=[];
    for(const rowEl of sheetDoc.getElementsByTagName('row')){
      const vals=[],urls=[];
      for(const cEl of rowEl.getElementsByTagName('c')){
        const ref=cEl.getAttribute('r')||'';
        const idx=colIndex(ref);
        const tAttr=cEl.getAttribute('t');
        let textVal='';
        if(tAttr==='s'){
          const vEl=cEl.getElementsByTagName('v')[0];
          const sIdx=Number(vEl?.textContent||0);
          textVal=sharedStrings[sIdx]??'';
        }else if(tAttr==='inlineStr'){
          textVal=[...cEl.getElementsByTagName('t')].map(n=>n.textContent||'').join('');
        }else{
          const vEl=cEl.getElementsByTagName('v')[0];
          textVal=vEl?.textContent||'';
        }
        vals[idx]=String(textVal).trim();
        if(cellLinks.has(ref))urls[idx]=cellLinks.get(ref);
      }
      outRows.push({values:vals,urls,rowNumber:Number(rowEl.getAttribute('r'))||outRows.length+1});
    }
    return C.catalogTableRows(outRows);
  }

  function importTableModal(){
    let stagedRows=[],rawRows=[],load=0;
    form(
      'Importar tabela de Produtos, Categorias, Preços e Stock',
      `<div class="casa-table-importer">`+
        `<p class="muted">Importa diretamente a tua tabela do Excel (<code>Produto | Categoria | Qtd Unitária | Marca | Supermercado | Preço Unitário | Stock</code>). Os links colocados na coluna <b>Marca</b> (ou Produto) são automaticamente associados ao produto e ao respetivo supermercado, e os supermercados sem preço ficam assinalados com aviso.</p>`+
        `<div class="u-actions importer-top-actions">`+
          `<label class="secondary file-btn">📂 Escolher ficheiro Excel (.xlsx / .csv)<input type="file" id="casaCatalogFileInput" accept=".xlsx,.csv,.tsv,.txt,.html" hidden></label>`+

        `</div>`+
        `<label>Ou seleciona as células no Excel, faz <b>Ctrl+C</b> e cola aqui (<b>Ctrl+V</b>) — preserva automaticamente os links da Marca:<div id="casaExcelPasteZone" class="casa-excel-paste-zone" contenteditable="true" role="textbox" aria-label="Área de colagem do Excel" data-placeholder="Clica aqui e prime Ctrl+V para colar a tabela do Excel com os links da Marca…"></div></label>`+
        `<label class="checkbox"><input type="checkbox" name="importSeparateVariants" checked> Separar embalagens diferentes do mesmo produto na mesma loja; distinguir a marca quando necessário para conservar os links.</label>`+
        `<label class="checkbox"><input type="checkbox" name="importApplyStock" checked> Criar lote inicial de Stock na Despensa para os produtos com Stock &gt; 0 (apenas se ainda não tiverem stock registado)</label>`+
        `<div id="casaImportPreviewBox" class="casa-import-preview-box"><p class="muted">Escolhe um ficheiro <b>.xlsx</b>, cola a tua tabela acima para pré-visualizar.</p></div>`+
      `</div>`,
      f=>{
        if(!stagedRows.length)throw Error('Carrega ou cola primeiro a tabela de produtos antes de confirmar.');
        const applyStock=Boolean($('#modalContent [name=importApplyStock]')?.checked);
        return commit(()=>{
          const res=C.importCatalogTable(data,stagedRows,{applyStock});
          setTimeout(()=>notice(`Importação concluída: ${res.productsCreated} novo(s), ${res.productsUpdated} atualizado(s), ${res.offersSaved} oferta(s) de supermercado${res.missingPriceCount?` (${res.missingPriceCount} sem preço)`:''}.`),10);
        },'Catálogo de produtos e categorias importado com sucesso.');
      },
      'Podes voltar a importar a tabela sempre que quiseres atualizar preços ou adicionar novos produtos sem duplicar os existentes.',
      'Importar para o Catálogo'
    );

    const content=$('#modalContent');
    const previewBox=$('#casaImportPreviewBox',content);
    const pasteZone=$('#casaExcelPasteZone',content);
    const fileInput=$('#casaCatalogFileInput',content);


    const renderPreview=inputRows=>{
      rawRows=inputRows;const prepared=C.catalogVariants(inputRows);const rows=content.querySelector('[name=importSeparateVariants]').checked?prepared.rows:inputRows.map(r=>({...r}));
      stagedRows=rows;
      if(!rows.length){
        previewBox.innerHTML='<p class="muted">Nenhuma linha detetada. Verifica o formato da tabela.</p>';
        return;
      }
      const parsePreviewPrice=v=>{let s=String(v??0).trim().replace(/[^0-9.,-]/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(s.includes(','))s=s.replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return Number(s);};
      const uniqueProds=new Set(rows.map(r=>String(r.name||'').toLowerCase())).size;
      const withLinks=rows.filter(r=>r.url).length;
      const missingPackages=rows.filter(r=>!String(r.unitQty||'').trim()).length;
      const missingPrices=rows.filter(r=>!(parsePreviewPrice(r.price)>0)).length;
      previewBox.innerHTML=
        (prepared.separatedRows?`<p class="importer-variant-note">${prepared.separatedNames} nome(s) com variantes na mesma loja: ${prepared.separatedRows} linha(s) ${content.querySelector('[name=importSeparateVariants]').checked?'separadas por embalagem / marca':'mantidas juntas; a última oferta de cada loja será a atual'}. Confere os nomes e links na pré-visualização.</p>`:'')+
        `<div class="importer-summary-bar">`+
          `<span class="reconcile-pill is-ok"><b>${rows.length}</b> linha(s) lida(s)</span>`+
          `<span class="reconcile-pill"><b>${uniqueProds}</b> produto(s)</span>`+
          `<span class="reconcile-pill"><b>${withLinks}</b> link(s) na Marca</span>`+
          (missingPackages?`<span class="reconcile-pill is-warn">${missingPackages} embalagem(ns) por indicar · provisoriamente 1 un</span>`:'')+
          (missingPrices?`<span class="reconcile-pill is-warn"><b>${missingPrices}</b> c/ aviso de preço em falta</span>`:'')+
        `</div>`+
        `<div class="u-table-scroll importer-preview-scroll"><table class="u-table"><thead><tr><th>Produto</th><th>Categoria</th><th>Qtd Unitária</th><th>Marca (e Link)</th><th>Supermercado</th><th>Preço Unit.</th><th>Stock</th></tr></thead><tbody>`+
        rows.slice(0,100).map((r,idx)=>{
          const numP=parsePreviewPrice(r.price);
          const safeUrl=/^https?:\/\//i.test(String(r.url||'').trim());
          return `<tr>`+
            `<td><b>${esc(r.name)}</b></td>`+
            `<td>${esc(r.category||'—')}</td>`+
            `<td>${r.unitQty?esc(r.unitQty):'<span class="negative">Por indicar · unidade provisória</span>'}</td>`+
            `<td>${esc(r.brand||'—')} ${safeUrl?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" class="brand-link-badge" title="${esc(r.url)}">🔗 Link</a>`:''}`+
              `<input type="url" class="importer-inline-url" data-row-url="${idx}" value="${esc(r.url||'')}" placeholder="https://… (opcional)">`+
            `</td>`+
            `<td>${esc(r.storeName||'—')}</td>`+
            `<td class="amount">${numP>0?eur(numP):'<span class="offer-missing-price-badge">⚠ Falta preço</span>'}</td>`+
            `<td>${esc(String(r.stock??0))}</td>`+
          `</tr>`;
        }).join('')+
        `</tbody></table></div>`;
      for(const inp of previewBox.querySelectorAll('[data-row-url]')){
        inp.oninput=()=>{
          const i=Number(inp.dataset.rowUrl);
          if(stagedRows[i])stagedRows[i].url=inp.value.trim();
        };
      }
    };



    content.querySelector('[name=importSeparateVariants]').onchange=()=>{try{renderPreview(rawRows);}catch(error){stagedRows=[];previewBox.textContent=error.message;}};
    pasteZone.addEventListener('paste',e=>{
      e.preventDefault();
      load++;stagedRows=[];
      const html=e.clipboardData?.getData('text/html')||'';
      const text=e.clipboardData?.getData('text/plain')||'';
      pasteZone.textContent=text.slice(0,300)+(text.length>300?'…':'');
      try{renderPreview(parseHtmlOrTextRows(html,text));}catch(error){stagedRows=[];previewBox.textContent=error.message;}
    });
    pasteZone.addEventListener('input',()=>{
      load++;stagedRows=[];
      try{renderPreview(parseHtmlOrTextRows(pasteZone.innerHTML,pasteZone.innerText));}catch(error){previewBox.textContent=error.message;}
    });

    fileInput.onchange=async()=>{
      const file=fileInput.files?.[0];
      if(!file)return;const ticket=++load;stagedRows=[];previewBox.innerHTML='<p>A ler o ficheiro…</p>';
      try{
        if(file.size>10*1024*1024)throw Error('O ficheiro excede o limite de 10 MB.');
        if(/\.xlsx$/i.test(file.name)){
          const rows=await parseXlsxFile(file);
          if(ticket!==load||!content.isConnected)return;renderPreview(rows);
        }else{
          const text=await file.text();
          const rows=parseHtmlOrTextRows(/<table/i.test(text)?text:'',text);
          if(ticket!==load||!content.isConnected)return;renderPreview(rows);
        }
      }catch(err){
        if(ticket!==load||!content.isConnected)return;stagedRows=[];
        previewBox.innerHTML=`<p class="negative">${esc(err.message||'Não foi possível ler o ficheiro.')}</p>`;
      }
    };
  }

  function productForm(id){
    const c=C.state(data),p=c.catalog.find(p=>p.id===id),stores=c.stores.filter(s=>!s.archived);
    const storeOptions='<datalist id="casaStoreOptions">'+stores.map(s=>`<option value="${esc(s.name)}">`).join('')+'</datalist>';
    const offerRow=(index,storeName='',offer)=>`<fieldset class="catalog-offer" data-catalog-offer><legend>${I('store')}Supermercado</legend>
      <div class="catalog-offer-head">${field('Loja','offerStore_'+index,storeName,'text','list="casaStoreOptions" data-offer-store maxlength="160" placeholder="Escolhe ou escreve o nome"')}
      <button type="button" class="secondary" data-remove-offer>Remover</button></div>${offerFields(index,offer,p?.unit||'un')}</fieldset>`;
    const legacyLink=p?.url?`<div class="product-legacy-link"><p>Link geral anterior: <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.url)}</a></p><label class="checkbox"><input type="checkbox" name="clearProductUrl"> Remover link geral antigo</label></div>`:'';
    form(p?'Editar produto':'Novo produto',`<div class="catalog-product-editor">
      <section><h3>${I('box')}Dados do produto</h3><div class="catalog-product-fields">
      ${field('Nome','productName',p?.name||'','text','required maxlength="160"')}
      ${select('Unidade de stock','productUnit',units,p?.unit||'un')}
      ${field('Marca','productBrand',p?.brand||'')}
      ${field('Código de barras','productBarcode',p?.barcode||'','text','inputmode="numeric" maxlength="32"')}
      </div>${legacyLink}</section>
      <section><div class="catalog-offers-heading"><h3>${I('tag')}Preços e links por supermercado</h3>
      <button type="button" class="secondary" id="addProductOffer">${I('plus')}Adicionar supermercado</button></div>
      ${storeOptions}<div id="productOffersRows"></div></section></div>`,v=>{
      const unit=v.get('productUnit'),offers=[];
      for(const row of document.querySelectorAll('#productOffersRows [data-catalog-offer]')){
        const storeName=row.querySelector('[data-offer-store]').value.trim();
        if(!storeName){
          if([...row.querySelectorAll('input')].some(input=>input.value.trim()))throw Error('Indica o supermercado para essa embalagem.');
          continue;
        }
        offers.push({...readOffer(row,unit),storeName});
      }
      return commit(()=>C.saveProductOffers(data,{id,name:v.get('productName'),category:p?.category||'',unit,brand:v.get('productBrand'),url:v.get('clearProductUrl')?'':p?.url,barcode:v.get('productBarcode'),notes:p?.notes||'',archived:p?.archived||false},offers,{replaceActiveOffers:true}),'Produto guardado.');
    });
    const offersHost=$('#productOffersRows'),unitSelect=$('[name=productUnit]');
    const updateUnits=()=>{
      const priced=[];
      for(const row of offersHost.querySelectorAll('[data-catalog-offer]')){
        const comparison=previewOffer(row,unitSelect.value);
        if(comparison&&row.querySelector('[data-offer-store]').value.trim())priced.push({row,...comparison});
      }
      if(priced.some(offer=>offer.label!==priced[0].label))return;
      const best=Math.min(...priced.map(offer=>offer.per));
      if(priced.some(offer=>offer.per-best>1e-9))for(const offer of priced){
        if(Math.abs(offer.per-best)>1e-9)continue;
        offer.row.classList.add('has-best-price');
        const badge=document.createElement('small');badge.className='catalog-price-best';badge.textContent='Melhor preço por unidade';
        offer.row.querySelector('[data-offer-unit]').append(badge);
      }
    };
    let count=0;
    for(const [storeId,offer] of Object.entries(p?.offers||{})){
      const store=stores.find(s=>s.id===storeId);
      if(store)offersHost.insertAdjacentHTML('beforeend',offerRow(count++,store.name,offer));
    }
    if(!count)offersHost.insertAdjacentHTML('beforeend',offerRow(count++));
    $('#addProductOffer').onclick=()=>{
      offersHost.insertAdjacentHTML('beforeend',offerRow(count++));
      offersHost.lastElementChild.querySelector('[data-offer-store]').focus();
    };
    offersHost.oninput=updateUnits;
    offersHost.onclick=event=>{
      const remove=event.target.closest('[data-remove-offer]');
      if(remove){remove.closest('[data-catalog-offer]').remove();$('#addProductOffer').focus();updateUnits();}
      else handlePriceAction(event,updateUnits);
    };
    unitSelect.onchange=updateUnits;updateUnits();
  }
  function offerForm(productId,storeId,consult=false){
    const c=C.state(data),p=c.catalog.find(p=>p.id===productId),stores=c.stores.filter(s=>!s.archived);
    if(!p)return;
    if(!stores.length)return storeForm();
    const first=stores.find(s=>s.id===storeId)?.id||stores[0].id;
    form('Preço · '+esc(p.name),select('Supermercado','offerStore',stores.map(s=>[s.id,s.name]),first)+
      '<div id="catalogSingleOffer" class="catalog-offer">'+offerFields('single',p.offers[first],p.unit)+'</div>',v=>{
      const offer=readOffer($('#catalogSingleOffer'),p.unit);
      return commit(()=>C.setOffer(data,productId,v.get('offerStore'),offer),'Supermercado e preço atualizados.');
    });
    const editor=$('#catalogSingleOffer'),update=()=>previewOffer(editor,p.unit);
    editor.oninput=update;
    editor.onclick=event=>handlePriceAction(event,update);
    $('[name=offerStore]').onchange=e=>{inspectedPrices.delete(editor);acceptedPrices.delete(editor);editor.innerHTML=offerFields('single',p.offers[e.target.value],p.unit);update();};
    update();
    if(consult)editor.querySelector('[data-consult-price]:not([hidden])')?.click();
  }
  function storeForm(id){
    const s=C.state(data).stores.find(s=>s.id===id);
    form(s?'Editar supermercado':'Novo supermercado',field('Nome','storeName',s?.name||'','text','required')+field('Morada desta loja','storeAddress',s?.address||'','text','maxlength="240"')+'<details class="catalog-options"><summary>Deslocação à loja</summary>'+
      field('Ponto de partida da distância','storeOrigin',s?.routeOrigin??C.state(data).travelOrigin??'','text','maxlength="240"')+
      select('Tipo de distância','storeRouteKind',[['estimate','Estimativa'],['road','Por estrada'],['straight','Linha reta']],s?.routeKind||'estimate')+
      field('Tempo ida e volta (min, opcional)','storeDuration',s?.durationMinutes??'','number','min="0" max="720" step="1"')+
      field('Distância ida e volta (km)','storeDistance',s?.distanceKm??'','number','min="0" max="1000" step="0.1" inputmode="decimal" placeholder="ex.: 8"')+'</details>',v=>commit(()=>C.saveStore(data,{id,name:v.get('storeName'),archived:s?.archived||false,distanceKm:v.get('storeDistance'),address:v.get('storeAddress'),routeOrigin:v.get('storeOrigin'),routeKind:v.get('storeRouteKind'),durationMinutes:v.get('storeDuration')}),'Supermercado guardado.'),'Usa a morada da loja específica. Para calcular o custo no comparador, guarda a distância por estrada ou estimada desde o ponto de partida indicado.');
  }
  function queueProductForm(id){
    const c=C.state(data),item=c.shopping.find(s=>s.id===id),products=c.catalog.filter(p=>!p.archived&&Object.keys(p.offers).some(sid=>c.stores.some(s=>s.id===sid&&!s.archived)));
    if(!products.length)return notice('Configura primeiro um produto, um supermercado e o respetivo preço.',true);
    const p0=products.find(p=>p.id===item?.catalogId)||products[0],storesFor=p=>c.stores.filter(s=>!s.archived&&p.offers[s.id]).map(s=>[s.id,`${s.name} · ${qty(p.offers[s.id].packageQty)} ${p.unit} · ${p.offers[s.id].price>0?eur(p.offers[s.id].price):'⚠ Falta preço'}`]);
    form(item?'Associar artigo ao catálogo':'Adicionar do catálogo',select('Produto','queueProduct',products.map(p=>[p.id,`${p.name} (${p.unit})`]),p0.id)+select('Supermercado','queueStore',storesFor(p0),item?.storeId)+field('Quantidade necessária','requestedQty',item?.requestedQty||1,'number','required min="0.001" step="0.001"')+'<p id="queueCalc" class="muted"></p>',v=>commit(()=>C.queueProduct(data,{id,catalogId:v.get('queueProduct'),storeId:v.get('queueStore'),requestedQty:Number(v.get('requestedQty'))}),'Artigo adicionado à lista.'));
    const calc=()=>{
      const p=products.find(p=>p.id===$('[name=queueProduct]').value),o=p.offers[$('[name=queueStore]').value];
      const req=Number($('[name=requestedQty]').value||0),packs=o&&req>0?Math.ceil(Math.round(req*1000)/Math.round(o.packageQty*1000)):0;
      $('#queueCalc').textContent=o&&packs?(o.price>0?`Compra prevista: ${packs} × ${qty(o.packageQty)} ${p.unit} = ${qty(packs*o.packageQty)} ${p.unit} · ${eur(packs*o.price)}`:`Compra prevista: ${packs} × ${qty(o.packageQty)} ${p.unit} · ⚠ Falta colocar preço nesta loja`):'';
    };
    const stores=()=>{const p=products.find(p=>p.id===$('[name=queueProduct]').value);$('[name=queueStore]').innerHTML=c.stores.filter(s=>!s.archived&&p.offers[s.id]).map(s=>`<option value="${esc(s.id)}">${esc(s.name)} · ${qty(p.offers[s.id].packageQty)} ${esc(p.unit)} · ${p.offers[s.id].price>0?eur(p.offers[s.id].price):'⚠ Falta preço'}</option>`).join('');calc();};
    $('[name=queueProduct]').onchange=stores;$('[name=queueStore]').onchange=calc;$('[name=requestedQty]').oninput=calc;calc();
  }
  function adjustShoppingItem(id){
    const c=C.state(data),s=c.shopping.find(s=>s.id===id),p=c.catalog.find(p=>p.id===s?.catalogId),o=p?.offers[s?.storeId];
    if(!s||!p||!o)return;
    const defaultPacks=Math.ceil(Math.round(s.requestedQty*1000)/Math.round(o.packageQty*1000)),ov=s.purchaseOverride;
    form('Ajustar compra · '+esc(p.name),`<p class="muted">Embalagem configurada: ${qty(o.packageQty)} ${esc(p.unit)} · Preço catálogo: ${o.price>0?eur(o.price):'⚠ Em falta'}</p>`+field('Embalagens a comprar','overridePackages',ov?.packages||defaultPacks,'number','required min="1" step="1"')+field('Preço por embalagem nesta compra (€)','overridePrice',ov?.price||(o.price>0?o.price:''),'number','required min="0.01" step="0.01"'),v=>commit(()=>C.change(data,draft=>{const row=draft.casa.shopping.find(x=>x.id===id);row.purchaseOverride={packageQty:o.packageQty,packages:Number(v.get('overridePackages')),price:Number(v.get('overridePrice'))};}),'Valor desta compra ajustado.'));
  }
  function checkoutForm(selectedIds){
    try{
      const ids=Array.isArray(selectedIds)?selectedIds:C.state(data).shopping.filter(s=>s.done).map(s=>s.id),groups=C.quote(data,ids),expected=JSON.stringify(groups),batchId=Finance.id();
      const byStore=new Map();for(const id of ids){const row=C.state(data).shopping.find(s=>s.id===id);if(!byStore.has(row.storeId))byStore.set(row.storeId,[]);byStore.get(row.storeId).push(id);}
      const summary=groups.map(g=>'<section class="casa-checkout-group"><h3>'+esc(g.store)+'</h3>'+g.items.map((i,n)=>{const key=ids.indexOf(byStore.get(g.storeId)[n]);return '<div class="casa-checkout-line"><strong>'+esc(i.name)+'</strong><small>'+qty(i.packageQty)+' '+esc(i.unit)+' por embalagem</small>'+field('Embalagens compradas','checkoutQty'+key,i.packages,'number','required min="1" step="1"')+field('Preço final por embalagem (€)','checkoutPrice'+key,i.price,'number','required min="0.01" step="0.01"')+'</div>';}).join('')+field('Desconto adicional do talão (€)','checkoutDiscount'+groups.indexOf(g),0,'number','required min="0" step="0.01"')+'</section>').join('');
      const values=()=>({adjustments:Object.fromEntries(ids.map((id,i)=>[id,{packages:Number($('[name=checkoutQty'+i+']').value),price:Number($('[name=checkoutPrice'+i+']').value)}])),discounts:Object.fromEntries(groups.map((g,i)=>[g.storeId,Number($('[name=checkoutDiscount'+i+']').value)]))});
      form('Concluir compras',summary+'<p id="casaCheckoutTotal" role="status" aria-live="polite"></p>'+field('Data','checkoutDate',Finance.today(),'date',`required max="${Finance.today()}"`),v=>commit(()=>C.checkout(data,{ids,expected,batchId,...values(),date:v.get('checkoutDate')}),'Compras concluídas: talões e stock guardados.'),'Confirma o preço final por embalagem. Regista no desconto do talão apenas reduções adicionais aplicadas nesta compra. O saldo e os cupões para usar mais tarde ficam fora do valor pago.','Confirmar compras');
      const total=()=>{try{const v=values(),actual=C.quote(data,ids,v.adjustments);let sum=0;const lines=actual.map(g=>{const discount=v.discounts[g.storeId];if(!Number.isFinite(discount)||discount<0||Finance.money(discount)!==discount||discount>g.total)throw Error('Confirma o desconto de cada talão.');const n=Finance.money(g.total-discount);sum=Finance.money(sum+n);return esc(g.store)+': '+eur(n);});$('#casaCheckoutTotal').innerHTML=lines.join('<br>')+'<br><strong>Total: '+eur(sum)+'</strong>';}catch(e){$('#casaCheckoutTotal').textContent=e.message;}};
      document.querySelectorAll('#modalContent input[type=number]').forEach(input=>input.addEventListener('input',total));total();
    }catch(e){notice(e.message,true);}
  }
  function openProductDetail(productId){
    const c=C.state(data),p=c.catalog.find(p=>p.id===productId);if(!p)return;
    const prices=L.prices(data,p.id),missingOffers=L.missingPriceOffers?.(data,p.id)||[],stock=L.available(c,p.id);
    form(esc(p.name),productDetails(c,p,prices,missingOffers,stock),()=>{productForm(p.id);},'','Editar produto');
  }
  function productDetails(c,p,prices,missingOffers,stock,inline=false){
    const compared=comparablePrices(prices,p.unit),offers=[...compared.offers,...missingOffers];
    const rows=offers.map(o=>{
      const store=c.stores.find(s=>s.id===o.storeId)?.name||o.storeId,priced=o.price>0;
      const best=priced&&compared.best&&Math.abs(o.comparison.per-compared.best.comparison.per)<1e-9&&compared.offers.some(other=>other.comparison.per-o.comparison.per>1e-9);
      const packaging=storedPackaging(o,p.unit),total=packageTotal(packaging?.comparisonQty||o.packageQty,packaging?.comparisonUnit||p.unit);
      const pack=packaging?.spec||total;
      const canConsult=window.financasDesktop?.consultContinentePrice&&isContinenteProduct(o.url);
      return `<li class="catalog-comparison-row${best?' is-best':''}"><div><strong>${esc(store)}${best?' <small class="catalog-price-best">Melhor preço unitário</small>':''}</strong><small>${esc(pack)}${pack!==total?' · '+esc(total)+' no total':''}</small></div>
        <div><small>${priced?eur(o.price)+' por embalagem':'Preço em falta'}</small><strong>${priced?formatUnitPrice(o.price,o.comparison.amount,o.comparison.basis):'—'}</strong>${priced&&Finance.validDate(o.date)?'<small>Confirmado em '+dateLabel(o.date)+'</small>':''}</div>
        ${inline?'':`<div class="catalog-comparison-actions">${canConsult?`<button type="button" class="secondary" data-product-offer="${esc(p.id)}" data-offer-store-id="${esc(o.storeId)}" data-consult-saved-price>Consultar preço</button>`:''}${o.url?`<button type="button" class="secondary" data-product-url="${esc(o.url)}">Abrir loja</button>`:''}<button type="button" class="secondary" data-product-offer="${esc(p.id)}" data-offer-store-id="${esc(o.storeId)}" aria-label="Editar preço em ${esc(store)}">Editar preço</button></div>`}</li>`;
    }).join('');
    return `<div class="catalog-product-detail"><p>${[p.brand,'Em casa: '+packageTotal(stock,p.unit)].filter(Boolean).map(esc).join(' · ')}</p>${p.notes?'<p>'+esc(p.notes)+'</p>':''}
      <h3>Preços por supermercado</h3>${prices.length&&!compared.best?'<p>Usa medidas do mesmo tipo para comparar os preços das lojas.</p>':''}${rows?'<ul class="catalog-comparison">'+rows+'</ul>':'<p>Ainda não há supermercados associados.</p>'}
      ${!inline&&p.url&&offers.every(o=>!o.url)?`<button type="button" class="secondary" data-product-url="${esc(p.url)}">Abrir link do produto</button>`:''}</div>`;
  }
  function openExternalProductUrl(raw){
    let url;try{url=C.productUrl(raw);}catch(e){return notice(e.message,true);}
    if(window.desktopApp?.openExternalUrl){window.desktopApp.openExternalUrl(url).catch(e=>notice(e.message||'Não foi possível abrir o link.',true));return;}
    window.open(url,'_blank','noopener,noreferrer');
  }
  const hue=s=>{let h=0;for(const ch of String(s||''))h=(h*31+ch.charCodeAt(0))%360;return h;};
  const avatar=(name,cls='cat-avatar')=>`<span class="${cls}" style="--h:${hue(name)}" aria-hidden="true">${esc(String(name||'?').trim().charAt(0).toUpperCase()||'?')}</span>`;
  const daysAgo=date=>date&&Finance.validDate(date)?Math.round((Date.parse(Finance.today())-Date.parse(date))/86400000):null;
  const STALE=90;
  let catalogSort='name',catalogStore='';
  const pricesRunning=new Set();
  const priceSource='https://prices.openfoodfacts.org';
  const flyers=[
    ['Continente','https://www.continente.pt/folhetos/'],
    ['Lidl','https://www.lidl.pt/c/folhetos/s10020672'],
    ['Pingo Doce','https://www.pingodoce.pt/folhetos/'],
  ];
  // Observations are ISO dates; show them in Portuguese format.
  const ptDate=value=>Finance.validDate(value)?dateLabel(value):String(value||'');
  function priceCheckMessage(results){
    const errors=results.filter(r=>r.status==='error').length,found=results.filter(r=>r.status==='found').length;
    if(errors&&!found&&errors===results.length)return 'Não foi possível contactar o Open Prices. Verifica a ligação e tenta mais tarde.';
    if(!found)return 'Consulta terminada: o Open Prices não tem observações recentes para estes produtos e lojas.';
    return 'Consulta terminada: '+found+' produto(s) com observações'+(errors?' e '+errors+' consulta(s) com erro.':'.');
  }
  async function refreshPriceWatch(force=false){
    const workspace=key;
    if(pricesRunning.has(workspace))return;
    const c=C.state(data),watch=CasaDaily.priceWatch(data),checks=new Map(watch.checks.map(r=>[r.locationId+':'+r.barcode,r]));
    const products=[...new Set(c.catalog.filter(p=>!p.archived&&/^\d{8,14}$/.test(p.barcode)).map(p=>p.barcode))];
    const tasks=watch.stores.filter(s=>c.stores.some(st=>st.id===s.storeId&&!st.archived))
      .flatMap(s=>products.map(barcode=>({barcode,locationId:s.locationId,previous:checks.get(s.locationId+':'+barcode)})))
      .filter(x=>force||!x.previous||daysAgo(x.previous.checked)>=(x.previous.status==='error'?1:7))
      .sort((a,b)=>(a.previous?.checked||'').localeCompare(b.previous?.checked||'')).slice(0,20);
    if(!tasks.length){if(force)notice('Escolhe uma loja e confirma os códigos de barras no catálogo.');return;}
    pricesRunning.add(workspace);
    const results=[];
    try{
      for(const {barcode,locationId} of tasks){
        if(key!==workspace)return;
        const url=new URL('/api/v1/prices',priceSource);
        url.search=new URLSearchParams({product_code:barcode,location_id:String(locationId),order_by:'-date',size:'20'});
        try{
          const response=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
          if(!response.ok)throw Error('Fonte indisponível');
          const rows=CasaDaily.observedPrices(await response.json(),barcode,locationId);
          results.push({barcode,locationId,rows,status:rows.length?'found':'missing'});
        }catch{
          results.push({barcode,locationId,rows:[],status:'error'});
          break;
        }
      }
      if(key===workspace&&results.length&&commit(()=>CasaDaily.recordPriceChecks(data,results),force?priceCheckMessage(results):'',{preserveUndo:!force})&&force&&$('#priceWatchForm')&&$('#modal').open)priceWatchForm();
    }finally{pricesRunning.delete(workspace);}
  }
  function priceWatchForm(){
    const c=C.state(data),w=CasaDaily.priceWatch(data);
    const shops=c.stores.filter(s=>!s.archived),selected=new Map(w.stores.map(s=>[s.locationId,s.storeId]));
    const recent=w.observations.filter(r=>selected.has(r.locationId)&&daysAgo(r.date)<=7)
      .sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
    const latest=[...new Map(recent.slice().reverse().map(r=>[r.barcode+':'+r.locationId,r])).values()].reverse();
    const results=latest.flatMap(r=>{
      const product=c.catalog.find(p=>!p.archived&&p.barcode===r.barcode),store=shops.find(s=>s.id===selected.get(r.locationId));
      if(!product||!store)return [];
      const pending=c.shopping.some(s=>!s.done&&s.catalogId===product.id);
      const normal=r.regular??w.observations.filter(x=>x.barcode===r.barcode&&x.locationId===r.locationId&&x.date<r.date&&!x.promotion).sort((a,b)=>b.date.localeCompare(a.date))[0]?.price;
      return [{...r,product,store,pending,normal}];
    }).sort((a,b)=>Number(b.pending)-Number(a.pending)||Number(b.promotion)-Number(a.promotion));
    const rows=results.map(({product,store,price,date,pending,promotion,normal,proofId})=>'<li><b>'+esc(product.name)+'</b> · '+esc(store.name)+' · '+eur(price)+
      ' · observado a '+esc(ptDate(date))+(pending?' · Na lista':'')+(promotion?' · Promoção observada':'')+
      (normal>price?' · Diferença de '+eur(normal-price)+' face ao preço de '+eur(normal):'')+
      (proofId?' · <a href="'+priceSource+'/proofs/'+proofId+'" target="_blank" rel="noopener noreferrer">Fonte</a>':'')+'</li>').join('');
    const stats=['found','missing','error'].map(x=>w.checks.filter(r=>r.status===x&&selected.has(r.locationId)).length);
    const checked=w.checks.filter(r=>selected.has(r.locationId)).map(c=>c.checked).sort().at(-1);
    form('Preços observados esta semana','<div id="priceWatchForm"><p>A fonte é colaborativa. Confirma cada observação na loja. Os preços registados no catálogo continuam separados.</p>'+
      (rows?'<ul>'+rows+'</ul>':'<p>Sem observações recentes para estas lojas e códigos de barras.</p>')+
      (checked?'<p>Última consulta '+esc(ptDate(checked))+' · '+stats[0]+' com dados, '+stats[1]+' sem dados, '+stats[2]+' com erro.</p>':'')+
      '<button type="button" class="secondary" id="refreshPriceWatch">Consultar agora</button>'+
      '<details class="panel"><summary>Lojas a acompanhar</summary><p>Indica o número da ficha da loja física no <a href="'+priceSource+'" target="_blank" rel="noopener noreferrer">Open Prices</a>. A consulta envia o código de barras e o identificador da loja. Deixa em branco para desativar.</p>'+
      shops.map((s,i)=>field(s.name,'watch'+i,w.stores.find(x=>x.storeId===s.id)?.locationId||'','number','min="1" step="1"')).join('')+
      '</details><details class="panel"><summary>Folhetos oficiais</summary><ul>'+
      flyers.map(([name,url])=>'<li><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+name+'</a></li>').join('')+
      '</ul></details></div>',f=>commit(()=>CasaDaily.setPriceWatch(data,shops.flatMap((s,i)=>f.get('watch'+i)?[{storeId:s.id,locationId:Number(f.get('watch'+i))}]:[])),'Lojas a acompanhar guardadas.'),'As consultas semanais correm enquanto a aplicação está aberta. As observações podem corresponder a descontos já terminados.','Guardar lojas');
    $('#refreshPriceWatch').onclick=e=>{e.currentTarget.disabled=true;e.currentTarget.textContent='A consultar…';refreshPriceWatch(true).finally(()=>{const b=$('#refreshPriceWatch');if(b){b.disabled=false;b.textContent='Consultar agora';}});};
  }
  setInterval(()=>{if(!window.equilibrioStartup?.awaitingChoice&&!$('#modal')?.open)refreshPriceWatch();}, 15*60*1000);
  function productCard(c, p, { prices, missingOffers, stale }) {
    const {best}=comparablePrices(prices,p.unit),stockNow=L.available(c,p.id);
    const storeName=best&&(c.stores.find(s=>s.id===best.storeId)?.name||best.storeId);
    const stores=prices.length+missingOffers.length;
    const flags=(p.archived?'<span class="cat-flag">Arquivado</span>':'')+(missingOffers.length||!prices.length?'<span class="cat-flag is-warn">Falta preço</span>':'')+(stale&&prices.length?`<span class="cat-flag is-old" title="Preços sem data ou com mais de ${STALE} dias">${stale} antigo${stale===1?'':'s'}</span>`:'');
    const bestPrice=best?`<div class="catalog-row-price"><span><strong>${formatUnitPrice(best.price,best.comparison.amount,best.comparison.basis)}</strong> · ${esc(storeName)}</span><small>${eur(best.price)} por ${esc(offerPackageText(best,p.unit))}</small></div>`:`<div class="catalog-row-price"><small>${prices.length?'Medidas diferentes':'Sem preços registados'}</small></div>`;
    return `<article class="cat-card catalog-list-row${p.archived?' is-archived':''}"><header><div class="catalog-product-identity"><span class="catalog-product-mark">${I(['L','ml'].includes(p.unit)?'drop':'box')}</span><div class="cat-card-title"><button type="button" class="product-title-button" data-product-detail="${esc(p.id)}" aria-label="Abrir ficha de ${esc(p.name)}">${esc(p.name)}</button>${p.brand?'<small>'+esc(p.brand)+'</small>':''}</div></div><div class="cat-flags">${flags}</div></header>
      ${bestPrice}<span class="catalog-row-stock">${I('box')}<span>${stockNow>0?esc(packageTotal(stockNow,p.unit)):'Sem stock'}</span></span>
      <div class="cat-actions"><button type="button" class="secondary" data-product-edit="${esc(p.id)}">${I('edit')}Editar</button><details class="cat-more"><summary aria-label="Mais ações de ${esc(p.name)}">${I('more')}</summary><div><button type="button" class="secondary" data-product-compare="${esc(p.id)}">${stores>1?'Comparar '+stores+' lojas':'Ver preços'}</button><button type="button" class="secondary" data-product-offer="${esc(p.id)}">Registar preço</button><button type="button" class="secondary" data-product-policy="${esc(p.id)}">Reposição</button><button type="button" class="secondary" data-product-archive="${esc(p.id)}">${p.archived?'Reativar':'Arquivar'}</button><button type="button" class="secondary danger" data-product-remove="${esc(p.id)}">Eliminar</button></div></details></div></article>`;
  }
  function renderProducts(c){
    if(catalogSelectionSpace!==key){catalogSelection='';catalogSelectionSpace=key;}
    const priceInfo = new Map(c.catalog.map(p => {
      const prices = L.prices(data, p.id);
      const missingOffers = L.missingPriceOffers(data, p.id);
      const ages = prices.map(offer => daysAgo(offer.date) ?? 9999);
      return [p.id, {
        prices, missingOffers, missing: missingOffers.length > 0 || !prices.length,
        oldest: Math.max(-1, ...ages), stale: ages.filter(age => age > STALE).length,
      }];
    }));
    const byName = (a, b) => a.name.localeCompare(b.name, 'pt');
    const sort = {
      stores: (a, b) => Object.keys(b.offers || {}).length - Object.keys(a.offers || {}).length || byName(a, b),
      missing: (a, b) => Number(priceInfo.get(b.id).missing) - Number(priceInfo.get(a.id).missing) || byName(a, b),
      old: (a, b) => priceInfo.get(b.id).oldest - priceInfo.get(a.id).oldest || byName(a, b),
    };
    const candidates = c.catalog.filter(p => {
      if (catalogStatus !== 'all' && (catalogStatus === 'archived') !== !!p.archived) return false;
      if (catalogStore === '__missing') return priceInfo.get(p.id).missing;
      if (catalogStore === '__old') return priceInfo.get(p.id).stale>0;
      return !catalogStore || p.offers?.[catalogStore];
    }).sort(sort[catalogSort] || byName).map(product => ({
      product,
      terms: [product.name, product.brand, product.barcode].map(value => String(value || '').toLocaleLowerCase('pt')),
    }));
    const active=c.catalog.filter(p=>!p.archived),missingCount=active.filter(p=>priceInfo.get(p.id).missing).length,oldCount=active.filter(p=>priceInfo.get(p.id).oldest>STALE).length;
    const legacyCategories=c.catalog.filter(p=>p.category||p.storeCategories&&Object.keys(p.storeCategories).length).length;
    const productStates=[['active','Ativos',active.length],['archived','Arquivados',c.catalog.length-active.length],['all','Todos',c.catalog.length]];
    const host=$('#casaProducts');
    host.dataset.catalogLayout=catalogLayout;
    host.innerHTML=`<header class="catalog-page-head"><div class="casa-pane-title"><span class="casa-page-icon">${I('box')}</span><h2>Produtos</h2></div>
      <div class="casa-actions"><button type="button" class="secondary" data-casa-catalog="price-watch">Preços desta semana</button><button type="button" class="primary" data-casa-catalog="new-product">+ Novo produto</button></div></header>
      ${legacyCategories?`<div class="casa-legacy-categories"><span>${legacyCategories} produto(s) ainda têm a categoria antiga guardada.</span><button type="button" class="secondary" data-casa-catalog="clear-categories">Retirar categorias</button></div>`:''}
      <div class="catalog-workspace"><section class="catalog-inventory" aria-label="Catálogo de produtos">
        <div class="catalog-list-controls"><div class="catalog-views"><div class="cat-seg" role="group" aria-label="Estado dos produtos">${productStates.map(([id,label,total])=>`<button type="button" class="${catalogStatus===id?'active':''}" data-catalog-status="${id}" aria-pressed="${catalogStatus===id}">${label} <small>${total}</small></button>`).join('')}</div>
          <div class="cat-seg catalog-layout-control" role="group" aria-label="Apresentação do catálogo">${[['cards','Cartões','box'],['rows','Lista','list']].map(([id,label,icon])=>`<button type="button" data-catalog-layout="${id}" aria-pressed="${id===catalogLayout}">${I(icon)}${label}</button>`).join('')}</div></div>
          <div class="cat-toolbar"><label class="cat-search"><span aria-hidden="true">⌕</span><input id="casaProductSearch" type="search" aria-label="Pesquisar no catálogo" placeholder="Pesquisar produto, marca ou código…" value="${esc(search)}"></label>
          <select id="casaCatalogStore" aria-label="Filtrar preços e lojas"><option value="">Todas as lojas</option><option value="__missing" ${catalogStore==='__missing'?'selected':''}>Preço em falta</option><option value="__old" ${catalogStore==='__old'?'selected':''}>Preços antigos ou sem data</option>${c.stores.filter(s=>!s.archived).map(s=>`<option value="${esc(s.id)}" ${catalogStore===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
          <select id="casaCatalogSort" aria-label="Ordenar">${[['name','Nome (A–Z)'],['stores','Mais lojas primeiro'],['missing','Preço em falta primeiro'],['old','Preço mais antigo primeiro']].map(([id,label])=>`<option value="${id}" ${catalogSort===id?'selected':''}>${label}</option>`).join('')}</select><span class="cat-count" aria-live="polite"></span></div>
          <div class="catalog-quick-filters">${missingCount?`<button type="button" class="secondary" data-cat-quick="missing">${I('alert')}${missingCount} com preço em falta</button>`:''}${oldCount?`<button type="button" class="secondary" data-cat-quick="old" title="Preços sem data ou com mais de ${STALE} dias">${I('clock')}${oldCount} com preços antigos</button>`:''}</div></div>
        <div class="catalog-list-heading" aria-hidden="true"><span>Produto</span><span>Melhor preço</span><span>Stock em casa</span><span></span></div>
        <div id="casaCatalogCards" class="cat-grid"></div>
        <div id="casaCatalogCardPages" class="cat-toolbar" role="group" aria-label="Páginas de produtos" hidden><button type="button" class="secondary" data-catalog-page="-1">Anterior</button><span aria-live="polite"></span><button type="button" class="secondary" data-catalog-page="1">Seguinte</button></div></section><aside id="catalogProductPreview" aria-label="Ficha do produto selecionado" hidden></aside></div>`;
    const grid = $('#casaCatalogCards');
    const preview=$('#catalogProductPreview');
    const count = $('#casaProducts .cat-count');
    const pager = $('#casaCatalogCardPages');
    const [previousPage, nextPage] = pager.querySelectorAll('button');
    let cards = new Map();
    const template = document.createElement('template');
    const empty = document.createElement('div');
    empty.className = 'cat-empty';
    empty.innerHTML = c.catalog.length
      ? '<h3>Nenhum produto encontrado</h3><p>Experimenta outra pesquisa ou filtro.</p>'
      : '<h3>O catálogo está vazio</h3><p>Cria o primeiro produto para registar embalagens, preços e links por loja.</p><button type="button" class="primary" data-casa-catalog="new-product">+ Novo produto</button>';
    const showPreview=()=>{
      const p=cards.has(catalogSelection)?c.catalog.find(candidate=>candidate.id===catalogSelection):null;
      for(const [id,card] of cards){
        const selected=id===p?.id&&catalogWide.matches;
        card.classList.toggle('is-selected',selected);
        card.querySelector('[data-product-detail]').setAttribute('aria-expanded',String(selected));
      }
      preview.hidden=!p;
      if(!p){preview.replaceChildren();return;}
      const {prices,missingOffers}=priceInfo.get(p.id),stock=L.available(c,p.id);
      const {best,offers}=comparablePrices(prices,p.unit),store=c.stores.find(s=>s.id===best?.storeId);
      const lead=best&&store?`<div class="catalog-preview-best"><span class="casa-page-icon">${I('tag')}</span><div><small>${offers.length>1?'Melhor preço unitário':'Preço unitário'}</small><strong>${esc(store.name)}</strong><small>${esc(offerPackageText(best,p.unit))} · ${eur(best.price)}</small></div><b>${formatUnitPrice(best.price,best.comparison.amount,best.comparison.basis)}</b></div>`:'';
      preview.innerHTML=`<header><h3>${esc(p.name)}</h3><button type="button" class="primary" data-inspector-edit="${esc(p.id)}">${I('edit')}Editar produto</button></header>${lead}
        ${productDetails(c,p,prices,missingOffers,stock,true)}<button type="button" class="secondary" data-product-compare="${esc(p.id)}">Ver ficha completa</button>`;
    };
    function drawResults() {
      const query = search.trim().toLocaleLowerCase('pt');
      const matches = candidates.filter(entry => !query || entry.terms.some(term => term.includes(query)));
      count.textContent = matches.length + (matches.length === 1 ? ' produto' : ' produtos');

      const lastPage = Math.max(0, Math.ceil(matches.length / catalogPageSize) - 1);
      catalogPage = Math.max(0, Math.min(catalogPage, lastPage));
      previousPage.disabled = catalogPage === 0;
      nextPage.disabled = catalogPage === lastPage;
      pager.hidden = lastPage === 0;
      pager.querySelector('span').textContent = 'Página ' + (catalogPage + 1) + ' de ' + (lastPage + 1);
      const start = catalogPage * catalogPageSize;
      const visible = matches.slice(start, start + catalogPageSize).map(entry => entry.product);
      const fresh = visible.filter(product => !cards.has(product.id));
      template.innerHTML = fresh.map(product => productCard(c, product, priceInfo.get(product.id))).join('');
      const nodes = [...template.content.children];
      fresh.forEach((product, index) => cards.set(product.id, nodes[index]));
      cards = new Map(visible.map(product => [product.id, cards.get(product.id)]));
      grid.replaceChildren(...(cards.size ? cards.values() : [empty]));
      if(!cards.has(catalogSelection))catalogSelection=visible[0]?.id||'';
      showPreview();
    }
    drawResults();
    host.querySelectorAll('[data-catalog-layout]').forEach(button=>button.onclick=()=>{
      catalogLayout=button.dataset.catalogLayout;
      host.dataset.catalogLayout=catalogLayout;
      host.querySelectorAll('[data-catalog-layout]').forEach(control=>control.setAttribute('aria-pressed',String(control===button)));
    });
    pager.onclick = event => {
      const button = event.target.closest('[data-catalog-page]');
      if (!button) return;
      catalogPage += Number(button.dataset.catalogPage);
      drawResults();
      if (button.disabled) (button === previousPage ? nextPage : previousPage).focus();
      window.CasaCompleteUI?.compactProductActions();
    };
    const refreshCatalog=()=>{catalogPage=0;render();window.CasaCompleteUI?.render(view);};
    $('#casaProductSearch').oninput = event => {
      search = event.target.value;
      catalogPage = 0;
      drawResults();
      window.CasaCompleteUI?.compactProductActions();
    };
    for(const b of document.querySelectorAll('#casaProducts [data-catalog-status]'))b.onclick=()=>{catalogStatus=b.dataset.catalogStatus;refreshCatalog();};
    $('#casaCatalogStore').onchange=e=>{catalogStore=e.target.value;refreshCatalog();};$('#casaCatalogSort').onchange=e=>{catalogSort=e.target.value;refreshCatalog();};
    for(const b of document.querySelectorAll('#casaProducts [data-cat-quick]'))b.onclick=()=>{catalogStore=b.dataset.catQuick==='missing'?'__missing':'__old';catalogStatus='active';refreshCatalog();};
    grid.onclick = event => {
      const action = event.target.closest('.cat-more > div button');
      if (action) action.closest('.cat-more').open = false;
      const title=event.target.closest('[data-product-detail]');
      if(title&&catalogWide.matches){event.preventDefault();catalogSelection=title.dataset.productDetail;showPreview();}
    };
    preview.onclick=event=>{const edit=event.target.closest('[data-inspector-edit]');if(edit)productForm(edit.dataset.inspectorEdit);};
  }
  function splitStoreForm(storeId){
    const info=window.CasaDaily?.combinedStores?.(data)?.find(x=>x.id===storeId);
    if(!info)return notice('Esta loja combinada já foi revista ou não tem separação pendente.',true);
    let currentPreview=null;
    const rowsHtml=info.offers.length
      ? `<div class="casa-split-offers">${info.offers.map((o,i)=>{
          const opts=[['skip','Não atribuir preço (evitar erro)'],...info.parts.map(pt=>[pt,`Atribuir a ${pt}${o.existingByPart[pt]?.price>0?' · já tem '+eur(o.existingByPart[pt].price):''}`]),['all',`Atribuir a todas (${info.parts.join(' e ')})`]];
          return `<div class="casa-split-row"><div><b>${esc(o.productName)}</b><small>${qty(o.packageQty)} ${esc(o.unit)} · ${o.price>0?eur(o.price):'sem preço'}</small></div>${select('Destino do preço','splitOffer_'+i,opts,'skip')}</div>`;
        }).join('')}</div>`
      : '<p class="muted">Sem produtos ativos associados a esta loja combinada.</p>';
    const shopHtml=info.shoppingCount>0?select('Loja de destino para artigos pendentes na lista ('+info.shoppingCount+')','splitDefaultPart',info.parts.map(p=>[p,p]),info.parts[0]):'';
    form('Rever loja combinada · '+esc(info.name),
      `<p>Partes identificadas: <strong>${esc(info.parts.join(' · '))}</strong>. Escolhe a loja certa para cada preço antes de aplicar; os preços incertos ficam por atribuir.</p>`+
      rowsHtml+shopHtml+'<div id="casaSplitPreview" class="casa-link-preview"></div>',
      ()=>commit(()=>CasaDaily.applySplitStore(data,storeId,readDecisions(),currentPreview?.token),'Loja combinada separada com pré-visualização confirmada.'),
      'Nenhuma compra histórica nem despesa é apagada. Os preços atribuídos criam ou atualizam ofertas nas lojas individuais.',
      'Confirmar separação');
    const readDecisions=()=>({
      offers:Object.fromEntries(info.offers.map((o,i)=>[o.catalogId,$('[name=splitOffer_'+i+']')?.value||'skip'])),
      defaultPart:$('[name=splitDefaultPart]')?.value||''
    });
    const updatePreview=()=>{
      try{
        currentPreview=CasaDaily.previewSplitStore(data,storeId,readDecisions());
        const box=$('#casaSplitPreview');
        if(!box)return;
        const lines=[];
        if(currentPreview.createdStores.length)lines.push(`Novas lojas a criar: <b>${esc(currentPreview.createdStores.join(', '))}</b>`);
        if(currentPreview.reactivatedStores.length)lines.push(`Lojas a reativar: <b>${esc(currentPreview.reactivatedStores.join(', '))}</b>`);
        lines.push(`Preços a atribuir: <b>${currentPreview.assignedOffers.length}</b>${currentPreview.overwrites.length?' ('+currentPreview.overwrites.length+' atualiza(m) preço existente)':''}`);
        if(currentPreview.keptPrices?.length)lines.push(`Preços existentes mantidos (a loja combinada não tinha preço): <b>${currentPreview.keptPrices.length}</b>`);
        lines.push(`Preços não atribuídos (ignorados): <b>${currentPreview.skippedOffers.length}</b>`);
        if(currentPreview.shoppingMoved.length)lines.push(`Artigos na lista de compras a mover: <b>${currentPreview.shoppingMoved.length}</b>`);
        lines.push(currentPreview.willDelete?`A loja combinada «${esc(info.name)}» será removida após a revisão.`:`A loja combinada «${esc(info.name)}» será arquivada para preservar ${info.purchasesCount} compra(s) antiga(s).`);
        box.innerHTML='<b>Pré-visualização antes de guardar</b><ul>'+lines.map(l=>`<li>${l}</li>`).join('')+'</ul>'+
          (currentPreview.assignedOffers.length?`<p><small>${currentPreview.assignedOffers.map(a=>`${esc(a.productName)} → ${esc(a.targetName)} (${eur(a.price)})`).join(' · ')}</small></p>`:'');
      }catch(e){
        const box=$('#casaSplitPreview');if(box)box.innerHTML=`<p class="negative">${esc(e.message)}</p>`;
      }
    };
    $('#modalContent').querySelectorAll('select').forEach(sel=>sel.onchange=updatePreview);
    updatePreview();
  }
  function renderStores(c){
    const combined=window.CasaDaily?.combinedStores?CasaDaily.combinedStores(data):[],combinedById=new Map(combined.map(x=>[x.id,x]));
    const activeProducts=c.catalog.filter(p=>!p.archived);
    const stats=new Map(c.stores.map(s=>[s.id,{products:0,priced:0,old:0,wins:0,last:''}]));
    for(const p of activeProducts){
      for(const [id,offer] of Object.entries(p.offers||{})){
        const info=stats.get(id);if(!info)continue;
        info.products++;
        if(!(offer.price>0))continue;
        info.priced++;
        if((daysAgo(offer.date)??9999)>STALE)info.old++;
        if(offer.date>info.last)info.last=offer.date;
      }
      const {offers,best}=comparablePrices(L.prices(data,p.id),p.unit);
      if(!best)continue;
      for(const offer of offers){
        if(Math.abs(offer.comparison.per-best.comparison.per)>1e-9)break;
        const info=stats.get(offer.storeId);if(info)info.wins++;
      }
    }
    const card=s=>{const {products,priced,old,wins,last}=stats.get(s.id),missing=products-priced,isCombined=combinedById.has(s.id);
      return `<article class="cat-store${s.archived?' is-archived':''}${isCombined?' is-combined':''}"><header>${avatar(s.name,'cat-avatar is-big')}<div><h3>${esc(s.name)}</h3><small>${s.archived?'Arquivada':last?'Último preço '+esc(ptDate(last)):'Sem preços confirmados'}</small></div>${isCombined?'<span class="cat-flag is-warn">Loja combinada</span>':''}</header><div class="store-coverage"><div class="store-coverage-title"><strong>${priced} de ${products}</strong><span> produtos com preço</span></div><progress max="${Math.max(1,products)}" value="${priced}" aria-label="Produtos com preço"></progress><dl class="cat-store-stats"><div><dt>Melhor preço</dt><dd>${wins}</dd></div><div><dt>Em falta</dt><dd class="${missing?'is-warn':''}">${missing}</dd></div><div><dt>Desatualizados</dt><dd class="${old?'is-warn':''}">${old}</dd></div></dl></div><footer><button type="button" class="secondary" data-cat-store-products="${esc(s.id)}">${I('box')}Ver produtos</button>${isCombined?`<button type="button" class="secondary" data-store-split="${esc(s.id)}">Rever e separar</button>`:''}<button type="button" class="secondary" data-store-edit="${esc(s.id)}">${I('edit')}Editar</button><button type="button" class="secondary" data-store-archive="${esc(s.id)}">${s.archived?'Reativar':'Arquivar'}</button></footer></article>`;};
    const combinedBanner=combined.length?`<div class="panel casa-combined-banner"><div><strong>${combined.length} ${combined.length===1?'loja combinada detetada':'lojas combinadas detetadas'}</strong><p>Nomes com “//” juntam mais do que uma loja. Revê cada produto com pré-visualização para evitar atribuir um preço à loja errada.</p></div><div class="casa-actions">${combined.map(x=>`<button type="button" class="secondary" data-store-split="${esc(x.id)}">Rever ${esc(x.name)}</button>`).join('')}</div></div>`:'';
    const needsReview=s=>{const info=stats.get(s.id);return !s.archived&&(info.old>0||info.products>info.priced||combinedById.has(s.id));};
    $('#casaStores').innerHTML=`<div class="section-head cat-head"><div class="casa-pane-title"><span class="casa-page-icon">${I('store')}</span><h2>Lojas</h2></div><div class="casa-actions"><button type="button" class="primary" data-casa-catalog="new-store">${I('plus')}Nova loja</button></div></div>${combinedBanner}<div class="store-directory-tools cat-toolbar"><label class="cat-search">${I('search')}<input id="casaStoreSearch" type="search" aria-label="Pesquisar loja" placeholder="Pesquisar loja…" value="${esc(storeSearch)}"></label><label>Mostrar <select id="casaStoreFilter"><option value="all">Todas as lojas</option><option value="review">A rever (${c.stores.filter(needsReview).length})</option><option value="archived">Arquivadas</option></select></label><label>Ordenar <select id="casaStoreOrder"><option value="name">Nome (A–Z)</option><option value="wins">Mais melhores preços</option><option value="coverage">Mais produtos com preço</option></select></label></div><div id="casaStoreGrid" class="cat-store-grid"></div>`;
    const bindStoreLinks=()=>{for(const b of document.querySelectorAll('[data-cat-store-products]'))b.onclick=()=>{catalogStore=b.dataset.catStoreProducts;catalogStatus='active';catalogPage=0;navigate('casaProducts');window.CasaRenderUI?.refresh?.();};};
    const drawStores=()=>{
      const query=PracticalFinance.norm(storeSearch);
      const ranking={wins:'wins',coverage:'priced'}[storeOrder];
      const matches=c.stores.filter(s=>PracticalFinance.norm(s.name).includes(query)&&(storeFilter==='all'||(storeFilter==='archived'?s.archived:needsReview(s))));
      matches.sort((a,b)=>Number(!!a.archived)-Number(!!b.archived)||(ranking?stats.get(b.id)[ranking]-stats.get(a.id)[ranking]:0)||a.name.localeCompare(b.name,'pt'));
      $('#casaStoreGrid').innerHTML=matches.map(card).join('')||'<div class="cat-empty"><h3>Nenhuma loja encontrada</h3><p>Ajusta a pesquisa ou o filtro.</p></div>';
      bindStoreLinks();
    };
    const filter=$('#casaStoreFilter'),order=$('#casaStoreOrder');filter.value=storeFilter;order.value=storeOrder;
    filter.onchange=()=>{storeFilter=filter.value;drawStores();};order.onchange=()=>{storeOrder=order.value;drawStores();};
    $('#casaStoreSearch').oninput=e=>{storeSearch=e.target.value;drawStores();};
    drawStores();
  }
  function render(){
    const c=C.state(data);
    if(view==='casaProducts')renderProducts(c);
    if(view==='casaStores')renderStores(c);
    if(view==='casaShopping'){
      const bar=$('#casaShopping .section-head .casa-actions');
      if(bar&&!bar.querySelector('[data-casa-catalog="queue-product"]')){
        bar.insertAdjacentHTML('afterbegin','<button type="button" class="secondary" data-casa-catalog="queue-product">+ Do catálogo</button><button type="button" class="primary" data-casa-catalog="checkout">Concluir marcados</button>');
      }
    }
  }
  document.addEventListener('click',e=>{
    const act=e.target.closest('[data-casa-catalog]')?.dataset.casaCatalog;
    if(act==='new-product')productForm();
    if(act==='import-table')importTableModal();
    if(act==='new-store')storeForm();
    if(act==='price-watch')priceWatchForm();
    if(act==='stores')navigate('casaStores');
    if(act==='products')navigate('casaProducts');
    if(act==='prices')navigate('casaPrices');
    if(act==='clear-categories')form('Retirar categorias dos produtos','<p>Retira a categoria e as categorias por loja de todos os produtos do catálogo da Casa. Preços, stock, compras e movimentos não mudam.</p>',()=>commit(()=>{const count=C.clearProductCategories(data);return count;},'Categorias retiradas.'),'','Retirar');
    if(act==='queue-product')queueProductForm();
    if(act==='checkout')checkoutForm();
    const edit=e.target.closest('[data-product-edit]')?.dataset.productEdit;if(edit)productForm(edit);
    const policy=e.target.closest('[data-product-policy]')?.dataset.productPolicy;if(policy)window.CasaLifeUI?.policyForm?.(policy);
    const detail=e.target.closest('[data-product-detail],[data-product-compare]');if(detail&&!e.defaultPrevented)openProductDetail(detail.dataset.productDetail||detail.dataset.productCompare);
    const offer=e.target.closest('[data-product-offer]');if(offer)offerForm(offer.dataset.productOffer,offer.dataset.offerStoreId,offer.hasAttribute('data-consult-saved-price'));
    const prodUrl=e.target.closest('[data-product-url]')?.dataset.productUrl;if(prodUrl)openExternalProductUrl(prodUrl);
    const arch=e.target.closest('[data-product-archive]')?.dataset.productArchive;if(arch){const p=C.state(data).catalog.find(p=>p.id===arch);commit(()=>C.saveProduct(data,{...p,archived:!p.archived}),'Catálogo atualizado.');}
    const remove=e.target.closest('[data-product-remove]')?.dataset.productRemove;if(remove){const p=C.state(data).catalog.find(p=>p.id===remove);if(p)form('Eliminar produto',`<p>Eliminar «${esc(p.name)}» do catálogo? Os preços por loja e as entradas na lista de compras também saem. Produtos com compras, stock ou receitas só podem ser arquivados.</p>`,()=>commit(()=>C.removeProduct(data,remove),'Produto eliminado.'),'','Eliminar');}
    const sEdit=e.target.closest('[data-store-edit]')?.dataset.storeEdit;if(sEdit)storeForm(sEdit);
    const sSplit=e.target.closest('[data-store-split]')?.dataset.storeSplit;if(sSplit)splitStoreForm(sSplit);
    const sArch=e.target.closest('[data-store-archive]')?.dataset.storeArchive;if(sArch){const s=C.state(data).stores.find(s=>s.id===sArch);commit(()=>C.saveStore(data,{...s,archived:!s.archived}),'Supermercado atualizado.');}
    const qItem=e.target.closest('[data-shop-catalog]')?.dataset.shopCatalog;if(qItem)queueProductForm(qItem);
    const adj=e.target.closest('[data-shop-adjust]')?.dataset.shopAdjust;if(adj)adjustShoppingItem(adj);
  });
  window.CasaCatalogUI=Object.freeze({render,productForm,offerForm,storeForm,splitStoreForm,queueProductForm,adjustShoppingItem,checkoutForm,openProductDetail,importTableModal,formatUnitPrice});
})();
