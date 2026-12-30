/* ================================================
   MESOPOTAMIA: cariera.js
   Data nașterii din formularul de aplicare: un câmp în care
   data se scrie (pe calculator) sau se alege din calendar.

   Calendarul, validarea și trimiterea sunt în contact.js,
   comune cu pagina Contact. Aici e doar scrisul în câmp.
   ================================================ */

(function () {
  'use strict';

  var YOUNGEST = 14;      /* anii din listă: de acum 14 ani */
  var OLDEST = 85;        /* până acum 85 de ani */
  var START_YEAR = 2000;  /* anul afișat până se alege altul */
  var EN = document.documentElement.lang === 'en';
  var WRONG = EN ? 'This date is not correct. Example: 14.02.1999' : 'Data nu e corectă. Exemplu: 14.02.1999';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* Punctele se pun singure: 14021999, 14/2/1999 și 14 2 1999
     devin 14.02.1999 pe măsură ce scrii */
  function withDots(text) {
    var out = '', part = '', n = 0; /* n: 0 ziua, 1 luna, 2 anul */
    function next() { out += pad(+part) + '.'; part = ''; n++; }
    text.split('').forEach(function (c) {
      if (!/\d/.test(c)) {
        if (n < 2 && part) next();
      } else if (n === 2) {
        if (part.length < 4) part += c;
      } else {
        part += c;
        /* Nicio zi nu începe cu 4 și nicio lună cu 2: e deja întreagă */
        if (part.length === 2 || +part > (n ? 1 : 3)) next();
      }
    });
    return out + part;
  }

  function initBirthdate(input) {
    var field = input.closest('.contact-field');
    var error = field.querySelector('.contact-field__error');
    var missing = error.textContent;
    var last = new Date(new Date().getFullYear() - YOUNGEST, 11, 31);

    var cal = MesoSheet.calendar(input, {
      label: EN ? 'Choose your date of birth' : 'Alege data nașterii',
      years: OLDEST - YOUNGEST,
      last: function () { return last; },
      start: function () { return new Date(START_YEAR, 0, 1); },
      format: function (d) { return pad(d.d) + '.' + pad(d.m + 1) + '.' + d.y; },
      onOpen: function () { read(true); }, /* la întoarcerea pe pagină, browserul poate păstra data */
      onReset: function () { check(true); }
    });

    /* Cu degetul și din foaia de jos se alege doar din calendar */
    var mouse = window.matchMedia('(hover: hover) and (pointer: fine)');
    function setReadOnly() { input.readOnly = !mouse.matches || MesoSheet.on(); }
    setReadOnly();
    window.addEventListener('resize', setReadOnly);

    /* contact.js nu trimite formularul cât câmpul are o eroare pusă aici */
    function check(ok) {
      input.setCustomValidity(ok ? '' : WRONG);
      error.textContent = ok ? missing : WRONG;
    }

    /* Ce scrie în câmp ajunge în calendar. La ieșirea din câmp (leaving)
       merge și anul din două cifre: 99 e 1999, 05 e 2005. */
    function read(leaving) {
      var p = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/.exec(input.value.trim());
      var t = null;
      if (p && (leaving || p[3].length === 4)) {
        var y = +p[3];
        if (y < 100) y += y + 2000 > last.getFullYear() ? 1900 : 2000;
        t = new Date(y, p[2] - 1, +p[1]);
        /* 31.02 ar deveni 3 martie: nu e o dată corectă */
        if (t.getDate() !== +p[1] || t.getMonth() !== p[2] - 1 || !cal.allowed(t)) t = null;
      }
      cal.mark(t);
      check(t || !input.value);
    }

    input.addEventListener('input', function (e) {
      if (cal.writing) { check(true); return; }
      /* La ștergere sau la o corectură în mijloc, textul rămâne cum l-ai lăsat */
      if (!/^delete/.test(e.inputType) && input.selectionStart === input.value.length) {
        input.value = withDots(input.value);
      }
      read();
      cal.render();
    });

    input.addEventListener('keydown', function (e) {
      if (input.readOnly) return;
      if (e.key === 'Enter' && (!cal.el.hidden || !input.value)) {
        e.preventDefault();
        if (cal.el.hidden) cal.open(); else cal.close();
      } else if (e.key === 'Tab' && !e.shiftKey && cal.hasDay()) {
        cal.close(); /* data e scrisă: Tab trece la câmpul următor */
      }
    });

    /* La ieșirea din câmp, data scrisă se verifică */
    cal.wrap.addEventListener('focusout', function (e) {
      if (MesoSheet.on() || cal.wrap.contains(e.relatedTarget) || !input.value) return;
      if (!cal.hasDay()) read(true);
      if (cal.hasDay()) cal.update();
      else field.setAttribute('aria-invalid', 'true');
    });
  }

  function init() { document.querySelectorAll('input[data-birthdate]').forEach(initBirthdate); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
