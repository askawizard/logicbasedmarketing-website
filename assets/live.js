/* The weekly live: schedule, countdown, sign-up box, thank-you page.
   All times come from /data/live-config.json. No date is typed into the pages.
   Tracking: push() is the only door. It feeds GTM, Google Analytics, the Meta pixel and Clarity. Names, emails and phones never go through it.
   The full list of events, goals and audiences is in TRACKING.md. The form exists only after a button is pressed. */
(function () {
  'use strict';
  var doc = document, qs = new URLSearchParams(location.search), PAGE = doc.body.getAttribute('data-page');
  window.dataLayer = window.dataLayer || [];
  (window.LIVE_CONFIG ? Promise.resolve(window.LIVE_CONFIG) : fetch('/data/live-config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }))
    .then(boot).catch(function (e) { console.error('live config failed', e); });

  function boot(C) {
    var LOCAL = ['localhost', '127.0.0.1'].indexOf(location.hostname) !== -1, MOCK = window.LIVE_MOCK === true || LOCAL, skew = 0;
    if (MOCK && qs.get('now')) { var f = Date.parse(qs.get('now')); if (!isNaN(f)) skew = f - Date.now(); } // test clock, local only
    function now() { return Date.now() + skew; }
    function $(s, r) { return (r || doc).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
    /* ---------- tracking ---------- */
    // Our event -> [Meta event, standard?]. lead_submit is not here: GTM already sends it to Meta as Lead and to Google as generate_lead.
    var META = { live_view: ['LivePageView'], live_engaged: ['LiveEngaged'], form_open: ['LiveFormOpen'], form_typing: ['LiveFormStart'], form_left: ['LiveFormLeft'], calendar_add: ['LiveCalendarAdd'], live_join: ['LiveJoin'],
      vip_form_open: ['LiveVipOpen'], vip_form_sent: ['LiveVipSent'], vip_qualified: ['LiveQualified'], giveaway_call_view: ['ViewContent', 1], giveaway_call_click: ['InitiateCheckout', 1], purchase: ['Purchase', 1], book_time_click: ['LiveBookTime'] };
    var wait = [], tries = 0, timer = 0, sent = window.__sent = [];
    function gtag() { window.dataLayer.push(arguments); }
    function drain() { // the pixel and Clarity load after us, so hold events until they are ready
      wait = wait.filter(function (w) { var f = window[w[0]]; if (typeof f !== 'function') return true; f.apply(null, w[1]); return false; });
      if ((!wait.length || ++tries > 60) && timer) { clearInterval(timer); timer = 0; }
    }
    function tell(fn, args) { sent.push([fn].concat(args)); if (MOCK && !qs.get('tags')) return; wait.push([fn, args]); drain(); if (wait.length && !timer) { tries = 0; timer = setInterval(drain, 500); } }
    function push(ev, p) {
      var d = { event: ev, page_type: 'weekly_live' }, s = { page: PAGE, traffic: traffic(), source: attr.utm_source || '', campaign: attr.utm_campaign || '', ad: attr.utm_content || '' }, k;
      for (k in p || {}) { d[k] = p[k]; s[k] = p[k]; }
      window.dataLayer.push(d);
      if (ev !== 'lead_submit') { var g = {}; for (k in s) if (s[k] !== '' && s[k] !== undefined) g[k] = s[k]; g.send_to = 'G-VRS8VSN08K'; sent.push(['gtag', ev, g]); if (!MOCK || qs.get('tags')) gtag('event', ev, g); }
      if (META[ev]) { var o = p && (p.event_id || p.transaction_id) ? { eventID: p.event_id || p.transaction_id } : undefined; s.content_name = s.content_name || 'WEEKLY_LIVE'; tell('fbq', [META[ev][1] ? 'track' : 'trackCustom', META[ev][0], s].concat(o ? [o] : [])); }
      tell('clarity', ['event', ev]);
    }
    // Where they came from, in one word. Every event carries it, so each group can be counted and retargeted on its own.
    function traffic() {
      var m = (attr.utm_medium || '').toLowerCase(), s = (attr.utm_source || '').toLowerCase(), r = attr.referrer || '';
      if (/paid|cpc|ppc|^ads?$/.test(m) || attr.gclid) return 'paid';
      if (/^dm|outreach/.test(m)) return 'dm';
      if (/email|sms|text/.test(m) || /mailchimp|email/.test(s)) return 'email';
      if (/facebook|instagram|threads|linkedin|tiktok|youtube|twitter|^x$|^ig$|^fb$/.test(s) || attr.fbclid || /facebook\.|instagram\.|linkedin\.|tiktok\.|youtube\.|threads\.|\/\/t\.co|\/\/x\.com/.test(r)) return 'organic_social';
      if (/google\.|bing\.|duckduckgo\.|yahoo\./.test(r)) return 'search';
      if (/logicbasedmarketing\.com/.test(r)) return 'our_site';
      return r || s ? 'other' : 'direct';
    }
    // What they looked at and how far they got: each one is sent once
    function watch() {
      var seen = {}, start = Date.now(), deep = 0, engaged = false;
      function once(k, ev, p) { if (seen[k]) return; seen[k] = 1; push(ev, p); }
      function engage() { if (!engaged && deep >= 50 && Date.now() - start >= 30000) { engaged = true; push('live_engaged', {}); } }
      addEventListener('scroll', function () {
        var h = doc.documentElement.scrollHeight - innerHeight, pc = h > 0 ? scrollY / h * 100 : 100; deep = Math.max(deep, pc);
        [25, 50, 75, 90].forEach(function (n) { if (pc >= n) once('s' + n, 'scroll_depth', { percent: n }); }); engage();
      }, { passive: true });
      [30, 60, 120].forEach(function (n) { setTimeout(function () { if (!doc.hidden) once('t' + n, 'time_on_page', { seconds: n }); engage(); }, n * 1000); });
      if (window.IntersectionObserver) {
        var io = new IntersectionObserver(function (l) { l.forEach(function (e) { if (e.isIntersecting) { once('v' + e.target.getAttribute('data-part'), 'section_view', { section: e.target.getAttribute('data-part') }); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -35% 0px' });
        $$('main > section, main > header').forEach(function (e) { var h = $('h1, h2', e); e.setAttribute('data-part', (h ? h.textContent : e.className).replace(/\s+/g, ' ').trim().slice(0, 40).trim()); io.observe(e); });
      }
      if (MOCK && !qs.get('tags')) return;
      [['page', PAGE], ['traffic', traffic()], ['source', attr.utm_source], ['campaign', attr.utm_campaign], ['ad', attr.utm_content], ['link_from', from]].forEach(function (x) { if (x[1]) tell('clarity', ['set', x[0], x[1]]); });
    }

    /* ---------- schedule ---------- */
    // Pacific clock time on a date -> the exact moment, right on both sides of a clock change
    function offset(t) {
      var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: C.timezone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
        .formatToParts(new Date(t)).forEach(function (x) { p[x.type] = Number(x.value); });
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
    }
    function moment(ymd) {
      var d = ymd.split('-').map(Number), h = C.time.split(':').map(Number), wall = Date.UTC(d[0], d[1] - 1, d[2], h[0], h[1]);
      var t = wall - offset(wall); return wall - offset(t);
    }
    function ymdAdd(ymd, n) { var d = ymd.split('-').map(Number); return new Date(Date.UTC(d[0], d[1] - 1, d[2] + n)).toISOString().slice(0, 10); }
    function next(t) {
      var pac = new Date(t + offset(t)).toISOString().slice(0, 10), day = pac > C.firstDate ? pac : C.firstDate, skipped = [];
      for (var i = 0; i < 400; i++, day = ymdAdd(day, 1)) {
        if (new Date(day + 'T00:00:00Z').getUTCDay() !== C.weekday) continue;
        var s = moment(day), e = s + C.durationMin * 6e4;
        if (e <= t) continue;
        if (C.skipDates.indexOf(day) !== -1) { skipped.push(day); continue; }
        return { date: day, start: s, end: e, live: t >= s, skipped: skipped };
      }
    }
    var cur = next(now());
    function fmt(t, o, tz) { var q = {}; for (var k in o) q[k] = o[k]; if (tz !== null) q.timeZone = tz || C.timezone; return new Date(t).toLocaleString('en-US', q); } // null = the visitor's own zone
    var DAY = { weekday: 'long', month: 'long', day: 'numeric' }, HM = { hour: 'numeric', minute: '2-digit' };
    function whenText(t) { return fmt(t, DAY) + ' at ' + fmt(t, HM).replace(/\s/, '\u00a0') + ' ' + C.tzLabel; }
    function localText(t) {
      if (-new Date(t).getTimezoneOffset() * 6e4 === offset(t)) return '';
      var same = fmt(t, DAY, null) === fmt(t, DAY);
      return fmt(t, HM, null) + (same ? '' : ' on ' + fmt(t, DAY, null)) + ' your time';
    }
    function paint() {
      $$('[data-when]').forEach(function (e) { e.textContent = whenText(cur.start); });
      $$('[data-when-short]').forEach(function (e) { e.textContent = fmt(cur.start, DAY); });
      var L = localText(cur.start);
      $$('[data-local]').forEach(function (e) { e.textContent = L; e.hidden = !L; });
      $$('[data-now]').forEach(function (e) { e.hidden = !cur.live; });
      $$('[data-count]').forEach(function (e) { e.hidden = cur.live; });
      $$('[data-seat-label]').forEach(function (e) { e.textContent = cur.live ? 'Join Me Live' : 'Save My Free Seat'; });
      $$('[data-skip]').forEach(function (e) {
        e.hidden = !cur.skipped.length;
        e.textContent = cur.skipped.length ? 'No live on ' + cur.skipped.map(function (d) { return fmt(moment(d), { month: 'long', day: 'numeric' }); }).join(' or ') + '.' : '';
      });
    }
    function tick() {
      var t = now();
      if (t >= cur.end || (!cur.live && t >= cur.start)) { cur = next(t); paint(); if (PAGE === 'thanks') thanks(); }
      var s = Math.max(0, Math.ceil((cur.start - t) / 1000)), v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
      $$('[data-count]').forEach(function (e) { $$('b', e).forEach(function (b, i) { b.textContent = i && v[i] < 10 ? '0' + v[i] : v[i]; }); });
    }

    /* ---------- where they came from ---------- */
    var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'], CLICK = ['fbclid', 'gclid', 'li_fat_id'];
    function readJson(store, k) { try { return JSON.parse(store.getItem(k) || 'null'); } catch (e) { return null; } }
    function save(store, k, v) { try { store.setItem(k, JSON.stringify(v)); } catch (e) {} }
    var attr = {}, got = false;
    UTM.concat(CLICK).forEach(function (k) { var v = qs.get(k); if (v) { attr[k] = v.slice(0, 120); got = true; } });
    if (got) {
      attr.landing = (location.pathname + location.search).slice(0, 250); attr.referrer = (doc.referrer || '').slice(0, 200);
      save(sessionStorage, 'lbm_gw_attr', attr); if (!readJson(localStorage, 'lbm_gw_first')) save(localStorage, 'lbm_gw_first', attr);
    } else attr = readJson(sessionStorage, 'lbm_gw_attr') || { landing: location.pathname, referrer: (doc.referrer || '').slice(0, 200) };
    var from = (qs.get('from') || '').slice(0, 60);
    function cookie(n) { var m = doc.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }

    function ref() { var c = function (v) { return String(v || '-').replace(/[^A-Za-z0-9-]/g, '-').slice(0, 45); }; return ['live', traffic(), c(attr.utm_source), c(attr.utm_campaign), c(attr.utm_content)].join('_').slice(0, 190); }

    /* ---------- sign-up box ---------- */
    var EMAIL_OK = 'By signing up you agree to emails from Logic Based Marketing about the live and our offers. Unsubscribe anytime.';
    var TEXT_OK = 'Text me reminders and offers from Logic Based Marketing.';
    var TEXT_FINE = 'Texts are optional and never required to sign up or buy. If you tick the box, Ask a Wizard LLC, dba Logic Based Marketing, may send automated marketing texts to this number. Msg frequency varies. Msg and data rates may apply. Reply STOP to stop, HELP for help.';
    var box = null, openedAt = 0, spot = '', back = null;
    function open(where, btn) {
      close(); spot = where; back = btn;
      box = doc.createElement('div'); box.className = 'gm-modal'; box.id = 'seatBox';
      box.innerHTML = '<div class="gm-dialog lv-dialog" role="dialog" aria-modal="true" aria-labelledby="seatT"><button type="button" class="gm-x" data-x aria-label="Close">&times;</button>' +
        '<h2 id="seatT">Save Your Free Seat</h2><p class="lv-sub"></p><form novalidate>' +
        '<label for="sName">First name</label><input id="sName" name="name" autocomplete="given-name" maxlength="60">' +
        '<label for="sEmail">Email</label><input id="sEmail" name="email" type="email" inputmode="email" autocomplete="email" maxlength="120">' +
        '<label for="sPhone">Phone</label><input id="sPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30">' +
        '<div class="gm-hp" aria-hidden="true"><label for="sSite">Website</label><input id="sSite" name="website" tabindex="-1" autocomplete="off"></div>' +
        '<label class="lv-ok" for="sText"><input type="checkbox" id="sText" name="sms"><span>' + TEXT_OK + '</span></label>' +
        '<p class="gm-err" id="sErr" role="alert" hidden></p>' +
        '<button type="submit" class="btn btn-red gm-next"></button>' +
        '<p class="gm-consent">' + EMAIL_OK + ' ' + TEXT_FINE + ' <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></p></form></div>';
      $('.lv-sub', box).textContent = cur.live ? 'We\'re live right now.' : whenText(cur.start);
      $('.gm-next', box).textContent = cur.live ? 'Join Me Live' : 'Save My Free Seat';
      mount('#sName', submit, 'sign_up'); push('form_open', { form_location: spot });
    }
    // Preview only. The real answer comes from the server (worker/src/live.js, liveFits): keep the two the same.
    function mockFits(b) {
      var no = ['Under $3,000', 'Under $1,000', 'Nobody yet', 'Just looking'], big = /^(\$10,000 to|Over \$25)/.test(b.worth), ads = /^(\$3,000 to|Over \$10)/.test(b.spend);
      return !Object.keys(b).some(function (k) { return k !== 'sell' && no.indexOf(b[k]) !== -1; }) && (big || ads) &&
        big + ads + (b.answers !== 'Just me') + (b.decides !== 'Someone else') + (b.when !== 'This year') >= 3;
    }
    function mount(first, onSubmit, name) {
      formName = name; formDone = false; lastField = ''; box.setAttribute('data-clarity-mask', 'true');
      doc.body.appendChild(box); doc.documentElement.classList.add('gw-lock'); openedAt = Date.now();
      setTimeout(function () { var n = $(first); if (n) n.focus({ preventScroll: true }); }, 30);
      box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-x]')) close(); });
      box.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) fail(null, ''); if (!lastField) push('form_typing', { form: name }); lastField = e.target.name || e.target.id; }); // fixed it: the red goes away
      box.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab') return;
        var f = $$('button, input:not([tabindex="-1"]), select, a[href]', box), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && doc.activeElement === z) { e.preventDefault(); a.focus(); }
      });
      $('form', box).addEventListener('submit', onSubmit);
    }
    var formName = '', formDone = false, lastField = '';
    function close() { if (!box) return; if (!formDone) push('form_left', { form: formName, last_field: lastField || 'none' }); box.remove(); box = null; doc.documentElement.classList.remove('gw-lock'); if (back) back.focus({ preventScroll: true }); }
    function fail(el, msg) {
      $$('input, select', box).forEach(function (i) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
      var e = $('#sErr'); e.textContent = msg; e.hidden = !msg;
      if (msg) push('form_error', { form: formName, field: el ? el.name || el.id : 'send' });
      if (el) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'sErr'); el.focus(); }
    }
    function submit(e) {
      e.preventDefault();
      var n = $('#sName'), m = $('#sEmail'), p = $('#sPhone'), dig = p.value.replace(/\D/g, '');
      if (!n.value.trim()) return fail(n, 'Add your first name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m.value.trim())) return fail(m, 'Check your email. It should look like name@company.com.');
      if (dig.length < 10 || dig.length > 15) return fail(p, 'Add your phone number with the area code.');
      fail(null, '');
      var b = $('.gm-next', box), label = b.textContent, sms = $('#sText').checked ? 'yes' : 'no', first = n.value.trim().split(/\s+/)[0];
      var body = { name: n.value.trim(), email: m.value.trim().toLowerCase(), phone: p.value.replace(/[^0-9+]/g, ''), live_date: cur.date, live_start: new Date(cur.start).toISOString(),
        during_live: cur.live ? 'yes' : 'no', button: spot, from: from, sms_consent: sms, consent: C.consentVersion + ' | texts: ' + sms, consent_text: EMAIL_OK + ' [ ] ' + TEXT_OK + ' ' + TEXT_FINE,
        landing: attr.landing || '', referrer: attr.referrer || '', first_touch: readJson(localStorage, 'lbm_gw_first') || {}, fbp: cookie('_fbp'), fbc: cookie('_fbc') || (attr.fbclid ? 'fb.1.' + Date.now() + '.' + attr.fbclid : ''),
        page_url: location.href.split('#')[0].slice(0, 300), website: $('#sSite').value, elapsed_ms: Date.now() - openedAt, event_id: 'live-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) };
      UTM.concat(CLICK).forEach(function (k) { body[k] = attr[k] || ''; });
      b.disabled = true; b.textContent = 'Saving your seat';
      send(body).then(function (r) {
        if (!r || !r.ok) throw new Error('not saved');
        save(sessionStorage, 'lbm_live_seat', { first: first, email: body.email, date: body.live_date, sms: sms });
        formDone = true; tell('clarity', ['set', 'signed_up', 'yes']); tell('clarity', ['upgrade', 'signed up']);
        if (!body.website && body.elapsed_ms >= 3000) push('lead_submit', { traffic: traffic(), event_id: body.event_id, lead_source: 'weekly_live', form_location: spot, link_from: from, live_date: body.live_date, sms_consent: sms, utm_source: body.utm_source, utm_medium: body.utm_medium, utm_campaign: body.utm_campaign, utm_content: body.utm_content });
        b.textContent = 'Seat Saved'; b.classList.add('is-saved');
        if (window.LIVE_ON_SAVED) return setTimeout(function () { window.LIVE_ON_SAVED(first); }, 800);
        setTimeout(function () { location.href = C.thanksPath + (LOCAL && qs.get('now') ? '?now=' + encodeURIComponent(qs.get('now')) : ''); }, 800);
      }).catch(function () { if (!box) return; b.disabled = false; b.textContent = label; fail(null, 'Your seat didn\'t save. Check your connection and press the button again.'); });
    }
    function send(body, url) {
      if (window.LIVE_MOCK === true || (LOCAL && !qs.get('api'))) {
        if (qs.get('fail')) return Promise.reject(new Error('mock'));
        save(localStorage, url ? 'lbm_live_mock_q' : 'lbm_live_mock', body); return Promise.resolve({ ok: true, qualified: url ? mockFits(body) : undefined });
      }
      return fetch(LOCAL && qs.get('api') ? qs.get('api') : url || C.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
    }
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-seat]'); if (b) { e.preventDefault(); open(b.getAttribute('data-seat'), b); } });

    /* ---------- thank-you page ---------- */
    var seat = readJson(sessionStorage, 'lbm_live_seat');
    function stamp(t) { return new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''); }
    function thanks() {
      var link = C.joinUrl || C.siteUrl + C.landingPath, about = 'Free and live with Tyler Sass. ' + (C.joinUrl ? 'Join here: ' + C.joinUrl : 'Your link to join comes by email.');
      if (!seat && qs.get('cal')) seat = { first: '', email: '', date: cur.date, sms: '', cal: 1 }; // calendar link from the email
      if (!seat && qs.get('vip')) { $('#tyHead').textContent = 'Get in the Running'; $('#tySub').textContent = 'One owner wins the VIP Hot Seat.'; $('#ticket').hidden = true; return; } // from the email, on another device
      if (!seat || (!seat.first && !seat.cal)) {
        if (seat) { $('#tyHead').textContent = 'You\'re all set.'; $('#tySub').textContent = 'Your seat is saved.'; $('#ticket').hidden = true; return; }
        $('#tyHead').textContent = 'Save your seat first.'; $('#tySub').textContent = 'It takes a few seconds, and it\'s free.';
        $('#tyCal').hidden = true; $('#tyBack').hidden = false; $('#tyNext').hidden = true; return;
      }
      var hi = seat.first ? ', ' + seat.first : ''; $('#tyHead').textContent = cur.live ? 'You\'re in' + hi + '.' : 'See you ' + fmt(cur.start, { weekday: 'long' }) + hi + '.';
      $('#tyName').textContent = seat.first; $('#tyName').hidden = !seat.first;
      if (cur.live) $('#tySub').textContent = C.joinUrl ? 'The room is open.' : 'The link to join is on its way to your email.';
      $('#tyCal').hidden = cur.live;
      var j = $('#tyJoin'); j.hidden = !C.joinUrl; j.className = cur.live ? 'btn btn-red' : 'btn lv-plain'; if (!cur.live) j.textContent = 'My Webinar Link'; if (C.joinUrl) j.href = C.joinUrl;
      $('#calGoogle').href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(C.calendarTitle) + '&dates=' + stamp(cur.start) + '/' + stamp(cur.end) + '&details=' + encodeURIComponent(about) + '&location=' + encodeURIComponent(link);
      $('#calIcs').onclick = function () {
        var q = function (s) { return s.replace(/([,;\\])/g, '\\$1'); };
        var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Logic Based Marketing//Weekly Live//EN', 'BEGIN:VEVENT', 'UID:live-' + cur.date + '@logicbasedmarketing.com', 'DTSTAMP:' + stamp(now()), 'DTSTART:' + stamp(cur.start), 'DTEND:' + stamp(cur.end), 'SUMMARY:' + q(C.calendarTitle), 'DESCRIPTION:' + q(about), 'LOCATION:' + q(link), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + q(C.calendarTitle), 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
        var a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'live-' + cur.date + '.ics'; a.click(); push('calendar_add', { calendar: 'ics' });
      };
    }
    /* ---------- VIP Hot Seat form: qualifies them, then the paid private call shows only if they fit ---------- */
    var ASK = [
      ['worth', 'What does a new customer spend with you in the first 90 days?', ['Under $3,000', '$3,000 to $10,000', '$10,000 to $25,000', 'Over $25,000', 'Not sure']],
      ['spend', 'What do you spend on ads each month?', ['Under $1,000', '$1,000 to $3,000', '$3,000 to $10,000', 'Over $10,000']],
      ['answers', 'Who answers when buyers call?', ['Just me', 'One salesperson', '2 or more people', 'Nobody yet']],
      ['decides', 'Who decides on marketing?', ['I do', 'Me and a partner', 'Someone else']],
      ['when', 'How soon do you want more leads?', ['This month', 'In the next 3 months', 'This year', 'Just looking']]];
    function askOpen(btn) {
      close(); back = btn; spot = 'vip';
      box = doc.createElement('div'); box.className = 'gm-modal'; box.id = 'vipBox';
      box.innerHTML = '<div class="gm-dialog lv-dialog" role="dialog" aria-modal="true" aria-labelledby="vipT"><button type="button" class="gm-x" data-x aria-label="Close">&times;</button>' +
        '<h2 id="vipT">Tell Me About Your Business</h2><p class="lv-sub">So I know how to help you if you win.</p><form novalidate>' +
        (seat && seat.email ? '' : '<label for="qMail">The email you signed up with</label><input id="qMail" type="email" inputmode="email" autocomplete="email" maxlength="120">') +
        '<label for="qSell">What do you sell?</label><input id="qSell" name="sell" maxlength="160">' +
        '<label for="qSite">Your website, if you have one</label><input id="qSite" name="site" inputmode="url" autocomplete="url" maxlength="160">' +
        ASK.map(function (q) { return '<label for="q_' + q[0] + '">' + q[1] + '</label><select id="q_' + q[0] + '" name="' + q[0] + '"><option value="">Pick one</option>' + q[2].map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>'; }).join('') +
        '<p class="gm-err" id="sErr" role="alert" hidden></p><button type="submit" class="btn btn-red gm-next">Put Me in the Running</button></form></div>';
      mount($('#qMail', box) ? '#qMail' : '#qSell', askSend, 'vip'); push('vip_form_open', {});
    }
    function askSend(e) {
      e.preventDefault();
      var m = $('#qMail'), s = $('#qSell'), body = { event_id: 'vip-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), fbp: cookie('_fbp'), fbc: cookie('_fbc'), email: m ? m.value.trim().toLowerCase() : seat.email, live_date: (seat && seat.date) || cur.date, sell: s.value.trim(), site: $('#qSite').value.trim() };
      if (m && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) return fail(m, 'Check your email. It should look like name@company.com.');
      if (!body.sell) return fail(s, 'Tell me what you sell.');
      for (var i = 0; i < ASK.length; i++) { var el = $('#q_' + ASK[i][0]); if (!el.value) return fail(el, 'Pick an answer: ' + ASK[i][1]); body[ASK[i][0]] = el.value; }
      fail(null, '');
      var b = $('.gm-next', box); b.disabled = true; b.textContent = 'Saving';
      send(body, C.api.replace(/signup$/, 'qualify')).then(function (r) {
        if (r && r.error === 'signup') { b.disabled = false; b.textContent = 'Put Me in the Running'; return fail(m, 'I can\'t find that email. Use the one you signed up with.'); }
        if (!r || !r.ok) throw new Error('not saved');
        seat = seat || { first: '', email: body.email, date: body.live_date, sms: '' }; seat.vip = r.qualified ? 'yes' : 'no'; save(sessionStorage, 'lbm_live_seat', seat);
        formDone = true; push('vip_form_sent', { qualified: seat.vip }); tell('clarity', ['set', 'qualified', seat.vip]);
        if (seat.vip === 'yes') push('vip_qualified', { event_id: body.event_id });
        close();
        if (seat.vip === 'yes' && C.callPayUrl) { if (window.LIVE_ON_FIT) return window.LIVE_ON_FIT(); location.href = C.callPath; return; } // they fit: straight to the private call
        thanks(); vip();
        var h = $('#vipDone'); h.focus({ preventScroll: true }); $('#tyNext').scrollIntoView({ behavior: 'smooth' });
      }).catch(function () { if (!box) return; b.disabled = false; b.textContent = 'Put Me in the Running'; fail(null, 'That didn\'t save. Check your connection and press the button again.'); });
    }
    function vip() {
      var done = !!seat && !!seat.vip;
      $('#vipAsk').hidden = done; $('#vipDone').hidden = !done;
      $('#callOffer').hidden = !(done && seat.vip === 'yes' && C.callPayUrl); // never a button that goes nowhere
    }
    if (PAGE === 'thanks') {
      $('#vipBtn').addEventListener('click', function () { if ((seat && seat.email) || qs.get('vip') || qs.get('cal')) askOpen(this); else location.href = C.landingPath; });
      $('#callBuy').addEventListener('click', function () { push('giveaway_call_page', { button: 'thanks' }); });
      vip();
    }
    if (PAGE === 'call') {
      var ran = readJson(sessionStorage, 'lbm_live_seat'); // only people who filled in the Hot Seat questions are "in the running"
      if (ran && ran.vip) $$('[data-run]').forEach(function (e) { e.textContent = e.getAttribute('data-run'); if (e.getAttribute('data-run-href')) e.href = e.getAttribute('data-run-href'); });
      $$('[data-buy]').forEach(function (a) { a.href = C.callPayUrl + '?client_reference_id=' + ref(); a.addEventListener('click', function () { push('giveaway_call_click', { button: a.getAttribute('data-buy'), value: C.callPrice, currency: 'USD', content_name: 'GIVEAWAY_CALL' }); }); });
      push('giveaway_call_view', { qualified: (seat && seat.vip) || 'link', value: C.callPrice, currency: 'USD', content_name: 'GIVEAWAY_CALL' });
    }
    if (PAGE === 'paid') { // Stripe sends buyers here with their checkout number; the server sends Meta the same number, so one sale counts once
      var cs = (qs.get('order') || '').match(/^cs_(live|test)_[A-Za-z0-9]{10,}$/);
      if (cs && readJson(localStorage, 'lbm_live_paid') !== cs[0]) { save(localStorage, 'lbm_live_paid', cs[0]); push('purchase', { transaction_id: cs[0], value: C.callPrice, currency: 'USD', content_name: 'GIVEAWAY_CALL' }); tell('clarity', ['set', 'paid', 'yes']); }
      $('#bookTime').href = C.callBookUrl; $('#bookTime').addEventListener('click', function () { push('book_time_click', {}); });
    }
    var g = $('#calGoogle'); if (g) g.addEventListener('click', function () { push('calendar_add', { calendar: 'google' }); });
    var jn = $('#tyJoin'); if (jn) jn.addEventListener('click', function () { push('live_join', { live_date: cur.date }); });

    /* ---------- phone button at the bottom: only once the ticket has scrolled away ---------- */
    var st = $('#sticky');
    if (st && 'IntersectionObserver' in window) {
      var vis = {}, io = new IntersectionObserver(function (x) { x.forEach(function (e) { vis[e.target.id || 'end'] = e.isIntersecting || (e.target.id !== 'ticket' && e.boundingClientRect.top < 0); }); st.hidden = !!(vis.ticket || vis.end); });
      io.observe($('#ticket')); var fin = $('[data-seat=final]'); if (fin) io.observe(fin);
    }

    paint(); if (PAGE === 'thanks') thanks(); tick(); setInterval(tick, 1000);
    watch(); push('live_view', { page: PAGE, live_date: cur.date, live_now: cur.live ? 'yes' : 'no', link_from: from });
    window.__live = { next: next, cur: function () { return cur; } };
  }
})();
