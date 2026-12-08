import { describe, expect, it } from "vitest";

import {
  bullets,
  fences,
  headings,
  isRelative,
  links,
  section,
} from "./markdown.ts";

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

describe("section", () => {
  it("returns the trimmed lines up to the next level-2 heading", () => {
    expect(section("## A\nx\n## B\ny", "A")).toBe("x");
  });

  it("keeps headings inside fences", () => {
    expect(section("## A\n```\n## not\n```\n## B", "A")).toContain("## not");
  });

  it("returns an empty string for a missing heading", () => {
    expect(section("## A", "Z")).toBe("");
  });
});

describe("bullets", () => {
  it("joins continuation lines and ignores fenced code", () => {
    expect(bullets("- a\n  b\n- c\n\n```\n- d\n```")).toEqual(["a b", "c"]);
  });
});

describe("fences", () => {
  it("counts the fences of a language", () => {
    expect(
      fences("```mermaid\nx\n```\n```ts\n```\n```mermaid\n```", "mermaid")
    ).toBe(2);
  });

  it("counts a fence line with trailing whitespace", () => {
    expect(fences("```mermaid \nx\n```\n```mermaid\t\n```", "mermaid")).toBe(2);
  });
});
