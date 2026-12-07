/* ==========================================================
   招商合作：留言表单校验与提交
   ========================================================== */
(function () {
  'use strict';

  const form = document.getElementById('contactForm');
  if (!form) return;

  const alertBox = form.querySelector('[data-form-alert]');
  const counter = form.querySelector('[data-counter]');
  const submitBtn = form.querySelector('.contact-form__submit');
  const submitText = form.querySelector('.contact-form__submit-text');

  const RULES = {
    name: {
      test: (v) => v.length >= 2 && v.length <= 30,
      msg: '请填写 2-30 个字的称呼',
    },
    phone: {
      test: (v) => /^1[3-9]\d{9}$/.test(v) || /^0\d{2,3}-?\d{7,8}$/.test(v),
      msg: '请填写正确的手机号或座机号',
    },
    email: {
      optional: true,
      test: (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
      msg: '邮箱格式不正确',
    },
    content: {
      test: (v) => v.length >= 5 && v.length <= 1000,
      msg: '请至少填写 5 个字的留言内容',
    },
  };

  const fields = {};
  ['name', 'phone', 'email', 'content'].forEach((k) => {
    fields[k] = form.querySelector(`[name="${k}"]`);
  });

  function setError(key, message) {
    const input = fields[key];
    const errEl = form.querySelector(`[data-error-for="${key}"]`);
    if (!input) return;
    if (message) {
      input.classList.add('has-error');
      input.setAttribute('aria-invalid', 'true');
      if (errEl) errEl.textContent = message;
    } else {
      input.classList.remove('has-error');
      input.removeAttribute('aria-invalid');
      if (errEl) errEl.textContent = '';
    }
  }

  function validateKey(key) {
    const rule = RULES[key];
    if (!rule) return true;
    const value = fields[key] ? fields[key].value.trim() : '';
    if (rule.optional && !value) {
      setError(key, '');
      return true;
    }
    const ok = rule.test(value);
    setError(key, ok ? '' : rule.msg);
    return ok;
  }

  // 失焦即校验
  Object.keys(RULES).forEach((key) => {
    const input = fields[key];
    if (!input) return;
    input.addEventListener('blur', () => {
      if (input.value.trim() || !RULES[key].optional) validateKey(key);
    });
    input.addEventListener('input', () => {
      if (input.classList.contains('has-error')) validateKey(key);
    });
  });

  // 字数统计
  if (counter && fields.content) {
    const update = () => {
      counter.textContent = String(fields.content.value.length);
    };
    fields.content.addEventListener('input', update);
    update();
  }

  function showAlert(msg) {
    if (!alertBox) return;
    alertBox.hidden = false;
    alertBox.textContent = msg;
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function hideAlert() {
    if (alertBox) alertBox.hidden = true;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    // 全量校验
    let firstBad = null;
    Object.keys(RULES).forEach((key) => {
      const ok = validateKey(key);
      if (!ok && !firstBad) firstBad = fields[key];
    });

    if (firstBad) {
      firstBad.focus();
      return;
    }

    const payload = {
      name: fields.name.value.trim(),
      phone: fields.phone.value.trim(),
      email: fields.email.value.trim(),
      company: (form.querySelector('[name="company"]') || {}).value?.trim() || '',
      subject: (form.querySelector('[name="subject"]') || {}).value || '',
      content: fields.content.value.trim(),
    };

    submitBtn.disabled = true;
    if (submitText) submitText.textContent = '提交中…';

    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        showAlert(data.message || '提交失败，请稍后重试或直接致电我们。');
        submitBtn.disabled = false;
        if (submitText) submitText.textContent = '提交留言';
        return;
      }

      // 成功
      form.reset();
      hideAlert();
      Object.keys(RULES).forEach((k) => setError(k, ''));
      if (counter) counter.textContent = '0';

      const wrap = form.parentElement;
      const successHtml = `
        <div class="form-success" role="status">
          <span class="form-success__icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
          </span>
          <h3>留言已提交</h3>
          <p>感谢您的关注，我们会尽快与您取得联系。</p>
        </div>`;

      const old = wrap.querySelector('.form-success');
      if (old) old.remove();
      wrap.insertAdjacentHTML('afterbegin', successHtml);
      wrap.querySelector('.form-success').scrollIntoView({ behavior: 'smooth', block: 'center' });

      submitBtn.disabled = false;
      if (submitText) submitText.textContent = '再提交一条';
    } catch (err) {
      showAlert('网络异常，提交失败。请稍后重试，或直接致电我们。');
      submitBtn.disabled = false;
      if (submitText) submitText.textContent = '提交留言';
    }
  });
})();
