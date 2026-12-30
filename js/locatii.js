/* ================================================
   LOCAȚII: harta pe tot ecranul cu restaurantele Mesopotamia.

   - Căutarea (oraș, nume, adresă) și filtrele restrâng lista.
     Filtrele ascund și pinii; căutarea doar mută harta pe rezultate,
     ca restaurantele din jur să rămână vizibile.
   - Un card sau un pin deschide detaliile în același panou, iar
     harta se mută pe restaurant, în partea care nu e acoperită.
   - Calculator și tabletă (de la 768px): panou fix în stânga.
     Telefon: foaie trasă de jos, deschisă până sub poză sau
     pe tot ecranul.
   - Butonul „lângă mine” ordonează lista după distanță.
   - Adresa paginii primește #r<id> pentru restaurantul deschis,
     ca linkul să poată fi trimis.
   ================================================ */
(function () {
  'use strict';

  /* Textele puse de script, în limba paginii. data-root („../”, pe <html>)
     duce din en/ în folderul site-ului. */
  var EN = document.documentElement.lang === 'en';
  var P = document.documentElement.dataset.root || '';
  var T = EN ? {
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    open: 'Open', closed: 'Closed', closing: 'Closing soon', opening: 'Opening soon',
    at: 'at ', closesAt: 'closes at ', opens: 'opens ', opensAt: 'opens at ', tomorrow: 'tomorrow', atHour: ' at ',
    none: 'No restaurants', one: '1 restaurant', many: ' restaurants', manyOf: ' restaurants',
    terrace: 'Terrace', romania: 'Romania',
    empty: 'No restaurants found', emptyTry: 'Try another city or remove some filters.', emptyList: 'The list is not available right now.',
    showAll: 'Show all restaurants', close: 'Close', all: 'All restaurants', fromYou: ' from you',
    feats: 'Facilities and delivery', directions: 'Directions', call: 'Call', share: 'Share', hours: 'Opening hours',
    nearOn: 'Stop sorting by distance', near: 'Restaurants near me',
    noGeo: 'Your browser cannot find your location.', geoDenied: 'Allow location access in your browser settings.',
    geoFail: 'We could not find your location.', copied: 'Link copied.',
    failed: 'The restaurants could not be loaded', failedTry: 'Reload the page in a few moments.'
  } : {
    days: ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'],
    open: 'Deschis', closed: 'Închis', closing: 'Închide în curând', opening: 'Deschide în curând',
    at: 'la ', closesAt: 'închide la ', opens: 'deschide ', opensAt: 'deschide la ', tomorrow: 'mâine', atHour: ' la ',
    none: 'Niciun restaurant', one: '1 restaurant', many: ' restaurante', manyOf: ' de restaurante',
    terrace: 'Terasă', romania: 'România',
    empty: 'Niciun restaurant găsit', emptyTry: 'Încearcă alt oraș sau scoate câteva filtre.', emptyList: 'Lista nu e disponibilă acum.',
    showAll: 'Arată toate restaurantele', close: 'Închide', all: 'Toate restaurantele', fromYou: ' de tine',
    feats: 'Facilități și livrare', directions: 'Direcții', call: 'Sună', share: 'Trimite', hours: 'Program',
    nearOn: 'Oprește ordonarea după distanță', near: 'Restaurantele de lângă mine',
    noGeo: 'Browserul tău nu poate afla locația.', geoDenied: 'Permite accesul la locație din setările browserului.',
    geoFail: 'Nu am putut afla locația ta.', copied: 'Linkul a fost copiat.',
    failed: 'Restaurantele nu s-au putut încărca', failedTry: 'Reîncarcă pagina peste câteva momente.'
  };

  /* Numele care se scriu altfel în engleză. Celelalte orașe rămân ca în date. */
  var PLACES = EN ? { 'București': 'Bucharest', 'Budapesta': 'Budapest', 'Ungaria': 'Hungary' } : {};

  function $(id) { return document.getElementById(id); }

  var root = $('loc');
  if (!root || !window.L) return;

  var el = {
    map: $('locMap'), top: $('locTop'), form: $('locSearchForm'), search: $('locSearch'), clear: $('locSearchClear'),
    chips: $('locChips'), panel: $('locPanel'), listView: $('locListView'), list: $('locList'),
    count: $('locCount'), sort: $('locSort'), detail: $('locDetail'),
    locate: $('locLocate'), zoomIn: $('locZoomIn'), zoomOut: $('locZoomOut'), toast: $('locToast')
  };

  var sheetMq = window.matchMedia('(max-width: 767px)');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isSheet() { return sheetMq.matches; }

  var all = [];             /* toate restaurantele */
  var byId = {};
  var filters = new Set();
  var query = '';
  var me = null;            /* locația ta: { lat, lng } */
  var activeId = null;      /* restaurantul deschis în panou */
  var hoverId = null;       /* cardul de sub mouse (pinul lui crește) */
  var listScroll = 0;

  var map, cluster, meMarker;
  var markers = {};


  /* ================================================
     1. UTILITARE: text, program, distanță
     ================================================ */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Fără diacritice și litere mari, ca „timisoara” să găsească „Timișoara” */
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  var DAY_KEYS = { 'Dum': 0, 'Lun': 1, 'Mar': 2, 'Mie': 3, 'Joi': 4, 'Vin': 5, 'Sâm': 6 };

  /* „Lun–Vin 10:00–22:00 | Sâm–Dum 11:00–23:00” devine programul pe
     fiecare zi (0 = duminică), în minute de la miezul nopții. */
  function parseHours(str) {
    var week = [null, null, null, null, null, null, null];
    String(str || '').split('|').forEach(function (seg) {
      var m = seg.trim().match(/^([^\s–-]+)(?:\s*[–-]\s*([^\s–-]+))?\s+(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/);
      if (!m) return;
      var a = DAY_KEYS[m[1]];
      var b = m[2] ? DAY_KEYS[m[2]] : a;
      if (a == null || b == null) return;
      var o = +m[3] * 60 + +m[4];
      var c = +m[5] * 60 + +m[6];
      if (c <= o) c += 1440;            /* închide după miezul nopții */
      for (var d = a, k = 0; k < 7; k++) {
        week[d] = { o: o, c: c };
        if (d === b) break;
        d = (d + 1) % 7;
      }
    });
    return week;
  }

  function hhmm(min) {
    min = min % 1440;
    var h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* Starea de acum: deschis, închide curând, închis (și când se schimbă) */
  function statusOf(r) {
    var now = new Date();
    var d = now.getDay();
    var m = now.getHours() * 60 + now.getMinutes();
    var w = r._week;
    var prev = w[(d + 6) % 7];
    var t = w[d];

    function open(close) {
      return close - m <= 30
        ? { key: 'soon', open: true, label: T.closing, note: T.at + hhmm(close) }
        : { key: 'open', open: true, label: T.open, note: T.closesAt + hhmm(close) };
    }

    if (prev && prev.c > 1440 && m < prev.c - 1440) return open(prev.c - 1440);
    if (t && m >= t.o && m < t.c) return open(t.c);
    if (t && m < t.o) {
      return t.o - m <= 30
        ? { key: 'soon', open: false, label: T.opening, note: T.at + hhmm(t.o) }
        : { key: 'closed', open: false, label: T.closed, note: T.opensAt + hhmm(t.o) };
    }
    for (var k = 1; k <= 7; k++) {
      var n = w[(d + k) % 7];
      if (n) {
        var day = T.days[(d + k) % 7];
        var when = k === 1 ? T.tomorrow : EN ? day : day.toLowerCase();
        return { key: 'closed', open: false, label: T.closed, note: T.opens + when + T.atHour + hhmm(n.o) };
      }
    }
    return { key: 'closed', open: false, label: T.closed, note: '' };
  }

  function statusHTML(r) {
    var s = statusOf(r);
    return '<span class="loc-status loc-status--' + s.key + '"><b>' + s.label + '</b>' +
      (s.note ? ' · ' + s.note : '') + '</span>';
  }

  /* Pastila de lângă ziua de azi, în program: Deschis, Închis etc. */
  function nowPillHTML(r) {
    var s = statusOf(r);
    return '<em class="loc-now loc-now--' + s.key + '">' + s.label + '</em>';
  }

  function distanceKm(a, b) {
    var rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad;
    var dLng = (b.lng - a.lng) * rad;
    var x = Math.pow(Math.sin(dLat / 2), 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.pow(Math.sin(dLng / 2), 2);
    return 12742 * Math.asin(Math.sqrt(x));
  }

  function fmtKm(d) {
    if (d < 1) return Math.max(10, Math.round(d * 100) * 10) + ' m';
    if (d < 100) return (EN ? d.toFixed(1) : d.toFixed(1).replace('.', ',')) + ' km';
    return Math.round(d) + ' km';
  }

  /* 1 restaurant, 2–19 restaurante, 20+ de restaurante */
  function countText(n) {
    if (n === 0) return T.none;
    if (n === 1) return T.one;
    var rest = n % 100;
    return n + (rest >= 1 && rest <= 19 ? T.many : T.manyOf);
  }

  /* Restaurantele (id) cu poza lor din data/restaurants.json („image”).
     Până vin și celelalte poze, restul au un fundal gri cu un magazin. */
  var PHOTOS = [54]; /* Oradea, Vasile Alecsandri */

  /* „Mesopotamia Oradea – Prima Shop” → „Prima Shop” (orașul apare separat) */
  function prepare(r) {
    r.image = PHOTOS.indexOf(r.id) < 0 ? '' : P + r.image;
    /* Căutarea găsește și numele românesc, și pe cel englez */
    var names = [r.name, r.city, r.county, r.country || HOME];
    r.city = PLACES[r.city] || r.city;
    r.country = PLACES[r.country] || r.country || HOME;
    var parts = String(r.name).replace(/^Mesopotamia\s+/i, '').split(/\s+[–-]\s+/);
    r._title = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
    r._full = 'Mesopotamia ' + r.city + ', ' + r._title;
    r._week = parseHours(r.hours);
    r._search = norm(names.concat(r.city, r.country, r.address).join(' '));
    r.features = r.features || {};
    r.delivery = r.delivery || {};
    return r;
  }


  /* ================================================
     2. FILTRE, CĂUTARE, ORDINE
     ================================================ */
  function passesFilters(r) {
    var ok = true;
    filters.forEach(function (f) {
      if (!ok) return;
      if (f === 'openNow') ok = statusOf(r).open;
      else if (f in r.features) ok = !!r.features[f];
      else ok = !!r.delivery[f];
    });
    return ok;
  }

  function passesSearch(r) {
    if (!query) return true;
    return norm(query).split(/[\s,]+/).filter(Boolean).every(function (t) {
      return r._search.indexOf(t) !== -1;
    });
  }

  /* Restaurantele sunt grupate pe țări: întâi România, apoi celelalte
     (acum Ungaria), fiecare cu titlul ei în listă. Cu „lângă mine”, țara
     cu restaurantul cel mai apropiat urcă prima. */
  var HOME = T.romania;

  function countryRank(list) {
    var rank = {};
    list.forEach(function (r) {
      var v = me ? r._dist : (r.country === HOME ? 0 : 1);
      if (!(r.country in rank) || v < rank[r.country]) rank[r.country] = v;
    });
    return rank;
  }

  function results() {
    var list = all.filter(function (r) { return passesFilters(r) && passesSearch(r); });
    var rank = countryRank(list);
    list.sort(function (a, b) {
      if (a.country !== b.country) {
        return (rank[a.country] - rank[b.country]) || a.country.localeCompare(b.country, 'ro');
      }
      if (me) return a._dist - b._dist;
      return a.city.localeCompare(b.city, 'ro') || a._title.localeCompare(b._title, 'ro');
    });
    return list;
  }


  /* ================================================
     3. LISTA
     ================================================ */
  /* Iconițe pline (Phosphor Fill), aceleași ca în filtre */
  var ICON = {
    coffee: 'M208,80H32a8,8,0,0,0-8,8v48a96.3,96.3,0,0,0,32.54,72H32a8,8,0,0,0,0,16H208a8,8,0,0,0,0-16H183.46a96.59,96.59,0,0,0,27-40.09A40,40,0,0,0,248,128v-8A40,40,0,0,0,208,80Zm24,48a24,24,0,0,1-17.2,23,95.78,95.78,0,0,0,1.2-15V97.38A24,24,0,0,1,232,120ZM112,56V24a8,8,0,0,1,16,0V56a8,8,0,0,1-16,0Zm32,0V24a8,8,0,0,1,16,0V56a8,8,0,0,1-16,0ZM80,56V24a8,8,0,0,1,16,0V56a8,8,0,0,1-16,0Z',
    baby: 'M134.16,24.1a4,4,0,0,0-3.56,1.81C120.3,41.48,120,55.79,120,56a8,8,0,0,0,9.68,7.79A8.24,8.24,0,0,0,136,55.68,8,8,0,0,1,144.8,48a8.14,8.14,0,0,1,7.2,8.23,24,24,0,0,1-48-.27c0-.63.09-10.78,5.44-24a4,4,0,0,0-4.59-5.39A104.16,104.16,0,0,0,24.07,131.66C26,186.72,71.23,231,126.32,231.9a104,104,0,0,0,7.84-207.8ZM80,127.91a12,12,0,1,1,12,12A12,12,0,0,1,80,127.91Zm80.27,54.77a61,61,0,0,1-64.54,0,8,8,0,0,1,8.54-13.54,45,45,0,0,0,47.46,0,8,8,0,0,1,8.54,13.54ZM164,139.91a12,12,0,1,1,12-12A12,12,0,0,1,164,139.91Z',
    umbrella: 'M240,126.63A112.21,112.21,0,0,0,128,24h0A112.21,112.21,0,0,0,16.05,126.63,16,16,0,0,0,32,144h88v56a32,32,0,0,0,64,0,8,8,0,0,0-16,0,16,16,0,0,1-32,0V144h88a16,16,0,0,0,16-17.37ZM32,128a96.15,96.15,0,0,1,76.2-85.89C96.48,58,81.85,86.11,80.17,128H32Zm143.83,0c-1.68-41.89-16.31-70-28-85.94A96.07,96.07,0,0,1,224,128Z',
    bag: 'M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm-88,96A48.05,48.05,0,0,1,80,88a8,8,0,0,1,16,0,32,32,0,0,0,64,0,8,8,0,0,1,16,0A48.05,48.05,0,0,1,128,136Z',
    fork: 'M216,40V224a8,8,0,0,1-16,0V176H152a8,8,0,0,1-8-8,268.75,268.75,0,0,1,7.22-56.88c9.78-40.49,28.32-67.63,53.63-78.47A8,8,0,0,1,216,40Zm-96.11-1.31a8,8,0,1,0-15.78,2.63L111.89,88H88V40a8,8,0,0,0-16,0V88H48.11l7.78-46.68a8,8,0,1,0-15.78-2.63l-8,48A8.17,8.17,0,0,0,32,88a48.07,48.07,0,0,0,40,47.32V224a8,8,0,0,0,16,0V135.32A48.07,48.07,0,0,0,128,88a8.17,8.17,0,0,0-.11-1.31Z'
  };

  function ico(name) {
    return '<svg class="loc-ico" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="' + ICON[name] + '"/></svg>';
  }

  var FEATURES = [
    ['mesoCafe', 'coffee', 'Meso Cafe'],
    ['mesoKids', 'baby', 'Meso Kids'],
    ['terasa', 'umbrella', T.terrace]
  ];

  var DELIVERY = [
    ['glovo', 'bag', 'Glovo'],
    ['wolt', 'fork', 'Wolt']
  ];

  function itemHTML(r) {
    var tags = FEATURES.filter(function (f) { return r.features[f[0]]; }).map(function (f) {
      return '<span>' + ico(f[1]) + f[2] + '</span>';
    }).join('');
    var thumb = r.image
      ? '<img src="' + esc(r.image) + '" alt="" loading="lazy" decoding="async">'
      : '<i class="ph-bold ph-storefront" aria-hidden="true"></i>';

    return '<li><button type="button" class="loc-item' + (r.id === activeId ? ' is-active' : '') +
      '" data-id="' + r.id + '" aria-label="' + esc(r._full) + '">' +
      '<span class="loc-item__thumb">' + thumb + '</span>' +
      '<span class="loc-item__main" aria-hidden="true">' +
        '<span class="loc-item__top"><span class="loc-item__city">' + esc(r.city) + '</span>' +
          (me ? '<span class="loc-item__dist">' + fmtKm(r._dist) + '</span>' : '') + '</span>' +
        '<span class="loc-item__name">' + esc(r._title) + '</span>' +
        statusHTML(r) +
        '<span class="loc-item__addr">' + esc(r.address) + '</span>' +
        (tags ? '<span class="loc-item__tags">' + tags + '</span>' : '') +
      '</span></button></li>';
  }

  function emptyHTML() {
    var any = query || filters.size;
    return '<li class="loc-empty"><i class="ph-bold ph-storefront" aria-hidden="true"></i>' +
      '<b>' + T.empty + '</b>' +
      '<span>' + (any ? T.emptyTry : T.emptyList) + '</span>' +
      (any ? '<button type="button" data-reset>' + T.showAll + '</button>' : '') + '</li>';
  }

  /* Titlul unei țări în listă. România primește titlu doar când nu e
     prima (de exemplu cu „lângă mine” din Ungaria). */
  function groupHTML(country, n) {
    return '<li class="loc-group" role="presentation"><span class="loc-group__name">' + esc(country) +
      '</span><span class="loc-group__n">' + countText(n) + '</span></li>';
  }

  function renderList() {
    var list = results();
    el.count.textContent = countText(list.length);
    el.sort.hidden = !me;
    if (!list.length) {
      el.list.innerHTML = emptyHTML();
      return list;
    }
    var per = {};
    list.forEach(function (r) { per[r.country] = (per[r.country] || 0) + 1; });
    el.list.innerHTML = list.map(function (r, i) {
      var start = i === 0 || list[i - 1].country !== r.country;
      var head = start && (i > 0 || r.country !== HOME) ? groupHTML(r.country, per[r.country]) : '';
      return head + itemHTML(r);
    }).join('');
    return list;
  }


  /* ================================================
     4. DETALII
     ================================================ */
  function detailHTML(r) {
    var today = new Date().getDay();
    var dir = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(r.lat + ',' + r.lng);
    var tel = String(r.phone || '').replace(/[^\d+]/g, '');

    var hours = [1, 2, 3, 4, 5, 6, 0].map(function (d) {
      var t = r._week[d];
      return '<li' + (d === today ? ' class="is-today"' : '') + '><span>' + T.days[d] +
        (d === today ? nowPillHTML(r) : '') + '</span>' +
        '<span>' + (t ? hhmm(t.o) + ' - ' + hhmm(t.c) : T.closed) + '</span></li>';
    }).join('');

    /* Facilitățile și livrarea, doar informativ */
    var feats = FEATURES.filter(function (f) { return r.features[f[0]]; })
      .concat(DELIVERY.filter(function (f) { return r.delivery[f[0]]; }))
      .map(function (f) { return '<li>' + ico(f[1]) + f[2] + '</li>'; }).join('');

    function row(href, icon, text, ext) {
      var tag = href ? 'a' : 'div';
      return '<li><' + tag + ' class="loc-info__row"' +
        (href ? ' href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') : '') + '>' +
        '<span class="loc-info__ico"><i class="ph-bold ' + icon + '" aria-hidden="true"></i></span>' +
        '<span class="loc-info__txt">' + esc(text) + '</span>' +
        (href ? '<i class="ph-bold ' + (ext ? 'ph-arrow-up-right' : 'ph-caret-right') + ' loc-info__go" aria-hidden="true"></i>' : '') +
        '</' + tag + '></li>';
    }

    /* Pe telefon nu e listă la care să te întorci: un X închide foaia */
    var back = isSheet()
      ? '<button type="button" class="loc-back loc-back--close" data-back aria-label="' + T.close + '"><i class="ph-bold ph-x" aria-hidden="true"></i></button>'
      : '<button type="button" class="loc-back" data-back><i class="ph-bold ph-arrow-left" aria-hidden="true"></i>' + T.all + '</button>';
    return '<div class="loc-detail__bar">' + back + '</div>' +
      '<div class="loc-detail__head">' +
        '<p class="loc-detail__city">Mesopotamia · ' + esc(r.city) + '</p>' +
        '<h2 class="loc-detail__name" tabindex="-1">' + esc(r._title) + '</h2>' +
        '<p class="loc-detail__state">' + statusHTML(r) +
          (me ? ' <span class="loc-detail__dist">· ' + fmtKm(r._dist) + T.fromYou + '</span>' : '') + '</p>' +
        (feats ? '<ul class="loc-detail__feats" aria-label="' + T.feats + '">' + feats + '</ul>' : '') +
      '</div>' +
      '<div class="loc-actions">' +
        '<a class="loc-btn loc-btn--primary" href="' + dir + '" target="_blank" rel="noopener"><i class="ph-bold ph-navigation-arrow" aria-hidden="true"></i>' + T.directions + '</a>' +
        (tel ? '<a class="loc-btn" href="tel:' + tel + '"><i class="ph-bold ph-phone" aria-hidden="true"></i>' + T.call + '</a>' : '') +
        '<button type="button" class="loc-btn" data-share><i class="ph-bold ph-share-network" aria-hidden="true"></i>' + T.share + '</button>' +
      '</div>' +
      '<div class="loc-detail__photo">' + (r.image
        ? '<img src="' + esc(r.image) + '" alt="' + esc(r._full) + '" loading="lazy">'
        : '<i class="ph-bold ph-storefront" aria-hidden="true"></i>') + '</div>' +
      '<div class="loc-block"><ul class="loc-info">' +
        row(dir, 'ph-map-pin', r.address, true) +
        (tel ? row('tel:' + tel, 'ph-phone', r.phone) : '') +
        (r.email ? row('mailto:' + r.email, 'ph-envelope', r.email) : '') +
      '</ul></div>' +
      '<section class="loc-block"><h3 class="loc-block__label">' + T.hours + '</h3><ul class="loc-hours">' + hours + '</ul></section>';
  }

  function openDetail(id, opts) {
    var r = byId[id];
    if (!r) return;
    opts = opts || {};

    if (root.dataset.view !== 'detail') listScroll = el.listView.scrollTop;
    clearTimeout(hideTimer);
    setActive(id);
    el.detail.innerHTML = detailHTML(r);
    el.listView.hidden = true;
    el.detail.hidden = false;
    el.detail.scrollTop = 0;
    root.dataset.view = 'detail';

    if (isSheet()) setSheet(sheet.state === 'closed' || opts.half ? 'half' : sheet.state);

    if (!opts.noPan) focusOn(r);
    try { history.replaceState(null, '', '#r' + r.id); } catch (e) {}

    var h = el.detail.querySelector('.loc-detail__name');
    if (h && opts.focus) h.focus({ preventScroll: true });
  }

  /* Pe telefon foaia coboară întâi și se golește după, ca să nu alunece
     în jos goală */
  var hideTimer = 0;

  function hideDetail() {
    el.detail.hidden = true;
    el.detail.innerHTML = '';
    el.listView.hidden = false;
  }

  function closeDetail() {
    if (root.dataset.view !== 'detail') return;
    var id = activeId;
    var hadFocus = el.panel.contains(document.activeElement);
    setActive(null);
    root.dataset.view = 'list';
    if (isSheet()) {
      setSheet('closed');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        if (root.dataset.view !== 'detail') hideDetail();
      }, 400);
    } else {
      hideDetail();
      el.listView.scrollTop = listScroll;
    }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}

    var b = el.list.querySelector('[data-id="' + id + '"]');
    if (b && hadFocus) b.focus({ preventScroll: true });
  }

  function setActive(id) {
    var prev = activeId;
    activeId = id;
    if (prev != null) paintPin(prev);
    if (id != null) paintPin(id);
    paintClusters();
    var items = el.list.querySelectorAll('.loc-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('is-active', +items[i].dataset.id === id);
    }
  }


  /* ================================================
     5. HARTA
     ================================================ */
  var NEAR_ZOOM = 12;        /* de aici în sus, toți pinii își arată numele */
  var FORK_KNIFE = 'M216,40V224a8,8,0,0,1-16,0V176H152a8,8,0,0,1-8-8,268.75,268.75,0,0,1,7.22-56.88c9.78-40.49,28.32-67.63,53.63-78.47A8,8,0,0,1,216,40Zm-96.11-1.31a8,8,0,1,0-15.78,2.63L111.89,88H88V40a8,8,0,0,0-16,0V88H48.11l7.78-46.68a8,8,0,1,0-15.78-2.63l-8,48A8.17,8.17,0,0,0,32,88a48.07,48.07,0,0,0,40,47.32V224a8,8,0,0,0,16,0V135.32A48.07,48.07,0,0,0,128,88a8.17,8.17,0,0,0-.11-1.31Z';

  /* Pinul: picătură cu furculiță și cuțit, umbră și eticheta cu numele */
  function pinIcon(r) {
    return L.divIcon({
      className: 'loc-pin-wrap',
      html: '<div class="loc-pin">' +
        '<span class="loc-pin__shadow"></span>' +
        '<span class="loc-pin__body">' +
          '<svg class="loc-pin__drop" viewBox="0 0 34 44" aria-hidden="true">' +
            '<path d="M17 1.5C8.4 1.5 1.5 8.3 1.5 16.7 1.5 28.4 17 42.5 17 42.5s15.5-14.1 15.5-25.8C32.5 8.3 25.6 1.5 17 1.5z"/></svg>' +
          '<svg class="loc-pin__ico" viewBox="0 0 256 256" aria-hidden="true"><path d="' + FORK_KNIFE + '"/></svg>' +
        '</span>' +
        '<span class="loc-pin__label"><small>' + esc(r.city) + ' </small>' + esc(r._title) + '</span>' +
      '</div>',
      iconSize: [34, 44],
      iconAnchor: [17, 43]
    });
  }

  /* Grupul: mărimea după câte restaurante are; eticheta cu orașele */
  function clusterIcon(c) {
    var kids = c.getAllChildMarkers();
    var n = kids.length;
    var size = n < 3 ? 40 : n < 6 ? 46 : 52;
    var cities = [];
    kids.forEach(function (m) {
      if (cities.indexOf(m.options.city) < 0) cities.push(m.options.city);
    });
    var label = cities.length <= 2
      ? cities.join(', ')
      : cities.slice(0, 2).join(', ') + ' +' + (cities.length - 2);
    return L.divIcon({
      className: 'loc-cluster-wrap',
      html: '<div class="loc-cluster"><span class="loc-cluster__n">' + n + '</span>' +
        '<span class="loc-cluster__label" aria-hidden="true">' + esc(label) + '</span></div>',
      iconSize: [size, size]
    });
  }

  /* Starea vizuală a pinului (ales / sub mouse). Pinul poate lipsi din
     pagină cât stă într-un grup; se repictează când apare ('add'). */
  function paintPin(id) {
    var m = markers[id];
    if (!m) return;
    m.setZIndexOffset(id === activeId ? 20000 : id === hoverId ? 10000 : 0);
    var node = m.getElement();
    var pin = node && node.querySelector('.loc-pin');
    if (!pin) return;
    pin.classList.toggle('is-active', id === activeId);
    pin.classList.toggle('is-hover', id === hoverId && id !== activeId);
  }

  /* Când restaurantul de sub mouse sau cel ales stă într-un grup,
     grupul se evidențiază. Grupurile se refac la zoom și la mutarea
     hărții, deci se repictează după fiecare. */
  function paintClusters() {
    if (!map) return;
    var old = el.map.querySelectorAll('.loc-cluster-wrap.is-hover, .loc-cluster-wrap.is-active');
    for (var i = 0; i < old.length; i++) old[i].classList.remove('is-hover', 'is-active');
    mark(hoverId, 'is-hover');
    mark(activeId, 'is-active');

    function mark(id, cls) {
      var m = id != null && markers[id];
      if (!m || !cluster.hasLayer(m)) return;
      var p = cluster.getVisibleParent(m);
      var node = p && p !== m && p.getElement && p.getElement();
      if (node) node.classList.add(cls);
    }
  }

  function updateNear() {
    var z = map.getZoom();
    root.classList.toggle('is-near', z >= NEAR_ZOOM);
    root.classList.toggle('is-local', z >= MASK_OFF_ZOOM);
  }

  /* România și Ungaria rămân luminoase, restul hărții (alte țări, marea)
     e puțin mai închis: un strat cu câte o gaură în forma fiecărei țări.
     Contururile vin din data/countries.json (o listă de inele, fiecare cu
     lat, lng la rând; granița comună e identică în ambele, deci nu rămân
     fâșii). Se stinge de la zoom 11, unde contează orașul, nu granița.
     Pe harta vectorială stratul e desenat chiar în ea, ca să se miște
     odată cu harta când o tragi (un strat Leaflet separat se redesenează
     abia când harta se oprește și pe drum i se vedea marginea). */
  var MASK_OFF_ZOOM = 11;
  var MASK_FILL = 0.12;
  var MASK_LINE = 0.26;
  var maskRings = null;     /* [[lat, lng], ...] pentru fiecare țară */
  var baseGL = null;        /* harta MapLibre, după ce s-a încărcat */
  var maskDone = false;

  function addCountryMask() {
    fetch(P + 'data/countries.json').then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    }).then(function (list) {
      maskRings = list.map(function (flat) {
        var ring = [];
        for (var i = 0; i + 1 < flat.length; i += 2) ring.push([flat[i], flat[i + 1]]);
        return ring;
      }).filter(function (ring) { return ring.length > 2; });
      paintMask();
    }).catch(function () { /* fără contur, harta rămâne la fel */ });
  }

  /* Rulează când au venit și contururile, și harta de bază */
  function paintMask() {
    if (maskDone || !maskRings || !maskRings.length) return;
    if (baseGL) maskInGL(baseGL);
    else if (rasterBase) maskInLeaflet();
    else return;
    maskDone = true;
  }

  function ringArea(ring) {
    var a = 0;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
    }
    return a;
  }

  function maskInGL(gl) {
    var world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    var worldSign = ringArea(world) > 0;
    /* GeoJSON: lng, lat, inel închis; găurile în sens opus conturului */
    var holes = maskRings.map(function (ring) {
      var r = ring.map(function (p) { return [p[1], p[0]]; });
      var a = r[0], b = r[r.length - 1];
      if (a[0] !== b[0] || a[1] !== b[1]) r.push([a[0], a[1]]);
      if ((ringArea(r) > 0) === worldSign) r.reverse();
      return r;
    });
    /* Sub numele locurilor, ca ele să rămână clare */
    var labels = (gl.getStyle().layers || []).filter(function (l) { return l.type === 'symbol'; })[0];
    var before = labels ? labels.id : undefined;
    /* Zoomul MapLibre e cu 1 mai mic decât al hărții Leaflet */
    var off = MASK_OFF_ZOOM - 1;
    gl.addSource('meso-mask', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world].concat(holes) } } });
    gl.addSource('meso-borders', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: holes } } });
    gl.addLayer({
      id: 'meso-mask', type: 'fill', source: 'meso-mask',
      paint: { 'fill-color': '#0B0B0B', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], off - 0.6, MASK_FILL, off, 0] }
    }, before);
    gl.addLayer({
      id: 'meso-borders', type: 'line', source: 'meso-borders',
      paint: { 'line-color': '#0B0B0B', 'line-width': 1.25, 'line-opacity': ['interpolate', ['linear'], ['zoom'], off - 0.6, MASK_LINE, off, 0] }
    }, before);
  }

  /* Pe harta de rezervă (OpenStreetMap): strat Leaflet, cu margine mare
     în jurul ecranului ca să nu i se vadă capătul când tragi harta */
  function maskInLeaflet() {
    var pane = map.createPane('locMask');
    pane.style.zIndex = 350;
    pane.style.pointerEvents = 'none';
    var renderer = L.svg({ pane: 'locMask', padding: 0.6 });
    var world = [[85, -180], [85, 180], [-85, 180], [-85, -180]];
    L.polygon([world].concat(maskRings), {
      renderer: renderer, interactive: false, stroke: false,
      fillColor: '#0B0B0B', fillOpacity: MASK_FILL
    }).addTo(map);
    L.polygon(maskRings, {
      renderer: renderer, interactive: false, fill: false,
      color: '#0B0B0B', opacity: MASK_LINE, weight: 1.25
    }).addTo(map);
  }

  /* Semnalul pentru ecranul de încărcare (js/loader.js) */
  function mapReady() {
    document.dispatchEvent(new Event('locatii:ready'));
  }

  /* Harta de bază: hartă vectorială (OpenFreeMap, desenată cu MapLibre)
     cu numele locurilor în limba paginii: Ungaria, Ucraina, Budapesta,
     Belgrad. Unde un loc nu are nume în română rămâne numele lui în
     litere latine. Fără WebGL sau dacă stilul nu se încarcă, rămâne
     harta OpenStreetMap obișnuită (nume în limba fiecărei țări). */
  var MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
  var MAP_LANG = (document.documentElement.lang || 'ro').slice(0, 2);
  var OSM_ATTR = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  var VECTOR_ATTR = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> ' + OSM_ATTR;
  var rasterBase = null;

  function hasWebGL2() {
    try {
      var gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return false;
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return true;
    } catch (e) {
      return false;
    }
  }

  function addRasterBase() {
    if (rasterBase) return;
    rasterBase = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: OSM_ATTR,
      maxZoom: 19
    }).once('load', mapReady).addTo(map);
    paintMask();
  }

  /* Toate etichetele cu nume: întâi name:ro, apoi scrierea latină, apoi
     numele local. Etichetele cu numărul drumului (ref) rămân cum sunt. */
  function localizeLabels(style) {
    var field = ['coalesce', ['get', 'name:' + MAP_LANG], ['get', 'name:latin'], ['get', 'name']];
    (style.layers || []).forEach(function (layer) {
      var text = layer.layout && layer.layout['text-field'];
      if (text && JSON.stringify(text).indexOf('name') !== -1) layer.layout['text-field'] = field;
    });
    return style;
  }

  function addBaseMap() {
    if (typeof L.maplibreGL !== 'function' || !hasWebGL2()) {
      addRasterBase();
      return;
    }
    fetch(MAP_STYLE).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    }).then(function (style) {
      if (rasterBase) return;
      var layer = L.maplibreGL({
        style: localizeLabels(style),
        attributionControl: { customAttribution: VECTOR_ATTR }
      }).addTo(map);
      var gl = layer.getMaplibreMap();
      var loaded = false;
      gl.once('load', function () {
        loaded = true;
        baseGL = gl;
        paintMask();
        mapReady();
      });
      /* Stilul n-a putut fi desenat (nu o bucată de hartă lipsă) */
      gl.on('error', function (e) {
        if (loaded || e.tile || e.sourceId) return;
        loaded = true;
        map.removeLayer(layer);
        addRasterBase();
      });
    }).catch(addRasterBase);
  }

  /* startView: pune vederea de pornire înainte să intre pinii pe hartă.
     Altfel, când zoomul de pornire cade pe alt nivel de grupare decât cel
     inițial (ecrane mari), grupurile se refac animat și pinii alunecă. */
  function initMap(startView) {
    map = L.map(el.map, {
      zoomControl: false,
      minZoom: 5,
      maxZoom: 18,
      zoomSnap: 0.25,
      wheelPxPerZoomLevel: 100,
      worldCopyJump: false
    }).setView([45.9, 24.97], 7);

    /* Când harta s-a desenat prima oară, pleacă ecranul de încărcare
       (js/loader.js) */
    addBaseMap();
    map.attributionControl.setPrefix(false);

    cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      zoomToBoundsOnClick: false,
      spiderfyOnMaxZoom: false,
      disableClusteringAtZoom: 14,
      /* Pe telefon, de departe, grupuri mai largi ca să nu se calce */
      maxClusterRadius: function (z) { return isSheet() && z < 8 ? 64 : 46; },
      iconCreateFunction: clusterIcon
    });

    /* Grup de pini: zoom pe el, în partea de hartă care se vede */
    cluster.on('clusterclick', function (e) {
      zoomCluster(e.layer);
    });

    all.forEach(function (r) {
      var m = L.marker([r.lat, r.lng], { icon: pinIcon(r), keyboard: true, riseOnHover: true, riseOffset: 10000, city: r.city });
      m.on('click', function () { openDetail(r.id, { focus: false }); });
      m.on('add', function () { paintPin(r.id); });
      markers[r.id] = m;
    });

    if (startView) startView();
    map.addLayer(cluster);
    refreshPins();
    addCountryMask();

    /* După ce grupul de pini s-a refăcut (handler-ele lui rulează primele) */
    updateNear();
    map.on('zoomend', updateNear);
    map.on('zoomend moveend', paintClusters);

    /* Rotița, dublu click și butoanele fac zoom în jurul pinului ales */
    var zoomAround = map.setZoomAround;
    map.setZoomAround = function (point, zoom, opts) {
      return zoomAround.call(map, heldPin() || point, zoom, opts);
    };
    map.on('dragstart', function () { held = false; });
    map.on('zoomend', function () { setTimeout(recenter, 0, true); });
    cluster.on('animationend', paintClusters);

    /* Pe telefon, o atingere pe hartă închide restaurantul deschis */
    map.on('click', function () {
      if (isSheet() && root.dataset.view === 'detail') closeDetail();
      if (document.activeElement === el.search) el.search.blur();
    });
  }

  /* Pe telefon nu e listă: căutarea arată rezultatele direct pe hartă */
  function pinVisible(r) {
    return passesFilters(r) && (!isSheet() || passesSearch(r));
  }

  function refreshPins() {
    cluster.clearLayers();
    cluster.addLayers(all.filter(pinVisible).map(function (r) { return markers[r.id]; }));
    paintClusters();
  }

  /* Partea de hartă neacoperită de panou, căutare și butoane (în px) */
  function freeBox(sheetVisible) {
    var size = map.getSize();
    var rootTop = root.getBoundingClientRect().top;
    var box = { l: 0, t: 0, r: size.x, b: size.y };
    if (isSheet()) {
      box.t = el.top.getBoundingClientRect().bottom - rootTop;
      box.b = size.y - (sheetVisible != null ? sheetVisible : sheet.visible);
    } else {
      box.l = el.panel.getBoundingClientRect().right - root.getBoundingClientRect().left;
      box.t = el.chips.getBoundingClientRect().bottom - rootTop;
    }
    return box;
  }

  /* Centrul hărții pentru care latlng ajunge în mijlocul zonei libere */
  function centerFor(latlng, zoom, dy) {
    var size = map.getSize();
    var b = freeBox(isSheet() ? sheet.target : null);
    /* Foaia acoperă harta: locul pinului e cel de după închiderea ei */
    if (b.b - b.t < 60) b = freeBox(0);
    var target = L.point((b.l + b.r) / 2, (b.t + b.b) / 2 + (dy || 0));
    var shift = target.subtract(size.divideBy(2));
    return map.unproject(map.project(latlng, zoom).subtract(shift), zoom);
  }

  /* Restaurantul ales rămâne în mijloc la orice zoom, până când harta e
     trasă cu mâna sau dusă în altă parte */
  var held = false;

  function heldPin() {
    return held && activeId != null ? L.latLng(byId[activeId].lat, byId[activeId].lng) : null;
  }

  var PIN_DY = 22; /* pinul are 44px, deasupra punctului lui */

  /* Pune la loc pinul mutat (după zoom cu degetele sau redimensionare) */
  function recenter(animate) {
    var pin = heldPin();
    if (!pin) return;
    /* Foaia trasă pe tot ecranul: pinul rămâne unde era, sub ea */
    if (isSheet() && sheet.state === 'full' && sheetHeights().half < sheet.target) return;
    var center = centerFor(pin, map.getZoom(), PIN_DY);
    var d = map.latLngToContainerPoint(center).distanceTo(map.getSize().divideBy(2));
    if (d > 3) map.setView(center, map.getZoom(), { animate: animate && !reduceMotion.matches });
  }

  /* Butoanele + și −: în jurul pinului ales, altfel în jurul centrului */
  function zoomBy(step) {
    var z = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), map.getZoom() + step));
    map.setZoomAround(map.getSize().divideBy(2), z);
  }

  function focusOn(r, zoom) {
    if (!map) return;
    zoom = Math.max(zoom || 15, map.getZoom());
    held = true;
    var center = centerFor([r.lat, r.lng], zoom, PIN_DY);
    if (reduceMotion.matches) map.setView(center, zoom, { animate: false });
    else map.flyTo(center, zoom, { duration: 0.7 });
  }

  /* Click pe un grup: nu lipim pinii de margini, lăsăm aer în jur
     (CLUSTER_AIR niveluri de zoom sub cât ar încăpea), ca să se vadă și
     orașul. Dar destul de aproape cât grupul să se desfacă. */
  var CLUSTER_AIR = 1.5;

  function zoomCluster(c) {
    held = false;
    var bounds = c.getBounds();
    var size = map.getSize();
    var b = freeBox(isSheet() ? sheet.target : null);
    var pad = L.point(size.x - (b.r - b.l) + 64, size.y - (b.b - b.t) + 64);
    var fit = map.getBoundsZoom(bounds, false, pad);
    var split = (typeof c._zoom === 'number' ? c._zoom : Math.round(map.getZoom())) + 1;
    var zoom = Math.max(split, Math.floor((Math.min(fit, 15) - CLUSTER_AIR) * 4) / 4);
    zoom = Math.min(zoom, map.getMaxZoom());
    map.setView(centerFor(bounds.getCenter(), zoom), zoom, { animate: !reduceMotion.matches });
  }

  function fitBounds(bounds, maxZoom, instant) {
    if (!map || !bounds.isValid()) return;
    held = false;
    var size = map.getSize();
    var b = freeBox(isSheet() ? sheet.target : null);
    /* Margine mai mică pe zonele înguste (telefon, tabletă), ca
       România să umple spațiul liber */
    var mx = b.r - b.l < 520 ? 10 : 32;
    var my = b.b - b.t < 520 ? 12 : 32;
    map.fitBounds(bounds, {
      paddingTopLeft: [b.l + mx, b.t + my],
      paddingBottomRight: [size.x - b.r + mx, size.y - b.b + my],
      maxZoom: maxZoom || 13,
      animate: !instant && !reduceMotion.matches
    });
  }

  function fitTo(list, instant) {
    if (!list.length) return;
    var bounds = L.latLngBounds(list.map(function (r) { return [r.lat, r.lng]; }));
    fitBounds(bounds, 13, instant);
  }

  /* România întreagă, centrată în partea de hartă care se vede */
  var ROMANIA = L.latLngBounds([43.62, 20.26], [48.27, 29.7]);

  function fitRomania(instant) {
    fitBounds(ROMANIA, 9, instant);
  }

  var fitTimer = 0;
  function scheduleFit() {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(function () {
      if (!query && !filters.size && !me) { fitRomania(); return; }
      var list = results();
      if (list.length) fitTo(list);
      else if (isSheet()) toast(T.empty + '. ' + T.emptyTry);
    }, 380);
  }


  /* ================================================
     6. FOAIA DE JOS (telefon)
     ================================================ */
  /* Pe telefon nu e listă: harta e liberă, iar foaia apare doar cu un
     restaurant ales, până sub poză sau pe tot ecranul. Nu rămâne strânsă
     doar cu titlul: trasă în jos se închide (la fel cu X sau cu o
     atingere pe hartă). */
  var sheet = { state: 'closed', visible: 0, target: 0 };
  var SHEET_ORDER = ['closed', 'half', 'full'];

  function sheetHeights() {
    if (root.dataset.view !== 'detail') return { closed: 0, half: 0, full: 0 };
    var H = root.clientHeight;
    var full = Math.max(160, H - sheetTop());
    /* Se deschide cât să se vadă poza întreagă și marginea cardului de sub ea */
    var photo = el.detail.querySelector('.loc-detail__photo');
    var half = photo.getBoundingClientRect().bottom - el.panel.getBoundingClientRect().top +
      el.detail.scrollTop + 24;
    /* Pe telefoanele mici nu mai rămâne loc de hartă: direct pe tot ecranul */
    return { closed: 0, half: half > full - 48 ? full : Math.round(half), full: full };
  }

  function sheetTop() {
    return el.top.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 6;
  }

  function setVisible(v) {
    sheet.visible = v;
    root.style.setProperty('--sheet-visible', Math.round(v) + 'px');
  }

  function setSheet(state) {
    if (root.dataset.view !== 'detail') state = 'closed';
    var hs = sheetHeights();
    if (state === 'half' && hs.half === hs.full) state = 'full'; /* ca să se deruleze */
    if (state === 'half') el.detail.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    sheet.state = state;
    sheet.target = hs[state];
    root.dataset.sheet = state;
    setVisible(hs[state]);
  }

  var drag = null;
  var dragEndedAt = 0;

  function bindSheet() {
    el.panel.addEventListener('touchstart', function (e) {
      if (!isSheet() || e.touches.length !== 1) { drag = null; return; }
      var t = e.touches[0];
      var view = root.dataset.view === 'detail' ? el.detail : el.listView;
      drag = {
        x0: t.clientX, y0: t.clientY, v0: sheet.visible, mode: null, view: view,
        handle: !!e.target.closest('.loc-panel__grab, .loc-list__head, .loc-detail__bar'),
        lastY: t.clientY, lastT: e.timeStamp, vel: 0
      };
    }, { passive: true });

    el.panel.addEventListener('touchmove', function (e) {
      if (!drag) return;
      var t = e.touches[0];
      var dy = t.clientY - drag.y0;
      var dx = t.clientX - drag.x0;

      if (!drag.mode) {
        if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
        if (Math.abs(dx) > Math.abs(dy)) drag.mode = 'x';
        else if (sheet.state !== 'full' || drag.handle || (dy > 0 && drag.view.scrollTop <= 0)) drag.mode = 'sheet';
        else drag.mode = 'scroll';
        if (drag.mode === 'sheet') root.classList.add('is-dragging');
      }
      if (drag.mode !== 'sheet') return;

      e.preventDefault();
      var hs = sheetHeights();
      var v = drag.v0 - dy;
      if (v > hs.full) v = hs.full + (v - hs.full) * 0.15;   /* rezistență sus */
      if (v < 0) v = 0;
      setVisible(v);

      var dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.vel = (t.clientY - drag.lastY) / dt;
      drag.lastY = t.clientY;
      drag.lastT = e.timeStamp;
    }, { passive: false });

    function end() {
      var d = drag;
      drag = null;
      if (!d || d.mode !== 'sheet') return;
      root.classList.remove('is-dragging');
      dragEndedAt = Date.now();

      var hs = sheetHeights();
      var order = SHEET_ORDER;
      var v = sheet.visible;
      var next;
      if (Math.abs(d.vel) > 0.45) {
        /* aruncată: trece la poziția următoare în direcția mișcării */
        if (d.vel < 0) next = order.filter(function (s) { return hs[s] > v + 2; })[0] || 'full';
        else next = order.filter(function (s) { return hs[s] < v - 2; }).pop() || 'closed';
      } else {
        next = order.reduce(function (best, s) {
          return Math.abs(hs[s] - v) < Math.abs(hs[best] - v) ? s : best;
        }, 'closed');
      }
      if (next === 'closed') closeDetail();
      else setSheet(next);
    }

    el.panel.addEventListener('touchend', end);
    el.panel.addEventListener('touchcancel', end);

    /* Atingere pe mâner: până sub poză ↔ pe tot ecranul */
    el.panel.querySelector('.loc-panel__grab').addEventListener('click', function () {
      if (!isSheet()) return;
      setSheet(sheet.state === 'full' ? 'half' : 'full');
    });
  }


  /* ================================================
     7. LOCAȚIA TA
     ================================================ */
  function setMe(pos) {
    me = pos;
    el.locate.setAttribute('aria-pressed', me ? 'true' : 'false');
    el.locate.setAttribute('aria-label', me ? T.nearOn : T.near);
    if (meMarker) { map.removeLayer(meMarker); meMarker = null; }
    all.forEach(function (r) { r._dist = me ? distanceKm(me, r) : null; });
    if (me) {
      meMarker = L.marker([me.lat, me.lng], {
        icon: L.divIcon({ className: 'loc-pin-wrap', html: '<div class="loc-me"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }),
        keyboard: false,
        interactive: false,
        zIndexOffset: 2000
      }).addTo(map);
    }
  }

  function locate() {
    if (me) {
      setMe(null);
      renderList();
      if (activeId != null) rerenderDetail();
      scheduleFit();
      return;
    }
    if (!navigator.geolocation) {
      toast(T.noGeo);
      return;
    }
    el.locate.classList.add('is-loading');
    navigator.geolocation.getCurrentPosition(function (p) {
      el.locate.classList.remove('is-loading');
      setMe({ lat: p.coords.latitude, lng: p.coords.longitude });
      var list = renderList();
      if (activeId != null) rerenderDetail();
      el.listView.scrollTop = 0;

      /* Tu și cele mai apropiate trei restaurante */
      var near = list.slice(0, 3);
      var bounds = L.latLngBounds([[me.lat, me.lng]]);
      near.forEach(function (r) { bounds.extend([r.lat, r.lng]); });
      fitBounds(bounds, 14);
    }, function (err) {
      el.locate.classList.remove('is-loading');
      toast(err && err.code === 1
        ? T.geoDenied
        : T.geoFail);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 });
  }

  function rerenderDetail() {
    var r = byId[activeId];
    if (!r || root.dataset.view !== 'detail') return;
    var y = el.detail.scrollTop;
    el.detail.innerHTML = detailHTML(r);
    el.detail.scrollTop = y;
  }

  var toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('is-visible'); }, 3200);
  }


  /* ================================================
     8. EVENIMENTE
     ================================================ */
  function bindEvents() {
    /* Căutare: nu caută în timp ce scrii, ci doar la Enter (sau „Caută”
       pe tastatura telefonului, care trimite formularul) */
    el.search.addEventListener('input', function () {
      el.clear.hidden = !el.search.value;
    });

    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      query = el.search.value.trim();
      if (root.dataset.view === 'detail') closeDetail();
      var list = renderList();
      if (isSheet()) {
        refreshPins();
        el.search.blur();   /* închide tastatura, harta se vede întreagă */
      }
      el.listView.scrollTop = 0;
      if (query && list.length === 1) openDetail(list[0].id, { half: true });
      else scheduleFit();
    });

    el.search.addEventListener('focus', function () {
      if (isSheet() && root.dataset.view === 'detail') closeDetail();
    });

    el.search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && el.search.value) {
        e.preventDefault();
        el.clear.click();
      }
    });

    el.clear.addEventListener('click', function () {
      el.search.value = '';
      query = '';
      el.clear.hidden = true;
      renderList();
      if (isSheet()) refreshPins();
      scheduleFit();
      el.search.focus();
    });

    /* Filtre */
    el.chips.addEventListener('click', function (e) {
      var chip = e.target.closest('.loc-chip');
      if (!chip) return;
      var f = chip.dataset.filter;
      if (filters.has(f)) filters.delete(f); else filters.add(f);
      chip.setAttribute('aria-pressed', filters.has(f) ? 'true' : 'false');
      showChip(chip);
      applyFilters();
    });

    /* Rotița mouse-ului derulează pastilele pe orizontală */
    el.chips.addEventListener('wheel', function (e) {
      if (el.chips.scrollWidth <= el.chips.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.chips.scrollLeft += e.deltaY;
    }, { passive: false });

    /* Lista: card ales, „arată tot”, pinul cardului de sub mouse */
    el.list.addEventListener('click', function (e) {
      if (Date.now() - dragEndedAt < 350) return;
      if (e.target.closest('[data-reset]')) { resetAll(); return; }
      var item = e.target.closest('.loc-item');
      if (item) openDetail(+item.dataset.id, { focus: e.detail === 0, half: true });
    });

    el.list.addEventListener('mouseover', function (e) {
      var item = e.target.closest('.loc-item');
      var id = item ? +item.dataset.id : null;
      if (id === hoverId) return;
      var prev = hoverId;
      hoverId = id;
      if (prev != null) paintPin(prev);
      if (id != null) paintPin(id);
      paintClusters();
    });

    el.list.addEventListener('mouseleave', function () {
      var prev = hoverId;
      hoverId = null;
      if (prev != null) paintPin(prev);
      paintClusters();
    });

    /* Detalii: înapoi și trimite */
    el.detail.addEventListener('click', function (e) {
      if (Date.now() - dragEndedAt < 350) return;
      if (e.target.closest('[data-back]')) { closeDetail(); return; }
      if (e.target.closest('[data-share]')) share();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.dataset.view === 'detail' && document.activeElement !== el.search) closeDetail();
    });

    el.locate.addEventListener('click', locate);
    el.zoomIn.addEventListener('click', function () { zoomBy(1); });
    el.zoomOut.addEventListener('click', function () { zoomBy(-1); });

    /* Schimbare între telefon și calculator, rotirea ecranului */
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 120);
    });

    /* Programul se schimbă cu ora: starea se reîmprospătează în fiecare minut */
    setInterval(function () {
      if (filters.has('openNow')) refreshPins();
      var y = el.listView.scrollTop;
      renderList();
      el.listView.scrollTop = y;
      var st = el.detail.querySelector('.loc-detail__state .loc-status');
      if (st && byId[activeId]) st.outerHTML = statusHTML(byId[activeId]);
      var pill = el.detail.querySelector('.loc-now');
      if (pill && byId[activeId]) pill.outerHTML = nowPillHTML(byId[activeId]);
    }, 60000);
  }

  function applyFilters() {
    refreshPins();
    if (activeId != null && !passesFilters(byId[activeId])) closeDetail();
    renderList();
    el.listView.scrollTop = 0;
    scheduleFit();
  }

  function resetAll() {
    filters.clear();
    el.chips.querySelectorAll('.loc-chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
    el.search.value = '';
    query = '';
    el.clear.hidden = true;
    applyFilters();
  }

  function share() {
    var r = byId[activeId];
    if (!r) return;
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: r._full, text: r._full + ', ' + r.address, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { toast(T.copied); }, function () { toast(url); });
    } else {
      toast(url);
    }
  }

  var lastMode = null;

  function layout() {
    var mode = isSheet();
    if (lastMode !== null && mode !== lastMode) {
      if (cluster) refreshPins();   /* căutarea filtrează pinii doar pe telefon */
      rerenderDetail();             /* X pe telefon, „Toate restaurantele” pe calculator */
    }
    lastMode = mode;
    if (mode) {
      root.style.setProperty('--sheet-top', sheetTop() + 'px');
      setSheet(root.dataset.view === 'detail' && sheet.state === 'closed' ? 'half' : sheet.state);
    } else {
      root.removeAttribute('data-sheet');
      root.style.removeProperty('--sheet-visible');
      sheet.visible = 0;
    }
    if (map) {
      map.invalidateSize();
      recenter();
    }
  }


  /* ================================================
     9. PASTILELE DE FILTRARE, pe telefon
     La swipe se opresc în poziții fixe (scroll-snap), care lasă mereu la
     margini un capăt din pastila vecină, ca să se vadă că mai sunt. Pastilele
     au lățimi diferite, deci marginea ecranului ar putea cădea exact între
     două; atunci li se schimbă cu câțiva pixeli spațiul și lățimea, la nevoie
     altfel în prima jumătate a rândului decât în a doua.
     ================================================ */
  var PEEK = 32; /* cât să se vadă, de dorit, din pastila din stânga */

  /* Pozițiile pentru pastile cu lățimile „widths” și spațiul „gap” între ele;
     null dacă la început sau la sfârșit nu se vede bine nicio pastilă tăiată */
  function chipStops(widths, view, pad, gap) {
    var x = pad;
    var chips = widths.map(function (w) {
      var c = { x: x, end: x + w };
      x = c.end + gap;
      return c;
    });
    var max = x - gap + pad - view;

    /* Cât de bine taie o margine a ecranului pastila de acolo. „side”: 1 la
       marginea dreaptă, -1 la stânga. Infinity: se vede prea puțin din ea
       (sub 20px) sau e aproape întreagă (textul nu mai e tăiat) */
    function cut(at, side) {
      var c = chips.filter(function (k) { return at < k.end + gap; })[0];
      if (!c) return Infinity;
      var seen = side > 0 ? at - c.x : c.end - at;
      return seen < 20 || seen > c.end - c.x - 24 ? Infinity : Math.abs(seen - PEEK);
    }

    var cost = cut(view, 1) + cut(max, -1);
    var stops = [0];
    for (var i = 1; i < chips.length; i++) {
      var best = null;
      for (var peek = 20; peek <= 60; peek++) {
        var s = chips[i].x - gap - peek;
        var k = cut(s, -1) + cut(s + view, 1);
        if (s >= 60 && s <= max - 60 && k < (best ? best.k : Infinity)) best = { s: s, k: k };
      }
      stops.push(best ? best.s : null);
    }
    return cost < Infinity ? { cost: cost, stops: stops, chips: chips, max: max } : null;
  }

  var chipRow = null; /* așezarea de acum; null când rândul se derulează liber */

  /* Pastila apăsată la margine, tăiată, vine întreagă în cadru: în cea mai
     apropiată poziție în care se vede toată */
  function showChip(chip) {
    var row = el.chips.getBoundingClientRect();
    var r = chip.getBoundingClientRect();
    if (r.left >= row.left && r.right <= row.right) return;
    var now = el.chips.scrollLeft;
    var left = now + (r.left + r.right - row.left - row.right) / 2; /* la mijloc */
    if (chipRow) {
      var c = chipRow.chips[Array.prototype.indexOf.call(el.chips.children, chip)];
      left = chipRow.stops.concat(chipRow.max).filter(function (s) {
        return s != null && c.x >= s && c.end <= s + el.chips.clientWidth;
      }).sort(function (a, b) { return Math.abs(a - now) - Math.abs(b - now); })[0];
    }
    el.chips.scrollTo({ left: left, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  function placeChips() {
    var chips = Array.prototype.slice.call(el.chips.children);
    el.chips.style.removeProperty('--chip-gap');
    el.chips.style.removeProperty('--chip-grow');
    chips.forEach(function (c) {
      c.style.scrollSnapAlign = c.style.scrollMarginLeft = '';
      c.style.removeProperty('--chip-grow');
    });
    chipRow = null;
    if (!isSheet() || el.chips.scrollWidth <= el.chips.clientWidth) return;

    var widths = chips.map(function (c) { return parseFloat(getComputedStyle(c).width); });
    var pad = parseFloat(getComputedStyle(el.chips).paddingLeft);
    var half = chips.length / 2;
    var best = null;
    /* „grow”: cu cât se lățesc pastilele, „more”: cu cât în plus cele din a
       doua jumătate */
    function tryGrow(grow, more) {
      var wide = widths.map(function (w, i) { return w + grow + (i < half ? 0 : more); });
      for (var gap = 6; gap <= 14; gap++) {
        var p = chipStops(wide, el.chips.clientWidth, pad, gap);
        if (!p) continue;
        /* Întâi cât mai aproape de aspectul obișnuit */
        p.cost = p.cost / 8 + Math.abs(grow) + Math.abs(more) + Math.abs(gap - 8);
        p.gap = gap;
        p.grow = grow;
        p.more = more;
        if (!best || p.cost < best.cost) best = p;
      }
    }
    for (var more = 0; more <= 12 && !best; more++) {
      for (var grow = -6; grow <= 8; grow++) {
        tryGrow(grow, more);
        if (more) tryGrow(grow, -more);
      }
    }
    if (!best) return;
    chipRow = best;
    el.chips.style.setProperty('--chip-gap', best.gap + 'px');
    el.chips.style.setProperty('--chip-grow', best.grow / 2 + 'px');
    if (best.more) chips.forEach(function (c, i) {
      if (i >= half) c.style.setProperty('--chip-grow', (best.grow + best.more) / 2 + 'px');
    });
    /* Prima și ultima pastilă au locul lor din CSS: capetele rândului */
    chips.slice(1, -1).forEach(function (c, i) {
      var s = best.stops[i + 1];
      if (s == null) c.style.scrollSnapAlign = 'none';
      else c.style.scrollMarginLeft = best.chips[i + 1].x - s + 'px';
    });
  }

  var chipsW = 0;
  function onChipsResize() { /* tastatura telefonului schimbă doar înălțimea */
    if (el.chips.clientWidth === chipsW) return;
    chipsW = el.chips.clientWidth;
    placeChips();
  }
  onChipsResize();
  window.addEventListener('resize', onChipsResize);
  if (document.fonts) document.fonts.ready.then(placeChips);


  /* ================================================
     10. PORNIRE
     ================================================ */
  bindSheet();

  fetch(P + 'data/restaurants.json')
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(function (data) {
      all = (data.restaurants || []).filter(function (r) { return r.lat != null && r.lng != null; }).map(prepare);
      all.forEach(function (r) { byId[r.id] = r; });

      root.dataset.view = 'list';
      layout();
      renderList();

      var m = /^#r(\d+)$/.exec(location.hash);
      var start = m ? byId[+m[1]] : null;
      initMap(function () {
        if (start) map.setView([start.lat, start.lng], 15, { animate: false });
        else fitRomania(true);
      });
      bindEvents();
      layout();

      if (start) {
        openDetail(start.id, { noPan: true });
        focusOn(start);
      }

      /* Animațiile foii doar după prima așezare */
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { root.classList.add('is-ready'); });
      });
    })
    .catch(function (err) {
      mapReady();
      console.error('Locații: nu s-au putut încărca restaurantele', err);
      el.count.textContent = T.failed;
      el.list.innerHTML = '<li class="loc-empty"><i class="ph-bold ph-warning" aria-hidden="true"></i>' +
        '<b>' + T.failed + '</b><span>' + T.failedTry + '</span></li>';
    });
})();
