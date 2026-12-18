const WebSocket = require('ws');
const EventEmitter = require('events');

const PORTS = [59129, 20000, 39129, 59128, 59130, 59131];

class VoicemodClient extends EventEmitter {
  constructor() {
    super();
    this.ws = null;
    this.clientKey = '';
    this.connected = false;
    this.registered = false;
    this.reconnecting = false;
    this.reconnectTimer = null;
    this.portIndex = 0;
    this.reqCounter = 1;
    this.soundboards = [];
    this.voices = [];
    this.bitmaps = new Map();
    this.pendingBitmaps = new Set();
    this.status = {
      voiceChanger: false,
      muteMic: false,
      hearMyself: false,
      currentVoice: ''
    };
    this.shouldConnect = false;
    this.lastError = '';
  }

  connect(clientKey) {
    this.clientKey = (clientKey || '').trim();
    this.shouldConnect = Boolean(this.clientKey);
    this.lastError = '';

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      try {
        this.ws.removeAllListeners();
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }

    this.connected = false;
    this.registered = false;

    if (!this.shouldConnect) {
      this.emitState('demo', 'Демо-режим (введите API-ключ в настройках)');
      return;
    }

    this.portIndex = 0;
    this._openSocket();
  }

  disconnect() {
    this.shouldConnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.removeAllListeners();
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }
    this.connected = false;
    this.registered = false;
    this.emitState('disconnected', 'Отключено');
  }

  _openSocket() {
    if (!this.shouldConnect) return;
    const port = PORTS[this.portIndex % PORTS.length];
    const url = `ws://localhost:${port}/v1`;
    this.emitState('connecting', `Подключение к Voicemod (:${port})...`);

    const ws = new WebSocket(url, { handshakeTimeout: 3000 });
    this.ws = ws;

    ws.on('open', () => {
      if (this.ws !== ws) return;
      this.connected = true;
      this.emitState('connecting', 'Авторизация в Voicemod...');
      this.send('registerClient', { clientKey: this.clientKey });
    });

    ws.on('message', (raw) => {
      if (this.ws !== ws) return;
      try {
        const msg = JSON.parse(raw.toString());
        this._handleMessage(msg);
      } catch (err) {
        // Ignore malformed messages
      }
    });

    ws.on('error', () => {
      // Handled in close
    });

    ws.on('close', () => {
      if (this.ws !== ws) return;
      const wasConnected = this.connected;
      this.connected = false;
      this.registered = false;
      this.ws = null;

      if (!this.shouldConnect) return;

      if (!wasConnected && this.portIndex < PORTS.length - 1) {
        this.portIndex += 1;
        this._openSocket();
        return;
      }

      this.portIndex = 0;
      const msg = this.lastError || 'Voicemod не найден — повтор через 4 сек...';
      this.emitState('error', msg);
      this.reconnectTimer = setTimeout(() => this._openSocket(), 4000);
    });
  }

  send(action, payload = {}) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return null;
    const id = `vm-ov-${Date.now()}-${this.reqCounter++}`;
    const packet = {
      id,
      action,
      payload
    };
    try {
      this.ws.send(JSON.stringify(packet));
    } catch (_) {}
    return id;
  }

  _handleMessage(msg) {
    const actionType = msg.actionType || msg.action || '';
    const obj = msg.actionObject || msg.payload || {};

    if (actionType === 'registerClient') {
      const statusObj = obj.status || msg.status || {};
      const code = String(statusObj.code || '');
      if (code === '200' || statusObj.description === 'Ok' || obj.message === 'Pending') {
        this.registered = true;
        this.lastError = '';
        this.emitState('connected', 'Подключено к Voicemod');
        this.refreshAll();
      } else {
        this.registered = false;
        const desc = statusObj.description || 'Неверный API-ключ Voicemod';
        this.lastError = `Ошибка ключа: ${desc}`;
        this.emitState('error', this.lastError);
      }
      return;
    }

    if (actionType === 'getAllSoundboard' || actionType === 'allSoundboardsLoadedEvent') {
      const boards = obj.soundboards || (Array.isArray(obj) ? obj : null);
      if (Array.isArray(boards)) {
        this.soundboards = boards
          .filter((b) => b && (b.enabled !== false))
          .map((b) => ({
            id: b.id || b.name,
            name: b.name || 'Soundboard',
            isCustom: Boolean(b.isCustom),
            sounds: Array.isArray(b.sounds)
              ? b.sounds
                  .filter((s) => s && (s.enabled !== false))
                  .map((s) => ({
                    id: s.id || s.fileName || s.FileName || s.name,
                    fileName: s.fileName || s.FileName || s.id,
                    name: s.name || s.Name || 'Звук',
                    imageURL: s.imageURL || '',
                    isCore: Boolean(s.isCore || s.IsCore),
                    playbackMode: s.playbackMode || s.Type || ''
                  }))
              : []
          }))
          .sort((a, b) => Number(b.isCustom) - Number(a.isCustom));
        this.emit('soundboards', this.soundboards);
      }
      return;
    }

    if (actionType === 'getMemes') {
      const list = obj.listOfMemes || (Array.isArray(obj) ? obj : null);
      if (Array.isArray(list) && this.soundboards.length === 0) {
        const groups = new Map();
        for (const s of list) {
          const groupName = s.Type || s.type || 'Все звуки';
          if (!groups.has(groupName)) {
            groups.set(groupName, {
              id: groupName,
              name: groupName,
              isCustom: !s.IsCore,
              sounds: []
            });
          }
          groups.get(groupName).sounds.push({
            id: s.FileName || s.fileName || s.Name,
            fileName: s.FileName || s.fileName,
            name: s.Name || s.name || 'Звук',
            isCore: Boolean(s.IsCore || s.isCore),
            playbackMode: s.Type || ''
          });
        }
        this.soundboards = Array.from(groups.values());
        this.emit('soundboards', this.soundboards);
      }
      return;
    }

    if (actionType === 'getBitmap') {
      const memeId = obj.memeId || obj.fileName || obj.id;
      const result = obj.result || {};
      const b64 = result.default || result.selected || result.transparent || '';
      if (memeId) {
        this.pendingBitmaps.delete(memeId);
        if (b64) {
          const dataUrl = b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`;
          this.bitmaps.set(memeId, dataUrl);
          this.emit('bitmap', { id: memeId, dataUrl });
        }
      }
      return;
    }

    // Status queries & live events
    if (actionType === 'getVoiceChangerStatus' || actionType === 'toggleVoiceChanger') {
      if (typeof obj.value === 'boolean') {
        this.status.voiceChanger = obj.value;
        this.emit('status', { ...this.status });
      }
      return;
    }
    if (actionType === 'voiceChangerEnabledEvent') {
      this.status.voiceChanger = true;
      this.emit('status', { ...this.status });
      return;
    }
    if (actionType === 'voiceChangerDisabledEvent') {
      this.status.voiceChanger = false;
      this.emit('status', { ...this.status });
      return;
    }

    if (actionType === 'getMuteMicStatus' || actionType === 'toggleMuteMic') {
      if (typeof obj.value === 'boolean') {
        this.status.muteMic = obj.value;
        this.emit('status', { ...this.status });
      }
      return;
    }
    if (actionType === 'muteMicrophoneEnabledEvent') {
      this.status.muteMic = true;
      this.emit('status', { ...this.status });
      return;
    }
    if (actionType === 'muteMicrophoneDisabledEvent') {
      this.status.muteMic = false;
      this.emit('status', { ...this.status });
      return;
    }

    if (actionType === 'getHearMyselfStatus' || actionType === 'toggleHearMyVoice') {
      if (typeof obj.value === 'boolean') {
        this.status.hearMyself = obj.value;
        this.emit('status', { ...this.status });
      }
      return;
    }
    if (actionType === 'hearMySelfEnabledEvent') {
      this.status.hearMyself = true;
      this.emit('status', { ...this.status });
      return;
    }
    if (actionType === 'hearMySelfDisabledEvent') {
      this.status.hearMyself = false;
      this.emit('status', { ...this.status });
      return;
    }

    if (actionType === 'getVoices') {
      const list = obj.voices || (Array.isArray(obj) ? obj : null);
      if (Array.isArray(list)) {
        this.voices = list
          .filter((v) => v && v.enabled !== false && v.id)
          .map((v) => ({
            id: v.id,
            name: v.friendlyName || v.name || v.id,
            imageURL: v.imageURL || '',
            favorited: Boolean(v.favorited),
            isCustom: Boolean(v.isCustom)
          }))
          .sort((a, b) => {
            if (a.id === 'nofx') return -1;
            if (b.id === 'nofx') return 1;
            const favDiff = Number(b.favorited) - Number(a.favorited);
            if (favDiff !== 0) return favDiff;
            return a.name.localeCompare(b.name);
          });
        this.emit('voices', this.voices);
      }
      return;
    }

    if (actionType === 'getCurrentVoice' || actionType === 'voiceLoadedEvent') {
      if (obj.voiceID) {
        this.status.currentVoice = obj.voiceID;
        this.emit('status', { ...this.status });
      }
    }
  }

  refreshAll() {
    if (!this.registered) return;
    this.send('getAllSoundboard', {});
    this.send('getVoices', {});
    this.send('getVoiceChangerStatus', {});
    this.send('getMuteMicStatus', {});
    this.send('getHearMyselfStatus', {});
    this.send('getCurrentVoice', {});
  }

  selectVoice(voiceID) {
    if (!this.registered || !voiceID) return false;
    this.send('loadVoice', { voiceID });
    this.status.currentVoice = voiceID;
    this.emit('status', { ...this.status });
    return true;
  }

  requestBitmap(memeId) {
    if (!this.registered || !memeId) return;
    if (this.bitmaps.has(memeId)) {
      this.emit('bitmap', { id: memeId, dataUrl: this.bitmaps.get(memeId) });
      return;
    }
    if (this.pendingBitmaps.has(memeId)) return;
    this.pendingBitmaps.add(memeId);
    this.send('getBitmap', { memeId });
  }

  playSound(fileName) {
    if (!this.registered || !fileName) return false;
    this.send('playMeme', { FileName: fileName, IsKeyDown: true });
    return true;
  }

  stopAllSounds() {
    if (!this.registered) return false;
    this.send('stopAllMemeSounds', {});
    return true;
  }

  toggleVoiceChanger() {
    if (!this.registered) return false;
    this.send('toggleVoiceChanger', {});
    return true;
  }

  toggleMuteMic() {
    if (!this.registered) return false;
    this.send('toggleMuteMic', {});
    return true;
  }

  toggleHearMyself() {
    if (!this.registered) return false;
    this.send('toggleHearMyVoice', {});
    return true;
  }

  emitState(state, message) {
    this.emit('connection', { state, message });
  }
}

module.exports = VoicemodClient;
