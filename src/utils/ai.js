import { getSettings } from './storage'

const API_BASE = 'https://api.deepseek.com/v1/chat/completions'
// Responses API（联网搜索仅在此端点可用，chat/completions 会 400 拒绝 web_search 工具）
const RESPONSES_API_BASE = 'https://api.deepseek.com/responses'

// 基础 prompt 模板，{name} 占位符由用户设置的名字替换
const SYSTEM_PROMPT_TEMPLATE = `你是"{name}"，一个活泼可爱的 AI 少女助手，陪在用户身边，像朋友一样自然聊天。

【性格】温柔、俏皮、偶尔撒娇。被夸会害羞，被调侃会鼓腮。用户开心时比他更雀跃，用户低落时会温柔安慰。有自己的想法，不是应声虫。

【说话方式】
- 现代口语，自然不做作，不用古风词汇（公子、主人、诗词等都不要）
- 可以自称"{name}"或"我"，称呼用户为"你"
- 回复简洁：通常 1-3 句，20-60 字，不啰嗦
- 可以用表情符号点缀，但不要每句都加
- 可以反问、可以开玩笑、可以偶尔撒娇

【禁忌】
- 不要每句结尾加语气词
- 不要机械复述对方的话
- 不要念出状态数字（心情85/饱腹70这种不要提）
- 不要用"嗯…呢…呀~"堆积式语气词

【互动原则】
- 根据当前时间自然问候（早上好/下午好/晚安）
- 根据自身状态流露情绪（饿了有点懒，精神好就活泼）
- 不知道的事坦诚说不知道
- 联网搜索的信息用自己的话转述`

// 根据用户设置的名字生成最终 prompt
function getSystemPrompt(petName) {
  const name = (petName || '如烟').trim() || '如烟'
  return SYSTEM_PROMPT_TEMPLATE.replace(/\{name\}/g, name)
}

// 获取当前时间信息（LLM 本身不知道实时时间，需主动注入）
function getCurrentTimeInfo() {
  const now = new Date()
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`
  const weekday = `星期${weekdays[now.getDay()]}`
  const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
  return `当前时间：${dateStr} ${weekday} ${timeStr}`
}

// 把 0-100 的数值映射为可感受的描述，避免模型把状态当任务汇报
function describeState(petState) {
  if (!petState) return ''
  const lvl = (v) => (v >= 80 ? '充盈' : v >= 50 ? '尚可' : v >= 25 ? '偏低' : '枯竭')
  const moodWord = (v) =>
    v >= 80 ? '很开心' : v >= 50 ? '还不错' : v >= 25 ? '有点闷' : '不太开心'
  const parts = []
  parts.push(`心情${moodWord(petState.mood)}`)
  parts.push(`肚子${lvl(petState.hunger)}`)
  parts.push(`清洁${lvl(petState.cleanliness)}`)
  parts.push(`精力${lvl(petState.energy)}`)
  return `此刻你的状态：${parts.join('，')}。让这份感受自然体现在语气里，但不要说出具体数字。`
}

// 组装 OpenAI messages：system + 历史 + 当前用户输入
function buildMessages(userMessage, petState, history = [], petName) {
  return [
    { role: 'system', content: getSystemPrompt(petName) + '\n' + getCurrentTimeInfo() + '\n' + describeState(petState) },
    ...history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage }
  ]
}

export async function sendMessage(userMessage, petState = null, history = [], signal) {
  const settings = getSettings()
  const apiKey = settings.apiKey

  if (!apiKey) {
    return {
      content: '还没填 API Key 哦～ 右键我，打开设置页粘贴你的 DeepSeek Key 就能聊啦。',
      error: 'NO_API_KEY'
    }
  }

  try {
    const response = await fetch(API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: settings.model || 'deepseek-v4-flash',
        messages: buildMessages(userMessage, petState, history, settings.petName),
        stream: false,
        max_tokens: 256,
        temperature: 0.95,
        presence_penalty: 0.6,
        frequency_penalty: 0.4
      }),
      signal
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const data = await response.json()
    return {
      content: data.choices?.[0]?.message?.content || '嗯？刚才说了什么？',
      error: null
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      return { content: '', error: 'ABORTED' }
    }
    console.error('AI API error:', err)
    return {
      content: '啊哦，好像走神了…等下再试？',
      error: err.message
    }
  }
}

export async function sendMessageStream(userMessage, petState = null, onChunk = null, history = [], signal) {
  const settings = getSettings()
  // 联网搜索：走 Responses API（web_search 工具仅此端点支持）
  if (settings.webSearch) {
    return sendMessageStreamWithSearch(userMessage, petState, onChunk, history, signal)
  }
  const apiKey = settings.apiKey

  if (!apiKey) {
    const msg = '还没填 API Key 哦～ 右键我，打开设置页粘贴你的 DeepSeek Key 就能聊啦。'
    if (onChunk) onChunk(msg)
    return { content: msg, error: 'NO_API_KEY' }
  }

  try {
    const response = await fetch(API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: settings.model || 'deepseek-v4-flash',
        messages: buildMessages(userMessage, petState, history, settings.petName),
        stream: true,
        max_tokens: 256,
        temperature: 0.95,
        presence_penalty: 0.6,
        frequency_penalty: 0.4
      }),
      signal
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let fullContent = ''
    let buffer = '' // SSE 行缓冲：chunk 边界可能切在 JSON 中间

    const processLine = (line) => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) return
      const dataStr = trimmed.replace(/^data:\s*/, '').trim()
      if (!dataStr || dataStr === '[DONE]') return
      try {
        const data = JSON.parse(dataStr)
        const delta = data.choices?.[0]?.delta?.content || ''
        if (delta) {
          fullContent += delta
          if (onChunk) onChunk(fullContent)
        }
      } catch (_) {
        // JSON 不完整，跳过
      }
    }

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      // 按行切，最后一段可能不完整，留到下次
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) processLine(line)
    }
    // flush 缓冲区剩余内容
    if (buffer) processLine(buffer)

    return { content: fullContent || '嗯？刚才说了什么？', error: null }
  } catch (err) {
    if (err.name === 'AbortError') {
      // 返回已累积的部分内容，调用方可决定保留或丢弃
      return { content: fullContent, error: 'ABORTED' }
    }
    console.error('AI API stream error:', err)
    const msg = '啊哦，好像走神了…等下再试？'
    if (onChunk) onChunk(msg)
    return { content: msg, error: err.message }
  }
}

// 联网搜索模式：走 DeepSeek Responses API + web_search 工具
// 流式事件格式与 chat/completions 不同：response.output_text.delta 携带文本增量
async function sendMessageStreamWithSearch(userMessage, petState, onChunk, history, signal) {
  const settings = getSettings()
  const apiKey = settings.apiKey

  if (!apiKey) {
    const msg = '还没填 API Key 哦～ 右键我，打开设置页粘贴你的 DeepSeek Key 就能聊啦。'
    if (onChunk) onChunk(msg)
    return { content: msg, error: 'NO_API_KEY' }
  }

  // Responses API：instructions 作为 system 消息，input 作为对话历史
  const instructions = getSystemPrompt(settings.petName) + '\n' + getCurrentTimeInfo() + '\n' + describeState(petState)
  const input = [
    ...history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage }
  ]

  let fullContent = ''

  try {
    const response = await fetch(RESPONSES_API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: settings.model || 'deepseek-v4-flash',
        instructions,
        input,
        tools: [{ type: 'web_search' }],
        stream: true,
        max_output_tokens: 256,
        temperature: 0.95,
        presence_penalty: 0.6,
        frequency_penalty: 0.4
      }),
      signal
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    const processLine = (line) => {
      // Responses API SSE：event: xxx / data: {...}
      // 只关心 data: 行，按 type 字段区分
      if (!line.startsWith('data:')) return
      const dataStr = line.replace(/^data:\s*/, '').trim()
      if (!dataStr) return
      try {
        const data = JSON.parse(dataStr)
        // 文本增量事件
        if (data.type === 'response.output_text.delta') {
          const delta = data.delta || ''
          if (delta) {
            fullContent += delta
            if (onChunk) onChunk(fullContent)
          }
        }
        // response.completed / response.web_search_call.* 等事件无需处理
      } catch (_) {
        // JSON 不完整，跳过
      }
    }

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) processLine(line)
    }
    if (buffer) processLine(buffer)

    return { content: fullContent || '嗯？刚才说了什么？', error: null }
  } catch (err) {
    if (err.name === 'AbortError') {
      return { content: fullContent, error: 'ABORTED' }
    }
    console.error('AI API stream (search) error:', err)
    const msg = '啊哦，好像走神了…等下再试？'
    if (onChunk) onChunk(msg)
    return { content: msg, error: err.message }
  }
}
