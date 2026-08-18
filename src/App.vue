<template>
  <div class="app-container" :class="{ 'chat-mode': isChatMode }">
    <!-- 气泡区（顶部） -->
    <BubbleChat
      v-if="!isChatMode && bubbleMessage && !miniInputVisible"
      :message="bubbleMessage"
      :loading="bubbleLoading"
    />
    <!-- 输入框（宠物上方） -->
    <div
      v-if="!isChatMode && miniInputVisible"
      class="mini-input-wrap"
      @click.stop
    >
      <input
        ref="miniInputRef"
        v-model="miniInputText"
        class="mini-input"
        :placeholder="`跟${petName}说...`"
        @keyup.enter="sendMini"
        @keyup.escape="closeMini"
        :disabled="miniSending"
        maxlength="200"
      />
      <button
        class="mini-send"
        @click="sendMini"
        :disabled="miniSending || !miniInputText.trim()"
        title="发送"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="22" y1="2" x2="11" y2="13"/>
          <polygon points="22 2 15 22 11 13 2 9 22 2"/>
        </svg>
      </button>
    </div>
    <!-- 宠物区（底部固定） -->
    <PetStage
      class="pet-area"
      @click="onPetClick"
      @dblclick="onPetDblClick"
      @contextmenu="onPetContextMenu"
    />
    <FullChat
      v-if="isChatMode"
      @close="closeChat"
    />
    <!-- StatusBar 已隐藏：模型下方的状态进度条（心情/饱腹/清洁/精力），按用户要求移除 -->
    <!-- <StatusBar v-if="!isChatMode" /> -->
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { usePetStore } from './stores/pet'
import { useChatStore } from './stores/chat'
import PetStage from './components/PetStage.vue'
import BubbleChat from './components/BubbleChat.vue'
import FullChat from './components/FullChat.vue'
// import StatusBar from './components/StatusBar.vue'  // 已隐藏状态条
import { startBubbleTimer, stopBubbleTimer, resetBubbleTimer } from './utils/bubble'
import { sendMessageStream } from './utils/ai'
import { getSettings } from './utils/storage'
import { speak, stopSpeak, findVoiceByName, isTTSSupported, getStyleParams } from './utils/tts'

// 朗读 AI 回复文本（若设置中开启了 TTS）
async function speakReply(text) {
  const settings = getSettings()
  if (!settings.ttsEnabled || !isTTSSupported() || !text) return
  const voice = await findVoiceByName(settings.ttsVoice)  // Web Speech 回退用
  const style = getStyleParams(settings.ttsStyle)
  // 优先 Edge TTS（edgeVoice），Web Speech 的 voice/rate/pitch 作为回退
  speak(text, {
    edgeVoice: style.edgeVoice,
    edgeRate: style.edgeRate,
    edgePitch: style.edgePitch,
    voice,
    rate: style.rate,
    pitch: style.pitch
  })
}

const petStore = usePetStore()
const chatStore = useChatStore()

// 从 settings 读取 AI 名字，供 placeholder 使用
const settings = getSettings()
const petName = settings.petName || '如烟'

const isChatMode = ref(false)
const bubbleMessage = ref('')
const bubbleLoading = ref(false)

const miniInputVisible = ref(false)
const miniInputText = ref('')
const miniSending = ref(false)
const miniInputRef = ref(null)
let bubbleDismissTimer = null
let currentAbortController = null
let lastModel = null

function cleanBubbleText(raw) {
  if (!raw) return ''
  let text = raw.trim()
  // 成对的 markdown 标记：~~删除~~ **粗体** *斜体* `代码`
  text = text.replace(/~~([^~]+)~~/g, '$1')
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1')
  text = text.replace(/`([^`]+)`/g, '$1')
  text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2')
  // 行首 markdown 标记（# 标题、> 引用、-/*/+ 列表）
  text = text.replace(/^#{1,6}\s+/gm, '')
  text = text.replace(/^>\s*/gm, '')
  text = text.replace(/^[-*+]\s+/gm, '')
  // 过滤 emoji（常用 Unicode emoji 范围）
  text = text.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{20D0}-\u{20FF}]/gu, '')
  // 多余空白
  text = text.replace(/\n{2,}/g, '\n')
  text = text.replace(/[ \t]{2,}/g, ' ')
  return text
}

// 长文本按标点符号分段，每段约 maxLen 字符
function splitLongText(text, maxLen = 120) {
  const clean = cleanBubbleText(text)
  if (clean.length <= maxLen) return [clean]
  const segments = []
  // 优先按句号/感叹号/问号/换行分段
  const sentences = clean.split(/(?<=[。！？!?\n])/)
  let current = ''
  for (const s of sentences) {
    if (current.length + s.length <= maxLen) {
      current += s
    } else {
      if (current) segments.push(current.trim())
      // 单句超长时按字符硬切
      if (s.length > maxLen) {
        for (let i = 0; i < s.length; i += maxLen) {
          segments.push(s.slice(i, i + maxLen))
        }
        current = ''
      } else {
        current = s
      }
    }
  }
  if (current.trim()) segments.push(current.trim())
  return segments
}

function showBubble(msg, duration = 4000) {
  if (bubbleDismissTimer) {
    clearTimeout(bubbleDismissTimer)
    bubbleDismissTimer = null
  }
  bubbleMessage.value = cleanBubbleText(msg)
  nextTick(() => {
    bubbleDismissTimer = setTimeout(() => {
      if (bubbleMessage.value === cleanBubbleText(msg)) bubbleMessage.value = ''
      bubbleDismissTimer = null
    }, duration)
  })
}

// 流式输出结束后自动消失
function setBubbleDismiss(duration = 6000) {
  if (bubbleDismissTimer) clearTimeout(bubbleDismissTimer)
  bubbleDismissTimer = setTimeout(() => {
    bubbleMessage.value = ''
    bubbleDismissTimer = null
  }, duration)
}

// 单击只触发动作 + 短回复，不调用 AI（节省 token）
const clickReplies = ['在呢~', '嗯？', '嘿嘿~', '叫我干嘛~', 'yo~']

function onPetClick() {
  petStore.pet()
  resetBubbleTimer()
  if (miniInputVisible.value) {
    closeMini()
    return
  }
  petStore.playAction('happy')
  showBubble(clickReplies[Math.floor(Math.random() * clickReplies.length)], 2000)
}

function onPetDblClick() {
  if (miniInputVisible.value) {
    closeMini()
    return
  }
  petStore.playAction('happy')
  miniInputVisible.value = true
  miniInputText.value = ''
  bubbleMessage.value = ''
  nextTick(() => {
    miniInputRef.value?.focus()
  })
}

function closeMini() {
  miniInputVisible.value = false
  miniInputText.value = ''
}

async function sendMini() {
  const text = miniInputText.value.trim()
  if (!text || miniSending.value) return

  miniSending.value = true
  miniInputText.value = ''

  // 关闭输入框，显示气泡
  miniInputVisible.value = false

  // 中断上一个请求，避免并发 race
  if (currentAbortController) currentAbortController.abort()
  currentAbortController = new AbortController()
  // 停止上一条回复的朗读
  stopSpeak()

  // 取历史上下文（在 addMessage 之前，避免重复包含当前输入）
  const history = chatStore.getContextForAI()
  chatStore.addMessage('user', text)
  petStore.chatInteract()
  resetBubbleTimer()

  // 显示加载状态
  if (bubbleDismissTimer) {
    clearTimeout(bubbleDismissTimer)
    bubbleDismissTimer = null
  }
  bubbleLoading.value = true
  bubbleMessage.value = '稍等，想想…'

  const state = petStore.getStateSnapshot()

  try {
    const result = await sendMessageStream(text, state, (fullContent) => {
      // 第一个 chunk 到达后切换为流式显示
      bubbleLoading.value = false
      bubbleMessage.value = cleanBubbleText(fullContent)
    }, history, currentAbortController.signal)

    bubbleLoading.value = false
    miniSending.value = false
    currentAbortController = null

    // 被中断的请求不写入历史
    if (result.error === 'ABORTED') return

    chatStore.addMessage('assistant', result.content || '嗯？刚才说了什么？')

    // 超长回复自动分段显示成多条气泡（>200 字符时）
    const finalText = result.content || ''
    if (finalText.length > 200) {
      // 清除当前气泡，分段逐条显示；段间间隔 2 秒，避免语流断裂的机械感
      bubbleMessage.value = ''
      const segments = splitLongText(finalText, 120)
      let idx = 0
      const showNext = () => {
        if (idx >= segments.length) return
        bubbleMessage.value = segments[idx]
        idx++
        // 最后一段停留久一些，给用户时间读完
        const gap = idx >= segments.length ? 0 : 800
        if (gap) setTimeout(showNext, gap)
      }
      showNext()
      // 长回复只朗读第一段，避免朗读时间过长
      speakReply(segments[0])
    } else {
      setBubbleDismiss(6000)
      speakReply(finalText)
    }
  } catch (e) {
    bubbleLoading.value = false
    miniSending.value = false
    currentAbortController = null
    bubbleMessage.value = '啊哦，走神了…再说一遍？'
    setBubbleDismiss(4000)
  }
}

function onPetContextMenu(e) {
  if (window.electronAPI) {
    window.electronAPI.showContextMenu()
  }
}

function openChat() {
  // 中断当前气泡的 AI 请求，直接切到 chat 模式
  if (currentAbortController) {
    currentAbortController.abort()
    currentAbortController = null
  }
  stopSpeak()
  bubbleLoading.value = false
  bubbleMessage.value = ''
  isChatMode.value = true
  if (window.electronAPI) {
    window.electronAPI.windowSwitchMode('chat')
  }
  closeMini()
}

function closeChat() {
  isChatMode.value = false
  if (window.electronAPI) {
    window.electronAPI.windowSwitchMode('pet')
  }
}

function openSettings() {
  if (window.electronAPI && window.electronAPI.settingsOpen) {
    window.electronAPI.settingsOpen()
  }
}

function onContextMenuAction(action) {
  switch (action) {
    case 'feed':
      petStore.feed()
      resetBubbleTimer()
      showBubble('好吃~ 主人最好了！')
      break
    case 'clean':
      petStore.clean()
      resetBubbleTimer()
      showBubble('变得干干净净啦~')
      break
    case 'sleep':
      petStore.sleep()
      resetBubbleTimer()
      showBubble('zzZ... 晚安主人~')
      break
    case 'chat':
      openChat()
      break
    case 'settings':
      openSettings()
      break
    case 'quit':
      if (window.electronAPI) window.electronAPI.appQuit()
      break
  }
}

function onBubbleBubble(msg) {
  showBubble(msg, 5000)
}

onMounted(() => {
  petStore.init()
  startBubbleTimer(onBubbleBubble)

  // 启动时同步设置（getSettings 内部已通过同步 IPC 从文件读取）
  const initSettings = getSettings()
  lastModel = initSettings.model

  if (window.electronAPI) {
    window.electronAPI.onPetAction((event, data) => {
      if (!data) return
      switch (data.type) {
        case 'feed':
          petStore.feed()
          resetBubbleTimer()
          showBubble('谢谢主人~')
          break
        case 'clean':
          petStore.clean()
          resetBubbleTimer()
          showBubble('好干净呀~')
          break
        case 'sleep':
          petStore.sleep()
          resetBubbleTimer()
          showBubble('困了... 要睡觉了~')
          break
        case 'open-chat':
          openChat()
          break
        case 'open-settings':
          openSettings()
          break
      }
    })

    window.electronAPI.onWindowBlurred(() => {
      petStore.setInactive(true)
      miniInputVisible.value = false
    })
    window.electronAPI.onWindowFocused(() => {
      petStore.setInactive(false)
    })
    window.electronAPI.onContextMenuAction((event, action) => {
      onContextMenuAction(action)
    })
    window.electronAPI.onSettingsUpdated?.((event, settings) => {
      getSettings()
      // 只在 model 变化时清空聊天历史（切换模型后旧上下文可能不兼容）
      if (settings.model !== lastModel) {
        lastModel = settings.model
        chatStore.clearHistory()
      }
    })
  }

  setTimeout(() => {
    showBubble('hi~ 点我聊天哟', 4000)
  }, 1000)
})

onUnmounted(() => {
  stopBubbleTimer()
  petStore.destroy()
  if (bubbleDismissTimer) clearTimeout(bubbleDismissTimer)
  if (currentAbortController) currentAbortController.abort()
  stopSpeak()
})
</script>

<style>
.app-container {
  width: 100%;
  height: 100%;
  position: relative;
  background: transparent;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.app-container.chat-mode {
  background: rgba(255, 255, 255, 0.92);
  border-radius: 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
  overflow: hidden;
}

.pet-area {
  flex-shrink: 0;
  height: 200px;
}

.mini-input-wrap {
  flex-shrink: 0;
  margin: 0 10px 8px;
  display: flex;
  gap: 6px;
  z-index: 200;
  animation: slideUp 0.25s ease;
}

.mini-input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border: 1.5px solid rgba(102, 126, 234, 0.35);
  border-radius: 16px;
  font-size: 12px;
  outline: none;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  transition: border-color 0.2s, box-shadow 0.2s;
  font-family: inherit;
}

.mini-input:focus {
  border-color: #667eea;
  box-shadow: 0 2px 10px rgba(102, 126, 234, 0.25);
}

.mini-input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.mini-send {
  padding: 7px 9px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.2s;
  box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
}

.mini-send:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.mini-send:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mini-send svg {
  display: block;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
