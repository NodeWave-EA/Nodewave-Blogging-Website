<script setup lang="ts">
defineProps<{
  id?: string
}>()
</script>

<template>
  <h1
    :id="id"
    class="group scroll-mt-28 font-display text-2xl sm:text-3xl font-bold tracking-tight text-highlighted mt-10 first:mt-0 mb-5 pb-3 border-b border-default"
  >
    <NuxtLink
      v-if="id"
      :to="`#${id}`"
      class="inline-flex items-baseline gap-2 hover:text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span
        aria-hidden="true"
        class="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 font-mono text-base sm:text-lg text-primary transition-opacity select-none"
      >#</span>
      <span><slot /></span>
    </NuxtLink>
    <span v-else><slot /></span>
  </h1>
</template>
