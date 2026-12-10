import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    launchOptions: process.env.E2E_CHROMIUM ? {executablePath:process.env.E2E_CHROMIUM} : undefined,
  },
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command:"npm run dev -- --hostname 127.0.0.1",url:"http://127.0.0.1:3000",reuseExistingServer:!process.env.CI,
  },
});
