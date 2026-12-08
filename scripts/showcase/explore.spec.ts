// Exploration for choosing the showcase product (spec D3). Reads the admin
// product list and the public pages; only GET requests plus the login, no AI
// request. Prints one line per published product, best candidate first.
import { test } from "@playwright/test";
import { loadShowcaseEnv } from "./load";
import {
  contextOptions,
  createRunGuard,
  failureMessage,
  login,
} from "./support";

const env = loadShowcaseEnv();

type Candidate = {
  path: string;
  adminId: number | null;
  images: number;
  articles: number;
  colours: number;
  description: boolean;
};

// Best first: the D3 criteria (two images, two articles, two colours,
// a description) before the plain counts.
function score(c: Candidate): number {
  const criteria =
    Number(c.images >= 2) +
    Number(c.articles >= 2) +
    Number(c.colours >= 2) +
    Number(c.description);
  return criteria * 1000 + c.images + c.articles + c.colours;
}

const guard = createRunGuard(env);

// A blocked write usually surfaces as a timeout first: name the blocked
// requests (method and path only) when the test failed.
test.afterEach(({}, testInfo) => {
  if (
    testInfo.status !== testInfo.expectedStatus &&
    guard.violations.length > 0
  ) {
    console.error(failureMessage("test failed", guard.violations));
  }
});

test("list showcase candidates", async ({ browser }) => {
  test.setTimeout(300_000);
  const context = await browser.newContext(
    contextOptions(env, { viewport: { width: 1440, height: 900 } })
  );
  await guard.install(context);
  const page = await context.newPage();
  await login(page, env, guard);

  // Admin ids by product name, published products only.
  const rows = await page.locator("tbody tr").evaluateAll((trs) =>
    trs.map((tr) => {
      const link = tr.querySelector<HTMLAnchorElement>(
        'a[href^="/admin/produkte/"]'
      );
      const cells = Array.from(tr.querySelectorAll("td")).map(
        (td) => td.textContent?.trim() ?? ""
      );
      return {
        href: link?.getAttribute("href") ?? "",
        name: link?.textContent?.trim() ?? "",
        status: cells[2] ?? "",
      };
    })
  );
  const adminIds = new Map<string, number>();
  for (const row of rows) {
    const match = /^\/admin\/produkte\/(\d+)$/.exec(row.href);
    if (match) adminIds.set(row.name, Number(match[1]));
  }
  console.log(`Admin list: ${rows.length} products`);

  const hrefs = async (pattern: RegExp): Promise<string[]> => {
    const all = await page
      .locator("main a[href]")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
    return Array.from(new Set(all.filter((h) => pattern.test(h))));
  };

  await page.goto("/produkte");
  const categories = await hrefs(/^\/produkte\/[^/?#]+$/);
  const productPaths = new Set<string>();
  for (const category of categories) {
    await page.goto(category);
    for (const href of await hrefs(/^\/produkte\/[^/?#]+\/[^/?#]+$/)) {
      productPaths.add(href);
    }
  }

  const candidates: Candidate[] = [];
  for (const productPath of productPaths) {
    const response = await page.goto(productPath);
    if (!response || response.status() !== 200) continue;
    const name = (await page.locator("h1").first().textContent())?.trim() ?? "";
    const gallery = page.getByRole("region", {
      name: "Produktbilder",
      exact: true,
    });
    const images = (await gallery.count())
      ? await gallery.locator("li").count()
      : await page.locator("main figure").count();
    candidates.push({
      path: productPath.replace(/^\/produkte\//, ""),
      adminId: adminIds.get(name) ?? null,
      images,
      articles: await page
        .locator('section[aria-labelledby="artikel"] tbody tr')
        .count(),
      colours: await page
        .locator('section[aria-label="Bestellung"] input[type="radio"]')
        .count(),
      description:
        (await page
          .locator("h1")
          .first()
          .locator("xpath=../following-sibling::div//p")
          .count()) > 0,
    });
  }

  candidates.sort((a, b) => score(b) - score(a));
  console.log(
    "category/slug | admin id | images | articles | colours | description"
  );
  for (const c of candidates) {
    console.log(
      `${c.path} | ${c.adminId ?? "?"} | ${c.images} | ${c.articles} | ${c.colours} | ${c.description ? "yes" : "no"}`
    );
  }
  await context.close();
  if (guard.violations.length > 0) {
    throw new Error(`blocked requests: ${guard.violations.join(", ")}`);
  }
});
