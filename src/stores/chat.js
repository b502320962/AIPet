import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { loadData, saveData } from '../utils/storage'

const MAX_HISTORY = 10

export const useChatStore = defineStore('chat', () => {
  const messages = ref([])

  const recentMessages = computed(() => {
    return messages.value.slice(-MAX_HISTORY)
  })

  function addMessage(role, content) {
    const msg = {
      role,
      content,
      timestamp: Date.now(),
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }
    messages.value.push(msg)
    if (messages.value.length > MAX_HISTORY * 2) {
      messages.value = messages.value.slice(-MAX_HISTORY * 2)
    }
    persist()
    return msg
  }

  function clearMessages() {
    messages.value = []
    persist()
  }

  // 流式更新某条消息内容（用于 FullChat 逐字显示）
  function updateMessage(id, content) {
    const msg = messages.value.find(m => m.id === id)
    if (msg) msg.content = content
  }

  // 删除某条消息（用于 abort 后清理空占位）
  function removeMessage(id) {
    const idx = messages.value.findIndex(m => m.id === id)
    if (idx !== -1) messages.value.splice(idx, 1)
  }

  function getContextForAI() {
    return recentMessages.value.map(m => ({
      role: m.role,
      content: m.content
    }))
  }

  function load() {
    const saved = loadData('chat_history', null)
    if (saved && Array.isArray(saved)) {
      messages.value = saved
    }
  }

  function persist() {
    saveData('chat_history', messages.value)
  }

  return {
    messages, recentMessages,
    addMessage, updateMessage, removeMessage, clearMessages, getContextForAI, load
  }
})
