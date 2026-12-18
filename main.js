const { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, nativeImage, screen, shell } = require('electron');
const { execFile, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const VoicemodClient = require('./voicemod-client');

// Reduce Chromium RAM & VRAM footprint during games while keeping instant open
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=64');
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService,Translate,AutofillServerCommunication');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-http-cache');

const CONFIG_PATH = path.join(app.getPath('userData'), 'voicemod-overlay-config.json');

const DEFAULT_CONFIG = {
  apiKey: '',
  mode: 'fortnite', // 'fortnite' (popup on hotkey) | 'hud' (always-on pinned overlay)
  hotkey: 'Alt+X',
  stopHotkey: 'Alt+Shift+X',
  autoCloseOnPlay: true,
  launchWithVoicemod: false,
  closeWithVoicemod: false,
  opacity: 0.91,
  theme: 'obsidian', // 'obsidian' | 'amoled' | 'cyber' | 'frost'
  cardStyle: 'cover', // 'cover' | 'classic'
  selectedSoundboardId: '',
  pinnedSounds: [],
  pinnedVoices: [],
  customOrder: {},
  columns: 4,
  hudBounds: { width: 620, height: 420, x: null, y: null },
  fortniteBounds: { width: 720, height: 460 }
};

let config = { ...DEFAULT_CONFIG };
let win = null;
let tray = null;
let vm = null;
let isQuitting = false;
let lastConnection = { state: 'demo', message: 'Демо-режим (введите API-ключ в настройках)' };
let wasEverConnected = false;
let closeCheckTimer = null;

function getStartupVbsPath() {
  const appData = process.env.APPDATA || app.getPath('appData');
  return path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'VoicemodOverlayTrigger.vbs');
}

function getWatcherPs1Path() {
  return path.join(app.getPath('userData'), 'voicemod-watcher.ps1');
}

function stopWatcherProcesses() {
  if (process.platform !== 'win32') return;
  const cmd = "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.CommandLine -like '*voicemod-watcher.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }";
  spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', cmd], {
    windowsHide: true,
    stdio: 'ignore',
    detached: true
  }).unref();
}

function syncVoicemodWatcher(enabled) {
  if (process.platform !== 'win32') return;
  const vbsPath = getStartupVbsPath();
  const ps1Path = getWatcherPs1Path();

  if (!enabled) {
    try {
      if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
    } catch (_) {}
    stopWatcherProcesses();
    return;
  }

  const isPackaged = app.isPackaged;
  const exePath = process.execPath;
  const argList = isPackaged
    ? "'--from-voicemod'"
    : `'${app.getAppPath().replace(/'/g, "''")}', '--from-voicemod'`;
  const exeEsc = exePath.replace(/'/g, "''");

  const ps1Content = `$created = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\\VoicemodOverlayWatcherMutex', [ref]$created)
if (-not $created) { exit 0 }

$wasVmRunning = [bool](Get-Process -Name 'Voicemod*' -ErrorAction SilentlyContinue)

while ($true) {
  Start-Sleep -Seconds 4
  $vmProc = Get-Process -Name 'Voicemod*' -ErrorAction SilentlyContinue
  $isVmRunning = [bool]$vmProc

  if ($isVmRunning -and -not $wasVmRunning) {
    $ovRunning = Get-Process -ErrorAction SilentlyContinue | Where-Object {
      $_.Path -eq '${exeEsc}'
    }
    if (-not $ovRunning) {
      Start-Process -FilePath '${exeEsc}' -ArgumentList @(${argList})
    }
  }
  $wasVmRunning = $isVmRunning
}
`;

  const vbsContent = `Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""${ps1Path}""", 0, False
`;

  try {
    fs.writeFileSync(ps1Path, ps1Content, 'utf8');
    fs.writeFileSync(vbsPath, vbsContent, 'utf8');
    stopWatcherProcesses();
    setTimeout(() => {
      spawn('wscript.exe', [vbsPath], {
        windowsHide: true,
        stdio: 'ignore',
        detached: true
      }).unref();
    }, 600);
  } catch (_) {}
}

function checkVoicemodExitedAndQuit() {
  if (process.platform !== 'win32' || !config.closeWithVoicemod || !wasEverConnected) return;
  execFile('tasklist', ['/FI', 'IMAGENAME eq Voicemod.exe', '/NH'], { windowsHide: true }, (err, stdout) => {
    if (err) return;
    if (!stdout || !stdout.toLowerCase().includes('voicemod.exe')) {
      isQuitting = true;
      app.quit();
    }
  });
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      config = {
        ...DEFAULT_CONFIG,
        ...parsed,
        customOrder: { ...(parsed.customOrder || {}) },
        hudBounds: { ...DEFAULT_CONFIG.hudBounds, ...(parsed.hudBounds || {}) },
        fortniteBounds: { ...DEFAULT_CONFIG.fortniteBounds, ...(parsed.fortniteBounds || {}) }
      };
    }
  } catch (_) {
    config = { ...DEFAULT_CONFIG };
  }
}

function saveConfig() {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
  } catch (_) {}
}

function createTrayIcon() {
  const pngPath = path.join(__dirname, 'build', 'icon.png');
  const img = nativeImage.createFromPath(pngPath);
  return img.resize({ width: 32, height: 32 });
}

function getCenteredBounds(width, height) {
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const area = display.workArea;
  return {
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2)
  };
}

function applyWindowMode(showNow = true) {
  if (!win || win.isDestroyed()) return;

  if (config.mode === 'hud') {
    const b = config.hudBounds || DEFAULT_CONFIG.hudBounds;
    if (typeof b.x === 'number' && typeof b.y === 'number') {
      win.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height });
    } else {
      const centered = getCenteredBounds(b.width, b.height);
      win.setBounds(centered);
    }
    win.setAlwaysOnTop(true, 'screen-saver');
    if (showNow) {
      win.showInactive();
    }
  } else {
    const b = config.fortniteBounds || DEFAULT_CONFIG.fortniteBounds;
    const centered = getCenteredBounds(b.width, b.height);
    win.setBounds(centered);
    win.setAlwaysOnTop(true, 'screen-saver');
    if (showNow) {
      win.show();
      win.focus();
    }
  }
}

function toggleOverlay() {
  if (!win || win.isDestroyed()) return;

  if (win.isVisible()) {
    win.hide();
    return;
  }

  applyWindowMode(false);
  if (config.mode === 'fortnite') {
    win.show();
    win.focus();
  } else {
    win.show();
  }
  win.webContents.send('overlay-opened');
}

function registerHotkeys() {
  globalShortcut.unregisterAll();
  const results = { hotkeyOk: false, stopHotkeyOk: false };

  if (config.hotkey) {
    try {
      results.hotkeyOk = globalShortcut.register(config.hotkey, () => {
        toggleOverlay();
      });
    } catch (_) {
      results.hotkeyOk = false;
    }
  }

  if (config.stopHotkey) {
    try {
      results.stopHotkeyOk = globalShortcut.register(config.stopHotkey, () => {
        if (vm) vm.stopAllSounds();
        if (win && !win.isDestroyed()) {
          win.webContents.send('toast', 'Все звуки остановлены');
        }
      });
    } catch (_) {
      results.stopHotkeyOk = false;
    }
  }

  return results;
}

function createWindow() {
  const initialBounds =
    config.mode === 'hud' && typeof config.hudBounds.x === 'number'
      ? config.hudBounds
      : getCenteredBounds(config.fortniteBounds.width, config.fortniteBounds.height);

  const launchedFromVoicemod = process.argv.includes('--from-voicemod');
  const startVisible = !(launchedFromVoicemod && config.mode === 'fortnite');

  win = new BrowserWindow({
    ...initialBounds,
    show: startVisible,
    minWidth: 380,
    minHeight: 260,
    frame: false,
    transparent: true,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'index.html'));

  let saveBoundsTimer = null;
  const persistBounds = () => {
    if (!win || win.isDestroyed()) return;
    if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (!win || win.isDestroyed()) return;
      const b = win.getBounds();
      if (config.mode === 'hud') {
        config.hudBounds = b;
      } else {
        config.fortniteBounds = { width: b.width, height: b.height };
      }
      saveConfig();
    }, 300);
  };

  win.on('moved', persistBounds);
  win.on('resized', persistBounds);

  win.on('blur', () => {
    // In Fortnite mode, optionally stay open until ESC or sound click so user can click Settings freely
  });

  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('Voicemod Soundboard Overlay');
  updateTrayMenu();
  tray.on('click', () => toggleOverlay());
}

function updateTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: `Показать / Скрыть (${config.hotkey})`,
      click: () => toggleOverlay()
    },
    { type: 'separator' },
    {
      label: 'Режим: Как в Fortnite (по клавише)',
      type: 'radio',
      checked: config.mode === 'fortnite',
      click: () => {
        config.mode = 'fortnite';
        saveConfig();
        if (win && !win.isDestroyed()) {
          win.webContents.send('config-updated', config);
        }
        updateTrayMenu();
      }
    },
    {
      label: 'Режим: Постоянный HUD (закреплён)',
      type: 'radio',
      checked: config.mode === 'hud',
      click: () => {
        config.mode = 'hud';
        saveConfig();
        applyWindowMode(true);
        if (win && !win.isDestroyed()) {
          win.webContents.send('config-updated', config);
        }
        updateTrayMenu();
      }
    },
    { type: 'separator' },
    {
      label: 'Остановить все звуки',
      click: () => vm && vm.stopAllSounds()
    },
    {
      label: 'Переподключить Voicemod',
      click: () => vm && vm.connect(config.apiKey)
    },
    { type: 'separator' },
    {
      label: 'Выход',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

function setupVoicemod() {
  vm = new VoicemodClient();

  vm.on('connection', (payload) => {
    lastConnection = payload;
    if (payload.state === 'connected') {
      wasEverConnected = true;
      if (closeCheckTimer) {
        clearTimeout(closeCheckTimer);
        closeCheckTimer = null;
      }
    } else if ((payload.state === 'error' || payload.state === 'disconnected') && config.closeWithVoicemod && wasEverConnected) {
      if (closeCheckTimer) clearTimeout(closeCheckTimer);
      closeCheckTimer = setTimeout(() => checkVoicemodExitedAndQuit(), 5000);
    }
    if (win && !win.isDestroyed()) {
      win.webContents.send('vm-connection', payload);
    }
  });

  vm.on('soundboards', (boards) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('vm-soundboards', boards);
    }
  });

  vm.on('voices', (voices) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('vm-voices', voices);
    }
  });

  vm.on('bitmap', (data) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('vm-bitmap', data);
    }
  });

  vm.on('status', (status) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('vm-status', status);
    }
  });

  vm.connect(config.apiKey);
}

function setupIPC() {
  ipcMain.handle('get-init-data', () => ({
    config,
    connection: lastConnection,
    soundboards: vm ? vm.soundboards : [],
    voices: vm ? vm.voices : [],
    status: vm ? vm.status : { voiceChanger: false, muteMic: false, hearMyself: false, currentVoice: 'nofx' }
  }));

  ipcMain.handle('save-config', (_e, patch) => {
    const prevKey = config.apiKey;
    const prevMode = config.mode;
    const prevHotkey = config.hotkey;
    const prevStopHotkey = config.stopHotkey;
    const prevLaunchWithVm = config.launchWithVoicemod;

    config = { ...config, ...patch };
    saveConfig();

    let hotkeyResults = { hotkeyOk: true, stopHotkeyOk: true };
    if (config.hotkey !== prevHotkey || config.stopHotkey !== prevStopHotkey) {
      hotkeyResults = registerHotkeys();
    }

    if (config.apiKey !== prevKey && vm) {
      vm.connect(config.apiKey);
    }

    if (config.mode !== prevMode) {
      applyWindowMode(win && win.isVisible());
    }

    if (config.launchWithVoicemod !== prevLaunchWithVm) {
      syncVoicemodWatcher(Boolean(config.launchWithVoicemod));
    }

    updateTrayMenu();
    if (win && !win.isDestroyed()) {
      win.webContents.send('config-updated', config);
    }
    return { config, hotkeyResults };
  });

  ipcMain.on('hide-overlay', () => {
    if (win && !win.isDestroyed()) win.hide();
  });

  ipcMain.on('play-sound', (_e, fileName) => {
    if (vm) vm.playSound(fileName);
    if (config.mode === 'fortnite' && config.autoCloseOnPlay && win && !win.isDestroyed()) {
      setTimeout(() => {
        if (win && !win.isDestroyed()) win.hide();
      }, 140);
    }
  });

  ipcMain.on('stop-all-sounds', () => {
    if (vm) vm.stopAllSounds();
  });

  ipcMain.on('select-voice', (_e, voiceID) => {
    if (vm) vm.selectVoice(voiceID);
    if (config.mode === 'fortnite' && config.autoCloseOnPlay && voiceID !== 'nofx' && win && !win.isDestroyed()) {
      setTimeout(() => {
        if (win && !win.isDestroyed()) win.hide();
      }, 140);
    }
  });

  ipcMain.on('toggle-voice-changer', () => vm && vm.toggleVoiceChanger());
  ipcMain.on('toggle-mute-mic', () => vm && vm.toggleMuteMic());
  ipcMain.on('toggle-hear-myself', () => vm && vm.toggleHearMyself());
  ipcMain.on('refresh-voicemod', () => {
    if (!vm) return;
    if (vm.registered) vm.refreshAll();
    else vm.connect(config.apiKey);
  });

  ipcMain.on('request-bitmap', (_e, memeId) => {
    if (vm) vm.requestBitmap(memeId);
  });

  ipcMain.on('open-external', (_e, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
    }
  });

  ipcMain.on('quit-app', () => {
    isQuitting = true;
    app.quit();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      win.show();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    loadConfig();
    if (config.launchWithVoicemod) {
      syncVoicemodWatcher(true);
    }
    setupIPC();
    createWindow();
    createTray();
    setupVoicemod();
    registerHotkeys();
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (vm) vm.disconnect();
  });
}
