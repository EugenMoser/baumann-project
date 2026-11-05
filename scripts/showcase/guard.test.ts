import { describe, expect, it } from "vitest";
import { createWriteGuard, type GuardRequest } from "./guard";

const origin = "https://preview.example.test";

function request(
  method: string,
  path: string,
  headers: Record<string, string> = {}
): GuardRequest {
  const url = path.startsWith("http") ? path : `${origin}${path}`;
  return { method, url, headers };
}

function denyReason(
  result: { allow: true } | { allow: false; reason: string }
): string {
  if (result.allow) throw new Error("expected a deny");
  return result.reason;
}

describe("createWriteGuard (SC-3)", () => {
  it.each(["GET", "HEAD"])("allows %s on any URL", (method) => {
    const guard = createWriteGuard(origin);
    expect(guard(request(method, "/admin/produkte/12"))).toEqual({
      allow: true,
    });
    expect(
      guard(request(method, "https://cdn.example.test/image.png"))
    ).toEqual({ allow: true });
  });

  it("allows the login server action", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(
        request("POST", "/admin/login?next=%2Fadmin", { "next-action": "abc" })
      )
    ).toEqual({ allow: true });
  });

  it("denies a POST to the login path without a next-action header", () => {
    const guard = createWriteGuard(origin);
    expect(guard(request("POST", "/admin/login")).allow).toBe(false);
  });

  it("allows exactly one AI suggestion request", () => {
    const guard = createWriteGuard(origin);
    const ai = request("POST", "/admin/produkte/12/ki-vorschlag");
    expect(guard(ai)).toEqual({ allow: true });
    expect(denyReason(guard(ai))).toContain("ki-vorschlag");
  });

  it("denies a server action on an editor page (a save)", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(request("POST", "/admin/produkte/12", { "next-action": "abc" }))
        .allow
    ).toBe(false);
  });

  it("denies a POST to the Supabase host", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(
        request(
          "POST",
          "https://api.example.test/auth/v1/token?grant_type=refresh_token"
        )
      ).allow
    ).toBe(false);
  });

  it("denies the login path on another origin", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(
        request("POST", "https://other.example.test/admin/login", {
          "next-action": "abc",
        })
      ).allow
    ).toBe(false);
  });

  it("denies the AI route on another origin", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(
        request(
          "POST",
          "https://other.example.test/admin/produkte/12/ki-vorschlag"
        )
      ).allow
    ).toBe(false);
  });

  it.each(["PUT", "PATCH", "DELETE"])("denies %s on the origin", (method) => {
    const guard = createWriteGuard(origin);
    expect(guard(request(method, "/admin/produkte/12")).allow).toBe(false);
  });

  // The allowed paths are only allowed for POST: each case uses a fresh guard,
  // so the AI allowance is still unused and only the method rule denies.
  it.each([
    ["PUT", "/admin/login", { "next-action": "abc" }],
    ["PATCH", "/admin/login", { "next-action": "abc" }],
    ["DELETE", "/admin/login", { "next-action": "abc" }],
    ["OPTIONS", "/admin/login", { "next-action": "abc" }],
    ["PUT", "/admin/produkte/12/ki-vorschlag", {}],
    ["PATCH", "/admin/produkte/12/ki-vorschlag", {}],
    ["DELETE", "/admin/produkte/12/ki-vorschlag", {}],
    ["OPTIONS", "/admin/produkte/12/ki-vorschlag", {}],
  ])("denies %s on the allowed path %s", (method, path, headers) => {
    const guard = createWriteGuard(origin);
    expect(guard(request(method, path, headers)).allow).toBe(false);
  });

  it.each([
    "/admin/produkte/12/ki-vorschlag/x",
    "/x/admin/produkte/12/ki-vorschlag",
    "/admin/produkte/abc/ki-vorschlag",
    "/admin/produkte/12/ki-vorschlag/",
  ])("denies a POST to the near-miss AI path %s", (path) => {
    const guard = createWriteGuard(origin);
    expect(guard(request("POST", path)).allow).toBe(false);
  });

  it("denies the login action on a near-miss path", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(request("POST", "/admin/login/", { "next-action": "abc" })).allow
    ).toBe(false);
  });

  it("counts the AI allowance across product ids", () => {
    const guard = createWriteGuard(origin);
    expect(guard(request("POST", "/admin/produkte/12/ki-vorschlag"))).toEqual({
      allow: true,
    });
    expect(
      guard(request("POST", "/admin/produkte/13/ki-vorschlag")).allow
    ).toBe(false);
  });

  it("does not spend the AI allowance on a denied request", () => {
    const guard = createWriteGuard(origin);
    expect(
      guard(
        request(
          "POST",
          "https://other.example.test/admin/produkte/12/ki-vorschlag"
        )
      ).allow
    ).toBe(false);
    expect(guard(request("POST", "/admin/produkte/12/ki-vorschlag"))).toEqual({
      allow: true,
    });
  });

  it("denies an unparseable URL", () => {
    const guard = createWriteGuard(origin);
    expect(guard({ method: "POST", url: "not a url", headers: {} }).allow).toBe(
      false
    );
  });

  it("names method and path but not the query in a deny reason", () => {
    const guard = createWriteGuard(origin);
    const reason = denyReason(
      guard(request("POST", "/admin/produkte/12?token=secret-sentinel"))
    );
    expect(reason).toContain("POST");
    expect(reason).toContain("/admin/produkte/12");
    expect(reason).not.toContain("secret-sentinel");
    expect(reason).not.toContain("?");
  });
});
