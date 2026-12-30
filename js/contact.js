/* ================================================
   MESOPOTAMIA — contact.js
   Pagina de contact: taburi pe tipul solicitării,
   upload de fișiere, validare front-end, trimitere Web3Forms.
   Formularul de pe Carieră folosește aceleași funcții.
   ================================================ */

(function () {
  'use strict';

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var MAX_MB_DEFAULT = 8;

  /* Textele puse de script, în limba paginii */
  var EN = document.documentElement.lang === 'en';
  var T = EN ? {
    months: ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'],
    weekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    choose: 'Choose the ', month: 'Month', year: 'Year', hour: 'Hour', minute: 'Minute', time: 'Time',
    prevMonth: 'Previous month', nextMonth: 'Next month', done: 'Done', now: 'Now',
    dateTime: 'Choose the day and time', at: ', at ',
    allForms: 'All forms', removeFiles: 'Remove files', sending: 'Sending...'
  } : {
    months: ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie',
      'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'],
    weekdays: ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'],
    choose: 'Alege ', month: 'Luna', year: 'Anul', hour: 'Ora', minute: 'Minutul', time: 'Ora',
    prevMonth: 'Luna anterioară', nextMonth: 'Luna următoare', done: 'Gata', now: 'Acum',
    dateTime: 'Alege ziua și ora', at: ', ora ',
    allForms: 'Toate formularele', removeFiles: 'Elimină fișierele', sending: 'Se trimite...'
  };

  function init() {
    var root = document.querySelector('.ct');
    if (!root) return;

    initTabs(root);
    initForms(root);
    initDateFields(root);
    root.querySelectorAll('.contact-select').forEach(initSelect);
  }


  /* ------------------------------------------------
     FOILE DE JOS, pe telefon și tabletă: calendarele și listele
     urcă de jos, ca fereastra produsului din Meniu, și se închid
     trase în jos sau cu o atingere pe fundal. Pe ecrane mari
     stau sub câmp. Aici e doar gestul; aspectul și mișcarea sunt
     în contact.css, la .ct-sheet (foaia închisă are hidden).
  ------------------------------------------------ */
  var small = window.matchMedia('(max-width: 899px)');

  function makeSheet(panel, title, close) {
    var startY = 0, dy = 0, dragging = false;

    panel.classList.add('ct-sheet');
    panel.insertAdjacentHTML('afterbegin', '<p class="ct-sheet__title">' + escapeHtml(title) + '</p>');
    panel.insertAdjacentHTML('afterend', '<div class="ct-shade"></div>');
    panel.nextSibling.addEventListener('click', function () { close(); });

    panel.addEventListener('touchstart', function (e) {
      /* Cât lista e derulată, degetul mișcă lista, nu foaia */
      var scroller = e.target.closest('.ct-list__items') || panel;
      dragging = small.matches && e.touches.length === 1 && scroller.scrollTop <= 0;
      startY = e.touches[0].clientY;
      dy = 0;
    }, { passive: true });

    panel.addEventListener('touchmove', function (e) {
      if (!dragging) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      if (dy < 8 && !panel.style.transform) return; /* încă poate fi o simplă atingere */
      /* Altfel browserul pornește și el o derulare, iar atingerea de
         imediat după închidere se pierde */
      if (e.cancelable) e.preventDefault();
      panel.style.transition = 'none';
      panel.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });

    ['touchend', 'touchcancel'].forEach(function (type) {
      panel.addEventListener(type, function () {
        if (!dragging) return;
        dragging = false;
        panel.style.transition = '';
        panel.style.transform = '';
        if (type === 'touchend' && dy > 100) close();
      });
    });
  }

  function showPanel(panel) {
    panel.hidden = false;
    panel.setAttribute('aria-modal', small.matches ? 'true' : 'false');
    if (small.matches) panel.scrollTop = 0;
    else panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* Listele (<select>): o singură foaie, umplută cu opțiunile listei
     apăsate. Lista adevărată rămâne în pagină: ea ține valoarea și se
     trimite, iar pe ecrane mari se deschide ca de obicei. */
  var list = null, listItems = null, listFor = null;

  function initSelect(select) {
    if (!list) buildList();
    var wrap = document.createElement('div');
    wrap.className = 'ct-pick';
    wrap.tabIndex = -1;
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    function open(e) {
      if (!small.matches) return;
      e.preventDefault();
      openList(select);
    }
    wrap.addEventListener('click', open);
    Array.prototype.forEach.call(select.labels, function (label) { label.addEventListener('click', open); });
  }

  function buildList() {
    list = document.createElement('div');
    list.className = 'ct-list';
    list.hidden = true;
    list.tabIndex = -1;
    list.setAttribute('role', 'dialog');
    list.innerHTML = '<div class="ct-list__items" role="listbox"></div>';
    document.querySelector('.ct').appendChild(list);
    listItems = list.firstChild;
    makeSheet(list, '', closeList);

    listItems.addEventListener('click', function (e) {
      var item = e.target.closest('.ct-list__item');
      if (!item) return;
      listFor.selectedIndex = +item.dataset.i;
      ['input', 'change'].forEach(function (type) {
        listFor.dispatchEvent(new Event(type, { bubbles: true }));
      });
      closeList();
    });
    list.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeList();
    });
  }

  function openList(select) {
    /* Titlul: „Alege orașul” (prima opțiune, fără valoare) sau „Alege luna” */
    var first = select.options[0];
    var title = first.value ? T.choose + select.getAttribute('aria-label').toLowerCase() : first.text;
    listFor = select;
    list.setAttribute('aria-label', title);
    list.querySelector('.ct-sheet__title').textContent = title;
    /* Luna, anul și ora se deschid peste calendar: lista rămâne mai joasă
       decât el, ca să se vadă ce e în spate */
    var cal = select.closest('.ct-cal');
    list.classList.toggle('ct-list--cal', !!cal);
    if (cal) list.style.setProperty('--behind', cal.offsetHeight + 'px');
    listItems.innerHTML = Array.prototype.map.call(select.options, function (o, i) {
      return !o.value ? '' : '<button type="button" class="ct-list__item" role="option" data-i="' + i + '"' +
        ' aria-selected="' + o.selected + '"' + (o.disabled ? ' disabled' : '') + '>' + escapeHtml(o.text) + '</button>';
    }).join('');
    showPanel(list);
    select.parentNode.classList.add('is-open');

    /* Opțiunea aleasă apare la mijlocul listei */
    var on = listItems.querySelector('[aria-selected="true"]');
    listItems.scrollTop = on ? on.offsetTop - (listItems.clientHeight - on.offsetHeight) / 2 : 0;
    list.focus({ preventScroll: true });
  }

  function closeList() {
    if (list.hidden) return;
    list.hidden = true;
    listFor.parentNode.classList.remove('is-open');
    listFor.parentNode.focus({ preventScroll: true });
  }


  /* ------------------------------------------------
     CALENDARUL, același la Ziua/Ora (mai jos) și la data
     nașterii (cariera.js). Zilele se văd mereu, iar luna și anul
     sunt două liste deasupra lor. Luna, anul și ziua marcată sunt
     împreună data din câmp, deci se pot alege în orice ordine.

     o.label    numele pentru cititoarele de ecran
     o.years    câți ani înapoi de la ultimul arată lista
     o.last     ultima zi care se poate alege
     o.start    luna afișată cât nu e aleasă nicio zi
     o.format   data ca text pentru câmp
     o.extra    HTML între zile și butoane
     o.actions  HTML pentru butoanele dinaintea lui „Gata”
     o.onOpen, o.onRender, o.onReset
  ------------------------------------------------ */
  var MONTHS = T.months;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function makeCalendar(input, o) {
    var start = o.start();
    var view = { y: start.getFullYear(), m: start.getMonth() }; /* luna de pe ecran */
    var day = 0; /* ziua aleasă; 0: încă niciuna */

    /* ---- Elementele ---- */
    var wrap = document.createElement('div');
    wrap.className = 'ct-date';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.insertAdjacentHTML('beforeend', '<i class="ph-bold ph-calendar-blank ct-date__icon" aria-hidden="true"></i>');

    var cal = document.createElement('div');
    cal.className = 'ct-cal';
    cal.id = input.id + '-cal';
    cal.hidden = true;
    cal.tabIndex = -1;
    cal.setAttribute('role', 'dialog');
    cal.setAttribute('aria-label', o.label);
    cal.innerHTML =
      '<div class="ct-cal__head">' +
        '<button type="button" class="ct-cal__nav" data-step="-1" aria-label="' + T.prevMonth + '"><i class="ph-bold ph-caret-left" aria-hidden="true"></i></button>' +
        '<div class="ct-cal__pick">' +
          '<select class="ct-cal__sel ct-cal__sel--m" aria-label="' + T.month + '">' +
            MONTHS.map(function (name, i) { return '<option value="' + i + '">' + name + '</option>'; }).join('') +
          '</select>' +
          '<select class="ct-cal__sel ct-cal__sel--y" aria-label="' + T.year + '"></select>' +
        '</div>' +
        '<button type="button" class="ct-cal__nav" data-step="1" aria-label="' + T.nextMonth + '"><i class="ph-bold ph-caret-right" aria-hidden="true"></i></button>' +
      '</div>' +
      '<div class="ct-cal__grid"></div>' +
      (o.extra || '') +
      '<div class="ct-cal__foot">' + (o.actions || '') +
        '<button type="button" class="ct-cal__btn ct-cal__btn--done">' + T.done + '</button>' +
      '</div>';
    wrap.appendChild(cal);
    makeSheet(cal, input.labels[0].textContent, close);

    var grid = cal.querySelector('.ct-cal__grid');
    var prev = cal.querySelector('[data-step="-1"]');
    var next = cal.querySelector('[data-step="1"]');
    var selM = cal.querySelector('.ct-cal__sel--m');
    var selY = cal.querySelector('.ct-cal__sel--y');
    var done = cal.querySelector('.ct-cal__btn--done');
    cal.querySelectorAll('select').forEach(initSelect);
    fillYears();

    input.readOnly = true;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-haspopup', 'dialog');
    input.setAttribute('aria-controls', cal.id);
    input.setAttribute('aria-expanded', 'false');

    /* ---- Limitele ---- */
    function firstYear() { return o.last().getFullYear() - o.years; }

    function fillYears() {
      var html = '';
      for (var y = o.last().getFullYear(); y >= firstYear(); y--) html += '<option>' + y + '</option>';
      selY.innerHTML = html;
    }

    function allowed(t) { return t.getFullYear() >= firstYear() && t <= o.last(); }

    /* ---- Data ---- */
    /* Ziua marcată: 31 ianuarie devine 28 februarie, apoi iar 31 martie.
       În luna curentă nu trece de ultima zi permisă. */
    function marked() {
      var last = o.last();
      var inLast = view.y === last.getFullYear() && view.m === last.getMonth();
      return Math.min(day, inLast ? last.getDate() : new Date(view.y, view.m + 1, 0).getDate());
    }

    function write() {
      input.value = o.format({ y: view.y, m: view.m, d: marked() });
      api.writing = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      api.writing = false;
    }

    /* Altă lună sau alt an: ziua aleasă rămâne, deci se schimbă și data */
    function go(y, m) {
      var t = new Date(y, m, 1), last = o.last();
      if (t > last) t = last;
      if (t.getFullYear() < firstYear()) return;
      view = { y: t.getFullYear(), m: t.getMonth() };
      if (day) write();
      render();
    }

    /* ---- Desenarea ---- */
    function render() {
      var last = o.last();
      var today = new Date().toDateString();
      var lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
      var on = marked();
      var html = T.weekdays.map(function (w) { return '<span class="ct-cal__wd" aria-hidden="true">' + w + '</span>'; }).join('');
      /* Mereu 6 rânduri, ca „Gata” să nu se mute de la o lună la alta;
         zilele lunilor vecine sunt gri */
      for (var i = 0; i < 42; i++) {
        var t = new Date(view.y, view.m, i - lead + 1), d = t.getDate();
        html += t.getMonth() !== view.m
          ? '<span class="ct-cal__out" aria-hidden="true">' + d + '</span>'
          : '<button type="button" class="ct-cal__day' + (t.toDateString() === today ? ' is-today' : '') + '" data-d="' + d + '"' +
            ' aria-pressed="' + (d === on) + '" aria-label="' + d + ' ' + (EN ? MONTHS[view.m] : MONTHS[view.m].toLowerCase()) + ' ' + view.y + '"' +
            (t > last ? ' disabled' : '') + ' tabindex="-1">' + d + '</button>';
      }
      grid.innerHTML = html;
      (grid.querySelector('[aria-pressed="true"]') || grid.querySelector('.is-today') || grid.querySelector('button')).tabIndex = 0;

      Array.prototype.forEach.call(selM.options, function (opt, m) { opt.disabled = new Date(view.y, m, 1) > last; });
      selM.value = view.m;
      selY.value = view.y;
      prev.disabled = view.y === firstYear() && view.m === 0;
      next.disabled = new Date(view.y, view.m + 1, 1) > last;
      done.disabled = !day; /* fără zi, data nu e întreagă */
      if (o.onRender) o.onRender();
    }

    function focusDay() { grid.querySelector('[tabindex="0"]').focus(); }

    /* ---- Deschis / închis ---- */
    function open() {
      if (!cal.hidden) return;
      fillYears();
      if (o.onOpen) o.onOpen();
      render();
      showPanel(cal);
      wrap.classList.add('is-open');
      input.setAttribute('aria-expanded', 'true');
    }

    function close(refocus) {
      if (cal.hidden) return;
      cal.hidden = true;
      wrap.classList.remove('is-open');
      input.setAttribute('aria-expanded', 'false');
      if (refocus) input.focus();
    }

    /* ---- Câmpul ---- */
    input.addEventListener('click', function () {
      if (cal.hidden) open();
      else if (input.readOnly) close();
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || (input.readOnly && (e.key === 'Enter' || e.key === ' '))) {
        e.preventDefault();
        open();
        focusDay();
      } else if (e.key === 'Escape') {
        close();
      }
    });

    /* ---- Calendarul ---- */
    cal.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      if (btn === done) close(true);
      else if (btn.dataset.step) go(view.y, view.m + +btn.dataset.step);
      else if (btn.dataset.d) {
        day = +btn.dataset.d;
        write();
        render();
        focusDay();
      }
    });

    selM.addEventListener('change', function () { go(view.y, +selM.value); });
    selY.addEventListener('change', function () { go(+selY.value, view.m); });

    /* Săgețile mută ziua aleasă, PageUp și PageDown schimbă luna */
    grid.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step) {
        var t = new Date(view.y, view.m, +e.target.dataset.d + step);
        if (allowed(t)) api.set(t);
      } else if (e.key === 'PageUp' || e.key === 'PageDown') {
        go(view.y, view.m + (e.key === 'PageUp' ? -1 : 1));
      } else return;
      e.preventDefault();
      focusDay();
    });

    /* Browserele care nu știu :open au lista lor, care oprește singură Escape */
    function listOpen(select) {
      try { return !!select && select.matches(':open'); } catch (err) { return false; }
    }

    cal.addEventListener('keydown', function (e) {
      /* Cu o listă deschisă, Escape închide doar lista */
      if (e.key !== 'Escape' || listOpen(e.target.closest('select'))) return;
      e.preventDefault();
      close(true);
    });

    /* Click sau focus în afara câmpului îl închide; foaia de jos are
       fundalul ei (makeSheet) */
    document.addEventListener('pointerdown', function (e) {
      if (!small.matches && !wrap.contains(e.target)) close();
    });
    wrap.addEventListener('focusout', function (e) {
      if (!small.matches && e.relatedTarget && !wrap.contains(e.relatedTarget)) close();
    });

    /* După trimitere formularul se golește: și calendarul */
    input.form.addEventListener('reset', function () {
      var t = o.start();
      view = { y: t.getFullYear(), m: t.getMonth() };
      day = 0;
      close();
      if (o.onReset) o.onReset();
    });

    var api = {
      el: cal,
      wrap: wrap,
      writing: false, /* true cât câmpul e completat din calendar */
      open: open,
      close: close,
      render: render,
      allowed: allowed,
      hasDay: function () { return !!day; },
      date: function () { return { y: view.y, m: view.m, d: marked() }; },
      /* Marchează data și o scrie în câmp */
      set: function (t) { api.mark(t); write(); render(); },
      /* Doar o marchează; fără dată, nicio zi nu mai e aleasă */
      mark: function (t) {
        day = t ? t.getDate() : 0;
        if (t) view = { y: t.getFullYear(), m: t.getMonth() };
      },
      /* Scrie din nou data în câmp, de exemplu cu altă oră */
      update: function () { if (day) write(); render(); }
    };
    return api;
  }

  /* Pentru data nașterii, în cariera.js */
  window.MesoSheet = {
    on: function () { return small.matches; },
    calendar: makeCalendar
  };


  /* ------------------------------------------------
     ZIUA/ORA: calendarul, plus un rând cu ora și minutul.
     Zilele și orele din viitor nu se pot alege.
     Câmpul primește textul „12.06.2026, ora 14:00”.
  ------------------------------------------------ */
  var MINUTE_STEP = 5;
  var VISIT_YEARS = 2; /* anul curent și încă doi înapoi */

  function initDateFields(root) {
    root.querySelectorAll('input[data-datetime]').forEach(initDateField);
  }

  function initDateField(input) {
    var hour = 0, minute = 0;

    function options(count, step) {
      var html = '';
      for (var i = 0; i < count; i += step) html += '<option>' + pad(i) + '</option>';
      return html;
    }

    function setNow() {
      var n = new Date();
      hour = n.getHours();
      minute = Math.floor(n.getMinutes() / MINUTE_STEP) * MINUTE_STEP;
    }

    function isToday(d) {
      return new Date(d.y, d.m, d.d).toDateString() === new Date().toDateString();
    }

    /* Suntem în luna curentă, fără zi aleasă: ora se va pune pe azi */
    function willBeToday() {
      var n = new Date(), d = cal.date();
      return !cal.hasDay() && d.y === n.getFullYear() && d.m === n.getMonth();
    }

    var cal = makeCalendar(input, {
      label: T.dateTime,
      years: VISIT_YEARS,
      last: function () { return new Date(); },
      start: function () { return new Date(); },
      format: function (d) {
        var n = new Date();
        /* Azi, ora nu poate trece de ora de acum */
        if (isToday(d) && hour * 60 + minute > n.getHours() * 60 + n.getMinutes()) setNow();
        return pad(d.d) + '.' + pad(d.m + 1) + '.' + d.y + T.at + pad(hour) + ':' + pad(minute);
      },
      extra:
        '<div class="ct-cal__time">' +
          '<span class="ct-cal__label"><i class="ph-bold ph-clock" aria-hidden="true"></i>' + T.time + '</span>' +
          '<div class="ct-cal__clock">' +
            '<select class="ct-cal__sel ct-cal__sel--h" aria-label="' + T.hour + '">' + options(24, 1) + '</select>' +
            '<span class="ct-cal__colon" aria-hidden="true">:</span>' +
            '<select class="ct-cal__sel ct-cal__sel--min" aria-label="' + T.minute + '">' + options(60, MINUTE_STEP) + '</select>' +
          '</div>' +
        '</div>',
      actions: '<button type="button" class="ct-cal__btn ct-cal__btn--ghost">' + T.now + '</button>',
      onOpen: function () { if (!cal.hasDay()) setNow(); },
      onRender: function () {
        var n = new Date();
        var today = cal.hasDay() ? isToday(cal.date()) : willBeToday();
        Array.prototype.forEach.call(selH.options, function (o) { o.disabled = today && +o.value > n.getHours(); });
        Array.prototype.forEach.call(selMin.options, function (o) {
          o.disabled = today && hour === n.getHours() && +o.value > n.getMinutes();
        });
        selH.value = pad(hour);
        selMin.value = pad(minute);
      }
    });

    var selH = cal.el.querySelector('.ct-cal__sel--h');
    var selMin = cal.el.querySelector('.ct-cal__sel--min');

    function setTime() {
      hour = +selH.value;
      minute = +selMin.value;
      if (willBeToday()) cal.set(new Date());
      else cal.update();
    }
    selH.addEventListener('change', setTime);
    selMin.addEventListener('change', setTime);

    cal.el.querySelector('.ct-cal__btn--ghost').addEventListener('click', function () {
      setNow();
      cal.set(new Date());
      cal.close(true);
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
    back.innerHTML = '<i class="ph-bold ph-caret-left" aria-hidden="true"></i>' + T.allForms;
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
    root.querySelectorAll('.contact-input, .contact-textarea, .contact-select').forEach(function (el) {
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
    rm.setAttribute('aria-label', T.removeFiles);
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

    if (btn) { btn.disabled = true; btn.textContent = T.sending; }
    if (errBox) errBox.hidden = true;

    /* Web3Forms (plan gratuit) nu acceptă atașamente — excludem fișierele */
    var data = new FormData(form);
    form.querySelectorAll('input[type="file"]').forEach(function (input) {
      if (input.name) data.delete(input.name);
    });

    /* Mai multe bife cu același nume (posturile de pe Carieră): un singur rând în e-mail */
    Array.from(new Set(data.keys())).forEach(function (key) {
      var values = data.getAll(key);
      if (values.length > 1) data.set(key, values.join(', '));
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

    form.querySelectorAll('.contact-field[aria-invalid]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
    });

    /* Câmpuri text/email/tel, textarea și liste obligatorii; e-mailul
       opțional se verifică doar dacă e completat. customError: data
       nașterii scrisă greșit (js/cariera.js) */
    form.querySelectorAll('input[required], input[type="email"], textarea[required], select[required]').forEach(function (el) {
      if (el.type === 'checkbox' || el.type === 'file') return;
      var field = el.closest('.contact-field');
      var value = el.value.trim();
      var valid = value === '' ? !el.required :
        !el.validity.customError && (el.type !== 'email' || EMAIL_RE.test(value));
      if (!valid) {
        ok = false;
        if (field) field.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = el;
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
      var focusEl = firstInvalid.matches('input, textarea, select') ? firstInvalid : firstInvalid.querySelector('input:not([hidden]), textarea');
      /* Pe telefon, focusul pe o listă ar deschide lista sistemului */
      if (small.matches && focusEl && focusEl.matches('select')) focusEl = focusEl.parentNode;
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
