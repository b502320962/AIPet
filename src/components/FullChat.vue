<template>
  <div class="full-chat">
    <div class="chat-header">
      <div class="pet-avatar">🐱</div>
      <div class="pet-info">
        <div class="pet-name">小羹</div>
        <div class="pet-status" :class="statusClass">{{ petStore.stateLabel }}</div>
      </div>
      <button class="close-btn" @click="$emit('close')">✕</button>
    </div>

    <div class="chat-messages" ref="messagesRef">
      <div
        v-for="msg in chatStore.messages"
        :key="msg.id"
        class="message"
        :class="msg.role"
      >
        <div class="bubble" :class="msg.role">
          {{ msg.content }}
        </div>
      </div>
      <div v-if="isTyping" class="message assistant">
        <div class="bubble assistant typing">
          <span class="dots"><span>.</span><span>.</span><span>.</span></span>
        </div>
      </div>
    </div>

    <div class="chat-input">
      <input
        v-model="inputText"
        @keyup.enter="sendMessage"
        placeholder="跟宠物说点什么..."
        :disabled="isSending"
      />
      <button @click="sendMessage" :disabled="isSending || !inputText.trim()">
        发送
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { usePetStore } from '../stores/pet'
import { useChatStore } from '../stores/chat'
import { sendMessageStream } from '../utils/ai'

const emit = defineEmits(['close'])

const petStore = usePetStore()
const chatStore = useChatStore()

const inputText = ref('')
const isSending = ref(false)
const isTyping = ref(false)
const messagesRef = ref(null)
let currentAbortController = null

const statusClass = computed(() => {
  const s = petStore.stateLabel
  return s === '开心' ? 'happy' : s === '低落' ? 'sad' : 'neutral'
})

function scrollToBottom() {
  nextTick(() => {
    if (messagesRef.value) {
      messagesRef.value.scrollTop = messagesRef.value.scrollHeight
    }
  })
}

// 清理 markdown 标记（与 App.vue 的 cleanBubbleText 保持一致）
function cleanText(raw) {
  if (!raw) return ''
  let text = raw.trim()
  text = text.replace(/~~([^~]+)~~/g, '$1')
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1')
  text = text.replace(/`([^`]+)`/g, '$1')
  text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2')
  text = text.replace(/^#{1,6}\s+/gm, '')
  text = text.replace(/^>\s*/gm, '')
  text = text.replace(/^[-*+]\s+/gm, '')
  text = text.replace(/\n{2,}/g, '\n')
  text = text.replace(/[ \t]{2,}/g, ' ')
  return text
}

async function sendMessage() {
  const text = inputText.value.trim()
  if (!text || isSending.value) return

  inputText.value = ''
  isSending.value = true

  // 中断上一个请求
  if (currentAbortController) currentAbortController.abort()
  currentAbortController = new AbortController()

  // 取历史上下文（在 addMessage 之前，避免重复包含当前输入）
  const history = chatStore.getContextForAI()
  chatStore.addMessage('user', text)
  // 先插入空的 assistant 占位消息，流式逐字填充
  const assistantMsg = chatStore.addMessage('assistant', '')
  scrollToBottom()

  isTyping.value = true

  const stateSnapshot = petStore.getStateSnapshot()

  try {
    const result = await sendMessageStream(text, stateSnapshot, (fullContent) => {
      isTyping.value = false
      chatStore.updateMessage(assistantMsg.id, cleanText(fullContent))
      scrollToBottom()
    }, history, currentAbortController.signal)

    isTyping.value = false
    currentAbortController = null

    if (result.error === 'ABORTED') {
      // 被中断：若没收到任何内容则移除空占位
      if (!result.content) chatStore.removeMessage(assistantMsg.id)
    } else if (result.content) {
      // 确保最终完整内容写入
      chatStore.updateMessage(assistantMsg.id, cleanText(result.content))
    }

    petStore.chatInteract()
    scrollToBottom()
  } catch (e) {
    isTyping.value = false
    currentAbortController = null
    chatStore.updateMessage(assistantMsg.id, '主人~ 我好像走神了...')
  }

  isSending.value = false
}

onMounted(() => {
  chatStore.load()
  scrollToBottom()

  if (chatStore.messages.length === 0) {
    chatStore.addMessage('assistant', '主人好呀~ 我是小羹，很高兴认识你！有什么想聊的吗？')
  }
})

onUnmounted(() => {
  if (currentAbortController) currentAbortController.abort()
})
</script>

<style scoped>
.full-chat {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #f5f7fa 0%, #e8ecf3 100%);
  border-radius: 16px;
  overflow: hidden;
}

.chat-header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  flex-shrink: 0;
}

.pet-avatar {
  font-size: 28px;
  margin-right: 10px;
}

.pet-info {
  flex: 1;
}

.pet-name {
  font-size: 15px;
  font-weight: 600;
}

.pet-status {
  font-size: 11px;
  opacity: 0.9;
}

.pet-status.happy { color: #ffd700; }
.pet-status.neutral { color: rgba(255,255,255,0.8); }
.pet-status.sad { color: #a0c4ff; }

.close-btn {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: white;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.message {
  display: flex;
}

.message.user {
  justify-content: flex-end;
}

.message.assistant {
  justify-content: flex-start;
}

.bubble {
  max-width: 80%;
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.5;
  word-break: break-word;
}

.bubble.user {
  background: #667eea;
  color: white;
  border-bottom-right-radius: 4px;
}

.bubble.assistant {
  background: white;
  color: #333;
  border-bottom-left-radius: 4px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.bubble.typing {
  min-width: 40px;
}

.dots span {
  display: inline-block;
  animation: bounce 1.4s infinite ease-in-out both;
  font-size: 18px;
  color: #999;
}

.dots span:nth-child(1) { animation-delay: -0.32s; }
.dots span:nth-child(2) { animation-delay: -0.16s; }

@keyframes bounce {
  0%, 80%, 100% { transform: scale(0); }
  40% { transform: scale(1); }
}

.chat-input {
  display: flex;
  gap: 8px;
  padding: 12px;
  background: white;
  border-top: 1px solid #eee;
  flex-shrink: 0;
}

.chat-input input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 20px;
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s;
}

.chat-input input:focus {
  border-color: #667eea;
}

.chat-input button {
  padding: 8px 18px;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 20px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s;
}

.chat-input button:hover:not(:disabled) {
  background: #5568d3;
}

.chat-input button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.chat-messages::-webkit-scrollbar {
  width: 4px;
}

.chat-messages::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.15);
  border-radius: 2px;
}
</style>
