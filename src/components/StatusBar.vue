<template>
  <div class="status-bar">
    <div class="status-item" :title="`心情: ${petStore.mood}`">
      <span class="icon">😊</span>
      <div class="bar">
        <div class="fill mood" :style="{ width: petStore.mood + '%' }"></div>
      </div>
    </div>
    <div class="status-item" :title="`饱腹: ${petStore.hunger}`">
      <span class="icon">🍖</span>
      <div class="bar">
        <div class="fill hunger" :style="{ width: petStore.hunger + '%' }"></div>
      </div>
    </div>
    <div class="status-item" :title="`清洁: ${petStore.cleanliness}`">
      <span class="icon">✨</span>
      <div class="bar">
        <div class="fill cleanliness" :style="{ width: petStore.cleanliness + '%' }"></div>
      </div>
    </div>
    <div class="status-item" :title="`精力: ${petStore.energy}`">
      <span class="icon">💤</span>
      <div class="bar">
        <div class="fill energy" :style="{ width: petStore.energy + '%' }"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { usePetStore } from '../stores/pet'
const petStore = usePetStore()
</script>

<style scoped>
.status-bar {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 4px;
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.85);
  border-radius: 12px;
  backdrop-filter: blur(4px);
  z-index: 50;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 2px;
}

.icon {
  font-size: 12px;
}

.bar {
  width: 24px;
  height: 4px;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 2px;
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: 2px;
  transition: width 0.3s ease;
}

.fill.mood { background: linear-gradient(90deg, #ff6b6b, #ffd93d); }
.fill.hunger { background: linear-gradient(90deg, #ff9a56, #ffd93d); }
.fill.cleanliness { background: linear-gradient(90deg, #6bcb77, #4d96ff); }
.fill.energy { background: linear-gradient(90deg, #a0c4ff, #bdb2ff); }
</style>
