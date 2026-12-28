(function () {
  'use strict';
  var doc = document;
  doc.documentElement.classList.add('js');

  /* ---------- الفيديو: ما بيتحمّل إلا لما تنكبس عليه ---------- */
  var playBtn = doc.getElementById('playBtn');
  var player = doc.getElementById('player');
  if (playBtn && player) {
    playBtn.addEventListener('click', function () {
      var v = doc.createElement('video');
      v.src = 'assets/reel.mp4';
      v.poster = 'assets/poster.jpg';
      v.controls = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.preload = 'auto';
      player.innerHTML = '';
      player.appendChild(v);
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
      v.focus();
    });
  }

  /* ---------- قبل وبعد ---------- */
  var shots = [
    ['1_office', 'المكتب'],
    ['2_opus', 'أوبس 5.6'],
    ['3_candy', 'الحلويات'],
    ['4_kids', 'غرفة الأطفال'],
    ['5_space', 'الفضاء'],
    ['6_sea', 'البحر'],
    ['7_toybox', 'الغرفة عالمكتب']
  ];
  var stage = doc.getElementById('stage');
  var range = doc.getElementById('range');
  var imgBefore = doc.getElementById('imgBefore');
  var imgAfter = doc.getElementById('imgAfter');
  var shotsBox = doc.getElementById('shots');
  var current = -1;
  var compareReady = false;

  function setPos(v) {
    stage.style.setProperty('--pos', v + '%');
  }

  function showShot(i) {
    if (i === current) return;
    current = i;
    var s = shots[i];
    imgBefore.src = 'assets/' + s[0] + '_before.webp';
    imgAfter.src = 'assets/' + s[0] + '_after.webp';
    imgBefore.alt = s[1] + ': خطوط بلندر';
    imgAfter.alt = s[1] + ': النتيجة';
    var tabs = shotsBox.children;
    for (var k = 0; k < tabs.length; k++) {
      var on = k === i;
      tabs[k].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[k].tabIndex = on ? 0 : -1;
    }
  }

  if (stage && range && shotsBox) {
    shots.forEach(function (s, i) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'shot';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', 'false');
      b.textContent = (i + 1) + ' · ' + s[1];
      b.addEventListener('click', function () {
        showShot(i);
        range.value = 50;
        setPos(50);
        if (b.scrollIntoView && shotsBox.scrollWidth > shotsBox.clientWidth) {
          b.scrollIntoView({ block: 'nearest', inline: 'center' });
        }
      });
      b.addEventListener('keydown', function (e) {
        var d = 0;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = 1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = -1;
        if (!d) return;
        e.preventDefault();
        var n = (i + d + shots.length) % shots.length;
        shotsBox.children[n].focus();
        shotsBox.children[n].click();
      });
      shotsBox.appendChild(b);
    });

    range.addEventListener('input', function () { setPos(range.value); });

    /* السحب باللمس من أي مكان بالصورة */
    var dragging = false;
    function fromEvent(e) {
      var r = stage.getBoundingClientRect();
      var x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      var v = Math.max(0, Math.min(100, (x / r.width) * 100));
      range.value = v;
      setPos(v);
    }
    stage.addEventListener('pointerdown', function (e) {
      dragging = true;
      if (stage.setPointerCapture) { try { stage.setPointerCapture(e.pointerId); } catch (_) {} }
      fromEvent(e);
    });
    stage.addEventListener('pointermove', function (e) { if (dragging) fromEvent(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
      stage.addEventListener(n, function () { dragging = false; });
    });

    /* الصور تتحمّل عند الوصول إلها */
    var startCompare = function () {
      if (compareReady) return;
      compareReady = true;
      showShot(0);
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { startCompare(); io.disconnect(); }
        });
      }, { rootMargin: '300px 0px' });
      io.observe(stage);
    } else {
      startCompare();
    }
  }

  /* ---------- أزرار النسخ (مع حل بديل لمتصفح إنستغرام) ---------- */
  function selectNode(node) {
    try {
      var sel = window.getSelection();
      var r = doc.createRange();
      r.selectNodeContents(node);
      sel.removeAllRanges();
      sel.addRange(r);
      return true;
    } catch (_) { return false; }
  }

  function legacyCopy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px';
    doc.body.appendChild(ta);
    var ok = false;
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = doc.execCommand('copy');
    } catch (_) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }

  function flash(btn, ok) {
    var old = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', old);
    btn.textContent = ok ? 'انتسخ ✓' : 'انسخه بإيدك';
    btn.classList.toggle('ok', ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(function () {
      btn.textContent = old;
      btn.classList.remove('ok');
    }, 2200);
  }

  function hintFor(node, msg) {
    var box = node.closest('.promptbox');
    var hint = box && box.querySelector('.hint');
    if (hint) hint.textContent = msg;
  }

  doc.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-copy]');
    if (!btn) return;
    var node = doc.getElementById(btn.getAttribute('data-copy'));
    if (!node) return;
    var text = node.textContent;

    var done = function (ok) {
      if (ok) {
        flash(btn, true);
        hintFor(node, '');
      } else {
        selectNode(node);
        flash(btn, false);
        hintFor(node, 'ظلّلنا لك النص. اكبس عليه مطوّل واختار «نسخ».');
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () { done(true); },
        function () { done(legacyCopy(text)); }
      );
    } else {
      done(legacyCopy(text));
    }
  });

  /* ---------- حركة خفيفة عند الظهور ---------- */
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = doc.querySelectorAll('.sec, .end');
  if (!calm && 'IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); ro.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { el.classList.add('reveal'); ro.observe(el); });
  }
})();
