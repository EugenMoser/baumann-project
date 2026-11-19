import { expect, test } from "@playwright/test";
import { serviceClient, STORAGE_STATE } from "./support";

test.use({ storageState: STORAGE_STATE });

const run = Date.now().toString(36);
const LONG_ATTRIBUTE =
  "glatt, seidenmatt, UV-stabilisiert, lebensmittelecht, spülmaschinenfest";
const SLUG = `e2e-wide-articles-${run}`;

// The seed articles carry one short attribute each and never overflow, so the
// test inserts a draft product (category 1: attributes "Höhe" and "Oberfläche")
// whose articles have the long attribute strings of real catalog data. Only
// reads happen in the admin; nothing is saved through a form.
// admin.teardown.ts removes the data again via the `e2e-` slug prefix.
let editUrl = "";

test.beforeAll(async () => {
  const svc = serviceClient();
  const { data: product, error } = await svc
    .from("product")
    .insert({
      category_id: 1,
      slug: SLUG,
      name: `E2E wide articles ${run}`,
      status: "draft",
    })
    .select("id")
    .single();
  if (error) throw error;
  editUrl = `/admin/produkte/${product.id}`;

  const { data: articles, error: articleError } = await svc
    .from("article")
    .insert([
      {
        product_id: product.id,
        article_number: `E2E-W-${run}-1`,
        name: "Befestigungskeil mit Dämpfung, links, für Möbeltüren",
        sort_order: 0,
      },
      {
        product_id: product.id,
        article_number: `E2E-W-${run}-2`,
        name: "Befestigungskeil mit Dämpfung, rechts, für Möbeltüren",
        sort_order: 1,
      },
    ])
    .select("id");
  if (articleError) throw articleError;

  const { error: attributeError } = await svc.from("article_attribute").insert(
    articles.flatMap((a) => [
      { article_id: a.id, attribute_id: 1, value_decimal: 12.5 },
      {
        article_id: a.id,
        attribute_id: 3,
        value_text: LONG_ATTRIBUTE,
      },
    ])
  );
  if (attributeError) throw attributeError;

  const { error: packagingError } = await svc.from("article_packaging").insert(
    articles.flatMap((a) => [
      { article_id: a.id, quantity: 100, sort_order: 0 },
      { article_id: a.id, quantity: 500, sort_order: 1 },
    ])
  );
  if (packagingError) throw packagingError;
});

for (const width of [1024, 1280]) {
  test(`article table needs no horizontal scrolling at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(editUrl);
    const container = page.locator(
      'section[aria-labelledby="articles-heading"] [data-slot="table-container"]'
    );
    await expect(container).toBeVisible();
    await expect(container.getByRole("row")).toHaveCount(3);
    await expect(
      container.getByText(LONG_ATTRIBUTE, { exact: false }).first()
    ).toBeVisible();

    const size = await container.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(
      size.scrollWidth,
      `table container scrolls: scrollWidth ${size.scrollWidth} > clientWidth ${size.clientWidth}`
    ).toBeLessThanOrEqual(size.clientWidth);
  });
}
