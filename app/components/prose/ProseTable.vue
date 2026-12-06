<template>
  <div class="my-6 w-full overflow-x-auto border border-default">
    <table class="w-full border-collapse text-left font-mono text-xs sm:text-[13px] [&_thead]:border-b [&_thead]:border-default [&_thead]:bg-default/40 [&_th]:px-4 [&_th]:py-3 [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-highlighted [&_tbody_tr]:border-b [&_tbody_tr:last-child]:border-b-0 [&_tbody_tr]:border-default [&_td]:px-4 [&_td]:py-3 [&_td]:text-muted">
      <slot />
    </table>
  </div>
</template>
