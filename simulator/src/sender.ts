import { backoffDelay } from "./backoff.js";
import { Report } from "./report.js";
import { signBody } from "./signer.js";

export interface SendResult { status?: number; attempts: number; accepted: boolean; elapsedMs: number; }
const REQUEST_TIMEOUT_MS = 10_000;

export async function sendWithRetry(body: string, secret: string, targetUrl: string, maxAttempts: number, report: Report, log = console.log): Promise<SendResult> {
  // Sign once before the loop. Every retry must have the same bytes and
  // signature so the receiver can safely identify it as the same delivery.
  const signature = signBody(body, secret);
  const start = Date.now();
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    report.sent += 1;
    log(`attempt ${attempt}: POST ${targetUrl}`);
    try {
      const response = await fetch(targetUrl, { method: "POST", headers: { "content-type": "application/json", "x-paystack-signature": signature }, body, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      report.addStatus(response.status);
      // Any 2xx is an acknowledgement. Non-2xx is retried because the
      // provider cannot assume the receiver saved the event.
      if (response.status >= 200 && response.status < 300) return { status: response.status, attempts: attempt, accepted: true, elapsedMs: Date.now() - start };
      if (attempt < maxAttempts) { 
        report.retried += 1; 
        await new Promise(resolve => setTimeout(resolve, backoffDelay(attempt))); 
      }
      else return { 
        status: response.status, attempts: attempt, accepted: false, elapsedMs: Date.now() - start 
      };
      
    } catch (error) {
      // AbortSignal.timeout turns a slow receiver into the same retryable
      // failure category as a refused connection.
      log(`attempt ${attempt} connection error: ${error instanceof Error ? error.message : String(error)}`);
      if (attempt < maxAttempts) { report.retried += 1; await new Promise(resolve => setTimeout(resolve, backoffDelay(attempt))); }
      else return { attempts: attempt, accepted: false, elapsedMs: Date.now() - start };
    }
  }
  throw new Error("unreachable");
}

export async function sendOnce(body: string, secret: string, targetUrl: string, badSignature: boolean, report: Report): Promise<SendResult> {
  // Failure-injection requests intentionally bypass retry logic. They test
  // whether the receiver rejects invalid input, not provider recovery.
  const signature = badSignature ? "0".repeat(128) : signBody(body, secret);
  const start = Date.now();
  report.sent += 1;
  try {
    const response = await fetch(targetUrl, { method: "POST", headers: { "content-type": "application/json", "x-paystack-signature": signature }, body, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    report.addStatus(response.status);
    return { status: response.status, attempts: 1, accepted: response.status >= 200 && response.status < 300, elapsedMs: Date.now() - start };
  } catch (error) {
    console.error(`injected request failed: ${error instanceof Error ? error.message : String(error)}`);
    return { attempts: 1, accepted: false, elapsedMs: Date.now() - start };
  }
}
