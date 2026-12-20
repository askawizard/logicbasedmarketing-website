/**
 * LBM Live Chat Widget
 * Self-contained IIFE - vanilla JS, injects CSS + HTML, LBM show-bill style
 *
 * Usage: <script src="/chat-widget.js" defer></script>
 *
 * Features:
 * - Contact form captures name/email/phone BEFORE chat starts
 * - Proactive trigger (45s delay or 75% scroll, deferred if popup active)
 * - Qualification conversation
 * - Time slot picker for booking
 * - Booking confirmation with Google Meet link
 * - Session persistence (sessionStorage)
 * - GTM dataLayer events
 * - Coordinates with email-popup.js
 */

(function() {
  'use strict';

  // -- CONFIG --
  var API_URL = 'https://lbm-chatbot.thewizard-dd8.workers.dev';
  var PROACTIVE_DELAY = 45000;
  var PROACTIVE_SCROLL = 0.75;
  var POPUP_BUFFER_MS = 15000; // min gap after email popup dismissal
  var DISMISS_COOKIE = 'lbm_chat_dismissed';
  var SESSION_KEY = 'lbm_chat_session';
  var CONTACT_KEY = 'lbm_chat_contact';

  // Shared coordination state with email popup
  window.lbm = window.lbm || {};

  // Excluded pages (sales tools)
  var EXCLUDED = ['/one-pager.html', '/pricing.html', '/proposal.html', '/calculator.html', '/calculator-landing.html'];
  var path = window.location.pathname;
  for (var i = 0; i < EXCLUDED.length; i++) {
    if (path.indexOf(EXCLUDED[i]) !== -1) return;
  }

  // -- STYLES --
  var CSS = "/* Chat widget in the LBM show-bill style (cut-out paper doll showman, \"Get Help\" plate). Preview 2026-12-18. */\n#lbm-chat-bubble {\n  position: fixed; bottom: 22px; right: 22px; z-index: 9990;\n  width: 86px; height: 112px; padding: 0; cursor: pointer;\n  border: 0; border-radius: 0; background: none; box-shadow: none;\n  filter: drop-shadow(2px 0 0 #fbf1d6) drop-shadow(-2px 0 0 #fbf1d6) drop-shadow(0 2px 0 #fbf1d6) drop-shadow(0 -2px 0 #fbf1d6) drop-shadow(0 6px 7px rgba(42,4,7,.6));\n  transition: transform .2s; overflow: visible;\n}\n#lbm-chat-bubble:hover, #lbm-chat-bubble:focus-visible { transform: translateY(-3px); }\n#lbm-chat-bubble:focus-visible { outline: 3px solid #e0a32a; outline-offset: 4px; }\n/* Cut-out doll: four paper layers on split pins, jerky stop-motion wave + jaw flap */\n.lbm-doll { position: absolute; left: 0; right: 0; top: 0; bottom: 8px; pointer-events: none; }\n.lbm-doll i { position: absolute; display: block; background: center / 100% 100% no-repeat; }\n.lbm-doll .d-body { left:0.00%; top:54.74%; width:66.97%; height:45.26%; background-image:url(/images/doll-body.webp); }\n.lbm-doll .d-jaw { left:21.65%; top:41.63%; width:43.30%; height:22.36%; background-image:url(/images/doll-jaw.webp); }\n.lbm-doll .d-head { left:12.49%; top:0.00%; width:57.50%; height:50.04%; background-image:url(/images/doll-head.webp); }\n.lbm-doll .d-arm { left:53.07%; top:40.32%; width:46.93%; height:35.62%; background-image:url(/images/doll-arm.webp); }\n.lbm-doll .d-jaw { transform-origin:50.00% 17.24%; }\n.lbm-doll .d-arm { transform-origin:10.30% 70.78%; }\n.lbm-doll .d-head { transform-origin:50% 92%; }\n.lbm-doll .d-arm { animation: lbmDollArm 5.5s steps(1, end) infinite; }\n.lbm-doll .d-jaw { animation: lbmDollJaw 5.5s steps(1, end) infinite; }\n.lbm-doll .d-head { animation: lbmDollHead 5.5s steps(1, end) infinite; }\n#lbm-chat-bubble:hover .d-arm, #lbm-chat-bubble:focus-visible .d-arm { animation: lbmDollArmGo .9s steps(1, end) infinite; }\n#lbm-chat-bubble:hover .d-jaw, #lbm-chat-bubble:focus-visible .d-jaw { animation: lbmDollJawGo .45s steps(1, end) infinite; }\n#lbm-chat-bubble:hover .d-head, #lbm-chat-bubble:focus-visible .d-head { animation: lbmDollHeadGo .9s steps(1, end) infinite; }\n@keyframes lbmDollArm { 0%, 100% { transform: none; } 58% { transform: rotate(-30deg); } 62% { transform: rotate(14deg); } 66% { transform: rotate(-30deg); } 70% { transform: rotate(14deg); } 74% { transform: rotate(-30deg); } 78% { transform: rotate(-8deg); } 82% { transform: none; } }\n@keyframes lbmDollJaw { 0%, 100% { transform: none; } 59% { transform: translateY(22%) rotate(-7deg); } 63% { transform: none; } 67% { transform: translateY(26%) rotate(6deg); } 71% { transform: none; } 75% { transform: translateY(20%) rotate(-4deg); } 79% { transform: none; } }\n@keyframes lbmDollHead { 0%, 100% { transform: none; } 59% { transform: rotate(-6deg) translateY(-3%); } 67% { transform: rotate(5deg); } 75% { transform: rotate(-3deg) translateY(-2%); } 80% { transform: none; } }\n@keyframes lbmDollArmGo { 0% { transform: rotate(-30deg); } 25% { transform: rotate(14deg); } 50% { transform: rotate(-24deg); } 75% { transform: rotate(10deg); } }\n@keyframes lbmDollJawGo { 0% { transform: translateY(24%) rotate(-6deg); } 50% { transform: none; } }\n@keyframes lbmDollHeadGo { 0% { transform: rotate(-6deg) translateY(-3%); } 50% { transform: rotate(5deg); } }\n@media (prefers-reduced-motion: reduce) { .lbm-doll i, #lbm-chat-bubble:hover .lbm-doll i { animation: none !important; } }\n#lbm-chat-bubble .lbm-plate {\n  position: absolute; left: -4px; right: -4px; bottom: -6px;\n  background: linear-gradient(#fbe08a, #e0a32a); color: #2a0407;\n  font: 400 11px/1 Rye, Georgia, serif; letter-spacing: .04em; text-align: center;\n  padding: 5px 2px 4px; border-radius: 3px; box-shadow: 0 2px 0 #8a5a12, 0 4px 8px rgba(0,0,0,.35);\n  white-space: nowrap;\n}\n#lbm-chat-bubble svg { display: none; }\n#lbm-chat-bubble.open { background: #4f070c; width: 56px; height: 56px; border-radius: 50%; border: 3px solid #e0a32a; filter: none; box-shadow: 0 0 0 2px #2a0407, 0 6px 16px rgba(42,4,7,.5); }\n#lbm-chat-bubble.open .lbm-doll { display: none; }\n#lbm-chat-bubble.open .lbm-plate { display: none; }\n#lbm-chat-bubble.open svg.close-icon { display: block; width: 26px; height: 26px; margin: auto; fill: #fbe08a; }\n\n#lbm-chat-proactive {\n  position: fixed; bottom: 150px; right: 22px; z-index: 9989;\n  background: #fbf1d6; border: 3px solid #e0a32a; border-radius: 10px;\n  padding: 18px 20px 16px; max-width: 290px;\n  box-shadow: 0 0 0 2px #4f070c, 0 10px 30px rgba(42,4,7,.45);\n  font-family: 'Libre Caslon Text', Georgia, serif;\n  display: none; animation: lbmSlideUp .3s ease;\n}\n#lbm-chat-proactive.visible { display: block; }\n#lbm-chat-proactive p { font-size: 15px; color: #1d130d; line-height: 1.5; margin: 0 0 12px; }\n#lbm-chat-proactive .lbm-pro-cta {\n  display: inline-block; padding: 10px 18px; background: linear-gradient(180deg, #d0242c, #8f0e15); color: #fff8e0;\n  font: 700 15px 'Libre Caslon Text', Georgia, serif; border: 0; border-radius: 4px; cursor: pointer; box-shadow: 0 0 0 2px #e0a32a, 0 0 0 4px #2a0407;\n}\n#lbm-chat-proactive .lbm-pro-cta:hover { transform: translateY(-1px); }\n#lbm-chat-proactive .lbm-pro-close { position: absolute; top: 4px; right: 8px; background: none; border: none; color: #6b4a2f; font-size: 22px; cursor: pointer; padding: 4px; }\n\n#lbm-chat-window {\n  position: fixed; bottom: 22px; right: 112px; z-index: 9991;\n  width: 390px; height: 640px; max-height: calc(100vh - 44px);\n  background: #fbf1d6; border: 4px solid #e0a32a; border-radius: 22px 22px 10px 10px;\n  display: none; flex-direction: column;\n  box-shadow: 0 0 0 3px #4f070c, 0 18px 50px rgba(42,4,7,.55);\n  font-family: 'Libre Caslon Text', Georgia, serif;\n  overflow: hidden; animation: lbmSlideUp .25s ease;\n}\n#lbm-chat-window.open { display: flex; }\n\n.lbm-chat-header {\n  position: relative; padding: 22px 16px 12px; text-align: left;\n  background: radial-gradient(circle at 50% -40%, #8f1a22 0, #4f070c 55%, #2a0407 100%);\n  border-bottom: 3px solid #e0a32a; display: flex; align-items: center; gap: 12px;\n}\n.lbm-chat-header::before {\n  content: \"\"; position: absolute; left: 12px; right: 12px; top: 7px; height: 8px;\n  background: radial-gradient(circle, #fff6cf 0 2px, #e0a32a 3px, transparent 4px) 0 0 / 16px 8px repeat-x;\n  filter: drop-shadow(0 0 3px rgba(251,224,138,.9));\n}\n.lbm-booth-name { position: absolute; left: 0; right: 0; bottom: -13px; text-align: center; pointer-events: none; }\n.lbm-booth-name span {\n  display: inline-block; background: linear-gradient(#fbe08a, #e0a32a); color: #2a0407;\n  font: 400 13px/1 Rye, Georgia, serif; letter-spacing: .05em; padding: 6px 14px 5px; border-radius: 3px;\n  box-shadow: 0 2px 0 #8a5a12, 0 3px 8px rgba(0,0,0,.35);\n}\n.lbm-chat-avatar {\n  width: 52px; height: 52px; border-radius: 50%; flex-shrink: 0;\n  background: #f1e2bd url(/images/doll-face.webp) center 30% / 112% auto no-repeat;\n  border: 3px solid #e0a32a;\n  font-size: 0; color: transparent;\n}\n.lbm-chat-header-text { flex: 1; }\n.lbm-chat-header-name { font: 700 19px/1.2 'Libre Caslon Text', Georgia, serif; color: #fbe08a; }\n.lbm-chat-header-status { font-size: 13px; font-style: italic; color: #f3dfc0; margin-top: 3px; }\n.lbm-chat-header-status .dot { display: none; }\n.lbm-mobile-close { display: none; }\n\n.lbm-chat-messages {\n  flex: 1; overflow-y: auto; padding: 26px 14px 14px;\n  display: flex; flex-direction: column; gap: 10px;\n  background: #f1e2bd linear-gradient(rgba(255,255,255,.25), rgba(255,255,255,0));\n}\n.lbm-chat-messages::-webkit-scrollbar { width: 5px; }\n.lbm-chat-messages::-webkit-scrollbar-thumb { background: #c9a35a; border-radius: 3px; }\n.lbm-msg { max-width: 86%; padding: 11px 15px; font-size: 15px; line-height: 1.55; border-radius: 12px; word-wrap: break-word; }\n.lbm-msg.bot {\n  align-self: flex-start; background: #4f070c; color: #f3dfc0;\n  border: 2px solid #e0a32a; border-bottom-left-radius: 3px;\n}\n.lbm-msg.user {\n  align-self: flex-end; background: #fbf1d6; color: #1d130d;\n  border: 2px solid #c9a35a; border-bottom-right-radius: 3px;\n}\n.lbm-typing { align-self: flex-start; background: #4f070c; border: 2px solid #e0a32a; border-radius: 12px; padding: 12px 18px; display: flex; gap: 6px; }\n.lbm-typing span { width: 7px; height: 7px; border-radius: 50%; background: #e0a32a; animation: lbmBounce 1.4s infinite; }\n.lbm-typing span:nth-child(2) { animation-delay: .2s; }\n.lbm-typing span:nth-child(3) { animation-delay: .4s; }\n\n.lbm-slots-container { align-self: flex-start; max-width: 95%; width: 100%; }\n.lbm-slots-label { font-size: 12px; color: #6b4a2f; letter-spacing: .06em; text-transform: uppercase; margin-bottom: 8px; font-weight: 700; }\n.lbm-slots { display: flex; flex-wrap: wrap; gap: 6px; }\n.lbm-slot { padding: 9px 14px; background: #fbf1d6; border: 2px solid #c9a35a; border-radius: 6px; color: #1d130d; font: 700 13px 'Libre Caslon Text', Georgia, serif; cursor: pointer; }\n.lbm-slot:hover, .lbm-slot.selected { border-color: #b3141c; background: #b3141c; color: #fff3d6; }\n.lbm-booking-card { align-self: flex-start; max-width: 90%; background: #4f070c; border: 2px solid #e0a32a; border-radius: 12px; padding: 16px; color: #f3dfc0; }\n.lbm-booking-card .lbm-bc-check { font-size: 20px; margin-bottom: 8px; }\n.lbm-booking-card .lbm-bc-title { font: 700 16px 'Libre Caslon Text', Georgia, serif; color: #fbe08a; margin-bottom: 10px; }\n.lbm-booking-card .lbm-bc-row { font-size: 13px; color: #f3dfc0; margin-bottom: 4px; line-height: 1.5; }\n.lbm-booking-card .lbm-bc-row span { color: #e0a32a; }\n.lbm-booking-card .lbm-bc-link { display: inline-block; margin-top: 10px; padding: 8px 14px; background: linear-gradient(180deg, #d0242c, #8f0e15); border: 2px solid #e0a32a; border-radius: 4px; color: #fff3d6; font-size: 13px; font-weight: 700; text-decoration: none; }\n\n.lbm-chat-input-area { padding: 12px; background: #2a0407; border-top: 3px solid #e0a32a; display: flex; gap: 10px; align-items: center; }\n.lbm-chat-input-area input {\n  flex: 1; background: #fbf1d6; border: 2px solid #c9a35a; border-radius: 6px; padding: 10px 14px;\n  color: #1d130d; font: 15px 'Libre Caslon Text', Georgia, serif; outline: none;\n}\n.lbm-chat-input-area input:focus { border-color: #fbe08a; box-shadow: 0 0 0 2px rgba(251,224,138,.35); }\n.lbm-chat-input-area input::placeholder { color: #8a6a4a; font-style: italic; }\n.lbm-chat-input-area button { width: 46px; height: 42px; border-radius: 4px; background: linear-gradient(180deg, #d0242c, #8f0e15); border: 0; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 0 0 2px #e0a32a, 0 0 0 4px #2a0407; margin-right: 4px; }\n.lbm-chat-input-area button:hover { transform: translateY(-1px); }\n.lbm-chat-input-area button:disabled { opacity: .5; cursor: not-allowed; }\n.lbm-chat-input-area button svg { width: 18px; height: 18px; fill: #fff3d6; }\n\n.lbm-contact-form { flex: 1; padding: 36px 20px 18px; display: flex; flex-direction: column; justify-content: flex-start; gap: 10px; overflow-y: auto; background: #fbf1d6; }\n.lbm-contact-form h3 { font: 700 22px/1.25 'Libre Caslon Text', Georgia, serif; color: #1d130d; margin: 0; text-align: center; }\n.lbm-contact-form p { font-size: 14px; color: #1d130d; margin: 0 0 6px; line-height: 1.5; text-align: center; }\n.lbm-contact-form input { background: #fff8e6; border: 2px solid #c9a35a; border-radius: 6px; padding: 11px 14px; color: #1d130d; font: 15px 'Libre Caslon Text', Georgia, serif; outline: none; width: 100%; box-sizing: border-box; }\n.lbm-contact-form input:focus { border-color: #b3141c; }\n.lbm-contact-form .lbm-form-btn { padding: 13px 20px; background: #b3141c; color: #fff8e0; font: 700 17px 'Libre Caslon Text', Georgia, serif; border: 0; border-radius: 4px; cursor: pointer; margin: 8px 5px 6px; background: linear-gradient(180deg, #d0242c, #8f0e15); box-shadow: 0 0 0 2px #e0a32a, 0 0 0 5px #2a0407, 0 6px 0 5px #2a0407; }\n.lbm-contact-form .lbm-form-btn:hover { transform: translateY(-2px); }\n.lbm-contact-form .lbm-form-btn:disabled { opacity: .45; cursor: not-allowed; }\n.lbm-consent { display: flex; align-items: flex-start; gap: 8px; font-size: 11.5px; color: #4a3424; line-height: 1.5; cursor: pointer; }\n.lbm-consent a { color: #b3141c; }\n.lbm-consent input[type=\"checkbox\"] { margin-top: 2px; accent-color: #b3141c; width: 16px; height: 16px; flex-shrink: 0; cursor: pointer; }\n.lbm-contact-form .lbm-form-error { font-size: 12px; color: #b3141c; margin: 0; display: none; }\n\n@keyframes lbmSlideUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }\n@keyframes lbmBounce { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-4px); } }\n@keyframes lbmPulse { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }\n\n@media (max-width: 600px) {\n  #lbm-chat-window { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100% !important; height: 100% !important; max-height: 100vh; max-height: 100dvh; border-radius: 0; border-width: 0; box-shadow: none; z-index: 99999; }\n  #lbm-chat-bubble { bottom: 20px; right: 12px; width: 68px; height: 88px; z-index: 99998; }\n  #lbm-chat-bubble .lbm-plate { font-size: 9.5px; left: -6px; right: -6px; bottom: -5px; }\n  #lbm-chat-bubble.open { display: none; }\n  #lbm-chat-proactive { bottom: 122px; right: 14px; left: 14px; max-width: none; }\n  .lbm-chat-header { padding: 22px 50px 12px 14px; padding-top: max(22px, calc(env(safe-area-inset-top) + 16px)); }\n  .lbm-mobile-close { display: block !important; position: absolute; right: 10px; top: 50%; transform: translateY(-50%); background: none; border: none; color: #fbe08a; font-size: 32px; cursor: pointer; padding: 8px; line-height: 1; }\n  .lbm-chat-messages { padding: 26px 12px 12px; gap: 8px; -webkit-overflow-scrolling: touch; }\n  .lbm-msg { max-width: 90%; font-size: 16px; }\n  .lbm-chat-input-area { padding: 10px 12px; padding-bottom: max(10px, env(safe-area-inset-bottom)); }\n  .lbm-chat-input-area input { font-size: 16px; padding: 12px 14px; }\n  .lbm-chat-input-area button { width: 46px; height: 46px; }\n  .lbm-contact-form { padding-top: 38px; }\n  .lbm-contact-form input { font-size: 16px; padding: 13px 15px; }\n  .lbm-contact-form .lbm-form-btn { width: 100%; padding: 15px; }\n  .lbm-consent { font-size: 12px; gap: 10px; }\n  .lbm-consent input[type=\"checkbox\"] { width: 20px; height: 20px; }\n  .lbm-slot { padding: 12px 16px; font-size: 14px; }\n}\n@media (max-width: 760px) {\n  #lbm-chat-bubble.lbm-tucked { transform: translateX(62%) scale(.8); transform-origin: right bottom; transition: transform .25s; }\n  body:has(.sticky-cta) #lbm-chat-bubble { bottom: 96px; }\n  body:has(.sticky-cta) #lbm-chat-proactive { bottom: 198px; }\n}\n\n";

  // -- STATE --
  var chatOpen = false;
  var messages = []; // { role: 'user'|'assistant', content: string }
  var sending = false;
  var proactiveDismissed = false;
  var proactiveShown = false;
  var contactInfo = null; // { name, email, phone }
  var contactFormSubmitted = false;

  // DOM refs
  var bubble, chatWindow, messagesEl, inputEl, sendBtn, proactiveEl, typingEl;
  var contactFormEl, chatBody;

  // -- INIT --
  function init() {
    // Inject CSS
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    // Restore session
    restoreSession();

    // Build DOM
    createBubble();
    createProactive();
    createChatWindow();

    // Setup proactive trigger
    if (!isDismissed() && messages.length === 0) {
      setupProactiveTrigger();
    }

    // If we have existing messages, render them and skip form
    if (messages.length > 0) {
      showChatView();
      messages.forEach(function(m) {
        appendMessage(m.role === 'user' ? 'user' : 'bot', m.content);
      });
    }
  }

  // -- DOM CREATION --

  function createBubble() {
    bubble = document.createElement('button');
    bubble.id = 'lbm-chat-bubble';
    bubble.setAttribute('aria-label', 'Get help from Tyler the Wizard');
    bubble.innerHTML = '\
      <svg class="chat-icon" viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z"/><path d="M7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/></svg>\
      <span class="lbm-doll" aria-hidden="true"><i class="d-body"></i><i class="d-jaw"></i><i class="d-head"></i><i class="d-arm"></i></span><span class="lbm-plate">Get Help</span>\
      <svg class="close-icon" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
    bubble.addEventListener('click', toggleChat);
    document.body.appendChild(bubble);
    startTuckWatch();
  }

  // Phones: when the showman sits on top of a button or link (book Next, forms),
  // slide him mostly off the right edge so the page stays tappable. Tyler 2026-12-20.
  var CONTROLS = 'a,button,input,select,textarea,label,summary,[role="button"],[onclick]';
  function tuckCheck() {
    if (!bubble) return;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    if (vw > 760 || bubble.classList.contains('open')) { bubble.classList.remove('lbm-tucked'); return; }
    var cs = getComputedStyle(bubble);
    var w = bubble.offsetWidth, h = bubble.offsetHeight;
    var r = vw - (parseFloat(cs.right) || 0), b = vh - (parseFloat(cs.bottom) || 0);
    var l = r - w, t = b - h;
    var pts = [[l + w * .5, t + h * .5], [l + 4, t + h * .5], [l + w * .5, b - 6], [l + 4, b - 6], [l + w * .5, t + 8], [r - 4, t + h * .5]];
    var hit = false;
    for (var i = 0; i < pts.length && !hit; i++) {
      var els = document.elementsFromPoint(pts[i][0], pts[i][1]);
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        if (el === bubble || bubble.contains(el)) continue;
        if (el.closest && el.closest(CONTROLS)) hit = true;
        break;
      }
    }
    bubble.classList.toggle('lbm-tucked', hit);
  }
  function startTuckWatch() {
    var queued = false;
    function q() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; tuckCheck(); }); }
    window.addEventListener('scroll', q, { passive: true });
    window.addEventListener('resize', q);
    document.addEventListener('click', function () { setTimeout(tuckCheck, 350); }, true);
    setInterval(tuckCheck, 1000);
    q();
  }

  function createProactive() {
    proactiveEl = document.createElement('div');
    proactiveEl.id = 'lbm-chat-proactive';
    proactiveEl.innerHTML = '\
      <button class="lbm-pro-close" aria-label="Dismiss">&times;</button>\
      <p>$140 a lead down to $7. Tell me about your business, and I&#x27;ll tell you what your leads should cost.</p>\
      <button class="lbm-pro-cta">Start the Chat</button>';

    proactiveEl.querySelector('.lbm-pro-close').addEventListener('click', function(e) {
      e.stopPropagation();
      dismissProactive();
    });
    proactiveEl.querySelector('.lbm-pro-cta').addEventListener('click', function() {
      hideProactive();
      openChat('proactive_popup');
    });
    document.body.appendChild(proactiveEl);
  }

  function createChatWindow() {
    chatWindow = document.createElement('div');
    chatWindow.id = 'lbm-chat-window';
    chatWindow.innerHTML = '\
      <div class="lbm-chat-header">\
        <div class="lbm-chat-avatar" aria-hidden="true"></div>\
        <div class="lbm-chat-header-text">\
          <div class="lbm-chat-header-name">Tyler the Wizard</div>\
          <div class="lbm-chat-header-status"><span class="dot"></span>King of B2B Giveaways</div>\
        </div>\
        <div class="lbm-booth-name"><span>Get Help</span>\
        </div>\
        <button class="lbm-mobile-close" aria-label="Close chat">&times;</button>\
      </div>\
      <div class="lbm-contact-form" id="lbm-contact-form">\
        <h3>Who am I talking to?</h3>\
        <p>Tell me who you are, so I can send your answers where you&#x27;ll see them.</p>\
        <input type="text" id="lbm-cf-name" placeholder="Your name" autocomplete="name" />\
        <input type="email" id="lbm-cf-email" placeholder="Email address" autocomplete="email" />\
        <input type="tel" id="lbm-cf-phone" placeholder="Phone number" autocomplete="tel" />\
        <label class="lbm-consent"><input type="checkbox" id="lbm-cf-consent" /> By continuing, you agree that Logic Based Marketing may email, call and text you about your numbers, giveaways and offers, including with automated systems, AI and AI-generated or prerecorded voice. Consent isn\'t required to buy. Msg and data rates may apply. Reply STOP to opt out. <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a></label>\
        <p class="lbm-form-error" id="lbm-cf-error">Please fill in all fields.</p>\
        <button class="lbm-form-btn" id="lbm-cf-submit">Start the Chat</button>\
      </div>\
      <div class="lbm-chat-messages" style="display:none;"></div>\
      <div class="lbm-chat-input-area" style="display:none;">\
        <input type="text" placeholder="Type your question" autocomplete="off" />\
        <button aria-label="Send message" disabled>\
          <svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>\
        </button>\
      </div>';

    contactFormEl = chatWindow.querySelector('#lbm-contact-form');
    messagesEl = chatWindow.querySelector('.lbm-chat-messages');
    chatBody = chatWindow.querySelector('.lbm-chat-input-area');
    inputEl = chatBody.querySelector('input');
    sendBtn = chatBody.querySelector('button');

    // Contact form submission
    var cfSubmit = chatWindow.querySelector('#lbm-cf-submit');
    var cfError = chatWindow.querySelector('#lbm-cf-error');

    cfSubmit.addEventListener('click', function() {
      var name = chatWindow.querySelector('#lbm-cf-name').value.trim();
      var email = chatWindow.querySelector('#lbm-cf-email').value.trim();
      var phone = chatWindow.querySelector('#lbm-cf-phone').value.trim();
      var consent = chatWindow.querySelector('#lbm-cf-consent').checked;

      if (!name || !email || !phone) {
        cfError.textContent = 'Please fill in all fields.';
        cfError.style.display = 'block';
        return;
      }

      // Basic email validation
      if (email.indexOf('@') === -1 || email.indexOf('.') === -1) {
        cfError.textContent = 'Please enter a valid email address.';
        cfError.style.display = 'block';
        return;
      }

      if (!consent) {
        cfError.textContent = 'Please check the consent box to continue.';
        cfError.style.display = 'block';
        return;
      }

      cfError.style.display = 'none';
      contactInfo = { name: name, email: email, phone: phone };
      contactFormSubmitted = true;
      saveContact();

      // Push to Mailchimp immediately (don't wait for response)
      fetch(API_URL + '/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactInfo),
      }).catch(function() { /* silent fail, chat still works */ });

      pushEvent('chat_contact_captured', { method: 'form' });

      // Switch to chat view
      showChatView();

      // Start conversation with contact info prepended to first message
      startConversation();
    });

    // Allow Enter key on form fields
    var formInputs = contactFormEl.querySelectorAll('input');
    for (var i = 0; i < formInputs.length; i++) {
      formInputs[i].addEventListener('keydown', function(e) {
        if (e.key === 'Enter') cfSubmit.click();
      });
    }

    // Mobile close button
    var mobileClose = chatWindow.querySelector('.lbm-mobile-close');
    mobileClose.addEventListener('click', function() { closeChat(); });

    inputEl.addEventListener('input', function() {
      sendBtn.disabled = !inputEl.value.trim() || sending;
    });
    inputEl.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && !sendBtn.disabled) sendMessage();
    });
    sendBtn.addEventListener('click', sendMessage);

    // Mobile keyboard handling
    inputEl.addEventListener('focus', function() {
      setTimeout(function() {
        scrollToBottom();
        // On iOS, scroll the input into view
        if (isMobile()) {
          inputEl.scrollIntoView({ block: 'end', behavior: 'smooth' });
        }
      }, 300);
    });

    // Handle visual viewport resize (mobile keyboard open/close)
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function() {
        if (!chatOpen || !isMobile()) return;
        var vh = window.visualViewport.height;
        chatWindow.style.height = vh + 'px';
        setTimeout(scrollToBottom, 50);
      });
    }

    document.body.appendChild(chatWindow);
  }

  function showChatView() {
    contactFormEl.style.display = 'none';
    messagesEl.style.display = 'flex';
    chatBody.style.display = 'flex';
  }

  // -- CHAT LOGIC --

  function toggleChat() {
    if (chatOpen) {
      closeChat();
    } else {
      openChat('bubble_click');
    }
  }

  function isMobile() {
    return window.innerWidth <= 600;
  }

  function openChat(trigger) {
    chatOpen = true;
    window.lbmChatOpen = true;
    chatWindow.classList.add('open');
    bubble.classList.add('open');
    hideProactive();

    // Lock body scroll on mobile
    if (isMobile()) {
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
      document.body.style.top = '-' + window.scrollY + 'px';
    }

    pushEvent('chat_opened', { trigger: trigger || 'bubble_click' });

    // If contact already submitted (restored from session), show chat view
    if (contactFormSubmitted && messages.length === 0) {
      showChatView();
      startConversation();
    } else if (contactFormSubmitted) {
      showChatView();
      inputEl.focus();
    } else {
      // Show form, focus first field
      var nameField = chatWindow.querySelector('#lbm-cf-name');
      if (nameField) setTimeout(function() { nameField.focus(); }, 100);
    }
  }

  function closeChat() {
    chatOpen = false;
    window.lbmChatOpen = false;
    chatWindow.classList.remove('open');
    bubble.classList.remove('open');

    // Restore body scroll on mobile
    if (isMobile()) {
      var scrollY = document.body.style.top;
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
      document.body.style.top = '';
      window.scrollTo(0, parseInt(scrollY || '0') * -1);
    }
  }

  function startConversation() {
    if (messages.length > 0) return;

    // Send a hidden first message with contact info so the bot knows who they are
    var contactMsg = '[CONTACT: name=' + contactInfo.name + ', email=' + contactInfo.email + ', phone=' + contactInfo.phone + ']';
    messages.push({ role: 'user', content: contactMsg });
    // Don't render this message visually, it's just for the bot

    showTyping();
    sending = true;

    fetch(API_URL + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: messages }),
    })
    .then(function(resp) {
      if (!resp.ok) throw new Error('API error ' + resp.status);
      return resp.json();
    })
    .then(function(data) {
      hideTyping();
      sending = false;

      if (data.reply) {
        messages.push({ role: 'assistant', content: data.reply });
        appendMessage('bot', data.reply);
      }

      if (data.action) {
        handleAction(data.action);
      }

      saveSession();
      inputEl.focus();
    })
    .catch(function(err) {
      hideTyping();
      sending = false;
      console.error('LBM Chat error:', err);
      var firstName = contactInfo.name.split(' ')[0];
      var greeting = "Hi {first}. What kind of business do you run? I work with one company per industry, so let's see if yours is still open.".replace('{first}', firstName);
      messages.push({ role: 'assistant', content: greeting });
      appendMessage('bot', greeting);
      saveSession();
    });
  }

  function sendMessage() {
    var text = inputEl.value.trim();
    if (!text || sending) return;

    inputEl.value = '';
    sendBtn.disabled = true;

    // Add user message
    messages.push({ role: 'user', content: text });
    appendMessage('user', text);
    saveSession();
    pushEvent('chat_message_sent');

    // Show typing indicator
    showTyping();
    sending = true;

    // Send to API
    fetch(API_URL + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: messages }),
    })
    .then(function(resp) {
      if (!resp.ok) throw new Error('API error ' + resp.status);
      return resp.json();
    })
    .then(function(data) {
      hideTyping();
      sending = false;

      if (data.reply) {
        messages.push({ role: 'assistant', content: data.reply });
        appendMessage('bot', data.reply);
      }

      // Handle special actions
      if (data.action) {
        handleAction(data.action);
      }

      saveSession();
      inputEl.focus();
      sendBtn.disabled = !inputEl.value.trim();
    })
    .catch(function(err) {
      hideTyping();
      sending = false;
      console.error('LBM Chat error:', err);
      var errMsg = "I'm having a connection issue. You can reach Tyler directly at tyler@logicbasedmarketing.com or book here: https://koalendar.com/e/giveaway-call";
      messages.push({ role: 'assistant', content: errMsg });
      appendMessage('bot', errMsg);
      saveSession();
      sendBtn.disabled = !inputEl.value.trim();
    });
  }

  function handleAction(action) {
    if (action.type === 'show_slots' && action.data && action.data.slots) {
      pushEvent('chat_booking_initiated');
      renderSlots(action.data.slots);
    } else if (action.type === 'booking_confirmed' && action.data) {
      pushEvent('chat_booking_confirmed');
      renderBookingCard(action.data);
    }
  }

  // -- RENDERING --

  function appendMessage(type, text) {
    var div = document.createElement('div');
    div.className = 'lbm-msg ' + type;

    // Convert URLs in text to links
    var escaped = escapeHtml(text);
    escaped = escaped.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;">$1</a>');
    // Convert newlines to <br>
    escaped = escaped.replace(/\n/g, '<br>');
    div.innerHTML = escaped;

    messagesEl.appendChild(div);
    scrollToBottom();
  }

  function renderSlots(slots) {
    var container = document.createElement('div');
    container.className = 'lbm-slots-container';

    var label = document.createElement('div');
    label.className = 'lbm-slots-label';
    label.textContent = 'Available times';
    container.appendChild(label);

    var slotsDiv = document.createElement('div');
    slotsDiv.className = 'lbm-slots';

    slots.forEach(function(slot) {
      var btn = document.createElement('button');
      btn.className = 'lbm-slot';
      btn.textContent = slot.display;
      btn.addEventListener('click', function() {
        // Deselect others
        slotsDiv.querySelectorAll('.lbm-slot').forEach(function(s) { s.classList.remove('selected'); });
        btn.classList.add('selected');

        // Send the selection as a user message
        var msg = "I'd like " + slot.display;
        inputEl.value = msg;
        sendMessage();
      });
      slotsDiv.appendChild(btn);
    });

    container.appendChild(slotsDiv);
    messagesEl.appendChild(container);
    scrollToBottom();
  }

  function renderBookingCard(data) {
    var card = document.createElement('div');
    card.className = 'lbm-booking-card';
    var html = '<div class="lbm-bc-check">\u2705</div>';
    html += '<div class="lbm-bc-title">You\'re booked!</div>';
    html += '<div class="lbm-bc-row"><span>When:</span> ' + escapeHtml(data.start) + '</div>';
    html += '<div class="lbm-bc-row"><span>What:</span> ' + escapeHtml(data.summary) + '</div>';
    if (data.meetLink) {
      html += '<a class="lbm-bc-link" href="' + escapeHtml(data.meetLink) + '" target="_blank" rel="noopener">\uD83D\uDCF9 Google Meet Link</a>';
    }
    html += '<div class="lbm-bc-row" style="margin-top:8px;font-size:11px;color:#6b6b6b;">A calendar invite has been sent to your email.</div>';
    card.innerHTML = html;
    messagesEl.appendChild(card);
    scrollToBottom();
  }

  function showTyping() {
    if (typingEl) return;
    typingEl = document.createElement('div');
    typingEl.className = 'lbm-typing';
    typingEl.innerHTML = '<span></span><span></span><span></span>';
    messagesEl.appendChild(typingEl);
    scrollToBottom();
  }

  function hideTyping() {
    if (typingEl && typingEl.parentNode) {
      typingEl.parentNode.removeChild(typingEl);
    }
    typingEl = null;
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // -- PROACTIVE TRIGGER --

  function setupProactiveTrigger() {
    var triggered = false;

    function canShowProactive() {
      if (triggered || chatOpen || proactiveDismissed) return false;
      // Don't show if email popup is currently visible
      if (window.lbm && window.lbm.popupVisible) return false;
      // Don't show if user clicked the popup CTA (they went to calculator)
      if (window.lbm && window.lbm.popupCTAClicked) return false;
      // Don't show within buffer period after popup was dismissed
      if (window.lbm && window.lbm.popupDismissedAt) {
        var elapsed = Date.now() - window.lbm.popupDismissedAt;
        if (elapsed < POPUP_BUFFER_MS) return false;
      }
      return true;
    }

    function trigger() {
      if (!canShowProactive()) {
        // If blocked by popup buffer, retry in 5s
        if (window.lbm && window.lbm.popupVisible) {
          setTimeout(trigger, 5000);
          return;
        }
        if (window.lbm && window.lbm.popupDismissedAt) {
          var remaining = POPUP_BUFFER_MS - (Date.now() - window.lbm.popupDismissedAt);
          if (remaining > 0) {
            setTimeout(trigger, remaining + 500);
            return;
          }
        }
        return;
      }
      triggered = true;
      window.lbm.chatProactiveVisible = true;
      showProactive();
    }

    // Delay trigger
    setTimeout(trigger, PROACTIVE_DELAY);

    // Scroll trigger
    window.addEventListener('scroll', function() {
      var scrollPct = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight;
      if (scrollPct >= PROACTIVE_SCROLL) trigger();
    });
  }

  function showProactive() {
    if (proactiveShown) return;
    proactiveShown = true;
    proactiveEl.classList.add('visible');
  }

  function hideProactive() {
    proactiveEl.classList.remove('visible');
    if (window.lbm) window.lbm.chatProactiveVisible = false;
  }

  function dismissProactive() {
    hideProactive();
    proactiveDismissed = true;
    // Set cookie for 24 hours
    var expires = new Date(Date.now() + 86400000).toUTCString();
    document.cookie = DISMISS_COOKIE + '=1;expires=' + expires + ';path=/;SameSite=Lax';
  }

  function isDismissed() {
    return document.cookie.indexOf(DISMISS_COOKIE + '=1') !== -1;
  }

  // -- SESSION PERSISTENCE --

  function saveSession() {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(messages));
      if (contactInfo) {
        sessionStorage.setItem(CONTACT_KEY, JSON.stringify(contactInfo));
      }
    } catch (e) { /* quota exceeded */ }
  }

  function saveContact() {
    try {
      if (contactInfo) {
        sessionStorage.setItem(CONTACT_KEY, JSON.stringify(contactInfo));
        // Set persistent known-contact cookie for abandon tracking (90-day expiry)
        if (contactInfo.email) {
          var expires = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toUTCString();
          document.cookie = 'lbm_known_email=' + encodeURIComponent(contactInfo.email) +
            ';expires=' + expires + ';path=/;SameSite=Lax;Secure';
        }
      }
    } catch (e) { /* quota exceeded */ }
  }

  function restoreSession() {
    try {
      var stored = sessionStorage.getItem(SESSION_KEY);
      if (stored) {
        messages = JSON.parse(stored);
      }
      var storedContact = sessionStorage.getItem(CONTACT_KEY);
      if (storedContact) {
        contactInfo = JSON.parse(storedContact);
        contactFormSubmitted = true;
      }
    } catch (e) {
      messages = [];
    }
  }

  // -- GTM EVENTS --

  function pushEvent(event, params) {
    window.dataLayer = window.dataLayer || [];
    var data = { event: event, page_path: window.location.pathname };
    if (params) {
      for (var k in params) {
        if (params.hasOwnProperty(k)) data[k] = params[k];
      }
    }
    window.dataLayer.push(data);
  }

  // -- HELPERS --

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  // -- BOOT --
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
