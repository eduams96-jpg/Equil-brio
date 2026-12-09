/* Apresentação, ícones locais e ajuda. Não escreve dados financeiros. */
(() => {
 'use strict';
 const paths={plus:'M12 5v14M5 12h14',transfer:'M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4',history:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v6l4 2',document:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6',calendar:'M4 5h16v16H4zM4 10h16M8 2v6M16 2v6',all:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',expense:'M12 4v16m-6-6 6 6 6-6',income:'M12 20V4m-6 6 6-6 6 6',recurring:'M4 7a9 9 0 0 1 15-2M19 2v5h-5M20 17a9 9 0 0 1-15 2M5 22v-5h5',help:'M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01',account:'M3 7h18v13H3zM3 7l3-3h12l3 3M16 13.5h2',check:'M5 12.5l4.5 4.5L19 7.5',alert:'M12 3 2 20h20zM12 10v4.5M12 17.5h.01',cart:'M3 4h2.5l2 11.5h10.5l2-8H6.5M9 20h.01M17 20h.01',box:'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9',chart:'M4 20V11M10 20V5M16 20v-6M2 20h20',bell:'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4zM10 21h4',gear:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1',database:'M4 6c0-2.5 16-2.5 16 0v12c0 2.5-16 2.5-16 0zM4 6c0 2.5 16 2.5 16 0M4 12c0 2.5 16 2.5 16 0',meal:'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 0-3.5 3-3.5 6.5S15 14 17 14v7',shield:'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',tag:'M3 12V3h9l9 9-9 9zM7.5 7.5h.01',search:'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21',palette:'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8zM7.5 11h.01M10 7h.01M15 7h.01',lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',phone:'M7 2h10v20H7zM11 18h2',star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z'};
 Object.assign(paths,{
  gift:'M3 8h18v4H3zM5 12v8h14v-8M12 8v12M12 8C8 8 6 6 7 4s5 0 5 4c0-4 4-6 5-4s-1 4-5 4',
  home:'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  list:'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  store:'M3 9l2-5h14l2 5v2a3 3 0 0 1-4.5 2.6 3.2 3.2 0 0 1-4.5 0 3.2 3.2 0 0 1-4.5 0A3 3 0 0 1 3 11zM5 14v6h14v-6M10 20v-4h4v4',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0zM12 10h.01',
  drop:'M12 3c-1.6 3-6 7.2-6 11a6 6 0 0 0 12 0c0-3.8-4.4-8-6-11z',
  car:'m5 10 2-5h10l2 5M3 10h18v7H3zM6 17v2M18 17v2M6.5 13.5h.01M17.5 13.5h.01',
  receipt:'M5 3l2 1.5L9 3l3 1.5L15 3l2 1.5L19 3v18l-2-1.5-2 1.5-3-1.5L9 21l-2-1.5L5 21zM8 9h8M8 13h8M8 17h4',
  edit:'M13.5 6.5l4 4m-12 8.5 4-1 10-10a2.8 2.8 0 1 0-4-4l-10 10-1 5z',
  minus:'M5 12h14',
  more:'M5 12h.01M12 12h.01M19 12h.01',
  back:'M20 12H4m6-6-6 6 6 6',
  forward:'M4 12h16m-6-6 6 6-6 6',
  'chevron-left':'m15 6-6 6 6 6',
  'chevron-right':'m9 6 6 6-6 6',
  'chevron-down':'m6 9 6 6 6-6',
  copy:'M8 8h12v12H8zM16 8V4H4v12h4',
  trash:'M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6M10 10v6m4-6v6',
  menu:'M4 6h16M4 12h16M4 18h16',
  sliders:'M4 6h4m4 0h8M4 12h10m4 0h2M4 18h6m4 0h6M8 4h4v4H8zM14 10h4v4h-4zM10 16h4v4h-4z',
  inbox:'M3 13l3-7h12l3 7v6H3zM3 13h5l2 3h4l2-3h5',
  image:'M3 4h18v16H3zM3 16l5-5 5 5 2-2 6 6M16 8h.01',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  bolt:'M13 2 4 14h7l-1 8 10-12h-7z',
  flame:'M12 3c1 5 5 6 6 11a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3 2-2 2-5 1-8z',
 });
 const icon=name=>'<svg class="interface-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.document)+'"/></svg>';
 // Partilhar cálculos puros apenas durante um render síncrono. Os resultados
 // entregues aos consumidores são independentes, e nada sobrevive ao ciclo.
 let renderDepth=0,modelCache=null;const cacheCounts={hits:0,misses:0};
 const beginRender=()=>{if(renderDepth++===0)modelCache=new WeakMap();};
 const endRender=()=>{if(--renderDepth===0)modelCache=null;};
 for(const [owner,name]of [[CompleteFinance,'categoryList'],[CompleteFinance,'estimatedForecast'],[PlanningFinance,'reviewInbox'],[PlanningFinance,'decisionImpact'],[LifeFinance,'quality'],[FinancePlus,'forecast'],[FinancePlus,'insights']]){
  const original=owner[name];if(typeof original!=='function')continue;
  owner[name]=function(d,...args){
   if(!modelCache||!d||typeof d!=='object')return original.call(this,d,...args);
   let entries=modelCache.get(d);if(!entries){entries=new Map();modelCache.set(d,entries);}
   const token=name+'|'+JSON.stringify(args);
   if(entries.has(token)){cacheCounts.hits++;return structuredClone(entries.get(token));}
   cacheCounts.misses++;const result=original.call(this,d,...args);entries.set(token,structuredClone(result));return result;
  };
 }
 function decorate(node,name){if(!node||node.querySelector('.interface-icon'))return;node.textContent=node.textContent.replace(/^[+↔⇄]\s*/,'');node.insertAdjacentHTML('afterbegin',icon(name));}
 const questions=[
  ['Onde posso planear e consultar prendas?','Em Casa → Prendas, usa Planear para guardar ideias e orçamento. Em Histórico, consulta prendas compradas/entregues por pessoa e ano. Associar uma despesa existente não cria outro pagamento; uma alteração posterior da origem é assinalada para revisão.','Casa','prendas presentes natal aniversário'],
  ['Como eliminar um equipamento?','Em Casa → Equipamentos, seleciona a ficha e usa Eliminar. Confirma a operação. Equipamentos com planos, pagamentos ou histórico associado ficam protegidos; resolve as ligações antes de eliminar. A opção não apaga movimentos financeiros.','Casa'],
  ['Como começar a usar o programa?','No botão de utilizador ou espaço na barra superior, usa "Preparar os meus dados e importar extrato" (ou "Retomar primeira configuração"). Cria a primeira conta, escolhe a referência do saldo e confere o resultado com o banco antes de importar o histórico.','Começar'],
  ['Como usar o programa em dois PCs?','Em Definições → Backup e Atualização, guarda uma cópia no PC com os dados mais recentes. No outro PC, abre a cópia, escolhe o espaço de origem e confirma Substituir o espaço atual. Todos os dados desse espaço são substituídos; o seu nome e os outros espaços mantêm-se. A cópia não funde alterações feitas em paralelo nos dois PCs.','Cópias e espaços','backup restauro dois computadores pc'],
  ['Quando aparece um espaço recuperado?','Só quando escolhes explicitamente Criar espaços recuperados no destino do restauro. Para atualizar o espaço em que estás, mantém Substituir o espaço atual. O nome do espaço atual é preservado, mesmo se já tinha a palavra recuperado de uma operação antiga.','Cópias e espaços','recuperado substituir recuperar'],
  ['O que inclui uma cópia de segurança?','Inclui contas, créditos, movimentos, preferências, notas, ícones, comprovativos e os restantes dados do espaço. Para guardar todos os espaços, usa Exportar todos os espaços. O restauro verifica a cópia antes da confirmação e o aviso de segurança considera também a última cópia automática verificada no Desktop. Mantém sempre uma cópia fora da aplicação.','Cópias e espaços','backup ficheiro json encriptada'],
  ['Como mover registos para outro espaço?','Em Definições → O teu espaço → Espaços financeiros, usa Mover registos entre espaços. Escolhe o destino e mapeia as contas. A pré-visualização inclui as ligações necessárias, como prestações e reembolsos. Só a confirmação grava os dois espaços. Conflitos, meses fechados e registos reconciliados bloqueiam a passagem.','Cópias e espaços'],
  ['Como atualizar o programa?','Em Definições → Backup e Atualização, abre Atualizar aplicação e escolhe o ficheiro .equpdate. O programa verifica a assinatura e guarda uma cópia de segurança antes de abrir o instalador do Windows. Conclui a instalação e volta a abrir o Equilíbrio. A versão em uso e o resultado da última atualização aparecem no mesmo painel.','Cópias e espaços','update atualização'],
  ['Como se calcula o saldo?','O saldo calculado é o saldo inicial mais os movimentos da conta. Receitas e despesas seguem o período escolhido. Transferências e ajustes não são receitas nem despesas. Num pagamento de crédito, só juros e encargos contam como despesa.','Movimentos e valores'],
  ['Como dividir uma compra?','Em Novo movimento ou ao editar uma despesa, abre Dividir compra e indica as parcelas. Numa compra nova o total é calculado a partir das parcelas; numa compra já registada o total original é preservado e o visor mostra quanto falta distribuir até coincidir ao cêntimo. Cada parcela pode ter categoria e nota próprias.','Movimentos e valores'],
  ['As barras nas categorias separam os níveis?','Sim. Alimentação / Supermercado significa categoria Alimentação e subcategoria Supermercado. Um caminho colado é distribuído pelos campos correspondentes. O terceiro e quarto níveis estão em Mais níveis de categoria.','Movimentos e valores'],
  ['O que faz o rascunho?','Guarda o formulário ainda por confirmar no espaço atual, incluindo divisões. Recuperar retoma os campos; não cria movimentos. Guardar confirma o movimento e limpa o rascunho. Cancelar com descarte elimina-o. Os rascunhos não fazem parte da cópia financeira.','Movimentos e valores'],
  ['Como conferir e fechar o mês?','Em Revisão e análise, compara cada conta com o extrato da data indicada e resolve as pendências. A conferência regista a diferença sem criar ajustes automáticos. Fechar mês protege os movimentos desse mês; reabre-o explicitamente se precisares de corrigir algo.','Planeamento e revisão'],
  ['Objetivos, reservas e orçamentos somam-se?','Não. Objetivos e reservas identificam dinheiro que está nas contas; os orçamentos limitam a despesa. Podem sobrepor-se e não são somados. Um compromisso só altera o saldo depois de confirmado.','Planeamento e revisão'],
  ['O que representam as simulações?','São estimativas com os compromissos conhecidos e as premissas escolhidas. Simular não cria movimentos nem transfere dinheiro. Evita introduzir novamente uma prestação que já esteja incluída na previsão.','Planeamento e revisão'],
  ['Como aplicar uma regra?','Em Dados → Regras distingue regras pessoais, regras memorizadas da importação e sugestões geradas a partir de três exemplos coerentes. Cria ou edita a regra e abre Pré-visualizar para conferir os movimentos elegíveis antes de aplicar; nada é alterado automaticamente. O histórico permite desfazer a aplicação quando os registos não foram entretanto alterados.','Movimentos e valores'],
  ['Onde ficam os comprovativos?','Ficam associados aos movimentos e guardados no espaço financeiro. Em Dados → Comprovativos, pesquisa, filtra e abre o detalhe. Abrir, guardar uma cópia ou exportar os ficheiros não altera saldos. PDFs conservam o formato original.','Comprovativos e Casa'],
  ['Como funciona a Despensa?','A lista reúne cada produto e mostra o stock total e por local. Podes abrir cada local para consultar os lotes. Consumir pede a quantidade a retirar. Repor abre uma entrada manual para um novo lote. Usa Compras para registar uma compra.','Casa','stock alimentos inventário'],
  ['Como guardar ícones nas contas?','Em Definições → Utilização e aparência → Ícones, associa uma imagem à conta, fornecedor ou beneficiário. PNG, JPEG e WebP até 2 MB são reduzidos para 96 × 96. A imagem fica no espaço e acompanha as cópias. Podes também escolher apenas iniciais.','Começar'],
  ['Onde ficam os dados e como atualizo a aplicação?','No Windows, a aplicação guarda os Espaços Financeiros em SQLite, no perfil do utilizador em %APPDATA%\\Financas Pessoais. Reinstalar a aplicação conserva esses dados. Em Definições → Backup e Atualização podes exportar uma cópia, restaurá-la e instalar um ficheiro .fpupdate em Atualizar aplicação. Na versão web, os dados ficam no navegador usado e convém exportar uma cópia antes de limpar o armazenamento.','Começar','sqlite pasta armazenamento reinstalar versão backup'],
  ['Como consultar alterações ou recuperar um registo apagado?','Em Movimentos, abre Histórico e recuperação. Confere o registo e o efeito da recuperação antes de confirmar. Recuperar um movimento pode voltar a alterar o saldo da conta.','Começar','histórico recuperar apagar'],
  ['Como entrar sem mostrar os valores?','No ecrã inicial, marca Entrar com os valores ocultos antes de entrar no espaço. O botão do olho permite mostrar ou ocultar os valores durante a sessão. Ocultar muda apenas a apresentação; não apaga nem cifra os dados.','Começar','login privacidade ocultar valores olho'],
  ['Como criar produtos e guardar preços de várias lojas?','Em Casa, usa Criar produto. Preenche a categoria e até três subcategorias, escolhe a unidade de stock e acrescenta linhas em Preços por supermercado. Cada linha guarda a loja, a quantidade total da embalagem e o preço. Podes escrever uma loja nova. A comparação é por unidade; para gramas e mililitros aparece por kg ou litro. Guardar preços não cria compras nem despesas.','Casa','produto supermercado embalagem oferta preço'],
  ['Onde escolho o destino de cada produto?','Na Despensa, seleciona o produto e abre Editar lote nas opções do lote. O campo Local de destino aceita Frigorífico, Congelador, Despensa ou um local personalizado. Na entrada manual de stock também escolhes o local. O local pertence ao lote, porque o mesmo produto pode estar em vários locais.','Casa','local destino frigorífico congelador despensa lote'],
  ['Que unidade de stock devo usar?','Escolhe uma unidade consistente por produto: kg/g, L/ml/cl, unidades ou uma das unidades de embalagem disponíveis. A quantidade da oferta é o conteúdo total nessa unidade. Um pack não equivale automaticamente a uma unidade. Depois de existir histórico, stock, listas ou compras, a mudança de unidade é protegida; cria outro produto se precisares de outra unidade.','Casa','unidades gramas mililitros packs quantidade'],
  ['As compras Casa alteram as minhas contas?','Concluir compras ou criar registos na Casa não altera automaticamente o saldo das tuas contas bancárias. Quando quiseres ligar uma compra a um pagamento, abre a compra em Casa → Compras e usa "Associar a despesa…" (sem novo débito) ou "Registar despesa na conta…". As ligações financeiras existentes continuam protegidas.','Casa','pagamento finanças ligação histórico compra'],
  ['Como interpretar as Análises da Casa?','Mostram compras menos reembolsos pela data de cada registo, orçamento, evolução de preços, consumo e desperdício. Consumir stock não cria outra despesa. O desperdício é valorizado quando existe custo conhecido; o stock inicial sem custo é indicado como não valorizado. Preços de lojas e embalagens diferentes devem ser comparados pela unidade.','Casa','análise orçamento desperdício preços'],
  ['Qual é a diferença entre A tratar e Qualidade dos dados?','Em Dados → A tratar encontras cada pendência com a respetiva origem, data e ação direta, podendo também adiar ou dispensar. Qualidade apresenta diagnósticos para conferir os registos. Consultar estas páginas não altera os dados. Os avisos adiados ou dispensados ficam acessíveis na lista de adiados e dispensados em A tratar.','Gerir dados','dados pendências diagnóstico qualidade adiados dispensados'],
  ['Como consultar e guardar um comprovativo?','Em Dados → Comprovativos, pesquisa ou usa os filtros e seleciona o ficheiro na lista. O detalhe permite abrir o original, guardar uma cópia, consultar o movimento e a entidade. Exportar seleção em ZIP exporta os ficheiros filtrados; não modifica saldos nem substitui uma cópia de segurança completa do espaço.','Gerir dados','comprovativo arquivo exportar zip seleção documento'],
  ['Como transferir dinheiro entre contas?','Em Movimentos, usa Transferir e indica origem, destino, valor e datas. Não registes uma despesa e uma receita separadas para a mesma transferência. Confere o estado das transferências pendentes na revisão do mês; não são rendimento nem despesa.','Movimentos e valores','transferência contas origem destino pendente'],
  ['Onde consulto contas, créditos, bens e investimentos?','Em Património → Inventário. Seleciona o tipo e o registo para consultar o detalhe, conferir valores, editar ou abrir o histórico. A Visão geral reúne os valores registados. Uma avaliação de um bem ou investimento não é um pagamento numa conta.','Património','inventário saldo bem investimento avaliação conferência'],
  ['Como registar e acompanhar um crédito?','Em Património → Inventário → Adicionar → Crédito. Confere o capital, a conta e os dados do crédito antes de guardar. Nos pagamentos, o capital reduz a dívida e os juros/encargos contam como despesa. Confere a decomposição no detalhe e em Ver cálculo, evitando registar novamente o mesmo pagamento.','Património','crédito empréstimo prestação capital juros'],
  ['Como importar e conferir um extrato CSV?','Usa Importar extrato CSV, escolhe o ficheiro e revê as colunas e o perfil de importação. Em Dados → Importações, confere os registos, categorias, contas e possíveis duplicados antes de confirmar. O ficheiro lido fica em revisão; não assumes que todas as linhas são novas. Confirma apenas as que correspondem aos movimentos pretendidos.','Gerir dados','extrato csv importação colunas duplicados'],
 ];
 questions.push(
  ['Como retirar importações pendentes sem mexer nos movimentos?', 'Em Dados → Importações, escolhe Retirar pendentes e confere as duas contagens antes de confirmar. Os registos preparados são descartados. As linhas de extrato por rever ficam como ignoradas. Os movimentos guardados e as associações existentes permanecem disponíveis.', 'Gerir dados', 'pendentes limpar extrato ignorar'],
  ['Como aprende o Equilíbrio as minhas categorias?', 'Em Dados → Regras, consulta as sugestões de despesas. O histórico pode gerar uma sugestão após três despesas concordantes da mesma descrição ou beneficiário, com a mesma categoria e subcategoria. As regras existentes e as classificações incompatíveis são tidas em conta. Podes pré-visualizar e aprovar a sugestão uma vez.', 'Gerir dados', 'regra beneficiário subcategoria automático'],
  ['O que significam os valores em falta?', 'Em Dados → Qualidade dos dados, Valores em falta refere-se a linhas importadas por rever que não têm um valor numérico válido. Seleciona o cartão para ver apenas essas ocorrências. Outros reúne os alertas sem um filtro próprio.', 'Gerir dados', 'qualidade alertas filtro outros'],
  ['Onde vejo datas, custos e documentos da habitação e dos veículos?', 'Em Casa, abre Habitação ou Veículos e seleciona o registo pretendido. Consulta os prazos, os documentos e o histórico de cada ficha. Confere na ficha se existe um movimento financeiro associado.', 'Casa', 'seguro inspeção manutenção habitação veículos'],
  ['Como consultar o diagnóstico técnico?', 'Abre Ajuda (?) → Atualizações e expande Diagnóstico técnico. Aí podes conferir a versão e o estado dos recursos carregados.', 'Atualizações', 'versão css diagnóstico']
 );
 const normalizeHelp=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt').replace(/\s+/g,' ').trim();
 const help=document.createElement('dialog');help.id='faqDialog';help.setAttribute('aria-labelledby','faqTitle');
 help.innerHTML='<div class="faq-head"><h2 id="faqTitle">'+icon('help')+'Ajuda e perguntas frequentes</h2><button type="button" class="secondary" aria-label="Fechar ajuda">×</button></div><div class="faq-shell"><aside class="faq-rail"><h3>Temas</h3><nav aria-label="Temas da ajuda"></nav></aside><section class="faq-main"><label class="faq-search"><span>Pesquisar ajuda</span><input type="search" placeholder="Pesquisa por cópia, restauro, movimentos, stock…"></label><div class="faq-split"><div class="faq-questions" aria-label="Perguntas"></div><article class="faq-answer" aria-live="polite"></article></div><p class="faq-empty" role="status" hidden>Não há perguntas com esta pesquisa. Tenta outras palavras.</p></section></div>';
 const topics=[['start','Primeiros passos','help'],['money','Movimentos e contas','account'],['home','Casa e catálogo','home'],['planning','Planeamento e revisão','calendar'],['data','Gestão de dados','database'],['backup','Cópias e recuperação','shield'],['updates','Atualizações','upload']];
 const entries=questions.map(([question,answer,category,keywords],id)=>({id,question,answer,category,topic:(category==='Atualizações'||/atualizar o programa/i.test(question))?'updates':category==='Começar'?'start':category==='Cópias e espaços'?'backup':category==='Planeamento e revisão'?'planning':category==='Gerir dados'||category==='Comprovativos e Casa'?'data':category==='Casa'?'home':'money',text:normalizeHelp([question,answer,category,keywords||''].join(' '))}));
 let helpTopic='start',helpSelected=null;
 const search=help.querySelector('input'),listHost=help.querySelector('.faq-questions'),answerHost=help.querySelector('.faq-answer');
 const faqActions={
  'Como começar a usar o programa?':['Abrir escolha de espaço',()=>{help.close();window.WelcomeUI?.open?.();}],
  'Como dividir uma compra?':['Abrir Movimentos',()=>{help.close();navigate('transactions');}],
  'Como importar e conferir um extrato CSV?':['Abrir Dados → Importações',()=>{help.close();navigate('dataHub');window.DataHub?.show?.('imports');}],
  'Como aplicar uma regra?':['Abrir Dados → Regras',()=>{help.close();navigate('dataHub');window.DataHub?.show?.('rules');}],
  'Objetivos, reservas e orçamentos somam-se?':['Abrir Planeamento → Planos',()=>{help.close();navigate('plansHub');}],
  'As compras Casa alteram as minhas contas?':['Abrir Lista de Compras',()=>{help.close();navigate('casaShopping');}],
  'Qual é a diferença entre A tratar e Qualidade dos dados?':['Abrir Dados → A tratar',()=>{help.close();navigate('dataHub');window.DataHub?.show?.('inbox');}],
  'O que inclui uma cópia de segurança?':['Abrir Backup e Atualização',()=>{help.close();DataHub.show('backup',true);}],
 };
 const technical = document.createElement('details');
 technical.className = 'faq-technical';
 technical.innerHTML = '<summary>Diagnóstico técnico</summary><div id="faqDesktopDiagnostics"></div>';
 if (window.financasDesktop?.isDesktop) help.querySelector('.faq-main').append(technical);
 technical.ontoggle = () => {
  if (technical.open) {
   window.FinancasDesktopIO?.prepareDiagnostics?.();
   technical.scrollIntoView({ block: 'nearest' });
  }
 };
 function renderHelp(){
  const terms=normalizeHelp(search.value).split(' ').filter(Boolean),visible=entries.filter(e=>(terms.length||e.topic===helpTopic)&&terms.every(t=>e.text.includes(t))),selected=visible.find(e=>e.id===helpSelected)||visible[0];helpSelected=selected?.id??null;
  const showUpdatesTools = Boolean(window.financasDesktop?.isDesktop) && (terms.length ? visible.some(e => e.topic === 'updates') : helpTopic === 'updates');
  technical.hidden = !showUpdatesTools;
  const nav=help.querySelector('.faq-rail nav');nav.replaceChildren();for(const [id,label,glyph]of topics){const count=entries.filter(e=>e.topic===id&&(!terms.length||terms.every(t=>e.text.includes(t)))).length;const b=document.createElement('button'),name=document.createElement('span'),badge=document.createElement('span');b.type='button';b.innerHTML=icon(glyph);name.textContent=label;badge.className='faq-topic-count';badge.textContent=String(count);b.append(name,badge);b.dataset.helpTopic=id;b.setAttribute('aria-current',!terms.length&&helpTopic===id?'page':'false');b.onclick=()=>{helpTopic=id;helpSelected=null;search.value='';renderHelp();};nav.append(b);}
  listHost.replaceChildren();for(const entry of visible){const b=document.createElement('button');b.type='button';b.className='faq-question';b.dataset.helpQuestion=String(entry.id);b.textContent=entry.question;b.setAttribute('aria-pressed',String(entry.id===helpSelected));b.onclick=()=>{helpSelected=entry.id;renderHelp();listHost.querySelector('[data-help-question="'+entry.id+'"]')?.focus();};b.onkeydown=e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const at=visible.indexOf(entry),next=e.key==='Home'?0:e.key==='End'?visible.length-1:Math.max(0,Math.min(visible.length-1,at+(e.key==='ArrowDown'?1:-1)));helpSelected=visible[next].id;renderHelp();listHost.querySelector('[data-help-question="'+helpSelected+'"]')?.focus();};listHost.append(b);}
  answerHost.replaceChildren();help.querySelector('.faq-empty').hidden=visible.length>0;answerHost.hidden=!selected;if(!selected)return;
  const category=document.createElement('p'),title=document.createElement('h3'),answer=document.createElement('p');category.className='settings-overline';category.textContent=topics.find(([id])=>id===selected.topic)[1];title.textContent=selected.question;answer.textContent=selected.answer;answerHost.append(category,title,answer);
  if(selected.question==='Como usar o programa em dois PCs?'){
   answer.textContent='Guarda uma cópia no primeiro computador e restaura-a no espaço pretendido no segundo.';const steps=document.createElement('ol');steps.className='faq-steps';for(const text of ['Em Definições → Backup e Atualização, guarda uma cópia no PC com os dados mais recentes.','Transfere o ficheiro para o outro PC e abre o espaço financeiro que queres substituir.','Escolhe o espaço de origem da cópia, confere a pré-visualização e confirma Substituir o espaço atual.']){const li=document.createElement('li');li.textContent=text;steps.append(li);}const note=document.createElement('p');note.className='faq-note';note.textContent='Todos os dados desse espaço são substituídos; o seu nome e os outros espaços mantêm-se. A cópia não funde alterações feitas em paralelo nos dois PCs. Confere as contas e os saldos depois do restauro.';answerHost.append(steps,note);
  }
  const direct=faqActions[selected.question];
  if(direct){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent=direct[0];b.onclick=direct[1];answerHost.append(b);}
  else if(['backup','updates'].includes(selected.topic)){const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Abrir Backup e Atualização';b.onclick=()=>{help.close();DataHub.show(selected.topic==='updates'?'update':'backup',true);};answerHost.append(b);}
 }
 document.body.append(help);help.querySelector('[aria-label="Fechar ajuda"]').onclick=()=>help.close();search.oninput=()=>{helpSelected=null;renderHelp();};renderHelp();
 function collectHelp(root=document){
  // A FAQ usa apenas conteúdo editorial: nunca acumula nomes/valores de um espaço.
  for(const node of root.querySelectorAll('.context-help,.desk-guidance,#plansHubOverview>p,#providerIconSettings>p,.transaction-split-workbench-head>div>p:not(.eyebrow),#modal.transaction-editor .optional-fields>p'))node.remove();
 }
 const openHelp=()=>{window.FinancasDesktopIO?.prepareDiagnostics?.();if(!help.open)help.showModal();renderHelp();help.querySelector('input').focus();};
 const list=document.querySelector('#settings .help-list');
 if(list){const panel=list.closest('article');panel.replaceChildren();const h=document.createElement('h2');h.textContent='Ajuda';const b=document.createElement('button');b.type='button';b.className='secondary';b.innerHTML=icon('help')+' Perguntas frequentes';b.onclick=openHelp;panel.append(h,b);}
 const top=document.createElement('button');top.id='faqButton';top.type='button';top.className='secondary';top.innerHTML=icon('help');top.title='Ajuda e perguntas frequentes';top.setAttribute('aria-label',top.title);top.onclick=openHelp;document.querySelector('.top-context-controls').append(top);
 function refresh(){
  const $=s=>document.querySelector(s);
  decorate($('#addTransaction2'),'plus');decorate($('#addTransfer2'),'transfer');decorate($('#movementHistoryManagerButton'),'history');
  for(const b of document.querySelectorAll('#transactions .movement-create-actions button'))decorate(b,b.id==='addTransaction2'?'plus':b.id==='addTransfer2'?'transfer':'history');
  for(const b of document.querySelectorAll('#transactions .area-tabs button'))decorate(b,b.textContent.includes('Comprovativos')?'document':'transfer');
  for(const b of document.querySelectorAll('[data-tx-type-tab]'))decorate(b,b.dataset.txTypeTab);
  for(const node of document.querySelectorAll('[data-page-icon]'))if(!node.firstElementChild)node.innerHTML=icon(node.dataset.pageIcon);
  // Apenas instruções estáticas: estados, diagnósticos, erros e confirmações mantêm-se visíveis.
  collectHelp();
 }
 UILifecycle.register('interface',{beforeRender:()=>{beginRender();return endRender;},afterRender:refresh},30);
 window.InterfaceUI=Object.freeze({icon,refresh,collectHelp,openHelp,beginRender,endRender,cacheStats:()=>({...cacheCounts,active:!!modelCache})});refresh();
})();
