import { expect } from "vitest";

// An icon-only row action: full accessible name, the same text as a native
// tooltip, an SVG icon and no visible text.
export function expectIconButton(button: HTMLElement, name: string): void {
  expect(button).toHaveAccessibleName(name);
  expect(button).toHaveAttribute("title", name);
  expect(button.querySelector("svg")).not.toBeNull();
  expect((button.textContent ?? "").trim()).toBe("");
}
