/* ==========================================================
   首页交互
   ========================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- Hero 轮播 ---------------- */
  const hero = document.querySelector('[data-hero]');
  if (hero) {
    const slides = Array.from(hero.querySelectorAll('[data-slide]'));
    const dotsWrap = hero.querySelector('[data-hero-dots]');
    let current = Math.max(0, slides.findIndex((s) => s.classList.contains('is-active')));
    let timer = null;
    let paused = false;

    // 生成索引点
    if (dotsWrap) {
      slides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.className = 'hero__dot' + (i === current ? ' is-active' : '');
        dot.setAttribute('aria-label', `切换到第 ${i + 1} 张`);
        dot.addEventListener('click', () => {
          goTo(i);
          restart();
        });
        dotsWrap.appendChild(dot);
      });
    }

    const dotEls = dotsWrap ? Array.from(dotsWrap.children) : [];

    function goTo(idx) {
      if (idx === current || !slides[idx]) return;
      slides[current].classList.remove('is-active');
      slides[idx].classList.add('is-active');
      if (dotEls[current]) dotEls[current].classList.remove('is-active');
      if (dotEls[idx]) dotEls[idx].classList.add('is-active');
      current = idx;
    }

    function next() {
      goTo((current + 1) % slides.length);
    }

    function start() {
      if (reduceMotion || slides.length < 2) return;
      timer = setInterval(() => {
        if (!paused && !document.hidden) next();
      }, 6500);
    }

    function restart() {
      clearInterval(timer);
      start();
    }

    hero.addEventListener('mouseenter', () => (paused = true));
    hero.addEventListener('mouseleave', () => (paused = false));

    // 键盘左右切换
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' && !document.body.classList.contains('menu-open')) {
        goTo((current + 1) % slides.length);
        restart();
      } else if (e.key === 'ArrowLeft' && !document.body.classList.contains('menu-open')) {
        goTo((current - 1 + slides.length) % slides.length);
        restart();
      }
    });

    // 触摸滑动
    let touchStartX = 0;
    hero.addEventListener(
      'touchstart',
      (e) => (touchStartX = e.changedTouches[0].clientX),
      { passive: true }
    );
    hero.addEventListener(
      'touchend',
      (e) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 60) {
          goTo(dx < 0 ? (current + 1) % slides.length : (current - 1 + slides.length) % slides.length);
          restart();
        }
      },
      { passive: true }
    );

    // 初始激活 + 启动
    slides.forEach((s, i) => s.classList.toggle('is-active', i === current));
    start();
  }

  /* ---------------- 业务轨道 ---------------- */
  if (window.initRail) {
    window.initRail({
      trackSel: '[data-biz-track]',
      prevSel: '[data-biz-prev]',
      nextSel: '[data-biz-next]',
      progressSel: '[data-biz-progress]',
    });

    window.initRail({
      trackSel: '[data-proj-track]',
      prevSel: '[data-proj-prev]',
      nextSel: '[data-proj-next]',
    });
  }
})();
