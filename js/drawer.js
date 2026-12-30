/* ================================================
   MENIUL LATERAL (doar pe telefon și tabletă)
   Butonul din stânga header-ului deschide un panou care intră din
   stânga și împinge pagina spre dreapta, cu tot ce era pe pagina „Mai mult”. Se închide cu X, cu o
   atingere pe zona întunecată, cu Escape sau trăgând panoul spre stânga.
   Pe desktop nu apare: acolo linkurile sunt în header și în footer.
   ================================================ */
(function () {
  'use strict';

  /* Safari pe iPhone/iPad, deschis ca site (nu ca aplicație instalată):
     doar acolo fâșia neagră de sus are nevoie de 12px (vezi css/more.css). */
  (function () {
    var ua = navigator.userAgent || '';
    var ios = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    /* GestureEvent există doar în WebKit-ul de pe iPhone/iPad, nu și când
       Chrome pe calculator imită un iPhone (acolo fâșia nu are rost) */
    ios = ios && typeof window.GestureEvent !== 'undefined';
    var app = navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (ios && !app) document.documentElement.classList.add('ios-browser');
  })();

  var mq = window.matchMedia('(max-width: 899px)');
  var EN = (document.documentElement.lang || '').indexOf('en') === 0;
  /* Paginile engleze au aceleași nume, în folderul en/. Linkurile spre pagini
     rămân în folderul lor; imaginile sunt cu un folder mai sus, iar data-root
     („../”, pe <html>) duce acolo. */
  var P = document.documentElement.dataset.root || '';
  var PAGE = location.pathname.split('/').pop() || 'index.html';

  /* Schimbarea limbii (aici și în header): aceeași pagină, cu tot cu ce era
     deschis pe ea (?id= la produs, ?form= la contact, #r54 pe hartă) */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[hreflang]');
    if (a) a.href = a.href.split(/[?#]/)[0] + location.search + location.hash;
  }, true);

  var T = EN ? {
    open: 'Open menu', close: 'Close menu', title: 'More',
    g1: 'Mesopotamia', about: 'About us', career: 'Careers',
    lang: 'Română', langHref: P + PAGE, langCode: 'ro',
    g2: 'Help', nutri: 'Nutritional values', feedback: 'Feedback',
    g3: 'Legal', privacy: 'Privacy policy', cookies: 'Cookie policy', terms: 'Terms and conditions',
    g4: 'Follow us',
    sal: 'Alternative Dispute Resolution', sol: 'Online Dispute Resolution',
    copy: '© 2026 Mesopotamia.ro. All rights reserved.'
  } : {
    open: 'Deschide meniul', close: 'Închide meniul', title: 'Mai mult',
    g1: 'Mesopotamia', about: 'Despre noi', career: 'Carieră',
    lang: 'English', langHref: 'en/' + PAGE, langCode: 'en',
    g2: 'Ajutor', nutri: 'Valori nutriționale', feedback: 'Sugestii și reclamații',
    g3: 'Legal', privacy: 'Politica de confidențialitate', cookies: 'Politica Cookies', terms: 'Termeni și condiții',
    g4: 'Urmărește-ne',
    sal: 'Soluționarea Alternativă a Litigiilor', sol: 'Soluționarea Online a Litigiilor',
    copy: '© 2026 Mesopotamia.ro. Toate drepturile rezervate.'
  };

  var NUTRI = 'https://www.mesopotamia.ro/wp-content/uploads/2026/12/Valori-Nutritionale-Mesopotamia-16.12.2026.pdf';

  /* Aceleași iconițe Phosphor (fill) ca în footer */
  var SOCIAL = [
    ['https://www.facebook.com/mesopotamia.ro', 'Facebook', 'M232,128a104.16,104.16,0,0,1-91.55,103.26,4,4,0,0,1-4.45-4V152h24a8,8,0,0,0,8-8.53,8.17,8.17,0,0,0-8.25-7.47H136V112a16,16,0,0,1,16-16h16a8,8,0,0,0,8-8.53A8.17,8.17,0,0,0,167.73,80H152a32,32,0,0,0-32,32v24H96a8,8,0,0,0-8,8.53A8.17,8.17,0,0,0,96.27,152H120v75.28a4,4,0,0,1-4.44,4A104.15,104.15,0,0,1,24.07,124.09c2-54,45.74-97.9,99.78-100A104.12,104.12,0,0,1,232,128Z'],
    ['https://www.instagram.com/mesopotamia.ro/', 'Instagram', 'M176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24ZM128,176a48,48,0,1,1,48-48A48.05,48.05,0,0,1,128,176Zm60-96a12,12,0,1,1,12-12A12,12,0,0,1,188,80Zm-28,48a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z'],
    ['https://www.tiktok.com/@mesopotamia.ro', 'TikTok', 'M232,80v40a8,8,0,0,1-8,8,103.25,103.25,0,0,1-48-11.71V156a76,76,0,0,1-152,0c0-36.9,26.91-69.52,62.6-75.88A8,8,0,0,1,96,88v42.69a8,8,0,0,1-4.57,7.23A20,20,0,1,0,120,156V24a8,8,0,0,1,8-8h40a8,8,0,0,1,8,8,48.05,48.05,0,0,0,48,48A8,8,0,0,1,232,80Z'],
    ['https://www.linkedin.com/company/mesopotamia-romania', 'LinkedIn', 'M216,24H40A16,16,0,0,0,24,40V216a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V40A16,16,0,0,0,216,24ZM96,176a8,8,0,0,1-16,0V112a8,8,0,0,1,16,0ZM88,96a12,12,0,1,1,12-12A12,12,0,0,1,88,96Zm96,80a8,8,0,0,1-16,0V140a20,20,0,0,0-40,0v36a8,8,0,0,1-16,0V112a8,8,0,0,1,15.79-1.78A36,36,0,0,1,184,140Z']
  ];

  function row(href, icon, label, ext, extra) {
    return '<a href="' + href + '" class="more__row"' +
      (ext ? ' target="_blank" rel="noopener"' : '') + (extra || '') + '>' +
      '<span class="more__ico"><i class="ph-bold ' + icon + '" aria-hidden="true"></i></span>' +
      '<span class="more__txt">' + label + '</span>' +
      '<i class="ph-bold ' + (ext ? 'ph-arrow-up-right' : 'ph-caret-right') + ' more__go" aria-hidden="true"></i></a>';
  }

  function group(id, label, body) {
    return '<section class="more__group" aria-labelledby="' + id + '">' +
      '<h2 class="more__label" id="' + id + '">' + label + '</h2>' + body + '</section>';
  }

  function build() {
    var social = SOCIAL.map(function (s) {
      return '<a href="' + s[0] + '" target="_blank" rel="noopener" aria-label="' + s[1] + '">' +
        '<svg fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="' + s[2] + '"/></svg></a>';
    }).join('');

    var el = document.createElement('div');
    el.className = 'drawer';
    el.id = 'mesoDrawer';
    el.hidden = true;
    el.innerHTML =
      '<div class="drawer__backdrop"></div>' +
      '<div class="drawer__panel" role="dialog" aria-modal="true" aria-label="' + T.title + '" tabindex="-1">' +
        '<div class="drawer__head">' +
          '<a href="index.html" class="drawer__logo">' +
            '<img src="' + P + 'icons/LogoMesopotamia_lightmode.svg" alt="Mesopotamia" width="150" height="20"></a>' +
          '<button type="button" class="drawer__close" aria-label="' + T.close + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="drawer__scroll">' +
          group('drwG1', T.g1, '<div class="more__list">' +
            row('index.html#despre', 'ph-info', T.about) +
            row('cariera.html', 'ph-briefcase', T.career) +
            row(T.langHref, 'ph-globe', T.lang, false, ' lang="' + T.langCode + '" hreflang="' + T.langCode + '"') +
          '</div>') +
          group('drwG2', T.g2, '<div class="more__list">' +
            row(NUTRI, 'ph-file-text', T.nutri, true) +
            row('contact.html?form=sesizari', 'ph-chat-circle-dots', T.feedback) +
          '</div>') +
          group('drwG3', T.g3, '<div class="more__list">' +
            row('privacy.html', 'ph-shield-check', T.privacy) +
            row('cookies.html', 'ph-cookie', T.cookies) +
            row('termeni.html', 'ph-scroll', T.terms) +
            row('https://anpc.ro/', 'ph-scales', 'ANPC', true) +
          '</div>') +
          group('drwG4', T.g4, '<div class="more__social">' + social + '</div>') +
          '<div class="more__foot">' +
            '<div class="more__anpc">' +
              '<a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="nofollow"><img src="' + P + 'icons/anpc-sal.webp" width="600" height="149" alt="' + T.sal + '" loading="lazy"></a>' +
              '<a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="nofollow"><img src="' + P + 'icons/anpc-sol.svg" width="600" height="149" alt="' + T.sol + '" loading="lazy"></a>' +
            '</div>' +
            '<p>' + T.copy + '<br>SC SET-CORPORATION SRL · J33/838/2011 · RO 29084042</p>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  function init() {
    var host = document.querySelector('.header .nav') || document.querySelector('#nav .nav__in');
    if (!host) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'drawer-btn';
    btn.setAttribute('aria-label', T.open);
    btn.setAttribute('aria-controls', 'mesoDrawer');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>';
    host.insertBefore(btn, host.firstChild);

    var drawer = null, panel, scroller, backdrop, closeBtn;
    var isOpen = false, closeTimer = 0;
    var root = document.documentElement;

    function ensure() {
      if (drawer) return;
      drawer = build();
      panel = drawer.querySelector('.drawer__panel');
      backdrop = drawer.querySelector('.drawer__backdrop');
      closeBtn = drawer.querySelector('.drawer__close');
      scroller = drawer.querySelector('.drawer__scroll');

      backdrop.addEventListener('click', function () { close(); });
      closeBtn.addEventListener('click', function () { close(); });

      /* Link spre aceeași pagină (ex. #despre pe Acasă): panoul se închide,
         apoi browserul derulează la secțiune */
      panel.addEventListener('click', function (e) {
        var a = e.target.closest('a');
        if (!a || a.target === '_blank') return;
        var url = new URL(a.href, location.href);
        if (url.pathname === location.pathname && url.search === location.search && url.hash) close(true);
      });

      panel.addEventListener('keydown', trapFocus);
      bindSwipe();
    }

    function open() {
      if (isOpen || !mq.matches) return;
      ensure();
      clearTimeout(closeTimer);
      isOpen = true;
      drawer.hidden = false;
      scroller.scrollTop = 0;             /* lista pornește mereu de sus */
      root.classList.add('drawer-anim');  /* pagina alunecă spre dreapta odată cu panoul */
      void drawer.offsetWidth;            /* pornește tranziția de la poziția închisă */
      drawer.classList.add('is-open');
      root.classList.add('drawer-is-open');
      btn.setAttribute('aria-expanded', 'true');
      panel.focus({ preventScroll: true });
    }

    function close(instant) {
      if (!isOpen) return;
      isOpen = false;
      panel.style.transform = '';
      panel.style.transition = '';
      backdrop.style.opacity = '';
      backdrop.style.transition = '';
      root.classList.remove('drawer-drag');
      root.style.removeProperty('--drawer-dx');
      drawer.classList.remove('is-open');
      root.classList.remove('drawer-is-open');
      btn.setAttribute('aria-expanded', 'false');
      if (instant) { drawer.hidden = true; root.classList.remove('drawer-anim'); return; }
      if (drawer.contains(document.activeElement)) btn.focus({ preventScroll: true });
      closeTimer = setTimeout(function () {
        if (isOpen) return;
        drawer.hidden = true;
        root.classList.remove('drawer-anim');
      }, 380);
    }

    function trapFocus(e) {
      if (e.key !== 'Tab') return;
      var f = panel.querySelectorAll('a[href], button');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    /* Tras spre stânga: panoul urmează degetul; peste un sfert din lățime
       sau cu o mișcare rapidă se închide, altfel revine la loc. */
    function bindSwipe() {
      var x0 = 0, y0 = 0, t0 = 0, dx = 0, axis = null, w = 1, tracking = false;

      function start(e) {
        if (e.touches.length !== 1) return;
        tracking = true; axis = null; dx = 0;
        x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
        w = panel.offsetWidth || 1;
      }

      function move(e) {
        if (!tracking) return;
        var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
        if (axis === null) {
          if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
          axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
          if (axis === 'x') {
            panel.style.transition = 'none';
            backdrop.style.transition = 'none';
            root.classList.add('drawer-drag');
          }
        }
        if (axis !== 'x') return;
        e.preventDefault();
        dx = Math.min(0, mx);
        panel.style.transform = 'translate3d(' + dx + 'px,0,0)';
        root.style.setProperty('--drawer-dx', dx + 'px');   /* pagina vine după panou */
        backdrop.style.opacity = String(Math.max(0, 1 + dx / w));
      }

      function end() {
        if (!tracking) return;
        tracking = false;
        if (axis !== 'x') return;
        var fast = dx / Math.max(1, Date.now() - t0) < -0.5;
        if (dx < -w * 0.25 || (fast && dx < -30)) {
          close();
        } else {
          root.classList.remove('drawer-drag');
          root.style.removeProperty('--drawer-dx');
          panel.style.transition = '';
          backdrop.style.transition = '';
          panel.style.transform = '';
          backdrop.style.opacity = '';
        }
      }

      [panel, backdrop].forEach(function (el) {
        el.addEventListener('touchstart', start, { passive: true });
        el.addEventListener('touchmove', move, { passive: false });
        el.addEventListener('touchend', end);
        el.addEventListener('touchcancel', end);
      });

      /* Pe zona întunecată pagina din spate nu se derulează */
      backdrop.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
      backdrop.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
    }

    btn.addEventListener('click', open);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) close();
    });

    /* Trecut pe desktop cu panoul deschis: se închide */
    var onMq = function () { if (!mq.matches) close(true); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq);

    /* Înapoi pe o pagină lăsată cu panoul deschis: pagina revine închisă */
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) close(true);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
