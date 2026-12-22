/* ================================================
   MESOPOTAMIA: loader.js
   Ecranul de încărcare al paginilor grele (Acasă, Meniu, Produs,
   Locații). Se pune imediat după </header>, ca script obișnuit:

     <script src="js/loader.js?v=1" data-wait="products:rendered"></script>

   data-wait  evenimente (pe document) pe care le așteaptă, separate
              prin spațiu, de ex. când pagina și-a desenat produsele.
   data-dark  fundal negru (pe paginile care încep cu un hero întunecat).

   Cum se comportă:
   - acoperă pagina de sub header (header-ul și bara de jos rămân la
     vedere), cu aceeași culoare ca fundalul paginii;
   - semnul „meso” apare doar dacă încărcarea durează peste SHOW_AFTER;
     pe o pagină rapidă se vede doar o trecere lină, fără să clipească;
   - pleacă după ce: s-a citit pagina, au venit evenimentele din
     data-wait, fonturile, și pozele și video-urile din primul ecran;
   - după MAX_WAIT pleacă oricum, iar CSS-ul îl stinge singur după 9 s
     dacă scriptul s-a oprit din vreun motiv.
   ================================================ */
(function () {
  var script = document.currentScript;
  if (!script || !window.Promise) return;

  var SHOW_AFTER = 350;  /* ms până apare semnul */
  var MIN_SHOWN = 650;   /* ms cât stă semnul măcar, odată apărut */
  var MAX_WAIT = 6000;   /* ms după care pagina apare oricum */

  /* Previzualizare: cu ?loader la adresă (ex. meniu.html?loader) apare
     imediat și stă 5 secunde, oricât de repede s-ar încărca pagina */
  if (/[?&]loader(=|&|$)/.test(location.search)) {
    SHOW_AFTER = 0;
    MIN_SHOWN = 5000;
  }

  var dark = script.hasAttribute('data-dark');
  var waits = (script.getAttribute('data-wait') || '').split(/\s+/).filter(Boolean);
  var en = /^en/i.test(document.documentElement.lang || '');


  /* ------------------------------------------------
     1. STIL
     ------------------------------------------------ */
  var css =
    '.meso-loader{position:fixed;left:0;right:0;top:var(--meso-loader-top,0px);bottom:var(--meso-loader-bottom,0px);z-index:990;' +
      'display:grid;place-items:center;background:#F8F8F8;transition:opacity .4s ease;' +
      'animation:meso-loader-bail .4s ease 9s forwards}' +
    '.meso-loader--dark{background:#0B0B0B}' +
    '.meso-loader.is-done{opacity:0;pointer-events:none}' +
    '.meso-loader__mark{display:block;width:clamp(132px,15vw,190px);height:auto;overflow:visible;' +
      'opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .5s cubic-bezier(.2,.8,.2,1)}' +
    '.meso-loader.is-slow .meso-loader__mark{opacity:1;transform:none}' +
    '.meso-loader__mark .l{fill:#0B0B0B}' +
    '.meso-loader--dark .meso-loader__mark .l{fill:#FFFFFF}' +
    '.meso-loader__mark .sq{fill:#E3282C}' +
    '.meso-loader__mark .l,.meso-loader__mark .sq{transform-box:fill-box;transform-origin:50% 100%}' +
    '.meso-loader.is-slow .l{animation:meso-loader-wave 1.5s cubic-bezier(.45,0,.55,1) infinite;' +
      'animation-delay:calc(var(--i) * .1s)}' +
    '.meso-loader.is-slow .sq{animation:meso-loader-hop 1.5s cubic-bezier(.45,0,.55,1) .45s infinite}' +
    '.meso-loader__sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '@keyframes meso-loader-wave{0%,45%,100%{transform:none}22%{transform:translateY(-10%)}}' +
    '@keyframes meso-loader-hop{0%,60%,100%{transform:none}8%{transform:scale(1.2,.8)}' +
      '30%{transform:translateY(-130%) scale(.92,1.08)}50%{transform:none}55%{transform:scale(1.12,.88)}}' +
    '@keyframes meso-loader-bail{to{opacity:0;visibility:hidden}}' +
    '@media (prefers-reduced-motion:reduce){' +
      '.meso-loader.is-slow .l,.meso-loader.is-slow .sq{animation:none}' +
      '.meso-loader.is-slow .sq{animation:meso-loader-blink 1.2s ease-in-out infinite}' +
      '@keyframes meso-loader-blink{50%{opacity:.35}}}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);


  /* ------------------------------------------------
     2. ELEMENTUL (wordmark-ul „meso.” din footer)
     ------------------------------------------------ */
  var el = document.createElement('div');
  el.className = 'meso-loader' + (dark ? ' meso-loader--dark' : '');
  el.setAttribute('role', 'status');
  el.innerHTML =
    '<svg class="meso-loader__mark" viewBox="0 0 1559.1 394.8" aria-hidden="true">' +
      '<path class="l" style="--i:0" d="M0,378.7V8.1h118.8l71.3,252.7L260.6,8.1h119v370.4h-73.8V86.8l-78.1,291.7h-76.3L73.6,86.8v291.7H0v.2Z"/>' +
      '<path class="l" style="--i:1" d="M649.5,284l84,13.1c-10.8,29-27.8,50.9-51.1,66-23.3,15.1-52.5,22.7-87.3,22.7-55.4,0-96.3-17-122.9-50.9-20.9-27.2-31.5-61.5-31.5-103s13.7-88.3,41.3-116.3c27.6-28,62.4-42.1,104.5-42.1s84.8,14.7,112.2,44c27.4,29.4,40.5,74.4,39.3,134.9h-211c.6,23.5,7.4,41.7,20.4,54.6,12.9,12.9,29.2,19.6,48.5,19.6s24.3-3.3,33.3-10.2c9-6.7,15.9-17.6,20.4-32.7v.2ZM654.4,204.1c-.6-22.9-6.9-40.3-18.8-52.3-11.9-11.9-26.6-17.8-43.9-17.8s-33.5,6.3-45.6,18.8c-11.9,12.5-17.8,29.6-17.6,51.1h125.9v.2Z"/>' +
      '<path class="l" style="--i:2" d="M775.8,293.9l84.6-12.1c3.5,15.5,11,27,21.9,35,11,8,26.4,11.9,46.2,11.9s38.2-3.7,49.1-11.2c7.4-5.3,11.2-12.3,11.2-21.1s-2-11-6.1-14.9c-4.1-3.7-13.5-7.2-28.2-10.4-67.9-14.1-111-26.8-129.2-38.6-25.3-16.1-37.8-38.6-37.8-67.1s11-47.6,32.7-65.2c21.7-17.6,55.6-26.4,101.2-26.4s76,6.7,97.1,20c21.1,13.3,35.8,33.1,43.9,59.1l-79.5,13.7c-3.3-11.6-9.8-20.6-19.4-26.8-9.6-6.3-23.1-9.2-40.5-9.2s-38,2.9-47.6,8.8c-6.5,4.1-9.6,9.4-9.6,16.1s2.7,10.4,8.4,14.3c7.6,5.3,33.9,12.7,78.7,22.1,44.8,9.4,76.2,21.3,94,35.2,17.6,14.1,26.4,33.7,26.4,58.7s-12.1,50.9-36.6,70.7c-24.5,19.8-60.5,29.6-108.3,29.6s-77.7-8.2-103-24.7c-25.3-16.4-41.9-39-49.5-67.1l-.2-.4Z"/>' +
      '<path class="l" style="--i:3" d="M1126,225.6c0-26.2,6.9-51.7,20.8-76.2,13.7-24.5,33.3-43.3,58.5-56.2,25.3-12.9,53.4-19.4,84.8-19.4,48.2,0,87.7,14.7,118.4,44,30.7,29.4,46.2,66.4,46.2,111.2s-15.5,82.6-46.6,112.4c-31.1,29.8-70.3,44.6-117.3,44.6s-57-6.3-83.4-18.6c-26.4-12.3-46.6-30.5-60.3-54.4-13.7-23.9-20.8-53.1-20.8-87.3l-.4-.2ZM1212.4,229.7c0,29.6,7.4,52.3,22.5,68.1,15.1,15.9,33.5,23.7,55.4,23.7s40.3-7.8,55.2-23.7c14.9-15.7,22.3-38.6,22.3-68.7s-7.4-51.7-22.3-67.5c-14.9-15.7-33.3-23.7-55.2-23.7s-40.5,7.8-55.4,23.7c-14.9,15.9-22.5,38.4-22.5,68.1Z"/>' +
      '<rect class="sq" style="--i:5" x="1474.9" y="310.6" width="84.2" height="84.2"/>' +
    '</svg>' +
    '<span class="meso-loader__sr">' + (en ? 'Loading' : 'Se încarcă') + '</span>';
  script.parentNode.insertBefore(el, script.nextSibling);

  /* Între header și bara de jos (pe telefon), oricât de înalte ar fi
     pe ecranul ăsta. Bara de jos apare în pagină abia mai târziu, deci
     se măsoară din nou când s-a citit toată pagina. */
  function place() {
    var header = document.querySelector('body > header');
    var nav = document.querySelector('.nav-bottom');
    var top = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0;
    var bottom = 0;
    if (nav) {
      var r = nav.getBoundingClientRect();
      if (r.height) bottom = Math.max(0, Math.round(window.innerHeight - r.top));
    }
    el.style.setProperty('--meso-loader-top', top + 'px');
    el.style.setProperty('--meso-loader-bottom', bottom + 'px');
  }
  place();
  window.addEventListener('resize', place);


  /* ------------------------------------------------
     3. CÂND PLEACĂ
     ------------------------------------------------ */
  var start = Date.now();
  var slowAt = 0;
  var finished = false;

  var slowTimer = setTimeout(function () {
    slowAt = Date.now();
    el.classList.add('is-slow');
  }, SHOW_AFTER);
  var capTimer = setTimeout(finish, MAX_WAIT);

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(slowTimer);
    clearTimeout(capTimer);
    var hold = slowAt ? Math.max(0, slowAt + MIN_SHOWN - Date.now()) : 0;
    setTimeout(function () {
      el.classList.add('is-done');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        window.removeEventListener('resize', place);
      }, 450);
    }, hold);
  }

  /* Întors pe pagină din istoric: nu mai are ce aștepta */
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) finish();
  });

  /* Ascultăm evenimentele paginii de acum, ca să nu ratăm niciunul */
  var events = waits.map(function (name) {
    return new Promise(function (resolve) {
      document.addEventListener(name, resolve, { once: true });
    });
  });

  function domReady() {
    return new Promise(function (resolve) {
      if (document.readyState !== 'loading') resolve();
      else document.addEventListener('DOMContentLoaded', resolve, { once: true });
    });
  }

  function fontsReady() {
    return document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : null;
  }

  function settles(media, ok) {
    return new Promise(function (resolve) {
      media.addEventListener(ok, resolve, { once: true });
      media.addEventListener('error', resolve, { once: true });
    });
  }

  /* Pozele și video-urile (cu autoplay) din primul ecran */
  function firstScreenMedia() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var list = [];
    var media = document.querySelectorAll('img, video');
    for (var i = 0; i < media.length; i++) {
      var m = media[i];
      var r = m.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) continue;
      if (m.tagName === 'IMG') {
        if (!m.complete) list.push(settles(m, 'load'));
      } else if (m.autoplay && m.readyState < 2) {
        list.push(settles(m, 'loadeddata'));
      }
    }
    return Promise.all(list);
  }

  domReady()
    .then(function () { place(); return Promise.all(events); })
    .then(function () { return Promise.all([fontsReady(), firstScreenMedia()]); })
    .then(finish, finish);
})();
