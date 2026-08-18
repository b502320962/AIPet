import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PetApp from './App.vue'
import SettingsView from './views/SettingsView.vue'

const hash = window.location.hash || '#/'
const isSettings = hash.startsWith('#/settings')

const app = createApp(isSettings ? SettingsView : PetApp)
app.use(createPinia())
app.mount('#app')
