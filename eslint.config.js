import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'

export default defineConfigWithVueTs(
  { ignores: ['dist/**', 'docs/**', '.claude/**'] },
  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  {
    rules: {
      // Line breaks are left to the author; this project has no formatter.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      // Optional props are declared in their TypeScript type.
      'vue/require-default-prop': 'off',
    },
  },
  {
    files: ['src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: [
            'vue', 'vue-router', 'pinia', '@supabase/*', '@/app/**',
            '**/application/**', '**/infrastructure/**', '**/ui/**',
          ],
          message: 'The domain must not depend on frameworks or outer layers.',
        }],
      }],
    },
  },
  {
    files: ['src/shared/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@/app/**', '@/modules/**'],
          message: 'Shared code must not depend on the app or its modules.',
        }],
      }],
    },
  },
)
