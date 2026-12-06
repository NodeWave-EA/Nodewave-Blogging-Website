<script setup lang="ts">
import { defineNuxtLink } from '#app'

import type { CSSProperties } from 'vue'
import type { LinkPreviewPayload } from '~/composables/use-link-preview'

defineOptions({
  name: 'LinkPreview',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<{
  /** When true, acts as the single global listener for all external <a> links on the page */
  global?: boolean
  /** Destination URL when used as an inline link component */
  to?: string
  target?: '_blank' | '_parent' | '_self' | '_top' | (string & {}) | null
  preview?: boolean
  prefetch?: boolean
  underline?: boolean
  icon?: boolean
}>(), {
  global: false,
  to: '',
  target: undefined,
  preview: true,
  prefetch: false,
  underline: true,
  icon: undefined,
})

type PlacementSide = 'top' | 'bottom' | 'right' | 'left'

const VIEWPORT_PADDING = 16
const ANCHOR_GAP = 10
const ARROW_EDGE_PADDING = 14

const BaseNuxtLink = defineNuxtLink({
  componentName: 'BaseNuxtLink',
})

const isExternal = computed(() => /^https?:\/\//i.test(props.to))
const shouldPreview = computed(() => isExternal.value && props.preview)
const showExternalIcon = computed(() => props.icon ?? isExternal.value)

const resolvedTarget = computed(() =>
  props.target ?? (isExternal.value ? '_blank' : undefined))

const resolvedRel = computed(() =>
  isExternal.value ? 'noopener noreferrer' : undefined)

const { fetchPreview } = useLinkPreview()

const triggerRef = ref<HTMLAnchorElement | null>(null)
const popoverRef = ref<HTMLElement | null>(null)
const activeAnchor = ref<HTMLAnchorElement | null>(null)
const data = ref<LinkPreviewPayload | null>(null)
const loading = ref(false)
const visible = ref(false)
const activeSide = ref<PlacementSide>('top')
const imageFailed = ref(false)
const coords = reactive({ top: 0, left: 0 })
const arrowCoords = reactive({ x: 0, y: 0 })

let openTimer: ReturnType<typeof setTimeout> | null = null
let closeTimer: ReturnType<typeof setTimeout> | null = null

function clearTimers() {
  if (openTimer) {
    clearTimeout(openTimer)
    openTimer = null
  }
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

function cancelClose() {
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

const cleanHost = computed(() => {
  const href = activeAnchor.value?.href || props.to || ''
  if (!href)
    return ''
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return href
  }
})

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(min, value), Math.max(min, max))
}

function measurePopoverDimensions(): { width: number, height: number } {
  const el = popoverRef.value
  const fallbackWidth = Math.min(384, window.innerWidth - VIEWPORT_PADDING * 2)
  const fallbackHeight = data.value?.image && !imageFailed.value
    ? 310
    : 148

  if (!el) {
    return { width: fallbackWidth, height: fallbackHeight }
  }

  const rect = el.getBoundingClientRect()
  return {
    width: rect.width > 0
      ? rect.width
      : fallbackWidth,
    height: rect.height > 0
      ? rect.height
      : fallbackHeight,
  }
}

function positionPopover(anchor: HTMLAnchorElement) {
  const rect = anchor.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const { width, height } = measurePopoverDimensions()

  const spaceTop = rect.top - VIEWPORT_PADDING - ANCHOR_GAP
  const spaceBottom = vh - rect.bottom - VIEWPORT_PADDING - ANCHOR_GAP
  const spaceRight = vw - rect.right - VIEWPORT_PADDING - ANCHOR_GAP
  const spaceLeft = rect.left - VIEWPORT_PADDING - ANCHOR_GAP

  let side: PlacementSide = 'top'
  if (spaceTop >= height) {
    side = 'top'
  } else if (spaceBottom >= height) {
    side = 'bottom'
  } else if (spaceRight >= width) {
    side = 'right'
  } else if (spaceLeft >= width) {
    side = 'left'
  } else {
    const candidates: Array<{ side: PlacementSide, space: number }> = [
      { side: 'bottom', space: spaceBottom },
      { side: 'top', space: spaceTop },
      { side: 'right', space: spaceRight },
      { side: 'left', space: spaceLeft },
    ]
    candidates.sort((a, b) => b.space - a.space)
    side = candidates[0]?.side ?? 'bottom'
  }

  activeSide.value = side

  const anchorCenterX = rect.left + rect.width / 2
  const anchorCenterY = rect.top + rect.height / 2
  const maxLeft = vw - width - VIEWPORT_PADDING
  const maxTop = vh - height - VIEWPORT_PADDING

  if (side === 'top') {
    coords.left = clamp(anchorCenterX - width / 2, VIEWPORT_PADDING, maxLeft)
    coords.top = clamp(rect.top - ANCHOR_GAP - height, VIEWPORT_PADDING, maxTop)
    arrowCoords.x = clamp(anchorCenterX - coords.left, ARROW_EDGE_PADDING, width - ARROW_EDGE_PADDING)
  } else if (side === 'bottom') {
    coords.left = clamp(anchorCenterX - width / 2, VIEWPORT_PADDING, maxLeft)
    coords.top = clamp(rect.bottom + ANCHOR_GAP, VIEWPORT_PADDING, maxTop)
    arrowCoords.x = clamp(anchorCenterX - coords.left, ARROW_EDGE_PADDING, width - ARROW_EDGE_PADDING)
  } else if (side === 'right') {
    coords.left = clamp(rect.right + ANCHOR_GAP, VIEWPORT_PADDING, maxLeft)
    coords.top = clamp(anchorCenterY - height / 2, VIEWPORT_PADDING, maxTop)
    arrowCoords.y = clamp(anchorCenterY - coords.top, ARROW_EDGE_PADDING, height - ARROW_EDGE_PADDING)
  } else {
    coords.left = clamp(rect.left - ANCHOR_GAP - width, VIEWPORT_PADDING, maxLeft)
    coords.top = clamp(anchorCenterY - height / 2, VIEWPORT_PADDING, maxTop)
    arrowCoords.y = clamp(anchorCenterY - coords.top, ARROW_EDGE_PADDING, height - ARROW_EDGE_PADDING)
  }
}

async function repositionAfterRender(anchor: HTMLAnchorElement) {
  await nextTick()
  if (activeAnchor.value === anchor && visible.value) {
    positionPopover(anchor)
  }
}

async function openForAnchor(anchor: HTMLAnchorElement) {
  const href = anchor.href
  if (!href || !/^https?:\/\//i.test(href))
    return

  cancelClose()

  activeAnchor.value = anchor
  imageFailed.value = false
  data.value = null
  loading.value = true
  visible.value = true

  positionPopover(anchor)
  await repositionAfterRender(anchor)

  const result = await fetchPreview(href)

  if (activeAnchor.value === anchor) {
    loading.value = false
    data.value = result
    await repositionAfterRender(anchor)
  }
}

function handlePreviewImageLoad() {
  if (activeAnchor.value && visible.value) {
    positionPopover(activeAnchor.value)
  }
}

function handlePreviewImageError() {
  imageFailed.value = true
  if (activeAnchor.value && visible.value) {
    void repositionAfterRender(activeAnchor.value)
  }
}

function scheduleOpen(anchor: HTMLAnchorElement) {
  if (openTimer)
    clearTimeout(openTimer)
  cancelClose()

  openTimer = setTimeout(() => {
    void openForAnchor(anchor)
  }, 200)
}

function scheduleClose() {
  if (openTimer) {
    clearTimeout(openTimer)
    openTimer = null
  }
  closeTimer = setTimeout(() => {
    visible.value = false
    activeAnchor.value = null
  }, 150)
}

function findExternalAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element))
    return null

  const anchor = target.closest('a[href]')
  if (!(anchor instanceof HTMLAnchorElement))
    return null

  if (popoverRef.value?.contains(anchor))
    return null

  const rawHref = anchor.getAttribute('href') ?? ''
  if (!/^https?:\/\//i.test(rawHref))
    return null

  if (anchor.dataset.preview === 'false')
    return null

  if (props.global && anchor.dataset.linkPreviewInstance === 'true')
    return null

  return anchor
}

function onDocumentPointerOver(event: MouseEvent) {
  const anchor = findExternalAnchor(event.target)
  if (!anchor)
    return

  if (anchor === activeAnchor.value && visible.value) {
    cancelClose()
    return
  }

  scheduleOpen(anchor)
}

function onDocumentPointerOut(event: MouseEvent) {
  const anchor = findExternalAnchor(event.target)
  if (!anchor)
    return

  const related = event.relatedTarget
  if (related instanceof Node) {
    if (anchor.contains(related) || popoverRef.value?.contains(related))
      return
  }

  scheduleClose()
}

function onDocumentFocusIn(event: FocusEvent) {
  const anchor = findExternalAnchor(event.target)
  if (anchor)
    scheduleOpen(anchor)
}

function onDocumentFocusOut(event: FocusEvent) {
  const anchor = findExternalAnchor(event.target)
  if (!anchor)
    return

  const related = event.relatedTarget
  if (related instanceof Node && popoverRef.value?.contains(related))
    return

  scheduleClose()
}

function onWindowScrollOrResize() {
  if (!visible.value || !activeAnchor.value)
    return
  positionPopover(activeAnchor.value)
}

function onInlineEnter() {
  if (shouldPreview.value && triggerRef.value) {
    scheduleOpen(triggerRef.value)
  }
}

function onInlineLeave(event: MouseEvent | FocusEvent) {
  const related = event.relatedTarget
  if (related instanceof Node && popoverRef.value?.contains(related))
    return
  scheduleClose()
}

const transformOriginClass = computed(() => {
  switch (activeSide.value) {
    case 'bottom':
      return 'origin-top'
    case 'right':
      return 'origin-left'
    case 'left':
      return 'origin-right'
    default:
      return 'origin-bottom'
  }
})

const arrowClasses = computed(() => {
  switch (activeSide.value) {
    case 'bottom':
      return '-top-[5px] -translate-x-1/2 border-t border-l'
    case 'right':
      return '-left-[5px] -translate-y-1/2 border-b border-l'
    case 'left':
      return '-right-[5px] -translate-y-1/2 border-t border-r'
    default:
      return '-bottom-[5px] -translate-x-1/2 border-b border-r'
  }
})

const arrowStyle = computed<CSSProperties>(() => {
  if (activeSide.value === 'top' || activeSide.value === 'bottom') {
    return { left: `${arrowCoords.x}px` }
  }
  return { top: `${arrowCoords.y}px` }
})

onMounted(() => {
  if (props.global) {
    document.addEventListener('mouseover', onDocumentPointerOver, { passive: true })
    document.addEventListener('mouseout', onDocumentPointerOut, { passive: true })
    document.addEventListener('focusin', onDocumentFocusIn, { passive: true })
    document.addEventListener('focusout', onDocumentFocusOut, { passive: true })
  } else if (props.prefetch && shouldPreview.value) {
    void fetchPreview(props.to)
  }

  window.addEventListener('scroll', onWindowScrollOrResize, { passive: true })
  window.addEventListener('resize', onWindowScrollOrResize, { passive: true })
})

onBeforeUnmount(() => {
  if (props.global) {
    document.removeEventListener('mouseover', onDocumentPointerOver)
    document.removeEventListener('mouseout', onDocumentPointerOut)
    document.removeEventListener('focusin', onDocumentFocusIn)
    document.removeEventListener('focusout', onDocumentFocusOut)
  }

  window.removeEventListener('scroll', onWindowScrollOrResize)
  window.removeEventListener('resize', onWindowScrollOrResize)
  clearTimers()
})
</script>

<template>
  <!-- Inline External Link Mode -->
  <a
    v-if="!global && isExternal"
    ref="triggerRef"
    :href="to"
    :target="resolvedTarget"
    :rel="resolvedRel"
    :data-preview="preview ? undefined : 'false'"
    data-link-preview-instance="true"
    v-bind="$attrs"
    class="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    @pointerenter="onInlineEnter"
    @pointerleave="onInlineLeave"
    @focus="onInlineEnter"
    @blur="onInlineLeave"
  >
    <span :class="underline ? 'app-link-underline' : ''">
      <slot />
    </span>

    <UIcon
      v-if="showExternalIcon"
      name="i-lucide-arrow-up-right"
      mode="svg"
      class="app-link-icon size-3.5 text-primary/85 shrink-0"
      aria-hidden="true"
    />
  </a>

  <!-- Inline Internal / Anchor Link Mode -->
  <BaseNuxtLink
    v-else-if="!global"
    :to="to"
    :target="target"
    v-bind="$attrs"
    class="inline-flex items-baseline gap-1 font-medium text-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
  >
    <span :class="underline ? 'app-link-underline' : ''">
      <slot />
    </span>

    <UIcon
      v-if="icon"
      name="i-lucide-arrow-right"
      mode="svg"
      class="app-link-icon size-3.5 text-primary/85 shrink-0"
      aria-hidden="true"
    />
  </BaseNuxtLink>

  <!-- Shared Floating Preview Card -->
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-[0.97]"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-[0.97]"
    >
      <div
        v-if="visible && activeAnchor"
        ref="popoverRef"
        role="tooltip"
        :data-side="activeSide"
        class="fixed z-50 w-80 sm:w-96 p-0 rounded-xs border border-(--app-border) bg-(--app-surface-subtle)/95 dark:bg-(--app-surface-subtle)/95 backdrop-blur-md shadow-xl overflow-visible text-left pointer-events-auto"
        :class="transformOriginClass"
        :style="{
          left: `${coords.left}px`,
          top: `${coords.top}px`,
        }"
        @pointerenter="cancelClose"
        @pointerleave="scheduleClose"
      >
        <!-- Directional Pointer Arrow -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute z-10 size-2.5 rotate-45 border-(--app-border) bg-(--app-surface-subtle)"
          :class="arrowClasses"
          :style="arrowStyle"
        />

        <a
          :href="activeAnchor.href"
          target="_blank"
          rel="noopener noreferrer"
          data-preview="false"
          class="relative block rounded-xs overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <div
            v-if="loading && !data"
            class="p-4 space-y-2.5"
          >
            <div class="flex items-center gap-2">
              <USkeleton class="size-4 rounded-xs" />
              <USkeleton class="h-3 w-28 rounded-xs" />
            </div>
            <USkeleton class="h-4 w-3/4 rounded-xs" />
            <USkeleton class="h-3 w-full rounded-xs" />
            <USkeleton class="h-3 w-2/3 rounded-xs" />
          </div>

          <div v-else>
            <div
              v-if="data?.image && !imageFailed"
              class="aspect-[1.91/1] w-full overflow-hidden border-b border-(--app-border) bg-muted/20"
            >
              <img
                :src="data.image"
                :alt="data.title || cleanHost"
                loading="lazy"
                class="h-full w-full object-cover object-top"
                @load="handlePreviewImageLoad"
                @error="handlePreviewImageError"
              >
            </div>

            <div class="p-3.5 sm:p-4 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <img
                    v-if="data?.favicon"
                    :src="data.favicon"
                    alt=""
                    class="size-3.5 shrink-0 object-contain"
                    @error="($event.target as HTMLImageElement).style.display = 'none'"
                  >
                  <span class="font-mono text-[10px] uppercase tracking-wider text-primary truncate">
                    {{ data?.siteName || cleanHost }}
                  </span>
                </div>

                <UIcon
                  name="i-lucide-external-link"
                  class="size-3 text-muted shrink-0"
                  aria-hidden="true"
                />
              </div>

              <p class="font-display text-xs sm:text-sm font-bold text-highlighted leading-snug line-clamp-2">
                {{ data?.title || cleanHost }}
              </p>

              <p
                v-if="data?.description"
                class="text-xs text-muted leading-relaxed line-clamp-2"
              >
                {{ data.description }}
              </p>

              <p class="pt-1 font-mono text-[10px] text-muted/80 truncate">
                {{ data?.hostname || cleanHost }}
              </p>
            </div>
          </div>
        </a>
      </div>
    </Transition>
  </Teleport>
</template>
