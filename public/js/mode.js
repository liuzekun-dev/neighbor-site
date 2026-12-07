/* ==========================================================
   企业模式：六化 Tab 切换 + 锚点
   ========================================================== */
(function () {
  'use strict';

  /* ---------------- 六化 Tab ---------------- */
  const tabs = Array.from(document.querySelectorAll('[data-six-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-six-panel]'));

  function activate(key) {
    tabs.forEach((t) => {
      const on = t.dataset.sixTab === key;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    panels.forEach((p) => {
      p.classList.toggle('is-active', p.dataset.sixPanel === key);
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activate(tab.dataset.sixTab));
    // 键盘左右切换
    tab.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(tab);
      if (e.key === 'ArrowRight' && tabs[i + 1]) {
        tabs[i + 1].focus();
        activate(tabs[i + 1].dataset.sixTab);
      } else if (e.key === 'ArrowLeft' && tabs[i - 1]) {
        tabs[i - 1].focus();
        activate(tabs[i - 1].dataset.sixTab);
      }
    });
  });

  // 支持 #lhjs 进来时定位；点击其他锚点不影响
  if (tabs.length) activate(tabs[0].dataset.sixTab);

  /* ---------------- 锚点高亮 ---------------- */
  if (window.initAnchors) window.initAnchors();

  /* ---------------- 面板高度自适应 ---------------- */
  function syncHeight() {
    const wrapper = document.querySelector('.six-panels');
    const active = document.querySelector('.six-panel.is-active');
    if (!wrapper || !active) return;
    wrapper.style.minHeight = `${active.offsetHeight}px`;
  }
  window.addEventListener('resize', syncHeight);
  tabs.forEach((t) => t.addEventListener('click', () => setTimeout(syncHeight, 60)));
  setTimeout(syncHeight, 100);
  window.addEventListener('load', syncHeight);
})();
