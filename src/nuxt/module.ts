import { defineNuxtModule, addComponent } from '@nuxt/kit'

export default defineNuxtModule({
    meta: {
        name: 'obsidium-vue/nuxt',
        configKey: 'obsidium'
    },
    setup(options, nuxt) {
        addComponent({
            name: 'Obsidium',
            export: 'Obsidium',
            filePath: 'obsidium-vue'
        })
        nuxt.options.css.push('obsidium-vue/style.css')
    }
})