const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayAPI', {
  getInitData: () => ipcRenderer.invoke('get-init-data'),
  saveConfig: (patch) => ipcRenderer.invoke('save-config', patch),
  hideOverlay: () => ipcRenderer.send('hide-overlay'),
  playSound: (fileName) => ipcRenderer.send('play-sound', fileName),
  stopAllSounds: () => ipcRenderer.send('stop-all-sounds'),
  selectVoice: (voiceID) => ipcRenderer.send('select-voice', voiceID),
  toggleVoiceChanger: () => ipcRenderer.send('toggle-voice-changer'),
  toggleMuteMic: () => ipcRenderer.send('toggle-mute-mic'),
  toggleHearMyself: () => ipcRenderer.send('toggle-hear-myself'),
  refreshVoicemod: () => ipcRenderer.send('refresh-voicemod'),
  requestBitmap: (memeId) => ipcRenderer.send('request-bitmap', memeId),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  quitApp: () => ipcRenderer.send('quit-app'),

  onConnection: (cb) => ipcRenderer.on('vm-connection', (_e, d) => cb(d)),
  onSoundboards: (cb) => ipcRenderer.on('vm-soundboards', (_e, d) => cb(d)),
  onVoices: (cb) => ipcRenderer.on('vm-voices', (_e, d) => cb(d)),
  onBitmap: (cb) => ipcRenderer.on('vm-bitmap', (_e, d) => cb(d)),
  onStatus: (cb) => ipcRenderer.on('vm-status', (_e, d) => cb(d)),
  onConfigUpdated: (cb) => ipcRenderer.on('config-updated', (_e, d) => cb(d)),
  onOverlayOpened: (cb) => ipcRenderer.on('overlay-opened', () => cb()),
  onToast: (cb) => ipcRenderer.on('toast', (_e, msg) => cb(msg))
});
