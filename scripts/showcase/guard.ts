// Write guard for the showcase capture (spec D5, FR-3). The capture runs
// against the preview database, so every request that could change data is
// aborted, except the login server action and exactly one AI suggestion.
// Anything the guard cannot classify is denied.

export type GuardRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
};

export type GuardDecision = { allow: true } | { allow: false; reason: string };

const LOGIN_PATH = "/admin/login";
const AI_SUGGESTION_PATH = /^\/admin\/produkte\/\d+\/ki-vorschlag$/;

function hasHeader(headers: Record<string, string>, name: string): boolean {
  return Object.keys(headers).some((key) => key.toLowerCase() === name);
}

export function createWriteGuard(
  origin: string
): (request: GuardRequest) => GuardDecision {
  let aiSuggestionUsed = false;

  return (request) => {
    const method = request.method.toUpperCase();
    if (method === "GET" || method === "HEAD") return { allow: true };

    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return { allow: false, reason: `${method} (unparseable URL)` };
    }
    // Pathname only: the host and the query string may carry tokens.
    const deny: GuardDecision = {
      allow: false,
      reason: `${method} ${url.pathname}`,
    };
    if (method !== "POST" || url.origin !== origin) return deny;

    if (
      url.pathname === LOGIN_PATH &&
      hasHeader(request.headers, "next-action")
    ) {
      return { allow: true };
    }
    if (AI_SUGGESTION_PATH.test(url.pathname) && !aiSuggestionUsed) {
      aiSuggestionUsed = true;
      return { allow: true };
    }
    return deny;
  };
}
