import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    css: {
      include: [/styles\/(agents|components\/(AgentCard|AiList))\.css/],
    },
    server: {
      deps: {
        inline: ['@emporix/api-calls'],
      },
    },
  },
})
