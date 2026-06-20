<script setup lang="ts">
    /**
     * Obsidium Vue 1.1.0
     * A fully featured, dependency-free lightbox component for displaying image, video and text collections
     * Obsidium is a descendant of the 2016 Obsidian library that was never released.
     *
     * https://obsidium.syntheticsymbiosis.com
     * Copyright 2026 Sergey Volkar ⣿ SyntheticSymbiosis
     *
     * Released under the MIT License
     */
    import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
    import type { ObsidiumOptions, ObsidiumElement } from './types'

    // Default options
    const props = withDefaults(defineProps<ObsidiumOptions>(), {
        zoom: true,
        zoomLevels: () => [1.5, 2, 2.5, 3],
        counter: true,
        preload: true,
        title: true,
        info: true,
        hide: true,
        loadExif: true,
        thumbnails: true,
        thumbnailsSize: '3rem',
        thumbnailsGap: '0.25rem',
        clickOutsideToClose: true,
        translateOnHorizontalSwipe: true,
        translateOnVerticalSwipe: true,
        animation: 'short-slide',
        theme: 'dark'
    })

    const emit = defineEmits<{
        (e: 'opened', index: number): void
        (e: 'closed'): void
        (e: 'change', index: number): void
    }>()

    const lightboxRef = ref<HTMLElement | null>(null)

    const isOpen = ref(false)
    const elements = ref<ObsidiumElement[]>([])
    const currentIndex = ref(0)
    const interfaceHidden = ref(false)
    const zoomLevel = ref(0)
    const isInfoVisible = ref(false)
    const currentInfoHtml = ref('')
    const focusableString = 'button:not(.obsidium-hidden), [href]:not(.obsidium-hidden), [tabindex]:not([tabindex="-1"]):not(.obsidium-hidden)'

    const returnFocusElement = ref<HTMLElement | null>(null)

    const lastInteractionWasKeyboard = ref(false)
    const isDragging = ref(false)
    const isTicking = ref(false)
    const startX = ref(0)
    const startY = ref(0)
    const translateX = ref(0)
    const translateY = ref(0)
    const prevZoomLevel = ref(0)

    const enterAnimation = ref('')
    const leaveAnimation = ref('')

    // Computed properties

    const currentElement = computed(() => elements.value[currentIndex.value] || null)

    const currentZoomRatio = computed(() => {
        return zoomLevel.value > 0 ? props.zoomLevels[zoomLevel.value - 1] : 1
    })

    const imageTransformStyle = computed(() => {
        if (zoomLevel.value === 0 && translateX.value === 0 && translateY.value === 0) return {}

        let visualX = translateX.value
        let visualY = translateY.value

        if (zoomLevel.value === 0) {
            if (!props.translateOnHorizontalSwipe) {
                visualX = 0
            }
            if (!props.translateOnVerticalSwipe) {
                visualY = 0
            }
        }

        return {
            transform: `translate(${visualX}px, ${visualY}px) scale(${currentZoomRatio.value})`
        }
    })

    const computedHtmlContent = computed(() => {
        if (currentElement.value?.type !== 'text') return ''

        if (currentElement.value.text) {
            return currentElement.value.text
        }

        // Priority 2: Extract HTML from a DOM element by ID
        if (currentElement.value.element && typeof document !== 'undefined') {
            const sourceEl = document.getElementById(currentElement.value.element)
            return sourceEl ? sourceEl.innerHTML : ''
        }

        return ''
    })

    // --- Main methods

    // Opens the lightbox overlay at the specified image index and transition direction.
    const open = async (images: ObsidiumElement[], startIndex: number = 0) => {
        returnFocusElement.value = document.activeElement as HTMLElement
        elements.value = images
        currentIndex.value = startIndex
        isOpen.value = true
        document.body.style.overflow = 'hidden'

        enterAnimation.value = ''
        leaveAnimation.value = ''

        resetZoomAndPosition()
        if (props.info) {
            await generateInfo(elements.value[startIndex])
        }

        emit('opened', startIndex)
        preloadImages(startIndex, 'none')
    }

    // Closes the lightbox overlay and resets state/styles for clean exit.
    const close = () => {
        isOpen.value = false
        resetZoomAndPosition()
        document.body.style.overflow = ''

        if (returnFocusElement.value) {
            returnFocusElement.value.focus()
            returnFocusElement.value = null
        }

        emit('closed')
    }

    // Navigates to the next image in the lightbox.
    const next = async () => {
        if (elements.value.length <= 1) return
        enterAnimation.value = `obsidium-animation-in-next-${props.animation}`
        leaveAnimation.value = `obsidium-animation-out-prev-${props.animation}`
        currentIndex.value = (currentIndex.value + 1) % elements.value.length
        resetZoomAndPosition()
        if (props.info) await generateInfo(elements.value[currentIndex.value])

        emit('change', currentIndex.value)
        preloadImages(currentIndex.value, 'right')
    }

    // Navigates to the previous image in the lightbox.
    const prev = async () => {
        if (elements.value.length <= 1) return
        enterAnimation.value = `obsidium-animation-in-prev-${props.animation}`
        leaveAnimation.value = `obsidium-animation-out-next-${props.animation}`
        currentIndex.value = (currentIndex.value - 1 + elements.value.length) % elements.value.length
        resetZoomAndPosition()
        if (props.info) await generateInfo(elements.value[currentIndex.value])

        emit('change', currentIndex.value)
        preloadImages(currentIndex.value, 'left')
    }

    // Displays the image overlay for the given index and handles overlay transition/animation.
    const goToSlide = async (index: number) => {
        if (index === currentIndex.value) return
        const direction = index > currentIndex.value ? 'right' : 'left'
        if (direction === 'right') {
            enterAnimation.value = `obsidium-animation-in-next-${props.animation}`
            leaveAnimation.value = `obsidium-animation-out-prev-${props.animation}`
        } else {
            enterAnimation.value = `obsidium-animation-in-prev-${props.animation}`
            leaveAnimation.value = `obsidium-animation-out-next-${props.animation}`
        }
        currentIndex.value = index
        resetZoomAndPosition()
        if (props.info) await generateInfo(elements.value[currentIndex.value])

        emit('change', currentIndex.value)
        preloadImages(currentIndex.value, direction)
    }

    // Toggles the display of the image information overlay in the lightbox.
    const toggleInfo = () => {
        if (props.info) isInfoVisible.value = !isInfoVisible.value
    }

    // Toggles the lightbox interface.
    const toggleInterface = () => {
        if (zoomLevel.value > 0) return
        interfaceHidden.value = !interfaceHidden.value
    }

    // Preloads upcoming images to enable smooth navigation and reduce loading delays.
    const preloadImages = (index: number, direction: 'right' | 'left' | 'none') => {
        if (!props.preload || elements.value.length <= 1) return

        // Next image
        let nextIndex = (index + 1) % elements.value.length
        if (direction === 'left') {
            nextIndex = (index - 1 + elements.value.length) % elements.value.length
        }
        const nextElement = elements.value[nextIndex]
        if (nextElement?.src && (!nextElement.type || nextElement.type === 'image')) {
            const img = new Image()
            img.src = nextElement.src
        }

        // Second next image
        if (elements.value.length > 2) {
            setTimeout(() => {
                let secondNextIndex = (index + 2) % elements.value.length
                if (direction === 'left') {
                    secondNextIndex = (index - 2 + elements.value.length) % elements.value.length
                }

                const secondNextElement = elements.value[secondNextIndex]
                if (secondNextElement?.src && (!secondNextElement.type || secondNextElement.type === 'image')) {
                    const img2 = new Image()
                    img2.src = secondNextElement.src
                }
            }, 100)
        }
    }

    // --- Physics

    // Resets the zoom state to its default (not zoomed) when closing or switching images.
    const resetZoomAndPosition = () => {
        zoomLevel.value = 0
        prevZoomLevel.value = 0
        translateX.value = 0
        translateY.value = 0
        isDragging.value = false
    }

    // Increases the zoom level if not at the maximum and updates the zoom state.
    const zoomIn = () => {
        if (zoomLevel.value <= props.zoomLevels.length - 1 && props.zoom) {
            applyZoomLogic(zoomLevel.value + 1)
        }
    }

    // Decreases the zoom level if greater than zero and updates the zoom state.
    const zoomOut = () => {
        if (zoomLevel.value > 0 && props.zoom) {
            applyZoomLogic(zoomLevel.value - 1)
        }
    }

    // Updates the position and scale of the current image based on zoom and drag state.
    const applyZoomLogic = (newLevel: number) => {
        if (currentElement.value?.type !== 'image' && currentElement.value?.type) return

        if (newLevel === 0) {
            resetZoomAndPosition()
        } else {
            const zoomRatio = props.zoomLevels[newLevel - 1]
            if (prevZoomLevel.value > 0) {
                const pZoomRatio = props.zoomLevels[prevZoomLevel.value - 1]
                translateX.value *= zoomRatio / pZoomRatio
                translateY.value *= zoomRatio / pZoomRatio
            }
            prevZoomLevel.value = newLevel
            zoomLevel.value = newLevel
        }
    }

    // Start slide dragging
    const startDrag = (e: PointerEvent) => {
        const target = e.target as HTMLElement

        if (target.closest('.obsidium-content-body') || target.tagName.toLowerCase() === 'video') {
            return
        }

        target.setPointerCapture(e.pointerId)

        isDragging.value = true
        startX.value = e.clientX - translateX.value
        startY.value = e.clientY - translateY.value
        e.preventDefault()
    }

    // On slide dragging
    const onDrag = (e: PointerEvent) => {
        if (!isDragging.value) return
        e.preventDefault()

        if (!isTicking.value) {
            window.requestAnimationFrame(() => {
                translateX.value = e.clientX - startX.value
                translateY.value = e.clientY - startY.value

                if (zoomLevel.value === 0) {
                    // Swipe logic (not zoomed)
                    if (Math.abs(translateX.value) > Math.abs(translateY.value)) {
                        translateY.value = 0
                    } else {
                        translateX.value = 0
                    }

                    const swipeLength = 30
                    if (Math.abs(translateX.value) > Math.abs(translateY.value)) {
                        if (translateX.value > swipeLength) {
                            prev()
                            isDragging.value = false
                        } else if (translateX.value < -swipeLength) {
                            next()
                            isDragging.value = false
                        }
                    } else if (Math.abs(translateY.value) > swipeLength) {
                        close()
                        isDragging.value = false
                    }
                }
                isTicking.value = false
            })

            isTicking.value = true
        }
    }

    // End slide dragging
    const endDrag = () => {
        if (zoomLevel.value === 0) {
            translateX.value = 0
            translateY.value = 0
        }
        isDragging.value = false
    }

    // --- Keyboard and events

    // Handles keyboard navigation and interface controls for the lightbox
    const handleKeyDown = (e: KeyboardEvent) => {
        if (!isOpen.value) return
        lastInteractionWasKeyboard.value = true

        if (e.key === 'Tab') {
            handleTabKey(e)
            return
        }

        switch (e.key) {
            case 'Escape': close(); break;
            case 'ArrowLeft': case 'Backspace': prev(); break;
            case 'ArrowRight': case ' ': next(); break;
            case 'i': toggleInfo(); break;
            case '+': case '=': zoomIn(); break;
            case '-': zoomOut(); break;
            case 'ArrowDown': interfaceHidden.value = true; break;
            case 'ArrowUp': interfaceHidden.value = false; break;
        }
    }

    // Handles TAB key (a11y)
    const handleTabKey = (e: KeyboardEvent) => {
        if (!lightboxRef.value) return

        // Find all visible focusable elements
        const focusableElements = Array.from(lightboxRef.value.querySelectorAll<HTMLElement>(focusableString))
            .filter((el) => el.offsetParent !== null)

        if (focusableElements.length === 0) {
            e.preventDefault()
            return
        }

        // Sort by tabindex attribute
        focusableElements.sort((a, b) => {
            const ta = parseInt(a.getAttribute('tabindex') ?? '0', 10)
            const tb = parseInt(b.getAttribute('tabindex') ?? '0', 10)
            return ta - tb
        })

        const firstFocusable = focusableElements[0]
        const lastFocusable = focusableElements[focusableElements.length - 1]

        // If focus is currently outside the lightbox, jump to the first element
        if (!focusableElements.includes(document.activeElement as HTMLElement)) {
            firstFocusable.focus()
            e.preventDefault()
            return
        }

        if (e.shiftKey) {
            // Shift + Tab (Backward)
            if (document.activeElement === firstFocusable) {
                e.preventDefault()
                lastFocusable.focus()
            }
        } else {
            // Tab (Forward)
            if (document.activeElement === lastFocusable) {
                e.preventDefault()
                firstFocusable.focus()
            }
        }
    }

    // Remove focus from mouse-pressed buttons
    const onBtnClick = (action: Function, e: Event) => {
        action()
        if (!lastInteractionWasKeyboard.value) {
            (e.currentTarget as HTMLElement).blur()
        }
    }

    // Set mouse flag
    const handleMouseDown = () => {
        lastInteractionWasKeyboard.value = false
    }

    // --- Lifecycle

    onMounted(() => {
        window.addEventListener('mousedown', handleMouseDown)
        document.addEventListener('keydown', handleKeyDown)
        document.addEventListener('pointerup', endDrag)
        document.addEventListener('pointercancel', endDrag)
    })

    onBeforeUnmount(() => {
        window.removeEventListener('mousedown', handleMouseDown)
        document.removeEventListener('keydown', handleKeyDown)
        document.removeEventListener('pointerup', endDrag)
        document.removeEventListener('pointercancel', endDrag)
    })

    // --- Info and Exif

    const generateInfo = async (element: ObsidiumElement) => {
        if (!element) return
        let info = ''

        if (element.title) {
            info += `<p class="obsidium-info-headings">${element.title}</p>`
        }

        if (element.src && props.loadExif) {
            if (!props.exifr) {
                // Предупреждаем разработчика в консоли, если он забыл передать пропс
                console.warn('Obsidium Lightbox: "loadExif" is enabled, but "exifr" library was not provided in props. EXIF data will not be shown.')
            } else {
                try {
                    // Используем библиотеку из props
                    if (!element.exif) {
                        element.exif = await props.exifr.parse(element.src)
                    }

                    const exif = element.exif
                    if (exif) {
                        if (exif.DateTimeOriginal) {
                            info += '<p class="obsidium-info-date">' + exif.DateTimeOriginal.toLocaleString() + '</p>'
                        }
                        info += '<div class="obsidium-info-exif">'
                        if (exif.FNumber) {
                            info +=
                                '<div><svg class="obsidium-info-svg-small" xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><path fill="currentColor" d="M200.12 55.88A102 102 0 0 0 55.87 200.12A102 102 0 1 0 200.12 55.88m-102 66.67l19.65-23.14l29.86 5.46l10.21 28.58l-19.65 23.14l-29.86-5.46Zm111.81-31.86a90.24 90.24 0 0 1-2 78.63l-56.14-10.24Zm-6.16-11.28l-36.94 43.48l-30.17-84.47a89.3 89.3 0 0 1 55 25.94a91.3 91.3 0 0 1 12.11 15.05m-139.41-15a89.37 89.37 0 0 1 59.45-26.31L143 91.82L54.75 75.71a91 91 0 0 1 9.61-11.35ZM48 86.68l56.14 10.24l-58.07 68.39a90.24 90.24 0 0 1 2-78.63Zm4.21 89.91l36.94-43.48l30.17 84.47a89.3 89.3 0 0 1-55-25.94a91.3 91.3 0 0 1-12.09-15.05Zm139.41 15a89.32 89.32 0 0 1-59.45 26.26L113 164.18l88.24 16.11a91 91 0 0 1-9.6 11.35Z"/></svg><span> ƒ/' +
                                Math.round(exif.FNumber * 10) / 10 +
                                '</span></div>'
                        }
                        if (exif.ExposureTime) {
                            info +=
                                '<div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M11.98 16.52q0-1.01.415-1.884q.415-.872 1.113-1.495l1.938 3.378zm2.27 3.876q-.829-.467-1.406-1.23q-.577-.764-.782-1.743h3.902zm1.714-4.78l-1.714-2.993q.517-.286 1.075-.455T16.5 12q.367 0 .716.066q.35.065.686.19zm.536 5.403q-.367 0-.726-.065q-.358-.066-.695-.19l1.938-3.341l1.733 2.973q-.517.287-1.075.455t-1.175.168m.517-5.403l1.733-2.993q.829.468 1.396 1.24q.568.774.773 1.753zm2.456 4.263l-1.939-3.36H21q0 1.01-.412 1.873t-1.115 1.487m.148-10.263h-1.036q-.727-2.027-2.504-3.322T12 5Q9.075 5 7.038 7.038T5 12q0 2.108 1.11 3.79Q7.222 17.474 9 18.309V15h1v5H5v-1h3.312q-1.916-1-3.114-2.851T4 12q0-1.664.626-3.118T6.34 6.34t2.542-1.714T12 4q2.706 0 4.778 1.584q2.072 1.583 2.843 4.032"/></svg><span> 1/' +
                                Math.round(1 / exif.ExposureTime) +
                                ' s</span></div>'
                        }
                        if (exif.ISO) {
                            info +=
                                '<div><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill="currentColor" d="M24 21h-3a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2m-3-8v6h3v-6zm-6 8h-5v-2h5v-2h-3a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2h5v2h-5v2h3a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2M6 11h2v10H6z"/><path fill="currentColor" d="M28 6H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h24a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2M4 24V8h24v16Z"/></svg></svg><span>' +
                                Math.round(exif.ISO) +
                                '</span></div>'
                        }
                        if (exif.FocalLength) {
                            info +=
                                '<div><svg class="obsidium-info-svg-small" xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048"><path fill="currentColor" d="M1344 768q-26 0-45-19t-19-45t19-45t45-19t45 19t19 45t-19 45t-45 19m595 1133l-263-262q-43 42-87 79t-95 69l151 152l-90 90l-182-179q-167 70-349 70q-105 0-205-23t-192-69t-170-110t-144-149l-204 204l-90-90l222-223q-57-99-85-210t-28-226q0-124 32-238t90-214t140-181t181-140t214-91t239-32t238 32t214 90t181 140t140 181t91 214t32 239q0 139-41 270t-122 245l272 272zM256 1024q0 89 20 175t60 166l368-367l384 384l256-256l321 321q62-95 94-202t33-221q0-106-27-204t-78-183t-120-156t-155-120t-184-77t-204-28t-204 27t-183 78t-156 120t-120 155t-77 184t-28 204m768 768q129 0 251-42l-571-572l-299 300q54 74 123 132t148 98t168 62t180 22m376-99q52-29 98-65t87-80l-241-242l-166 166z"/></svg><span>' +
                                Math.round(exif.FocalLength) +
                                ' mm</span></div>'
                        }
                        if (exif.ExifImageWidth && exif.ExifImageHeight) {
                            info +=
                                '<div><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill="currentColor" d="m22 11l-1.41 1.41L23.17 15H8.83l2.58-2.59L10 11l-5 5l5 5l1.41-1.41L8.83 17h14.34l-2.58 2.59L22 21l5-5z"/><path fill="currentColor" d="M28 30H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2v24a2 2 0 0 1-2 2M4 4v24h24V4Z"/></svg><span>' +
                                exif.ExifImageWidth +
                                ' x ' +
                                exif.ExifImageHeight +
                                '</span></div>'
                        }

                        info +=
                            '<div class="obsidium-info-exif-full"><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32" d="m350.54 148.68l-26.62-42.06C318.31 100.08 310.62 96 302 96h-92c-8.62 0-16.31 4.08-21.92 10.62l-26.62 42.06C155.85 155.23 148.62 160 140 160H80a32 32 0 0 0-32 32v192a32 32 0 0 0 32 32h352a32 32 0 0 0 32-32V192a32 32 0 0 0-32-32h-59c-8.65 0-16.85-4.77-22.46-11.32"/><circle cx="256" cy="272" r="80" fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="32"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32" d="M124 158v-22h-24v22"/></svg><span>'
                        if (exif.Make && exif.Model) {
                            info += exif.Make + ' ' + exif.Model
                        } else {
                            info += "Unknown"
                        }
                        info += '</span></div>'
                        info += '<div class="obsidium-info-exif-full"><svg class="obsidium-info-svg-small" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2S2 6.477 2 12s4.477 10 10 10"/><path d="M17.197 9q-.15-.259-.323-.5m.937 5a6.01 6.01 0 0 1-4.311 4.311"/></g></svg><span>'

                        if (exif.LensModel) {
                            info += exif.LensModel
                        } else {
                            info += "Unknown"
                        }
                        info += '</span></div>'

                        if (exif.latitude && exif.longitude) {
                            info +=
                                '<div class="obsidium-info-gps"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M18.91 18c.915 1.368 1.301 2.203.977 2.9q-.06.128-.14.247c-.575.853-2.06.853-5.03.853H9.283c-2.97 0-4.454 0-5.029-.853a2 2 0 0 1-.14-.247c-.324-.697.062-1.532.976-2.9"/><path d="M15 9.5a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z"/><path d="M12 2c4.059 0 7.5 3.428 7.5 7.587c0 4.225-3.497 7.19-6.727 9.206a1.55 1.55 0 0 1-1.546 0C8.003 16.757 4.5 13.827 4.5 9.587C4.5 5.428 7.941 2 12 2Z"/></g></svg><span><a href="https://www.google.com/maps/place/' +
                                exif.latitude +
                                ',' +
                                exif.longitude +
                                '" target="_blank" tabindex="-1">View on map</a></span></div>'
                        }
                        info += '</div>'
                    }
                } catch (e) {
                    // Молча игнорируем, если картинка без EXIF или битая
                }
            }
        }

        // Key bindings info
        info += '<div class="obsidium-info-keybindings">'
        info += '<p><span class="obsidium-info-key">Right, Space</span>: Next slide</p>'
        info += '<p><span class="obsidium-info-key">Left, Backspace</span>: Prev slide</p>'
        info += '<p><span class="obsidium-info-key">Down / Up</span>: Hide/show interface</p>'
        info += '<p><span class="obsidium-info-key">Escape</span>: Close</p>'
        info += '<p><span class="obsidium-info-key">+ / -</span>: Zoom in/out</p>'
        info += '<p><span class="obsidium-info-key">i</span>: Toggle info panel</p>'
        info += '</div>'

        currentInfoHtml.value = info
    }

    // Public exported methods
    defineExpose({
        open,
        close,

        next,
        prev,
        goToSlide,

        toggleInfo,
        toggleInterface,
        zoomIn,
        zoomOut,

        currentIndex,
        isOpen
    })
</script>

<template>
    <Teleport to="body">
        <Transition name="obsidium-overlay">
            <div
                v-if="isOpen"
                ref="lightboxRef"
                class="obsidium"
                :class="[
                    `obsidium-theme-${props.theme}`,
                    {
                        'interface-hidden': interfaceHidden,
                        'has-thumbnails': props.thumbnails !== false && elements.length > 1,
                        'force-hide-thumbnails': currentElement?.type === 'text',
                        'info': isInfoVisible
                    }
                ]"
                :style="{
                    '--thumbnail-size': props.thumbnailsSize,
                    '--thumbnail-gap': props.thumbnailsGap
                }"
                role="dialog"
                aria-modal="true">
                <div class="obsidium-container">
                    <Transition
                        :enter-active-class="enterAnimation"
                        :leave-active-class="leaveAnimation">
                        <div
                            :key="currentIndex"
                            class="obsidium-wrapper"
                            :class="`obsidium-type-${currentElement?.type || 'image'}`"
                            @pointerdown="startDrag"
                            @pointermove="onDrag">
                            <img
                                v-if="!currentElement?.type || currentElement?.type === 'image'"
                                :src="currentElement?.src"
                                class="obsidium-image"
                                :class="{ zoomed: zoomLevel > 0 }"
                                :style="imageTransformStyle"
                                alt="">

                            <video
                                v-else-if="currentElement?.type === 'video'"
                                :src="currentElement?.src"
                                class="obsidium-video"
                                controls
                                :style="imageTransformStyle"
                                autoplay></video>

                            <div v-else-if="currentElement?.type === 'text'" :style="imageTransformStyle" class="obsidium-content-wrapper">
                                <div class="obsidium-content-box">
                                    <div class="obsidium-content-body" v-html="computedHtmlContent"></div>
                                </div>
                            </div>

                            <div
                                v-if="props.title && currentElement?.title"
                                class="obsidium-title"
                                :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }">
                                <div>{{ currentElement.title }}</div>
                            </div>

                            <div class="obsidium-wrapper-background" @click="props.clickOutsideToClose ? close() : null"></div>
                        </div>
                    </Transition>
                </div>

                <div
                    v-show="props.counter && elements.length > 1"
                    class="obsidium-counter"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }">
                    {{ currentIndex + 1 }} / {{ elements.length }}
                </div>

                <div
                    v-show="props.info"
                    class="obsidium-info-wrapper"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }"
                    v-html="currentInfoHtml"></div>

                <div
                    v-show="props.zoom"
                    class="obsidium-zoom-ratio"
                    :class="{ 'obsidium-hidden': zoomLevel === 0 }">
                    {{ currentZoomRatio }}x
                </div>

                <div
                    v-show="props.thumbnails !== false && elements.length > 1"
                    class="obsidium-thumbnails-wrapper"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 || currentElement?.type === 'text' }">
                    <div class="obsidium-thumbnails">
                        <div
                            v-for="(element, index) in elements"
                            :key="index"
                            class="obsidium-thumbnail"
                            :class="{ active: index === currentIndex }"
                            :style="{ backgroundImage: `url(${element.preview})` }"
                            @click="goToSlide(index)"></div>
                    </div>
                </div>

                <button
                    class="obsidium-btn obsidium-close"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }"
                    :inert="interfaceHidden || zoomLevel > 0"
                    tabindex="1"
                    @click="onBtnClick(close, $event)"
                    aria-label="Close">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                        <path fill="none" stroke="currentColor" stroke-dasharray="12" stroke-dashoffset="12" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 12l7 7M12 12l-7 -7M12 12l-7 7M12 12l7 -7">
                            <animate fill="freeze" attributeName="stroke-dashoffset" dur="0.3s" values="12;0" />
                        </path>
                    </svg>
                </button>

                <button
                    v-show="elements.length > 1"
                    class="obsidium-btn obsidium-next"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }"
                    :inert="interfaceHidden || zoomLevel > 0"
                    tabindex="2"
                    @click="onBtnClick(next, $event)"
                    aria-label="Next">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">
                        <path fill="currentColor" d="M7 1L5.6 2.5L13 10l-7.4 7.5L7 19l9-9z" />
                    </svg>
                </button>

                <button
                    v-show="props.info"
                    class="obsidium-btn obsidium-info"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }"
                    :inert="interfaceHidden || zoomLevel > 0"
                    tabindex="3"
                    @click="onBtnClick(toggleInfo, $event)"
                    aria-label="Info">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                        <g fill="none">
                            <circle cx="12" cy="12" r="9.25" stroke="currentColor" stroke-width="1.5" />
                            <path stroke="currentColor" stroke-linecap="round" stroke-width="1.5" d="M12 11.813v5" />
                            <circle cx="12" cy="8.438" r="1.25" fill="currentColor" />
                        </g>
                    </svg>
                </button>

                <button
                    v-show="props.hide"
                    class="obsidium-btn obsidium-interface"
                    :class="{ 'obsidium-hidden': zoomLevel > 0 }"
                    :inert="zoomLevel > 0"
                    tabindex="4"
                    @click="onBtnClick(toggleInterface, $event)"
                    aria-label="Hide interface">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
                            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575a1 1 0 0 1 0 .696a10.8 10.8 0 0 1-1.444 2.49m-6.41-.679a3 3 0 0 1-4.242-4.242" />
                            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151a1 1 0 0 1 0-.696a10.75 10.75 0 0 1 4.446-5.143M2 2l20 20" />
                        </g>
                    </svg>
                </button>

                <button
                    v-show="elements.length > 1"
                    class="obsidium-btn obsidium-prev"
                    :class="{ 'obsidium-hidden': interfaceHidden || zoomLevel > 0 }"
                    :inert="interfaceHidden || zoomLevel > 0"
                    tabindex="5"
                    @click="onBtnClick(prev, $event)"
                    aria-label="Prev">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">
                        <path fill="currentColor" d="m4 10l9 9l1.4-1.5L7 10l7.4-7.5L13 1z" />
                    </svg>
                </button>

                <button
                    v-show="props.zoom"
                    class="obsidium-btn obsidium-zoom-in"
                    :class="{ 'obsidium-hidden': !((!interfaceHidden && (!currentElement?.type || currentElement?.type === 'image')) || zoomLevel > 0) }"
                    :inert="!((!interfaceHidden && (!currentElement?.type || currentElement?.type === 'image')) || zoomLevel > 0)"
                    tabindex="6"
                    @click="onBtnClick(zoomIn, $event)"
                    aria-label="Zoom in">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21l-4.35-4.35M11 8v6m-3-3h6" />
                        </g>
                    </svg>
                </button>

                <button
                    v-show="props.zoom"
                    class="obsidium-btn obsidium-zoom-out"
                    :class="{ 'obsidium-hidden': !(zoomLevel > 0 && (!currentElement?.type || currentElement?.type === 'image')) }"
                    :inert="!(zoomLevel > 0 && (!currentElement?.type || currentElement?.type === 'image'))"
                    tabindex="7"
                    @click="onBtnClick(zoomOut, $event)"
                    aria-label="Zoom out">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21l-4.35-4.35M8 11h6" />
                        </g>
                    </svg>
                </button>

            </div>
        </Transition>
    </Teleport>
</template>