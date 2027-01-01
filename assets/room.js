/* The webinar room, for guests. stage.js reuses the helpers at the top. */
(function () {
  'use strict';
  var API = window.ROOM_API || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('api')) || 'https://lbm-room.thewizard-dd8.workers.dev';
  var $ = function (s) { return document.querySelector(s); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function links(box, text) { // only our own team's messages get live links
    text.split(/(https:\/\/logicbasedmarketing\.com\/[\w\-\/]*)/).forEach(function (p, i) { if (i % 2) { var a = el('a', '', p.replace('https://', '')); a.href = p; a.target = '_blank'; a.rel = 'noopener'; box.appendChild(a); } else if (p) box.appendChild(document.createTextNode(p)); });
  }
  function slide(box, s) {
    box.textContent = ''; if (!s) return; box.className = 'rm-slide is-' + s.layout + (s.bullets && s.bullets.length ? ' has-list' : '');
    box.appendChild(el('h2', '', s.head)); if (s.sub) box.appendChild(el('p', '', s.sub));
    if (s.bullets && s.bullets.length && s.layout !== 'poll') { var u = el('ul'); s.bullets.forEach(function (b) { u.appendChild(el('li', '', b)); }); box.appendChild(u); }
  }
  function msg(box, m, extra) {
    var d = el('div', 'rm-m is-' + m.kind); d.dataset.id = m.id;
    if (m.name) d.appendChild(el('b', '', m.name)); var t = el('span'); if (m.kind === 'team') links(t, m.text); else t.textContent = m.text; d.appendChild(t); if (extra) d.appendChild(extra);
    var low = box.scrollHeight - box.scrollTop - box.clientHeight < 90; box.appendChild(d); while (box.children.length > 300) box.firstChild.remove(); if (low) box.scrollTop = box.scrollHeight; return low;
  }
  function post(path, body, key) { var h = { 'Content-Type': 'application/json' }; if (key) h['X-Host-Key'] = key; return fetch(API + path, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'http ' + r.status); e.code = r.status; throw e; } return j; }); }); }
  function socket(room, hello, on) { // reconnects by itself, slower each time
    var ws, tries = 0, dead = false, timer;
    function go() {
      ws = new WebSocket(API.replace(/^http/, 'ws') + '/ws?room=' + encodeURIComponent(room));
      ws.onopen = function () { ws.send(JSON.stringify(hello)); };
      ws.onmessage = function (e) { var m = JSON.parse(e.data); if (m.t === 'welcome') tries = 0; if (m.t === 'denied') dead = true; on(m); };
      ws.onclose = function () { if (dead) return; on({ t: 'off' }); timer = setTimeout(go, Math.min(15000, 600 * Math.pow(1.7, tries++)) + Math.random() * 600); };
    }
    go();
    return { send: function (o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else return false; return true; }, stop: function () { dead = true; clearTimeout(timer); if (ws) ws.close(); } };
  }
  window.LBMRoom = { API: API, $: $, el: el, slide: slide, msg: msg, post: post, socket: socket };
  if (!document.body.classList.contains('rm')) return;

  var qs = new URLSearchParams(location.search), ROOM = qs.get('room') === 'rehearsal' ? 'rehearsal' : '2027-01-14', KEY = 'lbm_room_seat';
  var sock, state = null, token = '', skew = 0, pc = null, onAir = 0, retry, voted = {}, unread = false, watching = 0;
  var read = function (s, k) { try { return JSON.parse(s.getItem(k)) || {}; } catch (e) { return {}; } };
  var store = function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode */ } };
  var known = Object.assign({}, read(sessionStorage, 'lbm_live_seat'), read(localStorage, KEY));
  $('#dn').value = known.first || ''; $('#de').value = known.email || '';
  $('#doorF').addEventListener('submit', function (e) {
    e.preventDefault(); var n = $('#dn').value.trim(), m = $('#de').value.trim(), er = $('#dErr');
    if (!n || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) { er.textContent = n ? 'Check your email address.' : 'Type your first name.'; er.hidden = false; (n ? $('#de') : $('#dn')).focus(); return; }
    er.hidden = true; store({ first: n, email: m }); $('#door').hidden = true;
    $('#vid').play().catch(function () {}); // this tap is what lets the sound play later
    sock = socket(ROOM, { t: 'hello', name: n, email: m }, hear);
  });
  function hear(m) {
    if (m.t === 'welcome') { token = m.token; $('#msgs').textContent = ''; m.msgs.forEach(function (x) { msg($('#msgs'), x); }); $('#msgs').scrollTop = 1e9; document.body.classList.remove('is-off'); }
    else if (m.t === 'state') { state = m.s; skew = m.s.now - Date.now(); draw(); }
    else if (m.t === 'msg') { if (!msg($('#msgs'), m.m) && !unread) { unread = true; $('#newer').hidden = false; } }
    else if (m.t === 'hide') { var h = $('#msgs [data-id="' + Number(m.id) + '"]'); if (h) h.remove(); }
    else if (m.t === 'clear') $('#msgs').textContent = '';
    else if (m.t === 'react') heart(m.e);
    else if (m.t === 'win') win(m.text);
    else if (m.t === 'invite') invite(m.meet);
    else if (m.t === 'off') document.body.classList.add('is-off');
    else if (m.t === 'denied') { $('#door').hidden = false; $('#dErr').textContent = 'That didn\'t go through. Try again.'; $('#dErr').hidden = false; }
  }
  function draw() {
    var s = state; $('#rmLive').hidden = s.stage !== 'live'; $('#rmCount').hidden = s.count === null; if (s.count !== null) $('#rmCount').textContent = s.count + (s.count === 1 ? ' person here' : ' people here');
    if (s.stream !== onAir) { onAir = s.stream; if (onAir) watch(); else hush(); }
    $('#slide').hidden = !(s.layout === 'slide' && s.slide); if (s.slide && $('#slide').dataset.k !== JSON.stringify(s.slide)) { slide($('#slide'), s.slide); $('#slide').dataset.k = JSON.stringify(s.slide); }
    document.body.classList.toggle('has-slide', s.layout === 'slide' && !!s.slide); document.body.classList.toggle('has-video', !!onAir);
    $('#wait').hidden = !!onAir || (s.layout === 'slide' && !!s.slide);
    $('#waitT').textContent = s.stage === 'ended' ? 'That\'s a Wrap' : s.stage === 'live' ? 'One Moment' : 'The Doors Are Open';
    $('#waitS').textContent = s.stage === 'ended' ? 'Thanks for coming. The links are still here for you.' : s.stage === 'live' ? 'The picture is coming right back.' : 'Tyler goes on soon. Say hi in the chat.';
    $('#pin').hidden = !s.pin; if (s.pin) { $('#pin').textContent = ''; s.pin.split(/(https:\/\/logicbasedmarketing\.com\/[\w\-\/]*)/).forEach(function (p, i) { if (i % 2) { var a = el('a', '', p.replace('https://', '')); a.href = p; a.target = '_blank'; a.rel = 'noopener'; $('#pin').appendChild(a); } else $('#pin').appendChild(document.createTextNode(p)); }); }
    $('#gift').hidden = !s.handout; if (s.handout) { $('#gift').href = s.handout.url; $('#gift').textContent = 'Get ' + s.handout.text + ', Free'; }
    if (s.meet) { $('#rmMeet').href = s.meet; }
    var fresh = s.poll && draw.poll !== s.poll.id ? '#poll' : s.offer && !draw.offer ? '#offer' : s.handout && !draw.gift ? '#gift' : ''; draw.poll = s.poll && s.poll.id; draw.offer = s.offer; draw.gift = !!s.handout;
    poll(s.poll); offer(s); tick(); if (fresh) $(fresh).scrollIntoView({ block: innerWidth > 860 ? 'nearest' : 'start', behavior: 'smooth' });
  }
  function poll(p) {
    var b = $('#poll'); b.hidden = !p; if (!p) return; b.textContent = ''; b.appendChild(el('h3', '', p.q)); var all = p.votes.reduce(function (a, c) { return a + c; }, 0), mine = voted[p.id];
    p.options.forEach(function (o, i) { var x = el('button', mine === i ? 'is-mine' : ''); x.type = 'button'; var pct = all ? Math.round(p.votes[i] / all * 100) : 0; x.appendChild(el('span', '', o)); if (mine !== undefined) { x.appendChild(el('b', '', pct + '%')); x.style.setProperty('--w', pct + '%'); } x.setAttribute('aria-pressed', mine === i); x.onclick = function () { if (sock.send({ t: 'vote', poll: p.id, opt: i })) { voted[p.id] = i; poll(p); } }; b.appendChild(x); });
  }
  function offer(s) {
    $('#offer').hidden = !s.offer; if (!s.offer) return; $('#buy').href = '/enroll?room=' + ROOM; var box = $('#slots'); box.textContent = '';
    if (!s.slots.length) return; box.appendChild(el('h3', '', 'Tyler\'s Open Calls (Your Time)')); var g = el('div', 'rm-slots');
    s.slots.forEach(function (x) { var t = new Date(x.t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }), a = el(x.gone ? 'span' : 'a', x.gone ? 'gone' : '', x.gone ? t + ', taken' : t); if (!x.gone) { a.href = '/book'; a.target = '_blank'; a.rel = 'noopener'; } g.appendChild(a); }); box.appendChild(g);
  }
  function left(ms) { var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + 'd ' : '') + (d || h ? h + 'h ' : '') + m + 'm ' + (s % 60) + 's'; }
  function tick() {
    if (!state) return; var now = Date.now() + skew; $('#clock').textContent = state.stage === 'lobby' && state.startsAt > now ? left(state.startsAt - now) : '';
    var b = state.bonus, on = state.offer && b && b.endsAt > now; $('#bonus').hidden = !on; if (on) $('#bonus').textContent = 'Bonus: ' + b.text + '. Ends in ' + left(b.endsAt - now) + '.';
  }
  setInterval(tick, 1000);
  function win(t) { var w = $('#win'); w.textContent = t; w.hidden = false; clearTimeout(win.x); win.x = setTimeout(function () { w.hidden = true; }, 7000); }
  function heart(e) { if (matchMedia('(prefers-reduced-motion: reduce)').matches || $('#hearts').children.length > 25) return; var h = el('i', '', e); h.style.left = 5 + Math.random() * 85 + '%'; $('#hearts').appendChild(h); setTimeout(function () { h.remove(); }, 2600); }
  function invite(url) { var w = $('#win'); clearTimeout(win.x); w.textContent = 'You\'re up! Tyler wants you on camera. '; var a = el('a', 'btn btn-red', 'Come On Camera'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.onclick = function () { $('#vid').muted = true; $('#sound').hidden = false; w.hidden = true; }; w.appendChild(a); w.hidden = false; }
  ['👏', '🔥', '❤️', '😂', '🎩'].forEach(function (e, i) { var b = el('button', '', e); b.type = 'button'; b.setAttribute('aria-label', ['Clap', 'Fire', 'Heart', 'Laugh', 'Top hat'][i]); b.onclick = function () { sock && sock.send({ t: 'react', e: e }); }; $('#react').appendChild(b); });
  $('#hand').onclick = function () { var up = this.getAttribute('aria-pressed') !== 'true'; if (sock && sock.send({ t: 'hand', up: up })) { this.setAttribute('aria-pressed', up); this.textContent = up ? 'Hand Is Up' : 'Raise My Hand'; } };
  $('#say').addEventListener('submit', function (e) { e.preventDefault(); var i = $('#line'), t = i.value.trim(); if (t && sock && sock.send({ t: 'chat', text: t })) { i.value = ''; $('#msgs').scrollTop = 1e9; } });
  $('#newer').onclick = function () { $('#msgs').scrollTop = 1e9; }; $('#msgs').addEventListener('scroll', function () { if (this.scrollHeight - this.scrollTop - this.clientHeight < 90) { unread = false; $('#newer').hidden = true; } });

  /* ---------- the picture ---------- */
  function hush() { watching++; clearTimeout(retry); if (pc) { pc.close(); pc = null; } $('#vid').srcObject = null; $('#sound').hidden = true; }
  function again(n, wait) { clearTimeout(retry); retry = setTimeout(function () { if (n === watching && onAir) watch(); }, wait + Math.random() * 1500); }
  async function watch() {
    hush(); var n = watching;
    try {
      var w = await post('/watch', { token: token }); if (n !== watching) return;
      var c = pc = new RTCPeerConnection({ iceServers: w.ice, bundlePolicy: 'max-bundle' }), ms = new MediaStream(), v = $('#vid'); v.srcObject = ms;
      c.ontrack = function (e) { ms.addTrack(e.track); v.play().catch(function () { v.muted = true; v.play().catch(function () {}); $('#sound').hidden = false; }); };
      c.onconnectionstatechange = function () { if (c !== pc) return; if (c.connectionState === 'failed') again(n, 500); else if (c.connectionState === 'disconnected') setTimeout(function () { if (c === pc && c.connectionState === 'disconnected') again(n, 0); }, 5000); };
      await c.setRemoteDescription(w.offer); await c.setLocalDescription(await c.createAnswer());
      await post('/answer', { token: token, sessionId: w.sessionId, sig: w.sig, sdp: c.localDescription.sdp });
    } catch (e) { console.warn('video', e.message); if (n === watching && onAir) again(n, e.code === 409 ? 4000 : 2500); }
  }
  $('#sound').onclick = function () { $('#vid').muted = false; $('#vid').play(); this.hidden = true; };
})();
