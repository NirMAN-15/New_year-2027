/* =====================================================================
   Peaklight 2027 — Main Application Controller
   Minimal visual stage + collapsible side adjustments drawer, smooth
   60fps loop, debounced Wish Studio, and verified QR wish routing
   ===================================================================== */

import { SoundEngine } from './audio.js';
import { FireworksEngine } from './fireworks.js';
import { CharacterGroup } from './characters.js';
import { MountainScene } from './scene.js';
import { renderWishPostCard, renderStandaloneQRCanvas } from './postCard.js';

const WISH_TEMPLATES = {
  lover: [
    'Every star above these peaks reminds me of you. Happy New Year 2027, my love.',
    'Thank you for lighting up my year. May our 2027 shine even brighter together.',
    'As midnight strikes, my wish is still you — today and every year after.',
  ],
  family: [
    'Grateful for every laugh and blessing. Wishing our family peace and joy in 2027!',
    'Home is wherever you are. Happy New Year 2027 with all my love and gratitude.',
    'May 2027 bring our family good health, warm mornings, and bright memories.',
  ],
  friend: [
    'Cheers to wild ideas and nonstop laughs! May 2027 be our best chapter yet.',
    'Glad to step into 2027 with a friend like you. Here is to epic adventures!',
    'Bigger dreams, fewer worries, brighter skies ahead. Happy New Year 2027!',
  ],
  general: [
    'Wishing you peace, good health, and bright new beginnings throughout 2027!',
    'May the year 2027 bring fresh opportunities, warm moments, and lasting joy.',
    'Happy New Year 2027! Here is to hope, growth, and brighter days ahead.',
  ],
};

const SHORT_MOOD = { midnight: 'm', aurora: 'a', rose: 'r', golden: 'g' };
const LONG_MOOD = { m: 'midnight', a: 'aurora', r: 'rose', g: 'golden' };
const SHORT_REL = { lover: 'l', family: 'f', friend: 'r', general: 'g' };
const LONG_REL = { l: 'lover', f: 'family', r: 'friend', g: 'general' };

/* ---------- Smart Base URL Helper (fixes localhost QR phone scan issue!) ---------- */
function isLocalOrFileHost() {
  const { protocol, hostname } = window.location;
  return (
    protocol === 'file:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  );
}

function getDefaultBaseUrl() {
  if (isLocalOrFileHost()) {
    return 'https://vibesolution.tech/';
  }
  const clean = window.location.href.split('#')[0].split('?')[0];
  return clean;
}

function normalizeBaseUrl(raw) {
  let val = String(raw || '').trim();
  if (!val) return getDefaultBaseUrl();
  if (!/^https?:\/\//i.test(val)) val = `https://${val}`;
  val = val.split('#')[0].split('?')[0];
  try {
    const parsed = new URL(val);
    return parsed.toString();
  } catch {
    return getDefaultBaseUrl();
  }
}

/* ---------- Ultra-Compact UTF-8 Safe Wish Link Encoder / Decoder ---------- */
function encodeWish(wish) {
  const payload = {
    r: wish.recipient.trim(),
    s: wish.sender.trim(),
    m: wish.message.trim(),
  };
  if (wish.relation !== 'lover') payload.t = SHORT_REL[wish.relation];
  if (wish.mood !== 'rose') payload.k = SHORT_MOOD[wish.mood];
  if (wish.activity !== 'lantern') payload.a = wish.activity;
  if (wish.outfit !== 'rose') payload.o = wish.outfit;
  if (wish.relation !== 'lover' && wish.groupCount !== 3) payload.c = wish.groupCount;

  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeWishFromLocation() {
  try {
    let token = null;
    const hash = window.location.hash || '';
    if (hash.startsWith('#w=')) {
      token = hash.slice(3);
    } else if (hash.includes('w=')) {
      const m = hash.match(/(?:^|[#&?])w=([^&]+)/);
      if (m) token = m[1];
    }
    if (!token) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('w')) token = params.get('w');
    }
    if (!token) return null;

    let b64 = decodeURIComponent(token).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || typeof data !== 'object') return null;

    return {
      recipient: String(data.r || 'You').slice(0, 32),
      sender: String(data.s || 'Someone special').slice(0, 32),
      message: String(data.m || 'Wishing you a magical New Year 2027!').slice(0, 180),
      relation: LONG_REL[data.t] || 'lover',
      mood: LONG_MOOD[data.k] || 'rose',
      activity: ['stargaze', 'sparkler', 'lantern', 'cheer', 'toast'].includes(data.a) ? data.a : 'lantern',
      outfit: ['rose', 'gold', 'cyan', 'emerald', 'violet'].includes(data.o) ? data.o : 'rose',
      groupCount: Math.max(2, Math.min(4, Number(data.c) || 3)),
    };
  } catch {
    return null;
  }
}

function buildShareUrl(wish, customBase = null) {
  const base = normalizeBaseUrl(customBase || studioState.baseUrl);
  // ?w= survives mobile camera apps, WhatsApp links, and HTTPS redirects reliably
  return `${base}?w=${encodeWish(wish)}`;
}

/* ---------- Core Engines ---------- */
const canvas = document.getElementById('sceneCanvas');
const sound = new SoundEngine();
const fireworks = new FireworksEngine(sound);
const characters = new CharacterGroup(fireworks);
const scene = new MountainScene(canvas, fireworks, characters);

/* ---------- DOM References ---------- */
const body = document.body;
const countdownPill = document.getElementById('countdownPill');
const countdownTime = document.getElementById('countdownTime');
const celebrationBanner = document.getElementById('celebrationBanner');
const bannerCreateBtn = document.getElementById('bannerCreateBtn');
const bannerCloseBtn = document.getElementById('bannerCloseBtn');
const bannerReplayBtn = document.getElementById('bannerReplayBtn');
const moveHint = document.getElementById('moveHint');
const countdownFlash = document.getElementById('countdownFlash');

const homeResetBtn = document.getElementById('homeResetBtn');
const openStudioBtn = document.getElementById('openStudioBtn');
const sideToggleBtn = document.getElementById('sideToggleBtn');
const closeDrawerBtn = document.getElementById('closeDrawerBtn');
const adjustDrawer = document.getElementById('adjustDrawer');
const drawerScrim = document.getElementById('drawerScrim');

const countdownShowBtn = document.getElementById('countdownShowBtn');
const finaleBtn = document.getElementById('finaleBtn');
const soundToggleBtn = document.getElementById('soundToggleBtn');
const zenToggleBtn = document.getElementById('zenToggleBtn');
const exitZenBtn = document.getElementById('exitZenBtn');
const walkToggleBtn = document.getElementById('walkToggleBtn');

const wishViewer = document.getElementById('wishViewer');
const wishViewerClose = document.getElementById('wishViewerClose');
const viewerBadge = document.getElementById('viewerBadge');
const viewerRecipient = document.getElementById('viewerRecipient');
const viewerMessage = document.getElementById('viewerMessage');
const viewerSender = document.getElementById('viewerSender');
const viewerLanternBtn = document.getElementById('viewerLanternBtn');
const viewerFinaleBtn = document.getElementById('viewerFinaleBtn');
const viewerOwnWishBtn = document.getElementById('viewerOwnWishBtn');
const reopenWishBtn = document.getElementById('reopenWishBtn');
const reopenWishIcon = document.getElementById('reopenWishIcon');
const reopenWishLabel = document.getElementById('reopenWishLabel');

const studioDialog = document.getElementById('wishStudioDialog');
const closeStudioBtn = document.getElementById('closeStudioBtn');
const recipientInput = document.getElementById('recipientInput');
const senderInput = document.getElementById('senderInput');
const messageInput = document.getElementById('messageInput');
const charCount = document.getElementById('charCount');
const templateRow = document.getElementById('templateRow');
const studioMoodSelect = document.getElementById('studioMoodSelect');
const studioActivitySelect = document.getElementById('studioActivitySelect');
const groupCountWrap = document.getElementById('groupCountWrap');
const qrBaseUrlInput = document.getElementById('qrBaseUrlInput');
const qrStatusBadge = document.getElementById('qrStatusBadge');
const qrHostHint = document.getElementById('qrHostHint');
const qrWishLink = document.getElementById('qrWishLink');
const qrWishLinkText = document.getElementById('qrWishLinkText');
const postPreviewCanvas = document.getElementById('postPreviewCanvas');
const downloadPostBtn = document.getElementById('downloadPostBtn');
const downloadQrBtn = document.getElementById('downloadQrBtn');
const copyLinkBtn = document.getElementById('copyLinkBtn');
const previewReceiverBtn = document.getElementById('previewReceiverBtn');
const nativeShareBtn = document.getElementById('nativeShareBtn');
const toastEl = document.getElementById('toast');

if (navigator.share) {
  nativeShareBtn.classList.remove('hidden');
}

/* ---------- State ---------- */
const studioState = {
  relation: 'lover',
  recipient: 'My Love',
  sender: 'Always Yours',
  message: WISH_TEMPLATES.lover[0],
  mood: 'rose',
  activity: 'lantern',
  outfit: 'rose',
  format: 'portrait',
  groupCount: 3,
  baseUrl: getDefaultBaseUrl(),
};

let activeSharedWish = null;
let midnightCelebrated = false;
let toastTimer = null;
let previewDebounce = null;
let lastFrameTime = performance.now();

/* ---------- UI Helpers ---------- */
function showToast(text, duration = 2200) {
  clearTimeout(toastTimer);
  toastEl.textContent = text;
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, duration);
}

function setDrawerOpen(open) {
  adjustDrawer.classList.toggle('is-open', open);
  adjustDrawer.setAttribute('aria-hidden', String(!open));
  drawerScrim.hidden = !open;
  sideToggleBtn.setAttribute('aria-expanded', String(open));
}

function setMood(mood) {
  scene.setMood(mood);
  body.dataset.mood = mood;
  document.querySelectorAll('[data-set-mood]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.setMood === mood);
  });
}

function setActivity(activity, releaseNow = true) {
  characters.setActivity(activity, releaseNow);
  document.querySelectorAll('[data-activity]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.activity === activity);
  });
  if (releaseNow && activity === 'lantern') {
    characters.releaseLanternFromGroup(scene.width, scene.height);
  }
}

function setCast(cast, count) {
  characters.setCast(cast, count);
  fireworks.setRelationBias(cast === 'couple' ? 'lover' : cast === 'family' ? 'family' : 'friend');
  document.querySelectorAll('[data-cast]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.cast === cast);
  });
}

function toggleZen(force) {
  const next = typeof force === 'boolean' ? force : !body.classList.contains('zen-mode');
  body.classList.toggle('zen-mode', next);
  zenToggleBtn.setAttribute('aria-pressed', String(next));
  if (next) setDrawerOpen(false);
}

/* ---------- Receiver Wish View ---------- */
function showReceivedWish(wish) {
  activeSharedWish = wish;
  const cast = wish.relation === 'lover' ? 'couple' : wish.relation === 'family' ? 'family' : 'friends';

  setMood(wish.mood);
  setCast(cast, wish.groupCount);
  characters.setOutfit(wish.outfit);
  setActivity(wish.activity, true);

  wishViewer.dataset.relation = wish.relation;
  if (wish.relation === 'lover') {
    viewerBadge.textContent = '♥ Love Wish · 2027';
    reopenWishIcon.textContent = '♥';
  } else if (wish.relation === 'family') {
    viewerBadge.textContent = '⌂ Family Wish · 2027';
    reopenWishIcon.textContent = '⌂';
  } else if (wish.relation === 'general') {
    viewerBadge.textContent = '✦ New Year Wish · 2027';
    reopenWishIcon.textContent = '✦';
  } else {
    viewerBadge.textContent = '★ Friend Wish · 2027';
    reopenWishIcon.textContent = '★';
  }

  viewerRecipient.textContent = wish.recipient;
  viewerMessage.textContent = wish.message;
  viewerSender.textContent = wish.sender;
  reopenWishLabel.textContent = `For ${wish.recipient}`;

  celebrationBanner.hidden = true;
  wishViewer.hidden = false;
  reopenWishBtn.hidden = true;

  fireworks.triggerFinale(wish.relation === 'lover');
  characters.releaseLanternFromGroup(scene.width, scene.height);
}

/* ---------- Wish Studio Controls & Debounced Live Preview ---------- */
function renderTemplateChips() {
  const list = WISH_TEMPLATES[studioState.relation] || WISH_TEMPLATES.lover;
  templateRow.innerHTML = '';
  list.forEach((txt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'template-chip';
    btn.textContent = idx === 0 ? 'Sweet' : idx === 1 ? 'Warm' : 'Poetic';
    btn.title = txt;
    btn.addEventListener('click', () => {
      studioState.message = txt;
      messageInput.value = txt;
      updateCharCount();
      schedulePostPreview(true);
    });
    templateRow.appendChild(btn);
  });
}

function updateCharCount() {
  charCount.textContent = `${messageInput.value.length} / 150`;
}

function updateQrHealthIndicator(url) {
  const isLocal = /localhost|127\.0\.0\.1|file:/i.test(url);
  if (isLocal) {
    qrStatusBadge.textContent = 'Localhost URL';
    qrStatusBadge.classList.add('is-warn');
    qrHostHint.textContent = 'Phones cannot open localhost. Use your live site URL (e.g. https://vibesolution.tech/) or your PC LAN IP.';
    qrHostHint.classList.add('is-warn');
  } else if (url.length > 260) {
    qrStatusBadge.textContent = 'Long message';
    qrStatusBadge.classList.add('is-warn');
    qrHostHint.textContent = 'Shorter text creates larger QR dots that scan faster on phones.';
    qrHostHint.classList.remove('is-warn');
  } else {
    qrStatusBadge.textContent = 'Scan ready ✓';
    qrStatusBadge.classList.remove('is-warn');
    qrHostHint.textContent = isLocalOrFileHost()
      ? 'Pointing to your live domain. Update above if your site uses a different URL.'
      : 'Scanning opens this exact mountain celebration directly.';
    qrHostHint.classList.remove('is-warn');
  }
}

function syncStudioControls() {
  document.querySelectorAll('[data-relation]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.relation === studioState.relation);
  });
  recipientInput.value = studioState.recipient;
  senderInput.value = studioState.sender;
  messageInput.value = studioState.message;
  qrBaseUrlInput.value = studioState.baseUrl;
  updateCharCount();
  studioMoodSelect.value = studioState.mood;
  studioActivitySelect.value = studioState.activity;

  groupCountWrap.style.opacity = studioState.relation === 'lover' ? '0.45' : '1';
  groupCountWrap.style.pointerEvents = studioState.relation === 'lover' ? 'none' : 'auto';

  document.querySelectorAll('[data-outfit]').forEach((dot) => {
    dot.classList.toggle('is-active', dot.dataset.outfit === studioState.outfit);
  });
  document.querySelectorAll('[data-post-format]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.postFormat === studioState.format);
  });
  document.querySelectorAll('[data-group-count]').forEach((btn) => {
    btn.classList.toggle('is-active', Number(btn.dataset.groupCount) === studioState.groupCount);
  });

  renderTemplateChips();
}

function renderPreviewNow() {
  const url = buildShareUrl(studioState);
  updateQrHealthIndicator(url);
  if (qrWishLink) {
    qrWishLink.href = url;
    qrWishLink.title = url;
  }
  if (qrWishLinkText) {
    qrWishLinkText.textContent = url.replace(/^https?:\/\//, '');
  }
  renderWishPostCard(postPreviewCanvas, studioState, url);
}

function schedulePostPreview(immediate = false) {
  clearTimeout(previewDebounce);
  if (immediate) {
    renderPreviewNow();
    return;
  }
  previewDebounce = setTimeout(renderPreviewNow, 110);
}

function applyRelationPreset(relation) {
  studioState.relation = relation;
  studioState.message = WISH_TEMPLATES[relation][0];
  if (relation === 'lover') {
    studioState.recipient = 'My Love';
    studioState.sender = 'Always Yours';
    studioState.mood = 'rose';
    studioState.outfit = 'rose';
    studioState.activity = 'lantern';
  } else if (relation === 'family') {
    studioState.recipient = 'Dearest Family';
    studioState.sender = 'With Love';
    studioState.mood = 'golden';
    studioState.outfit = 'gold';
    studioState.activity = 'sparkler';
    studioState.groupCount = 4;
  } else if (relation === 'general') {
    studioState.recipient = 'Everyone';
    studioState.sender = 'Warm Wishes';
    studioState.mood = 'midnight';
    studioState.outfit = 'emerald';
    studioState.activity = 'lantern';
    studioState.groupCount = 3;
  } else {
    studioState.recipient = 'Bestie';
    studioState.sender = 'Your Crew';
    studioState.mood = 'aurora';
    studioState.outfit = 'cyan';
    studioState.activity = 'cheer';
    studioState.groupCount = 3;
  }
}

function openStudio() {
  setDrawerOpen(false);
  syncStudioControls();
  schedulePostPreview(true);
  if (typeof studioDialog.showModal === 'function') {
    studioDialog.showModal();
  } else {
    studioDialog.setAttribute('open', '');
  }
}

function downloadCanvasPNG(targetCanvas, filename) {
  try {
    targetCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  } catch {
    const a = document.createElement('a');
    a.href = targetCanvas.toDataURL('image/png');
    a.download = filename;
    a.click();
  }
}

function safeSlug(str) {
  return String(str || '2027').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wish';
}

/* ---------- Event Listeners ---------- */
window.addEventListener('resize', () => scene.resize());

function hideMoveHint() {
  if (moveHint) moveHint.classList.add('is-hidden');
}

function flashCountdownDigit(label, color) {
  if (!countdownFlash) return;
  countdownFlash.textContent = label;
  countdownFlash.style.color = color || '#ffd166';
  countdownFlash.hidden = false;
  // Restart CSS animation cleanly
  countdownFlash.style.animation = 'none';
  void countdownFlash.offsetWidth;
  countdownFlash.style.animation = '';
}

let showRunning = false;
function triggerCountdownShow(showBannerAfter = true) {
  if (showRunning) return;
  showRunning = true;
  setDrawerOpen(false);
  celebrationBanner.hidden = true;
  hideMoveHint();
  setActivity('stargaze', false);

  const isLover = characters.cast === 'couple';
  fireworks.startCountdownShow(
    (digit, color) => {
      flashCountdownDigit(digit, color);
      if (sound.enabled) sound.playChime([digit === '1' ? 880 : digit === '2' ? 659.25 : 523.25], 0.12);
    },
    () => {
      if (countdownFlash) countdownFlash.hidden = true;
      setActivity('cheer', false);
      if (sound.enabled) sound.playChime([523.25, 659.25, 783.99, 1046.5], 0.15);
      if (showBannerAfter && !activeSharedWish) {
        setTimeout(() => { celebrationBanner.hidden = false; }, 1900);
      }
      setTimeout(() => { showRunning = false; }, 4500);
    },
    isLover
  );
}

// Canvas interaction: sky launches fireworks, ridge walks characters
canvas.addEventListener('pointerdown', (e) => {
  if (sound.enabled) sound.init();
  const rect = canvas.getBoundingClientRect();
  const normX = (e.clientX - rect.left) / rect.width;
  const normY = (e.clientY - rect.top) / rect.height;

  if (normY > 0.72) {
    hideMoveHint();
    characters.setAutoWalk(false);
    walkToggleBtn.classList.remove('is-active');
    characters.walkTo(normX);
    scene.showWalkRipple(normX);
  } else {
    const isLover = characters.cast === 'couple';
    fireworks.launchAt(normX, normY, {
      type: isLover && Math.random() < 0.5 ? 'heart' : undefined,
      scale: 1.15,
    });
  }
});

// Header & Side Drawer
homeResetBtn.addEventListener('click', () => {
  wishViewer.hidden = true;
  reopenWishBtn.hidden = true;
  celebrationBanner.hidden = true;
  activeSharedWish = null;
  if (window.location.hash || window.location.search) {
    history.replaceState(null, '', window.location.href.split('#')[0].split('?')[0]);
  }
  fireworks.launchAt(0.5, 0.24, { type: 'willow', scale: 1.28 });
});

openStudioBtn.addEventListener('click', openStudio);
sideToggleBtn.addEventListener('click', () => setDrawerOpen(!adjustDrawer.classList.contains('is-open')));
closeDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
drawerScrim.addEventListener('click', () => setDrawerOpen(false));

countdownShowBtn.addEventListener('click', () => {
  triggerCountdownShow(true);
});

finaleBtn.addEventListener('click', () => {
  setDrawerOpen(false);
  fireworks.triggerFinale(characters.cast === 'couple');
  setActivity('cheer', false);
  showToast('Launching Grand Finale ✨', 1800);
});

document.querySelectorAll('[data-set-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setMood(btn.dataset.setMood);
    studioState.mood = btn.dataset.setMood;
  });
});

document.querySelectorAll('[data-set-intensity]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-set-intensity]').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    fireworks.setIntensity(btn.dataset.setIntensity);
  });
});

document.querySelectorAll('[data-sample]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setDrawerOpen(false);
    applyRelationPreset(btn.dataset.sample);
    showReceivedWish({ ...studioState });
  });
});

soundToggleBtn.addEventListener('click', () => {
  const next = !sound.enabled;
  sound.setEnabled(next);
  soundToggleBtn.setAttribute('aria-pressed', String(next));
  soundToggleBtn.textContent = next ? 'Sound: On' : 'Sound: Off';
});

zenToggleBtn.addEventListener('click', () => toggleZen(true));
exitZenBtn.addEventListener('click', () => toggleZen(false));

document.querySelectorAll('[data-activity]').forEach((btn) => {
  btn.addEventListener('click', () => setActivity(btn.dataset.activity, true));
});

walkToggleBtn.addEventListener('click', () => {
  const next = !characters.autoWalk;
  characters.setAutoWalk(next);
  walkToggleBtn.classList.toggle('is-active', next);
});

document.querySelectorAll('[data-cast]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const cast = btn.dataset.cast;
    setCast(cast, 3);
    if (cast === 'couple') {
      fireworks.launchAt(0.5, 0.25, { type: 'heart', scale: 1.25 });
    }
  });
});

// Banner & Wish Receiver Buttons
bannerReplayBtn.addEventListener('click', () => {
  celebrationBanner.hidden = true;
  triggerCountdownShow(true);
});
bannerCreateBtn.addEventListener('click', () => {
  celebrationBanner.hidden = true;
  openStudio();
});
bannerCloseBtn.addEventListener('click', () => { celebrationBanner.hidden = true; });

wishViewerClose.addEventListener('click', () => {
  wishViewer.hidden = true;
  reopenWishBtn.hidden = false;
});
reopenWishBtn.addEventListener('click', () => {
  wishViewer.hidden = false;
  reopenWishBtn.hidden = true;
});
viewerLanternBtn.addEventListener('click', () => {
  characters.releaseLanternFromGroup(scene.width, scene.height);
  setActivity('lantern', false);
  showToast('Wish lantern rising into 2027 ✨', 2000);
});
viewerFinaleBtn.addEventListener('click', () => {
  fireworks.triggerFinale(activeSharedWish?.relation === 'lover');
  setActivity('cheer', false);
});
viewerOwnWishBtn.addEventListener('click', () => {
  wishViewer.hidden = true;
  reopenWishBtn.hidden = true;
  openStudio();
});

// Wish Studio Events
closeStudioBtn.addEventListener('click', () => studioDialog.close());
studioDialog.addEventListener('click', (e) => {
  if (e.target === studioDialog) studioDialog.close();
});

document.querySelectorAll('[data-relation]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyRelationPreset(btn.dataset.relation);
    syncStudioControls();
    schedulePostPreview(true);
  });
});

recipientInput.addEventListener('input', () => { studioState.recipient = recipientInput.value; schedulePostPreview(); });
senderInput.addEventListener('input', () => { studioState.sender = senderInput.value; schedulePostPreview(); });
messageInput.addEventListener('input', () => {
  studioState.message = messageInput.value;
  updateCharCount();
  schedulePostPreview();
});
qrBaseUrlInput.addEventListener('input', () => {
  studioState.baseUrl = qrBaseUrlInput.value;
  schedulePostPreview();
});

studioMoodSelect.addEventListener('change', () => {
  studioState.mood = studioMoodSelect.value;
  setMood(studioState.mood);
  schedulePostPreview(true);
});
studioActivitySelect.addEventListener('change', () => {
  studioState.activity = studioActivitySelect.value;
  schedulePostPreview(true);
});

document.querySelectorAll('[data-outfit]').forEach((dot) => {
  dot.addEventListener('click', () => {
    studioState.outfit = dot.dataset.outfit;
    document.querySelectorAll('[data-outfit]').forEach((d) => d.classList.remove('is-active'));
    dot.classList.add('is-active');
    characters.setOutfit(studioState.outfit);
    schedulePostPreview(true);
  });
});

document.querySelectorAll('[data-post-format]').forEach((btn) => {
  btn.addEventListener('click', () => {
    studioState.format = btn.dataset.postFormat;
    document.querySelectorAll('[data-post-format]').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    schedulePostPreview(true);
  });
});

document.querySelectorAll('[data-group-count]').forEach((btn) => {
  btn.addEventListener('click', () => {
    studioState.groupCount = Number(btn.dataset.groupCount);
    document.querySelectorAll('[data-group-count]').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    schedulePostPreview(true);
  });
});

downloadPostBtn.addEventListener('click', () => {
  renderPreviewNow();
  downloadCanvasPNG(postPreviewCanvas, `new-year-2027-${studioState.relation}-${safeSlug(studioState.recipient)}.png`);
  showToast('Wish post downloaded ✨');
});

downloadQrBtn.addEventListener('click', () => {
  const url = buildShareUrl(studioState);
  const qrCanvas = renderStandaloneQRCanvas(studioState, url);
  const tag = studioState.relation === 'lover' ? 'heart-qr' : 'qr';
  downloadCanvasPNG(qrCanvas, `2027-${tag}-${safeSlug(studioState.recipient)}.png`);
  showToast(studioState.relation === 'lover' ? 'Heart QR downloaded ♥' : 'QR code downloaded');
});

copyLinkBtn.addEventListener('click', async () => {
  const url = buildShareUrl(studioState);
  try {
    await navigator.clipboard.writeText(url);
    showToast('Wish link copied ✨');
  } catch {
    const temp = document.createElement('textarea');
    temp.value = url;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    temp.remove();
    showToast('Wish link copied');
  }
});

previewReceiverBtn.addEventListener('click', () => {
  const token = encodeWish(studioState);
  const sep = window.location.protocol === 'file:' ? '#w=' : '?w=';
  const cleanBase = window.location.href.split('#')[0].split('?')[0];
  history.replaceState(null, '', `${cleanBase}${sep}${token}`);
  studioDialog.close();
  showReceivedWish({ ...studioState });
});

nativeShareBtn.addEventListener('click', async () => {
  const url = buildShareUrl(studioState);
  try {
    await navigator.share({
      title: `Happy New Year 2027 — For ${studioState.recipient}`,
      text: studioState.message,
      url,
    });
  } catch {
    // Share cancelled
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && adjustDrawer.classList.contains('is-open')) {
    setDrawerOpen(false);
    return;
  }
  if (studioDialog.open) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  const key = e.key.toLowerCase();
  if (key === 'arrowleft' || key === 'a') {
    hideMoveHint();
    characters.setAutoWalk(false);
    walkToggleBtn.classList.remove('is-active');
    characters.nudge(-1);
  } else if (key === 'arrowright' || key === 'd') {
    hideMoveHint();
    characters.setAutoWalk(false);
    walkToggleBtn.classList.remove('is-active');
    characters.nudge(1);
  } else if (key === ' ') {
    e.preventDefault();
    fireworks.launchAt(0.18 + Math.random() * 0.64, 0.14 + Math.random() * 0.24, { scale: 1.2 });
  } else if (key === 'c') {
    triggerCountdownShow(true);
  } else if (key === 'l') {
    setActivity('lantern', true);
  } else if (key === 's') {
    setActivity(characters.activity === 'sparkler' ? 'stargaze' : 'sparkler', false);
  } else if (key === 'f') {
    fireworks.triggerFinale(characters.cast === 'couple');
  } else if (key === 'z') {
    toggleZen();
  }
});

/* ---------- Live 2027 Countdown (auto-fires 3 → 2 → 1 → HAPPY NEW YEAR 2027!) ---------- */
const TARGET_2027 = new Date(2027, 0, 1, 0, 0, 0).getTime();
let preMidnightStarted = false;

function updateCountdown() {
  const diff = TARGET_2027 - Date.now();

  // Launch 3 -> 2 -> 1 right before midnight so 00:00:00 bursts "HAPPY NEW YEAR 2027"!
  if (diff <= 4200 && diff > 0 && !preMidnightStarted && !activeSharedWish) {
    preMidnightStarted = true;
    midnightCelebrated = true;
    triggerCountdownShow(true);
  }

  if (diff <= 0) {
    countdownPill.classList.add('is-celebrating');
    countdownTime.textContent = 'HAPPY 2027';
    if (!midnightCelebrated) {
      midnightCelebrated = true;
      triggerCountdownShow(true);
    }
    return;
  }

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  countdownTime.textContent = days > 0
    ? `${days}d ${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

/* ---------- Launch Scene & Deep-Link Check ---------- */
function init() {
  // Tiny contextual move hint for desktop vs mobile touch
  if (moveHint) {
    const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    moveHint.textContent = isTouch
      ? 'Tap sky: firework · Tap ridge: walk'
      : 'Click sky: firework · Click ridge or ← → to walk';
    setTimeout(hideMoveHint, 9500);
  }

  const shared = decodeWishFromLocation();
  if (shared) {
    Object.assign(studioState, shared);
    showReceivedWish(shared);
  } else {
    wishViewer.hidden = true;
    reopenWishBtn.hidden = true;
    celebrationBanner.hidden = true;
    setMood('midnight');
    setCast('friends', 3);
    setActivity('sparkler', false);
    fireworks.launchAt(0.32, 0.24, { type: 'willow', scale: 1.2 });
    fireworks.launchAt(0.68, 0.22, { type: 'chrysanthemum', scale: 1.15 });
  }
  syncStudioControls();
  updateCountdown();
  setInterval(updateCountdown, 1000);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (studioDialog.open) renderPreviewNow();
    });
  }
}

window.addEventListener('hashchange', () => {
  const shared = decodeWishFromLocation();
  if (shared) showReceivedWish(shared);
});

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  scene.update(dt);
  scene.render();
  requestAnimationFrame(loop);
}

init();
requestAnimationFrame(loop);
