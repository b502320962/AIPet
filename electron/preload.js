const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  windowDragStart: (x, y) => ipcRenderer.send('window:drag-start', { x, y }),
  windowSetBounds: (bounds) => ipcRenderer.invoke('window:set-bounds', bounds),
  windowGetPosition: () => ipcRenderer.invoke('window:get-position'),
  windowGetPositionSync: () => ipcRenderer.sendSync('window:get-position-sync'),
  windowSetIgnoreMouse: (ignore) => ipcRenderer.invoke('window:set-ignore-mouse', ignore),
  windowSwitchMode: (mode) => ipcRenderer.invoke('window:switch-mode', mode),
  windowHide: () => ipcRenderer.invoke('window:hide'),
  windowShow: () => ipcRenderer.invoke('window:show'),
  trayShow: () => ipcRenderer.invoke('tray:show'),
  trayHide: () => ipcRenderer.invoke('tray:hide'),
  appQuit: () => ipcRenderer.invoke('app:quit'),
  appSetAutoLaunch: (enable) => ipcRenderer.invoke('app:set-auto-launch', enable),
  appGetAutoLaunch: () => ipcRenderer.invoke('app:get-auto-launch'),
  screenGetSize: () => ipcRenderer.invoke('screen:get-size'),
  onWindowBlurred: (callback) => {
    ipcRenderer.on('window-blurred', callback)
  },
  onWindowFocused: (callback) => {
    ipcRenderer.on('window-focused', callback)
  },
  onPetAction: (callback) => {
    ipcRenderer.on('pet:action', callback)
  },
  sendPetAction: (action) => {
    ipcRenderer.send('pet:action', action)
  },
  showContextMenu: () => ipcRenderer.send('context-menu:show'),
  // Edge TTS：主进程合成，返回 {ok, data: base64, format}；停止朗读
  ttsSpeak: (opts) => ipcRenderer.invoke('tts:speak', opts),
  ttsStop: () => ipcRenderer.invoke('tts:stop'),
  onContextMenuAction: (callback) => {
    ipcRenderer.on('context-menu:action', callback)
  },
  settingsOpen: () => ipcRenderer.send('settings:open'),
  settingsClose: () => ipcRenderer.send('settings:close'),
  settingsSave: (settings) => ipcRenderer.invoke('settings:save', settings),
  settingsLoad: () => ipcRenderer.invoke('settings:load'),
  settingsLoadSync: () => ipcRenderer.sendSync('settings:load-sync'),
  onSettingsUpdated: (callback) => {
    ipcRenderer.on('settings:updated', callback)
  }
})
