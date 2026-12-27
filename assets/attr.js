/* Remembers which ad, post or email brought someone in, so the live sign-up can record it later in the visit.
   Same storage keys as giveaway.js and live.js. Add to every page that links to /live.html. */
(function () {
  var q = new URLSearchParams(location.search), a = {}, any = false;
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'li_fat_id'].forEach(function (k) { var v = q.get(k); if (v) { a[k] = v.slice(0, 120); any = true; } });
  if (!any) return;
  a.landing = (location.pathname + location.search).slice(0, 250); a.referrer = (document.referrer || '').slice(0, 200);
  try { sessionStorage.setItem('lbm_gw_attr', JSON.stringify(a)); if (!localStorage.getItem('lbm_gw_first')) localStorage.setItem('lbm_gw_first', JSON.stringify(a)); } catch (e) {}
})();

// Fills in the next webinar date wherever a page has data-live-date. If anything fails, the words already there stay.
(function () { var el = document.querySelectorAll('[data-live-date]'); if (!el.length || !window.fetch) return;
  fetch('/data/live-config.json').then(function (r) { return r.json(); }).then(function (c) {
    var today = new Intl.DateTimeFormat('en-CA', { timeZone: c.timezone }).format(new Date()), now = new Date().toLocaleTimeString('en-GB', { timeZone: c.timezone, hour: '2-digit', minute: '2-digit' }), d = new Date(c.firstDate + 'T12:00:00Z'), k;
    while ((k = d.toISOString().slice(0, 10)) < today || (k === today && now >= '19:00') || c.skipDates.indexOf(k) > -1) d.setUTCDate(d.getUTCDate() + 7);
    var t = 'Free live webinar: ' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }) + ', 5:30 PM ' + c.tzLabel + '.';
    el.forEach(function (e) { e.textContent = t; }); }).catch(function () {}); })();
