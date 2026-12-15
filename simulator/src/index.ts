import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Config, parseConfig, scenarioArgs } from "./config.js";
import { SeededPaymentGenerator } from "./generator.js";
import { CardPaymentGenerator } from "./card-generator.js";
import { MixedSource } from "./mixer.js";
import { malformedPayload, buildPayload } from "./payload.js";
import { Report } from "./report.js";
import { sendOnce, sendWithRetry } from "./sender.js";
import { signBody } from "./signer.js";

function choose(rate: number): boolean {
  // Injection and duplicate rates describe probabilities per payment, not a
  // deterministic schedule, so this uses an independent random draw each time.
  return Math.random() < rate;
}

async function run(config: Config, scenario?: string): Promise<number> {
  const report = new Report();
  // One run ID namespaces references. The payment number then makes each
  // reference unique while retries keep the same reference.
  const runId = randomUUID();
  const wallet = new SeededPaymentGenerator(config.seed, config.fraudRatio);
  const card = new CardPaymentGenerator(config.seed, config.baseDate, config.fraudRatio, config.cards);
  const generator = new MixedSource(wallet, card, config.cardShare, config.seed);  let stopped = false;
  const stop = () => { stopped = true; console.log("\nStopping after the current request..."); };
  process.once("SIGINT", stop);
  try {
    for (let i = 0; i < config.limit && !stopped; i += 1) {
      const payment = generator.next();
      const payload = buildPayload(payment, runId, config.baseDate);
      // JSON.stringify is called exactly once for a valid delivery. This
      // string is both signed and passed directly to fetch as the request body.
      const body = JSON.stringify(payload);
      if (config.dryRun) {
        console.log(`\n--- payment ${i + 1} ---`);
        console.log(`content-type: application/json`);
        console.log(`x-paystack-signature: ${signBody(body, config.secret)}`);
        console.log(body);
        continue;
      }
      // Inject at most one invalidity per payment. Invalid requests are sent
      // once, unlike provider failures, because they are intentional tests.
      const injected = choose(config.badSignatureRate) || choose(config.malformedRate);
      const malformed = injected && choose(config.malformedRate / Math.max(config.badSignatureRate + config.malformedRate, 0.000001));
      const expectedStatus = injected ? (malformed ? 400 : 401) : 200;
      const sendBody = malformed ? malformedPayload(payload) : body;
      const result = injected
        ? await sendOnce(sendBody, config.secret, config.targetUrl, !malformed, report)
        : await sendWithRetry(sendBody, config.secret, config.targetUrl, config.maxAttempts, report);
      report.latency(result.elapsedMs);
      if (!result.accepted && !injected) report.permanentlyFailed += 1;
      if (injected) {
        report.expectedRejections += 1;
        if (result.status === expectedStatus) report.matched += 1;
        else { report.unexpected += 1; console.warn(`WARNING: expected rejection ${expectedStatus}, receiver returned ${result.status ?? "no response"}`); }
      } else if (result.accepted) report.accepted += 1;
      if (!injected && choose(config.duplicateRate)) {
        // A duplicate uses the original body, not a newly generated payload,
        // which models a provider retry after uncertain delivery.
        report.duplicatesSent += 1;
        const duplicate = await sendWithRetry(body, config.secret, config.targetUrl, config.maxAttempts, report);
        report.latency(duplicate.elapsedMs);
        if (duplicate.accepted) report.accepted += 1;
      }
      if (config.rate > 0) await new Promise(resolve => setTimeout(resolve, 1000 / config.rate));
    }
  } finally { process.removeListener("SIGINT", stop); }
  console.log(report.format());
  if (scenario) {
    const acceptsPayments = ["happy", "duplicates", "wallet", "card", "mixed"].includes(scenario);
    const pass = acceptsPayments ? report.unexpected === 0 && report.accepted > 0 : report.matched === report.expectedRejections;    
    console.log(`${pass ? "PASS" : "FAIL"} scenario ${scenario}`);
    return pass ? 0 : 1;
  }
  return 0;
}

const argv = process.argv.slice(2);
const scenarioIndex = argv.indexOf("--scenario");
const scenario = scenarioIndex >= 0 ? argv[scenarioIndex + 1] : undefined;
try {
  const args = scenario ? [...argv.slice(0, scenarioIndex), ...scenarioArgs(scenario), ...argv.slice(scenarioIndex + 2)] : argv;
  const config = parseConfig(args);
  run(config, scenario).then(code => { process.exitCode = code; }).catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
} catch (error) { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }
