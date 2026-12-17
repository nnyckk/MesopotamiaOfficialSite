(function () {
  const links = Array.from(document.querySelectorAll('.sidebar-cat'));
  const bar   = document.querySelector('.meniu-sidebar > nav');
  const prev  = document.querySelector('.meniu-sidebar__arrow--prev');
  const next  = document.querySelector('.meniu-sidebar__arrow--next');
  let scrollingFromClick = false;
  let scrollTimer = null;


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
    perView = Math.max(1, Math.min(links.length, Math.floor(w / min)));
    /* Dacă încap toate, nu le întinde peste 200px — stau centrate */
    catW = perView >= links.length ? Math.min(w / links.length, 200) : w / perView;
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

  /* Header fix + bara de categorii lipită sub el */
  function getScrollOffset() {
    const headerH = (document.querySelector('.header') || { offsetHeight: 0 }).offsetHeight;
    const trackH  = (document.querySelector('.meniu-sidebar-track') || { offsetHeight: 0 }).offsetHeight;
    return headerH + trackH;
  }

  const observer = new IntersectionObserver(entries => {
    if (scrollingFromClick) return;
    entries.forEach(entry => {
      if (entry.isIntersecting) setActive(entry.target.id, true);
    });
  }, { rootMargin: '-30% 0px -60% 0px' });

  document.addEventListener('products:rendered', function () {
    document.querySelectorAll('.menu-section').forEach(s => observer.observe(s));

    if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        setActive(target.id, true);
        requestAnimationFrame(function () {
          const offset = target.getBoundingClientRect().top + window.scrollY - getScrollOffset();
          window.scrollTo({ top: offset, behavior: 'smooth' });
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
      const offset = target.getBoundingClientRect().top + window.scrollY - getScrollOffset();
      window.scrollTo({ top: offset, behavior: 'smooth' });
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
