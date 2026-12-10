/* The Book of Proof: page turning (shared by index.html + case-studies.html) */
(function () {
  var book = document.getElementById('book');
  if (!book) return;
  var sp = [].slice.call(book.querySelectorAll(':scope > .spread'));
  var nav = document.querySelector('.book-nav');
  var prev = nav && nav.querySelector('.bn.prev');
  var next = nav && nav.querySelector('.bn.next');
  var count = nav && nav.querySelector('.bn-count');
  var dots = nav && nav.querySelector('.book-dots');
  var last = sp.length - 1, i = 0, busy = false;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var MOB = window.matchMedia('(max-width: 760px)');
  var FX = ['is-on', 'under', 'half-l', 'half-r', 'opening', 'closing', 'reveal', 'unreveal', 'm-out-f', 'm-out-b', 'm-in-f', 'm-in-b'];

  sp[last].classList.add('is-last');

  function clone(leaf) {
    var c = leaf.cloneNode(true);
    c.removeAttribute('id');
    [].forEach.call(c.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
    [].forEach.call(c.querySelectorAll('img[loading]'), function (n) { n.removeAttribute('loading'); });
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  /* inside of the cover = page 1's picture */
  var back = book.querySelector('.cv-back'), firstArt = sp[1] && sp[1].querySelector('.leaf.art');
  if (back && firstArt) back.appendChild(clone(firstArt));

  if (dots) sp.forEach(function (_, k) {
    if (!k) return;
    var d = document.createElement('button');
    d.type = 'button';
    d.setAttribute('aria-label', 'Go to page ' + k);
    d.onclick = function () { go(k); };
    dots.appendChild(d);
  });

  function paint() {
    sp.forEach(function (s, k) {
      FX.forEach(function (c) { s.classList.remove(c); });
      if (k === i) s.classList.add('is-on');
      s.inert = k !== i;
      s.setAttribute('aria-hidden', k === i ? 'false' : 'true');
    });
    book.classList.toggle('is-closed', i === 0);
    if (prev) prev.disabled = i === 0;
    if (next) next.disabled = i === last;
    if (count) count.textContent = i === 0 ? 'Cover' : 'Page ' + i + ' of ' + last;
    if (dots) [].forEach.call(dots.children, function (d, k) {
      d.className = k + 1 === i ? 'on' : '';
      if (k + 1 === i) d.setAttribute('aria-current', 'page'); else d.removeAttribute('aria-current');
    });
  }

  function finish(n, ms, extra) {
    setTimeout(function () { if (extra) extra(); i = n; busy = false; paint(); }, ms);
  }

  function go(n) {
    if (busy || n === i || n < 0 || n > last) return;
    var cur = sp[i], nx = sp[n], fwd = n > i;
    if (window.dataLayer) window.dataLayer.push({ event: 'proof_book_turn', page: n });
    if (RM.matches) { i = n; paint(); return; }
    busy = true;
    nx.inert = false;
    book.classList.remove('is-closed');

    if (MOB.matches) {
      if (i === 0) { nx.classList.add('is-on'); cur.classList.add('opening'); return finish(n, 700); }
      if (n === 0) { nx.classList.add('is-on', 'closing'); cur.classList.add('is-on'); return finish(n, 700); }
      cur.classList.add(fwd ? 'm-out-f' : 'm-out-b');
      nx.classList.add('is-on', fwd ? 'm-in-f' : 'm-in-b');
      return finish(n, 380);
    }

    if (i === 0) { nx.classList.add('is-on', 'reveal'); cur.classList.add('opening'); return finish(n, 1300); }
    if (n === 0) { nx.classList.add('is-on', 'closing'); cur.classList.add('unreveal'); return finish(n, 1300); }

    /* a real leaf turns over the spine: front = this page, back = the next one */
    nx.classList.add('is-on', 'under');
    cur.classList.add(fwd ? 'half-l' : 'half-r');
    var f = document.createElement('div'), a = document.createElement('div'), b = document.createElement('div');
    f.className = 'flip ' + (fwd ? 'fwd' : 'back');
    f.setAttribute('aria-hidden', 'true');
    a.className = 'face a'; b.className = 'face b';
    a.appendChild(clone(cur.querySelector(fwd ? '.leaf.words' : '.leaf.art')));
    b.appendChild(clone(nx.querySelector(fwd ? '.leaf.art' : '.leaf.words')));
    f.appendChild(a); f.appendChild(b);
    book.appendChild(f);
    finish(n, 850, function () { f.remove(); });
  }

  if (prev) prev.onclick = function () { go(i - 1); };
  if (next) next.onclick = function () { go(i + 1); };
  var face = book.querySelector('.cover-face');
  if (face) face.onclick = function () { go(1); };

  /* desktop: click a page to turn it (right page = forward, left page = back) */
  book.addEventListener('click', function (e) {
    if (MOB.matches || e.target.closest('a, button, figure')) return;
    var leaf = e.target.closest('.spread.is-on .leaf');
    if (!leaf || window.getSelection().toString()) return;
    go(leaf.classList.contains('words') ? i + 1 : i - 1);
  });

  /* arrow keys: when the book has focus, or it fills most of the screen */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
    var r = book.getBoundingClientRect(), h = window.innerHeight;
    var focused = book.contains(document.activeElement) || (nav && nav.contains(document.activeElement));
    if (!focused && (r.top > h * 0.6 || r.bottom < h * 0.4)) return;
    e.preventDefault();
    go(i + (e.key === 'ArrowRight' ? 1 : -1));
  });

  /* swipe */
  var x0 = null, y0 = null;
  book.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  book.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) go(i + (dx < 0 ? 1 : -1));
    x0 = y0 = null;
  });

  [].forEach.call(document.querySelectorAll('[data-go]'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      go(+a.getAttribute('data-go'));
      book.scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth', block: 'center' });
    });
  });

  paint();
})();

/* Hide the floating phone CTA while the book controls are on screen */
(function () {
  var cta = document.querySelector('.sticky-cta'), nav = document.querySelector('.book-nav');
  if (!cta || !nav || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (es) { cta.classList.toggle('away', es[0].isIntersecting); }, { threshold: 0 }).observe(nav);
})();
