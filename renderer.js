import autoAnimate from './node_modules/@formkit/auto-animate/index.mjs';

const DEMO_SOUNDBOARDS = [
  {
    id: 'demo-first',
    name: 'My first soundpad',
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
  },
  {
    id: 'demo-memes',
    name: 'Meme Pack',
    isCustom: true,
    sounds: [
      { id: 'm1', fileName: 'demo_bonk', name: 'Bonk', emoji: '🔨' },
      { id: 'm2', fileName: 'demo_wow', name: 'Anime Wow', emoji: '✨' },
      { id: 'm3', fileName: 'demo_error', name: 'Windows XP Error', emoji: '❌' },
      { id: 'm4', fileName: 'demo_cricket', name: 'Crickets', emoji: '🦗' }
    ]
  }
];

const SVG_BOLT = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
const SVG_PIN_MODE = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
const SVG_STAR_SM = `<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

let state = {
  config: {},
  connection: { state: 'demo', message: 'Демо-режим' },
  soundboards: [],
  bitmaps: {},
  status: { voiceChanger: false, muteMic: false, hearMyself: false },
  search: '',
  recordingTarget: null,
  draftHotkey: 'Alt+X',
  draftStopHotkey: 'Alt+Shift+X',
  draftTheme: 'obsidian',
  draftCardStyle: 'cover'
};

const els = {
  root: document.getElementById('overlay-root'),
  boardSelect: document.getElementById('board-select'),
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
  soundGrid: document.getElementById('sound-grid'),
  emptyState: document.getElementById('empty-state'),
  connDot: document.getElementById('conn-dot'),
  connText: document.getElementById('conn-text'),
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
  toast: document.getElementById('toast')
};

// AutoAnimate controller for buttery spring transitions on filter & pin
const animController = autoAnimate(els.soundGrid, {
  duration: 190,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
});

let sortableInstance = null;
let toastTimer = null;

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 1700);
}

function isDemoMode() {
  return !state.config.apiKey || state.connection.state === 'demo';
}

function getPinnedSet() {
  return new Set(Array.isArray(state.config.pinnedSounds) ? state.config.pinnedSounds : []);
}

function getActiveBoards() {
  if (isDemoMode()) return DEMO_SOUNDBOARDS;
  return state.soundboards;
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
  const pinned = getPinnedSet();

  const orderIndex = new Map();
  savedIds.forEach((id, i) => orderIndex.set(id, i));

  return board.sounds.slice().sort((a, b) => {
    const aKey = a.fileName || a.id;
    const bKey = b.fileName || b.id;

    // Pinned sounds stay on top; within pinned or unpinned respect custom drag order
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

function hashColor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  const hue = Math.abs(h) % 360;
  return `linear-gradient(135deg, hsl(${hue}, 44%, 25%), hsl(${(hue + 28) % 360}, 40%, 15%))`;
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
  const opacity = Number(state.config.opacity || 0.94);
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

function renderConnection() {
  const c = state.connection || { state: 'demo', message: 'Демо-режим' };
  els.connDot.className = `conn-dot ${c.state}`;
  els.connText.textContent = c.message;
  els.demoBanner.classList.toggle('hidden', !isDemoMode());
}

function renderStatus() {
  els.btnVc.classList.toggle('active', Boolean(state.status.voiceChanger));
  els.btnMute.classList.toggle('active-danger', Boolean(state.status.muteMic));
  els.btnHear.classList.toggle('active', Boolean(state.status.hearMyself));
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

function getSoundInitials(name) {
  const clean = (name || '?').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

async function togglePinSound(sound) {
  const key = sound.fileName || sound.id;
  const list = Array.isArray(state.config.pinnedSounds) ? [...state.config.pinnedSounds] : [];
  const idx = list.indexOf(key);
  let pinnedNow = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift(key);
    pinnedNow = true;
  }
  state.config.pinnedSounds = list;
  renderGrid();
  await window.overlayAPI.saveConfig({ pinnedSounds: list });
  showToast(pinnedNow ? `Закреплено в начало: ${sound.name}` : `Откреплено: ${sound.name}`);
}

function formatIndex(idx) {
  return String(idx + 1);
}

function updateKeyBadgesInDOM() {
  const tiles = els.soundGrid.querySelectorAll('.sound-tile');
  tiles.forEach((tile, idx) => {
    let badge = tile.querySelector('.key-badge');
    if (idx < 9) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'key-badge';
        tile.prepend(badge);
      }
      badge.textContent = formatIndex(idx);
    } else if (badge) {
      badge.remove();
    }
  });
}

function initSortable() {
  if (sortableInstance) {
    sortableInstance.option('disabled', Boolean(state.search.trim()));
    return;
  }
  if (typeof window.Sortable === 'undefined') return;

  sortableInstance = window.Sortable.create(els.soundGrid, {
    animation: 180,
    delay: 90,
    delayOnTouchOnly: false,
    ghostClass: 'tile-ghost',
    chosenClass: 'tile-chosen',
    onStart: () => {
      if (animController && animController.disable) animController.disable();
    },
    onEnd: async () => {
      if (animController && animController.enable) animController.enable();
      const board = getCurrentBoard();
      if (!board) return;
      const newOrder = Array.from(els.soundGrid.querySelectorAll('.sound-tile')).map(
        (el) => el.dataset.file
      );
      const customOrder = { ...(state.config.customOrder || {}), [board.id]: newOrder };
      state.config.customOrder = customOrder;
      updateKeyBadgesInDOM();
      await window.overlayAPI.saveConfig({ customOrder });
      showToast('Порядок звуков сохранён');
    }
  });
}

function renderGrid() {
  const sounds = getVisibleSounds();
  const pinned = getPinnedSet();
  els.soundGrid.innerHTML = '';

  if (!sounds.length) {
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');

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
      badge.textContent = formatIndex(idx);
      tile.appendChild(badge);
    }

    if (isPinned) {
      const pinEl = document.createElement('span');
      pinEl.className = 'pin-badge';
      tile.appendChild(pinEl);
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
        iconWrap.textContent = getSoundInitials(sound.name);
      };
      iconWrap.appendChild(img);
    } else if (sound.emoji) {
      iconWrap.textContent = sound.emoji;
    } else {
      iconWrap.textContent = getSoundInitials(sound.name);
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

function triggerSound(sound, tileEl) {
  if (tileEl) {
    tileEl.classList.add('playing');
    setTimeout(() => tileEl.classList.remove('playing'), 950);
  }
  if (isDemoMode()) {
    showToast(`Демо: ${sound.name}`);
    return;
  }
  window.overlayAPI.playSound(sound.fileName || sound.id);
}

async function cycleBoard(delta) {
  const boards = getActiveBoards();
  if (boards.length < 2) return;
  const current = getCurrentBoard();
  const idx = boards.findIndex((b) => b.id === (current && current.id));
  const nextIdx = (idx + delta + boards.length) % boards.length;
  const next = boards[nextIdx];
  state.config.selectedSoundboardId = next.id;
  renderBoardSelect();
  renderGrid();
  await window.overlayAPI.saveConfig({ selectedSoundboardId: next.id });
}

// Fluent Reveal 60fps cursor spotlight
let rafId = null;
els.soundGrid.addEventListener('mousemove', (e) => {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    const tiles = els.soundGrid.querySelectorAll('.sound-tile');
    for (const tile of tiles) {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', `${e.clientX - r.left}px`);
      tile.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
  });
});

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
  const modeRadios = document.querySelectorAll('input[name="overlay-mode"]');
  modeRadios.forEach((r) => {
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
  const opPct = Math.round((state.config.opacity || 0.94) * 100);
  els.inputOpacity.value = opPct;
  els.valOpacity.textContent = `${opPct}%`;
  els.inputAutoclose.checked = state.config.autoCloseOnPlay !== false;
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
els.boardSelect.addEventListener('change', async () => {
  const id = els.boardSelect.value;
  state.config.selectedSoundboardId = id;
  renderGrid();
  await window.overlayAPI.saveConfig({ selectedSoundboardId: id });
});

els.searchInput.addEventListener('input', () => {
  state.search = els.searchInput.value;
  els.searchClear.classList.toggle('hidden', !state.search);
  renderGrid();
});

els.searchClear.addEventListener('click', () => {
  state.search = '';
  els.searchInput.value = '';
  els.searchClear.classList.add('hidden');
  renderGrid();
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
  showToast('Обновление саундбордов...');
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

// Live preview on sliders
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
    autoCloseOnPlay: els.inputAutoclose.checked
  };
  const res = await window.overlayAPI.saveConfig(patch);
  state.config = res.config;
  applyAppearance();
  renderBoardSelect();
  renderGrid();
  closeSettings(false);
  if (!res.hotkeyResults.hotkeyOk) {
    showToast('Не удалось назначить клавишу открытия');
  } else {
    showToast('Настройки сохранены');
  }
});

els.btnQuit.addEventListener('click', () => window.overlayAPI.quitApp());

// Global keyboard shortcuts inside overlay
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
      renderGrid();
    } else {
      window.overlayAPI.hideOverlay();
    }
    return;
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    cycleBoard(e.shiftKey ? -1 : 1);
    return;
  }

  if (document.activeElement === els.searchInput) {
    if (e.key === 'Enter') {
      const sounds = getVisibleSounds();
      if (sounds.length) {
        const firstTile = els.soundGrid.querySelector('.sound-tile');
        triggerSound(sounds[0], firstTile);
      }
    }
    return;
  }

  if (e.key >= '1' && e.key <= '9' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const idx = Number(e.key) - 1;
    const sounds = getVisibleSounds();
    if (sounds[idx]) {
      const tiles = els.soundGrid.querySelectorAll('.sound-tile');
      triggerSound(sounds[idx], tiles[idx]);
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
  renderConnection();
  renderBoardSelect();
  renderGrid();
});

window.overlayAPI.onSoundboards((boards) => {
  state.soundboards = boards || [];
  renderBoardSelect();
  renderGrid();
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
  renderGrid();
});

window.overlayAPI.onToast((msg) => showToast(msg));

// Init
(async function init() {
  const data = await window.overlayAPI.getInitData();
  state.config = data.config || {};
  state.connection = data.connection || state.connection;
  state.soundboards = data.soundboards || [];
  state.status = data.status || state.status;

  applyAppearance();
  renderConnection();
  renderStatus();
  renderBoardSelect();
  renderGrid();
})();
