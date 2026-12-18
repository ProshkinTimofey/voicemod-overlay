const DEMO_SOUNDBOARDS = [
  {
    id: 'demo-first',
    name: 'My first soundboard',
    isCustom: true,
    sounds: [
      { id: 'd1', fileName: 'demo_bruh', name: 'Bruh', emoji: '💀' },
      { id: 'd2', fileName: 'demo_vine', name: 'Vine Boom', emoji: '💥' },
      { id: 'd3', fileName: 'demo_victory', name: 'Victory Royale', emoji: '🏆' },
      { id: 'd4', fileName: 'demo_airhorn', name: 'Airhorn', emoji: '📢' },
      { id: 'd5', fileName: 'demo_sus', name: 'Among Us Sus', emoji: '👀' },
      { id: 'd6', fileName: 'demo_sad', name: 'Sad Violin', emoji: '🎻' },
      { id: 'd7', fileName: 'demo_gg', name: 'GG WP', emoji: '🎮' },
      { id: 'd8', fileName: 'demo_laugh', name: 'Meme Laugh', emoji: '😂' }
    ]
  }
];

const DEMO_VOICES = [
  { id: 'nofx', name: 'Clean', imageURL: '', favorited: false },
  { id: 'demo_magic', name: 'Magic Chords', imageURL: '', favorited: true },
  { id: 'demo_deep', name: 'Deep', imageURL: '', favorited: true },
  { id: 'demo_robot', name: 'Robot', imageURL: '', favorited: false },
  { id: 'demo_cave', name: 'Cave', imageURL: '', favorited: false }
];

const SVG_BOLT = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
const SVG_PIN_MODE = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;

let state = {
  config: {},
  connection: { state: 'demo', message: 'Демо-режим' },
  soundboards: [],
  voices: [],
  bitmaps: {},
  status: { voiceChanger: false, muteMic: false, hearMyself: false, currentVoice: 'nofx' },
  activeTab: 'sounds', // 'sounds' | 'voices'
  voiceFilter: 'all',  // 'all' | 'favorites' | 'pinned'
  search: '',
  recordingTarget: null,
  draftHotkey: 'Alt+X',
  draftStopHotkey: 'Alt+Shift+X',
  draftTheme: 'obsidian',
  draftCardStyle: 'cover'
};

const els = {
  root: document.getElementById('overlay-root'),
  tabSounds: document.getElementById('tab-sounds'),
  tabVoices: document.getElementById('tab-voices'),
  boardSelectorWrap: document.getElementById('board-selector-wrap'),
  boardSelect: document.getElementById('board-select'),
  voiceFilters: document.getElementById('voice-filters'),
  searchInput: document.getElementById('search-input'),
  searchClear: document.getElementById('search-clear'),
  modeToggle: document.getElementById('mode-toggle'),
  modeIcon: document.getElementById('mode-icon'),
  modeLabel: document.getElementById('mode-label'),
  btnRefresh: document.getElementById('btn-refresh'),
  btnSettings: document.getElementById('btn-settings'),
  btnHide: document.getElementById('btn-hide'),
  demoBanner: document.getElementById('demo-banner'),
  btnOpenConnect: document.getElementById('btn-open-connect'),
  pinnedVoicesBar: document.getElementById('pinned-voices-bar'),
  soundGrid: document.getElementById('sound-grid'),
  voiceGrid: document.getElementById('voice-grid'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptySub: document.getElementById('empty-sub'),
  connDot: document.getElementById('conn-dot'),
  connText: document.getElementById('conn-text'),
  activeVoicePill: document.getElementById('active-voice-pill'),
  activeVoiceImg: document.getElementById('active-voice-img'),
  activeVoiceName: document.getElementById('active-voice-name'),
  btnStopAll: document.getElementById('btn-stop-all'),
  btnVc: document.getElementById('btn-vc'),
  btnMute: document.getElementById('btn-mute'),
  btnHear: document.getElementById('btn-hear'),
  hintHotkey: document.getElementById('hint-hotkey'),
  settingsModal: document.getElementById('settings-modal'),
  btnCloseSettings: document.getElementById('btn-close-settings'),
  btnCancelSettings: document.getElementById('btn-cancel-settings'),
  btnSaveSettings: document.getElementById('btn-save-settings'),
  btnQuit: document.getElementById('btn-quit'),
  inputApiKey: document.getElementById('input-api-key'),
  btnToggleKey: document.getElementById('btn-toggle-key'),
  btnGetKey: document.getElementById('btn-get-key'),
  btnRecordHotkey: document.getElementById('btn-record-hotkey'),
  btnRecordStopHotkey: document.getElementById('btn-record-stop-hotkey'),
  inputColumns: document.getElementById('input-columns'),
  valColumns: document.getElementById('val-columns'),
  inputOpacity: document.getElementById('input-opacity'),
  valOpacity: document.getElementById('val-opacity'),
  inputAutoclose: document.getElementById('input-autoclose'),
  inputLaunchWithVm: document.getElementById('input-launch-with-vm'),
  inputCloseWithVm: document.getElementById('input-close-with-vm'),
  toast: document.getElementById('toast')
};

let sortableInstance = null;
let toastTimer = null;
const voiceNodeCache = new Map(); // Cache DOM tiles for 260 voices for <1ms filtering

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 1600);
}

function isDemoMode() {
  return !state.config.apiKey || state.connection.state === 'demo';
}

function getPinnedSoundSet() {
  return new Set(Array.isArray(state.config.pinnedSounds) ? state.config.pinnedSounds : []);
}

function getPinnedVoiceSet() {
  return new Set(Array.isArray(state.config.pinnedVoices) ? state.config.pinnedVoices : []);
}

function getActiveBoards() {
  return isDemoMode() ? DEMO_SOUNDBOARDS : state.soundboards;
}

function getActiveVoices() {
  return isDemoMode() ? DEMO_VOICES : state.voices;
}

function getCurrentBoard() {
  const boards = getActiveBoards();
  if (!boards.length) return null;
  const found = boards.find((b) => b.id === state.config.selectedSoundboardId);
  return found || boards[0];
}

function getOrderedSounds(board) {
  if (!board) return [];
  const customMap = state.config.customOrder || {};
  const savedIds = Array.isArray(customMap[board.id]) ? customMap[board.id] : [];
  const pinned = getPinnedSoundSet();

  const orderIndex = new Map();
  savedIds.forEach((id, i) => orderIndex.set(id, i));

  return board.sounds.slice().sort((a, b) => {
    const aKey = a.fileName || a.id;
    const bKey = b.fileName || b.id;
    const aPin = pinned.has(aKey) ? 0 : 1;
    const bPin = pinned.has(bKey) ? 0 : 1;
    if (aPin !== bPin) return aPin - bPin;
    const aOrd = orderIndex.has(aKey) ? orderIndex.get(aKey) : 99999;
    const bOrd = orderIndex.has(bKey) ? orderIndex.get(bKey) : 99999;
    return aOrd - bOrd;
  });
}

function getVisibleSounds() {
  const board = getCurrentBoard();
  if (!board) return [];
  const ordered = getOrderedSounds(board);
  const q = state.search.trim().toLowerCase();
  if (!q) return ordered;
  return ordered.filter((s) => (s.name || '').toLowerCase().includes(q));
}

function getVisibleVoices() {
  const all = getActiveVoices();
  const pinned = getPinnedVoiceSet();
  const q = state.search.trim().toLowerCase();

  return all.filter((v) => {
    if (state.voiceFilter === 'favorites' && !v.favorited) return false;
    if (state.voiceFilter === 'pinned' && !pinned.has(v.id)) return false;
    if (q && !(v.name || '').toLowerCase().includes(q)) return false;
    return true;
  });
}

function getInitials(name) {
  const clean = (name || '?').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function hashColor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  const hue = Math.abs(h) % 360;
  return `hsl(${hue}, 32%, 22%)`;
}

function applyThemeAndStyle(theme, cardStyle) {
  const t = theme || 'obsidian';
  const cs = cardStyle || 'cover';
  els.root.classList.remove('theme-obsidian', 'theme-amoled', 'theme-cyber', 'theme-frost');
  els.root.classList.add(`theme-${t}`);
  els.root.classList.remove('card-style-cover', 'card-style-classic');
  els.root.classList.add(`card-style-${cs}`);
}

function applyAppearance() {
  const opacity = Number(state.config.opacity || 0.95);
  const cols = Number(state.config.columns || 4);
  document.documentElement.style.setProperty('--bg-alpha', opacity);
  document.documentElement.style.setProperty('--cols', cols);
  applyThemeAndStyle(state.config.theme || 'obsidian', state.config.cardStyle || 'cover');

  const isHud = state.config.mode === 'hud';
  els.root.classList.toggle('mode-hud', isHud);
  els.modeToggle.classList.toggle('hud', isHud);
  els.modeIcon.innerHTML = isHud ? SVG_PIN_MODE : SVG_BOLT;
  els.modeLabel.textContent = isHud ? 'HUD' : 'Fortnite';
  els.hintHotkey.textContent = state.config.hotkey || 'Alt+X';
  els.demoBanner.classList.toggle('hidden', !isDemoMode());
}

function renderActiveVoiceFooter() {
  const c = state.connection || { state: 'demo', message: 'Демо-режим' };
  els.connDot.className = `conn-dot ${c.state}`;
  els.connDot.title = c.message;

  const currId = state.status.currentVoice || 'nofx';
  const isClean = !currId || currId === 'nofx' || !state.status.voiceChanger;

  if (c.state !== 'connected' && !isDemoMode()) {
    els.activeVoicePill.classList.add('hidden');
    els.connText.classList.remove('hidden');
    els.connText.textContent = c.message;
    return;
  }

  if (isClean) {
    els.activeVoicePill.classList.add('hidden');
    els.connText.classList.remove('hidden');
    els.connText.textContent = 'Чистый голос';
    return;
  }

  const voice = getActiveVoices().find((v) => v.id === currId);
  els.connText.classList.add('hidden');
  els.activeVoicePill.classList.remove('hidden');
  els.activeVoiceName.textContent = voice ? voice.name : 'Активный голос';
  if (voice && voice.imageURL) {
    els.activeVoiceImg.src = voice.imageURL;
    els.activeVoiceImg.classList.remove('hidden');
  } else {
    els.activeVoiceImg.classList.add('hidden');
  }
}

function renderStatus() {
  els.btnVc.classList.toggle('active', Boolean(state.status.voiceChanger));
  els.btnMute.classList.toggle('active-danger', Boolean(state.status.muteMic));
  els.btnHear.classList.toggle('active', Boolean(state.status.hearMyself));
  renderActiveVoiceFooter();
  syncActiveVoiceStates();
}

function syncActiveVoiceStates() {
  const currId = state.status.currentVoice || 'nofx';
  // Update cached voice tiles
  voiceNodeCache.forEach((node, id) => {
    node.classList.toggle('is-active', id === currId);
  });
  // Update pinned voices bar
  els.pinnedVoicesBar.querySelectorAll('.voice-chip-circle').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.voiceId === currId);
  });
}

function renderBoardSelect() {
  const boards = getActiveBoards();
  const current = getCurrentBoard();
  els.boardSelect.innerHTML = '';

  if (!boards.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = state.connection.state === 'connected' ? 'Нет саундбордов' : 'Ожидание Voicemod...';
    els.boardSelect.appendChild(opt);
    return;
  }

  for (const b of boards) {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = `${b.name} (${b.sounds.length})`;
    if (current && b.id === current.id) opt.selected = true;
    els.boardSelect.appendChild(opt);
  }
}

// Pinned Voices Strip (Circles above square Soundboard)
function renderPinnedVoicesBar() {
  if (state.activeTab !== 'sounds') {
    els.pinnedVoicesBar.classList.add('hidden');
    return;
  }

  const pinnedIds = Array.isArray(state.config.pinnedVoices) ? state.config.pinnedVoices : [];
  if (!pinnedIds.length) {
    els.pinnedVoicesBar.classList.add('hidden');
    return;
  }

  const allVoices = getActiveVoices();
  const voiceMap = new Map(allVoices.map((v) => [v.id, v]));
  const items = pinnedIds.map((id) => voiceMap.get(id)).filter(Boolean);

  if (!items.length) {
    els.pinnedVoicesBar.classList.add('hidden');
    return;
  }

  const currId = state.status.currentVoice || 'nofx';
  els.pinnedVoicesBar.innerHTML = '';
  const frag = document.createDocumentFragment();

  for (const v of items) {
    const btn = document.createElement('button');
    btn.className = v.id === currId ? 'voice-chip-circle is-active' : 'voice-chip-circle';
    btn.dataset.voiceId = v.id;
    btn.title = `${v.name} (Клик — включить/сбросить, ПКМ — открепить)`;

    const av = document.createElement('div');
    av.className = 'voice-chip-avatar';
    av.style.background = hashColor(v.name);
    if (v.imageURL) {
      const img = document.createElement('img');
      img.src = v.imageURL;
      img.alt = v.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      av.appendChild(img);
    } else {
      av.textContent = getInitials(v.name);
    }

    const lbl = document.createElement('span');
    lbl.className = 'voice-chip-label';
    lbl.textContent = v.name;

    btn.appendChild(av);
    btn.appendChild(lbl);

    btn.addEventListener('click', () => triggerVoice(v));
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      togglePinVoice(v);
    });
    frag.appendChild(btn);
  }

  els.pinnedVoicesBar.appendChild(frag);
  els.pinnedVoicesBar.classList.remove('hidden');
}

async function togglePinSound(sound) {
  const key = sound.fileName || sound.id;
  const list = Array.isArray(state.config.pinnedSounds) ? [...state.config.pinnedSounds] : [];
  const idx = list.indexOf(key);
  let pinnedNow = false;
  if (idx >= 0) list.splice(idx, 1);
  else {
    list.unshift(key);
    pinnedNow = true;
  }
  state.config.pinnedSounds = list;
  renderSoundsGrid();
  await window.overlayAPI.saveConfig({ pinnedSounds: list });
  showToast(pinnedNow ? `Закреплено: ${sound.name}` : `Откреплено: ${sound.name}`);
}

async function togglePinVoice(voice) {
  const list = Array.isArray(state.config.pinnedVoices) ? [...state.config.pinnedVoices] : [];
  const idx = list.indexOf(voice.id);
  let pinnedNow = false;
  if (idx >= 0) list.splice(idx, 1);
  else {
    list.push(voice.id);
    pinnedNow = true;
  }
  state.config.pinnedVoices = list;

  // Update cached node pin dot
  const cached = voiceNodeCache.get(voice.id);
  if (cached) {
    let dot = cached.querySelector('.voice-pin-dot');
    if (pinnedNow && !dot) {
      dot = document.createElement('span');
      dot.className = 'voice-pin-dot';
      cached.appendChild(dot);
    } else if (!pinnedNow && dot) {
      dot.remove();
    }
  }

  renderPinnedVoicesBar();
  if (state.activeTab === 'voices' && state.voiceFilter === 'pinned') {
    applyVoiceFilterAndBadges();
  }
  await window.overlayAPI.saveConfig({ pinnedVoices: list });
  showToast(pinnedNow ? `Голос закреплён на главный экран: ${voice.name}` : `Голос откреплён: ${voice.name}`);
}

function updateSoundKeyBadgesInDOM() {
  const tiles = els.soundGrid.querySelectorAll('.sound-tile');
  tiles.forEach((tile, idx) => {
    let badge = tile.querySelector('.key-badge');
    if (idx < 9) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'key-badge';
        tile.prepend(badge);
      }
      badge.textContent = String(idx + 1);
    } else if (badge) {
      badge.remove();
    }
  });
}

function initSortable() {
  if (sortableInstance) {
    sortableInstance.option('disabled', Boolean(state.search.trim()) || state.activeTab !== 'sounds');
    return;
  }
  if (typeof window.Sortable === 'undefined') return;

  sortableInstance = window.Sortable.create(els.soundGrid, {
    animation: 140,
    delay: 90,
    delayOnTouchOnly: false,
    ghostClass: 'tile-ghost',
    chosenClass: 'tile-chosen',
    onEnd: async () => {
      const board = getCurrentBoard();
      if (!board) return;
      const newOrder = Array.from(els.soundGrid.querySelectorAll('.sound-tile')).map((el) => el.dataset.file);
      const customOrder = { ...(state.config.customOrder || {}), [board.id]: newOrder };
      state.config.customOrder = customOrder;
      updateSoundKeyBadgesInDOM();
      await window.overlayAPI.saveConfig({ customOrder });
      showToast('Порядок звуков сохранён');
    }
  });
}

function renderSoundsGrid() {
  const sounds = getVisibleSounds();
  const pinned = getPinnedSoundSet();
  els.soundGrid.innerHTML = '';

  if (state.activeTab === 'sounds') {
    els.emptyState.classList.toggle('hidden', sounds.length > 0);
    if (!sounds.length) {
      els.emptyTitle.textContent = 'Звуки не найдены';
      els.emptySub.textContent = 'Попробуйте другой саундборд (Tab) или очистите поиск';
    }
  }

  const frag = document.createDocumentFragment();
  sounds.forEach((sound, idx) => {
    const key = sound.fileName || sound.id;
    const isPinned = pinned.has(key);
    const imgSrc = sound.imageURL || state.bitmaps[key] || '';

    const tile = document.createElement('button');
    tile.className = isPinned ? 'sound-tile is-pinned' : 'sound-tile';
    tile.dataset.file = key;
    tile.title = `${sound.name} — перетащи для сортировки, ПКМ — закрепить`;

    if (idx < 9) {
      const badge = document.createElement('span');
      badge.className = 'key-badge';
      badge.textContent = String(idx + 1);
      tile.appendChild(badge);
    }

    const eq = document.createElement('span');
    eq.className = 'eq-bars';
    eq.innerHTML = '<span></span><span></span><span></span>';
    tile.appendChild(eq);

    const iconWrap = document.createElement('div');
    iconWrap.className = 'tile-icon';
    iconWrap.style.background = hashColor(sound.name || key);

    if (imgSrc) {
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = sound.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.onerror = () => {
        iconWrap.textContent = getInitials(sound.name);
      };
      iconWrap.appendChild(img);
    } else if (sound.emoji) {
      iconWrap.textContent = sound.emoji;
    } else {
      iconWrap.textContent = getInitials(sound.name);
      if (!isDemoMode() && state.connection.state === 'connected') {
        window.overlayAPI.requestBitmap(key);
      }
    }

    const scrim = document.createElement('div');
    scrim.className = 'tile-scrim';

    const label = document.createElement('div');
    label.className = 'tile-name';
    label.textContent = sound.name;

    tile.appendChild(iconWrap);
    tile.appendChild(scrim);
    tile.appendChild(label);

    tile.addEventListener('click', () => triggerSound(sound, tile));
    tile.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      togglePinSound(sound);
    });
    frag.appendChild(tile);
  });

  els.soundGrid.appendChild(frag);
  initSortable();
}

// Build & cache 260 voice DOM nodes once when voice list updates (0 flicker on search)
function rebuildVoiceCache() {
  voiceNodeCache.clear();
  els.voiceGrid.innerHTML = '';

  const voices = getActiveVoices();
  const pinned = getPinnedVoiceSet();
  const currId = state.status.currentVoice || 'nofx';
  const frag = document.createDocumentFragment();

  for (const v of voices) {
    const tile = document.createElement('button');
    tile.className = v.id === currId ? 'voice-tile is-active' : 'voice-tile';
    tile.dataset.voiceId = v.id;
    tile.title = `${v.name} — ПКМ закрепить на главный экран`;

    if (pinned.has(v.id)) {
      const dot = document.createElement('span');
      dot.className = 'voice-pin-dot';
      tile.appendChild(dot);
    }

    const av = document.createElement('div');
    av.className = 'voice-avatar';
    av.style.background = hashColor(v.name);
    if (v.imageURL) {
      const img = document.createElement('img');
      img.src = v.imageURL;
      img.alt = v.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.onerror = () => {
        av.textContent = getInitials(v.name);
      };
      av.appendChild(img);
    } else {
      av.textContent = getInitials(v.name);
    }

    const label = document.createElement('div');
    label.className = 'voice-name';
    label.textContent = v.name;

    tile.appendChild(av);
    tile.appendChild(label);

    tile.addEventListener('click', () => triggerVoice(v));
    tile.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      togglePinVoice(v);
    });

    voiceNodeCache.set(v.id, tile);
    frag.appendChild(tile);
  }

  els.voiceGrid.appendChild(frag);
  applyVoiceFilterAndBadges();
}

function applyVoiceFilterAndBadges() {
  const visible = getVisibleVoices();
  const visibleSet = new Set(visible.map((v) => v.id));

  let visibleIdx = 0;
  for (const v of getActiveVoices()) {
    const node = voiceNodeCache.get(v.id);
    if (!node) continue;
    const isVis = visibleSet.has(v.id);
    node.classList.toggle('hidden', !isVis);

    let badge = node.querySelector('.key-badge');
    if (isVis && visibleIdx < 9) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'key-badge';
        node.prepend(badge);
      }
      badge.textContent = String(visibleIdx + 1);
      visibleIdx += 1;
    } else if (badge) {
      badge.remove();
    }
  }

  if (state.activeTab === 'voices') {
    els.emptyState.classList.toggle('hidden', visible.length > 0);
    if (!visible.length) {
      els.emptyTitle.textContent = 'Голоса не найдены';
      els.emptySub.textContent =
        state.voiceFilter === 'pinned'
          ? 'Нажмите ПКМ по любому голосу, чтобы закрепить его'
          : 'Попробуйте другой фильтр (Tab) или очистите поиск';
    }
  }
}

function setActiveTab(tab) {
  state.activeTab = tab;
  const isSounds = tab === 'sounds';
  els.tabSounds.classList.toggle('active', isSounds);
  els.tabVoices.classList.toggle('active', !isSounds);
  els.boardSelectorWrap.classList.toggle('hidden', !isSounds);
  els.voiceFilters.classList.toggle('hidden', isSounds);
  els.soundGrid.classList.toggle('hidden', !isSounds);
  els.voiceGrid.classList.toggle('hidden', isSounds);
  els.searchInput.placeholder = isSounds ? 'Поиск звуков...' : 'Поиск голосов...';

  renderPinnedVoicesBar();
  if (isSounds) {
    renderSoundsGrid();
  } else {
    applyVoiceFilterAndBadges();
  }
}

function triggerSound(sound, tileEl) {
  if (tileEl) {
    tileEl.classList.add('playing');
    setTimeout(() => tileEl.classList.remove('playing'), 900);
  }
  if (isDemoMode()) {
    showToast(`Демо: ${sound.name}`);
    return;
  }
  window.overlayAPI.playSound(sound.fileName || sound.id);
}

function triggerVoice(voice) {
  const currId = state.status.currentVoice || 'nofx';
  // Clicking already-active voice toggles back to Clean (nofx)
  const targetId = voice.id === currId && voice.id !== 'nofx' ? 'nofx' : voice.id;
  if (isDemoMode()) {
    state.status.currentVoice = targetId;
    state.status.voiceChanger = targetId !== 'nofx';
    renderStatus();
    showToast(targetId === 'nofx' ? 'Чистый голос' : `Голос: ${voice.name}`);
    return;
  }
  window.overlayAPI.selectVoice(targetId);
  showToast(targetId === 'nofx' ? 'Чистый голос' : `Голос: ${voice.name}`);
}

async function cycleContext(delta) {
  if (state.activeTab === 'sounds') {
    const boards = getActiveBoards();
    if (boards.length < 2) return;
    const current = getCurrentBoard();
    const idx = boards.findIndex((b) => b.id === (current && current.id));
    const next = boards[(idx + delta + boards.length) % boards.length];
    state.config.selectedSoundboardId = next.id;
    renderBoardSelect();
    renderSoundsGrid();
    await window.overlayAPI.saveConfig({ selectedSoundboardId: next.id });
  } else {
    const order = ['all', 'favorites', 'pinned'];
    const idx = order.indexOf(state.voiceFilter);
    state.voiceFilter = order[(idx + delta + order.length) % order.length];
    document.querySelectorAll('.vfilter-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.vfilter === state.voiceFilter);
    });
    applyVoiceFilterAndBadges();
  }
}

// Settings modal
function syncSettingsChips() {
  document.querySelectorAll('.seg-btn[data-card-style]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cardStyle === state.draftCardStyle);
  });
  document.querySelectorAll('.theme-chip[data-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === state.draftTheme);
  });
}

function openSettings() {
  els.inputApiKey.value = state.config.apiKey || '';
  document.querySelectorAll('input[name="overlay-mode"]').forEach((r) => {
    r.checked = r.value === (state.config.mode || 'fortnite');
  });
  state.draftHotkey = state.config.hotkey || 'Alt+X';
  state.draftStopHotkey = state.config.stopHotkey || 'Alt+Shift+X';
  state.draftTheme = state.config.theme || 'obsidian';
  state.draftCardStyle = state.config.cardStyle || 'cover';
  syncSettingsChips();

  els.btnRecordHotkey.textContent = state.draftHotkey;
  els.btnRecordStopHotkey.textContent = state.draftStopHotkey;
  els.inputColumns.value = state.config.columns || 4;
  els.valColumns.textContent = els.inputColumns.value;
  const opPct = Math.round((state.config.opacity || 0.95) * 100);
  els.inputOpacity.value = opPct;
  els.valOpacity.textContent = `${opPct}%`;
  els.inputAutoclose.checked = state.config.autoCloseOnPlay !== false;
  els.inputLaunchWithVm.checked = Boolean(state.config.launchWithVoicemod);
  els.inputCloseWithVm.checked = Boolean(state.config.closeWithVoicemod);
  state.recordingTarget = null;
  els.btnRecordHotkey.classList.remove('recording');
  els.btnRecordStopHotkey.classList.remove('recording');
  els.settingsModal.classList.remove('hidden');
}

function closeSettings(revertPreview = true) {
  state.recordingTarget = null;
  els.settingsModal.classList.add('hidden');
  if (revertPreview) applyAppearance();
}

function keyEventToAccelerator(e) {
  const ignored = ['Control', 'Shift', 'Alt', 'Meta'];
  if (ignored.includes(e.key)) return null;
  const parts = [];
  if (e.ctrlKey) parts.push('CommandOrControl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let key = e.key;
  if (e.code && e.code.startsWith('Key')) key = e.code.slice(3);
  else if (e.code && e.code.startsWith('Digit')) key = e.code.slice(5);
  else if (e.code === 'Space') key = 'Space';
  else if (key === ' ') key = 'Space';
  else if (key.length === 1) key = key.toUpperCase();

  parts.push(key);
  return parts.join('+');
}

// Event Listeners
els.tabSounds.addEventListener('click', () => setActiveTab('sounds'));
els.tabVoices.addEventListener('click', () => setActiveTab('voices'));

document.querySelectorAll('.vfilter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.voiceFilter = btn.dataset.vfilter;
    document.querySelectorAll('.vfilter-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    applyVoiceFilterAndBadges();
  });
});

els.boardSelect.addEventListener('change', async () => {
  const id = els.boardSelect.value;
  state.config.selectedSoundboardId = id;
  renderSoundsGrid();
  await window.overlayAPI.saveConfig({ selectedSoundboardId: id });
});

els.searchInput.addEventListener('input', () => {
  state.search = els.searchInput.value;
  els.searchClear.classList.toggle('hidden', !state.search);
  if (state.activeTab === 'sounds') renderSoundsGrid();
  else applyVoiceFilterAndBadges();
});

els.searchClear.addEventListener('click', () => {
  state.search = '';
  els.searchInput.value = '';
  els.searchClear.classList.add('hidden');
  if (state.activeTab === 'sounds') renderSoundsGrid();
  else applyVoiceFilterAndBadges();
});

els.modeToggle.addEventListener('click', async () => {
  const nextMode = state.config.mode === 'hud' ? 'fortnite' : 'hud';
  const res = await window.overlayAPI.saveConfig({ mode: nextMode });
  state.config = res.config;
  applyAppearance();
  showToast(nextMode === 'hud' ? 'Компактный HUD закреплён' : 'Режим Fortnite: по клавише');
});

els.btnRefresh.addEventListener('click', () => {
  els.btnRefresh.classList.remove('spinning');
  void els.btnRefresh.offsetWidth;
  els.btnRefresh.classList.add('spinning');
  window.overlayAPI.refreshVoicemod();
  showToast('Обновление данных Voicemod...');
});

els.activeVoicePill.addEventListener('click', () => {
  if (isDemoMode()) {
    state.status.currentVoice = 'nofx';
    state.status.voiceChanger = false;
    renderStatus();
  } else {
    window.overlayAPI.selectVoice('nofx');
  }
  showToast('Сброшено на чистый голос');
});

els.btnSettings.addEventListener('click', openSettings);
els.btnOpenConnect.addEventListener('click', openSettings);
els.btnCloseSettings.addEventListener('click', () => closeSettings(true));
els.btnCancelSettings.addEventListener('click', () => closeSettings(true));
els.settingsModal.addEventListener('click', (e) => {
  if (e.target === els.settingsModal) closeSettings(true);
});

document.querySelectorAll('.seg-btn[data-card-style]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.draftCardStyle = btn.dataset.cardStyle;
    syncSettingsChips();
    applyThemeAndStyle(state.draftTheme, state.draftCardStyle);
  });
});

document.querySelectorAll('.theme-chip[data-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.draftTheme = btn.dataset.theme;
    syncSettingsChips();
    applyThemeAndStyle(state.draftTheme, state.draftCardStyle);
  });
});

els.btnHide.addEventListener('click', () => window.overlayAPI.hideOverlay());
els.btnStopAll.addEventListener('click', () => {
  window.overlayAPI.stopAllSounds();
  showToast('Все звуки остановлены');
});
els.btnVc.addEventListener('click', () => window.overlayAPI.toggleVoiceChanger());
els.btnMute.addEventListener('click', () => window.overlayAPI.toggleMuteMic());
els.btnHear.addEventListener('click', () => window.overlayAPI.toggleHearMyself());

els.btnToggleKey.addEventListener('click', () => {
  els.inputApiKey.type = els.inputApiKey.type === 'password' ? 'text' : 'password';
});

els.btnGetKey.addEventListener('click', () => {
  window.overlayAPI.openExternal('https://control-api.voicemod.net/');
});

els.inputColumns.addEventListener('input', () => {
  els.valColumns.textContent = els.inputColumns.value;
  document.documentElement.style.setProperty('--cols', els.inputColumns.value);
});

els.inputOpacity.addEventListener('input', () => {
  els.valOpacity.textContent = `${els.inputOpacity.value}%`;
  document.documentElement.style.setProperty('--bg-alpha', Number(els.inputOpacity.value) / 100);
});

els.btnRecordHotkey.addEventListener('click', () => {
  state.recordingTarget = 'open';
  els.btnRecordHotkey.textContent = 'Нажмите клавишу...';
  els.btnRecordHotkey.classList.add('recording');
  els.btnRecordStopHotkey.classList.remove('recording');
});

els.btnRecordStopHotkey.addEventListener('click', () => {
  state.recordingTarget = 'stop';
  els.btnRecordStopHotkey.textContent = 'Нажмите клавишу...';
  els.btnRecordStopHotkey.classList.add('recording');
  els.btnRecordHotkey.classList.remove('recording');
});

els.btnSaveSettings.addEventListener('click', async () => {
  const modeEl = document.querySelector('input[name="overlay-mode"]:checked');
  const patch = {
    apiKey: els.inputApiKey.value.trim(),
    mode: modeEl ? modeEl.value : 'fortnite',
    theme: state.draftTheme,
    cardStyle: state.draftCardStyle,
    hotkey: state.draftHotkey,
    stopHotkey: state.draftStopHotkey,
    columns: Number(els.inputColumns.value),
    opacity: Number(els.inputOpacity.value) / 100,
    autoCloseOnPlay: els.inputAutoclose.checked,
    launchWithVoicemod: els.inputLaunchWithVm.checked,
    closeWithVoicemod: els.inputCloseWithVm.checked
  };
  const res = await window.overlayAPI.saveConfig(patch);
  state.config = res.config;
  applyAppearance();
  renderBoardSelect();
  renderPinnedVoicesBar();
  renderSoundsGrid();
  rebuildVoiceCache();
  closeSettings(false);
  if (!res.hotkeyResults.hotkeyOk) showToast('Не удалось назначить клавишу открытия');
  else showToast('Настройки сохранены');
});

els.btnQuit.addEventListener('click', () => window.overlayAPI.quitApp());

// Keyboard-first navigation
window.addEventListener('keydown', (e) => {
  if (state.recordingTarget) {
    e.preventDefault();
    if (e.key === 'Escape') {
      state.recordingTarget = null;
      els.btnRecordHotkey.textContent = state.draftHotkey;
      els.btnRecordStopHotkey.textContent = state.draftStopHotkey;
      els.btnRecordHotkey.classList.remove('recording');
      els.btnRecordStopHotkey.classList.remove('recording');
      return;
    }
    const acc = keyEventToAccelerator(e);
    if (!acc) return;
    if (state.recordingTarget === 'open') {
      state.draftHotkey = acc;
      els.btnRecordHotkey.textContent = acc;
      els.btnRecordHotkey.classList.remove('recording');
    } else {
      state.draftStopHotkey = acc;
      els.btnRecordStopHotkey.textContent = acc;
      els.btnRecordStopHotkey.classList.remove('recording');
    }
    state.recordingTarget = null;
    return;
  }

  if (!els.settingsModal.classList.contains('hidden')) {
    if (e.key === 'Escape') closeSettings(true);
    return;
  }

  if (e.key === 'Escape') {
    if (state.search) {
      state.search = '';
      els.searchInput.value = '';
      els.searchClear.classList.add('hidden');
      els.searchInput.blur();
      if (state.activeTab === 'sounds') renderSoundsGrid();
      else applyVoiceFilterAndBadges();
    } else {
      window.overlayAPI.hideOverlay();
    }
    return;
  }

  // Backquote (` / Ё) switches Sounds <-> Voices when not typing
  if (e.code === 'Backquote' && document.activeElement !== els.searchInput && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    setActiveTab(state.activeTab === 'sounds' ? 'voices' : 'sounds');
    return;
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    cycleContext(e.shiftKey ? -1 : 1);
    return;
  }

  if (document.activeElement === els.searchInput) {
    if (e.key === 'Enter') {
      if (state.activeTab === 'sounds') {
        const sounds = getVisibleSounds();
        if (sounds.length) triggerSound(sounds[0], els.soundGrid.querySelector('.sound-tile'));
      } else {
        const voices = getVisibleVoices();
        if (voices.length) triggerVoice(voices[0]);
      }
    }
    return;
  }

  if (e.key >= '1' && e.key <= '9' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const idx = Number(e.key) - 1;
    if (state.activeTab === 'sounds') {
      const sounds = getVisibleSounds();
      if (sounds[idx]) triggerSound(sounds[idx], els.soundGrid.querySelectorAll('.sound-tile')[idx]);
    } else {
      const voices = getVisibleVoices();
      if (voices[idx]) triggerVoice(voices[idx]);
    }
    return;
  }

  if (e.key === '0' || e.key === 'Backspace') {
    window.overlayAPI.stopAllSounds();
    showToast('Все звуки остановлены');
    return;
  }

  if (
    state.config.mode !== 'hud' &&
    e.key.length === 1 &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !/^[0-9]$/.test(e.key)
  ) {
    els.searchInput.focus();
  }
});

// IPC Subscriptions
window.overlayAPI.onConnection((conn) => {
  state.connection = conn;
  els.demoBanner.classList.toggle('hidden', !isDemoMode());
  renderActiveVoiceFooter();
  renderBoardSelect();
  renderPinnedVoicesBar();
  renderSoundsGrid();
  rebuildVoiceCache();
});

window.overlayAPI.onSoundboards((boards) => {
  state.soundboards = boards || [];
  renderBoardSelect();
  renderSoundsGrid();
});

window.overlayAPI.onVoices((voices) => {
  state.voices = voices || [];
  rebuildVoiceCache();
  renderPinnedVoicesBar();
  renderActiveVoiceFooter();
});

window.overlayAPI.onBitmap(({ id, dataUrl }) => {
  state.bitmaps[id] = dataUrl;
  const tile = els.soundGrid.querySelector(`.sound-tile[data-file="${CSS.escape(id)}"]`);
  if (tile) {
    const iconWrap = tile.querySelector('.tile-icon');
    if (iconWrap) {
      iconWrap.innerHTML = '';
      const img = document.createElement('img');
      img.src = dataUrl;
      iconWrap.appendChild(img);
    }
  }
});

window.overlayAPI.onStatus((status) => {
  state.status = status;
  renderStatus();
});

window.overlayAPI.onConfigUpdated((cfg) => {
  state.config = cfg;
  applyAppearance();
});

window.overlayAPI.onOverlayOpened(() => {
  els.root.classList.remove('re-pop');
  void els.root.offsetWidth;
  els.root.classList.add('re-pop');
  state.search = '';
  els.searchInput.value = '';
  els.searchClear.classList.add('hidden');
  if (state.activeTab === 'sounds') renderSoundsGrid();
  else applyVoiceFilterAndBadges();
});

window.overlayAPI.onToast((msg) => showToast(msg));

// Init
(async function init() {
  const data = await window.overlayAPI.getInitData();
  state.config = data.config || {};
  state.connection = data.connection || state.connection;
  state.soundboards = data.soundboards || [];
  state.voices = data.voices || [];
  state.status = data.status || state.status;

  applyAppearance();
  renderStatus();
  renderBoardSelect();
  renderPinnedVoicesBar();
  renderSoundsGrid();
  rebuildVoiceCache();
})();
