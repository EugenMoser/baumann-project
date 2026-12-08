// Showcase capture (spec D3, D4, D5): seven screenshots and the GIF of the AI
// assistant. Run through `pnpm showcase:capture`. The write guard aborts
// every request that could change data, except the login and one AI request.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { loadShowcaseEnv } from "./load";
import { gifArgs, publishOutput } from "./output";
import { resolveProduct } from "./product";
import {
  contextOptions,
  createRunGuard,
  failureMessage,
  login,
  type WriteGuard,
} from "./support";

const env = loadShowcaseEnv();
const product = resolveProduct(env);
const outDir = env.outDir ?? "docs/screenshots";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const VIDEO = { width: 1280, height: 800 };

const PNG_FILES = [
  "home.png",
  "category.png",
  "product.png",
  "product-mobile.png",
  "admin-products.png",
  "admin-editor.png",
  "admin-sorting.png",
];
const GIF_FILE = "ai-assistant.gif";
const MAX_PNG_BYTES = 600 * 1024;
const MAX_GIF_BYTES = 5 * 1024 * 1024;
const MAX_GIF_SECONDS = 25;
// How long the pending state stays in the GIF after the click, and how much
// of the end of the cut is left out so the first frame with the boxes shows.
const PENDING_SECONDS = 1;
const BOX_MARGIN_SECONDS = 0.3;
const MODEL_TIMEOUT = 90_000;

const suggestButton = (page: Page) =>
  page.getByRole("button", { name: "Mit KI vorschlagen" });
const box = (page: Page, label: string) =>
  page.getByRole("group", { name: `KI-Vorschlag: ${label}`, exact: true });

// Worst case of one settle(): 10 s network idle plus 10 s images.
const SETTLE_SECONDS = 20;

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {
    // A page that keeps polling never idles; the picture is checked by eye.
  });
  await page.evaluate(() => document.fonts.ready);
  // Only images inside the viewport count: the screenshots are viewport-only,
  // so lazy images further down must not stall the wait. A broken image never
  // completes, so the wait is bounded as well.
  await page
    .waitForFunction(
      () =>
        Array.from(document.images)
          .filter((image) => {
            const rect = image.getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.height > 0 &&
              rect.bottom > 0 &&
              rect.top < window.innerHeight &&
              rect.right > 0 &&
              rect.left < window.innerWidth
            );
          })
          .every((image) => image.complete),
      undefined,
      { timeout: 10_000 }
    )
    .catch(() => undefined);
}

test.describe.serial("showcase capture", () => {
  let guard: WriteGuard;
  let tmp: string;
  let gifReady = false;
  let productName = "";

  test.beforeAll(() => {
    guard = createRunGuard(env);
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "showcase-capture-"));
  });

  // A blocked write usually surfaces as a timeout or a failed login first:
  // name the blocked requests (method and path only) for any failed test.
  test.afterEach(({}, testInfo) => {
    if (
      guard &&
      testInfo.status !== testInfo.expectedStatus &&
      guard.violations.length > 0
    ) {
      console.error(failureMessage("test failed", guard.violations));
    }
  });

  // Real-data screenshots and the video must not linger in the temp
  // directory, whether the run succeeded or not.
  test.afterAll(() => {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  });

  async function newContext(
    browser: Browser,
    extra: BrowserContextOptions
  ): Promise<BrowserContext> {
    const context = await browser.newContext(contextOptions(env, extra));
    await guard.install(context);
    return context;
  }

  // The editor must belong to the product of the public page: a wrong admin
  // id would otherwise show another product or a 404 page.
  async function expectEditorOf(page: Page): Promise<void> {
    try {
      await page
        .getByRole("heading", { level: 1, name: productName, exact: true })
        .waitFor({ timeout: 10_000 });
    } catch {
      throw new Error(
        "the admin id of the showcase product does not match its public page; check SHOWCASE_PRODUCT in scripts/showcase/product.ts"
      );
    }
  }

  async function shot(page: Page, file: string): Promise<void> {
    await settle(page);
    await page.screenshot({ path: path.join(tmp, file) });
  }

  test("public pages", async ({ browser }) => {
    // Four pages: navigation (30 s) and one settle each, plus slack.
    test.setTimeout(4 * (30 + SETTLE_SECONDS) * 1000 + 30_000);
    const desktop = await newContext(browser, { viewport: DESKTOP });
    const page = await desktop.newPage();

    await page.goto("/");
    await shot(page, "home.png");

    await page.goto(`/produkte/${product.category}`);
    await shot(page, "category.png");

    const productUrl = `/produkte/${product.category}/${product.slug}`;
    const response = await page.goto(productUrl);
    if (!response || response.status() !== 200) {
      throw new Error(
        `showcase product ${product.category}/${product.slug} answered HTTP ${response ? response.status() : "none"}; check SHOWCASE_PRODUCT in scripts/showcase/product.ts`
      );
    }
    productName =
      (
        await page.getByRole("heading", { level: 1 }).first().textContent()
      )?.trim() ?? "";
    if (productName === "") {
      throw new Error("the public product page has no heading");
    }
    await shot(page, "product.png");
    await desktop.close();

    const mobile = await newContext(browser, { viewport: MOBILE });
    const mobilePage = await mobile.newPage();
    await mobilePage.goto(productUrl);
    await shot(mobilePage, "product-mobile.png");
    await mobile.close();

    expect(guard.violations).toEqual([]);
  });

  let storageState: Awaited<ReturnType<BrowserContext["storageState"]>>;

  test("admin pages", async ({ browser }) => {
    // Login (15 s plus navigation), three pages with one settle each, slack.
    test.setTimeout(60_000 + 3 * (30 + SETTLE_SECONDS) * 1000 + 30_000);
    const context = await newContext(browser, { viewport: DESKTOP });
    const page = await context.newPage();
    await login(page, env, guard);

    await shot(page, "admin-products.png");

    await page.goto(`/admin/produkte/${product.adminId}`);
    await expectEditorOf(page);
    await shot(page, "admin-editor.png");

    await page
      .getByRole("heading", { name: "Farben", exact: true })
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    await shot(page, "admin-sorting.png");

    storageState = await context.storageState();
    await context.close();
    expect(guard.violations).toEqual([]);
  });

  test("AI assistant video", async ({ browser }) => {
    test.setTimeout(MODEL_TIMEOUT + 90_000);
    const context = await newContext(browser, {
      viewport: VIDEO,
      storageState,
      recordVideo: { dir: path.join(tmp, "video"), size: VIDEO },
    });
    const start = Date.now();
    const page = await context.newPage();
    const seconds = () => (Date.now() - start) / 1000;

    await page.goto(`/admin/produkte/${product.adminId}`);
    await expectEditorOf(page);
    const button = suggestButton(page);
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);

    const clickAt = seconds();
    await button.click();
    const description = box(page, "Beschreibung");
    await expect(description).toBeVisible({ timeout: MODEL_TIMEOUT });
    const boxesAt = seconds();
    await expect(box(page, "Titel für Suchmaschinen")).toBeVisible();
    await expect(box(page, "Beschreibung für Suchmaschinen")).toBeVisible();
    await page.waitForTimeout(2000);

    await description.getByRole("button", { name: "Übernehmen" }).click();
    await expect(description).toHaveCount(0);
    await expect(page.getByLabel("Beschreibung (Markdown)")).not.toHaveValue(
      ""
    );
    await page.waitForTimeout(1500);
    // The SEO boxes stay open below the description: bring them into view.
    await box(page, "Titel für Suchmaschinen").evaluate((el) =>
      el.scrollIntoView({ behavior: "smooth", block: "center" })
    );
    await page.waitForTimeout(2500);

    const end = seconds();
    const videoFile = page.video();
    await context.close();
    expect(guard.violations).toEqual([]);
    if (!videoFile) throw new Error("no video was recorded");

    const cut = {
      from: clickAt + PENDING_SECONDS,
      to: Math.max(boxesAt - BOX_MARGIN_SECONDS, clickAt + PENDING_SECONDS),
    };
    const hasCut = cut.to > cut.from;
    const length = end - (hasCut ? cut.to - cut.from : 0);
    if (length > MAX_GIF_SECONDS) {
      throw new Error(
        `the GIF would last ${length.toFixed(1)} s (limit ${MAX_GIF_SECONDS} s)`
      );
    }
    try {
      execFileSync(
        "ffmpeg",
        gifArgs(
          await videoFile.path(),
          path.join(tmp, GIF_FILE),
          hasCut ? cut : null
        ),
        { stdio: ["ignore", "ignore", "pipe"] }
      );
    } catch {
      throw new Error("ffmpeg could not convert the video");
    }
    gifReady = true;
  });

  test("publish the output", () => {
    expect(gifReady).toBe(true);
    expect(guard.violations).toEqual([]);
    for (const file of PNG_FILES) {
      expect(
        fs.statSync(path.join(tmp, file)).size,
        `${file} is larger than 600 KB`
      ).toBeLessThanOrEqual(MAX_PNG_BYTES);
    }
    expect(
      fs.statSync(path.join(tmp, GIF_FILE)).size,
      `${GIF_FILE} is larger than 5 MB`
    ).toBeLessThanOrEqual(MAX_GIF_BYTES);
    publishOutput(tmp, outDir, [...PNG_FILES, GIF_FILE]);
    console.log(`Wrote ${PNG_FILES.length + 1} files to ${outDir}`);
    expect(guard.violations).toEqual([]);
  });
});
