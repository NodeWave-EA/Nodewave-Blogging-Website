<script setup lang="ts">
const props = withDefaults(defineProps<{
  type?: 'info' | 'warning' | 'danger' | 'tip'
  title?: string
}>(), {
  type: 'info',
  title: undefined,
})

const meta = computed(() => {
  switch (props.type) {
    case 'warning':
      return {
        icon: 'i-lucide-alert-triangle',
        label: props.title || 'Warning',
        border: 'border-warning/60',
        text: 'text-warning',
      }
    case 'danger':
      return {
        icon: 'i-lucide-shield-alert',
        label: props.title || 'Security Note',
        border: 'border-error/60',
        text: 'text-error',
      }
    case 'tip':
      return {
        icon: 'i-lucide-lightbulb',
        label: props.title || 'Implementation Tip',
        border: 'border-success/60',
        text: 'text-success',
      }
    default:
      return {
        icon: 'i-lucide-info',
        label: props.title || 'Note',
        border: 'border-primary/60',
        text: 'text-primary',
      }
  }
})
</script>

<template>
  <aside
    class="my-6 border-l-2 border-y border-r border-default bg-default/25 p-4 sm:p-5 space-y-2"
    :class="meta.border"
  >
    <div
      class="flex items-center gap-2 font-mono text-xs uppercase tracking-wider font-semibold"
      :class="meta.text"
    >
      <UIcon
        :name="meta.icon"
        class="size-4 shrink-0"
      />
      <span>{{ meta.label }}</span>
    </div>
    <div class="text-sm text-muted leading-relaxed [&>p]:mb-0">
      <slot />
    </div>
  </aside>
</template>
