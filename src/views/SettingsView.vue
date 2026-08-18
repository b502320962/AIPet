<template>
  <div class="settings-page">
    <header class="settings-header">
      <div class="header-left">
        <span class="icon">⚙️</span>
        <h2>AiPet 设置</h2>
      </div>
      <button class="close-btn" @click="onClose" title="关闭">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <path d="M6 6l12 12M18 6L6 18"/>
        </svg>
      </button>
    </header>

    <main class="settings-content">
      <!-- AI 对话设置 -->
      <section class="card">
        <div class="card-head">
          <span class="card-icon">🤖</span>
          <h3>AI 对话设置</h3>
        </div>

        <div class="field">
          <label>API Key</label>
          <div class="input-with-toggle">
            <input
              v-model="form.apiKey"
              :type="showApiKey ? 'text' : 'password'"
              placeholder="请输入 DeepSeek API Key"
              autocomplete="off"
            />
            <button class="eye-btn" @click="showApiKey = !showApiKey" :title="showApiKey ? '隐藏' : '显示'">
              <svg v-if="!showApiKey" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a20.6 20.6 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a20.6 20.6 0 0 1-3.17 4.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
                <path d="M1 1l22 22"/>
              </svg>
            </button>
          </div>
          <p class="hint">
            前往 <a href="https://platform.deepseek.com/api_keys" target="_blank">DeepSeek 平台</a> 获取 API Key
          </p>
        </div>

        <div class="field">
          <label>AI 模型</label>
          <div class="model-options">
            <button
              class="model-btn"
              :class="{ active: form.model === 'deepseek-v4-flash' }"
              @click="form.model = 'deepseek-v4-flash'"
            >
              <div class="model-title">⚡ DeepSeek-V4-Flash</div>
              <div class="model-desc">快速高效，日常对话首选</div>
            </button>
            <button
              class="model-btn"
              :class="{ active: form.model === 'deepseek-v4-pro' }"
              @click="form.model = 'deepseek-v4-pro'"
            >
              <div class="model-title">🌟 DeepSeek-V4-Pro</div>
              <div class="model-desc">旗舰推理，复杂任务更强</div>
            </button>
          </div>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">🌐 联网搜索</span>
            <span class="row-sub">让小羹能查实时信息（天气、新闻等），响应会慢 2-5 秒</span>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="form.webSearch" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">🔊 语音朗读</span>
            <span class="row-sub">AI 回复完成后自动朗读（在线神经网络语音，需联网）</span>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="form.ttsEnabled" :disabled="!ttsSupported" />
            <span class="slider"></span>
          </label>
        </div>

        <div v-if="form.ttsEnabled && ttsSupported" class="field">
          <label>朗读语音</label>
          <select v-model="form.ttsVoice" class="select-input">
            <option value="">系统默认中文语音</option>
            <option v-for="v in chineseVoices" :key="v.name" :value="v.name">
              {{ v.name }} ({{ v.lang }})
            </option>
          </select>

          <label style="margin-top: 10px;">语音风格</label>
          <div class="voice-style-options">
            <button
              v-for="(s, key) in ttsStyles"
              :key="key"
              class="model-btn voice-style-btn"
              :class="{ active: form.ttsStyle === key }"
              @click="form.ttsStyle = key"
            >
              <div class="model-title">{{ s.label }}</div>
              <div class="model-desc">{{ s.desc }}</div>
            </button>
          </div>

          <button class="test-voice-btn" @click="testVoice" :disabled="!ttsSupported">
            试听当前风格
          </button>
          <p v-if="!ttsSupported" class="hint" style="color:#ff6b6b;">
            当前环境不支持语音朗读（Edge TTS 与 Web Speech 均不可用）
          </p>
          <p v-else class="hint" style="color:#8a8a8a;">
            优先使用 Edge TTS 在线神经网络语音，合成失败时回退到系统语音。
          </p>
        </div>
      </section>

      <!-- AI 名字 -->
      <section class="card">
        <div class="card-head">
          <span class="card-icon">✨</span>
          <h3>AI 名字</h3>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">给它起个名字</span>
            <span class="row-sub">AI 会用这个名字自称（修改后新对话生效）</span>
          </div>
          <input
            type="text"
            v-model="form.petName"
            class="text-input"
            maxlength="10"
            placeholder="如烟"
          />
        </div>
      </section>

      <!-- 模型选择 -->
      <section class="card">
        <div class="card-head">
          <span class="card-icon">🎭</span>
          <h3>模型选择</h3>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">宠物形象</span>
            <span class="row-sub">点击切换不同的 Live2D 模型，保存后立即生效</span>
          </div>
        </div>

        <div class="voice-style-options">
          <button
            v-for="m in petModels"
            :key="m.id"
            class="model-btn voice-style-btn"
            :class="{ active: form.petModel === m.id }"
            @click="form.petModel = m.id"
          >
            <div class="model-title">{{ m.label }}</div>
            <div class="model-desc">{{ m.description }}</div>
          </button>
        </div>
        <p class="hint" style="color:#8a8a8a;">
          不同模型表情/动作数不同；Koharu/Haruto/Wanko/Hijiki 无独立表情文件，仅动作。
        </p>
      </section>

      <!-- 互动设置 -->
      <section class="card">
        <div class="card-head">
          <span class="card-icon">💬</span>
          <h3>互动设置</h3>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">主动冒泡</span>
            <span class="row-sub">宠物会随机发送心情气泡</span>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="form.bubbleEnabled" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">冒泡频率</span>
            <span class="row-sub">随机弹出对话的间隔</span>
          </div>
          <select v-model="form.bubbleFrequency" class="select">
            <option value="low">🐢 低（60–120 分钟）</option>
            <option value="medium">🐰 中（30–60 分钟）</option>
            <option value="high">🐇 高（15–30 分钟）</option>
          </select>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">AI 主动气泡</span>
            <span class="row-sub">用 AI 生成更自然的气泡内容（需配置 API Key）</span>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="form.bubbleAI" />
            <span class="slider"></span>
          </label>
        </div>
      </section>

      <!-- 桌面设置 -->
      <section class="card">
        <div class="card-head">
          <span class="card-icon">🖥️</span>
          <h3>桌面设置</h3>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">开机自启动</span>
            <span class="row-sub">登录系统时自动启动宠物</span>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="form.autoStart" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="row">
          <div class="row-label">
            <span class="row-title">始终置顶</span>
            <span class="row-sub">宠物窗口一直显示在最前面</span>
          </div>
          <label class="switch">
            <input type="checkbox" v-model="form.alwaysOnTop" />
            <span class="slider"></span>
          </label>
        </div>
      </section>

      <!-- 关于 -->
      <section class="card about-card">
        <div class="about-content">
          <div class="about-logo">🐱</div>
          <div>
            <div class="about-name">AiPet</div>
            <div class="about-version">v1.0.0</div>
          </div>
        </div>
        <div class="about-desc">一只陪你日常的可爱桌面电子宠物</div>
      </section>
    </main>

    <footer class="settings-footer">
      <div v-if="saveMsg" class="save-msg" :class="{ ok: saveMsgOk, err: !saveMsgOk }">{{ saveMsg }}</div>
      <div class="footer-actions">
        <button class="btn btn-ghost" @click="onReset">恢复默认</button>
        <button class="btn btn-primary" @click="onSave">💾 保存设置</button>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { saveData } from '../utils/storage'
import { getChineseVoices, isTTSSupported, speak, findVoiceByName, TTS_STYLES, getStyleParams } from '../utils/tts'
import { MODELS } from '../utils/models'

const defaults = {
  apiKey: '',
  model: 'deepseek-v4-flash',
  bubbleEnabled: true,
  bubbleFrequency: 'medium',
  bubbleAI: false,
  webSearch: false,
  ttsEnabled: false,
  ttsVoice: '',
  ttsStyle: 'cute',
  autoStart: false,
  alwaysOnTop: true,
  petModel: 'hugeng',
  petName: '如烟',
  apiKey: ''  // 始终用空字符串作为默认（storage 已同步来源），避免硬编码 Key
}

const form = reactive({ ...defaults })
const showApiKey = ref(false)
const saveMsg = ref('')
const saveMsgOk = ref(false)
const ttsSupported = ref(isTTSSupported())
const chineseVoices = ref([])
const ttsStyles = TTS_STYLES
const petModels = MODELS

async function load() {
  if (window.electronAPI && window.electronAPI.settingsLoad) {
    const saved = await window.electronAPI.settingsLoad()
    if (saved) {
      Object.assign(form, saved)
      saveData('settings', saved)
    } else {
      Object.assign(form, defaults)
    }
  }
  // 加载可用中文语音列表
  if (ttsSupported.value) {
    chineseVoices.value = await getChineseVoices()
  }
}

// 试听当前选中的语音和风格
async function testVoice() {
  if (!ttsSupported.value) return
  const voice = await findVoiceByName(form.ttsVoice)  // Web Speech 回退用
  const style = getStyleParams(form.ttsStyle)
  // 优先 Edge TTS（style.edgeVoice），失败自动回退系统语音
  speak('公子，我是小羹。今儿个得闲，便来陪你说说话。', {
    edgeVoice: style.edgeVoice,
    edgeRate: style.edgeRate,
    edgePitch: style.edgePitch,
    voice,
    rate: style.rate,
    pitch: style.pitch
  })
}

function flashMsg(text, ok) {
  saveMsg.value = text
  saveMsgOk.value = ok
  setTimeout(() => { saveMsg.value = '' }, 2200)
}

async function onSave() {
  const data = { ...form }
  try {
    if (window.electronAPI && window.electronAPI.settingsSave) {
      await window.electronAPI.settingsSave(data)
      saveData('settings', data)
      if (window.electronAPI.appSetAutoLaunch) {
        await window.electronAPI.appSetAutoLaunch(data.autoStart)
      }
    }
    flashMsg('✅ 设置已保存', true)
  } catch (e) {
    flashMsg('❌ 保存失败：' + e.message, false)
  }
}

function onReset() {
  Object.assign(form, defaults)
  flashMsg('已恢复默认（记得点保存）', true)
}

function onClose() {
  if (window.electronAPI && window.electronAPI.settingsClose) {
    window.electronAPI.settingsClose()
  } else {
    window.close()
  }
}

onMounted(load)
</script>

<style scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f6fb;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  color: #222;
}

.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  box-shadow: 0 2px 10px rgba(102, 126, 234, 0.25);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-left .icon {
  font-size: 22px;
}

.settings-header h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.3px;
}

.close-btn {
  background: rgba(255, 255, 255, 0.18);
  border: none;
  color: #fff;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

.settings-content {
  flex: 1;
  overflow-y: auto;
  padding: 18px 24px 16px;
}

.card {
  background: #fff;
  border-radius: 14px;
  padding: 18px 20px;
  margin-bottom: 16px;
  box-shadow: 0 2px 10px rgba(20, 24, 60, 0.05);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.card-icon {
  font-size: 18px;
}

.card-head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.field {
  margin-bottom: 16px;
}

.field:last-child {
  margin-bottom: 0;
}

.field > label {
  display: block;
  font-size: 13px;
  color: #555;
  margin-bottom: 8px;
  font-weight: 500;
}

.input-with-toggle {
  display: flex;
  align-items: stretch;
  border: 1px solid #e2e4ee;
  border-radius: 10px;
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.input-with-toggle:focus-within {
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.12);
}

.input-with-toggle input {
  flex: 1;
  border: none;
  outline: none;
  padding: 10px 14px;
  font-size: 13.5px;
  background: #fff;
  font-family: inherit;
}

.eye-btn {
  border: none;
  background: #f5f6fb;
  color: #666;
  padding: 0 12px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.eye-btn:hover {
  background: #ebebf5;
}

.hint {
  margin: 6px 2px 0;
  font-size: 12px;
  color: #888;
}

.hint a {
  color: #667eea;
  text-decoration: none;
}

.hint a:hover {
  text-decoration: underline;
}

.model-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.model-btn {
  text-align: left;
  padding: 12px 14px;
  background: #f8f9fd;
  border: 2px solid #e9ebf4;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}

.model-btn:hover {
  border-color: #b5bfe9;
  background: #f3f4fd;
}

.model-btn.active {
  border-color: #667eea;
  background: linear-gradient(135deg, rgba(102,126,234,0.08), rgba(118,75,162,0.08));
}

.model-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 3px;
}

.model-desc {
  font-size: 12px;
  color: #777;
}

.select-input {
  width: 100%;
  padding: 8px 10px;
  border: 1.5px solid #e9ebf4;
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  background: #fff;
  color: #333;
  outline: none;
  cursor: pointer;
  transition: border-color 0.2s;
  margin-bottom: 8px;
}

.select-input:focus {
  border-color: #667eea;
}

.text-input {
  width: 120px;
  padding: 6px 10px;
  border: 1.5px solid #e9ebf4;
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  background: #fff;
  color: #333;
  outline: none;
  transition: border-color 0.2s;
  text-align: center;
}

.text-input:focus {
  border-color: #667eea;
}

.test-voice-btn {
  padding: 6px 14px;
  background: #f3f4fd;
  border: 1.5px solid #b5bfe9;
  border-radius: 8px;
  color: #667eea;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.2s;
}

.test-voice-btn:hover:not(:disabled) {
  background: #667eea;
  color: #fff;
  border-color: #667eea;
}

.test-voice-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.voice-style-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 10px;
}

.voice-style-btn {
  padding: 8px 10px;
}

.voice-style-btn .model-title {
  font-size: 13px;
  margin-bottom: 2px;
}

.voice-style-btn .model-desc {
  font-size: 11px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid #f1f2f7;
}

.row:last-child {
  border-bottom: none;
}

.row-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.row-title {
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.row-sub {
  font-size: 12px;
  color: #888;
}

.select {
  padding: 8px 12px;
  border: 1px solid #e2e4ee;
  border-radius: 8px;
  background: #fff;
  font-size: 13px;
  font-family: inherit;
  outline: none;
  cursor: pointer;
  transition: border-color 0.2s;
}

.select:focus {
  border-color: #667eea;
}

.switch {
  position: relative;
  display: inline-block;
  width: 44px;
  height: 24px;
  flex-shrink: 0;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.switch .slider {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background-color: #d5d7e1;
  border-radius: 24px;
  transition: 0.25s;
}

.switch .slider::before {
  content: "";
  position: absolute;
  height: 18px;
  width: 18px;
  left: 3px;
  top: 3px;
  background-color: #fff;
  border-radius: 50%;
  transition: 0.25s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.18);
}

.switch input:checked + .slider {
  background-color: #667eea;
}

.switch input:checked + .slider::before {
  transform: translateX(20px);
}

.about-card {
  background: linear-gradient(135deg, rgba(102,126,234,0.06), rgba(118,75,162,0.06));
  border: 1px solid #ececf7;
}

.about-content {
  display: flex;
  align-items: center;
  gap: 14px;
}

.about-logo {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  box-shadow: 0 2px 8px rgba(102,126,234,0.15);
}

.about-name {
  font-size: 16px;
  font-weight: 700;
  color: #333;
}

.about-version {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.about-desc {
  margin-top: 12px;
  font-size: 12.5px;
  color: #666;
}

.settings-footer {
  padding: 12px 24px;
  border-top: 1px solid #eee;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.save-msg {
  font-size: 13px;
  min-height: 18px;
}
.save-msg.ok { color: #2bb673; }
.save-msg.err { color: #e45b5b; }

.footer-actions {
  display: flex;
  gap: 10px;
}

.btn {
  border: none;
  border-radius: 10px;
  padding: 9px 20px;
  font-size: 13.5px;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.2s;
  font-weight: 500;
}

.btn-ghost {
  background: #f1f2f7;
  color: #555;
}

.btn-ghost:hover {
  background: #e4e6ef;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  box-shadow: 0 3px 10px rgba(102, 126, 234, 0.3);
}

.btn-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 5px 14px rgba(102, 126, 234, 0.4);
}
</style>
