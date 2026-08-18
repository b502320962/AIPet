const { app, BrowserWindow, ipcMain, screen, protocol, Menu } = require('electron')
const path = require('path')
const fs = require('fs')
const { createTray } = require('./tray')
const edgeTTS = require('./tts-edge')

let mainWindow = null
let settingsWindow = null
let tray = null

const isDev = process.env.NODE_ENV === 'development'

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize

  mainWindow = new BrowserWindow({
    width: 320,
    height: 520,
    x: screenWidth - 340,
    y: screenHeight - 580,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false
    }
  })

  mainWindow.setAlwaysOnTop(true, 'floating')
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  loadPosition()

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  // 显式显示并聚焦，避免位置异常时窗口不可见
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    mainWindow.focus()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.on('blur', () => {
    mainWindow.webContents.send('window-blurred')
  })

  mainWindow.on('focus', () => {
    mainWindow.webContents.send('window-focused')
  })
}

function switchWindowMode(mode) {
  if (!mainWindow) return
  // 保留当前位置，只改宽高，避免切 chat 模式时窗口跳到 (100,100)
  const pos = mainWindow.getPosition()
  if (mode === 'chat') {
    mainWindow.setBounds({ x: pos[0], y: pos[1], width: 360, height: 480 })
    mainWindow.setAlwaysOnTop(true, 'floating')
  } else {
    mainWindow.setBounds({ x: pos[0], y: pos[1], width: 320, height: 520 })
    mainWindow.setAlwaysOnTop(true, 'floating')
  }
}

function savePosition() {
  if (!mainWindow) return
  const pos = mainWindow.getPosition()
  try {
    const userDataPath = app.getPath('userData')
    const dataDir = path.join(userDataPath, 'data')
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })
    fs.writeFileSync(path.join(dataDir, 'position.json'), JSON.stringify({ x: pos[0], y: pos[1] }))
  } catch (e) {
    console.error('Failed to save position:', e)
  }
}

function loadPosition() {
  try {
    const userDataPath = app.getPath('userData')
    const posFile = path.join(userDataPath, 'data', 'position.json')
    if (fs.existsSync(posFile)) {
      const pos = JSON.parse(fs.readFileSync(posFile, 'utf-8'))
      if (mainWindow && pos.x != null && pos.y != null) {
        // 校验位置是否在可见屏幕范围内（防止外接显示器拔掉后位置在屏幕外）
        const displays = screen.getAllDisplays()
        const isVisible = displays.some(d => {
          return pos.x >= d.bounds.x - 50 &&
                 pos.x <= d.bounds.x + d.bounds.width - 100 &&
                 pos.y >= d.bounds.y - 50 &&
                 pos.y <= d.bounds.y + d.bounds.height - 100
        })
        if (isVisible) {
          mainWindow.setPosition(pos.x, pos.y)
        }
        // 位置不在可见范围内则不调用，保持 createWindow 时的默认右下角位置
      }
    }
  } catch (e) {
    console.error('Failed to load position:', e)
  }
}

app.whenReady().then(() => {
  createWindow()

  tray = createTray(mainWindow)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  savePosition()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  savePosition()
})

ipcMain.on('window:drag-start', (e, { x, y }) => {
  if (!mainWindow) return
  mainWindow.setPosition(x, y)
})

ipcMain.handle('window:set-bounds', (e, bounds) => {
  if (!mainWindow) return
  mainWindow.setBounds(bounds)
})

ipcMain.handle('window:get-position', () => {
  if (!mainWindow) return null
  const pos = mainWindow.getPosition()
  return { x: pos[0], y: pos[1] }
})

ipcMain.on('window:get-position-sync', (event) => {
  if (!mainWindow) {
    event.returnValue = null
    return
  }
  const pos = mainWindow.getPosition()
  event.returnValue = { x: pos[0], y: pos[1] }
})

ipcMain.handle('window:set-ignore-mouse', (e, ignore) => {
  if (!mainWindow) return
  mainWindow.setIgnoreMouseEvents(ignore, { forward: true })
})

ipcMain.handle('window:switch-mode', (e, mode) => {
  switchWindowMode(mode)
})

ipcMain.handle('window:hide', () => {
  if (mainWindow) mainWindow.hide()
})

ipcMain.handle('window:show', () => {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  }
})

ipcMain.handle('tray:show', () => {
  if (mainWindow) mainWindow.show()
})

ipcMain.handle('tray:hide', () => {
  if (mainWindow) mainWindow.hide()
})

ipcMain.handle('app:quit', () => {
  app.quit()
})

ipcMain.handle('app:set-auto-launch', (e, enable) => {
  app.setLoginItemSettings({
    openAtLogin: enable,
    openAsHidden: true
  })
})

ipcMain.handle('app:get-auto-launch', () => {
  const settings = app.getLoginItemSettings()
  return settings.openAtLogin
})

ipcMain.handle('screen:get-size', () => {
  const display = screen.getPrimaryDisplay()
  return display.workAreaSize
})

ipcMain.on('pet:action', (e, action) => {
  if (mainWindow) {
    mainWindow.webContents.send('pet:action', action)
  }
})

// Edge TTS 朗读：主进程合成 MP3，返回 base64 给渲染进程用 Audio 播放
ipcMain.handle('tts:speak', async (e, opts) => {
  try {
    const base64 = await edgeTTS.synthesize(opts)
    return { ok: true, data: base64, format: 'mp3' }
  } catch (err) {
    console.error('Edge TTS synthesize error:', err)
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('tts:stop', () => {
  edgeTTS.stop()
  return { ok: true }
})

ipcMain.on('context-menu:show', () => {
  if (!mainWindow) return
  const menu = Menu.buildFromTemplate([
    { label: '🍽️ 喂食', click: () => mainWindow.webContents.send('context-menu:action', 'feed') },
    { label: '🧼 清洁', click: () => mainWindow.webContents.send('context-menu:action', 'clean') },
    { label: '😴 睡眠', click: () => mainWindow.webContents.send('context-menu:action', 'sleep') },
    { type: 'separator' },
    { label: '⚙️ 设置', click: () => createSettingsWindow() },
    { type: 'separator' },
    { label: '🚪 退出', click: () => mainWindow.webContents.send('context-menu:action', 'quit') }
  ])
  menu.popup(mainWindow)
})

function createSettingsWindow() {
  if (settingsWindow) {
    settingsWindow.show()
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 480,
    height: 560,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: 'AiPet 设置',
    autoHideMenuBar: true,
    parent: mainWindow,
    modal: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false
    }
  })

  if (isDev) {
    settingsWindow.loadURL('http://localhost:5173/#/settings')
  } else {
    settingsWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: '/settings' })
  }

  settingsWindow.on('closed', () => {
    settingsWindow = null
  })
}

ipcMain.on('settings:open', () => {
  createSettingsWindow()
})

ipcMain.on('settings:close', () => {
  if (settingsWindow) {
    settingsWindow.close()
  }
})

ipcMain.handle('settings:save', (e, settings) => {
  try {
    const userDataPath = app.getPath('userData')
    const dataDir = path.join(userDataPath, 'data')
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })
    fs.writeFileSync(path.join(dataDir, 'settings.json'), JSON.stringify(settings))
    if (mainWindow) {
      mainWindow.webContents.send('settings:updated', settings)
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('settings:load', () => {
  try {
    const userDataPath = app.getPath('userData')
    const settingsFile = path.join(userDataPath, 'data', 'settings.json')
    if (fs.existsSync(settingsFile)) {
      return JSON.parse(fs.readFileSync(settingsFile, 'utf-8'))
    }
    return null
  } catch (e) {
    return null
  }
})

ipcMain.on('settings:load-sync', (event) => {
  try {
    const userDataPath = app.getPath('userData')
    const settingsFile = path.join(userDataPath, 'data', 'settings.json')
    if (fs.existsSync(settingsFile)) {
      event.returnValue = JSON.parse(fs.readFileSync(settingsFile, 'utf-8'))
    } else {
      event.returnValue = null
    }
  } catch (e) {
    event.returnValue = null
  }
})
