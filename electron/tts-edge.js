// Edge TTS 主进程封装：调用微软 Edge Read Aloud API 合成神经网络语音
// 必须在主进程（Node 运行时）跑——Read Aloud API 要求 Edge 浏览器 UA，浏览器环境会被拒，Node 不受影响
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts')

// 当前正在进行的合成实例，用于 stop 中断
let currentTTS = null

// 简单的 XML 转义，避免文本里的 <>&'"" 破坏 SSML
function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&apos;')
    .replace(/"/g, '&quot;')
}

// 在 Edge TTS rate 字符串基础上增加偏移量
// 例："+10%" + 25 = "+35%"，"-5%" + 25 = "+20%"，"+0%" + 25 = "+25%"
function addRateOffset(rate, offsetPercent) {
  if (typeof rate !== 'string') return rate
  const match = rate.match(/^([+-]?\d+(?:\.\d+)?)%$/)
  if (!match) return rate
  const current = parseFloat(match[1])
  const next = current + offsetPercent
  const sign = next >= 0 ? '+' : ''
  return `${sign}${next}%`
}

/**
 * 合成语音，返回 base64 编码的 MP3 音频
 * @param {Object} opts
 * @param {string} opts.text - 要朗读的文本
 * @param {string} opts.voice - Edge 音色 ShortName，如 zh-CN-XiaoyiNeural
 * @param {string|number} [opts.rate] - 语速，如 "+10%" / "-5%" / 1.0
 * @param {string} [opts.pitch] - 音调，如 "+10Hz" / "+5%" / "high"
 * @returns {Promise<string>} base64 MP3
 */
async function synthesize({ text, voice, rate, pitch }) {
  // 中断上一个未完成的合成
  if (currentTTS) {
    try { currentTTS.close() } catch (_) {}
    currentTTS = null
  }

  if (!text || !voice) throw new Error('text 和 voice 不能为空')

  const tts = new MsEdgeTTS()
  currentTTS = tts

  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)

  // 统一在用户设定的语速基础上 +25%（加快朗读节奏）
  const prosody = {}
  if (rate != null) prosody.rate = addRateOffset(rate, 25)
  if (pitch != null) prosody.pitch = pitch

  // toStream 返回 {audioStream}（非 Promise），audioStream 是 Node Readable
  const { audioStream } = tts.toStream(escapeXml(text), prosody)

  const chunks = []
  for await (const chunk of audioStream) {
    chunks.push(Buffer.from(chunk))
  }

  const buf = Buffer.concat(chunks)
  currentTTS = null

  if (!buf.length) throw new Error('合成结果为空')
  return buf.toString('base64')
}

/**
 * 中断当前合成
 */
function stop() {
  if (currentTTS) {
    try { currentTTS.close() } catch (_) {}
    currentTTS = null
  }
}

module.exports = { synthesize, stop }
