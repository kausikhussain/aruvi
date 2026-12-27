import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";

function findChromeExecutable(): string | undefined {
  const localAppData = process.env.LOCALAPPDATA || "";
  const playwrightDir = path.join(localAppData, "ms-playwright");
  if (fs.existsSync(playwrightDir)) {
    const dirs = fs
      .readdirSync(playwrightDir)
      .filter((d) => d.startsWith("chromium-"))
      .sort()
      .reverse();
    for (const d of dirs) {
      const candidate = path.join(playwrightDir, d, "chrome-win64", "chrome.exe");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const chromePath = findChromeExecutable();

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  expect: {
    timeout: 14_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        launchOptions: {
          executablePath: chromePath,
          args: [
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--no-sandbox",
          ],
        },
      },
    },
    {
      name: "webkit",
      use: {
        browserName: "webkit",
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
