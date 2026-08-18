<template>
  <div class="context-menu" :style="{ left: x + 'px', top: y + 'px' }" @click.stop>
    <div
      v-for="item in menuItems"
      :key="item.action"
      class="menu-item"
      :class="{ separator: item.separator }"
      @click="item.separator ? null : select(item.action)"
    >
      <span class="icon">{{ item.icon }}</span>
      <span class="label">{{ item.label }}</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 }
})
const emit = defineEmits(['select', 'close'])

const menuItems = [
  { icon: '🍽️', label: '喂食', action: 'feed' },
  { icon: '🧼', label: '清洁', action: 'clean' },
  { icon: '😴', label: '睡眠', action: 'sleep' },
  { separator: true },
  { icon: '⚙️', label: '设置', action: 'settings' },
  { separator: true },
  { icon: '🚪', label: '退出', action: 'quit' }
]

function select(action) {
  emit('select', action)
  emit('close')
}
</script>

<style scoped>
.context-menu {
  position: fixed;
  z-index: 1000;
  background: white;
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  padding: 6px;
  min-width: 120px;
  animation: fadeIn 0.15s ease;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 13px;
  color: #333;
  cursor: pointer;
  transition: background 0.15s;
}

.menu-item:hover:not(.separator) {
  background: #f0f4ff;
  color: #667eea;
}

.menu-item.separator {
  height: 1px;
  padding: 0;
  margin: 4px 0;
  background: #eee;
  cursor: default;
}

.icon {
  font-size: 14px;
}

@keyframes fadeIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
</style>
