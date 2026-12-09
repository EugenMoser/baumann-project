import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { gifArgs, publishOutput } from "./output";

describe("gifArgs (FR-2, D4)", () => {
  it("cuts the model wait, scales to 960 px and uses a palette pass", () => {
    const args = gifArgs("in.webm", "out.gif", { from: 3.5, to: 12 });
    expect(args[args.indexOf("-i") + 1]).toBe("in.webm");
    const filter = args[args.indexOf("-filter_complex") + 1];
    expect(filter).toContain("select='not(between(t,3.5,12))'");
    expect(filter).toContain("fps=10");
    expect(filter).toContain("scale=960:-1");
    expect(filter).toContain("palettegen");
    expect(filter).toContain("paletteuse");
    expect(args.at(-1)).toBe("out.gif");
  });

  it("has no select filter without a cut", () => {
    const args = gifArgs("in.webm", "out.gif", null);
    const filter = args[args.indexOf("-filter_complex") + 1];
    expect(filter).not.toContain("select=");
    expect(filter).toContain("palettegen");
    expect(args.at(-1)).toBe("out.gif");
  });
});

describe("publishOutput (FR-2, D5)", () => {
  const dirs: string[] = [];
  function tmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "showcase-test-"));
    dirs.push(dir);
    return dir;
  }
  afterEach(() => {
    for (const dir of dirs.splice(0))
      fs.rmSync(dir, { recursive: true, force: true });
  });

  it("copies every listed file and creates the output directory", () => {
    const from = tmp();
    fs.writeFileSync(path.join(from, "a.png"), "a");
    fs.writeFileSync(path.join(from, "b.gif"), "b");
    const out = path.join(tmp(), "nested", "screens");
    publishOutput(from, out, ["a.png", "b.gif"]);
    expect(fs.readFileSync(path.join(out, "a.png"), "utf8")).toBe("a");
    expect(fs.readFileSync(path.join(out, "b.gif"), "utf8")).toBe("b");
  });

  it("throws before touching the output when a file is missing", () => {
    const from = tmp();
    fs.writeFileSync(path.join(from, "a.png"), "new");
    const out = tmp();
    fs.writeFileSync(path.join(out, "a.png"), "old");
    expect(() => publishOutput(from, out, ["a.png", "missing.gif"])).toThrow(
      /missing\.gif/
    );
    expect(fs.readFileSync(path.join(out, "a.png"), "utf8")).toBe("old");
    expect(fs.readdirSync(out)).toEqual(["a.png"]);
  });

  it("does not create the output directory when a file is missing", () => {
    const from = tmp();
    const out = path.join(tmp(), "not-yet");
    expect(() => publishOutput(from, out, ["missing.png"])).toThrow();
    expect(fs.existsSync(out)).toBe(false);
  });
});
