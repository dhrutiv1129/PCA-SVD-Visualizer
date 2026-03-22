/**
 * app.js — application shell.
 *
 * Handles:
 *   - Tab switching (data-tab attribute routing)
 *   - Lazy-initialising each panel on first visit
 *   - Keyboard shortcut: 1/2/3 to switch tabs
 */

const App = (() => {
  const panels = {
    pca:      { init: () => PCAPanel.init(),      ready: false },
    svd:      { init: () => SVDPanel.init(),      ready: false },
    variance: { init: () => VariancePanel.init(), ready: false }
  };

  let activeTab = 'pca';

  function switchTo(tabKey) {
    if (tabKey === activeTab && panels[tabKey].ready) return;

    // Update tab buttons
    document.querySelectorAll('.tab[data-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabKey);
    });

    // Update panels
    document.querySelectorAll('.panel[id^="panel-"]').forEach(panel => {
      panel.classList.remove('active');
    });
    const target = document.getElementById(`panel-${tabKey}`);
    if (target) target.classList.add('active');

    // Lazy init
    if (!panels[tabKey].ready) {
      panels[tabKey].init();
      panels[tabKey].ready = true;
    }

    activeTab = tabKey;
  }

  function init() {
    // Tab click handlers
    document.querySelectorAll('.tab[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTo(btn.dataset.tab));
    });

    // Keyboard shortcuts: 1, 2, 3
    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const map = { '1': 'pca', '2': 'svd', '3': 'variance' };
      if (map[e.key]) switchTo(map[e.key]);
    });

    // Boot the first panel
    switchTo('pca');
  }

  return { init };
})();

// Entry point — wait for DOM
document.addEventListener('DOMContentLoaded', () => App.init());
