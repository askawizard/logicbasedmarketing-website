/* One checkout, three ways to pay. Prices come from the room worker, so they live in one place. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), API = (LOCAL && qs.get('api')) || 'https://lbm-room.thewizard-dd8.workers.dev';
  var PK = (LOCAL && qs.get('pk')) || 'pk_live_51J8p0NLol9EhwpaSOu9ndZ3Rot4KNAjsenzzw3WWPtrIptnKMDTjbuBUID2AhI58GV1Cs8EAVBrv9c6DFQFSAMRF00fQhQnHON', $ = function (s) { return document.querySelector(s); }, plans = [], plan = '', co = null, seat = qs.get('seat') || '';
  var usd = function (c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0 }); };
  function err(t) { $('#enErr').textContent = t; $('#enErr').hidden = !t; }
  function finish() { $('#pick').hidden = $('#pay').hidden = true; $('#done').hidden = false; $('#done').scrollIntoView({ block: 'center' }); (window.dataLayer = window.dataLayer || []).push({ event: 'cohort_purchase', plan: plan }); }
  function full() { $('#pick').hidden = $('#pay').hidden = true; $('#full').hidden = false; }
  if (qs.get('done')) return finish();
  fetch(API + '/plans' + (seat ? '?seat=' + encodeURIComponent(seat) : '')).then(function (r) { return r.json(); }).then(function (j) {
    if (!j.cohort || !j.cohort.open) return full();
    $('#enSeats').hidden = false; $('#enSeats').textContent = 'This group has ' + j.cohort.seats + ' seats. ' + j.cohort.line;
    var order = ['monthly', 'prepay', 'half']; plans = order.map(function (id) { return j.plans.filter(function (p) { return p.id === id; })[0]; });
    plans.forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'en-plan'; b.setAttribute('role', 'radio'); b.dataset.id = p.id;
      [['span', p.label], ['strong', p.payments > 1 ? p.payments + ' x ' + usd(p.today) : usd(p.today)], ['em', p.save ? 'You save ' + usd(p.save) : 'Full price ' + usd(p.total)]].forEach(function (x) { var e = document.createElement(x[0]); e.textContent = x[1]; b.appendChild(e); });
      b.onclick = function () { pick(p.id, true); }; b.onkeydown = function (e) { var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(plans[(plans.indexOf(p) + d + 3) % 3].id, true); } };
      $('#plans').appendChild(b);
    });
    if (plans.some(function (p) { return p.id === qs.get('plan'); })) pick(qs.get('plan')); else { $('#terms').textContent = 'Pick a plan to see your terms.'; document.querySelectorAll('.en-plan').forEach(function (b, i) { b.setAttribute('aria-checked', false); b.tabIndex = i ? -1 : 0; }); }
    if (j.bonus && j.bonus.endsAt > Date.now()) { $('#enBonus').hidden = false; $('#enBonus').textContent = 'Bonus: ' + j.bonus.text + '. Yours if you lock in by ' + new Date(j.bonus.endsAt).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) + '.'; }
  }).catch(function () { err('Checkout didn\'t load. Refresh the page, or book a call and I\'ll help you.'); });
  function pick(id, focus) { plan = id; $('#go').disabled = false; document.querySelectorAll('.en-plan').forEach(function (b) { var on = b.dataset.id === id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }); $('#terms').textContent = plans.filter(function (p) { return p.id === id; })[0].terms; }
  $('#go').onclick = async function () {
    var b = this; b.disabled = true; err('');
    try {
      var r = await fetch(API + '/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: plan, room: qs.get('room') || '', seat: seat }) }), j = await r.json(); if (j.error === 'full') return full(); if (!j.secret) throw new Error(j.error || 'checkout');
      if (co) co.destroy(); co = await window.Stripe(PK).initEmbeddedCheckout({ clientSecret: j.secret, onComplete: function () { co.destroy(); co = null; finish(); } });
      $('#pick').hidden = true; $('#pay').hidden = false; co.mount('#co');
    } catch (e) { console.error(e); err('That didn\'t open. Try again, or book a call and I\'ll help you.'); }
    b.disabled = false;
  };
  $('#back').onclick = function () { if (co) { co.destroy(); co = null; } $('#pay').hidden = true; $('#pick').hidden = false; };
})();
