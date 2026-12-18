/* ================================================
   MESOPOTAMIA — contact.js
   Pagina de contact: taburi pe tipul solicitării,
   upload de fișiere, validare front-end, trimitere Web3Forms.
   ================================================ */

(function () {
  'use strict';

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var MAX_MB_DEFAULT = 8;

  function init() {
    var root = document.querySelector('.ct');
    if (!root) return;

    initTabs(root);
    initForms(root);
  }


  /* ------------------------------------------------
     TABURI — un singur panou vizibil; ?form=<cheie>
     deschide direct tabul (ex. link din footer / more.html)
  ------------------------------------------------ */
  function initTabs(root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('.ct-tab'));
    if (!tabs.length) return;

    function select(tab, opts) {
      opts = opts || {};
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });

      /* Dacă bara de taburi nu încape pe lățime, tabul ales intră în zona ei
         vizibilă (doar orizontal — pagina nu se mișcă) */
      var bar = tab.parentNode;
      if (bar && bar.scrollWidth > bar.clientWidth + 1) {
        var left = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
        try { bar.scrollTo({ left: left, behavior: opts.instant ? 'auto' : 'smooth' }); }
        catch (e) { bar.scrollLeft = left; }
      }
      if (opts.focus) tab.focus();

      /* Linkul din bara de adrese arată formularul ales */
      if (!opts.keepUrl && window.history && history.replaceState) {
        var url = new URL(window.location.href);
        url.searchParams.set('form', tab.dataset.tab);
        history.replaceState(null, '', url);
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab); });

      /* Tastatură: săgeți stânga/dreapta, Home/End */
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          select(next, { focus: true });
        }
      });
    });

    var requested = new URLSearchParams(window.location.search).get('form');
    var start = tabs.filter(function (t) { return t.dataset.tab === requested; })[0];
    if (start) select(start, { instant: true, keepUrl: true });
  }


  /* ------------------------------------------------
     FORMULARE: fișiere + validare + trimitere
  ------------------------------------------------ */
  function initForms(root) {
    /* ---- Zone de încărcare fișiere ---- */
    root.querySelectorAll('.contact-file').forEach(function (wrap) {
      var input = wrap.querySelector('input[type="file"]');
      var zone  = wrap.querySelector('.contact-file__zone');
      var list  = wrap.querySelector('.contact-file__list');
      if (!input || !zone) return;

      ['dragenter', 'dragover'].forEach(function (ev) {
        zone.addEventListener(ev, function (e) {
          e.preventDefault();
          wrap.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        zone.addEventListener(ev, function (e) {
          e.preventDefault();
          wrap.classList.remove('is-dragover');
        });
      });
      zone.addEventListener('drop', function (e) {
        if (e.dataTransfer && e.dataTransfer.files.length) {
          input.files = e.dataTransfer.files;
          input.dispatchEvent(new Event('change'));
        }
      });

      input.addEventListener('change', function () {
        wrap.classList.remove('is-invalid');
        clearList(list);
        if (!input.files.length) return;

        var maxBytes = (parseInt(input.dataset.maxmb, 10) || MAX_MB_DEFAULT) * 1024 * 1024;
        var tooBig = Array.prototype.some.call(input.files, function (f) { return f.size > maxBytes; });
        if (tooBig) {
          wrap.classList.add('is-invalid');
          input.value = '';
          return;
        }
        renderList(input, list);
      });
    });

    /* ---- Eroarea dispare când utilizatorul corectează ---- */
    root.querySelectorAll('.contact-input, .contact-textarea').forEach(function (el) {
      el.addEventListener('input', function () {
        var field = el.closest('.contact-field');
        if (field) field.removeAttribute('aria-invalid');
      });
    });
    root.querySelectorAll('.contact-consent input[type="checkbox"]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var err = consentError(cb);
        if (err && cb.checked) err.classList.remove('is-active');
      });
    });

    /* ---- Trimitere ---- */
    root.querySelectorAll('.contact-form').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var success = form.querySelector('.contact-form__success');
        if (success) success.hidden = true;
        if (!validateForm(form)) return;
        sendForm(form);
      });
    });
  }

  function renderList(input, list) {
    if (!list) return;
    Array.prototype.forEach.call(input.files, function (file) {
      var row = document.createElement('div');
      row.className = 'contact-file__item';
      row.innerHTML = '<i class="ph-bold ph-paperclip" aria-hidden="true"></i><span>' + escapeHtml(file.name) + '</span>';
      list.appendChild(row);
    });
    var rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'contact-file__clear';
    rm.setAttribute('aria-label', 'Elimină fișierele');
    rm.innerHTML = '<i class="ph-bold ph-x" aria-hidden="true"></i>';
    rm.addEventListener('click', function (e) {
      e.preventDefault();
      input.value = '';
      clearList(list);
    });
    list.firstChild.appendChild(rm);
    list.classList.add('is-active');
  }

  function clearList(list) {
    if (!list) return;
    list.classList.remove('is-active');
    list.innerHTML = '';
  }

  function consentError(cb) {
    return cb.closest('.contact-consent').parentNode.querySelector('.contact-consent__error');
  }

  function sendForm(form) {
    var btn    = form.querySelector('button[type="submit"]');
    var errBox = form.querySelector('.contact-form__neterror');
    var btnTxt = btn ? btn.textContent : '';

    if (btn) { btn.disabled = true; btn.textContent = 'Se trimite...'; }
    if (errBox) errBox.hidden = true;

    /* Web3Forms (plan gratuit) nu acceptă atașamente — excludem fișierele */
    var data = new FormData(form);
    form.querySelectorAll('input[type="file"]').forEach(function (input) {
      if (input.name) data.delete(input.name);
    });

    fetch(form.action, {
      method: 'POST',
      body: data,
      headers: { 'Accept': 'application/json' }
    })
      .then(function (res) { return res.json().then(function (json) { return { ok: res.ok, data: json }; }); })
      .then(function (r) {
        if (btn) { btn.disabled = false; btn.textContent = btnTxt; }
        if (r.ok && r.data.success) {
          form.reset();
          form.querySelectorAll('.contact-file__list').forEach(clearList);
          var success = form.querySelector('.contact-form__success');
          if (success) success.hidden = false;
        } else if (errBox) {
          errBox.hidden = false;
        }
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = btnTxt; }
        if (errBox) errBox.hidden = false;
      });
  }

  function validateForm(form) {
    var ok = true;
    var firstInvalid = null;

    /* Câmpuri text/email/tel + textarea obligatorii */
    form.querySelectorAll('input[required], textarea[required]').forEach(function (el) {
      if (el.type === 'checkbox' || el.type === 'file') return;
      var field = el.closest('.contact-field');
      var valid = el.value.trim() !== '';
      if (valid && el.type === 'email') valid = EMAIL_RE.test(el.value.trim());
      if (!valid) {
        ok = false;
        if (field) field.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = el;
      } else if (field) {
        field.removeAttribute('aria-invalid');
      }
    });

    /* Fișiere obligatorii (poza bonului fiscal) */
    form.querySelectorAll('input[type="file"][data-required="true"]').forEach(function (input) {
      if (!input.files.length) {
        ok = false;
        var wrap = input.closest('.contact-file');
        if (wrap) wrap.classList.add('is-invalid');
        if (!firstInvalid) firstInvalid = wrap;
      }
    });

    /* Acordul obligatoriu */
    form.querySelectorAll('.contact-consent input[type="checkbox"][required]').forEach(function (cb) {
      if (!cb.checked) {
        ok = false;
        var err = consentError(cb);
        if (err) err.classList.add('is-active');
        if (!firstInvalid) firstInvalid = cb.closest('.contact-consent');
      }
    });

    if (firstInvalid) {
      firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
      var focusEl = firstInvalid.matches('input, textarea') ? firstInvalid : firstInvalid.querySelector('input:not([hidden]), textarea');
      if (focusEl) { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }
    }
    return ok;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
