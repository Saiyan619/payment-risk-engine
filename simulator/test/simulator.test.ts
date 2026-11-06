import assert from "node:assert/strict";
import { test } from "node:test";
import { backoffDelay } from "../src/backoff.js";
import { SeededPaymentGenerator } from "../src/generator.js";
import { buildPayload } from "../src/payload.js";
import { signBody } from "../src/signer.js";

test("signer matches the known HMAC-SHA512 algorithm", () => {
  assert.equal(signBody("hello", "test_secret_123"), "740a23dfa4566a1dbd6c575d5876392b1afc9681915b260e6c89be4820cfed19d4e271425ef3aff44b3ba91becea3a33a6300370c1a1adb065527d0fdb8a0bd8");
});

test("payload converts amounts, derives paid_at, and withholds fraud labels", () => {
  const payment = new SeededPaymentGenerator(2, 0).next();
  const payload = buildPayload(payment, "run", "2026-10-01T00:00:00Z");
  assert.equal(payload.data.amount, Math.round(payment.amount * 100));
  assert.equal(payload.data.paid_at, "2026-10-01T01:00:00.000Z");
  assert.equal("isFraud" in payload, false);
  assert.equal("isFraud" in payload.data, false);
});

test("generator is deterministic and fraud is restricted to draining types", () => {
  const first = new SeededPaymentGenerator(10, 1).next();
  const second = new SeededPaymentGenerator(10, 1).next();
  assert.deepEqual(first, second);
  assert.ok(first.type === "TRANSFER" || first.type === "CASH_OUT");
  assert.ok(first.senderBalanceAfter <= first.senderBalanceBefore);
});

test("backoff grows exponentially and jitter stays within bounds", () => {
  assert.equal(backoffDelay(1, () => 0), 500);
  assert.equal(backoffDelay(2, () => 1), 3000);
  assert.equal(backoffDelay(4, () => 0.5), 8000);
});
