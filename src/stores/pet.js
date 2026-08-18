import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { loadData, saveData } from '../utils/storage'

const DECAY_INTERVAL = 5 * 60 * 1000

export const usePetStore = defineStore('pet', () => {
  const mood = ref(70)
  const hunger = ref(80)
  const cleanliness = ref(90)
  const energy = ref(85)
  const interactCount = ref(0)
  const birthTime = ref(Date.now())
  const inActive = ref(false)

  let decayTimer = null

  const stateLabel = computed(() => {
    if (mood.value >= 70) return '开心'
    if (mood.value >= 30) return '平静'
    return '低落'
  })

  const currentExpression = computed(() => {
    // 返回通用表情 key（happy/sad/shy/...），由模型配置表翻译成具体表情名
    // 这样切换模型时不需要改这里
    if (energy.value < 20) return 'idle'
    if (hunger.value < 20) return 'sad'
    if (cleanliness.value < 20) return 'helpless'
    if (mood.value < 30) return 'sad'
    if (mood.value >= 70) return 'happy'
    return 'idle'
  })

  function clamp(v, min = 0, max = 100) {
    return Math.max(min, Math.min(max, v))
  }

  function decay() {
    if (inActive.value) return

    let moodDecay = 1
    if (hunger.value < 20) moodDecay *= 2
    if (cleanliness.value < 20) moodDecay *= 1.5

    mood.value = clamp(mood.value - moodDecay)
    hunger.value = clamp(hunger.value - 1)
    cleanliness.value = clamp(cleanliness.value - 1)
    energy.value = clamp(energy.value - 1)

    persist()
  }

  function feed() {
    hunger.value = clamp(hunger.value + 40)
    mood.value = clamp(mood.value + 5)
    interactCount.value++
    persist()
  }

  function clean() {
    cleanliness.value = clamp(cleanliness.value + 50)
    mood.value = clamp(mood.value + 5)
    interactCount.value++
    persist()
  }

  function sleep() {
    energy.value = clamp(energy.value + 60)
    mood.value = clamp(mood.value + 3)
    interactCount.value++
    persist()
  }

  function pet() {
    mood.value = clamp(mood.value + 8)
    interactCount.value++
    persist()
  }

  function chatInteract() {
    mood.value = clamp(mood.value + 3)
    interactCount.value++
    persist()
  }

  function setInactive(v) {
    inActive.value = v
  }

  function playAction(name) {
    window.dispatchEvent(new CustomEvent('pet-action', { detail: { type: 'action', name } }))
  }

  function init() {
    const saved = loadData('pet_state', null)
    if (saved) {
      mood.value = saved.mood ?? 70
      hunger.value = saved.hunger ?? 80
      cleanliness.value = saved.cleanliness ?? 90
      energy.value = saved.energy ?? 85
      interactCount.value = saved.interactCount ?? 0
      birthTime.value = saved.birthTime ?? Date.now()
    }

    if (decayTimer) clearInterval(decayTimer)
    decayTimer = setInterval(decay, DECAY_INTERVAL)
  }

  function destroy() {
    if (decayTimer) {
      clearInterval(decayTimer)
      decayTimer = null
    }
    persist()
  }

  function persist() {
    saveData('pet_state', {
      mood: mood.value,
      hunger: hunger.value,
      cleanliness: cleanliness.value,
      energy: energy.value,
      interactCount: interactCount.value,
      birthTime: birthTime.value
    })
  }

  function getStateSnapshot() {
    return {
      mood: mood.value,
      hunger: hunger.value,
      cleanliness: cleanliness.value,
      energy: energy.value
    }
  }

  return {
    mood, hunger, cleanliness, energy, interactCount, stateLabel,
    currentExpression,
    init, destroy, feed, clean, sleep, pet, chatInteract,
    setInactive, playAction, getStateSnapshot
  }
})
