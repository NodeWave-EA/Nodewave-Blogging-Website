<script setup lang="ts">
import { useClipboard } from '@vueuse/core'

const props = withDefaults(defineProps<{
  code?: string
  language?: string
  filename?: string
  highlights?: number[]
  meta?: string
  class?: string
}>(), {
  code: '',
  language: undefined,
  filename: undefined,
  highlights: () => [],
  meta: undefined,
  class: undefined,
})

const { copy, copied } = useClipboard({
  source: () => props.code,
})

const headerLabel = computed(() => props.filename || props.language || 'code')
</script>

<template>
  <div class="my-6 rounded-xs border border-(--app-border) bg-(--app-surface-subtle)/75 dark:bg-(--app-surface-subtle)/85 backdrop-blur-xs ring-1 ring-inset ring-white/45 dark:ring-white/6 shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05),0_8px_20px_-6px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_16px_-2px_rgba(0,0,0,0.4)] overflow-hidden transition-colors duration-300">
    <div class="px-4 py-2 border-b border-(--app-border) bg-(--app-bg)/70 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span
          class="size-1.5 rounded-full bg-primary-500/80 shrink-0"
          aria-hidden="true"
        />
        <span class="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 truncate">
          {{ headerLabel }}
        </span>
      </div>

      <UButton
        v-if="code"
        type="button"
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        class="rounded-xs border border-transparent hover:border-(--app-border) hover:bg-(--app-surface-hover) font-mono text-[10px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 hover:text-primary-600 dark:hover:text-primary-400 transition-all"
        @click="copy(code)"
      >
        {{ copied ? 'Copied' : 'Copy' }}
      </UButton>
    </div>

    <pre
      :class="props.class"
      class="p-4 overflow-x-auto bg-transparent font-mono text-xs sm:text-[13px] leading-relaxed text-highlighted [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:rounded-none"
    ><slot /></pre>
  </div>
</template>
