import { describe, expect, it } from "vitest";
import { parseShowcaseEnv } from "./env";

const base = {
  SHOWCASE_BASE_URL: "https://preview.example.test",
  SHOWCASE_ADMIN_EMAIL: "a@example.test",
  SHOWCASE_ADMIN_PASSWORD: "pw",
};

function failure(env: Record<string, string | undefined>) {
  const result = parseShowcaseEnv(env);
  if (result.ok) throw new Error("expected a validation failure");
  return result;
}

function success(env: Record<string, string | undefined>) {
  const result = parseShowcaseEnv(env);
  if (!result.ok) throw new Error(`unexpected failure: ${result.message}`);
  return result.value;
}

describe("parseShowcaseEnv (SC-3)", () => {
  it("accepts the minimal valid environment", () => {
    const value = success(base);
    expect(value.origin).toBe("https://preview.example.test");
    expect(value.baseUrl.href).toBe("https://preview.example.test/");
    expect(value.basicAuth).toBeNull();
    expect(value.adminEmail).toBe("a@example.test");
    expect(value.adminPassword).toBe("pw");
    expect(value.product).toBeNull();
    expect(value.outDir).toBeNull();
  });

  it.each([
    "SHOWCASE_BASE_URL",
    "SHOWCASE_ADMIN_EMAIL",
    "SHOWCASE_ADMIN_PASSWORD",
  ])("rejects a missing or empty %s", (name) => {
    expect(failure({ ...base, [name]: undefined }).variable).toBe(name);
    expect(failure({ ...base, [name]: "" }).variable).toBe(name);
  });

  it("rejects http for a non-loopback host", () => {
    expect(
      failure({ ...base, SHOWCASE_BASE_URL: "http://preview.example.test" })
        .variable
    ).toBe("SHOWCASE_BASE_URL");
  });

  it("rejects a base URL that is not a URL", () => {
    expect(failure({ ...base, SHOWCASE_BASE_URL: "not a url" }).variable).toBe(
      "SHOWCASE_BASE_URL"
    );
  });

  it.each(["http://127.0.0.1:3100", "http://localhost:3100"])(
    "accepts http for the loopback host %s",
    (url) => {
      expect(success({ ...base, SHOWCASE_BASE_URL: url }).origin).toBe(url);
    }
  );

  it("splits PREVIEW_BASIC_AUTH at the first colon without trimming", () => {
    expect(
      success({ ...base, PREVIEW_BASIC_AUTH: "user:pa:ss wörd" }).basicAuth
    ).toEqual({ username: "user", password: "pa:ss wörd" });
  });

  it("treats an empty PREVIEW_BASIC_AUTH as unset", () => {
    expect(success({ ...base, PREVIEW_BASIC_AUTH: "" }).basicAuth).toBeNull();
  });

  it.each(["nouser", ":pw", "user:", "user:pa\nss"])(
    "rejects the malformed PREVIEW_BASIC_AUTH %j",
    (value) => {
      expect(failure({ ...base, PREVIEW_BASIC_AUTH: value }).variable).toBe(
        "PREVIEW_BASIC_AUTH"
      );
    }
  );

  it("parses SHOWCASE_PRODUCT", () => {
    expect(
      success({
        ...base,
        SHOWCASE_PRODUCT: "moebelteile/testkeil-mit-daempfung/1",
      }).product
    ).toEqual({
      category: "moebelteile",
      slug: "testkeil-mit-daempfung",
      adminId: 1,
    });
  });

  it("treats an empty SHOWCASE_PRODUCT as unset", () => {
    expect(success({ ...base, SHOWCASE_PRODUCT: "" }).product).toBeNull();
  });

  it.each(["a/b", "a/b/x"])(
    "rejects the malformed SHOWCASE_PRODUCT %j",
    (value) => {
      expect(failure({ ...base, SHOWCASE_PRODUCT: value }).variable).toBe(
        "SHOWCASE_PRODUCT"
      );
    }
  );

  it("passes SHOWCASE_OUT_DIR through and treats empty as unset", () => {
    expect(success({ ...base, SHOWCASE_OUT_DIR: "/tmp/out" }).outDir).toBe(
      "/tmp/out"
    );
    expect(success({ ...base, SHOWCASE_OUT_DIR: "" }).outDir).toBeNull();
  });

  it("never puts a value into the message", () => {
    const urlFailure = failure({
      ...base,
      SHOWCASE_BASE_URL: "http://secret-sentinel.example",
    });
    expect(urlFailure.message).not.toContain("secret-sentinel");

    const authFailure = failure({
      ...base,
      PREVIEW_BASIC_AUTH: "secret-sentinel",
    });
    expect(authFailure.message).not.toContain("secret-sentinel");
  });
});
