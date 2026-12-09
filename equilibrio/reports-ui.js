(function(){
 'use strict';
 const states=new Map(),I=name=>InterfaceUI.icon(name);
 const titles={overview:'Visão anual',categories:'Categorias',trend:'Mês a mês',compare:'Comparar anos',merchants:'Onde gastas',income:'Receitas',accounts:'Contas'};
 const icons={overview:'all',categories:'expense',trend:'calendar',compare:'transfer',merchants:'document',income:'income',accounts:'account'};
 const periods={year:'Ano',h1:'Janeiro–junho',h2:'Julho–dezembro',q1:'Janeiro–março',q2:'Abril–junho',q3:'Julho–setembro',q4:'Outubro–dezembro'};
 let root,last,more;
 const current=()=>{if(!states.has(key))states.set(key,{mode:'overview',period:'year',account:'',year:F.today().slice(0,4),page:0,merchantQuery:''});return states.get(key);};
 const pct=(v,digits=0)=>v===null||!Number.isFinite(v)?'—':v.toLocaleString('pt-PT',{maximumFractionDigits:digits})+'%';
 const shortMonth=m=>new Date(m+'-01T12:00').toLocaleDateString('pt-PT',{month:'short'}).replace('.','');
 const color=i=>ReportAnalysis.color(i);
 const monthStatus=m=>m.status==='partial'?' · Em curso':m.status==='future'?' · Futuro':!m.hasData?' · Sem registos':'';
 const periodStatus=r=>r.asAt<r.start?' · Período futuro':r.asAt<r.end?' · Até '+dateLabel(r.asAt):'';
 const averageLabel=()=>more.elapsed===0?'Sem meses completos':more.elapsed===1?'1 mês completo':more.elapsed+' meses completos';
 const averageValue=value=>value===null?'—':eur(value);
 function change(now,before,inverse=true,canUsePercentage=true){
  if(before===null||before===undefined)return '';
  const delta=F.money(now-before),percentage=more.coverageComplete&&canUsePercentage?F.percentageChange(now,before):null;
  const good=inverse?delta<0:delta>0;
  const tone=!delta||!more.coverageComplete?'is-flat':good?'is-good':'is-bad';
  const value=percentage===null?eur(Math.abs(delta)):pct(Math.abs(percentage),1);
  return '<span class="r-delta '+tone+'" title="Ano anterior: '+eur(before)+'">'+(delta>0?'▲ ':delta<0?'▼ ':'')+value+'</span>';
 }
 const categoryChange=(now,before)=>before===null
  ? '<span class="r-no-baseline" title="Sem movimentos nesta categoria no período equivalente">Sem registo</span>'
  : change(now,before,true,before>0&&now>=0);
 function init(){if(root)return;const host=document.getElementById('reports'),legacy=document.createElement('div');legacy.id='reportsLegacy';legacy.hidden=true;for(const node of [...host.children])legacy.append(node);host.append(legacy);root=document.createElement('div');root.id='reportDesk';root.className='report-desk';host.prepend(root);
  root.innerHTML='<div class="r-head u-head"><div><h2>Relatórios</h2><p>Explora o teu dinheiro por período, categoria e conta.</p></div><div class="r-head-actions"><label class="r-year-slot">Ano</label><button type="button" class="secondary" id="reportDeskExport" title="Exportar relatório HTML com os filtros selecionados">'+I('document')+'Exportar</button></div></div><div class="r-workspace"><aside class="panel r-sidebar"><h3>Análises</h3><nav aria-label="Análises do relatório">'+Object.entries(titles).map(([id,title])=>'<button type="button" data-report-mode="'+id+'">'+I(icons[id])+title+'</button>').join('')+'</nav><div class="r-filters"><label>Período<select id="reportDeskPeriod">'+Object.entries(periods).map(([id,title])=>'<option value="'+id+'">'+title+'</option>').join('')+'</select></label><label>Conta<select id="reportDeskAccount"></select></label></div></aside><div class="r-main"><div class="r-metrics" id="reportDeskMetrics"></div><p class="r-scope" id="reportDeskScope"></p><div class="r-chart-grid"><section class="panel r-chart-panel"><div class="r-panel-head"><h3>Receitas e despesas por mês</h3><div class="r-legend"><span>● Receitas</span><span>● Despesas</span></div></div><div class="r-chart" id="reportDeskChart" role="img"></div></section><section class="panel r-category-panel"><div class="r-panel-head"><h3>Onde gastaste mais</h3></div><div id="reportDeskCategories"></div></section></div><section class="panel r-record-panel" id="reportDeskRecords"></section><div class="r-detail" id="reportDeskDetail"></div><section class="panel r-month-panel"><h3>Detalhe mensal</h3><div class="r-table-scroll"><table class="r-table"><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas líquidas</th><th>Balanço</th></tr></thead><tbody id="reportDeskMonths"></tbody></table></div></section></div></div>';
  const year=document.getElementById('reportYear');year.setAttribute('aria-label','Ano do relatório');root.querySelector('.r-year-slot').append(year);year.addEventListener('change',()=>{current().year=year.value;current().page=0;LifeUI.render();render();});
  for(const [id,field]of [['reportDeskPeriod','period'],['reportDeskAccount','account']])document.getElementById(id).onchange=e=>{current()[field]=e.target.value;current().page=0;render();};
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!root.contains(b))return;const d=b.dataset;
   if(d.reportMode){current().mode=d.reportMode;current().page=0;render();}
   else if(d.reportMonth&&d.reportPath!==undefined)drill(byPath(d.reportPath,d.reportExact==='1').filter(t=>t.date.startsWith(d.reportMonth)),d.reportPath+' · '+monthLabel(d.reportMonth));
   else if(d.reportMonth)drill(last.entries.filter(t=>t.date.startsWith(d.reportMonth)),monthLabel(d.reportMonth));
   else if(d.reportPath!==undefined)drill(byPath(d.reportPath,d.reportExact==='1'),d.reportPath);
   else if(d.reportCategory)drill(last.entries.filter(t=>t.entryKind==='expense'&&t.category===d.reportCategory),d.reportCategory);
   else if(d.reportIncome)drill(last.entries.filter(t=>t.entryKind==='income'&&F.categoryPath(t.category||'Receita')===d.reportIncome),d.reportIncome);
   else if(d.reportMerchant!==undefined){const m=more.merchants[Number(d.reportMerchant)];if(m)drill(m.entries,m.name,m);}
   else if(d.reportAccount)UnifiedWorkspaceUI.openRecord('Conta',d.reportAccount);
   else if(d.reportAccountHelp!==undefined)form('Como são calculados os saldos?',accountExplanation(last),()=>true,'','Fechar');
   else if(d.reportMovement)openMovement(d.reportMovement);
   else if(d.reportPage){current().page+=Number(d.reportPage);render();}
   else if(d.reportExpandAll!==undefined){const open=d.reportExpandAll==='1';root.querySelectorAll('.r-tree details').forEach(x=>x.open=open);}});
  root.addEventListener('input',e=>{if(e.target.id==='reportMerchantSearch'){const s=current();s.merchantQuery=e.target.value;const box=document.getElementById('reportMerchantRows');if(box)box.innerHTML=merchantRowsHtml(s);else renderDetail(s);}});
  document.getElementById('reportDeskExport').onclick=()=>download(html(last),'equilibrio-relatorio-'+last.year+'.html','text/html');
 }
 const merchantKey=ReportAnalysis.merchantKey;
 const byPath=(path,exact)=>last.entries.filter(t=>t.entryKind==='expense'&&(exact?F.categoryPath(t.category||'Outros')===path:F.categoryMatches(t.category||'Outros',path)));
 function table(headers,rows){return '<div class="r-table-scroll"><table class="r-table"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';}
 function render(){if(view!=='reports'||window.equilibrioStartup?.awaitingChoice)return;init();const s=current(),year=document.getElementById('reportYear'),previousYear=year.value,years=[...new Set([F.today().slice(0,4),...data.transactions.map(t=>t.date.slice(0,4))])].sort().reverse();if(!years.includes(s.year))s.year=years[0];year.innerHTML=years.map(y=>'<option>'+y+'</option>').join('');year.value=s.year;if(previousYear!==s.year)LifeUI.render();
  if(s.account&&!data.accounts.some(a=>String(a.id)===s.account))s.account='';document.getElementById('reportDeskAccount').innerHTML='<option value="">Todas as contas</option>'+data.accounts.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+(a.archived?' · arquivada':'')+'</option>').join('');document.getElementById('reportDeskAccount').value=s.account;document.getElementById('reportDeskPeriod').value=s.period;
  if(!titles[s.mode])s.mode='overview';last=ReportAnalysis.analyse(data,s);more=null;root.dataset.mode=s.mode;root.querySelectorAll('[data-report-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.reportMode===s.mode);b.setAttribute('aria-pressed',String(b.dataset.reportMode===s.mode));});
  document.getElementById('reportDeskMetrics').innerHTML=[['Receitas',eur(last.income),'income','is-income'],['Despesas líquidas',eur(last.expense),'expense','is-expense'],['Balanço',eur(last.saving),'transfer',last.saving<0?'is-negative':'is-positive'],['Taxa de poupança',savingsRateLabel(last.rate,last.income,1),'all',last.rate==null?'is-rate':last.rate<0?'is-negative':'is-rate']].map(([title,value,icon,tone])=>'<article class="panel r-metric '+tone+'">'+I(icon)+'<div><span>'+title+'</span><strong class="amount">'+value+'</strong></div></article>').join('');document.getElementById('reportDeskScope').textContent=periods[s.period]+' de '+s.year+' · '+last.accountName + periodStatus(last) + ' · movimentos registados';
  const overview=s.mode==='overview';root.querySelector('.r-chart-grid').hidden=!overview;root.querySelector('.r-month-panel').hidden=!overview;
  const chartMax=Math.max(1,...last.months.flatMap(m=>[m.income,m.expense]));document.getElementById('reportDeskChart').innerHTML=last.months.map(m=>'<div class="r-bar-group" title="'+esc(monthLabel(m.month)+monthStatus(m))+': receitas '+eur(m.income)+', despesas '+eur(m.expense)+'"><div class="r-bars"><span class="r-bar" style="height:'+Math.max(0,m.income/chartMax*100)+'%"></span><span class="r-bar r-out" style="height:'+Math.max(0,m.expense/chartMax*100)+'%"></span></div><span class="r-bar-label">'+shortMonth(m.month)+(m.status==='partial'?' *':m.status==='future'?' —':'')+'</span></div>').join('');document.getElementById('reportDeskChart').setAttribute('aria-label',last.months.map(m=>monthLabel(m.month)+monthStatus(m)+': receitas '+eur(m.income)+', despesas '+eur(m.expense)).join('; '));
  const max=Math.max(1,...last.categories.map(c=>Math.abs(c.amount)));document.getElementById('reportDeskCategories').innerHTML=last.categories.slice(0,6).map(c=>'<button type="button" class="r-category-row" data-report-category="'+esc(c.name)+'"><span>'+esc(c.name)+'</span><i><em style="width:'+Math.max(0,c.amount/max*100)+'%"></em></i><b class="amount r-out-cell">'+eur(c.amount)+'</b></button>').join('')||'<p class="r-empty">Sem despesas neste período.</p>';
  const record=document.getElementById('reportDeskRecords');record.hidden=s.mode!=='accounts';if(s.mode==='accounts')record.innerHTML=accountsView(last);
  document.getElementById('reportDeskMonths').innerHTML=last.months.map(m=>'<tr><td><button type="button" class="link-button" data-report-month="'+m.month+'">'+esc(monthLabel(m.month)+monthStatus(m))+'</button></td><td class="amount r-in">'+(m.hasData?eur(m.income):'—')+'</td><td class="amount r-out-cell">'+(m.hasData?eur(m.expense):'—')+'</td><td class="amount '+(m.saving<0?'negative':'positive')+'">'+(m.hasData?eur(m.saving):'—')+'</td></tr>').join('');
  renderDetail(s);
 }
 function accountExplanation({startBalanceAt:before}){
  return `<dl class="r-account-explanation">
     <div><dt>Saldo inicial</dt><dd>Saldo calculado até ${dateLabel(before)}, antes dos movimentos do período.</dd></div>
     <div><dt>Variação na conta</dt><dd>Inclui todos os débitos e créditos, como transferências, acertos e o capital abatido dos empréstimos.</dd></div>
     <div><dt>Receitas e despesas líquidas</dt><dd>Medem o rendimento e os gastos do período. Os reembolsos reduzem a despesa e as transferências, os acertos e o abate de capital ficam fora destes totais.</dd></div>
   </dl>`;
 }
 function accountsView(result){
  const {start,asAt,startBalanceAt:before,accounts}=result;
  const variation=a=>a.balanceChange<0?'negative':a.balanceChange>0?'positive':'';
  return `<div class="r-panel-head"><h3>Saldos e movimentos por conta</h3><button type="button" class="secondary r-account-help" data-report-account-help>${I('help')}Como calcular?</button></div>
   <p class="r-hint">${start>asAt?'Saldos calculados até '+dateLabel(asAt)+'.':dateLabel(start)+' a '+dateLabel(asAt)}</p>`+
   table(['Conta','Saldo inicial<br>'+dateLabel(before),'Variação na conta','Saldo calculado<br>'+dateLabel(asAt),'Receitas','Despesas líquidas'],accounts.map(a=>`<tr><td><button type="button" class="link-button" data-report-account="${esc(a.id)}">${esc(a.name)}</button></td><td class="amount">${eur(a.startBalance)}</td><td class="amount ${variation(a)}">${a.balanceChange>0?'+':''}${eur(a.balanceChange)}</td><td class="amount"><strong>${eur(a.balance)}</strong></td><td class="amount r-in">${eur(a.income)}</td><td class="amount r-out-cell">${eur(a.expense)}</td></tr>`));
 }
 function renderDetail(s){const host=document.getElementById('reportDeskDetail'),show=['categories','trend','compare','merchants','income'].includes(s.mode);host.hidden=!show;if(!show){host.innerHTML='';return;}if(!more)more=ReportAnalysis.detail(data,{...s,result:last});
  const empty=text=>'<section class="panel r-empty-panel"><p class="r-empty">'+text+'</p></section>';
  if(s.mode==='categories')host.innerHTML=more.categories.length?categoriesView():empty('Sem despesas neste período.');
  if(s.mode==='trend')host.innerHTML=more.categories.length?trendView():empty('Sem despesas neste período.');
  if(s.mode==='compare')host.innerHTML=compareView();
  if(s.mode==='merchants')host.innerHTML=more.merchants.length?merchantsView(s):empty('Sem despesas neste período.');
  if(s.mode==='income')host.innerHTML=more.income.length?incomeView():empty('Sem receitas neste período.');
 }
 function donut(rows,total){let at=0;const stops=rows.map((r,i)=>{const from=at;at+=total>0?r.amount/total*100:0;return color(i)+' '+from.toFixed(2)+'% '+at.toFixed(2)+'%';});if(at<100)stops.push('var(--line) '+at.toFixed(2)+'% 100%');return '<div class="r-donut" style="background:conic-gradient('+stops.join(',')+')"><div><small>Total</small><b class="amount">'+eur(total)+'</b></div></div>';}
 function categoriesView(){const cats=more.categories,top=cats.slice(0,8),rest=cats.slice(8),restAmount=rest.reduce((n,c)=>F.money(n+c.amount),0),pieRows=rest.length?[...top,{name:'Outras ('+rest.length+')',amount:restAmount}]:top;
  const rising=more.coverageComplete?cats.filter(c=>c.previous>0).map(c=>({...c,delta:F.money(c.amount-c.previous)})).sort((a,b)=>b.delta-a.delta)[0]:null;
  const highlights=[['Média mensal de despesa',averageValue(more.averageExpense),averageLabel()],['Maior categoria',esc(cats[0].name),eur(cats[0].amount)+' · '+pct(cats[0].share)+' do total'],['Categorias com despesa',String(cats.length),cats.reduce((n,c)=>n+c.children.length,0)+' subcategorias'],rising&&rising.delta>0?['Maior subida face a '+more.previous.year,esc(rising.name),'+'+eur(rising.delta)+' · '+eur(rising.previous)+' → '+eur(rising.amount)]:['Movimentos',String(cats.reduce((n,c)=>n+c.count,0)),'parcelas de despesa']];
  const coverageNotice=more.previous&&!more.coverageComplete?'<p class="r-warning">Histórico incompleto nos intervalos comparados. As diferenças em euros mostram apenas os valores registados.</p>':'';
  return coverageNotice+'<section class="panel r-cat-summary"><div class="r-cat-chart">'+donut(pieRows,last.expense)+'<ul class="r-legend-list">'+pieRows.map((r,i)=>'<li><i style="background:'+color(i)+'"></i><span>'+esc(r.name)+'</span><b>'+pct(last.expense?r.amount/last.expense*100:0)+'</b></li>').join('')+'</ul></div><div class="r-highlights">'+highlights.map(([k,v,n])=>'<article><span>'+k+'</span><strong>'+v+'</strong><small>'+n+'</small></article>').join('')+'</div></section>'+
   '<section class="panel r-tree-panel"><div class="r-panel-head"><div><h3>Categorias e subcategorias</h3><p class="r-hint">Abre uma categoria para ver as subcategorias. Carrega num valor para ver os movimentos.</p></div><div class="r-tree-actions"><button type="button" class="secondary" data-report-expand-all="1">Abrir todas</button><button type="button" class="secondary" data-report-expand-all="0">Fechar todas</button></div></div><div class="r-tree-head"><span>Categoria</span><span>Peso</span><span>Média/mês</span><span>'+(more.previous?'vs '+more.previous.year:'')+'</span><span>Total</span></div><div class="r-tree">'+
   cats.map((c,i)=>'<details><summary><span class="r-tree-name"><i style="background:'+color(i)+'"></i>'+esc(c.name)+'<small>'+c.children.length+' sub · '+c.count+' mov.</small></span><span class="r-tree-share"><i><em style="width:'+Math.min(100,c.share)+'%;background:'+color(i)+'"></em></i><small>'+pct(c.share,1)+'</small></span><span class="amount r-tree-avg">'+averageValue(c.average)+'</span><span>'+(more.previous?categoryChange(c.amount,c.previous):'')+'</span><button type="button" class="link-button amount" data-report-path="'+esc(c.name)+'">'+eur(c.amount)+'</button></summary><div class="r-tree-children">'+
    c.children.map(ch=>'<div class="r-tree-child"><span class="r-tree-name">'+esc(ch.name)+'<small>'+ch.count+' mov.</small></span><span class="r-tree-share"><i><em style="width:'+Math.min(100,ch.share)+'%;background:'+color(i)+'"></em></i><small>'+pct(ch.share)+' da categoria</small></span><span></span><span>'+(more.previous?categoryChange(ch.amount,ch.previous):'')+'</span><button type="button" class="link-button amount" data-report-path="'+esc(ch.path)+'" data-report-exact="'+(ch.path===c.name?'1':'0')+'">'+eur(ch.amount)+'</button></div>').join('')+'</div></details>').join('')+'</div></section>';
 }
 function trendView(){const cats=more.categories,top=cats.slice(0,14),rest=cats.slice(14),rows=rest.length?[...top,{name:'Outras',amount:rest.reduce((n,c)=>F.money(n+c.amount),0),months:more.months.map((_,i)=>rest.reduce((n,c)=>F.money(n+c.months[i]),0)),other:true}]:top,peak=Math.max(1,...rows.flatMap(r=>r.months)),totals=more.months.map((_,i)=>rows.reduce((n,r)=>F.money(n+r.months[i]),0)),maxTotal=Math.max(1,...totals);
  const tone=(r,i)=>r.other?'#8a94a6':color(i),stackRows=rows.length>7?[...rows.slice(0,6).map((r,i)=>({...r,c:tone(r,i)})),{name:'Outras',other:true,c:'#8a94a6',months:more.months.map((_,m)=>rows.slice(6).reduce((n,r)=>F.money(n+r.months[m]),0))}]:rows.map((r,i)=>({...r,c:tone(r,i)}));
  const rowPeak=r=>Math.max(1,...r.months.map(Math.abs)),cell=(v,month,r,i)=>{const a=0.1+0.3*(Math.abs(v)/rowPeak(r));return '<td>'+(v!==0?'<button type="button" class="r-heat amount '+(v<0?'is-refund':'')+'" style="--heat:'+a.toFixed(3)+';--c:'+tone(r,i)+'" '+(r.other?'disabled':'data-report-path="'+esc(r.name)+'" data-report-month="'+month+'"')+' title="'+esc(r.name)+' · '+esc(monthLabel(month))+': '+eur(v)+'">'+eur(v).replace(/s?€/,'')+'</button>':'<span class="r-heat-empty">·</span>')+'</td>';};
  const bar=(m,i)=>'<button type="button" data-report-month="'+m+'" title="'+esc(monthLabel(m))+': '+eur(totals[i])+'"><b class="amount">'+(totals[i]!==0?Math.round(totals[i]).toLocaleString('pt-PT'):'')+'</b><i><span style="height:'+(Math.max(0,totals[i])/maxTotal*100)+'%">'+stackRows.map(r=>r.months[i]>0?'<em style="flex:'+r.months[i]+';background:'+r.c+'" title="'+esc(r.name)+': '+eur(r.months[i])+'"></em>':'').join('')+'</span></i><small>'+shortMonth(m)+'</small></button>';
  return '<section class="panel r-trend-panel"><div class="r-panel-head"><div><h3>Despesa por categoria, mês a mês</h3><p class="r-hint">Cada categoria tem a sua cor. Em cada linha, quanto mais intensa a cor, maior a despesa face aos outros meses dessa categoria. Carrega numa célula para ver os movimentos.</p></div></div><div class="r-trend-stack">'+more.months.map(bar).join('')+'</div><ul class="r-trend-legend">'+stackRows.map(r=>'<li><i style="background:'+r.c+'"></i>'+esc(r.name)+'</li>').join('')+'</ul><div class="r-table-scroll"><table class="r-table r-heat-table"><thead><tr><th>Categoria</th>'+more.months.map(m=>'<th>'+shortMonth(m)+'</th>').join('')+'<th>Total</th><th>Média</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><th scope="row"><i class="r-heat-dot" style="background:'+tone(r,i)+'"></i>'+esc(r.name)+'</th>'+r.months.map((v,m)=>cell(v,more.months[m],r,i)).join('')+'<td class="amount"><b>'+eur(r.amount)+'</b></td><td class="amount">'+averageValue(more.elapsed?F.money(r.months.reduce((n,v,i)=>last.months[i].status==='complete'?n+v:n,0)/more.elapsed):null)+'</td></tr>').join('')+'</tbody><tfoot><tr><th>Total</th>'+totals.map(v=>'<td class="amount">'+eur(v).replace(/s?€/,'')+'</td>').join('')+'<td class="amount"><b>'+eur(last.expense)+'</b></td><td class="amount">'+averageValue(more.averageExpense)+'</td></tr></tfoot></table></div></section>';
 }
 function compareView(){if(!more.previous)return '<section class="panel"><p class="r-empty">Não há dados de '+(Number(last.year)-1)+' para comparar.</p></section>';const p=more.previous,rows=more.comparison,maxDelta=Math.max(1,...rows.map(r=>Math.abs(r.delta))),up=rows.filter(r=>r.delta>0).slice(0,3),down=rows.filter(r=>r.delta<0).slice(0,3);
  const coverage=more.coverageComplete?'':' · Histórico incompleto: '+p.year+' tem registos em '+p.monthsWithData+' de '+p.monthsCompared+' meses; '+last.year+' em '+more.currentDataMonths+' de '+p.monthsCompared+'.';
  const partial='<p class="r-warning">'+(last.asAt<last.end?'Comparação parcial · ':'')+'Intervalos equivalentes até '+dateLabel(last.asAt)+' e '+dateLabel(p.asAt)+coverage+'</p>';
  const card=(label,now,before,inverse)=>'<article class="panel r-compare-card '+(label==='Despesas'?'is-expense':label==='Receitas'?'is-income':now<0?'is-negative':'is-positive')+'"><span>'+label+'</span><strong class="amount">'+eur(now)+'</strong><small>'+p.year+': '+eur(before)+' '+change(now,before,inverse)+'</small></article>';
  if(!p.monthsWithData||!more.currentDataMonths)return partial+'<p class="r-empty">Sem base de comparação nos intervalos escolhidos.</p>';
  return partial+'<div class="r-compare-cards">'+card('Despesas',last.expense,p.expense,true)+card('Receitas',last.income,p.income,false)+card('Balanço',last.saving,p.saving,false)+'</div>'+
   (more.coverageComplete?'<div class="r-compare-movers"><section class="panel"><h3>Onde gastaste mais do que em '+p.year+'</h3>'+(up.map(r=>'<button type="button" class="r-mover is-bad" data-report-path="'+esc(r.name)+'"><span>'+esc(r.name)+'</span><b class="amount">+'+eur(r.delta)+'</b><small>'+(r.change===null?'':'+'+pct(r.change))+'</small></button>').join('')||'<p class="r-empty">Nenhuma categoria subiu.</p>')+'</section><section class="panel"><h3>Onde poupaste face a '+p.year+'</h3>'+(down.map(r=>'<button type="button" class="r-mover is-good" data-report-path="'+esc(r.name)+'"><span>'+esc(r.name)+'</span><b class="amount">'+eur(r.delta)+'</b><small>'+(r.change===null?'':pct(r.change))+'</small></button>').join('')||'<p class="r-empty">Nenhuma categoria desceu.</p>')+'</section></div>':'')+
   '<section class="panel r-compare-panel"><div class="r-panel-head"><h3>'+esc(periods[last.period])+': '+p.year+' vs '+last.year+'</h3><div class="r-legend"><span class="is-good">● Menos despesa</span><span class="is-bad">● Mais despesa</span></div></div><div class="r-compare-head"><span>Categoria</span><span>'+p.year+'</span><span>'+last.year+'</span><span>Diferença</span></div>'+rows.map(r=>'<div class="r-compare-row"><span>'+esc(r.name)+'</span><span class="amount">'+eur(r.previous)+'</span><span class="amount">'+eur(r.current)+'</span><span class="r-diverge"><i class="'+(!more.coverageComplete?'':r.delta>0?'is-bad':'is-good')+'" style="--w:'+(Math.abs(r.delta)/maxDelta*50).toFixed(2)+'%"></i><b class="amount '+(!more.coverageComplete?'':r.delta>0?'negative':r.delta<0?'positive':'')+'">'+(r.delta>0?'+':'')+eur(r.delta)+'</b></span></div>').join('')+'</section>';
 }
 function merchantRowsHtml(s){const q=merchantKey(s.merchantQuery||''),list=more.merchants.map((m,i)=>({...m,i})).filter(m=>!s.merchantQuery||merchantKey(m.name).includes(q)||merchantKey(m.category).includes(q)),max=Math.max(1,...more.merchants.map(m=>m.amount));
  return list.slice(0,40).map((m,n)=>'<button type="button" class="r-merchant" style="--merchant-color:'+color(m.i)+'" data-report-merchant="'+m.i+'"><span class="r-rank">'+(m.i+1)+'</span><span class="r-merchant-name"><b>'+esc(m.name)+'</b><small>'+esc(m.category)+' · '+(m.count?'última despesa ':'último reembolso ')+dateLabel(m.last)+'</small><i><em style="width:'+(m.amount/max*100)+'%"></em></i></span><span>'+m.count+'×</span><span class="amount">'+averageValue(m.average)+'</span><b class="amount r-out-cell">'+eur(m.amount)+'</b></button>').join('')+(list.length>40?'<p class="r-hint">A mostrar 40 de '+list.length+'. Usa o filtro para encontrar outras.</p>':'')+(!list.length?'<p class="r-empty">Nada encontrado.</p>':'');
 }
 function merchantsView(s){const frequent=more.merchants.slice().sort((a,b)=>b.count-a.count)[0];
  return '<div class="r-compare-cards"><article class="panel r-compare-card"><span>Sítios / descrições diferentes</span><strong>'+more.merchants.length+'</strong><small>com despesa neste período</small></article><article class="panel r-compare-card"><span>Onde gastaste mais</span><strong>'+esc(more.merchants[0].name)+'</strong><small>'+eur(more.merchants[0].amount)+' · '+more.merchants[0].count+' vezes</small></article><article class="panel r-compare-card"><span>Mais frequente</span><strong>'+esc(frequent.name)+'</strong><small>'+frequent.count+' vezes · média '+averageValue(frequent.average)+'</small></article></div>'+
   '<div class="r-merchant-grid"><section class="panel r-merchant-panel"><div class="r-panel-head"><div><h3>Onde gastas</h3><p class="r-hint">Inclui o pagamento completo das prestações.</p></div><input id="reportMerchantSearch" type="search" placeholder="Filtrar por descrição ou categoria…" value="'+esc(s.merchantQuery||'')+'"></div><div class="r-merchant-head"><span>#</span><span>Descrição</span><span>Vezes</span><span>Média líquida</span><span>Total pago líquido</span></div><div id="reportMerchantRows">'+merchantRowsHtml(s)+'</div></section>'+
   '<section class="panel r-biggest-panel"><h3>Maiores despesas</h3>'+more.biggest.map(t=>'<button type="button" class="r-big" data-report-movement="'+esc(t.id)+'"><span><b>'+esc(t.description||'Sem descrição')+'</b><small>'+dateLabel(t.date)+' · '+esc(t.category)+'</small></span><b class="amount r-out-cell">'+eur(t.amount)+'</b></button>').join('')+'</section></div>';
 }
 function incomeView(){const rows=more.income,max=Math.max(1,...rows.flatMap(r=>r.months)),monthsWithIncome=last.months.filter(m=>m.income>0).length;
  return '<div class="r-compare-cards"><article class="panel r-compare-card is-income"><span>Receita média mensal</span><strong class="amount">'+averageValue(more.averageIncome)+'</strong><small>'+averageLabel()+'</small></article><article class="panel r-compare-card"><span>Principal fonte</span><strong>'+esc(rows[0].name)+'</strong><small>'+eur(rows[0].amount)+' · '+pct(rows[0].share)+' das receitas</small></article><article class="panel r-compare-card"><span>Meses com receitas</span><strong>'+monthsWithIncome+'</strong><small>'+(more.previous?more.previous.year+': '+eur(more.previous.income)+' '+change(last.income,more.previous.income,false):'sem ano anterior')+'</small></article></div>'+
   '<section class="panel r-income-panel"><h3>Receitas por categoria</h3>'+rows.map((r,i)=>'<div class="r-income-row"><button type="button" class="link-button" data-report-income="'+esc(r.name)+'">'+esc(r.name)+'</button><span class="r-tree-share"><i><em style="width:'+r.share+'%;background:'+color(i)+'"></em></i><small>'+pct(r.share,1)+'</small></span><span class="r-spark" aria-hidden="true">'+r.months.map(v=>'<em style="height:'+Math.max(v>0?6:0,v/max*100)+'%;background:'+color(i)+'"></em>').join('')+'</span><b class="amount r-in">'+eur(r.amount)+'</b></div>').join('')+'</section>';
 }
 function drill(rows,title,merchant,budget=false){
  const pageSize=50, pages=Math.max(1,Math.ceil(rows.length/pageSize));
  let page=0;
  const income=F.money(rows.filter(t=>t.entryKind==='income').reduce((n,t)=>n+t.amount,0));
  const expense=F.money(rows.filter(t=>t.entryKind==='expense').reduce((n,t)=>n+t.amount,0));
  const count=new Set(rows.map(t=>String(t.id))).size;
  const metric=(label,value,tone='')=>`<li><span>${label}</span><strong class="amount ${tone}">${eur(value)}</strong></li>`;
  const summary=merchant
   ? `<p><strong>${merchant.count}</strong> ${merchant.count===1?'pagamento':'pagamentos'}${merchant.refundCount?` · <strong>${merchant.refundCount}</strong> ${merchant.refundCount===1?'reembolso':'reembolsos'}`:''}</p><ul>${metric('Total pago líquido',expense,expense<0?'r-in':'r-out-cell')}</ul>`
   : `<p><strong>${count}</strong> ${count===1?'movimento':'movimentos'}${rows.length>count?` · ${rows.length} linhas com parcelas`:''}</p><ul>${budget?'':metric('Receitas',income,'r-in')}${metric('Despesas líquidas',expense,'r-out-cell')}${budget?'':metric('Balanço',F.money(income-expense),income<expense?'r-out-cell':'r-in')}</ul>`;
  form(title,'<div id="reportDeskDrill"></div>',()=>true,'','Fechar');
  const host=document.getElementById('reportDeskDrill');
  const row=t=>{
   const incoming=t.entryKind==='income',refund=Boolean(t.refundOf),signed=incoming?t.amount:-t.amount;
   const kind=refund?'Reembolso':incoming?'Receita':t.creditPrincipal?'Prestação completa · capital '+eur(t.creditPrincipal):'Despesa';
   return `<tr><td>${dateLabel(t.date)}</td><td><button type="button" class="link-button" data-report-movement="${esc(t.id)}">${esc(t.description||'Movimento')}</button><small>${kind}</small></td>
     <td>${esc(t.category)}${t.splitNote?`<small>${esc(t.splitNote)}</small>`:''}</td><td class="amount ${signed<0?'r-out-cell':signed>0?'r-in':''}">${signed>0?'+':''}${eur(signed)}</td></tr>`;
  };
  const draw=()=>{
   const pageRows=rows.slice(page*pageSize,page*pageSize+pageSize);
   host.innerHTML=`<div class="r-drill-summary">${summary}</div>`+
    (pageRows.length?table(['Data','Descrição','Categoria','Valor'],pageRows.map(row)):'<p class="r-empty">Sem movimentos neste período.</p>')+
    (pages>1?`<nav class="r-pagination" aria-label="Páginas de movimentos"><button type="button" class="secondary" id="reportDrillPrevious" ${page?'':'disabled'}>Anterior</button><span>${page+1} / ${pages}</span><button type="button" class="secondary" id="reportDrillNext" ${page<pages-1?'':'disabled'}>Seguinte</button></nav>`:'');
  };
  host.onclick=e=>{
   const button=e.target.closest('button');
   if(!button)return;
   if(button.dataset.reportMovement){openMovement(button.dataset.reportMovement);return;}
   if(button.id==='reportDrillPrevious')page--;
   else if(button.id==='reportDrillNext')page++;
   else return;
   draw();
   (host.querySelector(`#${button.id}:not(:disabled)`)||host.querySelector('.r-pagination button:not(:disabled)'))?.focus({preventScroll:true});
  };
  draw();
 }
 function html(r){
  const detail=ReportAnalysis.detail(data,{result:r,year:r.year,period:r.period,account:r.account});
  const section=(title,body,tone)=>'<details class="section-'+tone+'"><summary>'+title+'</summary>'+body+'</details>';
  const exportTable=(headers,rows)=>rows.length?table(headers,rows):'<p>Sem registos no período.</p>';
  const amount=(value,tone='')=>'<td class="amount '+tone+'">'+eur(value)+'</td>';
  const netTone=value=>value<0?'negative':value>0?'positive':'';
  const months=r.months.filter(m=>m.status!=='future').map(m=>'<tr><th scope="row">'+esc(monthLabel(m.month)+monthStatus(m))+'</th>'+
   (m.hasData?amount(m.income,'positive')+amount(m.expense,'expense')+amount(m.saving,netTone(m.saving)):'<td colspan="3">Sem registos</td>')+'</tr>');
  const categories=detail.categories.flatMap(c=>[
   '<tr class="category"><th scope="row">'+esc(c.name)+'</th>'+amount(c.amount)+ '<td>'+pct(c.share,1)+'</td></tr>',
   ...c.children.filter(ch=>ch.path!==c.name||c.children.length>1).map(ch=>'<tr><td class="subcategory">'+esc(ch.name)+'</td>'+amount(ch.amount)+'<td>'+pct(ch.share,1)+' da categoria</td></tr>'),
  ]);
  const comparisons=detail.comparison.map(c=>'<tr><th scope="row">'+esc(c.name)+'</th>'+amount(c.previous)+amount(c.current)+amount(c.delta)+(detail.coverageComplete&&c.change!==null?'<td>'+pct(c.change,1)+'</td>':'<td>—</td>')+'</tr>');
  const merchants=detail.merchants.slice(0,30).map(m=>'<tr><th scope="row">'+esc(m.name)+'</th><td>'+m.count+'</td><td>'+m.refundCount+'</td><td class="amount">'+averageValue(m.average)+'</td>'+amount(m.amount)+'</tr>');
  const previous=detail.previous;
  const comparison=previous?.monthsWithData&&detail.currentDataMonths
   ? section('Comparação com '+previous.year,'<p>Intervalos equivalentes até '+dateLabel(previous.asAt)+' e '+dateLabel(r.asAt)+'.'+(detail.coverageComplete?'':' Histórico incompleto, comparação em euros.')+'</p>'+
      exportTable(['Categoria',String(previous.year),String(r.year),'Diferença','Variação'],comparisons),'comparison')
   : '';
  const metrics=[['Receitas',eur(r.income),'positive'],['Despesas líquidas',eur(r.expense),'expense'],['Balanço',eur(r.saving),netTone(r.saving)],['Taxa de poupança',savingsRateLabel(r.rate,r.income,1),'']];
  return '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   '<title>Relatório Equilíbrio · '+esc(r.year)+'</title><style>'+
   ':root{color:#172321;background:#f2f5f4;font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}*{box-sizing:border-box}body{margin:0}main{max-width:900px;margin:auto;padding:20px 14px}header{padding:16px 18px;border-radius:12px;background:#123d33;color:#fff}h1{margin:0;font-size:23px}header p{margin:4px 0 0;color:#d4ede4}'+
   '.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:9px 0}article,details{min-width:0;background:#fff;border:1px solid #d5e0dc;border-radius:9px}article{padding:8px 10px}article span,article strong{display:block}article span{color:#506661;font-size:12px}article strong{font-size:19px;overflow-wrap:anywhere}'+
   'details{margin:7px 0;padding:0 10px 0;overflow:hidden}summary{padding:8px 0;cursor:pointer;font-weight:650}details[open]>*:last-child{margin-bottom:8px}p{margin:5px 0}.r-table-scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #e3ebe8;padding:5px 7px;text-align:left}thead th{background:#edf4f1}th[scope=row]{font-weight:550}.amount{text-align:right;white-space:nowrap}'+
   '.section-months{--heading:#194e82;--tint:#e7f1fc}.section-categories{--heading:#175b45;--tint:#e5f4ed}.section-comparison{--heading:#573987;--tint:#f0e9fa}.section-spending{--heading:#753d0f;--tint:#faefdf}details{border-inline-start:4px solid var(--heading)}details summary{color:var(--heading)}details thead th{background:var(--tint);color:var(--heading)}.metrics article:has(.positive){border-top:3px solid #14694f}.metrics article:has(.expense,.negative){border-top:3px solid #a03943}'+
   '.subcategory{padding-left:22px;color:#415650}.category{background:#edf4f1}.positive{color:#14694f}.expense,.negative{color:#a03943}footer{margin-top:12px;font-size:12px;color:#506661}@media(max-width:560px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}@media print{body{background:#fff}main{padding:0}tr,article{break-inside:avoid}}'+
   '</style></head><body><main><header><h1>Relatório Equilíbrio</h1><p>'+esc(LifeUI.activeSpace().name)+' · '+esc(periods[r.period]||r.period)+' de '+esc(r.year)+periodStatus(r)+' · '+esc(r.accountName)+'</p></header>'+
   '<section class="metrics" aria-label="Resumo">'+metrics.map(([label,value,tone])=>'<article><span>'+label+'</span><strong class="'+tone+'">'+value+'</strong></article>').join('')+'</section>'+
   section('Mês a mês',exportTable(['Mês','Receitas','Despesas líquidas','Balanço'],months),'months')+
   section('Categorias e subcategorias',exportTable(['Categoria','Despesas líquidas','Peso'],categories),'categories')+
   comparison+(merchants.length?section('Onde gastas'+(detail.merchants.length>30?' · primeiras 30 descrições':''),'<p>Inclui o valor completo das prestações, com capital, juros e encargos.</p>'+exportTable(['Descrição','Pagamentos','Reembolsos','Média líquida','Total pago líquido'],merchants),'spending'):'')+
   '<footer>O relatório usa os movimentos registados no período escolhido.</footer></main></body></html>';
 }
 function openBudgetMovements(category,month,asOf){
  const rows=F.expenseEntries(data,month).filter(entry=>entry.date<=asOf&&F.categoryMatches(entry.category,category))
   .map(entry=>({...entry,entryKind:'expense'})).sort((a,b)=>b.date.localeCompare(a.date));
  drill(rows,category+' · '+monthLabel(month),null,true);
 }
 window.ReportsUI=Object.freeze({render,result:()=>last,html,openBudgetMovements});UILifecycle.register('reports',{afterRender:render,afterNavigation:render},70);render();
})();
