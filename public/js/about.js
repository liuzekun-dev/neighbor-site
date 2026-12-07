/* ==========================================================
   关于我们
   - 荣誉 / 媒体 tab 切换
   - 证书灯箱
   - 时间轴进度
   - 锚点高亮
   ========================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- Tab 切换 ---------------- */
  const tabs = Array.from(document.querySelectorAll('[data-honor-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-honor-panel]'));

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.honorTab;
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      panels.forEach((p) => {
        p.hidden = p.dataset.honorPanel !== key;
      });
    });
  });

  /* ---------------- 证书灯箱 ---------------- */
  document.querySelectorAll('[data-lightbox]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.openLightbox(btn.dataset.lightbox, btn.dataset.caption || '');
    });
  });

  /* ---------------- 时间轴进度 ---------------- */
  const tl = document.querySelector('.timeline');
  const progress = document.querySelector('[data-timeline-progress]');

  if (tl && progress && !reduceMotion) {
    function updateTimeline() {
      const rect = tl.getBoundingClientRect();
      const vh = window.innerHeight;
      // 视口中心线的位置映射到时间轴的高度
      const trigger = vh * 0.62;
      const ratio = Math.max(0, Math.min(1, (trigger - rect.top) / rect.height));
      progress.style.height = `${ratio * 100}%`;
    }
    let tTicking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (!tTicking) {
          tTicking = true;
          requestAnimationFrame(() => {
            updateTimeline();
            tTicking = false;
          });
        }
      },
      { passive: true }
    );
    window.addEventListener('resize', updateTimeline);
    updateTimeline();
  } else if (progress) {
    progress.style.height = '100%';
  }

  /* ---------------- 锚点 ---------------- */
  if (window.initAnchors) window.initAnchors();
})();
