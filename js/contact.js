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
    initDateFields(root);
  }


  /* ------------------------------------------------
     ZIUA/ORA: un calendar mic sub câmp, cu ora și
     minutul. Zilele și orele din viitor nu se pot alege.
     Câmpul primește textul „12.06.2026, ora 14:00”.
  ------------------------------------------------ */
  var MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie',
    'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  var WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
  var MINUTE_STEP = 5;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function initDateFields(root) {
    root.querySelectorAll('input[data-datetime]').forEach(initDateField);
  }

  function initDateField(input) {
    var form = input.form;
    var sel = null;            /* ziua aleasă: { y, m, d } */
    var hour = 12, minute = 0; /* ora aleasă */
    var view = { y: 0, m: 0 }; /* luna afișată */
    var mode = 'days';         /* ce arată calendarul: days, hours, minutes */

    /* ---- Elementele ---- */
    var wrap = document.createElement('div');
    wrap.className = 'ct-date';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    var icon = document.createElement('i');
    icon.className = 'ph-bold ph-calendar-blank ct-date__icon';
    icon.setAttribute('aria-hidden', 'true');
    wrap.appendChild(icon);

    var calId = input.id + '-cal';
    var cal = document.createElement('div');
    cal.className = 'ct-cal';
    cal.id = calId;
    cal.hidden = true;
    cal.setAttribute('role', 'dialog');
    cal.setAttribute('aria-label', 'Alege ziua și ora');
    cal.innerHTML =
      '<div class="ct-cal__head">' +
        '<button type="button" class="ct-cal__nav" data-step="-1" aria-label="Luna anterioară"><i class="ph-bold ph-caret-left" aria-hidden="true"></i></button>' +
        '<p class="ct-cal__month" aria-live="polite"></p>' +
        '<button type="button" class="ct-cal__nav" data-step="1" aria-label="Luna următoare"><i class="ph-bold ph-caret-right" aria-hidden="true"></i></button>' +
      '</div>' +
      '<div class="ct-cal__body"><div class="ct-cal__grid"></div></div>' +
      '<div class="ct-cal__time">' +
        '<span class="ct-cal__label"><i class="ph-bold ph-clock" aria-hidden="true"></i>Ora</span>' +
        '<div class="ct-cal__clock">' +
          '<button type="button" class="ct-cal__seg" data-mode="hours" aria-expanded="false"></button>' +
          '<span class="ct-cal__colon" aria-hidden="true">:</span>' +
          '<button type="button" class="ct-cal__seg" data-mode="minutes" aria-expanded="false"></button>' +
        '</div>' +
      '</div>' +
      '<div class="ct-cal__foot">' +
        '<button type="button" class="ct-cal__btn ct-cal__btn--ghost" data-act="now">Acum</button>' +
        '<button type="button" class="ct-cal__btn" data-act="done">Gata</button>' +
      '</div>';
    wrap.appendChild(cal);

    var monthEl = cal.querySelector('.ct-cal__month');
    var body = cal.querySelector('.ct-cal__body');
    var grid = cal.querySelector('.ct-cal__grid');
    var navPrev = cal.querySelector('[data-step="-1"]');
    var navNext = cal.querySelector('[data-step="1"]');
    var segH = cal.querySelector('[data-mode="hours"]');
    var segM = cal.querySelector('[data-mode="minutes"]');

    input.readOnly = true;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-haspopup', 'dialog');
    input.setAttribute('aria-controls', calId);
    input.setAttribute('aria-expanded', 'false');

    /* ---- Ce înseamnă „acum” ---- */
    function now() {
      var n = new Date();
      return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate(), h: n.getHours(), min: n.getMinutes() };
    }
    function cmpDay(a, b) {
      return (a.y - b.y) || (a.m - b.m) || (a.d - b.d);
    }
    function isToday(day) { return !!day && cmpDay(day, now()) === 0; }
    function floorStep(min) { return Math.floor(min / MINUTE_STEP) * MINUTE_STEP; }

    /* Ora nu poate trece de ora de acum, dacă ziua e azi */
    function clampTime() {
      if (!isToday(sel)) return;
      var n = now();
      if (hour > n.h || (hour === n.h && minute > floorStep(n.min))) {
        hour = n.h;
        minute = floorStep(n.min);
      }
    }

    /* ---- Desenarea ---- */
    function cell(cls, attrs, label, text, pressed, off) {
      return '<button type="button" class="' + cls + '" ' + attrs + ' aria-label="' + label + '"' +
        ' aria-pressed="' + (pressed ? 'true' : 'false') + '"' + (off ? ' disabled' : '') +
        ' tabindex="-1">' + text + '</button>';
    }

    function render() {
      var n = now();
      /* Fără zi aleasă, ora se va pune pe azi: orele de după acum nu se pot alege */
      var today = sel ? isToday(sel) : true;
      var html = '';
      grid.className = 'ct-cal__grid ct-cal__grid--' + mode;
      cal.classList.toggle('is-time', mode !== 'days');

      if (mode === 'days') {
        monthEl.textContent = MONTHS[view.m].charAt(0).toUpperCase() + MONTHS[view.m].slice(1) + ' ' + view.y;
        navNext.disabled = view.y > n.y || (view.y === n.y && view.m >= n.m);
        html = WEEKDAYS.map(function (w) { return '<span class="ct-cal__wd" aria-hidden="true">' + w + '</span>'; }).join('');
        var lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
        for (var i = 0; i < lead; i++) html += '<span></span>';
        var days = new Date(view.y, view.m + 1, 0).getDate();
        for (var d = 1; d <= days; d++) {
          var day = { y: view.y, m: view.m, d: d };
          html += cell('ct-cal__day' + (cmpDay(day, n) === 0 ? ' is-today' : ''), 'data-v="' + d + '"',
            d + ' ' + MONTHS[view.m] + ' ' + view.y, d, sel && cmpDay(day, sel) === 0, cmpDay(day, n) > 0);
        }
      } else if (mode === 'hours') {
        monthEl.textContent = 'Alege ora';
        for (var h = 0; h < 24; h++) {
          html += cell('ct-cal__cell', 'data-v="' + h + '"', 'Ora ' + pad(h), pad(h), h === hour, today && h > n.h);
        }
      } else {
        monthEl.textContent = 'Alege minutul';
        for (var m = 0; m < 60; m += MINUTE_STEP) {
          html += cell('ct-cal__cell', 'data-v="' + m + '"', pad(hour) + ':' + pad(m), ':' + pad(m), m === minute,
            today && hour === n.h && m > n.min);
        }
      }
      grid.innerHTML = html;
      var first = grid.querySelector('[aria-pressed="true"]:not([disabled])') || grid.querySelector('.is-today') ||
        grid.querySelector('button:not([disabled])');
      if (first) first.tabIndex = 0;

      segH.textContent = pad(hour);
      segM.textContent = pad(minute);
      segH.setAttribute('aria-label', 'Ora: ' + pad(hour) + '. Schimbă ora');
      segM.setAttribute('aria-label', 'Minutul: ' + pad(minute) + '. Schimbă minutul');
      segH.setAttribute('aria-expanded', mode === 'hours' ? 'true' : 'false');
      segM.setAttribute('aria-expanded', mode === 'minutes' ? 'true' : 'false');
    }

    /* Între zile și ore calendarul își păstrează înălțimea */
    function setMode(next) {
      if (next !== 'days' && mode === 'days') body.style.minHeight = body.offsetHeight + 'px';
      if (next === 'days') body.style.minHeight = '';
      mode = next;
      render();
    }

    function write() {
      if (!sel) return;
      input.value = pad(sel.d) + '.' + pad(sel.m + 1) + '.' + sel.y + ', ora ' + pad(hour) + ':' + pad(minute);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function ensureDay() {
      if (sel) return;
      var n = now();
      sel = { y: n.y, m: n.m, d: n.d };
    }

    /* ---- Deschis / închis ---- */
    function open() {
      if (!cal.hidden) return;
      var n = now();
      if (!sel) {
        hour = n.h;
        minute = floorStep(n.min);
      }
      var base = sel || n;
      view = { y: base.y, m: base.m };
      clampTime();
      body.style.minHeight = '';
      mode = 'days';
      render();
      cal.hidden = false;
      wrap.classList.add('is-open');
      input.setAttribute('aria-expanded', 'true');
      if (cal.scrollIntoView) cal.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function close(refocus) {
      if (cal.hidden) return;
      cal.hidden = true;
      wrap.classList.remove('is-open');
      input.setAttribute('aria-expanded', 'false');
      if (refocus) input.focus();
    }

    function focusGrid() {
      var b = grid.querySelector('button[tabindex="0"]');
      if (b) b.focus();
    }

    /* ---- Evenimente ---- */
    input.addEventListener('click', function () {
      if (cal.hidden) open(); else close();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        open();
        focusGrid();
      } else if (e.key === 'Escape') {
        close();
      }
    });

    cal.addEventListener('click', function (e) {
      var navBtn = e.target.closest('.ct-cal__nav');
      if (navBtn && !navBtn.disabled) {
        view.m += +navBtn.dataset.step;
        if (view.m < 0) { view.m = 11; view.y--; }
        if (view.m > 11) { view.m = 0; view.y++; }
        render();
        return;
      }
      var seg = e.target.closest('.ct-cal__seg');
      if (seg) {
        setMode(mode === seg.dataset.mode ? 'days' : seg.dataset.mode);
        if (mode !== 'days') focusGrid();
        return;
      }
      var btn = e.target.closest('.ct-cal__grid button');
      if (btn && !btn.disabled) {
        var v = +btn.dataset.v;
        if (mode === 'days') {
          sel = { y: view.y, m: view.m, d: v };
          clampTime();
          render();
        } else if (mode === 'hours') {
          ensureDay();
          hour = v;
          clampTime();
          setMode('minutes'); /* după oră, direct minutul */
        } else {
          ensureDay();
          minute = v;
          clampTime();
          setMode('days');
        }
        write();
        focusGrid();
        return;
      }
      var act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'now') {
        var n = now();
        sel = { y: n.y, m: n.m, d: n.d };
        hour = n.h;
        minute = floorStep(n.min);
        view = { y: n.y, m: n.m };
        write();
      }
      close(true);
    });

    /* Săgețile mută selecția prin grilă; în zile, PageUp/PageDown schimbă luna */
    grid.addEventListener('keydown', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      if (mode === 'days') {
        var moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        var d = +btn.dataset.v;
        var target;
        if (moves[e.key]) target = new Date(view.y, view.m, d + moves[e.key]);
        else if (e.key === 'PageUp') target = new Date(view.y, view.m - 1, Math.min(d, 28));
        else if (e.key === 'PageDown') target = new Date(view.y, view.m + 1, Math.min(d, 28));
        else return;
        e.preventDefault();
        var t = { y: target.getFullYear(), m: target.getMonth(), d: target.getDate() };
        if (cmpDay(t, now()) > 0) return;
        view = { y: t.y, m: t.m };
        render();
        grid.querySelectorAll('button').forEach(function (b) { b.tabIndex = +b.dataset.v === t.d ? 0 : -1; });
      } else {
        var cols = mode === 'hours' ? 6 : 4;
        var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
        if (!step) return;
        e.preventDefault();
        var all = Array.prototype.slice.call(grid.querySelectorAll('button'));
        var next = all[all.indexOf(btn) + step];
        if (!next || next.disabled) return;
        all.forEach(function (b) { b.tabIndex = b === next ? 0 : -1; });
      }
      focusGrid();
    });

    cal.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (mode !== 'days') { setMode('days'); focusGrid(); }
      else close(true);
    });

    /* Click sau focus în afara câmpului îl închide */
    document.addEventListener('pointerdown', function (e) {
      if (!cal.hidden && !wrap.contains(e.target)) close();
    });
    wrap.addEventListener('focusout', function (e) {
      if (e.relatedTarget && !wrap.contains(e.relatedTarget)) close();
    });

    /* După trimitere formularul se golește: și calendarul */
    if (form) form.addEventListener('reset', function () {
      sel = null;
      close();
    });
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

    /* ---- Pe telefon: întâi lista, apoi formularul pe tot ecranul ----
       Pasul se ține în data-step pe .ct: list (lista de subiecte) sau
       form (un formular, cu „Toate formularele” deasupra). Pe ecrane
       mai late CSS-ul ignoră pasul și rămân taburile. Deschiderea unui
       formular adaugă o intrare în istoric, ca butonul Înapoi al
       telefonului să ducă înapoi la listă. */
    var phone = window.matchMedia('(max-width: 699px)');
    var card = root.querySelector('.ct-card');
    var back = document.createElement('button');
    back.type = 'button';
    back.className = 'ct-back';
    back.innerHTML = '<i class="ph-bold ph-caret-left" aria-hidden="true"></i>Toate formularele';
    if (card) card.insertBefore(back, tabs[0].parentNode.nextSibling);

    function tabFor(key) {
      return tabs.filter(function (t) { return t.dataset.tab === key; })[0];
    }

    function formUrl(key) {
      var url = new URL(window.location.href);
      if (key) url.searchParams.set('form', key);
      else url.searchParams.delete('form');
      return url;
    }

    function showForm(tab) {
      select(tab, { instant: true, keepUrl: true });
      root.setAttribute('data-step', 'form');
      window.scrollTo(0, 0);
      /* Cititorul de ecran pornește de la titlul formularului */
      var panel = document.getElementById(tab.getAttribute('aria-controls'));
      var title = panel && panel.querySelector('.ct-panel__title');
      if (title) {
        title.tabIndex = -1;
        try { title.focus({ preventScroll: true }); } catch (e) {}
      }
    }

    function showList() {
      var current = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
      root.setAttribute('data-step', 'list');
      window.scrollTo(0, 0);
      if (current) { try { current.focus({ preventScroll: true }); } catch (e) {} }
    }

    function open(tab) {
      if (!phone.matches) { select(tab); return; }
      if (window.history && history.pushState) {
        history.pushState({ ctForm: tab.dataset.tab }, '', formUrl(tab.dataset.tab));
      }
      showForm(tab);
    }

    back.addEventListener('click', function () {
      /* Dacă formularul a fost deschis din listă, Înapoi din istoric;
         dacă pagina s-a deschis direct pe el (?form=), doar lista */
      if (history.state && history.state.ctForm) { history.back(); return; }
      if (window.history && history.replaceState) history.replaceState(null, '', formUrl(null));
      showList();
    });

    window.addEventListener('popstate', function () {
      var tab = tabFor(new URLSearchParams(window.location.search).get('form'));
      if (tab && phone.matches) showForm(tab);
      else if (tab) select(tab, { keepUrl: true });
      else showList();
    });

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { open(tab); });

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

    var start = tabFor(new URLSearchParams(window.location.search).get('form'));
    if (start) select(start, { instant: true, keepUrl: true });
    root.setAttribute('data-step', start ? 'form' : 'list');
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
