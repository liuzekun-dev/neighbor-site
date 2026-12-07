/* ==========================================================
   公共交互脚本
   - 头部滚动状态 / 自动隐藏
   - 移动端抽屉
   - 滚动显现动画
   - 回到顶部
   - 数字滚动计数
   - 通用横向滑动轨道（拖拽 / 按钮）
   ========================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 头部 ---------------- */
  const header = document.getElementById('siteHeader');
  let lastY = window.scrollY;
  let ticking = false;

  function updateHeader() {
    if (!header) return;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 20);

    // 向下滚动且远离顶部时隐藏
    if (y > 320 && y > lastY + 6) {
      header.classList.add('is-hidden');
    } else if (y < lastY - 6 || y < 120) {
      header.classList.remove('is-hidden');
    }
    lastY = y;
    ticking = false;
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateHeader);
      }
      toggleToTop();
    },
    { passive: true }
  );
  updateHeader();

  /* ---------------- 移动端抽屉 ---------------- */
  const burger = document.getElementById('burger');
  const drawer = document.getElementById('drawer');

  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    if (burger) burger.setAttribute('aria-expanded', String(open));
    if (drawer) drawer.setAttribute('aria-hidden', String(!open));
  }

  if (burger) {
    burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  }

  if (drawer) {
    drawer.querySelectorAll('[data-drawer-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const group = btn.parentElement;
        const open = !group.classList.contains('is-open');
        group.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
    });

    // 点击链接后关闭
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setMenu(false);
      closeLightbox();
    }
  });

  // 断点切换时关闭抽屉
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1024) setMenu(false);
  });

  /* ---------------- 回到顶部 ---------------- */
  const toTop = document.getElementById('toTop');
  function toggleToTop() {
    if (!toTop) return;
    toTop.classList.toggle('is-visible', window.scrollY > 640);
  }
  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }
  toggleToTop();

  /* ---------------- 滚动显现 ---------------- */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const siblings = Array.from(el.parentElement ? el.parentElement.children : []);
          const idx = siblings.filter((s) => s.hasAttribute('data-reveal')).indexOf(el);
          el.style.transitionDelay = `${Math.min(idx, 6) * 90}ms`;
          el.classList.add('is-in');
          io.unobserve(el);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------------- 数字滚动 ---------------- */
  /** 按数据类型格式化：>=10000 且标记 wan 时显示为"1万" */
  function formatCount(value, el) {
    if (el.dataset.format === 'wan' && value >= 10000) {
      const w = value / 10000;
      return `${Number.isInteger(w) ? w : w.toFixed(1)}万`;
    }
    return value.toLocaleString('zh-CN');
  }

  function animateCount(el) {
    const target = parseFloat(el.dataset.count || '0');
    if (!Number.isFinite(target)) return;

    if (reduceMotion) {
      el.textContent = formatCount(target, el);
      return;
    }

    const duration = 1600;
    const start = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const val = Math.round(target * eased);
      el.textContent = formatCount(val, el);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  const countEls = Array.from(document.querySelectorAll('[data-count]'));
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const co = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            co.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.4 }
    );
    countEls.forEach((el) => co.observe(el));
  } else {
    countEls.forEach((el) => {
      el.textContent = formatCount(Number(el.dataset.count || 0), el);
    });
  }

  /* ---------------- 横向滑动轨道 ---------------- */
  /**
   * 让一个 track/rail 支持：拖拽、触摸、按钮翻页、进度显示
   */
  window.initRail = function initRail({ trackSel, prevSel, nextSel, progressSel }) {
    const track = document.querySelector(trackSel);
    if (!track) return null;

    const prevBtn = prevSel ? document.querySelector(prevSel) : null;
    const nextBtn = nextSel ? document.querySelector(nextSel) : null;
    const progressEl = progressSel ? document.querySelector(progressSel) : null;

    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let moved = false;

    function update() {
      const maxScroll = track.scrollWidth - track.clientWidth;
      const ratio = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;

      if (prevBtn) prevBtn.disabled = track.scrollLeft <= 4;
      if (nextBtn) nextBtn.disabled = maxScroll > 0 && track.scrollLeft >= maxScroll - 4;

      if (progressEl) {
        const vis = track.clientWidth / track.scrollWidth;
        progressEl.style.width = `${Math.max(0.08, vis) * 100}%`;
        progressEl.style.transform = `translateX(${(ratio * (1 - vis)) / Math.max(0.08, vis) * 100}%)`;
      }
    }

    function page(dir) {
      const card = track.querySelector('.biz-card, .project-card, figure');
      const step = card ? card.getBoundingClientRect().width + 24 : track.clientWidth * 0.8;
      track.scrollBy({ left: dir * step, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    if (prevBtn) prevBtn.addEventListener('click', () => page(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => page(1));

    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    window.addEventListener('resize', update);

    // 拖拽
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // 触摸交给原生滚动
      isDown = true;
      moved = false;
      startX = e.clientX;
      startScroll = track.scrollLeft;
      track.classList.add('is-dragging');
      track.setPointerCapture(e.pointerId);
    });

    track.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      track.scrollLeft = startScroll - dx;
    });

    const endDrag = (e) => {
      if (!isDown) return;
      isDown = false;
      track.classList.remove('is-dragging');
      try {
        track.releasePointerCapture(e.pointerId);
      } catch (_) {}
    };

    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('pointerleave', endDrag);

    // 拖拽后阻止误触点击
    track.addEventListener(
      'click',
      (e) => {
        if (moved) {
          e.preventDefault();
          e.stopPropagation();
          moved = false;
        }
      },
      true
    );

    setTimeout(update, 60);
    window.addEventListener('load', update);
    return { update, page };
  };

  /* ---------------- 图片灯箱 ---------------- */
  let lightboxEl = null;

  window.openLightbox = function openLightbox(src, caption) {
    closeLightbox();
    lightboxEl = document.createElement('div');
    lightboxEl.className = 'lightbox';
    lightboxEl.innerHTML = `
      <div class="lightbox__backdrop"></div>
      <button class="lightbox__close" aria-label="关闭">×</button>
      <figure class="lightbox__figure">
        <img src="${src}" alt="${caption || ''}">
        ${caption ? `<figcaption>${caption}</figcaption>` : ''}
      </figure>`;
    document.body.appendChild(lightboxEl);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => lightboxEl.classList.add('is-open'));

    lightboxEl.querySelector('.lightbox__backdrop').addEventListener('click', closeLightbox);
    lightboxEl.querySelector('.lightbox__close').addEventListener('click', closeLightbox);
  };

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove('is-open');
    document.body.style.overflow = '';
    const el = lightboxEl;
    lightboxEl = null;
    setTimeout(() => el.remove(), 300);
  }

  window.closeLightbox = closeLightbox;

  /* ---------------- 锚点导航高亮 ---------------- */
  window.initAnchors = function initAnchors() {
    const links = Array.from(document.querySelectorAll('.anchors a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;

    const sections = links
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = '#' + entry.target.id;
          links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === id));
        });
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: 0 }
    );

    sections.forEach((s) => io.observe(s));
  };
})();
