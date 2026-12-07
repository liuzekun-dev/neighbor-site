/* ==========================================================
   新闻资讯
   - 详情页正文图片可点击放大
   - 列表页无额外逻辑
   ========================================================== */
(function () {
  'use strict';

  // 正文图片灯箱
  document.querySelectorAll('.article-content img').forEach((img) => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', () => {
      window.openLightbox(img.getAttribute('src'), img.getAttribute('alt') || '');
    });
  });
})();
