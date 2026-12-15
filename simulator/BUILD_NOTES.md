# Webhook simulator build notes

## What is included

This is a provider-side simulator only. It never writes a database, scores a
payment, runs a worker, or implements the receiver. The small modules are:

- `config.ts`: validates environment variables and CLI flags.
- `generator.ts`: deterministic PaySim-like source behind the `PaymentSource`
  interface, so a CSV source can replace it later.
- `payload.ts`: maps a generated row to the public webhook shape and makes
  malformed test bodies.
- `signer.ts`: signs the exact UTF-8 body string with HMAC-SHA512.
- `sender.ts`: performs provider-style retries and one-shot injected failures.
- `report.ts`: collects counts, status codes, and latency percentiles.
- `index.ts`: CLI orchestration, duplicate behavior, scenarios, and shutdown.

The build order follows the wire contract: generate data, map it, serialize
once, sign that serialization, then send it. This prevents a common webhook
bug where a parsed object is serialized differently after signing.

## Decisions and assumptions

Amounts are generated as decimals internally (naira for wallet payments, US
dollars for card payments) and converted to integer kobo or cents with
`Math.round(amount * 100)`. The default base date and fixed starting
ID follow the requested example. Fraud is kept only in the generated row and
never copied into the payload because a real provider does not reveal the
training label. Retries reuse the same body, signature, ID, and reference so a
receiver can safely deduplicate them. Exponential backoff has jitter so many
simulators do not reconnect in lockstep.

`fetch` timeout/connection failures are retried; HTTP non-2xx responses are
also retried. Injected bad-signature and malformed requests are deliberately
one-shot and are counted as expected rejections. A duplicate is a second valid
request with exactly the same body and reference.

## Setup and commands

```powershell
cd simulator
npm install
$env:WEBHOOK_SECRET = "local-development-secret"
npm test
npm run typecheck
npm start -- --limit 20 --rate 2 --seed 42
```

`TARGET_URL` may be set in the environment or overridden with
`--target-url`. Copy `.env.example` to your own environment manager; the
simulator intentionally does not add a dotenv dependency.

Available flags:

```text
--limit N                 payments (default 20)
--rate N                  payments per second (default 2)
--seed N                  deterministic generator seed
--fraud-ratio 0..1        hidden fraud share (default 0.05)
--duplicate-rate 0..1     chance of a second identical delivery (default 0)
--bad-signature-rate 0..1 one-shot bad signatures (default 0)
--malformed-rate 0..1     one-shot malformed bodies (default 0)
--max-attempts N          retry limit (default 5)
--target-url URL          receiver endpoint
--base-date ISO           paid_at base date
--dry-run                 print exact headers, signature, and body
```

Dry run example:

```powershell
$env:WEBHOOK_SECRET = "local-development-secret"
npm start -- --limit 3 --seed 42 --dry-run
```

Scenarios require a receiver at the target URL:

```powershell
npm run scenario -- happy
npm run scenario -- duplicates
npm run scenario -- bad-signature
npm run scenario -- malformed
```

Ctrl+C stops after the current request and still prints the report.

## Limitations

There is no CSV reader, persistence, concurrency pool, TLS client
configuration, or dotenv loader. The simulator expects Node 20+ built-in
`fetch` and a receiver that responds promptly.
