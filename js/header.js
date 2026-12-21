/* Header-ul cu logo pe telefon și tabletă (sub 900px), ca într-o aplicație:
   pleacă când derulezi în jos și revine când urci, dar abia după ce ai urcat
   puțin (SHOW_AFTER), ca să nu apară la orice mișcare mică a degetului.
   Stilul e în CSS: clasa .header-hidden pe <html> îl ridică.
   Pe Locații nu se folosește: harta și lista stau fixe sub header. */
(function () {
  'use strict';

  var header = document.querySelector('header.header, header#nav');
  if (!header || document.body.classList.contains('page-locatii')) return;

  var mq = window.matchMedia('(max-width: 899px)');
  var root = document.documentElement;
  var SHOW_AFTER = 80;  /* px urcați până reapare */
  var HIDE_AFTER = 12;  /* px coborâți până pleacă (fără tremur) */

  var lastY = window.scrollY, up = 0, down = 0, lockUntil = 0, ticking = false;

  function set(hidden) {
    root.classList.toggle('header-hidden', hidden);
  }

  function update() {
    ticking = false;
    var y = Math.max(0, window.scrollY);
    var dy = y - lastY;
    lastY = y;

    if (!mq.matches) { set(false); return; }
    if (Date.now() < lockUntil) return;

    /* Sus de tot header-ul e mereu vizibil */
    if (y <= header.offsetHeight) { up = down = 0; set(false); return; }

    if (dy > 0) {
      down += dy; up = 0;
      if (down > HIDE_AFTER) set(true);
    } else if (dy < 0) {
      up -= dy; down = 0;
      if (up > SHOW_AFTER) set(false);
    }
  }

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }, { passive: true });

  if (mq.addEventListener) mq.addEventListener('change', update);
  else if (mq.addListener) mq.addListener(update);

  /* Pentru derulările făcute din cod (ex. clic pe o categorie din meniu):
     stabilește dinainte dacă header-ul va fi ascuns și nu-l mai schimba cât
     durează derularea, ca titlul secțiunii să ajungă exact sub bară. */
  window.MesoHeader = {
    enabled: function () { return mq.matches; },
    set: function (hidden, lockMs) {
      set(!!hidden && mq.matches);
      up = down = 0;
      lockUntil = Date.now() + (lockMs || 0);
    }
  };
})();
