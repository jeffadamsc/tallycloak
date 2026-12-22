import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: {
    channel:
      process.env.TALLYCLOAK_TEST_BROWSER ?? process.env.WAYFINDER_TEST_BROWSER,
    baseURL: "http://127.0.0.1:4182",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
    {
      name: "phone",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `"${process.execPath}" apps/api/server.ts`,
    url: "http://127.0.0.1:4182/",
    env: {
      PORT: "4182",
      TALLYCLOAK_DB: ":memory:",
      TALLYCLOAK_PUBLIC_ORIGIN: "",
      TALLYCLOAK_MODEL: "",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
    },
    reuseExistingServer: false,
  },
});
