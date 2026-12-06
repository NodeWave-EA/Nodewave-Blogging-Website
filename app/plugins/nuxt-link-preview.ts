import { defineNuxtLink } from '#app'
import { defineComponent, h } from 'vue'

const BaseNuxtLink = defineNuxtLink({
  componentName: 'BaseNuxtLink',
})

function renderExternalArrow() {
  return h(
    'svg',
    {
      'xmlns': 'http://www.w3.org/2000/svg',
      'viewBox': '0 0 24 24',
      'fill': 'none',
      'stroke': 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      'class': 'app-link-icon size-3.5 text-primary/85 shrink-0 self-center',
    },
    [
      h('path', { d: 'M7 7h10v10' }),
      h('path', { d: 'M7 17 17 7' }),
    ],
  )
}

const PreviewNuxtLink = defineComponent({
  name: 'NuxtLink',
  inheritAttrs: false,
  props: {
    to: {
      type: [String, Object],
      default: undefined,
    },
    href: {
      type: [String, Object],
      default: undefined,
    },
    preview: {
      type: Boolean,
      default: true,
    },
    underline: {
      type: Boolean,
      default: true,
    },
    icon: {
      type: Boolean,
      default: undefined,
    },
  },
  setup(props, { attrs, slots }) {
    return () => {
      const target = props.to ?? props.href
      const isExternal = typeof target === 'string' && /^https?:\/\//i.test(target)
      const hasCustomLayout = typeof attrs.class === 'string' && /\b(?:block|flex|grid)\b/.test(attrs.class)

      if (isExternal) {
        const showIcon = props.icon ?? !hasCustomLayout
        const showUnderline = props.underline && !hasCustomLayout

        return h(
          'a',
          {
            'target': '_blank',
            'rel': 'noopener noreferrer',
            ...attrs,
            'class': [
              hasCustomLayout ? '' : 'inline-flex items-baseline gap-1 font-medium text-primary',
              attrs.class,
            ],
            'href': target,
            'data-preview': props.preview ? undefined : 'false',
          },
          [
            showUnderline
              ? h('span', { class: 'app-link-underline' }, slots.default?.())
              : slots.default?.(),
            showIcon
              ? renderExternalArrow()
              : null,
          ],
        )
      }

      return h(
        BaseNuxtLink,
        {
          ...attrs,
          to: props.to,
          href: props.href,
        },
        slots,
      )
    }
  },
})

export default defineNuxtPlugin({
  name: 'nuxt-link-preview',
  enforce: 'post',
  setup(nuxtApp) {
    nuxtApp.vueApp.component('NuxtLink', PreviewNuxtLink)
  },
})
