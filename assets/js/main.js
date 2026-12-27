/* Sheth Juris: site scripts (no dependencies) */
(function () {
  'use strict';

  /* ---------- Storage helpers (storage can be missing or throw) ---------- */
  var memory = {};
  function store(key, val) {
    try { localStorage.setItem(key, val); return; } catch (e) {}
    try { sessionStorage.setItem(key, val); return; } catch (e) {}
    memory[key] = val;
  }
  function read(key) {
    try { var v = localStorage.getItem(key); if (v !== null) return v; } catch (e) {}
    try { var s = sessionStorage.getItem(key); if (s !== null) return s; } catch (e) {}
    return memory[key] || null;
  }

  var reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- Bar Council disclaimer gate ---------- */
  var KEY = 'sj_disclaimer_accepted_v1';
  var dz = document.getElementById('disclaimer');
  if (dz && read(KEY) !== 'yes') {
    var lastFocus = document.activeElement;
    dz.classList.add('show');
    dz.removeAttribute('hidden');
    document.body.classList.add('dz-lock');
    var agree = dz.querySelector('[data-dz-agree]');
    var exit = dz.querySelector('[data-dz-exit]');
    var focusables = function () { return dz.querySelectorAll('button, a[href]'); };
    setTimeout(function () { if (agree) agree.focus(); }, 30);

    dz.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = focusables(); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    if (agree) agree.addEventListener('click', function () {
      store(KEY, 'yes');
      /* Release the page at once; the short fade-out plays over it. */
      dz.classList.add('closing');
      dz.inert = true;
      document.body.classList.remove('dz-lock');
      setTimeout(function () {
        dz.classList.remove('show', 'closing');
        dz.setAttribute('hidden', '');
      }, reduceMotion ? 0 : 150);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    });
    if (exit) exit.addEventListener('click', function () {
      window.location.href = 'https://www.google.com/';
    });
  }

  /* ---------- Header: shadow on scroll + mobile menu ---------- */
  var header = document.querySelector('.site-header');
  var onScroll = function () { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  var toggle = document.querySelector('.nav-toggle');
  if (toggle && header) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        header.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus();
      }
    });
  }

  /* ---------- Carousel (native scroller + buttons + arrow keys) ---------- */
  document.querySelectorAll('[data-carousel]').forEach(function (car) {
    var track = car.querySelector('.carousel-track');
    var prev = car.querySelector('[data-prev]');
    var next = car.querySelector('[data-next]');
    if (!track) return;
    var step = function () { var c = track.firstElementChild; return c ? c.getBoundingClientRect().width + 12 : 280; };
    var update = function () {
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    };
    if (prev) prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
    if (next) next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); track.scrollBy({ left: step(), behavior: 'smooth' }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: -step(), behavior: 'smooth' }); }
    });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* ---------- Moving between pages ----------
     Links are fetched as soon as the visitor points at them, so the next page
     is ready when the fade ends. Browsers without cross-page view transitions
     get a short fade-out here. */
  var pageLink = function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return null;
    if (a.protocol !== location.protocol || a.host !== location.host) return null;
    if (a.pathname === location.pathname && a.search === location.search) return null;
    return a;
  };
  if (/^http/.test(location.protocol)) {
    var fetched = {};
    var prefetch = function (e) {
      var a = pageLink(e), url = a && a.href.split('#')[0];
      if (!url || fetched[url]) return;
      fetched[url] = true;
      var l = document.createElement('link'); l.rel = 'prefetch'; l.href = url;
      document.head.appendChild(l);
    };
    document.addEventListener('pointerover', prefetch, { passive: true });
    document.addEventListener('focusin', prefetch);
  }
  if (!reduceMotion && !('onpagereveal' in window)) {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = pageLink(e);
      if (!a) return;
      e.preventDefault();
      document.body.classList.add('leaving');
      setTimeout(function () { location.href = a.href; }, 180);
    });
    /* Back button: the browser may restore this page as it was left */
    window.addEventListener('pageshow', function () { document.body.classList.remove('leaving'); });
  }

  /* ---------- Reveal on scroll ----------
     Only content below the first screen is hidden, and only when it can be
     revealed again. Styles are in the Motion section of style.css. */
  var fadeIn = function (el, delay) {
    if (reduceMotion) { el.classList.remove('rv'); return; }
    el.classList.remove('rv', 'rv-in');
    void el.offsetWidth; /* restart if already playing */
    el.style.setProperty('--rv-delay', delay + 'ms');
    el.classList.add('rv-in');
    var done = function (e) {
      if (e.target !== el) return;
      el.classList.remove('rv-in'); el.style.removeProperty('--rv-delay');
      el.removeEventListener('animationend', done);
    };
    el.addEventListener('animationend', done);
  };
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        if (en.target.classList.contains('rv')) fadeIn(en.target, Math.min(n++, 5) * 60);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('main .section-head, main .split > *, main .overview > *, main .lower > *, main .area-card, main .pillar, main .services li, main .person-card, main .article-card, main .faq, main .cta-band').forEach(function (el) {
      if (el.parentElement.closest('.rv') || el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add('rv');
      io.observe(el);
    });
    /* Keyboard focus never lands on something invisible */
    document.addEventListener('focusin', function (e) {
      var hid = e.target.closest && e.target.closest('.rv');
      if (hid) { io.unobserve(hid); hid.classList.remove('rv'); }
    });
  }

  /* ---------- Resources filter ---------- */
  var chips = document.querySelectorAll('[data-filter]');
  if (chips.length) {
    var cards = document.querySelectorAll('[data-category]');
    var empty = document.getElementById('no-articles');
    var apply = function (cat, animate) {
      var shown = 0;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-filter') === cat ? 'true' : 'false'); });
      cards.forEach(function (card) {
        var ok = cat === 'all' || card.getAttribute('data-category') === cat;
        card.hidden = !ok; if (ok) shown++;
        if (animate && ok) fadeIn(card, 0);
      });
      if (empty) empty.hidden = shown !== 0;
      store('sj_resources_filter', cat);
    };
    chips.forEach(function (c) { c.addEventListener('click', function () { apply(c.getAttribute('data-filter'), true); }); });
    var saved = read('sj_resources_filter');
    var valid = saved && Array.prototype.some.call(chips, function (c) { return c.getAttribute('data-filter') === saved; });
    apply(valid ? saved : 'all');
  }

  /* ---------- Contact form ----------
     To receive enquiries, set data-endpoint on the form to a form service
     (e.g. Formspree) or your own handler. Without it, the form opens the
     visitor's email app with the message filled in. */
  var form = document.getElementById('contact-form');
  if (form) {
    var status = form.querySelector('.form-status');
    var showStatus = function (html) { status.innerHTML = html; status.classList.add('show'); status.focus(); };
    var check = function (field) {
      var input = field.querySelector('input, select, textarea');
      if (!input) return true;
      var ok = input.type === 'checkbox'
        ? (input.checked || !input.required)
        : (input.checkValidity() && (!input.required || String(input.value).trim() !== ''));
      field.classList.toggle('invalid', !ok);
      input.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok;
    };
    form.querySelectorAll('.field input, .field select, .field textarea').forEach(function (el) {
      el.addEventListener('blur', function () { check(el.closest('.field')); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = form.querySelectorAll('.field');
      var allOk = true, firstBad = null;
      fields.forEach(function (f) { if (!check(f)) { allOk = false; if (!firstBad) firstBad = f; } });
      if (!allOk) { var i = firstBad.querySelector('input, select, textarea'); if (i) i.focus(); return; }

      var data = new FormData(form);
      var endpoint = form.getAttribute('data-endpoint');
      if (endpoint) {
        var btn = form.querySelector('[type=submit]'); btn.disabled = true;
        fetch(endpoint, { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
          .then(function (r) {
            if (!r.ok) throw new Error('bad');
            form.reset();
            showStatus('<strong>Thank you.</strong> Your message has been received. We will get back to you shortly.');
          })
          .catch(function () {
            showStatus('Sorry, the message could not be sent. Please email us at <a href="mailto:' + form.dataset.email + '">' + form.dataset.email + '</a>.');
          })
          .finally(function () { btn.disabled = false; });
        return;
      }
      var lines = [
        'Name: ' + data.get('name'),
        'Email: ' + data.get('email'),
        'Phone: ' + (data.get('phone') || '-'),
        'Practice area: ' + (data.get('area') || '-'),
        '',
        data.get('message')
      ];
      var href = 'mailto:' + form.dataset.email + '?subject=' + encodeURIComponent('Consultation request: ' + data.get('name')) + '&body=' + encodeURIComponent(lines.join('\n'));
      window.location.href = href;
      showStatus('Your email app should open with this message ready to send. If it does not, please write to <a href="mailto:' + form.dataset.email + '">' + form.dataset.email + '</a>.');
    });
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
