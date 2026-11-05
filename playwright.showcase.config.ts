import { defineConfig } from "@playwright/test";
import { loadShowcaseEnv } from "./scripts/showcase/load";

// Own config: `pnpm e2e` and CI never run the showcase capture. Bad input
// ends the run with exit code 2 here, before a browser starts.
const env = loadShowcaseEnv();

// A failed run must not leave a text snapshot of the page (for example the
// login form) in test-results/error-context.md.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";

export default defineConfig({
  testDir: "./scripts/showcase",
  testMatch: /\.spec\.ts$/,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: env.baseUrl.href,
    // Bound to the preview origin: never sent to another host.
    ...(env.basicAuth
      ? { httpCredentials: { ...env.basicAuth, origin: env.origin } }
      : {}),
  },
  projects: [
    { name: "capture", testMatch: /capture\.spec\.ts$/ },
    { name: "explore", testMatch: /explore\.spec\.ts$/ },
  ],
});
