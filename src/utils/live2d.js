import { Application } from 'pixi.js'
import { Live2DModel } from 'pixi-live2d-display-mulmotion/cubism2'

let app = null
let currentModel = null
let containerEl = null
let cleanup = null

export async function initLive2D(container) {
  containerEl = container

  app = new Application({
    autoStart: true,
    resizeTo: container,
    backgroundAlpha: 0,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true
  })

  app.view.style.background = 'transparent'
  app.view.style.display = 'block'
  app.view.style.width = '100%'
  app.view.style.height = '100%'
  app.view.style.position = 'absolute'
  app.view.style.top = '0'
  app.view.style.left = '0'
  app.view.style.zIndex = '1'
  container.appendChild(app.view)

  cleanup = () => {
    if (app && app.view && app.view.parentNode) {
      app.view.parentNode.removeChild(app.view)
    }
  }

  return cleanup
}

export async function loadModel(modelPath) {
  if (!app) throw new Error('Live2D not initialized')

  if (currentModel) {
    app.stage.removeChild(currentModel)
    currentModel.destroy()
    currentModel = null
  }

  currentModel = await Live2DModel.from(modelPath, {
    autoHitTest: true,
    autoFocus: true,
    ticker: app.ticker
  })

  const parent = containerEl.getBoundingClientRect()

  currentModel.scale.set(1)
  const mw = currentModel.width
  const mh = currentModel.height

  // 宠物在 pet-area 底部对齐，头部不被裁切
  const scaleVal = Math.min(parent.width / mw, parent.height / mh) * 0.88
  currentModel.scale.set(scaleVal)

  currentModel.anchor.set(0.5, 1)
  currentModel.x = parent.width / 2
  currentModel.y = parent.height

  app.stage.addChild(currentModel)

  currentModel.on('hit', (hitAreas) => {
    if (hitAreas.includes('body')) {
      currentModel.motion('tap_body')
    } else if (hitAreas.includes('head')) {
      currentModel.motion('flick_head')
    }
  })

  return currentModel
}

export function setExpression(id) {
  if (!currentModel) return
  try {
    currentModel.expression(id)
  } catch (e) {
    console.warn('Expression not found:', id)
  }
}

export function playMotion(group, index = 0) {
  if (!currentModel) return
  try {
    currentModel.motion(group, index)
  } catch (e) {
    console.warn('Motion not found:', group, index)
  }
}

export function idle() {
  if (!currentModel) return
  // 优先 'idle' group，失败再尝试空 group
  try {
    currentModel.motion('idle')
  } catch (_) {
    try { currentModel.motion('', 2) } catch (__) {}
  }
}

export function talk() {
  playMotion('tap_body')
}

export function dispose() {
  if (currentModel) {
    currentModel.destroy()
    currentModel = null
  }
  if (app) {
    app.destroy(true, { children: true, texture: true, baseTexture: true })
    app = null
  }
  if (cleanup) {
    cleanup()
    cleanup = null
  }
}

export function getModel() {
  return currentModel
}
