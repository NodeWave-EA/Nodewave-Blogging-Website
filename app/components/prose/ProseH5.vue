<script setup lang="ts">
defineProps<{
  id?: string
}>()
</script>

<template>
  <h5
    :id="id"
    class="group scroll-mt-28 font-mono text-[11px] sm:text-xs uppercase tracking-widest font-semibold text-primary mt-5 mb-2"
  >
    <NuxtLink
      v-if="id"
      :to="`#${id}`"
      class="inline-flex items-baseline gap-1.5 hover:text-highlighted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span
        aria-hidden="true"
        class="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 text-primary transition-opacity select-none"
      >#</span>
      <span><slot /></span>
    </NuxtLink>
    <span v-else><slot /></span>
  </h5>
</template>
