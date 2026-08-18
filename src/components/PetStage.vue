<template>
  <div
    ref="stageRef"
    class="pet-stage"
    @dblclick="onDblClick"
    @contextmenu="onContextMenu"
  >
    <div v-if="loading" class="loading">加载中...</div>
    <div v-if="error" class="error">{{ error }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { usePetStore } from '../stores/pet'
import { initLive2D, loadModel, setExpression, playMotion, dispose } from '../utils/live2d'
import { getModelConfig, stateToExpressionKey } from '../utils/models'
import { getSettings } from '../utils/storage'

const emit = defineEmits(['click', 'dblclick', 'contextmenu'])

const petStore = usePetStore()
const stageRef = ref(null)
const loading = ref(true)
const error = ref('')
let resizeCanvas = null
let currentModelConfig = null

let isDragging = false
let hasMoved = false
let dragOffsetX = 0
let dragOffsetY = 0
let startMouseScreenX = 0
let startMouseScreenY = 0
let pendingClickTimer = null
let suppressClicksUntil = 0
let dragRafId = null
let lastMoveEvent = null

async function init() {
  try {
    resizeCanvas = initLive2D(stageRef.value)

    await nextTick()
    const canvas = stageRef.value?.querySelector('canvas')
    if (canvas) {
      canvas.style.webkitAppRegion = 'no-drag'
      canvas.style.pointerEvents = 'auto'
      canvas.style.cursor = 'grab'
    }

    await loadCurrentModel()
    applyExpression(petStore.currentExpression)
    loading.value = false

    window.addEventListener('pet-action', onPetAction)
  } catch (e) {
    console.error('Live2D init error:', e)
    error.value = '模型加载失败，请检查Live2D模型文件'
    loading.value = false
  }
}

// 当前要加载的模型路径（从 settings 读取 petModel id，查配置表）
function getModelPath() {
  const settings = getSettings()
  const modelId = settings.petModel || 'hugeng'
  currentModelConfig = getModelConfig(modelId)
  const base = import.meta.env.BASE_URL || '/'
  return `${base}${currentModelConfig.modelFile}`
}

// 加载当前设置中的模型
async function loadCurrentModel() {
  const modelPath = getModelPath()
  await loadModel(modelPath, { scale: currentModelConfig.scale, anchorY: currentModelConfig.anchorY })
}

// 通用表情 key -> 该模型的具体表情名（无表情文件则跳过）
function applyExpression(expressionKey) {
  if (!currentModelConfig || !currentModelConfig.hasExpression) return
  const expName = currentModelConfig.expressions[expressionKey]
  if (expName) setExpression(expName)
}

// 通用动作 key -> 该模型的具体动作 group/index
function applyMotion(actionKey) {
  if (!currentModelConfig) return
  const m = currentModelConfig.motions[actionKey]
  if (m) playMotion(m.group, m.index)
}

function onPetAction(e) {
  const { type, name } = e.detail || {}
  if (type === 'action') {
    // 交互动作映射到通用 key，再由配置表翻译
    switch (name) {
      case 'happy':
        applyExpression('happy')
        applyMotion('happy')
        break
      case 'sleep':
        applyExpression('idle')
        applyMotion('sleep')
        break
      case 'feed':
      case 'clean':
        applyExpression('shy')
        applyMotion('feed')
        break
      default:
        applyMotion('idle')
    }
  }
}

function cleanupDragListeners() {
  window.removeEventListener('mousemove', onMouseMove, { capture: true })
  window.removeEventListener('mouseup', onMouseUp, { capture: true })
  if (dragRafId) {
    cancelAnimationFrame(dragRafId)
    dragRafId = null
  }
  lastMoveEvent = null
}

async function onMouseDown(e) {
  if (e.button !== 0) return
  if (!window.electronAPI) return

  // 立即设置拖拽状态（必须在 await 之前同步完成，防止 mouseup 先到导致 click 丢失）
  isDragging = true
  hasMoved = false
  startMouseScreenX = e.screenX
  startMouseScreenY = e.screenY

  window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true })
  window.addEventListener('mouseup', onMouseUp, { capture: true })

  // 异步获取窗口位置用于拖拽
  let pos
  try {
    pos = await window.electronAPI.windowGetPosition()
  } catch (err) {
    console.error('windowGetPosition error:', err)
    cleanupDragListeners()
    isDragging = false
    return
  }

  if (!pos || isNaN(pos.x) || isNaN(pos.y)) {
    cleanupDragListeners()
    isDragging = false
    return
  }

  dragOffsetX = e.screenX - pos.x
  dragOffsetY = e.screenY - pos.y
}

function onMouseMove(e) {
  if (!isDragging) return

  if (!hasMoved) {
    const dx = e.screenX - startMouseScreenX
    const dy = e.screenY - startMouseScreenY
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      hasMoved = true
    }
  }

  // rAF 节流：合并同一帧内的多次 mousemove，减少 IPC 调用频率
  lastMoveEvent = e
  if (dragRafId) return
  dragRafId = requestAnimationFrame(() => {
    dragRafId = null
    if (!isDragging || !lastMoveEvent) return
    const newX = lastMoveEvent.screenX - dragOffsetX
    const newY = lastMoveEvent.screenY - dragOffsetY
    window.electronAPI.windowDragStart(newX, newY)
  })
}

function onMouseUp(e) {
  cleanupDragListeners()

  if (!isDragging) return
  isDragging = false

  if (!hasMoved) {
    if (pendingClickTimer) clearTimeout(pendingClickTimer)
    pendingClickTimer = setTimeout(() => {
      pendingClickTimer = null
      if (Date.now() < suppressClicksUntil) return
      emit('click', e)
    }, 250)
  }
}

function onWindowBlur() {
  cleanupDragListeners()
  isDragging = false
  hasMoved = false
  if (pendingClickTimer) {
    clearTimeout(pendingClickTimer)
    pendingClickTimer = null
  }
}

function onDblClick(e) {
  suppressClicksUntil = Date.now() + 400
  if (pendingClickTimer) {
    clearTimeout(pendingClickTimer)
    pendingClickTimer = null
  }
  emit('dblclick', e)
}

function onContextMenu(e) {
  e.preventDefault()
  emit('contextmenu', { clientX: e.clientX, clientY: e.clientY })
}

watch(() => petStore.currentExpression, (newExp) => {
  // newExp 是通用表情 key（happy/sad/...），按当前模型配置翻译
  applyExpression(newExp)
})

// 监听 settings 变化，支持运行时切换模型（设置页保存后触发）
// 注意：settings:updated 是 IPC 事件，必须用 electronAPI.onSettingsUpdated 监听，
// 不能用 window.addEventListener（那是 DOM 事件，收不到 IPC）
async function onSettingsUpdated(_event, settings) {
  const newId = settings?.petModel || 'hugeng'
  if (!currentModelConfig || newId !== currentModelConfig.id) {
    loading.value = true
    error.value = ''
    try {
      await loadCurrentModel()
      applyExpression(petStore.currentExpression)
      loading.value = false
    } catch (e) {
      console.error('切换模型失败:', e)
      error.value = '切换模型失败：' + (currentModelConfig?.label || newId)
      loading.value = false
    }
  }
}

onMounted(() => {
  window.addEventListener('mousedown', onMouseDown, { capture: true })
  window.addEventListener('blur', onWindowBlur)
  // IPC 监听 settings 更新（设置窗口保存后由主进程广播）
  if (window.electronAPI?.onSettingsUpdated) {
    window.electronAPI.onSettingsUpdated(onSettingsUpdated)
  }
  setTimeout(init, 100)
})

onUnmounted(() => {
  window.removeEventListener('mousedown', onMouseDown, { capture: true })
  window.removeEventListener('blur', onWindowBlur)
  cleanupDragListeners()
  window.removeEventListener('pet-action', onPetAction)
  dispose()
})
</script>

<style scoped>
.pet-stage {
  width: 100%;
  cursor: grab;
  position: relative;
  overflow: hidden;
  z-index: 0;
}

.pet-stage:active {
  cursor: grabbing;
}

.loading, .error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.error {
  color: #ff6b6b;
}
</style>
