(function () {
  const links = Array.from(document.querySelectorAll('.sidebar-cat'));
  const bar   = document.querySelector('.meniu-sidebar > nav');
  const prev  = document.querySelector('.meniu-sidebar__arrow--prev');
  const next  = document.querySelector('.meniu-sidebar__arrow--next');
  let scrollingFromClick = false;
  let scrollTimer = null;

  /* ---- Înapoi din pagina unui produs (sau reîncărcare): direct unde erai ----
     Browserul ar reveni singur la poziție, dar produsele apar abia după ce se
     încarcă products.json, iar cu scroll-behavior: smooth se vedea cum pagina
     derulează până acolo. Așa: poziția se salvează la plecare și se pune la
     loc dintr-odată, cu conținutul ascuns o clipă, apoi arătat lin. */
  const SCROLL_KEY = 'meniu:scrollY';
  const navEntry = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  const navType = navEntry ? navEntry.type : '';
  let savedY = NaN;
  try { savedY = parseFloat(sessionStorage.getItem(SCROLL_KEY)); } catch (e) {}
  let restoreY = (navType === 'back_forward' || navType === 'reload') && savedY > 0 ? savedY : null;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (restoreY !== null) {
    document.documentElement.classList.add('meniu-restoring');
    /* Plasă de siguranță: conținutul nu rămâne ascuns dacă ceva nu merge */
    setTimeout(function () { document.documentElement.classList.remove('meniu-restoring'); }, 2000);
  }

  window.addEventListener('pagehide', function () {
    try { sessionStorage.setItem(SCROLL_KEY, String(window.scrollY)); } catch (e) {}
  });

  function restoreScroll() {
    const root = document.documentElement;
    const y = Math.min(restoreY, root.scrollHeight - window.innerHeight);
    restoreY = null;
    if (window.MesoHeader && window.MesoHeader.enabled()) {
      const header = document.querySelector('.header');
      window.MesoHeader.set(y > (header ? header.offsetHeight : 0), 400);
    }
    root.style.scrollBehavior = 'auto';   /* fără animație de derulare */
    window.scrollTo(0, y);
    root.style.scrollBehavior = '';
    /* Produsele de deasupra și cele de pe ecran le-ai văzut deja: apar direct,
       fără efectul de intrare. „is-observed” le scoate din initScrollReveal
       (main.js), care rulează imediat după, pe același eveniment. */
    const limit = window.innerHeight;
    document.querySelectorAll('.reveal:not(.is-visible)').forEach(function (el) {
      if (el.getBoundingClientRect().top < limit) {
        el.classList.add('is-observed', 'is-visible', 'reveal-done');
      }
    });
    requestAnimationFrame(function () { root.classList.remove('meniu-restoring'); });
  }


  /* ---- Bara de categorii: mereu categorii întregi, niciuna tăiată ----
     Lățimea vizibilă se împarte exact la câte categorii încap (cel puțin
     --cat-min fiecare, din meniu.css), iar bara se derulează doar din
     categorie în categorie (săgeți, rotiță, tap pe o categorie). */
  let perView = links.length;   // câte categorii încap întregi
  let catW    = 0;              // lățimea unei categorii, px
  let target  = 0;              // indexul primei categorii vizibile (unde merge bara)
  let syncTimer = null;

  function layoutBar() {
    if (!bar || !links.length) return;
    const min = parseFloat(getComputedStyle(bar).getPropertyValue('--cat-min')) || 150;
    const w = bar.clientWidth;
    /* Pe telefon și tabletă (fără săgeți) se vede mereu și o bucată din
       următoarea categorie (jumătate din ea, PEEK), ca să se înțeleagă că bara
       continuă spre dreapta. */
    const PEEK = window.innerWidth < 900 ? 0.5 : 0;
    if (links.length * min <= w) {
      perView = links.length;
    } else {
      perView = Math.max(1, Math.min(links.length - 1, Math.floor(w / min - PEEK)));
    }
    /* Dacă încap toate, nu le întinde peste 200px — stau centrate */
    catW = perView >= links.length ? Math.min(w / links.length, 200) : w / (perView + PEEK);
    bar.style.setProperty('--cat-w', catW + 'px');
  }

  function firstVisible() {
    return catW ? Math.round(bar.scrollLeft / catW) : 0;
  }

  function scrollToIndex(i, smooth) {
    if (!bar) return;
    const maxFirst = Math.max(0, links.length - perView);
    target = Math.max(0, Math.min(maxFirst, i));
    bar.scrollTo({ left: target * catW, behavior: smooth === false ? 'auto' : 'smooth' });
  }

  /* Categoria activă vine pe prima poziție din stânga a barei. Când nu se
     poate (ultimele categorii), scrollToIndex se oprește la capăt și ea
     rămâne oricum vizibilă. Derulează doar bara, nu și pagina. */
  function showInBar(link) {
    if (!bar) return;
    scrollToIndex(links.indexOf(link));
  }

  function setActive(id, scrollBar) {
    links.forEach(l => {
      const active = l.dataset.section === id;
      l.classList.toggle('is-active', active);
      if (active && scrollBar) showInBar(l);
    });
  }


  /* ---- Legătura dintre bară și secțiunile din pagină ---- */

  /* Header fix + bara de categorii lipită sub el. Pe telefon header-ul pleacă
     la derulare în jos (js/header.js): atunci rămâne vizibilă doar fâșia lui
     de sus (bara de stare, în aplicația instalată), adică padding-top. */
  function getScrollOffset(headerHidden) {
    const header = document.querySelector('.header');
    const trackH = (document.querySelector('.meniu-sidebar-track') || { offsetHeight: 0 }).offsetHeight;
    if (!header) return trackH;
    const headerH = headerHidden ? parseFloat(getComputedStyle(header).paddingTop) || 0 : header.offsetHeight;
    return headerH + trackH;
  }

  /* Derulează la o secțiune. În jos header-ul pleacă, în sus revine: se
     hotărăște dinainte, ca titlul să ajungă exact sub bara de categorii. */
  function scrollToSection(target) {
    const top = target.getBoundingClientRect().top + window.scrollY;
    let hidden = false;
    if (window.MesoHeader && window.MesoHeader.enabled()) {
      hidden = top - getScrollOffset(false) > window.scrollY;
      window.MesoHeader.set(hidden, 1000);
    }
    window.scrollTo({ top: top - getScrollOffset(hidden), behavior: 'smooth' });
  }

  const observer = new IntersectionObserver(entries => {
    if (scrollingFromClick) return;
    entries.forEach(entry => {
      if (entry.isIntersecting) setActive(entry.target.id, true);
    });
  }, { rootMargin: '-30% 0px -60% 0px' });

  document.addEventListener('products:rendered', function () {
    document.querySelectorAll('.menu-section').forEach(s => observer.observe(s));

    if (restoreY !== null) {
      restoreScroll();
    } else if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        setActive(target.id, true);
        requestAnimationFrame(function () {
          scrollToSection(target);
        });
      }
    }
  });

  links.forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      setActive(link.dataset.section, true);
      scrollingFromClick = true;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrollingFromClick = false; }, 800);
      scrollToSection(target);
    });
  });


  /* ---- Derularea barei ---- */
  if (!bar) return;

  /* Săgeata e activă (roșie) cât mai e ceva de derulat în direcția ei,
     inactivă (gri) la capăt. Dacă încape tot, amândouă dispar. */
  function updateArrows() {
    if (!prev || !next) return;
    const max = bar.scrollWidth - bar.clientWidth;
    prev.hidden = next.hidden = max <= 2;
    prev.disabled = bar.scrollLeft <= 2;
    next.disabled = bar.scrollLeft >= max - 2;
  }

  /* Săgețile mută bara cu câte o categorie la fiecare apăsare */
  if (prev && next) {
    prev.addEventListener('click', () => scrollToIndex(target - 1));
    next.addEventListener('click', () => scrollToIndex(target + 1));
  }

  /* După orice derulare (inclusiv cu degetul, unde oprirea o face
     scroll-snap), ține minte de unde începe bara acum */
  bar.addEventListener('scroll', () => {
    updateArrows();
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { target = firstVisible(); }, 150);
  }, { passive: true });

  function relayout() {
    layoutBar();
    scrollToIndex(target, false);
    updateArrows();
  }

  window.addEventListener('resize', relayout);
  window.addEventListener('load', relayout);   // după ce s-au încărcat pozele
  relayout();

  /* Rotița mouse-ului peste bară: o categorie la fiecare „clic” de rotiță.
     La capete (sau dacă totul încape) lasă pagina să se deruleze normal.
     Gesturile orizontale de pe trackpad merg nativ, cu scroll-snap. */
  let wheelAcc = 0;
  let wheelLockUntil = 0;
  bar.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const max = bar.scrollWidth - bar.clientWidth;
    if (max <= 1) return;
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;   // Firefox: rânduri, nu pixeli
    if ((delta < 0 && target <= 0) || (delta > 0 && bar.scrollLeft >= max - 1 && target >= links.length - perView)) return;
    e.preventDefault();
    if (Date.now() < wheelLockUntil) return;
    wheelAcc += delta;
    if (Math.abs(wheelAcc) < 30) return;
    scrollToIndex(target + Math.sign(wheelAcc));
    wheelAcc = 0;
    wheelLockUntil = Date.now() + 180;
  }, { passive: false });

})();
