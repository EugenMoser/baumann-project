import { test } from "@playwright/test";
import { expectPointerCursor } from "./cursor";

// Pages that contain buttons, selects, checkboxes, radios or summaries.
const PAGES = [
  "/produkte/moebelteile/testkeil-mit-daempfung",
  "/suche?q=Befestigung",
  "/anfrage?bestellnummer=99010%20-%201",
];

for (const path of PAGES) {
  test(`${path}: enabled controls show a pointer cursor`, async ({ page }) => {
    await page.goto(path);
    await expectPointerCursor(page);
  });
}
