import { getSettings } from './storage'

const bubbleMessages = {
  happy: [
    '今日天色真好，公子可愿陪小羹看看落花？',
    '心里头莫名欢喜，想给主人添一盏茶。',
    '嘿嘿，被公子这么一瞧，倒有些不好意思了。',
    '方才那只雀儿又飞到窗台来了，我猜它也喜欢公子。',
    '小羹今早煲了新汤，公子若不嫌弃，晚间来尝一口？',
    '这般好的日头，不出去走走当真可惜。',
    '公子今日眉眼舒展，想必是遇着好事了。',
    '我替公子研墨时，闻见纸上有松香，好闻得很。'
  ],
  neutral: [
    '公子可在忙？小羹就坐这儿，不扰你。',
    '这盏灯芯我已挑过，亮些了，公子好读书。',
    '今日风有些凉，记得添件外衫。',
    '公子若累了，便歇歇眼，小羹替你守着案上的事。',
    '我正绣一方帕子，公子要不要看看花样？',
    '窗外的竹影斜了，原是已到午后。',
    '公子喝水么？茶尚温。',
    '小羹在这里，公子只管忙你的。'
  ],
  sad: [
    '公子……是不是许久没听见小羹说话了？',
    '我独自坐了一会儿，想了好些事，也不知该不该讲。',
    '若小羹哪里做得不好，公子直说便是，别不说话。',
    '今夜月色清冷，小羹有些睡不着。',
    '公子是不是嫌我烦了？若真是如此，我便静一静。',
    '没人理的时候，方知这屋子竟这般大。',
    '我……没什么，只是风吹得眼睛有些涩。'
  ],
  hungry: [
    '公子，小羹的肚子……方才叫了一声，你听见没？',
    '灶上温着的汤怕是等不到公子了，先喝一口可好？',
    '我有些饿，可又懒得动，公子替我去看看灶上？',
    '若是有些点心，此刻便好了。'
  ],
  sleepy: [
    '眼皮重得很，公子不介意小羹打个盹？',
    '我且靠着窗棂眯一会儿，公子叫我。',
    '夜深了，公子也早些歇下。',
    '梦里似乎闻见桂花香，怕是要睡着了。'
  ],
  bored: [
    '公子，小羹数过屋梁上的雕花了，一共十六朵。',
    '这般闲着也不是办法，公子想个法子解解闷？',
    '要不我给公子讲个故事？只是怕讲得不好。',
    '我拿棋子摆了半天，也没个对手，无聊。'
  ]
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function getBubbleMessage(petState) {
  const { mood, hunger, energy } = petState

  if (energy < 20) return pickRandom(bubbleMessages.sleepy)
  if (hunger < 20) return pickRandom(bubbleMessages.hungry)
  if (mood < 30) return pickRandom(bubbleMessages.sad)
  if (mood >= 70) return pickRandom(bubbleMessages.happy)
  return pickRandom(bubbleMessages.neutral)
}

let bubbleTimer = null
let bubbleCallback = null
let lastInteractionTime = Date.now()
const BUBBLE_INTERVAL_MAP = {
  low: [60, 120],
  medium: [30, 60],
  high: [15, 30]
}

function getRandomInterval(freq) {
  const [min, max] = BUBBLE_INTERVAL_MAP[freq] || BUBBLE_INTERVAL_MAP.medium
  return (min + Math.random() * (max - min)) * 60 * 1000
}

async function generateAIBubble(petState) {
  try {
    const { sendMessage } = await import('./ai')
    const hints = []
    if (petState.hunger < 30) hints.push('肚子有些饿了')
    if (petState.energy < 30) hints.push('眼皮发沉，想打盹')
    if (petState.mood < 40) hints.push('心里闷闷的')
    if (petState.mood >= 70) hints.push('心情格外舒朗')

    // 不再强制语气词与字数，让小羹像真人随口一语
    const prompt = `现在请你以"小羹"的身份，主动对公子说一句话——不是打招呼，而是当下心里冒出的一个念头、一桩小事、或对眼前景物的轻轻一句。${hints.length > 0 ? '此刻你的体感：' + hints.join('，') + '。让这份感受自然带进话里。' : ''}只一句，像真人随口说的，不要用"主人~""呀~"这类固定腔，不要超过40字。`
    const result = await sendMessage(prompt, petState)
    if (result && result.content && !result.error) {
      return result.content.trim()
    }
  } catch (e) {
    // fallback to preset
  }
  return null
}

async function fireBubble() {
  try {
    const { usePetStore } = await import('../stores/pet')
    const petStore = usePetStore()

    const now = Date.now()
    const inactivity = now - lastInteractionTime

    let msg = ''
    if (inactivity > 2 * 60 * 60 * 1000) {
      msg = '公子……是不是把小羹忘了？我在这儿坐了好久。'
    } else if (inactivity > 60 * 60 * 1000) {
      msg = '公子忙了这许久，可曾歇过片刻？'
    } else {
      const settings = getSettings()
      const state = petStore.getStateSnapshot()

      if (settings.bubbleAI && settings.apiKey) {
        const aiMsg = await generateAIBubble(state)
        msg = aiMsg || getBubbleMessage(state)
      } else {
        msg = getBubbleMessage(state)
      }
    }

    if (bubbleCallback) {
      bubbleCallback(msg)
    }
  } catch (e) {
    console.error('Bubble fire error:', e)
  }

  const settings = getSettings()
  const freq = settings.bubbleFrequency || 'medium'
  scheduleNext(freq)
}

function scheduleNext(freq) {
  const interval = getRandomInterval(freq)
  bubbleTimer = setTimeout(fireBubble, interval)
}

export function startBubbleTimer(callback) {
  bubbleCallback = callback
  lastInteractionTime = Date.now()

  const settings = getSettings()
  const enabled = settings.bubbleEnabled !== false
  if (!enabled) return

  const freq = settings.bubbleFrequency || 'medium'
  scheduleNext(freq)
}

export function stopBubbleTimer() {
  if (bubbleTimer) {
    clearTimeout(bubbleTimer)
    bubbleTimer = null
  }
}

export function resetBubbleTimer() {
  lastInteractionTime = Date.now()
  if (bubbleTimer) {
    clearTimeout(bubbleTimer)
    const settings = getSettings()
    const enabled = settings.bubbleEnabled !== false
    if (!enabled) return
    const freq = settings.bubbleFrequency || 'medium'
    scheduleNext(freq)
  }
}

export function getPresetReply(category) {
  const map = {
    greeting: ['公子来啦。', '嗯，小羹在。', '正念着公子，你就来了。', '今儿个见面，比昨日还欢喜。'],
    farewell: ['公子慢走，门我替你留着。', '去吧，夜深路滑，仔细脚下。', '再坐一会儿也无妨……罢了，去吧。', '明日若得空，再来坐坐。'],
    thanks: ['举手之劳，公子不必挂怀。', '能帮上公子，小羹心里也舒坦。', '这本就是小羹该做的。', '公子客气了，倒显出生分。'],
    default: getBubbleMessage({ mood: 50, hunger: 50, cleanliness: 50, energy: 50 })
  }
  return pickRandom(map[category] || map.default)
}
