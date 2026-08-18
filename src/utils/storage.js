const PREFIX = 'aipet:'

const DEFAULT_SETTINGS = {
  autoStart: false,
  alwaysOnTop: true,
  bubbleEnabled: true,
  bubbleFrequency: 'medium',
  bubbleAI: false,
  webSearch: false,
  ttsEnabled: false,
  ttsVoice: '',
  ttsStyle: 'cute',
  apiKey: '',   // 不硬编码：用户需在设置页填写，避免泄露到源码/打包文件中
  model: 'deepseek-v4-flash',
  petModel: 'hugeng',
  petName: '如烟'   // AI 角色名，可在设置页修改
}

function deepMerge(base, override) {
  const result = { ...base }
  for (const key of Object.keys(override)) {
    if (override[key] !== undefined && override[key] !== null) {
      result[key] = override[key]
    }
  }
  return result
}

export function loadData(key, defaultValue = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw === null) return defaultValue
    return JSON.parse(raw)
  } catch (e) {
    return defaultValue
  }
}

export function saveData(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch (e) {
    return false
  }
}

export function removeData(key) {
  try {
    localStorage.removeItem(PREFIX + key)
    return true
  } catch (e) {
    return false
  }
}

export function getSettings() {
  if (window.electronAPI && window.electronAPI.settingsLoadSync) {
    try {
      const synced = window.electronAPI.settingsLoadSync()
      if (synced) {
        const merged = deepMerge(DEFAULT_SETTINGS, synced)
        saveData('settings', merged)
        return merged
      }
    } catch (_) {
    }
  }

  const stored = loadData('settings', null)
  if (stored) {
    const merged = deepMerge(DEFAULT_SETTINGS, stored)
    if (JSON.stringify(merged) !== JSON.stringify(stored)) {
      saveData('settings', merged)
    }
    return merged
  }

  saveData('settings', DEFAULT_SETTINGS)
  return { ...DEFAULT_SETTINGS }
}

export function saveSettings(settings) {
  const merged = deepMerge(DEFAULT_SETTINGS, settings)
  saveData('settings', merged)
  return merged
}
