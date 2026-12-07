/* ==========================================================
   社会责任：图片灯箱 + 锚点高亮
   ========================================================== */
(function () {
  'use strict';

  /* ---------------- 创文创卫图片灯箱 ---------------- */
  document.querySelectorAll('[data-lightbox-src]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.openLightbox(btn.dataset.lightboxSrc, '');
    });
  });

  /* ---------------- 锚点 ---------------- */
  if (window.initAnchors) window.initAnchors();
})();
