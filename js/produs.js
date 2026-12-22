/* Pagina produsului: poza, ingrediente, alergeni și valori nutriționale.
   produs.html?id=doner-kebab&v=Pui
   Produsul (nume, poze) vine din data/products.json, iar informațiile din
   data/nutritional.json (extrase din fișa oficială cu valori nutriționale). */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var id = params.get('id');
  var wanted = params.get('v');

  var $ = function (x) { return document.getElementById(x); };
  var el = {
    img: $('produsImg'), name: $('produsName'), spicy: $('produsSpicy'),
    options: $('produsOptions'), ingrSection: $('produsIngrSection'), ingr: $('produsIngr'),
    all: $('produsAll'), nutriSection: $('produsNutriSection'), nutri: $('produsNutri'),
    per: $('produsPer'), notes: $('produsNotes'), back: $('produsBack')
  };

  /* Înapoi: dacă vii din meniu, revii exact unde erai */
  el.back.addEventListener('click', function (e) {
    var ref = document.referrer;
    if (ref && ref.indexOf(location.origin) === 0 && /meniu\.html/.test(ref) && history.length > 1) {
      e.preventDefault();
      history.back();
    }
  });

  /* Plasă de siguranță: pagina nu rămâne niciodată goală */
  setTimeout(function () { document.body.classList.add('is-ready'); }, 1500);

  Promise.all([
    fetch('data/products.json').then(function (r) { return r.json(); }),
    fetch('data/nutritional.json').then(function (r) { return r.json(); })
  ]).then(function (res) {
    var found = findProduct(res[0].categories, id);
    var info = id && res[1][id];
    if (!found || !info) return notFound();
    render(found.product, found.cat, info);
  }).catch(function (err) {
    console.error('Nu s-au putut încărca datele produsului:', err);
    notFound();
  }).then(function () {
    /* Conținutul apare lin abia când e gata (vezi .is-ready în produs.css) */
    document.body.classList.add('is-ready');
    /* Pentru ecranul de încărcare (js/loader.js) */
    document.dispatchEvent(new Event('produs:ready'));
  });

  function findProduct(categories, pid) {
    for (var i = 0; i < categories.length; i++) {
      var list = categories[i].products;
      for (var j = 0; j < list.length; j++) {
        if (!list[j].ref && list[j].id === pid) return { product: list[j], cat: categories[i] };
      }
    }
    return null;
  }

  function notFound() {
    document.body.classList.add('produs--empty');
    el.name.textContent = 'Produsul nu a fost găsit';
    el.img.parentNode.hidden = true;
    el.ingrSection.hidden = true;
    el.nutriSection.hidden = true;
    el.all.parentNode.hidden = true;
  }

  function render(p, cat, info) {
    document.title = p.name + ', informații nutriționale | Mesopotamia®';
    el.name.textContent = p.name;
    el.back.href = 'meniu.html#' + cat.id;
    if (p.imgScale) el.img.style.scale = String(Number(p.imgScale));

    var start = 0;
    info.forEach(function (o, i) { if (wanted && o.label === wanted) start = i; });

    var labeled = info.length > 1;
    el.options.hidden = !labeled;
    if (labeled) {
      el.options.style.setProperty('--n', info.length);
      var thumb = document.createElement('span');
      thumb.className = 'modal-switch__thumb';
      el.options.appendChild(thumb);
      var btns = info.map(function (o, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'modal-switch__btn';
        b.textContent = o.label;
        b.addEventListener('click', function () { select(i, true); });
        el.options.appendChild(b);
        return b;
      });
    }

    function select(i, user) {
      var o = info[i];
      if (labeled) {
        el.options.querySelector('.modal-switch__thumb').style.transform = 'translateX(' + i * 100 + '%)';
        btns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      }
      showImage(p, o, user);
      fill(o);
      if (user && o.label) {
        params.set('v', o.label);
        history.replaceState(null, '', '?' + params.toString());
      }
    }
    select(start, false);
  }

  /* Varianta WebP de 960px a pozei (generată din PNG-ul original, mult mai mic ca fișier) */
  function webp(src) {
    return /^images\/products\/.+\.(png|jpe?g)$/i.test(src || '') ? src.replace(/\.(png|jpe?g)$/i, '-960.webp') : src;
  }

  function imageFor(p, o) {
    var m = (p.meats || []).filter(function (x) { return o.label && x.label === o.label; })[0];
    return webp(m ? m.img : (p.imgModal || p.img));
  }

  function showImage(p, o, animate) {
    var src = imageFor(p, o);
    el.img.alt = p.name + (o.label ? ', ' + o.label : '');
    if (el.img.getAttribute('src') === src) return;
    if (!animate || !el.img.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.img.src = src;
      return;
    }
    var next = new Image();
    next.src = src;
    next.decode().catch(function () {}).then(function () {
      el.img.src = src;
      el.img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
    });
  }

  function fill(o) {
    el.spicy.hidden = !o.spicy;

    el.ingrSection.hidden = !o.ingredients;
    el.ingr.innerHTML = o.ingredients || ''; /* text din fișa noastră, cu alergenii în <strong> */

    el.all.innerHTML = '';
    var list = o.allergens && o.allergens.length ? o.allergens : null;
    if (list) {
      list.forEach(function (a) {
        var li = document.createElement('li');
        li.className = 'produs__chip';
        li.textContent = a;
        el.all.appendChild(li);
      });
    } else {
      var li = document.createElement('li');
      li.className = 'produs__chip produs__chip--none';
      li.textContent = 'Fără alergeni declarați';
      el.all.appendChild(li);
    }

    var n = o.nutrition || {};
    el.per.textContent = 'per ' + (o.per || '100 g');
    var rows = [
      ['Valoare energetică', energy(n), false],
      ['Grăsimi', g(n.fat), false],
      ['din care acizi grași saturați', g(n.saturated_fat), true],
      ['Glucide', g(n.carbs), false],
      ['din care zaharuri', g(n.sugars), true],
      ['Fibre', g(n.fibre), false],
      ['Proteine', g(n.protein), false],
      ['Sare', g(n.salt), false]
    ].filter(function (r) { return r[1]; });
    el.nutriSection.hidden = !rows.length;
    el.nutri.innerHTML = '';
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      if (r[2]) tr.className = 'is-sub';
      var a = document.createElement('td'); a.textContent = r[0];
      var b = document.createElement('td'); b.textContent = r[1];
      tr.appendChild(a); tr.appendChild(b);
      el.nutri.appendChild(tr);
    });

    el.notes.innerHTML = '';
    (o.notes || []).forEach(function (t) {
      var pEl = document.createElement('p');
      pEl.textContent = t;
      el.notes.appendChild(pEl);
    });
  }

  function g(v) { return v == null ? '' : v + ' g'; }

  function energy(n) {
    var parts = [];
    if (n.energy_kj != null) parts.push(n.energy_kj + ' kJ');
    if (n.energy_kcal != null) parts.push(n.energy_kcal + ' kcal');
    return parts.join(' / ');
  }
})();
