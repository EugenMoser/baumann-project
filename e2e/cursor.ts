import { expect, type Page } from "@playwright/test";

const TOGGLE = 'input:is([type="checkbox"], [type="radio"]):not(:disabled)';

// Enabled controls, plus the labels that act as their click target: a label
// directly after an enabled checkbox/radio and a label wrapping one. Labels
// are matched only through an enabled toggle, so a disabled one is never
// expected to show a pointer.
const CONTROLS = [
  "button",
  "select",
  'input[type="checkbox"]',
  'input[type="radio"]',
  'input[type="file"]',
  "summary",
  `${TOGGLE} + label`,
  `label:has(> ${TOGGLE})`,
].join(", ");

// Tailwind 4 preflight leaves buttons with the default arrow cursor; the base
// layer in app/globals.css restores the pointer for controls, their labels
// and file inputs. Only reads styles.
export async function expectPointerCursor(page: Page): Promise<void> {
  const { checked, offenders } = await page.evaluate((selector) => {
    const visible = (el: Element) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none"
      );
    };
    const controls = [...document.querySelectorAll(selector)].filter(
      (el) => visible(el) && !el.matches(":disabled")
    );
    return {
      checked: controls.length,
      offenders: controls
        .filter((el) => getComputedStyle(el).cursor !== "pointer")
        .map(
          (el) =>
            `<${el.tagName.toLowerCase()}> "${(el.textContent ?? "").trim().slice(0, 40)}" cursor=${getComputedStyle(el).cursor}`
        ),
    };
  }, CONTROLS);
  expect(checked, "page has no clickable controls to check").toBeGreaterThan(0);
  expect(offenders, `controls without a pointer cursor`).toEqual([]);
}
