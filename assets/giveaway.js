/* Giveaway 001: page engine for giveaway.html, giveaway-thanks.html, giveaway-rules.html, call-booked.html.
   All copy, dates, values and endpoints come from /data/giveaway-config.json.
   Tracking: dataLayer pushes only; GTM maps them to GA4 + Meta (deployment.md, GTM-first).
   Forms: none in the HTML. The entry form is built from config.form.steps and opens only
   from a button (memory: no exposed forms). Honeypot + 3 second time guard on submit. */
(function () {
  'use strict';
  var CONFIG_URL = '/data/giveaway-config.json?v=20261217a';
  var doc = document, PAGE = doc.body.getAttribute('data-page') || 'landing';
  var qs = new URLSearchParams(location.search);
  window.dataLayer = window.dataLayer || [];

  fetch(CONFIG_URL, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(boot).catch(function (e) {
    console.error('giveaway config failed', e);
    doc.body.classList.add('gw-noconfig');
  });

  function boot(C) {
    var EV = C.tracking.events;

    /* ---------------- helpers ---------------- */
    function $(s, r) { return (r || doc).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
    function push(event, params) {
      var d = { event: event, giveaway_id: C.id, page_type: 'giveaway_' + PAGE };
      if (params) for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) d[k] = params[k];
      window.dataLayer.push(d);
    }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
    function sum(list) { return (list || []).reduce(function (a, b) { return a + (Number(b.value) || 0); }, 0); }
    var MOCK = C.api.mockHosts.indexOf(location.hostname) !== -1 || qs.get('gw_mock') === '1';

    // Staging clock override (mock mode only): ?gw_now=2027-01-06T10:00:00-08:00
    var skew = 0;
    if (MOCK && qs.get('gw_now')) { var fake = Date.parse(qs.get('gw_now')); if (!isNaN(fake)) skew = fake - Date.now(); }
    function now() { return Date.now() + skew; }

    var D = {}; ['open', 'close', 'winner', 'claim'].forEach(function (k) { D[k] = Date.parse(C.dates[k]); });
    function fmtLong(t) {
      if (isNaN(t)) return 'a date to be announced';
      var d = new Date(t);
      return d.toLocaleDateString('en-US', { timeZone: C.timezone, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) +
        ' at ' + d.toLocaleTimeString('en-US', { timeZone: C.timezone, hour: 'numeric', minute: '2-digit' }) + ' ' + C.tzLabel;
    }
    function fmtShort(t) { if (isNaN(t)) return 'TBA'; return new Date(t).toLocaleDateString('en-US', { timeZone: C.timezone, month: 'long', day: 'numeric' }); }

    var stack = C.valueStack || { core: [], bonus: [] };
    var totalValue = sum(stack.core) + sum(stack.bonus);
    var grandArv = C.prizes.grand.arv || 0;
    var refArv = (C.prizes.referral.on && C.prizes.referral.arv) || 0;

    var TOK = {
      open: fmtLong(D.open), close: fmtLong(D.close), winner: fmtLong(D.winner), claim: fmtLong(D.claim),
      openShort: fmtShort(D.open), closeShort: fmtShort(D.close), winnerShort: fmtShort(D.winner), claimShort: fmtShort(D.claim),
      grandPrize: C.prizes.grand.short, grandPrizeName: C.prizes.grand.name, secondPrize: C.prizes.second.name, referralPrize: C.prizes.referral.name,
      secondLine: C.prizes.second.line, claimLine: C.prizes.second.claim, referralLine: C.prizes.referral.line,
      cap: C.cap ? C.cap.toLocaleString('en-US') : '', voidStates: C.voidStates || '',
      totalValue: totalValue ? money(totalValue) : 'TODO value',
      arv: grandArv ? money(grandArv) : 'TODO ARV',
      totalArv: grandArv ? money(grandArv + refArv) + (C.prizes.referral.on && !refArv ? ' (plus the Referral Prize, TODO)' : '') : 'TODO',
      sponsor: C.sponsor, sponsorAddress: C.sponsorAddress, sponsorEmail: C.sponsorEmail,
      siteUrl: C.siteUrl, landingPath: C.landingPath, rulesUrl: C.rulesUrl, bookingUrl: C.bookingUrl,
      grandIncluded: C.prizes.grand.included, grandNotIncluded: C.prizes.grand.notIncluded,
      secondRule: C.prizes.second.rulesLine, auditRule: (C.prizes.audit && C.prizes.audit.rulesLine) || '',
      referralArv: refArv ? money(refArv) : 'TODO',
      referralRule: C.prizes.referral.on
        ? (C.prizes.referral.rulesLine || ('Referral Prize: if the Grand Prize winner entered through an eligible entrant\'s personal referral link, that referring entrant wins ' + C.prizes.referral.name + ' (ARV: ' + (refArv ? money(refArv) : 'TODO') + '). Referrals are never part of the judging score.'))
        : ''
    };
    var HTMLTOK = {
      rulesLink: '<a href="' + esc(C.rulesUrl) + '" target="_blank" rel="noopener">' + esc(C.rulesLinkText || 'Official Rules') + '</a>',
      privacyLink: '<a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>'
    };
    function T(str, extra, depth) {
      depth = depth || 0;
      return String(str == null ? '' : str).replace(/\{\{(\w+)\}\}/g, function (m, k) {
        if (extra && k in extra) return extra[k];
        if (k in TOK) return depth < 3 ? T(TOK[k], extra, depth + 1) : TOK[k];
        if (k in HTMLTOK) return k === 'rulesLink' ? (C.rulesLinkText || 'Official Rules') : 'Privacy Policy';
        return m;
      });
    }
    function H(str, extra) { // escaped text, with the two link tokens turned into links
      var marked = String(str == null ? '' : str).replace(/\{\{(rulesLink|privacyLink)\}\}/g, '\u0001$1\u0002');
      return esc(T(marked, extra)).replace(/\u0001(\w+)\u0002/g, function (m, k) { return HTMLTOK[k]; });
    }
    function get(path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, C); }

    /* ---------------- copy slots ---------------- */
    $$('[data-k]').forEach(function (el) { var v = get(el.getAttribute('data-k')); if (v != null) el.textContent = T(v); });
    $$('[data-kh]').forEach(function (el) { var v = get(el.getAttribute('data-kh')); if (v != null) el.innerHTML = H(v); });
    $$('[data-href]').forEach(function (el) { var v = get(el.getAttribute('data-href')); if (v) el.setAttribute('href', v); });

    /* ---------------- attribution ---------------- */
    var ATTR_KEY = 'lbm_gw_attr', FIRST_KEY = 'lbm_gw_first';
    function readAttr() {
      var a = {}, any = false;
      C.tracking.utmKeys.concat(C.tracking.clickKeys, ['ref']).forEach(function (k) { var v = qs.get(k); if (v) { a[k] = v.slice(0, 120); any = true; } });
      var stored = {};
      try { stored = JSON.parse(sessionStorage.getItem(ATTR_KEY) || '{}'); } catch (e) {}
      if (any) {
        a.landing = (location.pathname + location.search).slice(0, 250);
        a.referrer = (doc.referrer || '').slice(0, 200);
        try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(a)); } catch (e) {}
        try { if (!localStorage.getItem(FIRST_KEY)) localStorage.setItem(FIRST_KEY, JSON.stringify(a)); } catch (e) {}
        return a;
      }
      if (!stored.landing) { stored.landing = location.pathname; stored.referrer = (doc.referrer || '').slice(0, 200); }
      return stored;
    }
    var ATTR = readAttr();
    function firstTouch() { try { return JSON.parse(localStorage.getItem(FIRST_KEY) || '{}'); } catch (e) { return {}; } }
    function cookie(n) { var m = doc.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }

    /* ---------------- phase + countdown ---------------- */
    function phase() { var t = now(); if (isNaN(D.open)) return 'before'; return t < D.open ? 'before' : t <= D.close ? 'open' : t < D.winner ? 'closed' : 'announced'; }
    var PH = phase();
    doc.body.setAttribute('data-phase', PH);
    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function buildCountdown(el, target, labelText) {
      el.innerHTML = '<p class="gw-cd-label">' + esc(labelText) + '</p><div class="gw-cd-row" role="timer">' +
        C.page.countdown.labels.map(function (l) { return '<div class="gw-cd-cell"><span class="gw-cd-num">00</span><span class="gw-cd-unit">' + esc(l) + '</span></div>'; }).join('') + '</div>';
      var nums = $$('.gw-cd-num', el), fired = false;
      function tick() {
        var ms = Math.max(0, target - now()), s = Math.floor(ms / 1000);
        var p = [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60];
        nums.forEach(function (n, i) { n.textContent = i === 0 ? String(p[0]) : pad(p[i]); });
        el.setAttribute('aria-label', labelText + ' ' + p[0] + ' days, ' + p[1] + ' hours, ' + p[2] + ' minutes');
        if (ms === 0 && !fired) { fired = true; push(EV.countdownEnd, { giveaway_phase: PH }); setTimeout(function () { location.reload(); }, 1500); }
      }
      tick(); setInterval(tick, 1000);
    }
    $$('[data-countdown]').forEach(function (el) {
      var cd = C.page.countdown;
      if (el.getAttribute('data-countdown') === 'winner') {
        if (isNaN(D.winner)) el.innerHTML = ''; else if (now() < D.winner) buildCountdown(el, D.winner, C.thanks.countdownHead); else el.innerHTML = '<p class="gw-cd-label">' + esc(cd.announced) + '</p>';
        return;
      }
      if (isNaN(D.open)) el.innerHTML = '';
      else if (PH === 'before') buildCountdown(el, D.open, cd.beforeOpen);
      else if (PH === 'open') buildCountdown(el, D.close, cd.open);
      else if (PH === 'closed') buildCountdown(el, D.winner, cd.closed);
      else el.innerHTML = '<p class="gw-cd-label">' + esc(cd.announced) + '</p>';
    });

    /* ---------------- live counter (real numbers only) ---------------- */
    var COUNT = null;
    function mockStore() { try { return JSON.parse(localStorage.getItem('lbm_gw_mock_entries') || '[]'); } catch (e) { return []; } }
    function fetchCount() {
      if (MOCK) return Promise.resolve(mockStore().filter(function (e) { return e.mode === 'enter'; }).length);
      return fetch(C.api.base + C.api.count, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return j && typeof j.count === 'number' ? j.count : null; }).catch(function () { return null; });
    }
    function isFull() { return !!C.cap && COUNT != null && COUNT >= C.cap; }
    function renderCounter() {
      $$('[data-counter]').forEach(function (el) {
        if (COUNT == null || PH !== 'open') { el.hidden = true; return; } // no real number, no counter
        var bits = [];
        if (COUNT >= C.counter.showEnteredAt) bits.push(T(C.page.counterEntered, { n: COUNT.toLocaleString('en-US') }));
        if (C.cap && (C.page.counterLeft || isFull())) bits.push(isFull() ? C.page.counterFull : T(C.page.counterLeft, { n: Math.max(0, C.cap - COUNT).toLocaleString('en-US') }));
        el.hidden = !bits.length;
        el.innerHTML = bits.map(function (b) { return '<span>' + esc(b) + '</span>'; }).join('<span class="gw-dot" aria-hidden="true">&#9733;</span>');
      });
      $$('[data-cta]').forEach(function (b) {
        if (PH === 'closed' || PH === 'announced') { b.hidden = true; return; }
        var own = b.getAttribute('data-cta-text');
        b.textContent = PH === 'before' ? C.form.waitlist.submit : isFull() ? C.form.full.submit : (own ? get(own) : C.page.hero.cta);
      });
    }
    if ($('[data-counter]')) { var go = function () { fetchCount().then(function (n) { if (n != null) COUNT = n; renderCounter(); }); }; go(); setInterval(go, C.counter.refreshSeconds * 1000); }
    renderCounter();

    /* ---------------- landing lists ---------------- */
    function acts(list) { return list.map(function (a) { return '<div class="act"><div class="no">' + esc(a.no) + '</div><div><h3>' + esc(a.t) + '</h3><p>' + esc(T(a.d)) + '</p>' + (a.q ? '<blockquote class="gw-q">&ldquo;' + esc(T(a.q)) + '&rdquo;</blockquote>' : '') + '</div></div>'; }).join(''); }
    if (PAGE === 'landing') {
      var hv = $('#gwHeroValue'); if (hv) { if (totalValue && stack.heroLine) hv.textContent = T(stack.heroLine); else hv.hidden = true; }
      if ($('#gwActs')) $('#gwActs').innerHTML = acts(C.prizes.grand.acts);
      if ($('#gwHow')) $('#gwHow').innerHTML = acts(C.page.how);
      var vs = $('#gwStack');
      if (vs) {
        var row = function (it) {
          return '<div class="row' + (it.keep ? ' gw-keep' : '') + '"><span><span class="gw-it"><b class="gw-it-n">' + esc(it.name) + '</b>' + (it.plain ? '<b class="gw-it-p">' + esc(it.plain) + '</b>' : '') + '' + ((it.d || it.note) ? '<em class="gw-it-d">' + esc(it.d || it.note) + '</em>' : '') + (it.f ? '<small class="gw-it-f">' + esc(it.f) + '</small>' : '') + '</span></span>' +
            '<b class="gw-it-v">' + (it.value ? money(it.value) : esc(it.label || stack.includedLabel || 'Priceless')) + '</b></div>';
        };
        vs.innerHTML = '<p class="gw-st-h">' + esc(stack.coreLabel) + '</p>' + stack.core.map(row).join('') +
          '<details class="gw-bonus"><summary>' + esc(T(stack.bonusToggle || stack.bonusLabel, { n: stack.bonus.length })) + '</summary>' +
          '<p class="gw-st-h">' + esc(stack.bonusLabel) + '</p>' + stack.bonus.map(row).join('') +
          (stack.fine ? '<p class="gw-fine gw-bonus-fine">' + esc(T(stack.fine)) + '</p>' : '') + '</details>' +
          '<div class="row win gw-total"><span>' + esc(stack.totalLabel) + '</span><b>' + (totalValue ? money(totalValue) : 'TODO') + '</b></div>';
      }
      if ($('#gwFit')) $('#gwFit').innerHTML = C.page.fit.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
      if ($('#gwStar') && C.page.proofStar) { var S = C.page.proofStar; $('#gwStar').innerHTML = '<div class="gw-star-admit">' + esc(S.admit) + '</div><div class="gw-star-head">' + esc(S.head) + '</div><div class="gw-star-grid">' + S.stats.map(function (x) { return '<div class="gw-stat"><b>' + esc(x.num) + '</b><span>' + esc(x.lbl) + '</span></div>'; }).join('') + '</div>'; }
      if ($('#gwProof')) $('#gwProof').innerHTML = C.page.proof.map(function (p) { return '<div class="ticket"><div class="admit">' + esc(p.admit) + '</div><div class="num">' + esc(p.num) + '</div><div class="lbl">' + esc(p.lbl) + '</div></div>'; }).join('');
      if ($('#gwFaq')) $('#gwFaq').innerHTML = C.page.faq.map(function (f) { return '<details class="gw-faq"><summary>' + esc(T(f.q)) + '</summary><p>' + H(f.a) + '</p></details>'; }).join('');
      if (!C.prizes.referral.on) $$('[data-referral]').forEach(function (el) { el.hidden = true; });
      var jg = $('#gwJudges'), J = C.page.judges;
      if (jg && J && J.list) jg.innerHTML = J.list.map(function (j) { return '<div class="gw-judge"><span class="gw-ai">AI</span><h3>' + esc(j.name) + '</h3><p>' + esc(j.tag || j.who) + '</p></div>'; }).join('');
    }

    /* ---------------- entry modal (built from config.form.steps) ---------------- */
    var F = C.form, modal = null, openedAt = 0, cur = 0, MODE = 'enter', eventId = '', STEPS = [], captured = false, SMS = 'no';
    function industries() {
      var list = (typeof INDUSTRIES !== 'undefined' ? INDUSTRIES : []).map(function (r) { return r.n; });
      var other = list.filter(function (n) { return /other|not sure/i.test(n); });
      return list.filter(function (n) { return other.indexOf(n) === -1; }).concat(other.length ? other : ['Other / not sure']);
    }
    function fieldHtml(f) {
      var id = 'gw_' + f.key, lab = esc(T(f.label));
      if (f.type === 'choice') return '<fieldset class="gw-choice" data-key="' + f.key + '"><legend>' + lab + '</legend>' +
        f.opts.map(function (o) { return '<label class="gw-opt"><input type="radio" name="' + id + '" value="' + esc(o) + '"><span>' + esc(o) + '</span></label>'; }).join('') + '</fieldset>';
      if (f.type === 'select') return '<label for="' + id + '">' + lab + '</label><select id="' + id + '" data-key="' + f.key + '"><option value="">' + esc(f.placeholder || '') + '</option>' +
        (f.source === 'industries' ? industries() : (f.opts || [])).map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select>';
      if (f.type === 'textarea') return '<label for="' + id + '">' + lab + '</label><textarea id="' + id + '" data-key="' + f.key + '" rows="' + (f.rows || 4) + '" maxlength="' + (f.max || 1000) + '"></textarea>' +
        '<p class="gw-hint"><span>' + esc(f.hint || '') + '</span><span class="gw-chars" data-for="' + id + '">0 / ' + (f.max || 1000) + '</span></p>';
      var t = f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text';
      return '<label for="' + id + '">' + lab + '</label><input id="' + id + '" data-key="' + f.key + '" type="' + t + '"' + (f.ac ? ' autocomplete="' + f.ac + '"' : '') + (t === 'tel' ? ' inputmode="tel"' : '') + '>' +
        (f.hint ? '<p class="gw-hint"><span>' + esc(T(f.hint)) + '</span></p>' : '');
    }
    // Vegas first (Tyler 2026-12-12): Clark County, NV by ZIP or city name. The Worker repeats this check.
    var NON_CLARK = [89003, 89008, 89010, 89013, 89017, 89020, 89022, 89041, 89042, 89043, 89045, 89047, 89048, 89049, 89060, 89061];
    var CLARK_CITIES = ['las vegas', 'north las vegas', 'henderson', 'boulder city', 'mesquite', 'laughlin', 'summerlin', 'paradise', 'spring valley', 'enterprise', 'whitney', 'sunrise manor', 'winchester', 'moapa', 'overton', 'logandale', 'bunkerville', 'searchlight', 'blue diamond', 'indian springs', 'goodsprings', 'sandy valley', 'primm', 'jean', 'nelson', 'cal-nev-ari', 'mount charleston', 'n las vegas', 'n. las vegas', 'vegas', 'lv'];
    function isClark(v) {
      var s = String(v || '').toLowerCase(), z = s.match(/\b(\d{5})(?:-\d{4})?\b/);
      if (z) { var n = Number(z[1]); return n >= 89002 && n <= 89199 && NON_CLARK.indexOf(n) === -1; }
      s = s.replace(/[,]?\s*(nv|nevada)\.?\s*$/, '').replace(/\s+/g, ' ').trim();
      return CLARK_CITIES.indexOf(s) !== -1;
    }
    function areaField(i) { var hit = null; STEPS[i].fields.forEach(function (f) { if (f.area === 'clark') hit = f; }); return hit; }
    function outOfArea() {
      var O = F.outOfArea, dlg = $('.gm-dialog', modal), b = payload('out_of_area'); // read the fields before the dialog is replaced
      push('giveaway_out_of_area', { entry_mode: MODE });
      dlg.innerHTML = '<button type="button" class="gm-x" data-close aria-label="Close">&times;</button><h2>' + esc(O.title) + '</h2><p class="gw-lede">' + esc(O.lede) + '</p>' +
        '<button type="button" class="btn btn-red gm-next" data-ooa-yes>' + esc(O.yes) + '</button><button type="button" class="gw-back" data-close>' + esc(O.no) + '</button>';
      $('[data-ooa-yes]', dlg).addEventListener('click', function () {
        send(b).catch(function () {});
        dlg.innerHTML = '<button type="button" class="gm-x" data-close aria-label="Close">&times;</button><h2>' + esc(O.doneHead) + '</h2><p class="gw-lede">' + esc(O.doneLede) + '</p>';
      });
    }
    // One button. Entering covers email, calls and texts (Tyler 2026-12-27: "It's not optional"). No checkboxes.
    function submitButtons() {
      var M = MODE === 'enter' ? F : MODE === 'waitlist' ? F.waitlist : F.full;
      var yes = M.submitSms || F.submitSms, no = M.submitEmail || F.submitEmail;
      if (yes && !no) return '<button type="submit" class="btn btn-red gm-next" data-sms="yes">' + esc(yes) + '</button>';
      if (!yes || !no) return '<button type="submit" class="btn btn-red gm-next" data-sms="no">' + esc(MODE === 'enter' ? F.submit : M.submit) + '</button>';
      return '<button type="submit" class="btn btn-red gm-next" data-sms="yes">' + esc(yes) + '</button>' +
        '<button type="submit" class="gw-back gw-emailonly" data-sms="no">' + esc(no) + '</button>';
    }
    function buildModal() {
      if (MODE === 'enter') STEPS = F.steps;
      else {
        var keep = F.waitlistKeys, all = [];
        F.steps.forEach(function (s) { s.fields.forEach(function (f) { if (keep.indexOf(f.key) !== -1) all.push(f); }); });
        var M = MODE === 'waitlist' ? F.waitlist : F.full;
        STEPS = [{ id: MODE, title: M.title, lede: M.lede, fields: all }];
      }
      var total = STEPS.length;
      var html = '<div class="gm-dialog gw-dialog" role="dialog" aria-modal="true" aria-labelledby="gwT0">' +
        '<button type="button" class="gm-x" data-close aria-label="Close">&times;</button><form id="gwForm" novalidate>';
      STEPS.forEach(function (s, i) {
        var last = i === total - 1;
        html += '<div class="gm-step" data-step="' + i + '"' + (i ? ' hidden' : '') + '>' +
          (total > 1 ? '<p class="gm-stepn">' + esc(T(F.stepLabel, { n: i + 1, total: total })) + '</p>' : '') +
          '<h2 id="gwT' + i + '">' + esc(T(s.title)) + '</h2>' + (s.lede ? '<p class="gw-lede">' + esc(T(s.lede)) + '</p>' : '') +
          s.fields.map(fieldHtml).join('') +
          '<p class="gm-err" data-err="' + i + '" hidden></p>' +
          (last ? submitButtons() : '<button type="button" class="btn btn-red gm-next" data-next="' + i + '">' + esc(F.next) + '</button>') +
          (i ? '<button type="button" class="gw-back" data-back="' + i + '">' + esc(F.back) + '</button>' : '') + '</div>';
      });
      html += '<div class="gm-hp" aria-hidden="true"><label for="gwSite">Website</label><input id="gwSite" name="website" tabindex="-1" autocomplete="off"></div>' +
        '<p class="gm-err" data-err="send" hidden>' + esc(F.sendErr) + '</p>' +
        '<p class="gm-consent">' + H(F.consent) + '</p></form></div>';
      var wrap = doc.createElement('div');
      wrap.className = 'gm-modal'; wrap.id = 'gwModal'; wrap.innerHTML = html;
      doc.body.appendChild(wrap);
      wire(wrap);
      return wrap;
    }
    function value(key) {
      if (!modal) return '';
      var r = $('input[name="gw_' + key + '"]:checked', modal); if (r) return r.value;
      var el = $('[data-key="' + key + '"]:not(fieldset)', modal); return el ? el.value.trim() : '';
    }
    function hp() { var el = modal && $('#gwSite', modal); return el ? el.value : ''; }
    function digits(v) { return String(v).replace(/[^0-9]/g, ''); }
    function check(i) { // returns '' if ok, else the error text
      var bad = '';
      STEPS[i].fields.forEach(function (f) {
        if (bad) return;
        var v = value(f.key);
        if (!v) bad = F.err;
        else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) bad = F.errEmail;
        else if (f.type === 'tel' && digits(v).length < 10) bad = F.errPhone;
        else if (f.type === 'textarea' && v.length < (f.min || 1)) bad = F.errShort;
        else if (f.type === 'text' && v.length < 2) bad = F.err;
      });
      return bad;
    }
    function show(i) {
      cur = i;
      $$('.gm-step', modal).forEach(function (s) { s.hidden = Number(s.getAttribute('data-step')) !== i; });
      var first = $('.gm-step[data-step="' + i + '"] input, .gm-step[data-step="' + i + '"] select, .gm-step[data-step="' + i + '"] textarea', modal);
      if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }, 30);
      var dlg = $('.gm-dialog', modal); if (dlg) dlg.scrollTop = 0;
    }
    function payload(stage) {
      var p = { giveaway: C.id, stage: stage, mode: MODE };
      F.steps.forEach(function (s) { s.fields.forEach(function (f) { p[f.key] = value(f.key); }); });
      p.email = (p.email || '').toLowerCase();
      p.phone = p.phone ? p.phone.replace(/[^0-9+]/g, '') : '';
      C.tracking.utmKeys.concat(C.tracking.clickKeys).forEach(function (k) { p[k] = ATTR[k] || ''; });
      p.ref = ATTR.ref || ''; p.landing = ATTR.landing || location.pathname; p.referrer = ATTR.referrer || '';
      p.first_touch = firstTouch();
      p.fbp = cookie('_fbp'); p.fbc = cookie('_fbc') || (ATTR.fbclid ? 'fb.1.' + Date.now() + '.' + ATTR.fbclid : '');
      p.event_id = eventId; p.sms_consent = SMS; p.consent = F.consentVersion + ' | texts+calls: ' + SMS; p.consent_text = T(F.consent);
      p.page_url = location.href.split('#')[0].slice(0, 300);
      p.website = hp(); p.elapsed_ms = Date.now() - openedAt;
      return p;
    }
    function send(body) {
      if (MOCK) {
        var list = mockStore(), dup = list.some(function (e) { return e.email === body.email && e.mode === body.mode; });
        if (body.stage === 'full' && !dup) list.push({ email: body.email, mode: body.mode, at: new Date().toISOString() });
        try { localStorage.setItem('lbm_gw_mock_entries', JSON.stringify(list)); localStorage.setItem('lbm_gw_mock_last_' + body.stage, JSON.stringify(body)); } catch (e) {}
        var code = 'M' + Math.abs(body.email.split('').reduce(function (a, c) { return (a * 31 + c.charCodeAt(0)) | 0; }, 7)).toString(36).toUpperCase().slice(0, 7);
        return new Promise(function (res) { setTimeout(function () { res({ ok: true, status: body.stage === 'out_of_area' ? 'out_of_area' : body.stage !== 'full' ? 'started' : dup ? 'duplicate' : (body.mode === 'enter' ? 'entered' : body.mode), refcode: code }); }, 300); });
      }
      return fetch(C.api.base + C.api.enter, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: body.stage !== 'full' })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); });
    }
    function setKnownEmail(email) { // read by abandon-tracking.js
      var d = new Date(); d.setTime(d.getTime() + 90 * 864e5);
      doc.cookie = 'lbm_known_email=' + encodeURIComponent(email) + ';expires=' + d.toUTCString() + ';path=/;SameSite=Lax';
    }
    function wire(m) {
      m.addEventListener('click', function (e) {
        var t = e.target;
        if (t === m || (t.closest && t.closest('[data-close]'))) { closeModal(); return; }
        if (t.hasAttribute && t.hasAttribute('data-next')) {
          var i = Number(t.getAttribute('data-next')), bad = check(i), errEl = $('[data-err="' + i + '"]', m);
          errEl.textContent = bad; errEl.hidden = !bad;
          if (bad) return;
          var af = areaField(i);
          if (af && !isClark(value(af.key))) { outOfArea(); return; }
          push(EV.formStep, { form_step: i + 1, form_step_name: STEPS[i].id, entry_mode: MODE });
          if (STEPS[i].capture && !captured && !hp()) {
            captured = true; // partial capture: half-finished entries still land in Mailchimp (tag giveaway-001-started)
            send(payload('start')).catch(function () {});
            setKnownEmail(value('email'));
          }
          show(i + 1);
        }
        if (t.hasAttribute && t.hasAttribute('data-back')) show(Number(t.getAttribute('data-back')) - 1);
      });
      m.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeModal();
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'radio') {
          var b = $('.gm-step[data-step="' + cur + '"] [data-next]', m);
          if (b) { e.preventDefault(); b.click(); }
        }
      });
      m.addEventListener('input', function (e) {
        if (e.target.tagName === 'TEXTAREA') { var c = $('.gw-chars[data-for="' + e.target.id + '"]', m); if (c) c.textContent = e.target.value.length + ' / ' + e.target.maxLength; }
      });
      $('#gwForm', m).addEventListener('submit', function (e) {
        e.preventDefault();
        var last = STEPS.length - 1, bad = check(last), errEl = $('[data-err="' + last + '"]', m);
        errEl.textContent = bad; errEl.hidden = !bad;
        if (bad) return;
        var btn = (e.submitter && e.submitter.getAttribute('data-sms')) ? e.submitter : $('.gm-step[data-step="' + last + '"] button[type=submit]', m), label = btn.textContent;
        SMS = btn.getAttribute('data-sms') === 'yes' ? 'yes' : 'no';
        $$('button[type=submit]', m).forEach(function (x) { x.disabled = true; }); btn.textContent = F.sending;
        $('[data-err="send"]', m).hidden = true;
        if (hp() || (Date.now() - openedAt) < 3000) { setTimeout(function () { location.href = C.thanksPath; }, 600); return; } // bot: pretend
        var body = payload('full');
        send(body).then(function (r) {
          if (!r || !r.ok) throw new Error('send');
          setKnownEmail(body.email);
          if (MODE === 'enter') {
            try { sessionStorage.setItem('lbm_gw_entry', JSON.stringify({ first: body.name.split(/\s+/)[0], refcode: r.refcode || '', status: r.status, eventId: eventId, at: Date.now() })); } catch (err) {}
            if (r.status === 'entered') push(EV.submit, { event_id: eventId, lead_source: 'giveaway_001_site', industry: body.industry, company_size: body.size, sales_team: body.sales_team, timing: body.timing, still_want: body.still_want, cpl_band: body.cpl, utm_source: body.utm_source, utm_medium: body.utm_medium, utm_campaign: body.utm_campaign, utm_content: body.utm_content, referred: body.ref ? 'yes' : 'no' });
            else push(r.status === 'full' ? 'giveaway_full_waitlist' : 'giveaway_duplicate_entry', {});
            setTimeout(function () { location.href = C.thanksPath + (r.status === 'full' ? '?full=1' : ''); }, 250);
          } else {
            push(MODE === 'waitlist' ? 'giveaway_waitlist_submit' : 'giveaway_full_waitlist', { event_id: eventId });
            var M = MODE === 'waitlist' ? F.waitlist : F.full;
            $('.gm-dialog', m).innerHTML = '<button type="button" class="gm-x" data-close aria-label="Close">&times;</button><h2>' + esc(M.doneHead) + '</h2><p class="gw-lede">' + esc(SMS !== 'yes' && M.doneLedeEmail ? M.doneLedeEmail : M.doneLede) + '</p>';
          }
        }).catch(function () { $$('button[type=submit]', m).forEach(function (x) { x.disabled = false; }); btn.textContent = label; $('[data-err="send"]', m).hidden = false; });
      });
    }
    function openModal(src) {
      MODE = PH === 'before' ? 'waitlist' : isFull() ? 'full' : 'enter';
      if (modal) modal.remove();
      eventId = 'gw001-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      captured = false; modal = buildModal(); openedAt = Date.now();
      doc.documentElement.classList.add('gw-lock');
      show(0);
      push(EV.formOpen, { form_location: src || 'unknown', entry_mode: MODE });
    }
    function closeModal() {
      if (!modal) return;
      modal.remove(); modal = null; doc.documentElement.classList.remove('gw-lock');
      push('form_close', { form_step: cur + 1, entry_mode: MODE });
    }
    doc.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cta]');
      if (b) { e.preventDefault(); openModal(b.getAttribute('data-cta')); }
    });

    /* ---------------- thank-you page ---------------- */
    if (PAGE === 'thanks') {
      var entry = null;
      try { entry = JSON.parse(sessionStorage.getItem('lbm_gw_entry') || 'null'); } catch (e) {}
      var h = $('#gwTyHead'); if (h) h.textContent = !entry && C.thanks.headNoEntry ? C.thanks.headNoEntry : entry && entry.first ? T(C.thanks.head, { first: entry.first }) : C.thanks.headNoName;
      var tnav = $('nav.top .btn[data-k="thanks.navCta"]'); if (tnav && entry && entry.refcode && C.thanks.navCtaEntered) { tnav.removeAttribute('data-k'); tnav.textContent = C.thanks.navCtaEntered; tnav.setAttribute('href', '#gwShare'); }
      var tsub = $('[data-k="thanks.sub"]'); if (tsub && !entry && C.thanks.subNoEntry) tsub.textContent = T(C.thanks.subNoEntry);
      if (entry && entry.status === 'entered') {
        var flag = 'lbm_gw_confirmed_' + entry.eventId;
        try { if (!localStorage.getItem(flag)) { push(EV.confirmed, { event_id: entry.eventId + '-cr' }); localStorage.setItem(flag, '1'); } } catch (e) {}
      }
      var box = $('#gwShare');
      if (box && !C.prizes.referral.on) box.hidden = true;
      else if (box && (!entry || !entry.refcode)) {
        $('#gwShareInner').innerHTML = '<p class="lede">' + esc(entry ? C.thanks.noEntry : '') + '</p><p style="margin-top:16px"><a class="btn btn-red" href="' + esc(C.landingPath) + '">' + esc(C.page.hero.cta) + '</a></p>';
      } else if (box) {
        var link = C.siteUrl + C.landingPath + '?ref=' + encodeURIComponent(entry.refcode) + '&utm_source=referral&utm_medium=entrant_share&utm_campaign=giveaway_001';
        $('#gwLink').value = link;
        var bodyTxt = function (l) { return T(C.thanks.shareBody, { link: l }); };
        $('#gwMail').href = 'mailto:?subject=' + encodeURIComponent(C.thanks.shareSubject) + '&body=' + encodeURIComponent(bodyTxt(link + '&utm_content=email'));
        $('#gwSms').href = 'sms:?&body=' + encodeURIComponent(bodyTxt(link + '&utm_content=sms'));
        $('#gwLi').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link + '&utm_content=linkedin');
      }
      if (qs.get('full') === '1' && $('#gwTyFull')) $('#gwTyFull').hidden = false;
    }
    doc.addEventListener('click', function (e) {
      var s = e.target.closest && e.target.closest('[data-share]');
      if (s) {
        var method = s.getAttribute('data-share');
        push(EV.share, { share_method: method });
        if (method === 'copy') {
          e.preventDefault();
          var inp = $('#gwLink'), done = function () { s.textContent = C.thanks.copied; setTimeout(function () { s.textContent = C.thanks.copy; }, 2000); };
          var fallback = function () { inp.select(); try { doc.execCommand('copy'); } catch (er) {} done(); };
          if (navigator.clipboard) navigator.clipboard.writeText(inp.value).then(done, fallback); else fallback();
        }
      }
      var bk = e.target.closest && e.target.closest('a[href*="koalendar.com"]');
      if (bk) push(EV.booking, { booking_location: bk.getAttribute('data-loc') || PAGE, link_url: bk.href });
    });

    /* ---------------- rules page ---------------- */
    if (PAGE === 'rules' && $('#gwRules')) {
      var lead = function (p) { // bold a short lead-in label ("Odds:", "Referral Prize:") so long legal paragraphs scan
        var m = /^([A-Z][A-Za-z' ]{1,28}):\s/.exec(p);
        return m && m[1].split(' ').length <= 4 ? '<b>' + esc(m[1]) + ':</b> ' + esc(p.slice(m[0].length)) : esc(p);
      };
      var R = C.rules, secs = R.sections.map(function (s, i) { return { id: 'r' + (i + 1), s: s }; });
      $('#gwRules').innerHTML =
        (R.summary && R.summary.length ? '<div class="gw-rsum"><h2>' + esc(R.summaryHead || 'The short version') + '</h2><ul>' + R.summary.map(function (b) { return '<li>' + esc(T(b)) + '</li>'; }).join('') + '</ul><p class="gw-rsum-note">' + esc(T(R.summaryNote || '')) + '</p></div>' : '') +
        '<nav class="gw-rtoc" aria-label="Sections">' + secs.map(function (x) { return '<a href="#' + x.id + '">' + esc(x.s.h) + '</a>'; }).join('') + '</nav>' +
        secs.map(function (x) {
          var ps = x.s.p.map(function (p) { return T(p); }).filter(function (p) { return p.trim(); });
          if (!C.cap) ps = ps.filter(function (p) { return p.indexOf('closes early') === -1; });
          return '<section class="gw-rule" id="' + x.id + '"><h2>' + esc(x.s.h) + '</h2>' + ps.map(function (p) { return '<p>' + lead(p) + '</p>'; }).join('') + '</section>';
        }).join('');
    }

    /* ---------------- booked-call page (Koalendar redirect) ---------------- */
    if (PAGE === 'booked') {
      var B = C.booked || {}, fr = $('#gwVsl');
      if (fr) {
        var u = String((C.vsl && C.vsl.url) || '').trim();
        if (/^https:\/\//.test(u)) {
          fr.innerHTML = /\.(mp4|webm)(\?|$)/i.test(u)
            ? '<video controls playsinline preload="metadata" src="' + esc(u) + '"></video>'
            : '<iframe src="' + esc(u) + '" title="' + esc(B.vslHead || 'Video') + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
        } else {
          fr.innerHTML = '<div class="gw-vsl-ph"><span class="gw-play" aria-hidden="true">&#9654;</span><span>' + esc(B.vslPlaceholder || '') + '</span></div>';
        }
      }
      if ($('#gwBkProof') && B.proof) $('#gwBkProof').innerHTML = B.proof.map(function (p) { return '<div class="ticket"><div class="admit">' + esc(p.admit) + '</div><div class="num">' + esc(p.num) + '</div><div class="lbl">' + esc(p.lbl) + '</div></div>'; }).join('');
      var post = now() >= D.winner, ent = $('#gwBkEntrant'), pz = $('#gwBkPrize');
      if (pz) pz.hidden = !post;
      if (ent && !post && B.entrantLinePre) { ent.removeAttribute('data-k'); ent.textContent = T(B.entrantLinePre); }
      if ($('#gwBkReady') && B.ready) $('#gwBkReady').innerHTML = B.ready.map(function (r) { return '<li>' + esc(T(r)) + '</li>'; }).join('');
      // The real Schedule conversion (replaces thank-you.html as the Koalendar redirect). Once per session.
      try { if (!sessionStorage.getItem('lbm_booked_fired')) { push('booking_completed', { booking_source: 'koalendar', utm_campaign: qs.get('utm_campaign') || '' }); sessionStorage.setItem('lbm_booked_fired', '1'); } } catch (e) { push('booking_completed', { booking_source: 'koalendar' }); }
      doc.addEventListener('click', function (e) { var v = e.target.closest && e.target.closest('#gwVsl'); if (v) push('vsl_click', {}); });
    }

    /* ---------------- boot ---------------- */
    doc.title = PAGE === 'thanks' ? C.thanks.title : PAGE === 'rules' ? C.rules.title + ' | Logic Based Marketing' : PAGE === 'booked' ? ((C.booked && C.booked.title) || 'Your Call Is Booked') : C.page.title;
    if (MOCK) {
      var b = doc.createElement('div'); b.className = 'gw-stage';
      b.textContent = 'STAGING (mock): entries stay in this browser. Phase: ' + PH + (skew ? ' (clock override)' : '');
      doc.body.appendChild(b);
      window.__gw = { T: T, phase: PH, totalValue: totalValue, arv: grandArv, count: function () { return COUNT; } };
    }
    var st = $('.sticky-cta'); // hide the sticky button while the hero or another primary button is on screen
    if (st && 'IntersectionObserver' in window) {
      var vis = new Set(), io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); }); st.classList.toggle('away', vis.size > 0); });
      $$('.hero, [data-cta]:not(.sticky-cta):not([data-cta="nav"]), .gw-claim .btn, .gw-total, .gw-keep').forEach(function (el) { io.observe(el); });
    }
    doc.body.classList.add('gw-ready');
    push(PAGE === 'landing' ? EV.view : 'giveaway_' + PAGE + '_view', { giveaway_phase: PH, utm_source: ATTR.utm_source || '', utm_medium: ATTR.utm_medium || '', utm_campaign: ATTR.utm_campaign || '', referred: ATTR.ref ? 'yes' : 'no' });
  }
})();
