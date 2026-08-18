<template>
  <div class="bubble-chat" :class="{ loading }">
    <div class="bubble">
      <template v-if="loading">
        <span class="thinking"><span>.</span><span>.</span><span>.</span></span>
      </template>
      <template v-else>
        <span class="text">{{ message }}</span>
      </template>
      <div class="tail"></div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  message: {
    type: String,
    default: ''
  },
  loading: {
    type: Boolean,
    default: false
  }
})
defineEmits(['click'])
</script>

<style scoped>
.bubble-chat {
  position: relative;
  margin: 8px auto 0;
  z-index: 100;
  animation: fadeIn 0.3s ease;
  pointer-events: none;
}

.bubble-chat.loading {
  cursor: default;
}

.bubble {
  position: relative;
  background: rgba(255, 255, 255, 0.92);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06), 0 4px 14px rgba(0, 0, 0, 0.12);
  border-radius: 14px;
  padding: 10px 14px;
  max-width: 290px;
  min-width: 50px;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.bubble-chat:not(.loading) .bubble:hover {
  transform: scale(1.02);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08), 0 6px 20px rgba(0, 0, 0, 0.18);
}

.text {
  font-size: 13px;
  color: #2d2d2d;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: break-word;
  text-align: left;
}

.thinking {
  font-size: 13px;
  color: #667eea;
  letter-spacing: 3px;
}

.thinking span {
  display: inline-block;
  animation: bounce 1.2s infinite ease-in-out both;
}

.thinking span:nth-child(1) { animation-delay: -0.32s; }
.thinking span:nth-child(2) { animation-delay: -0.16s; }

.tail {
  position: absolute;
  bottom: -7px;
  left: 50%;
  width: 0;
  height: 0;
  border-left: 7px solid transparent;
  border-right: 7px solid transparent;
  border-top: 7px solid rgba(255, 255, 255, 0.92);
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes bounce {
  0%, 80%, 100% { transform: scale(0.4); opacity: 0.4; }
  40% { transform: scale(1); opacity: 1; }
}
</style>
