import { describe, expect, it } from "vitest";
import { parseShowcaseEnv } from "./env";
import { contextOptions, failureMessage } from "./support";

function envFor(extra: Record<string, string> = {}) {
  const result = parseShowcaseEnv({
    SHOWCASE_BASE_URL: "https://preview.example.test",
    SHOWCASE_ADMIN_EMAIL: "a@example.test",
    SHOWCASE_ADMIN_PASSWORD: "pw",
    ...extra,
  });
  if (!result.ok) throw new Error(`unexpected failure: ${result.message}`);
  return result.value;
}

describe("contextOptions (SC-3)", () => {
  it("binds basic auth to the preview origin", () => {
    const env = envFor({ PREVIEW_BASIC_AUTH: "user:s3cret" });
    expect(contextOptions(env).httpCredentials).toEqual({
      username: "user",
      password: "s3cret",
      origin: env.origin,
    });
  });

  it("sets no credentials without basic auth", () => {
    const options = contextOptions(envFor());
    expect(options).not.toHaveProperty("httpCredentials");
    expect(options.baseURL).toBe("https://preview.example.test/");
  });

  it("merges extra options and keeps the origin binding", () => {
    const env = envFor({ PREVIEW_BASIC_AUTH: "user:s3cret" });
    const options = contextOptions(env, {
      viewport: { width: 390, height: 844 },
    });
    expect(options.viewport).toEqual({ width: 390, height: 844 });
    expect(options.httpCredentials).toMatchObject({ origin: env.origin });
    expect(options.baseURL).toBe("https://preview.example.test/");
  });
});

describe("failureMessage", () => {
  it("names the blocked requests", () => {
    expect(failureMessage("login failed", ["POST /admin/login"])).toBe(
      "login failed; blocked requests: POST /admin/login"
    );
  });

  it("joins several blocked requests", () => {
    expect(failureMessage("login failed", ["POST /a", "DELETE /b"])).toBe(
      "login failed; blocked requests: POST /a, DELETE /b"
    );
  });

  it("keeps the message unchanged without blocked requests", () => {
    expect(failureMessage("login failed", [])).toBe("login failed");
  });
});
