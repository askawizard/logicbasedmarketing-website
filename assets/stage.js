/* Stage Door: Tyler's control panel. Sends the Meet tab plus his mic to the room, runs slides, polls and the helper. */
(function () {
  'use strict';
  var R = window.LBMRoom, $ = R.$, el = R.el, key = '', sock, slides = [], cues = [], info = { hands: [], booked: [], fired: [] }, state = {}, media = null, mix = null, raw = [], pc = null, rec = null, ctx = null, wake = null, sent = false;
  try { var h = new URLSearchParams(location.hash.slice(1)).get('key'); if (h) { localStorage.setItem('lbm_stage', h); history.replaceState(null, '', location.pathname + location.search); } key = localStorage.getItem('lbm_stage') || ''; } catch (e) { /* no storage */ }
  var room = function () { return $('#sgRoom').value; }, say = function (o) { if (!sock || !sock.send(o)) warn('Reconnecting'); };
  function warn(t) { $('#sgStat').textContent = t; }
  $('#sgRoom').value = new URLSearchParams(location.search).get('room') || 'rehearsal';
  function open() { if (sock) sock.stop(); $('#msgs').textContent = ''; $('#reset').hidden = room() !== 'rehearsal'; sock = R.socket(room(), { t: 'hello', host: key }, hear); }
  $('#doorF').onsubmit = function (e) { e.preventDefault(); key = $('#k').value.trim(); $('#dErr').hidden = true; open(); };
  $('#sgRoom').onchange = function () { if (pc) { this.value = this.dataset.was; return warn('Stop the picture before you switch rooms'); } this.dataset.was = this.value; open(); }; $('#sgRoom').dataset.was = room();
  if (key) open();
  function hear(m) {
    if (m.t === 'denied') { $('#door').hidden = false; $('#dErr').hidden = !$('#k').value; key = ''; try { localStorage.removeItem('lbm_stage'); } catch (e) { /* no storage */ } }
    else if (m.t === 'script') { slides = m.slides; cues = m.cues; }
    else if (m.t === 'welcome') { try { localStorage.setItem('lbm_stage', key); } catch (e) { /* no storage */ } $('#door').hidden = true; warn('Connected'); $('#msgs').textContent = ''; m.msgs.forEach(add); $('#msgs').scrollTop = 1e9; }
    else if (m.t === 'state') { state = m.s; toggles(); }
    else if (m.t === 'host') { info = m; draw(); }
    else if (m.t === 'msg') add(m.m);
    else if (m.t === 'hide') { var x = $('#msgs [data-id="' + Number(m.id) + '"]'); if (x) x.remove(); }
    else if (m.t === 'clear') $('#msgs').textContent = '';
    else if (m.t === 'off') warn('Reconnecting');
  }
  function button(text, fn, cls) { var b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; }
  function none(box) { box.appendChild(el('p', 'sg-tip', 'None yet')); }
  function add(m) {
    var b = el('span', 'sg-mod');
    if (m.kind === 'guest') { b.appendChild(button('Hide', function () { say({ t: 'hide', id: m.id }); })); b.appendChild(button('Mute', function () { say({ t: 'mute', name: m.name }); })); }
    R.msg($('#msgs'), m, b);
  }
  function toggles() {
    var t = $('#togs'); t.textContent = '';
    [['Helper posts by itself', 'auto', info.auto], ['Buy + call buttons', 'offer', state.offer], ['Show how many are here', 'count', info.showCount], ['Send everybody to Meet', 'meet', info.meetOpen], ['Flop File', 'handout', !!state.handout]].forEach(function (x) {
      var l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = !!x[2]; c.onchange = function () { say({ t: x[1], on: c.checked }); }; l.appendChild(c); l.appendChild(document.createTextNode(' ' + x[0])); t.appendChild(l);
    });
    t.appendChild(button('Show my face big', function () { say({ t: 'layout', v: 'video' }); }));
    t.appendChild(button('Show the slide big', function () { say({ t: 'layout', v: 'slide' }); }));
    t.appendChild(button('Close the poll', function () { say({ t: 'pollend' }); }));
    t.appendChild(button('Clear the pinned note', function () { say({ t: 'pin', text: '' }); }));
  }
  function draw() {
    toggles(); $('#sgHere').textContent = info.here + ' here, ' + info.total + ' came'; var n = info.slide, s = slides[n];
    $('#sn').textContent = s ? 'Slide ' + (n + 1) + ' of ' + slides.length + ' (minute ' + s.min + ')' : 'No slide up';
    R.slide($('#slide'), state.slide || s); $('#notes').textContent = s ? s.notes || '' : 'Press Next Slide to begin.'; $('#nextup').textContent = slides[n + 1] ? 'Next: ' + slides[n + 1].head : '';
    $('#board').hidden = !(s && /^\[/.test(s.sub || ''));
    var hb = $('#hands'); hb.textContent = ''; if (!info.hands.length) none(hb); info.hands.forEach(function (p) { hb.appendChild(button('Bring up ' + p.name, function () { say({ t: 'hot', email: p.email }); })); });
    var k = $('#booked'); k.textContent = ''; if (!info.booked.length) none(k); info.booked.forEach(function (p) { k.appendChild(el('p', '', p.name + ', ' + new Date(p.start).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }))); });
    var c = $('#cues'), top = c.scrollTop; c.textContent = ''; cues.forEach(function (q, i) { var b = button(q.min + ' min, ' + q.type.replace('_', ' ') + ': ' + q.text.slice(0, 90), function () { say({ t: 'cue', n: i }); }, info.fired.indexOf(i) >= 0 ? 'is-done' : ''); b.title = 'Post it now'; c.appendChild(b); }); c.scrollTop = top;
  }
  function go(d) { $('#board').value = ''; say({ t: 'board', text: '' }); say({ t: 'slide', n: (info.slide === undefined ? -1 : info.slide) + d }); }
  $('#next').onclick = function () { go(1); }; $('#prev').onclick = function () { go(-1); };
  document.addEventListener('keydown', function (e) { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); } });
  var bt; $('#board').oninput = function () { clearTimeout(bt); var v = this.value; bt = setTimeout(function () { say({ t: 'board', text: v }); }, 350); };
  $('#say').onsubmit = function (e) { e.preventDefault(); var t = $('#line').value.trim(); if (t) { say({ t: 'chat', as: $('#as').value === 'team' ? 'team' : 'me', text: t }); $('#line').value = ''; } };
  function twice(b, words, fn) { var was = b.textContent, x; b.onclick = function () { if (b.dataset.sure) { clearTimeout(x); delete b.dataset.sure; b.textContent = was; return fn(); } b.dataset.sure = 1; b.textContent = words; x = setTimeout(function () { delete b.dataset.sure; b.textContent = was; }, 4000); }; }
  twice($('#start'), 'Press Again to Start', function () { say({ t: 'start' }); });
  twice($('#end'), 'Press Again to End', function () { say({ t: 'end' }); });
  twice($('#reset'), 'Press Again to Clear', function () { say({ t: 'reset' }); });
  setInterval(function () { $('#sgTime').textContent = info.startedAt && state.stage === 'live' ? Math.floor((Date.now() - info.startedAt) / 60000) + ' min in' : ''; }, 1000);

  /* ---------- picture and sound ---------- */
  async function source(kind) {
    var got = [];
    try {
      var mic = await navigator.mediaDevices.getUserMedia(kind === 'cam' ? { video: { width: 1280, height: 720 }, audio: true } : { audio: true }), pic = mic; got.push(mic);
      if (kind === 'meet') { pic = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 1280 }, height: { max: 720 }, frameRate: 30 }, audio: { suppressLocalAudioPlayback: false }, selfBrowserSurface: 'exclude' }); got.push(pic); }
      if (ctx) ctx.close(); ctx = new AudioContext(); await ctx.resume(); mix = ctx.createMediaStreamDestination(); var an = ctx.createAnalyser(); an.fftSize = 512;
      got.forEach(function (s) { if (s.getAudioTracks().length) { var n = ctx.createMediaStreamSource(new MediaStream(s.getAudioTracks())); n.connect(mix); n.connect(an); } });
      var old = raw; raw = got; media = new MediaStream([pic.getVideoTracks()[0], mix.stream.getAudioTracks()[0]]); $('#me').srcObject = media;
      var d = new Uint8Array(an.fftSize), my = ctx;
      (function vu() { if (ctx !== my) return; an.getByteTimeDomainData(d); var m = 0; d.forEach(function (x) { m = Math.max(m, Math.abs(x - 128)); }); $('#vu').value = m / 128; setTimeout(vu, 120); })();
      if (pc) pc.getSenders().forEach(function (s) { var t = media.getTracks().filter(function (x) { return s.track && x.kind === s.track.kind; })[0]; if (t) s.replaceTrack(t); });
      old.forEach(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); });
      media.getVideoTracks()[0].onended = function () { warn('The picture stopped. Share the tab again.'); };
      $('#air').disabled = $('#rec').disabled = false; warn(kind === 'meet' && !pic.getAudioTracks().length ? 'No Meet sound! Share again and tick "Also share tab audio"' : 'Picture ready');
    } catch (e) { got.forEach(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); }); warn(e.name === 'NotAllowedError' ? 'You need to allow the camera, mic or tab' : 'Could not get the picture: ' + e.message); }
  }
  $('#srcMeet').onclick = function () { source('meet'); }; $('#srcCam').onclick = function () { source('cam'); };
  function connected(c) { return new Promise(function (ok, no) { var end = Date.now() + 15000; (function look() { if (c.connectionState === 'connected') return ok(); if (c.connectionState === 'failed' || Date.now() > end) return no(new Error('could not connect')); setTimeout(look, 100); })(); }); }
  async function air() {
    var r = room(), c; warn('Connecting the picture');
    try {
      var ice = (await R.post('/publish', { room: r }, key)).ice; c = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' });
      var v = c.addTransceiver(media.getVideoTracks()[0], { direction: 'sendonly', sendEncodings: [{ rid: 'f', maxBitrate: 1800000 }, { rid: 'h', scaleResolutionDownBy: 2, maxBitrate: 600000 }, { rid: 'q', scaleResolutionDownBy: 4, maxBitrate: 180000 }] });
      var a = c.addTransceiver(media.getAudioTracks()[0], { direction: 'sendonly', sendEncodings: [{ maxBitrate: 64000 }] });
      await c.setLocalDescription(await c.createOffer());
      var p = await R.post('/publish', { room: r, sdp: c.localDescription.sdp, tracks: [{ mid: v.mid, name: 'video' }, { mid: a.mid, name: 'audio' }] }, key);
      await c.setRemoteDescription(p.answer); await connected(c);
      if (!sent) return c.close();
      var old = pc; pc = c; if (old) old.close(); await R.post('/onair', { room: r, sessionId: p.sessionId, names: ['video', 'audio'] }, key); warn('The room can see you'); $('#air').textContent = 'Stop the Picture';
      c.onconnectionstatechange = function () { if (c === pc && /failed|disconnected/.test(c.connectionState)) setTimeout(function () { if (c === pc && c.connectionState !== 'connected' && sent) air(); }, 3000); };
      if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(function (w) { wake = w; }).catch(function () { /* not allowed */ });
    } catch (e) { if (c) c.close(); warn('Picture problem (' + e.message + '). Trying again'); if (sent) setTimeout(function () { if (sent) air(); }, 3000); }
  }
  $('#air').onclick = async function () {
    if (!sent) { sent = true; this.textContent = 'Stop the Picture'; return air(); }
    sent = false; if (pc) pc.close(); pc = null; if (wake) { wake.release(); wake = null; } this.textContent = '2. Send Picture to the Room';
    await R.post('/unpublish', { room: room() }, key).catch(function () { /* room already off */ }); warn('Picture off');
  };
  $('#rec').onclick = async function () { // Tyler picks the spot in the save box. The tip on the page says E:.
    if (rec) return rec.stop(); if (!window.showSaveFilePicker) return warn('Recording needs Chrome');
    try {
      var f = await (await window.showSaveFilePicker({ suggestedName: 'webinar-' + room() + '.webm', types: [{ accept: { 'video/webm': ['.webm'] } }] })).createWritable(), line = Promise.resolve();
      rec = new MediaRecorder(media, { videoBitsPerSecond: 4000000 });
      rec.ondataavailable = function (e) { line = line.then(function () { return f.write(e.data); }).catch(function (x) { warn('RECORDING FAILED: ' + x.message); }); };
      rec.onstop = function () { line.then(function () { return f.close(); }).then(function () { warn('Recording saved'); }); rec = null; $('#rec').textContent = 'Record'; };
      rec.start(2000); $('#rec').textContent = 'Stop Recording';
    } catch (e) { rec = null; if (e.name !== 'AbortError') warn('Recording problem: ' + e.message); }
  };
  addEventListener('beforeunload', function (e) { if (pc || rec) { e.preventDefault(); e.returnValue = ''; } });
})();
