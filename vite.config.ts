import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  test: {
    css: { include: [/styles\.css/] },
  },
})
