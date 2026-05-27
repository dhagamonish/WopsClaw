import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'src/setup.ts',
        'src/demos/',
        '**/*.config.ts',
        '**/*.d.ts'
      ]
    },
    // Set up test environment variables
    env: {
      NODE_ENV: 'test',
      AUTHORIZED_USER_NUMBER: '15551234567',
      LLM_PROVIDER: 'ollama', // Use ollama for testing to avoid external API calls
      OLLAMA_HOST: 'http://localhost:11434',
      OLLAMA_MODEL: 'llama3.3',
      ENABLE_TELEMETRY: 'false',
      DASHBOARD_PORT: '0' // Disable dashboard during tests
    },
    // Timeout for tests
    timeout: 10000,
    // Run tests in sequence for better debugging
    sequence: {
      shuffle: false
    }
  }
});