// Loads and validates the showcase environment before any browser starts
// (spec D5). Failures end the process with exit code 2 and a message that
// names the variable but never prints a value.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { parseShowcaseEnv, type ShowcaseEnv } from "./env";

const DEFAULT_ENV_FILE = ".env.showcase";

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

export function loadShowcaseEnv(): ShowcaseEnv {
  const file = process.env.SHOWCASE_ENV_FILE || DEFAULT_ENV_FILE;
  if (fs.existsSync(file)) {
    try {
      process.loadEnvFile(file);
    } catch {
      // The parser's own message could quote part of the file.
      fail("The showcase env file could not be read.");
    }
  }

  const parsed = parseShowcaseEnv(process.env);
  if (!parsed.ok) fail(parsed.message);

  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  } catch {
    fail("ffmpeg not found on PATH");
  }
  return parsed.value;
}
