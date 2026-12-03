/**
 * Converts technical failures into short, actionable copy for travellers.
 * Keep provider payloads, stack traces, HTTP details, and internal codes out of UI.
 */
export function userFacingError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const normalized = message.toLowerCase();
  if (error instanceof Error && /^(TypeError|ReferenceError|SyntaxError|RangeError)$/.test(error.name)) return fallback;

  if (/timeout|timed out|aborterror/.test(normalized)) {
    return "This is taking longer than expected. Please try again in a moment.";
  }
  if (/failed to fetch|networkerror|network request failed|load failed/.test(normalized)) {
    return "We couldn't connect right now. Check your connection and try again.";
  }
  if (/429|rate.?limit|too many requests/.test(normalized)) {
    return "This service is receiving a lot of requests. Please wait a moment and try again.";
  }
  if (/401|403|unauthori[sz]ed|forbidden|session expired/.test(normalized)) {
    return "Your session may have expired. Sign in again to continue.";
  }
  if (/502|503|504|provider.*unavailable|service unavailable|upstream/.test(normalized)) {
    return "This service is temporarily unavailable. Your other trip details are safe. Please try again shortly.";
  }
  if (/unexpected token|json|html response|non-json|http \d{3}|internal server error|cannot read propert|undefined|null/.test(normalized)) {
    return fallback;
  }

  // Only pass through short, explicitly user-authored validation copy.
  if (message && message.length <= 140 && !/[{}<>]|stack| at [\w.$]+ \(/i.test(message)
      && !/^[A-Z0-9_:-]+$/.test(message)) {
    return message;
  }
  return fallback;
}
