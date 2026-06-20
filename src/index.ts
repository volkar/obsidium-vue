import { App } from 'vue'
import Obsidium from './components/Obsidium.vue'

import './components/obsidium.css'

export { Obsidium }
export * from './components/types'

export default {
    install: (app: App) => {
        app.component('Obsidium', Obsidium)
    }
}