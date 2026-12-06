import antfu from '@antfu/eslint-config'

// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  antfu({
    name: '@antfu/eslint-config-nuxt',
    vue: true,
    typescript: true,
    antislop: true,
    type: 'app',

    // Enable all built-in data/markup parsers
    jsonc: true,
    yaml: true,
    toml: true,
    markdown: true,

    // Enable all external formatters (powered by eslint-plugin-format)
    // formatters: true,
    formatters: {
      css: true, // Formats CSS, Less, SCSS, and Vue <style> blocks
      html: true, // Formats HTML files
      markdown: 'prettier', // Formats Markdown files (or 'dprint')
      graphql: true, // Formats GraphQL files
      xml: true, // Formats XML files (requires @prettier/plugin-xml)
      svg: true, // Formats SVG files (requires @prettier/plugin-xml)
    },

    // stylistic rules
    // stylistic: true,
    stylistic: {
      indent: 2,
      experimental: true,
      quotes: 'single',
      semi: false,
      overrides: {
        'style/comma-dangle': ['error', 'always-multiline'],
        'style/brace-style': ['error', '1tbs'],
      },
    },
    ignores: [
      '.data',
      '.nuxt',
      '.output',
      'dist',
      '**public/**/BingSiteAuth.xml',
    ],
  }, {
    rules: {
      'vue/max-attributes-per-line': [
        'error',
        {
          singleline: {
            max: 2,
          },
          multiline: {
            max: 1,
          },
        },
      ],
      'ts/no-redeclare': 'off',
      'ts/consistent-type-definitions': ['error', 'type'],
      'no-console': ['warn'],
      'antfu/no-top-level-await': ['off'],
      'node/prefer-global/process': ['off'],
      'node/no-process-env': ['error'],
      'perfectionist/sort-imports': [
        'error',
        {
          type: 'natural',
          order: 'asc',
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'side-effect',
            'type',
            'unknown',
          ],
          internalPattern: ['^~/.+'],
        },
      ],
      'unicorn/filename-case': [
        'error',
        {
          case: 'kebabCase',
          ignore: ['README.md'],
        },
      ],
    },
  }, {
    files: ['**/*.md'],
    rules: {
      'no-trailing-spaces': 'off',
    },
  }, {
    files: ['**/components/prose/*.vue'],
    rules: {
      'unicorn/filename-case': 'off',
    },
  }),
)
