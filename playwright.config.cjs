const baseURL =
  process.env.STUDIO_URL ||
  (process.env.CI ? "http://127.0.0.1:4173" : "http://127.0.0.1:5173");
module.exports = {
  testDir: "./tests/browser",
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    launchOptions: process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : {},
  },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  webServer: process.env.CI
    ? {
        command: "npm run preview",
        url: baseURL,
        reuseExistingServer: false,
        timeout: 30000,
      }
    : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
};
