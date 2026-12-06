<script setup lang="ts">
defineProps<{
  src?: string
  alt?: string
  width?: string | number
  height?: string | number
}>()
</script>

<template>
  <figure class="my-6 border border-default bg-muted/20">
    <NuxtImg
      v-if="src"
      :src="src"
      :alt="alt ?? ''"
      :width="width"
      :height="height"
      format="webp"
      loading="lazy"
      class="w-full h-auto max-h-[36rem] object-contain block"
    />
    <figcaption
      v-if="alt"
      class="px-4 py-2.5 border-t border-default font-mono text-xs text-muted"
    >
      {{ alt }}
    </figcaption>
  </figure>
</template>
