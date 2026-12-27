/* Giveaway Gauntlet episode list. Reads /data/gauntlet-episodes.json (newest first).
   <div class="ep-list" data-limit="1"></div> shows the newest N; no data-limit = all.
   Lite embed: thumbnail + play button; the YouTube player loads only on click. */
(function () {
  var lists = document.querySelectorAll('.ep-list');
  if (!lists.length) return;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(d) { var p = d.split('-'); var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1]; return m + ' ' + (+p[2]) + ', ' + p[0]; }
  function card(e, n) {
    return '<article class="ep-card ep-real">' +
      '<button type="button" class="ep-play" data-id="' + esc(e.id) + '" aria-label="Play: ' + esc(e.title) + '">' +
      '<img src="https://i.ytimg.com/vi/' + esc(e.id) + '/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">' +
      '<span class="ep-btn" aria-hidden="true"><svg viewBox="0 0 68 48"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.2.3 34 .3 34 .3s-21.2 0-26.5 1.4a8.5 8.5 0 0 0-6 6C.1 13 .1 24 .1 24s0 11 1.4 16.3a8.5 8.5 0 0 0 6 6C12.8 47.7 34 47.7 34 47.7s21.2 0 26.5-1.4a8.5 8.5 0 0 0 6-6C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z" fill="#b3141c"/><path d="M45 24 27 14v20z" fill="#fbe08a"/></svg></span>' +
      '</button>' +
      '<div class="ep-eyebrow">Episode ' + (n < 10 ? '0' : '') + n + ' &#9733; ' + fmt(e.published) + '</div>' +
      '<h3>' + esc(e.title) + '</h3></article>';
  }
  fetch('/data/gauntlet-episodes.json').then(function (r) { return r.json(); }).then(function (d) {
    var eps = d.episodes || [], total = eps.length;
    lists.forEach(function (el) {
      var lim = parseInt(el.getAttribute('data-limit') || '0', 10);
      var show = lim ? eps.slice(0, lim) : eps;
      el.insertAdjacentHTML('afterbegin', show.map(function (e, i) { return card(e, total - i); }).join('')); // never rebuild the list: that kills the sign-up button inside it
    });
  }).catch(function () {});
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('.ep-play');
    if (!b) return;
    var id = b.getAttribute('data-id');
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
    f.title = b.getAttribute('aria-label').replace(/^Play: /, '');
    f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    f.className = 'ep-frame';
    b.replaceWith(f);
    window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: 'gauntlet_play', video_id: id });
  });
})();
