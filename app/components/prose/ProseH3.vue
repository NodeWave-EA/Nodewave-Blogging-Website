<script setup lang="ts">
defineProps<{
  id?: string
}>()
</script>

<template>
  <h3
    :id="id"
    class="group scroll-mt-28 font-display text-base sm:text-lg font-bold tracking-tight text-highlighted mt-7 mb-2.5"
  >
    <NuxtLink
      v-if="id"
      :to="`#${id}`"
      class="inline-flex items-baseline gap-1.5 hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span
        aria-hidden="true"
        class="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 font-mono text-xs sm:text-sm text-primary transition-opacity select-none"
      >#</span>
      <span><slot /></span>
    </NuxtLink>
    <span v-else><slot /></span>
  </h3>
</template>
