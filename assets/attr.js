/* Remembers which ad, post or email brought someone in, so the live sign-up can record it later in the visit.
   Same storage keys as giveaway.js and live.js. Add to every page that links to /live.html. */
(function () {
  var q = new URLSearchParams(location.search), a = {}, any = false;
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'li_fat_id'].forEach(function (k) { var v = q.get(k); if (v) { a[k] = v.slice(0, 120); any = true; } });
  if (!any) return;
  a.landing = (location.pathname + location.search).slice(0, 250); a.referrer = (document.referrer || '').slice(0, 200);
  try { sessionStorage.setItem('lbm_gw_attr', JSON.stringify(a)); if (!localStorage.getItem('lbm_gw_first')) localStorage.setItem('lbm_gw_first', JSON.stringify(a)); } catch (e) {}
})();
