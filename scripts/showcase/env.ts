// Environment validation for the showcase capture (spec D5, FR-3).
// Every failure names the variable and the broken rule, never the value:
// the messages end up in the terminal and must not carry credentials.
import { z } from "zod";

export type ShowcaseEnv = {
  baseUrl: URL;
  origin: string;
  basicAuth: { username: string; password: string } | null;
  adminEmail: string;
  adminPassword: string;
  product: { category: string; slug: string; adminId: number } | null;
  outDir: string | null;
};

export type ShowcaseEnvResult =
  | { ok: true; value: ShowcaseEnv }
  | { ok: false; variable: string; message: string };

// Plain http is only accepted for hosts whose traffic never leaves the machine.
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost"]);

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

const baseUrlSchema = z.string().transform((value, ctx) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    ctx.addIssue({ code: "custom", message: "must be an absolute URL" });
    return z.NEVER;
  }
  if (url.username !== "" || url.password !== "") {
    ctx.addIssue({
      code: "custom",
      message: "must not contain credentials",
    });
    return z.NEVER;
  }
  const secure = url.protocol === "https:";
  const loopback = url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
  if (!secure && !loopback) {
    ctx.addIssue({
      code: "custom",
      message: "must use https:// (http:// only for 127.0.0.1 or localhost)",
    });
    return z.NEVER;
  }
  return url;
});

// Split at the first colon only, so the password may contain colons; values
// are never trimmed, because a space can be part of a password.
const basicAuthSchema = z.string().transform((value, ctx) => {
  const separator = value.indexOf(":");
  const username = separator === -1 ? "" : value.slice(0, separator);
  const password = separator === -1 ? "" : value.slice(separator + 1);
  if (username === "" || password === "" || CONTROL_CHARACTERS.test(value)) {
    ctx.addIssue({
      code: "custom",
      message: "must be user:password without control characters",
    });
    return z.NEVER;
  }
  return { username, password };
});

const PRODUCT_PATTERN = /^([^/\s]+)\/([^/\s]+)\/([1-9][0-9]*)$/;

const productSchema = z.string().transform((value, ctx) => {
  const match = PRODUCT_PATTERN.exec(value);
  const adminId = match ? Number(match[3]) : Number.NaN;
  if (!match || !Number.isSafeInteger(adminId)) {
    ctx.addIssue({
      code: "custom",
      message:
        "must be <category>/<slug>/<admin id> with a positive integer id",
    });
    return z.NEVER;
  }
  return { category: match[1], slug: match[2], adminId };
});

type Check<T> = { ok: true; value: T } | { ok: false; message: string };

function check<T>(
  variable: string,
  value: string,
  schema: z.ZodType<T, string>
): Check<T> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  // Only messages written in this module reach the caller; Zod's own messages
  // are replaced, so no input can echo into the output.
  const custom = parsed.error.issues.find((issue) => issue.code === "custom");
  const rule = custom ? custom.message : "is invalid";
  return { ok: false, message: `${variable} ${rule}` };
}

function fail(variable: string, message: string): ShowcaseEnvResult {
  return { ok: false, variable, message };
}

export function parseShowcaseEnv(
  env: Record<string, string | undefined>
): ShowcaseEnvResult {
  // Unset and empty are the same: an empty line in the env file is not a value.
  const read = (name: string): string | null => {
    const value = env[name];
    return value === undefined || value === "" ? null : value;
  };

  const rawBaseUrl = read("SHOWCASE_BASE_URL");
  if (rawBaseUrl === null) {
    return fail("SHOWCASE_BASE_URL", "SHOWCASE_BASE_URL is required");
  }
  const baseUrl = check("SHOWCASE_BASE_URL", rawBaseUrl, baseUrlSchema);
  if (!baseUrl.ok) return fail("SHOWCASE_BASE_URL", baseUrl.message);

  const adminEmail = read("SHOWCASE_ADMIN_EMAIL");
  if (adminEmail === null) {
    return fail("SHOWCASE_ADMIN_EMAIL", "SHOWCASE_ADMIN_EMAIL is required");
  }
  const adminPassword = read("SHOWCASE_ADMIN_PASSWORD");
  if (adminPassword === null) {
    return fail(
      "SHOWCASE_ADMIN_PASSWORD",
      "SHOWCASE_ADMIN_PASSWORD is required"
    );
  }

  let basicAuth: ShowcaseEnv["basicAuth"] = null;
  const rawBasicAuth = read("PREVIEW_BASIC_AUTH");
  if (rawBasicAuth !== null) {
    const parsed = check("PREVIEW_BASIC_AUTH", rawBasicAuth, basicAuthSchema);
    if (!parsed.ok) return fail("PREVIEW_BASIC_AUTH", parsed.message);
    basicAuth = parsed.value;
  }

  let product: ShowcaseEnv["product"] = null;
  const rawProduct = read("SHOWCASE_PRODUCT");
  if (rawProduct !== null) {
    const parsed = check("SHOWCASE_PRODUCT", rawProduct, productSchema);
    if (!parsed.ok) return fail("SHOWCASE_PRODUCT", parsed.message);
    product = parsed.value;
  }

  return {
    ok: true,
    value: {
      baseUrl: baseUrl.value,
      origin: baseUrl.value.origin,
      basicAuth,
      adminEmail,
      adminPassword,
      product,
      outDir: read("SHOWCASE_OUT_DIR"),
    },
  };
}
