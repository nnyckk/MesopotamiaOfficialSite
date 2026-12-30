(function () {
  const main = document.getElementById('meniuContent');
  if (!main) return;

  /* Pagina în engleză (en/meniu.html): textele vin din câmpurile „_en” din
     products.json, lângă cele românești. Ce nu are „_en” rămâne ca în română.
     data-root („../”, pe <html>) duce din en/ în folderul site-ului. */
  var EN = document.documentElement.lang === 'en';
  var P = document.documentElement.dataset.root || '';
  var T = EN ? { promo: 'OFFER', isNew: 'New' } : { promo: 'PROMOȚIE', isNew: 'Nou' };

  var _categories = [];

  /* Curcan, Mediu etc.: în linkuri și în date rămân românești, doar se afișează tradus */
  var _labels = {};
  function label(text) { return _labels[text] || text; }

  /* Produsele din categoria Noutăți primesc eticheta NOU oriunde apar în meniu
     (după id), ca să nu fie marcate de două ori în products.json. */
  var _newIds = {};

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

  fetch(P + 'data/products.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      resolveRefs(data.categories);
      if (EN) translate(data);
      _categories = data.categories;
      data.categories.forEach(function (cat) {
        if (cat.id !== 'noutati') return;
        cat.products.forEach(function (p) { _newIds[p.id] = true; });
      });
      renderCategories(data.categories);
      document.dispatchEvent(new CustomEvent('products:rendered'));
      initModal();
    })
    .catch(function (err) {
      console.error('Nu s-a putut încărca products.json:', err);
    });

  /* Un produs poate fi doar o trimitere la altul, ca să nu fie copiat:
     { "cat": "pizza", "ref": "Kinder", "name": "Pizza Kinder" } ia produsul
     "Kinder" din categoria "pizza" (cu tot cu poze, prețuri și valori
     nutriționale); "name", dacă e dat, înlocuiește doar numele afișat, iar
     alte câmpuri (ex. "promotie") se adaugă doar aici.
     Așa e făcută categoria Best Sellers. */
  function resolveRefs(categories) {
    var byId = {};
    categories.forEach(function (cat) { byId[cat.id] = cat; });
    categories.forEach(function (cat) {
      cat.products = cat.products.map(function (p) {
        if (!p.ref) return p;
        var src = byId[p.cat];
        var found = src && src.products.filter(function (q) { return q.name === p.ref && !q.ref; })[0];
        if (!found) {
          console.warn('products.json: nu găsesc "' + p.ref + '" în categoria "' + p.cat + '"');
          return null;
        }
        var copy = Object.assign({}, found);
        Object.keys(p).forEach(function (k) {
          if (k !== 'cat' && k !== 'ref' && k !== 'name') copy[k] = p[k];
        });
        if (p.name) copy.name = p.name;
        return copy;
      }).filter(Boolean);
    });
  }

  function translate(data) {
    _labels = data.labels_en || {};
    data.categories.forEach(function (cat) {
      cat.title = cat.title_en || cat.title;
      cat.products.forEach(function (p) {
        p.name = p.name_en || p.name;
        p.desc = p.desc_en || p.desc;
      });
    });
  }

  function renderCategories(categories) {
    main.innerHTML = categories.map(function (cat, ci) {
      return renderSection(cat, ci);
    }).join('');
  }

  function renderSection(cat, ci) {
    /* Produsele apar în ordinea din products.json (și cele noi) */
    var products = cat.products.map(function (p, pi) {
      return renderCard(p, ci, pi);
    }).join('');

    return '<section class="menu-section" id="' + esc(cat.id) + '" aria-labelledby="title-' + esc(cat.id) + '">' +
      '<h2 class="menu-section__title" id="title-' + esc(cat.id) + '">' + esc(cat.title) + '</h2>' +
      '<div class="product-grid">' + products + '</div>' +
      '</section>';
  }

  /* "imgScale" în products.json micșorează o poză care iese prea mare față de
     celelalte (ex. cartofii, poză înaltă). Proprietatea CSS scale nu se bate
     cu transform-ul de la hover și nici cu cel de la mărimea din modal. */
  /* Pozele produselor au variante WebP micșorate, generate din PNG-urile
     originale (mult mai mari): nume-480.webp pentru carduri pe telefon,
     nume-960.webp pentru ecrane mari și modal. Vezi images/products/. */
  function webp(src, w) {
    return P + (/^images\/products\/.+\.(png|jpe?g)$/i.test(src || '')
      ? src.replace(/\.(png|jpe?g)$/i, '-' + w + '.webp') : src);
  }

  function cardImg(p, eager) {
    var s480 = webp(p.img, 480), s960 = webp(p.img, 960);
    var set = s480 !== s960 ? ' srcset="' + esc(s480) + ' 480w, ' + esc(s960) + ' 960w" sizes="(max-width: 768px) 46vw, 400px"' : '';
    return '<img src="' + esc(s480) + '"' + set + ' alt="' + esc(p.name) + '" class="product-card__img"' +
      (eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"') + ' decoding="async"' + imgScaleAttr(p) + '>';
  }

  function imgScaleAttr(p) {
    return p.imgScale ? ' style="scale:' + Number(p.imgScale) + '"' : '';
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
      cardImg(p, ci === 0 && pi < 4) + /* primele carduri de pe ecran se încarcă imediat */
      (p.promotie ? '<span class="product-card__promo-tag">' + T.promo + '</span>' : '') +
      (_newIds[p.id] ? '<span class="product-card__new">' + T.isNew + '</span>' : '') +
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
      'modalPrice', 'modalDesc', 'modalInfo', 'modalClose'
    ].forEach(function (id) { M[id] = document.getElementById(id); });
  }

  function initModal() {
    cacheModalRefs();
    var overlay = M.productModal;
    if (!overlay) return;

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
      btn.textContent = label(opt.label);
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
    M.modalImg.src = webp(p.imgModal || p.img, 960);
    M.modalImg.style.scale = p.imgScale ? String(Number(p.imgScale)) : '';
    M.modalImg.alt = p.name;
    M.modalName.textContent = p.name;

    M.modalDesc.textContent = p.desc || '';
    M.modalDesc.hidden = !p.desc;
    setInfoLink(p, null);

    /* Curcan / Pui la kebab, Clasic / Cacao la clătite: schimbă doar poza (preîncărcată, ca să apară imediat) */
    (p.meats || []).forEach(function (m) { new Image().src = webp(m.img, 960); });
    var meat = 0;
    renderSwitch(M.modalMeats, p.meats, function (m) {
      var i = p.meats.indexOf(m);
      var alt = p.name + ', ' + label(m.label);
      if (!opened) {
        M.modalImg.src = webp(m.img, 960);
        M.modalImg.alt = alt;
      } else if (i !== meat) {
        swapImg(webp(m.img, 960), alt, i > meat ? 1 : -1);
      }
      meat = i;
      setInfoLink(p, m.label);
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

  /* Butonul mic „Informații nutriționale” duce la pagina produsului, cu
     varianta aleasă (Curcan / Pui, Clasic / Cacao). "info" din products.json:
     true = există pentru toate variantele, listă = doar pentru acestea. */
  function setInfoLink(p, label) {
    var ok = p.info === true || (Array.isArray(p.info) && (label ? p.info.indexOf(label) > -1 : p.info.length > 0));
    M.modalInfo.hidden = !ok || !p.id;
    if (M.modalInfo.hidden) return;
    var v = label || (Array.isArray(p.info) ? p.info[0] : '');
    M.modalInfo.href = 'produs.html?id=' + encodeURIComponent(p.id) + (v ? '&v=' + encodeURIComponent(v) : '');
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
