<script setup lang="ts">
    import { ref } from 'vue'

    import Obsidium from './components/Obsidium.vue'
    import { ObsidiumElement } from './components/types.js'
    import './components/obsidium.css'
    // Custom animation
    import './animations/rotate.css'

    const obsidiumRef = ref<InstanceType<typeof Obsidium> | null>(null)

    const imagesSources: ObsidiumElement[] = [
        {
            "src": "https://obsidium.syntheticsymbiosis.com/images/144b5d1764_image.jpg",
            "preview": "https://obsidium.syntheticsymbiosis.com/previews/144b5d1764_preview.jpg",
            "width": 865,
            "height": 1080
        },
        {
            "src": "https://obsidium.syntheticsymbiosis.com/images/3ed9bf4ce1_image.jpg",
            "preview": "https://obsidium.syntheticsymbiosis.com/previews/3ed9bf4ce1_preview.jpg",
            "width": 1280,
            "height": 853,
            "title": "The woods are lovely, dark and deep, But I have promises to keep, And miles to go before I sleep, And miles to go before I sleep."
        },
        {
            "src": "https://obsidium.syntheticsymbiosis.com/images/5fe74af662_image.jpg",
            "preview": "https://obsidium.syntheticsymbiosis.com/previews/5fe74af662_preview.jpg",
            "width": 864,
            "height": 1080,
            "title": "Once Upon a Time in... Hollywood"
        },
        {
            "src": "https://obsidium.syntheticsymbiosis.com/images/278972beaf_image.jpg",
            "preview": "https://obsidium.syntheticsymbiosis.com/previews/278972beaf_preview.jpg",
            "width": 1600,
            "height": 1067
        },
    ]

    function openLightbox() {
        obsidiumRef.value?.open(imagesSources, 0)
    }
</script>

<template>
    <div class="playground">
        <header class="playground-header">
            <h1>Obsidium Lightbox Test Playground</h1>
        </header>

        <main class="playground-content">
            <button @click="openLightbox">Open Obsidium</button>
        </main>

        <Obsidium ref="obsidiumRef" animation="rotate" />
    </div>
</template>

<style>
    body {
        margin: 0;
        font-family: sans-serif;
        background-color: #121212;
        color: #ffffff;
    }

    .playground {
        margin: 0 auto;
        padding: 30px 40px;
    }

    .playground-header {
        border-bottom: 1px solid #333;
        padding-bottom: 20px;
        margin-bottom: 30px;
    }

    button {
        background-color: #00dc82;
        border: none;
        color: #000;
        padding: 10px 20px;
        border-radius: 6px;
        cursor: pointer;
        font-weight: bold;
    }

    button:hover {
        background-color: #00b368;
    }
</style>