/**
 * Resolve a rate-limit key from the request.
 *
 * Proxies that append to X-Forwarded-For leave any client-supplied values on
 * the left and add the connecting peer on the right. Prefer that rightmost
 * hop. Do not trust X-Real-IP or the leftmost XFF entry — both are client-
 * controllable when the edge appends rather than replaces.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const trusted = hops[hops.length - 1];
    if (trusted) return trusted.slice(0, 128);
  }
  return "unknown";
}
