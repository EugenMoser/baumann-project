// GIF conversion arguments and the final copy step of the showcase capture
// (spec D4, D5).
import fs from "node:fs";
import path from "node:path";

export type Cut = { from: number; to: number };

// Palette pass: one palette for the whole clip keeps the GIF small and the
// colours of the UI intact. The cut drops the wait for the model, so only
// about a second of the pending state stays in the clip.
export function gifArgs(
  input: string,
  output: string,
  cut: Cut | null
): string[] {
  const steps: string[] = [];
  if (cut) {
    steps.push(
      `select='not(between(t,${cut.from},${cut.to}))'`,
      "setpts=N/FRAME_RATE/TB"
    );
  }
  steps.push(
    "fps=10",
    "scale=960:-1:flags=lanczos",
    "split[a][b];[a]palettegen[p];[b][p]paletteuse"
  );
  // The last step starts a new chain after "split", so the others are joined
  // with commas and the chain closes with the palette graph.
  const head = steps.slice(0, -1).join(",");
  const filter = `[0:v]${head},${steps.at(-1)}`;
  return ["-y", "-i", input, "-filter_complex", filter, output];
}

// Copies the listed files from the temporary directory into the output
// directory. Every file is checked first, so a failed run leaves the
// committed files as they were.
export function publishOutput(
  tmpDir: string,
  outDir: string,
  files: string[]
): void {
  for (const file of files) {
    if (!fs.statSync(path.join(tmpDir, file), { throwIfNoEntry: false })) {
      throw new Error(`capture output is missing ${file}`);
    }
  }
  fs.mkdirSync(outDir, { recursive: true });
  for (const file of files) {
    fs.copyFileSync(path.join(tmpDir, file), path.join(outDir, file));
  }
}
