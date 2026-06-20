# Obsidium Vue

**A fully featured, zero-dependency Vue 3 / Nuxt 4 lightbox component for displaying image, video, and text collection**

Obsidium is a native Vue 3 / Nuxt 4 component built with the Composition API. It features smooth 60FPS transitions, keyboard navigation, thumbnail strips, variable zoom with drag-to-pan functionality, and strict TypeScript support. It is highly customizable, mobile-friendly, and SSR-safe.

![Preview](https://github.com/volkar/obsidium/blob/main/preview.jpg?raw=true)

## Vanilla JS version

It's right [here](https://github.com/volkar/obsidium)!

## Live demo

See it in action: [obsidium.syntheticsymbiosis.com](https://obsidium.syntheticsymbiosis.com)

## Features

-   **Vue 3 Native** - Built specifically for Vue 3 / Nuxt 4 with the Composition API and `script setup`.
- **Zero Dependencies** - Extremely lightweight, no external libraries required.
- **SSR Ready** - Works flawlessly with Nuxt 4 and server-side rendering.
- **TypeScript** - Fully typed with exported interfaces.
- **Physics-based Swipes** - Fluid drag-to-pan and swipe navigation locked to 60FPS via `requestAnimationFrame`.
- **Media Support** - Handles images, HTML5 video, and text/HTML slides.
- **Smart Preloading** - Preloads adjacent slides in the background for instant navigation.
- **Accessibility (a11y)** - Focus trapping, full keyboard navigation, and ARIA support.
- **BYO-EXIF** _- Bring Your Own EXIF_. Inject your preferred EXIF parser without bloating the component bundle.

## Installation

Install the package via npm:

```bash
npm install obsidium-vue
```

## Quick Start

### Vue 3

Import the component and its base CSS into your Vue application.

```ts
<script setup lang="ts">
import { ref } from 'vue'
import { Obsidium, type ObsidiumElement } from 'obsidium-vue'
import 'obsidium-vue/style.css' // Import basic styles

// Create a reference to the component instance
const lightboxRef = ref<InstanceType<typeof Obsidium> | null>(null)

// Define your media collection
const myGallery: ObsidiumElement[] = [
  { src: '/images/photo1.jpg', preview: '/previews/photo1.jpg', type: 'image' },
  { src: '/images/video1.mp4', type: 'video' },
  { text: '<h1>Hello World</h1><p>This is a text slide.</p>', type: 'text' }
]

// Open the lightbox
const openGallery = (startIndex = 0) => {
  lightboxRef.value?.open(myGallery, startIndex)
}
</script>

<template>
  <div>
    <button @click="openGallery(0)">Open Gallery</button>

    <Obsidium ref="lightboxRef" theme="dark" animation="short-slide" />
  </div>
</template>
```

### Nuxt 4

Obsidium comes with a built-in Nuxt module. Simply add it to your `nuxt.config.ts`. The module automatically registers the component and injects the CSS.

```ts
export default defineNuxtConfig({
  modules: [
    'obsidium-vue/nuxt'
  ]
})
```

Now you can use `<Obsidium />` anywhere in your Nuxt app without manually importing it!

## Custom Slide Transitions

By default, Obsidium uses the fluid `short-slide` animation. The package also includes several additional premium transitions.

To use a custom transition, simply import its corresponding CSS file from the `animations` directory and pass its name to the `animation` prop.

**Available animations:**

* `short-slide` (Default - included in base styles)
* `bounce`
* `fade`
* `flip`
* `long-slide`
* `rotate`
* `stack`
* `zoom`

**Example: Using the 'rotate' transition**

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Obsidium } from 'obsidium-vue'

// 1. Import base styles
import 'obsidium-vue/style.css'

// 2. Import your chosen animation
import 'obsidium-vue/animations/rotate.css'

const lightboxRef = ref(null)
</script>

<template>
  <Obsidium ref="lightboxRef" animation="rotate" />
</template>
```
And you can always write your own animation!

## Component Props (Options)

All configuration options are passed as Vue props. They are fully reactive.

|Property   |Type   |Default   |Description   |
|---|---|---|---|
|`theme`|	string|	`'dark'`|	Visual theme (`'dark'` or `'light'`).
|`animation`|	string|	`'short-slide'`|	CSS transition animation name.
|`zoom`|	boolean|	`true`|	Enables or disables zoom functionality.
|`zoomLevels`|	number[]|	`[1.5, 2, 2.5, 3]`|	Array of zoom multipliers.
|`counter`|	boolean|	`true`|	Displays the slide counter (e.g., 1 / 6).
|`preload`	|boolean	|`true`	|Preloads adjacent slides into memory.
|`title`	|boolean	|`true`	|Displays the title property of the slide.
|`info`	|boolean	|`true`	|Enables the EXIF/info panel toggler.
|`hide`	|boolean	|`true`	|Allows hiding the UI overlay.
|`thumbnails`	|boolean	|`true`	|Enables the bottom thumbnail strip.
|`thumbnailsSize`	|string	|`'3rem'`	|Size of the thumbnails (CSS unit).
|`thumbnailsGap`	|string	|`'0.25rem'`	|Spacing between thumbnails (CSS unit).
|`clickOutsideToClose`	|boolean	|`true`	|Closes the lightbox when clicking the backdrop.
|`translateOnHorizontalSwipe`	|boolean	|`true`	|Enables horizontal tracking while swiping.
|`translateOnVerticalSwipe`	|boolean	|`true`	|Enables vertical tracking before closing.
|`loadExif`	|boolean	|`true`	|Enables EXIF processing (requires exifr prop).
|`exifr`	|any	|`undefined`	|The injected EXIF parser library.

## Data Structure (`ObsidiumElement`)

The gallery expects an array of objects matching the `ObsidiumElement` interface:

```ts
export interface ObsidiumElement {
    src?: string;       // URL for the full-resolution image or video
    preview?: string;   // URL for the thumbnail
    title?: string;     // Text displayed below the media
    type?: 'image' | 'video' | 'text' | false; // Slide type (defaults to 'image')
    text?: string;      // HTML string for 'text' type slides
    element?: string;   // DOM ID to extract innerHTML from (for 'text' slides)
    width?: number;     // Optional width (useful for grid integrations)
    height?: number;    // Optional height
    exif?: any;         // Cached EXIF data
}
```

## Exposed Methods

You can control the lightbox programmatically by calling these methods on the component's `ref`:
- `open(images: ObsidiumElement[], startIndex: number = 0)`: Initializes and opens the lightbox.
- `close()`: Closes the lightbox and restores previous focus.
- `next()` / `prev()`: Navigates to the adjacent slide.
- `goToSlide(index: number)`: Jumps to a specific slide.
- `toggleInfo()`: Toggles the EXIF/Info panel.
- `toggleInterface()`: Toggles the main UI overlay.
- `zoomIn()` / `zoomOut()`: Adjusts the current zoom level.

## Events (Emits)

Listen to these events to synchronize Obsidium with your application state:

```html
<Obsidium
  ref="lightboxRef"
  @opened="handleOpen"
  @closed="handleClose"
  @change="handleChange"
/>
```

# Advanced Usage

## Injecting EXIF Data

To keep the component bundle size as small as possible, Obsidium uses an Inversion of Control pattern for EXIF parsing. You decide if you need EXIF data, which version of the [exifr](https://www.npmjs.com/package/exifr) to use, and pass it directly to the component.

```ts
<script setup lang="ts">
import { ref } from 'vue'
import { Obsidium } from 'obsidium-vue'
// Import the lightweight ESM build of exifr
import exifrLite from 'exifr/dist/lite.esm.js'

const lightboxRef = ref(null)
</script>

<template>
  <Obsidium
    ref="lightboxRef"
    :loadExif="true"
    :exifr="exifrLite"
  />
</template>
```

## Custom Themes

Obsidium ships with `dark` (default) and `light` themes out of the box. However, the component is designed to be easily skinnable to match your brand identity.

Under the hood, the `theme` prop simply appends a class named `obsidium-theme-{your-theme-name}` to the root lightbox container. You can exploit this to create entirely custom color schemes.

**1. Define your CSS class:**

Create a global CSS rule using the `.obsidium-theme-{name}` naming convention to override the text color and overlay background color.

```css
/* Example of a custom soft-blue theme */
.obsidium-theme-custom {
    color: #181a1d;
    background: #dbe5faea;
}
```

**2. Apply the theme via props:**

Pass the exact name you used in the CSS class to the `theme` prop of the component.

```ts
<template>
  <Obsidium ref="lightboxRef" theme="custom" />
</template>
```

You can target nested elements within your custom theme class to further style buttons, thumbnails, and info panels if needed (e.g., `.obsidium-theme-custom .obsidium-btn { ... }`).
## Text and HTML Content

You can render rich text or HTML instead of media. Swipe interactions are intelligently disabled over text content to allow users to select text natively.

```ts
const slides = [
  // Provide raw HTML
  { type: 'text', text: '<h2>Important Notice</h2><p>Please read carefully.</p>' },

  // Or extract HTML from a hidden DOM element by its ID
  { type: 'text', element: 'my-hidden-div' }
]
```

## Keyboard bindings

- `Right, Space` Next slide
- `Left, Backspace` Prev slide
- `Down / Up` Hide/show interface
- `Escape` Close
- `+ / -` Zoom in/out
- `i` Toggle the info panel

## ❤️ Support

Obsidium is completely free and open-source. If it made your frontend work a little brighter, you can fuel its future updates via the **Sponsor** button or through my [Support Page](https://support.syntheticsymbiosis.com).

Your contributions go directly towards project maintenance, late-night caffeine, and I will *definitely* not use them to save up for a 1969 Ford Mustang. Promise.

## License

Released under the [MIT License](https://www.google.com/search?q=MIT%20LICENSE).

## Links

- [Documentation & Demo](https://obsidium.syntheticsymbiosis.com/)
- [GitHub Repository](https://github.com/volkar/obsidium-vue)