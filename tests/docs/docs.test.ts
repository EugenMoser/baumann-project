import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  bullets,
  fences,
  headings,
  isRelative,
  links,
  section,
} from "./markdown.ts";

const root = path.resolve(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const readme = read("README.md");

const screenshotsDir = path.join(root, "docs/screenshots");
const hasScreenshots = existsSync(screenshotsDir);
const screenshotFiles = hasScreenshots ? readdirSync(screenshotsDir) : [];

describe("README (SC-1)", () => {
  it("has the D1 headings in order", () => {
    const expected = [
      "Status",
      "Screenshots",
      "Features",
      "Stack",
      "Architecture",
      "How it is built",
      "Known limitations",
      "Customer data",
      "Local setup",
      "License",
    ].filter((h) => h !== "Screenshots" || hasScreenshots);
    expect(headings(readme, 2)).toEqual(expected);
  });

  it("keeps the preview notice", () => {
    expect(readme).toContain(
      "> **Client project in development (preview).** This is not the official website"
    );
  });

  it("links the preview exactly once, in Status", () => {
    const preview = links(readme).filter((l) =>
      /^https:\/\/baumann\.eugen-moser\.com\/?$/.test(l.target)
    );
    expect(preview).toHaveLength(1);
    const inStatus = links(section(readme, "Status")).map((l) => l.target);
    expect(inStatus).toContain(preview[0].target);
    const full = `[${preview[0].text}](${preview[0].target})`;
    expect(readme.replace(full, "")).not.toMatch(/baumann\.eugen-moser\.com/);
  });

  it("every known limitation links into the repo", () => {
    const items = bullets(section(readme, "Known limitations"));
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(items.length).toBeLessThanOrEqual(6);
    for (const item of items) {
      const targets = links(item).map((l) => l.target);
      expect(targets.some(isRelative), item).toBe(true);
      expect(targets.filter((t) => t.startsWith(".claude/"))).toEqual([]);
    }
  });

  it("Architecture has two data flow diagrams", () => {
    expect(fences(section(readme, "Architecture"), "mermaid")).toBe(2);
  });

  it("gives every image alt text", () => {
    const images = links(readme).filter((l) => l.image);
    expect(images.filter((l) => l.text.trim() === "")).toEqual([]);
  });
});

describe("ai-workflow (SC-4)", () => {
  it("has the D7 sections in order", () => {
    expect(headings(read("docs/ai-workflow.md"), 2)).toEqual([
      "Overview",
      "Roles",
      "Gates",
      "One feature, step by step",
      "Models and effort",
      "Agents and tools",
      "State between sessions",
      "Guardrails",
      "Example: feature 7",
      "Artifacts",
    ]);
  });
});

describe("no link points into .claude (SC-1)", () => {
  it.each(["README.md", "docs/ai-workflow.md"])("%s", (file) => {
    const targets = links(read(file))
      .map((l) => l.target)
      .filter(isRelative);
    expect(targets.filter((t) => t.startsWith(".claude/"))).toEqual([]);
  });
});

describe("relative links resolve (SC-1)", () => {
  it.each(["README.md", "docs/ai-workflow.md"])("%s", (file) => {
    const dir = path.dirname(path.join(root, file));
    const missing = links(read(file))
      .map((l) => l.target)
      .filter(isRelative)
      .filter((target) => !existsSync(path.join(dir, target)));
    expect(missing).toEqual([]);
  });
});

describe("screenshots (SC-1)", () => {
  it("are referenced exactly", () => {
    const referenced = links(readme)
      .filter((l) => l.image && l.target.startsWith("docs/screenshots/"))
      .map((l) => path.basename(l.target))
      .sort();
    expect([...screenshotFiles].sort()).toEqual(referenced);
  });

  it("stay within the size budget", () => {
    let total = 0;
    for (const file of screenshotFiles) {
      const size = statSync(path.join(screenshotsDir, file)).size;
      total += size;
      if (file.endsWith(".png")) expect(size).toBeLessThanOrEqual(600 * 1024);
      if (file.endsWith(".gif"))
        expect(size).toBeLessThanOrEqual(5 * 1024 * 1024);
    }
    expect(total).toBeLessThanOrEqual(8 * 1024 * 1024);
  });
});
