import { describe, expect, it } from "vitest";

import { headings, isRelative, links } from "./markdown.ts";

describe("headings", () => {
  it("returns headings of the level and ignores fenced code", () => {
    expect(headings("# A\n## B\n```\n## not\n```\n## C", 2)).toEqual([
      "B",
      "C",
    ]);
  });
});

describe("links", () => {
  it("extracts links and images without anchors", () => {
    const found = links(
      "[x](a.md#y) ![alt](img/p.png) [w](https://e.x) [h](#top)"
    );
    expect(found.map((l) => l.target)).toEqual([
      "a.md",
      "img/p.png",
      "https://e.x",
      "",
    ]);
    expect(found.map((l) => l.image)).toEqual([false, true, false, false]);
  });

  it("ignores fenced code", () => {
    expect(links("```\n[x](a.md)\n```")).toEqual([]);
  });
});

describe("isRelative", () => {
  it("accepts relative paths only", () => {
    expect(isRelative("a.md")).toBe(true);
    expect(isRelative("https://e.x")).toBe(false);
    expect(isRelative("http://e.x")).toBe(false);
    expect(isRelative("mailto:a@b")).toBe(false);
    expect(isRelative("")).toBe(false);
  });
});
