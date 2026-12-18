(function () {
  const main = document.getElementById('meniuContent');
  if (!main) return;

  var _categories = [];

  /* Săgeata din cerc de sub poză — aceeași ca pe cardurile de pe Acasă */
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  /* Escapează text pentru inserare sigură în HTML (previne ruperea
     markup-ului dacă un nume/descriere conține <, >, ", & sau '). */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  fetch('data/products.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      _categories = data.categories;
      renderCategories(data.categories);
      document.dispatchEvent(new CustomEvent('products:rendered'));
      initModal();
    })
    .catch(function (err) {
      console.error('Nu s-a putut încărca products.json:', err);
    });

  function renderCategories(categories) {
    main.innerHTML = categories.map(function (cat, ci) {
      return renderSection(cat, ci);
    }).join('');
  }

  function renderSection(cat, ci) {
    var products = cat.products.map(function (p, pi) {
      return renderCard(p, ci, pi);
    }).join('');

    return '<section class="menu-section" id="' + esc(cat.id) + '" aria-labelledby="title-' + esc(cat.id) + '">' +
      '<h2 class="menu-section__title" id="title-' + esc(cat.id) + '">' + esc(cat.title) + '</h2>' +
      '<div class="product-grid">' + products + '</div>' +
      '</section>';
  }

  function renderCard(p, ci, pi) {
    var displayWeight, displayPrice;
    if (p.variants && p.variants.length) {
      displayWeight = p.variants[0].weight;
      displayPrice = p.variants[0].price;
    } else {
      displayWeight = p.weight;
      displayPrice = p.price;
    }
    return '<div class="product-card reveal" data-cat="' + ci + '" data-prod="' + pi + '" role="button" tabindex="0" aria-label="' + esc(p.name) + '">' +
      '<div class="product-card__img-wrap">' +
      '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" class="product-card__img" loading="lazy">' +
      (p.promotie ? '<span class="product-card__promo-tag">PROMOȚIE</span>' : '') +
      '</div>' +
      '<div class="product-card__info">' +
      '<div class="product-card__row">' +
      '<h3 class="product-card__name">' + esc(p.name) + '</h3>' +
      '<span class="product-card__go" aria-hidden="true">' + ARROW + '</span>' +
      '</div>' +
      /* Fără descriere pe card (e în modal, la ingrediente): doar prețul, apoi gramajul */
      '<div class="product-card__meta">' +
      '<span class="product-card__price">' + esc(displayPrice) + '</span>' +
      '<span class="product-card__weight">' + esc(displayWeight) + '</span>' +
      '</div>' +
      '</div>' +
      '</div>';
  }


  /* ---- Modal ---- */

  /* Referințe DOM ale modalului, cache-uite o singură dată la init. */
  var M = {};

  function cacheModalRefs() {
    [
      'productModal', 'modalImg', 'modalName', 'modalMeats', 'modalVariants', 'modalWeight',
      'modalPrice', 'modalIngredientsSection', 'modalIngredients',
      'modalAllergensSection', 'modalAllergens', 'modalNutritionalSection',
      'modalNutriBody', 'modalClose'
    ].forEach(function (id) { M[id] = document.getElementById(id); });
  }

  /* Valori nutriționale: deschidere animată (înălțime + rânduri care urcă),
     în același ritm ca animațiile de pe Acasă — cubic-bezier(.2,.8,.2,1). */
  var EASE = 'cubic-bezier(.2,.8,.2,1)';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function resetNutri() {
    var det = M.modalNutritionalSection;
    if (det._anim) { det._anim.cancel(); det._anim = null; }
    det.classList.remove('is-closing');
    det.open = false;
  }

  function initNutriToggle() {
    var det = M.modalNutritionalSection;
    var sum = det && det.querySelector('summary');
    var body = det && det.querySelector('.product-modal__nutri-body');
    if (!sum || !body) return;

    sum.addEventListener('click', function (e) {
      if (reduceMotion.matches || !body.animate) return; /* comportament nativ */
      e.preventDefault();

      var opening = !det.open || det.classList.contains('is-closing');
      var from = det.open ? body.getBoundingClientRect().height : 0;
      if (det._anim) det._anim.cancel();

      det.open = true;
      det.classList.toggle('is-closing', !opening);
      var to = opening ? body.scrollHeight : 0;

      var anim = body.animate(
        { height: [from + 'px', to + 'px'] },
        { duration: opening ? 560 : 380, easing: EASE }
      );
      det._anim = anim;
      anim.onfinish = function () {
        det._anim = null;
        det.classList.remove('is-closing');
        if (!opening) { det.open = false; return; }
        /* Dacă tabelul a ieșit sub marginea modalului, îl aducem în vedere */
        var scroller = det.closest('.product-modal__body');
        var over = det.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
        if (over > 0) scroller.scrollBy({ top: over + 8, behavior: 'smooth' });
      };
    });
  }

  function initModal() {
    cacheModalRefs();
    var overlay = M.productModal;
    if (!overlay) return;
    initNutriToggle();

    main.addEventListener('click', function (e) {
      var card = e.target.closest('.product-card');
      if (!card) return;
      openModal(getProduct(card));
    });

    main.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.product-card');
      if (!card) return;
      e.preventDefault();
      openModal(getProduct(card));
    });

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });

    M.modalClose.addEventListener('click', closeModal);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) closeModal();
    });

    initSwipeToDismiss(overlay);
  }

  function initSwipeToDismiss(overlay) {
    var modal   = overlay.querySelector('.product-modal');
    var body    = overlay.querySelector('.product-modal__body');
    var imgWrap = overlay.querySelector('.product-modal__img-wrap');
    var handle  = overlay.querySelector('.product-modal__handle');
    var startY = 0;
    var currentY = 0;
    var dragging = false;
    var fromTop = false;

    modal.addEventListener('touchstart', function (e) {
      var t = e.target;
      fromTop = imgWrap.contains(t) || (handle && handle.contains(t));
      if (!fromTop && body.scrollTop > 0) return;
      startY = e.touches[0].clientY;
      currentY = startY;
      dragging = true;
      modal.style.transition = 'none';
    }, { passive: true });

    modal.addEventListener('touchmove', function (e) {
      if (!dragging) return;
      currentY = e.touches[0].clientY;
      var diff = Math.max(0, currentY - startY);
      modal.style.transform = 'translateY(' + diff + 'px)';
    }, { passive: true });

    modal.addEventListener('touchend', function () {
      if (!dragging) return;
      dragging = false;
      var diff = currentY - startY;
      modal.style.transition = '';
      if (diff > 100) {
        modal.style.transform = '';
        closeModal();
      } else {
        modal.style.transform = 'translateY(0)';
        setTimeout(function () { modal.style.transform = ''; }, 300);
      }
    });

    modal.addEventListener('touchcancel', function () {
      if (!dragging) return;
      dragging = false;
      modal.style.transition = '';
      modal.style.transform = 'translateY(0)';
      setTimeout(function () { modal.style.transform = ''; }, 300);
    });
  }

  function getProduct(card) {
    var ci = parseInt(card.dataset.cat, 10);
    var pi = parseInt(card.dataset.prod, 10);
    return _categories[ci].products[pi];
  }

  /* Comutator tip slider: pastila colorată alunecă sub opțiunea aleasă.
     onSelect primește opțiunea; prima e aleasă la deschidere. */
  function renderSwitch(box, options, onSelect) {
    box.innerHTML = '';
    box.hidden = !(options && options.length);
    if (box.hidden) return;

    box.style.setProperty('--n', options.length);
    var thumb = document.createElement('span');
    thumb.className = 'modal-switch__thumb';
    box.appendChild(thumb);

    var btns = options.map(function (opt, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'modal-switch__btn';
      btn.textContent = opt.label;
      btn.addEventListener('click', function () { select(i); });
      box.appendChild(btn);
      return btn;
    });

    function select(i) {
      thumb.style.transform = 'translateX(' + i * 100 + '%)';
      btns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      onSelect(options[i]);
    }
    select(0);
  }

  /* Poza crește cu mărimea aleasă: cea mai mică la 84%, cea mai mare la 100%.
     La creștere sare puțin peste și revine (is-growing, în CSS). */
  var _imgScale = 1;
  function setImgScale(scale, animate) {
    var img = M.modalImg;
    img.classList.toggle('is-growing', animate && scale > _imgScale);
    img.style.transition = animate ? '' : 'none';
    img.style.transform = 'scale(' + scale + ')';
    if (!animate) {
      img.getBoundingClientRect(); /* aplică mărimea pe loc, fără animație */
      img.style.transition = '';
    }
    _imgScale = scale;
  }

  /* Schimbă poza: cea veche se estompează și alunecă puțin, cea nouă intră
     din partea opțiunii alese (dir: 1 = din dreapta, -1 = din stânga). */
  var _imgSwap = 0;
  function clearImgSwap() {
    _imgSwap++;
    M.modalImg.parentNode.querySelectorAll('.product-modal__img--out').forEach(function (g) { g.remove(); });
    M.modalImg.getAnimations().forEach(function (a) {
      if (a.id === 'swap') a.cancel();
    });
  }

  function swapImg(src, alt, dir) {
    var img = M.modalImg;
    clearImgSwap();
    var token = _imgSwap;

    var next = new Image();
    next.src = src;
    /* Așteaptă poza nouă, ca să nu clipească; la eroare schimbă oricum */
    next.decode().catch(function () {}).then(function () {
      if (token !== _imgSwap) return; /* între timp s-a ales altceva */
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var shift = reduce ? 0 : dir * 28;
      var opts = { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)', id: 'swap' };

      var old = img.cloneNode();
      old.removeAttribute('id');
      old.alt = '';
      old.classList.add('product-modal__img--out');
      img.parentNode.appendChild(old);
      img.src = src;
      img.alt = alt;

      img.animate([{ opacity: 0, translate: shift + 'px 0' }, { opacity: 1, translate: '0 0' }], opts);
      old.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: -shift + 'px 0' }],
        { duration: 260, easing: 'ease-out', fill: 'forwards' }).onfinish = function () { old.remove(); };
    });
  }

  function openModal(p) {
    var overlay = M.productModal;
    var opened = false; /* la deschidere, comutatoarele nu animă nimic */

    clearImgSwap();
    M.modalImg.src = p.imgModal || p.img;
    M.modalImg.alt = p.name;
    M.modalName.textContent = p.name;

    /* Curcan / Pui: schimbă doar poza (preîncărcată, ca să apară imediat) */
    (p.meats || []).forEach(function (m) { new Image().src = m.img; });
    var meat = 0;
    renderSwitch(M.modalMeats, p.meats, function (m) {
      var i = p.meats.indexOf(m);
      var alt = p.name + ' – ' + m.label;
      if (!opened) {
        M.modalImg.src = m.img;
        M.modalImg.alt = alt;
      } else if (i !== meat) {
        swapImg(m.img, alt, i > meat ? 1 : -1);
      }
      meat = i;
    });

    /* Mărimea: schimbă prețul, gramajul și cât de mare e poza */
    setImgScale(1, false);
    M.modalWeight.textContent = p.weight || '';
    M.modalPrice.textContent = p.price || '';
    renderSwitch(M.modalVariants, p.variants, function (v) {
      M.modalWeight.textContent = v.weight;
      M.modalPrice.textContent = v.price;
      var last = p.variants.length - 1;
      setImgScale(last ? 0.84 + 0.16 * p.variants.indexOf(v) / last : 1, opened);
    });
    opened = true;

    if (p.ingredients) {
      M.modalIngredients.innerHTML = p.ingredients;
      M.modalIngredientsSection.hidden = false;
    } else {
      M.modalIngredientsSection.hidden = true;
    }

    if (p.allergens && p.allergens.length) {
      M.modalAllergens.textContent = p.allergens.join(', ');
      M.modalAllergensSection.hidden = false;
    } else {
      M.modalAllergensSection.hidden = true;
    }

    var n = p.nutritional;
    if (n) {
      var rows = [
        { label: 'Valoare energetică', value: buildEnergy(n), sub: false },
        { label: 'Grăsimi', value: fmt(n.fat, 'g'), sub: false },
        { label: 'din care acizi grași saturați', value: fmt(n.saturated_fat, 'g'), sub: true },
        { label: 'Glucide', value: fmt(n.carbs, 'g'), sub: false },
        { label: 'din care zaharuri', value: fmt(n.sugars, 'g'), sub: true },
        { label: 'Fibre alimentare', value: fmt(n.fibre, 'g'), sub: false },
        { label: 'Proteine', value: fmt(n.protein, 'g'), sub: false },
        { label: 'Sare', value: fmt(n.salt, 'g'), sub: false }
      ];
      M.modalNutriBody.innerHTML = rows.map(function (r, i) {
        return '<tr' + (r.sub ? ' class="nutri-subrow"' : '') + ' style="--i:' + i + '">' +
          '<td>' + r.label + '</td><td>' + r.value + '</td></tr>';
      }).join('');
      M.modalNutritionalSection.hidden = false;
      resetNutri();
    } else {
      M.modalNutritionalSection.hidden = true;
    }

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    var modalBody = overlay.querySelector('.product-modal__body');
    if (modalBody) {
      modalBody.scrollTop = 0;
      overlay.classList.remove('is-scrolled');
      modalBody._scrollHandler = function () {
        overlay.classList.toggle('is-scrolled', modalBody.scrollTop > 4);
      };
      modalBody.addEventListener('scroll', modalBody._scrollHandler);
    }

    setTimeout(function () { M.modalClose.focus(); }, 50);
  }

  function buildEnergy(n) {
    if (n.energy_kj == null && n.energy_kcal == null) return '—';
    var parts = [];
    if (n.energy_kj != null) parts.push(n.energy_kj + ' kJ');
    if (n.energy_kcal != null) parts.push(n.energy_kcal + ' kcal');
    return parts.join(' / ');
  }

  function fmt(val, unit) {
    return val != null ? val + ' ' + unit : '—';
  }

  function closeModal() {
    var overlay = M.productModal;
    overlay.classList.remove('is-open', 'is-scrolled');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    var modalBody = overlay.querySelector('.product-modal__body');
    if (modalBody && modalBody._scrollHandler) {
      modalBody.removeEventListener('scroll', modalBody._scrollHandler);
      modalBody._scrollHandler = null;
    }
  }

})();
