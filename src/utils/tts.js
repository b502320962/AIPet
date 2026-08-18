// 语音朗读工具
// 优先使用 Edge TTS（微软在线神经网络语音，音质接近真人，需联网）
// 失败或不可用时回退到 Web Speech API（Windows 系统自带语音）

// 语音风格预设
// rate/pitch 保留给 Web Speech 回退用；edgeVoice/edgeRate/edgePitch 给 Edge TTS 用
// Edge rate 用百分比字符串（"+10%"=快10%），pitch 同理
// 注：所有语速已整体调快 1.25 倍
export const TTS_STYLES = {
  cute:    { label: '🎀 可爱', pitch: 1.5, rate: 1.15, desc: '萝莉音，俏皮活泼',
             edgeVoice: 'zh-CN-XiaoyiNeural',    edgeRate: '+6%',  edgePitch: '+15%' },
  lively:  { label: '✨ 活泼', pitch: 1.3, rate: 1.31, desc: '少女音，明朗轻快',
             edgeVoice: 'zh-CN-XiaochenNeural',  edgeRate: '+13%', edgePitch: '+10%' },
  gentle:  { label: '🌙 温柔', pitch: 1.15, rate: 1.06, desc: '轻声细语，舒缓柔和',
             edgeVoice: 'zh-CN-XiaoxiaoNeural',  edgeRate: '-6%',  edgePitch: '+0%' },
  normal:  { label: '🎤 标准', pitch: 1.0, rate: 1.25, desc: '中性默认，自然平稳',
             edgeVoice: 'zh-CN-XiaohanNeural',   edgeRate: '+0%',  edgePitch: '+0%' }
}

// 根据风格名获取参数（未知风格回退到可爱风）
export function getStyleParams(styleName) {
  return TTS_STYLES[styleName] || TTS_STYLES.cute
}

// Edge TTS 可用音色列表（设置页可选展示）
export const EDGE_VOICES = [
  { name: 'zh-CN-XiaoyiNeural',    label: '晓伊（活泼少女）' },
  { name: 'zh-CN-XiaochenNeural', label: '晓辰（活力女声）' },
  { name: 'zh-CN-XiaoxiaoNeural',  label: '晓晓（温柔女声）' },
  { name: 'zh-CN-XiaohanNeural',   label: '晓涵（温暖中性）' },
  { name: 'zh-CN-XiaomengNeural', label: '晓梦（甜美少女）' },
  { name: 'zh-CN-XiaomoNeural',   label: '晓墨（成熟女声）' },
  { name: 'zh-CN-XiaoruiNeural',  label: '晓瑞（沉稳女声）' },
  { name: 'zh-CN-XiaoshuangNeural', label: '晓双（童声）' },
  { name: 'zh-CN-YunxiNeural',    label: '云希（少年男声）' },
  { name: 'zh-CN-YunyangNeural',  label: '云扬（专业男声）' }
]

let cachedVoices = []
let voicesLoaded = false

// Web Speech API 在首次调用 getVoices() 时可能返回空数组，需监听 voiceschanged 事件
function ensureVoicesLoaded() {
  return new Promise((resolve) => {
    if (voicesLoaded) {
      resolve(cachedVoices)
      return
    }
    if (!('speechSynthesis' in window)) {
      voicesLoaded = true
      resolve([])
      return
    }
    const initial = window.speechSynthesis.getVoices()
    if (initial.length > 0) {
      cachedVoices = initial
      voicesLoaded = true
      resolve(initial)
      return
    }
    let resolved = false
    const handler = () => {
      if (resolved) return
      resolved = true
      cachedVoices = window.speechSynthesis.getVoices()
      voicesLoaded = true
      window.speechSynthesis.removeEventListener('voiceschanged', handler)
      resolve(cachedVoices)
    }
    window.speechSynthesis.addEventListener('voiceschanged', handler)
    setTimeout(() => {
      if (resolved) return
      resolved = true
      cachedVoices = window.speechSynthesis.getVoices()
      voicesLoaded = true
      window.speechSynthesis.removeEventListener('voiceschanged', handler)
      resolve(cachedVoices)
    }, 1000)
  })
}

// 获取可用中文语音列表（Web Speech，设置页兼容用）
export async function getChineseVoices() {
  const voices = await ensureVoicesLoaded()
  return voices.filter(v => v.lang && v.lang.toLowerCase().startsWith('zh'))
}

// 是否支持语音朗读：Edge TTS 可用 或 Web Speech 可用
export function isTTSSupported() {
  const edgeOk = typeof window !== 'undefined' && window.electronAPI && window.electronAPI.ttsSpeak
  const webOk = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined'
  return edgeOk || webOk
}

// 当前是否正在朗读
export function isSpeaking() {
  if (currentAudio && !currentAudio.paused) return true
  if ('speechSynthesis' in window) return window.speechSynthesis.speaking
  return false
}

let currentAudio = null  // HTMLAudioElement，用于 Edge TTS 播放

// 朗读文本
// opts:
//   { edgeVoice, edgeRate, edgePitch } - Edge TTS 参数（优先）
//   { voice, rate, pitch, volume }      - Web Speech 参数（回退）
export async function speak(text, opts = {}) {
  if (!text) return
  // 清理文本：去掉 emoji 和多余空白
  const cleanText = String(text)
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{20D0}-\u{20FF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleanText) return

  // 先停掉当前朗读（Edge 和 Web Speech 都停）
  await stopSpeak()

  // 优先走 Edge TTS（主进程合成，音质远优于系统语音）
  if (window.electronAPI && window.electronAPI.ttsSpeak && opts.edgeVoice) {
    try {
      const result = await window.electronAPI.ttsSpeak({
        text: cleanText,
        voice: opts.edgeVoice,
        rate: opts.edgeRate,
        pitch: opts.edgePitch
      })
      if (result && result.ok && result.data) {
        const mime = result.format === 'mp3' ? 'audio/mp3' : 'audio/webm'
        const audio = new Audio(`data:${mime};base64,${result.data}`)
        currentAudio = audio
        audio.onended = () => { if (currentAudio === audio) currentAudio = null }
        audio.onerror = () => { if (currentAudio === audio) currentAudio = null }
        await audio.play()
        return
      }
      // Edge 合成失败，落到下面的 Web Speech 回退
      console.warn('Edge TTS returned no data, falling back to Web Speech:', result?.error)
    } catch (e) {
      console.warn('Edge TTS failed, falling back to Web Speech:', e)
    }
  }

  // 回退：Web Speech API
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') return
  window.speechSynthesis.cancel()
  await ensureVoicesLoaded()

  const utterance = new SpeechSynthesisUtterance(cleanText)
  if (opts.voice) {
    utterance.voice = opts.voice
  } else if (cachedVoices.length > 0) {
    const zhVoice = cachedVoices.find(v => v.lang && v.lang.toLowerCase().startsWith('zh'))
    if (zhVoice) utterance.voice = zhVoice
  }
  utterance.lang = utterance.voice?.lang || 'zh-CN'
  utterance.rate = opts.rate ?? 1
  utterance.pitch = opts.pitch ?? 1
  utterance.volume = opts.volume ?? 1

  utterance.onerror = (e) => {
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      console.warn('TTS error:', e.error)
    }
  }

  window.speechSynthesis.speak(utterance)
}

// 停止朗读
export async function stopSpeak() {
  // 停 Edge TTS 播放
  if (currentAudio) {
    try {
      currentAudio.pause()
      currentAudio.currentTime = 0
    } catch (_) {}
    currentAudio = null
  }
  // 通知主进程中断合成
  if (window.electronAPI && window.electronAPI.ttsStop) {
    try { await window.electronAPI.ttsStop() } catch (_) {}
  }
  // 停 Web Speech
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

// 按 voice name 查找语音对象（Web Speech，设置页兼容用）
export async function findVoiceByName(name) {
  if (!name) return null
  const voices = await ensureVoicesLoaded()
  return voices.find(v => v.name === name) || null
}
