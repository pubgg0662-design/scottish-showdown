/** @type {import('@playwright/test').PlaywrightTestConfig} */
module.exports = {
  testDir: './tests',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    // Local Linux runs can opt into hardware WebGL. Keep the software
    // renderer as the default on CI without a display.
    launchOptions: process.env.SHOWDOWN_GPU ? {
      args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl'],
    } : {},
  },
  webServer: {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4173/index.html',
    reuseExistingServer: true,
    timeout: 10000,
  },
};
