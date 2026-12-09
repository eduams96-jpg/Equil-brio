'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, browserLaunchOptions } = require('./_browser.cjs');

(async () => {
  const out = path.resolve(__dirname, '../validacao/startup-navigation-03963');
  const server = require('../serve.cjs').createServer();
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.evaluate(() => {
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      data = demoData();
      F.migrateLedgerCore(data);
      render();
      navigate('dashboard');
    });

    const summary = page.locator('.top-primary-nav [data-area="Resumo"]');
    const submenu = page.locator('#topSummaryPages');
    const reviewGroup = submenu.getByRole('group', { name: 'Revisão e análise' });
    const review = page.locator('#weeklyHub');
    const tabs = page.locator('.area-tabs');
    assert.equal(await submenu.isVisible(), false);
    await summary.hover();
    assert.equal(await summary.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await submenu.getByRole('button').allTextContents(), [
      'Resumo', 'Resumo e conferência', 'Comparações e fecho', 'Relatórios',
    ]);
    assert.deepEqual(await reviewGroup.getByRole('button').allTextContents(), ['Resumo e conferência', 'Comparações e fecho']);
    await reviewGroup.getByRole('button', { name: 'Resumo e conferência' }).hover();
    assert.equal(await submenu.isVisible(), true);
    await page.locator('.top-brand').hover();
    await submenu.waitFor({ state: 'hidden' });
    await summary.hover();
    await page.keyboard.press('Escape');
    assert.equal(await submenu.isVisible(), false);
    await page.locator('.top-brand').hover();
    await summary.hover();
    await submenu.getByRole('button', { name: 'Relatórios' }).click();
    assert.equal(await page.locator('#reports').isVisible(), true);
    assert.equal(await submenu.isVisible(), false);
    assert.equal(await tabs.isVisible(), false);

    await page.locator('.top-brand').hover();
    await summary.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    assert.equal(await submenu.getByRole('button', { name: 'Resumo', exact: true }).evaluate(button => button === document.activeElement), true);
    await page.keyboard.press('Escape');
    assert.equal(await submenu.isVisible(), false);
    assert.equal(await summary.evaluate(button => button === document.activeElement), true);
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await review.isVisible(), true);
    assert.equal(await review.getAttribute('data-review-topic'), 'comparison');
    assert.equal(await submenu.isVisible(), false);
    assert.equal(await tabs.isVisible(), false);
    assert.equal(await submenu.locator('[aria-current="page"]').textContent(), 'Comparações e fecho');
    assert.equal(await summary.getAttribute('aria-current'), null);
    assert.equal(await review.getByRole('heading', { name: 'Comparações e fecho' }).evaluate(heading => heading === document.activeElement), true);
    await page.evaluate(() => render());
    assert.equal(await review.getAttribute('data-review-topic'), 'comparison');
    assert.equal(await submenu.locator('[aria-current="page"]').textContent(), 'Comparações e fecho');
    await summary.hover();
    await submenu.screenshot({ path: path.join(out, 'resumo-menu.png') });
    await reviewGroup.getByRole('button', { name: 'Resumo e conferência' }).click();
    assert.equal(await review.getAttribute('data-review-topic'), 'overview');
    assert.equal(await submenu.locator('[aria-current="page"]').textContent(), 'Resumo e conferência');

    const menuCases = [
      ['Resumo', '#topSummaryPages', 'Relatórios', '#reports'],
      ['Planeamento', '#topPlanningPages', 'Planos e decisões', '#plansHub'],
      ['Património', '#topWealthPages', 'Inventário', '#wealthMoneyHub'],
      ['Casa', '#topHousePages', 'Despensa', '#casaStock'],
      ['Dados', '#topDataPages', 'Comprovativos', '#documentsHub'],
    ];
    for (const width of [910, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [area, panelSelector, label, destination] of menuCases) {
        const trigger = page.locator('.top-primary-nav [data-area="' + area + '"]');
        await trigger.hover();
        const panel = page.locator(panelSelector);
        const item = panel.getByRole('button', { name: label, exact: true });
        await item.waitFor({ state: 'visible' });
        assert.equal(await item.evaluate(button => {
          const bounds = button.getBoundingClientRect();
          const target = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
          return button.contains(target);
        }), true, width + ' ' + area + ' recebe o clique');
        await item.click();
        assert.equal(await page.locator(destination).isVisible(), true);
        assert.equal(await panel.isVisible(), false);
      }
    }
    await page.locator('.top-primary-nav [data-area="Movimentos"]').click();
    assert.equal(await page.locator('#transactions').isVisible(), true);
    await page.evaluate(() => navigate('documentsHub'));
    assert.equal(await page.getByRole('heading', { name: 'Comprovativos', exact: true }).count(), 1);

    await page.setViewportSize({ width: 1440, height: 900 });
    const house = page.locator('.top-primary-nav [data-area="Casa"]');
    const houseMenu = page.locator('#topHousePages');
    const houseSections = [
      ['Compras e stock', [['Visão geral', 'casaHome'], ['Lista de compras', 'casaShopping'], ['Despensa', 'casaStock'], ['Análises', 'casaAnalytics'], ['Consumos', 'casaConsumos']]],
      ['Gerir catálogo', [['Produtos', 'casaProducts'], ['Lojas', 'casaStores'], ['Preços', 'casaPrices']]],
      ['Refeições', [['Plano de refeições', 'casaMeals'], ['Receitas', 'casaRecipes']]],
      ['Equipamentos', [['Equipamentos e manutenção', 'casaEquipment'], ['Veículos', 'casaVehicles'], ['Habitação', 'casaHousing']]],
      ['Prendas', [['Planear e histórico', 'casaGifts']]],
    ];
    for (const [heading, destinations] of houseSections) {
      const group = houseMenu.getByRole('group', { name: heading, exact: true });
      for (const [label, target] of destinations) {
        await house.hover();
        const link = group.getByRole('button', { name: label, exact: true });
        await link.click();
        assert.equal(await page.locator('#' + target).isVisible(), true, target);
        assert.equal(await page.locator('#mainContent > header').isVisible(), false, target + ' legacy header');
        assert.equal(await houseMenu.locator('[data-top-destination="' + target + '"]').getAttribute('aria-current'), 'page', target);
      }
    }
    await house.hover();
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.body.dataset.theme = theme; }, theme);
      assert.equal(await houseMenu.getByRole('group').count(), 5);
      await houseMenu.screenshot({ path: path.join(out, 'casa-menu-' + theme + '.png') });
    }
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.body.dataset.theme = 'light'; });

    const states = [];
    for (const width of [390, 910, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const destination of ['dashboard', 'weeklyHub', 'insights', 'reports', 'planner', 'plansHub', 'decisionsHub']) {
        await page.evaluate(async destination => {
          navigate(destination);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          window.scrollTo({ top: 0, behavior: 'instant' });
        }, destination);
        const state = await page.evaluate(() => {
          const active = document.querySelector('.area-tabs:not([hidden]) button.active');
          const style = active && getComputedStyle(active);
          const controls = [...document.querySelectorAll('.topbar-tools button,.topbar-tools select,.topbar-tools summary')]
            .filter(element => element.getClientRects().length);
          return {
            view,
            currentSummaryPage: document.querySelector('#topSummaryPages [aria-current="page"]')?.textContent,
            tabsHidden: document.querySelector('.area-tabs').hidden,
            style: style && { height: active.getBoundingClientRect().height, font: style.fontSize, weight: style.fontWeight, radius: style.borderRadius, padding: style.padding, border: style.borderWidth, background: style.backgroundColor },
            overflow: document.documentElement.scrollWidth > innerWidth + 2,
            controls: controls.map(element => {
              const bounds = element.getBoundingClientRect();
              return { name: element.getAttribute('aria-label') || element.textContent.trim(), height: bounds.height, left: bounds.left, right: bounds.right };
            }),
          };
        });
        const expectedSummaryPage = { dashboard: 'Resumo', weeklyHub: 'Resumo e conferência', insights: 'Comparações e fecho', reports: 'Relatórios' }[destination];
        assert.equal(state.tabsHidden, true, destination + ' tabs');
        assert.equal(state.currentSummaryPage, expectedSummaryPage, destination + ' current summary page');
        assert.equal(state.overflow, false, destination + ' overflow ' + width);
        for (const control of state.controls) {
          assert.equal(control.height, 36, control.name + ' height');
          assert.ok(control.left >= -1 && control.right <= width + 1, control.name + ' bounds');
        }
        states.push({ width, ...state });
        await page.screenshot({ path: path.join(out, destination + '-' + width + '.png'), fullPage: true });
      }
    }

    const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    touch.on('pageerror', error => errors.push(error.message));
    await touch.goto(url);
    await touch.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); navigate('dashboard'); });
    const mobileNavigation = touch.locator('#topNavigationToggle');
    const mobileSummary = touch.locator('.top-primary-nav [data-area="Resumo"]');
    const mobileSubmenu = touch.locator('#topSummaryPages');
    assert.equal(await touch.locator('#topSearchSlot').isVisible(), false);
    assert.equal(await touch.locator('#topNoticesBtn').isVisible(), true);
    await mobileNavigation.tap();
    assert.equal(await touch.locator('#topSearchSlot').isVisible(), true);
    await mobileSummary.tap();
    assert.equal(await mobileNavigation.getAttribute('aria-expanded'), 'true');
    assert.equal(await mobileSummary.getAttribute('aria-expanded'), 'true');
    const bounds = await mobileSubmenu.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390);
    const nextPrimary = await touch.locator('.top-primary-nav [data-area="Movimentos"]').boundingBox();
    assert.ok(bounds.y + bounds.height <= nextPrimary.y);
    await touch.screenshot({ path: path.join(out, 'submenu-touch.png') });
    await mobileSubmenu.getByRole('button', { name: 'Relatórios' }).tap();
    assert.equal(await touch.locator('#reports').isVisible(), true);
    assert.equal(await mobileNavigation.getAttribute('aria-expanded'), 'false');
    assert.equal(await mobileSummary.getAttribute('aria-expanded'), 'false');
    await mobileNavigation.tap();
    await mobileSummary.tap();
    await mobileSubmenu.getByRole('group', { name: 'Revisão e análise' }).getByRole('button', { name: 'Comparações e fecho' }).tap();
    assert.equal(await touch.locator('#weeklyHub').getAttribute('data-review-topic'), 'comparison');
    assert.equal(await mobileNavigation.getAttribute('aria-expanded'), 'false');
    await mobileNavigation.tap();
    await touch.locator('.top-primary-nav [data-area="Casa"]').tap();
    const mobileHouse = touch.locator('#topHousePages');
    const mobileHouseBounds = await mobileHouse.boundingBox();
    assert.ok(mobileHouseBounds.x >= 0 && mobileHouseBounds.x + mobileHouseBounds.width <= 390);
    await touch.screenshot({ path: path.join(out, 'casa-menu-touch.png') });
    await mobileHouse.getByRole('group', { name: 'Prendas' }).getByRole('button', { name: 'Planear e histórico' }).tap();
    assert.equal(await touch.locator('#casaGifts').isVisible(), true);
    await touch.close();

    const ledgerCounts = () => ({ accounts: data.accounts.length, transactions: data.transactions.length, balance: data.accounts.reduce((sum, account) => sum + account.balance, 0) });
    const mainCounts = await page.evaluate(ledgerCounts);
    await page.locator('.welcome-launcher').click();
    await page.locator('#welcomeCreate').click();
    await page.locator('#modalForm input[name=name]').fill('Família de teste');
    await page.locator('#modalForm button[type=submit]').click();
    await page.waitForFunction(() => LifeUI.spaces().length === 2 && LifeUI.activeSpace().name === 'Família de teste');
    assert.equal(await page.evaluate(() => data.transactions.length), 0);
    await page.locator('.welcome-launcher').click();
    assert.equal(await page.locator('.welcome-space').count(), 2);
    await page.locator('.welcome-space input[value=main]').check();
    await page.locator('#welcomeContinue').click();
    assert.equal(await page.evaluate(() => LifeUI.activeSpace().id), 'main');
    assert.deepEqual(await page.evaluate(ledgerCounts), mainCounts);
    await page.locator('.welcome-launcher').click();
    assert.equal(await page.locator('#welcomeClose').count(), 0);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#welcomeDialog').evaluate(dialog => dialog.open), false);
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, 'navigation.json'), JSON.stringify({ passed: true, summaryMenu: true, headerControls: true, spaceCreationSelectionReopen: true, states, errors }, null, 2));
    console.log('Navegação: submenus por rato, teclado e toque, 28 estados sem transbordo e seleção de espaços: OK.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
