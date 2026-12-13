export class Report {
  sent = 0; 
  accepted = 0; 
  retried = 0; 
  permanentlyFailed = 0; 
  duplicatesSent = 0; 
  expectedRejections = 0; 
  matched = 0; 
  unexpected = 0;

  readonly statuses = new Map<number, number>();
  readonly latencies: number[] = [];

  addStatus(status: number): void {
    // Count every HTTP response, including responses from retry attempts, so
    // the report shows what the receiver actually experienced.
    this.statuses.set(status, (this.statuses.get(status) ?? 0) + 1);
  }

  latency(ms: number): void { this.latencies.push(ms); }

  format(): string {
    // arrange latencies in ascending(smallest to largest) order so percentiles can be read by index.
    // this is basically for monitoring and debugging purposes, so we can see how long the requests took to complete.
    const sorted = [...this.latencies].sort((a, b) => a - b);
    // Percentiles are intentionally calculated from completed requests only;
    // connection failures have no meaningful response latency.
    const percentile = (p: number) => sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]) : 0;
    return [
      "\nEnd-of-run report", `Sent: ${this.sent}`, `Accepted: ${this.accepted}`, `Retried: ${this.retried}`,
      `Permanently failed: ${this.permanentlyFailed}`, `Duplicates sent: ${this.duplicatesSent}`,
      `Expected rejections: ${this.expectedRejections}`, `Matched: ${this.matched}`, `Unexpected: ${this.unexpected}`,
      `Status codes: ${[...this.statuses.entries()].map(([code, count]) => `${code}=${count}`).join(", ") || "none"}`,
      `Latency p50: ${percentile(0.5)}ms`, `Latency p95: ${percentile(0.95)}ms`
    ].join("\n");
  }
}
