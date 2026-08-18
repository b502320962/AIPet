const { Tray, Menu, nativeImage, app } = require('electron')
const path = require('path')

let tray = null

function createTray(mainWindow) {
  const iconPath = path.join(__dirname, 'icon.png')
  const icon = nativeImage.createFromPath(iconPath)
  const trayIcon = icon.isEmpty ? nativeImage.createEmpty() : icon

  tray = new Tray(trayIcon)
  tray.setToolTip('AiPet - 电子宠物')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示宠物',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.focus()
        }
      }
    },
    {
      label: '隐藏宠物',
      click: () => {
        if (mainWindow) mainWindow.hide()
      }
    },
    { type: 'separator' },
    {
      label: '喂食',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('pet:action', { type: 'feed' })
        }
      }
    },
    {
      label: '清洁',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('pet:action', { type: 'clean' })
        }
      }
    },
    {
      label: '睡眠',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('pet:action', { type: 'sleep' })
        }
      }
    },
    { type: 'separator' },
    {
      label: '设置',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('pet:action', { type: 'open-settings' })
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.quit()
      }
    }
  ])

  tray.setContextMenu(contextMenu)

  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show()
      mainWindow.focus()
    }
  })

  return tray
}

module.exports = { createTray }
