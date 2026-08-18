// Live2D 模型配置表
// 集中管理所有可用模型的元数据：路径、表情/动作映射、缩放、锚点
// 新增模型只需在此表追加一项，并在 public/live2d/ 放入模型文件

/**
 * @typedef {Object} ModelConfig
 * @property {string} id          - 模型唯一 ID（存到 settings.petModel）
 * @property {string} label       - 设置页显示名
 * @property {string} description - 一句话描述
 * @property {string} modelFile   - 相对 public/ 的 model.json 路径
 * @property {boolean} hasExpression - 是否支持表情切换
 * @property {Object} expressions - 表情映射：state -> expression name
 *   - happy / sad / shy / surprised / angry / helpless / idle
 * @property {Object} motions     - 动作映射：action -> { group, index }
 *   - happy / sleep / feed / clean / idle / click
 * @property {number} scale       - 缩放系数（不同模型尺寸差异大）
 * @property {number} anchorY     - 锚点 Y（1=底部对齐，0.5=居中）
 */

export const MODELS = [
  {
    id: 'hugeng',
    label: '小羹（古风少女）',
    description: '汉服少女，七个表情，最适合古风人设',
    modelFile: 'live2d/Hugeng/hugeng.model.json',
    hasExpression: true,
    expressions: {
      happy: 'kaixin.exp.json',
      sad: 'nanguo.exp.json',
      shy: 'haixiu.exp.json',
      surprised: 'chijing.exp.json',
      angry: 'shengqi.exp.json',
      helpless: 'wunai.exp.json',
      idle: 'idle.exp.json'
    },
    motions: {
      happy: { group: '', index: 0 },   // 点头
      sleep: { group: '', index: 2 },   // idle
      feed: { group: '', index: 0 },    // 点头
      clean: { group: '', index: 0 },   // 点头
      idle: { group: '', index: 2 },
      click: { group: '', index: 0 }
    },
    scale: 0.88,
    anchorY: 1
  },
  {
    id: 'shizuku',
    label: '雫（日系少女）',
    description: '经典 Shizuku，4 表情 + 6 动作，含音效',
    modelFile: 'live2d/Shizuku/shizuku.model.json',
    hasExpression: true,
    expressions: {
      happy: 'f01',
      sad: 'f03',
      shy: 'f03',
      surprised: 'f04',
      angry: 'f03',
      helpless: 'f04',
      idle: 'f02'
    },
    motions: {
      happy: { group: 'tap_body', index: 0 },
      sleep: { group: 'idle', index: 0 },
      feed: { group: 'tap_body', index: 0 },
      clean: { group: 'tap_body', index: 0 },
      idle: { group: 'idle', index: 0 },
      click: { group: 'flick_head', index: 0 }
    },
    scale: 0.88,
    anchorY: 1
  },
  {
    id: 'koharu',
    label: '小春（活泼少女）',
    description: '元气少女，9 个动作，无表情文件',
    modelFile: 'live2d/Koharu/koharu.model.json',
    hasExpression: false,
    expressions: {},
    motions: {
      happy: { group: '', index: 0 },
      sleep: { group: 'idle', index: 0 },
      feed: { group: '', index: 1 },
      clean: { group: '', index: 2 },
      idle: { group: 'idle', index: 0 },
      click: { group: '', index: 0 }
    },
    scale: 0.88,
    anchorY: 1
  },
  {
    id: 'haruto',
    label: '遥（少年）',
    description: '男性模型，9 个动作，无表情文件',
    modelFile: 'live2d/Haruto/haruto.model.json',
    hasExpression: false,
    expressions: {},
    motions: {
      happy: { group: '', index: 0 },
      sleep: { group: 'idle', index: 0 },
      feed: { group: '', index: 1 },
      clean: { group: '', index: 2 },
      idle: { group: 'idle', index: 0 },
      click: { group: '', index: 0 }
    },
    scale: 0.88,
    anchorY: 1
  },
  {
    id: 'wanko',
    label: '小狗汪可',
    description: '萌宠小狗，会摇尾巴，3 个动作组',
    modelFile: 'live2d/Wanko/wanko.model.json',
    hasExpression: false,
    expressions: {},
    motions: {
      happy: { group: 'tap_body', index: 0 },  // touch
      sleep: { group: 'idle', index: 0 },
      feed: { group: 'tap_body', index: 0 },
      clean: { group: 'shake', index: 0 },     // 摇
      idle: { group: 'idle', index: 0 },
      click: { group: 'tap_body', index: 0 }
    },
    scale: 0.85,
    anchorY: 1
  },
  {
    id: 'hijiki',
    label: '黑猫羊栖菜',
    description: '小黑猫，8 个动作，无表情文件',
    modelFile: 'live2d/Hijiki/hijiki.model.json',
    hasExpression: false,
    expressions: {},
    motions: {
      happy: { group: '', index: 0 },
      sleep: { group: 'idle', index: 0 },
      feed: { group: '', index: 1 },
      clean: { group: '', index: 2 },
      idle: { group: 'idle', index: 0 },
      click: { group: '', index: 0 }
    },
    scale: 0.88,
    anchorY: 1
  }
]

// 默认模型 ID
export const DEFAULT_MODEL_ID = 'hugeng'

// 按 id 查找模型配置，找不到回退到默认
export function getModelConfig(id) {
  return MODELS.find(m => m.id === id) || MODELS.find(m => m.id === DEFAULT_MODEL_ID)
}

// 状态 → 表情 key 映射（pet 状态值 -> 通用表情 key）
// 用于 currentExpression computed：根据 pet 状态返回通用表情 key，再由模型配置表翻译成具体表情名
export function stateToExpressionKey(petState) {
  if (!petState) return 'idle'
  if (petState.energy < 20) return 'idle'      // 困倦
  if (petState.hunger < 20) return 'sad'        // 饿→难过
  if (petState.cleanliness < 20) return 'helpless' // 脏→无奈
  if (petState.mood < 30) return 'sad'         // 低落
  if (petState.mood >= 70) return 'happy'      // 开心
  return 'idle'
}
