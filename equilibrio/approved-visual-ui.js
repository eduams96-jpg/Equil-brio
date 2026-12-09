/* Estrutura dos visuais aprovados; os editores e os cálculos mantêm os seus donos. */
(() => {
  'use strict';
  const topbar = document.getElementById('appTopbar'), nav = topbar.querySelector('.top-primary-nav');
  const tools = topbar.querySelector('.topbar-tools'), context = tools.querySelector('.top-context-controls');
  const privacy = document.getElementById('privacyToggle');
  context.insertBefore(privacy, context.querySelector('.top-settings-button'));
  tools.prepend(document.getElementById('topSearchSlot'));
  const menu = document.createElement('button'); menu.type = 'button'; menu.id = 'topNavigationToggle';
  menu.className = 'secondary'; menu.textContent = '☰'; menu.setAttribute('aria-label', 'Abrir navegação');
  nav.id = 'topPrimaryNavigation';
  context.id = 'topContextControls';
  menu.setAttribute('aria-controls', `${nav.id} topSearchSlot ${context.id}`);
  menu.setAttribute('aria-expanded', 'false');
  topbar.querySelector('.top-brand').after(menu);
  const setNavigationOpen = open => {
    topbar.classList.toggle('navigation-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Fechar navegação' : 'Abrir navegação');
  };
  menu.onclick = () => setNavigationOpen(!topbar.classList.contains('navigation-open'));
  topbar.addEventListener('click', event => {
    const destination = event.target.closest('.top-primary-nav button, .top-brand, #topNoticesBtn, .top-settings-button, [data-action="global-result"]');
    if (!destination || destination.matches('button[aria-controls][aria-expanded]')) return;
    if (!topbar.classList.contains('navigation-open')) return;
    const returnFocus = nav.contains(document.activeElement) || tools.contains(document.activeElement);
    setNavigationOpen(false);
    if (returnFocus) menu.focus({ preventScroll: true });
  });
  topbar.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !topbar.classList.contains('navigation-open')) return;
    setNavigationOpen(false);
    menu.focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', event => {
    if (!topbar.contains(event.target) && topbar.classList.contains('navigation-open')) setNavigationOpen(false);
  });
  matchMedia('(max-width: 700px)').addEventListener('change', () => setNavigationOpen(false));
  const planner = document.getElementById('planner');
  const head=planner.querySelector('.planner-agenda-head'),actions=document.createElement('div');actions.className='agenda-primary-actions';head.append(actions);
  actions.append(document.getElementById('addTransaction3'));
  const recurring=planner.querySelector('.planner-recurring-actions');
  if(recurring){
    const menu=document.createElement('details');menu.className='agenda-create-menu';
    menu.innerHTML='<summary><span data-page-icon="recurring"></span>Recorrências</summary><div></div>';
    menu.lastElementChild.append(...recurring.children);actions.append(menu);recurring.remove();
    menu.addEventListener('click',event=>{if(event.target.closest('button'))menu.open=false;});
  }
  planner.querySelector('.planner-insights-card')?.remove();
  const tabs = document.querySelector('.area-tabs'), original = document.createComment('Separadores das outras áreas');
  tabs.before(original);
  function placeTabs() {
    if(view==='transactions'){
      document.querySelector('#transactions .movements-hero-actions').prepend(tabs);
      tabs.hidden=false;
    }else original.after(tabs);
    window.InterfaceUI?.refresh();
  }
  const priorNavigation = PremiumUI.navigation;
  PremiumUI.navigation = v => { priorNavigation(v); placeTabs(); };
  placeTabs();
})();
