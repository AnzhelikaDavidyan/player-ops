import { defineConfig } from 'cypress'

export default defineConfig({
  e2e: {
    // The app must already be running: npm start.
    baseUrl: 'http://localhost:5173',
    supportFile: false,
  },
})
