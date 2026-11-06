export function backoffDelay(attempt: number, random = Math.random): number {
  // Waiting longer after each failure avoids hammering an unavailable
  // receiver. Jitter spreads retries from multiple providers over time.
  const base = Math.min(8000, 1000 * 2 ** (attempt - 1));
  return base * (0.5 + random());
}
