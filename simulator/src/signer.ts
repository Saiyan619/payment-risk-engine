import { createHmac, timingSafeEqual } from "node:crypto";

export function signBody(body: string, secret: string): string {
  // Sign the UTF-8 bytes of the exact string that fetch will send. Parsing and
  // serializing again could change whitespace/order/escaping and break HMAC.
  return createHmac("sha512", secret).update(Buffer.from(body, "utf8")).digest("hex");
}

export function signaturesMatch(expected: string, received: string): boolean {
  // Equal length is required because timingSafeEqual throws for different
  // buffer sizes. The constant-time comparison avoids an early-exit leak.
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
