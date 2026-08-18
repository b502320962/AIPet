<template>
  <div class="settings-overlay" @click.self="$emit('close')">
    <div class="settings-panel">
      <div class="settings-header">
        <h3>⚙️ 设置</h3>
        <button class="close-btn" @click="$emit('close')">✕</button>
      </div>

      <div class="settings-body">
        <div class="setting-section">
          <h4>AI 对话设置</h4>
          <div class="setting-item">
            <label>API Key</label>
            <input
              v-model="localSettings.apiKey"
              type="password"
              placeholder="输入你的 API Key"
              @change="save"
            />
          </div>
          <div class="setting-item">
            <label>AI 模型</label>
            <select v-model="localSettings.model" @change="save">
              <option value="deepseek-v4-flash">DeepSeek-V4-Flash (快速)</option>
              <option value="deepseek-v4-pro">DeepSeek-V4-Pro (旗舰)</option>
            </select>
          </div>
        </div>

        <div class="setting-section">
          <h4>互动设置</h4>
          <div class="setting-item">
            <label>主动冒泡</label>
            <div class="toggle">
              <input type="checkbox" v-model="localSettings.bubbleEnabled" @change="save" />
              <span class="slider"></span>
            </div>
          </div>
          <div class="setting-item">
            <label>冒泡频率</label>
            <select v-model="localSettings.bubbleFrequency" @change="save">
              <option value="low">低（60-120分钟）</option>
              <option value="medium">中（30-60分钟）</option>
              <option value="high">高（15-30分钟）</option>
            </select>
          </div>
        </div>

        <div class="setting-section">
          <h4>桌面设置</h4>
          <div class="setting-item">
            <label>开机自启</label>
            <div class="toggle">
              <input type="checkbox" v-model="localSettings.autoStart" @change="onAutoStartChange" />
              <span class="slider"></span>
            </div>
          </div>
        </div>

        <div class="setting-section">
          <h4>关于</h4>
          <div class="about">
            <p>AiPet v1.0.0</p>
            <p>一只可爱的桌面电子宠物 🐱</p>
          </div>
        </div>
      </div>

      <div class="settings-footer">
        <button class="save-btn" @click="save">保存设置</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { getSettings, saveSettings } from '../utils/storage'

const emit = defineEmits(['close'])

const localSettings = reactive({
  autoStart: false,
  alwaysOnTop: true,
  bubbleEnabled: true,
  bubbleFrequency: 'medium',
  apiKey: '',
  model: 'deepseek-v4-flash'
})

function load() {
  const settings = getSettings()
  Object.assign(localSettings, settings)
}

function save() {
  saveSettings(localSettings)
  if (window.electronAPI) {
    window.electronAPI.appSetAutoLaunch(localSettings.autoStart)
  }
}

function onAutoStartChange(e) {
  localSettings.autoStart = e.target.checked
  save()
}

onMounted(load)
</script>

<style scoped>
.settings-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  animation: fadeIn 0.2s ease;
}

.settings-panel {
  width: 320px;
  max-height: 80vh;
  background: white;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  animation: slideUp 0.3s ease;
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.settings-header h3 {
  margin: 0;
  font-size: 16px;
}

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
}

.settings-body {
  padding: 16px 20px;
  overflow-y: auto;
  max-height: 60vh;
}

.setting-section {
  margin-bottom: 20px;
}

.setting-section h4 {
  margin: 0 0 12px;
  font-size: 13px;
  color: #667eea;
  font-weight: 600;
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  gap: 12px;
}

.setting-item label {
  font-size: 13px;
  color: #555;
}

.setting-item input[type="password"],
.setting-item select {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 13px;
  outline: none;
}

.setting-item input:focus,
.setting-item select:focus {
  border-color: #667eea;
}

.toggle {
  position: relative;
  display: inline-block;
  width: 40px;
  height: 22px;
}

.toggle input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background-color: #ccc;
  border-radius: 22px;
  transition: 0.3s;
}

.slider::before {
  content: "";
  position: absolute;
  height: 16px;
  width: 16px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  border-radius: 50%;
  transition: 0.3s;
}

.toggle input:checked + .slider {
  background-color: #667eea;
}

.toggle input:checked + .slider::before {
  transform: translateX(18px);
}

.about {
  font-size: 12px;
  color: #888;
  line-height: 1.6;
}

.about p {
  margin: 2px 0;
}

.settings-footer {
  padding: 12px 20px;
  border-top: 1px solid #eee;
  text-align: right;
}

.save-btn {
  padding: 8px 24px;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.2s;
}

.save-btn:hover {
  background: #5568d3;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
</style>
