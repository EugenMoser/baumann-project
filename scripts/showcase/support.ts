// Shared by the capture and explore specs: the write guard on every browser
// context and the admin login (spec D5). Nothing here prints a credential,
// a cookie or a request header.
import type {
  BrowserContext,
  BrowserContextOptions,
  Page,
} from "@playwright/test";
import type { ShowcaseEnv } from "./env";
import { createWriteGuard } from "./guard";

// browser.newContext() does not inherit `use` from the config, so the base
// URL and the origin-bound basic auth are set here for every context.
export function contextOptions(
  env: ShowcaseEnv,
  extra: BrowserContextOptions = {}
): BrowserContextOptions {
  return {
    baseURL: env.baseUrl.href,
    ...(env.basicAuth
      ? { httpCredentials: { ...env.basicAuth, origin: env.origin } }
      : {}),
    deviceScaleFactor: 1,
    ...extra,
  };
}

export type WriteGuard = {
  install(context: BrowserContext): Promise<void>;
  // "METHOD /path" of every aborted request.
  violations: string[];
};

// One guard for the whole run, so "one AI request" counts across contexts.
export function createRunGuard(env: ShowcaseEnv): WriteGuard {
  const decide = createWriteGuard(env.origin);
  const violations: string[] = [];
  return {
    violations,
    async install(context) {
      await context.route("**/*", async (route) => {
        const request = route.request();
        const decision = decide({
          method: request.method(),
          url: request.url(),
          headers: request.headers(),
        });
        if (decision.allow) {
          await route.continue();
          return;
        }
        violations.push(decision.reason);
        await route.abort();
      });
    },
  };
}

// The original error is dropped on purpose: a failed fill or click would
// quote the typed value in its call log.
export async function login(page: Page, env: ShowcaseEnv): Promise<void> {
  const response = await page.goto("/admin/login");
  if (!response || response.status() !== 200) {
    throw new Error(
      `login page answered HTTP ${response ? response.status() : "none"}`
    );
  }
  try {
    await page.getByLabel("E-Mail").fill(env.adminEmail);
    await page.getByLabel("Passwort").fill(env.adminPassword);
    await page.getByRole("button", { name: "Anmelden" }).click();
    await page.waitForURL(/\/admin\/produkte$/, { timeout: 15_000 });
  } catch {
    throw new Error("login failed");
  }
}
