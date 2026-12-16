# Fraud Payment Risk Engine

A backend that receives payment webhooks, scores each payment for fraud in the background, and marks it as cleared or flagged. It handles wallet payments and card payments with separate machine learning models, backed by a few rules.

Always wanted to work on payment systems, finding solutions that help improve such systems; decided to tackle one of the most constant problems in payments/transactions: Fraud!!!!! ahhhh!!!.

## Architecture
<img width="1997" height="1641" alt="image" src="https://github.com/user-attachments/assets/f2bfcd37-c883-42ce-9d63-8f3c5ce37360" />


How a payment moves through the system:

1. **Webhook:** the API receives a payment and checks its HMAC-SHA512 signature against the raw request body.
2. **Validation:** the payload is checked with Zod. Wallet and card payments have different required fields.
3. **Save:** the payment and a scoring job are saved in one database transaction, then the API replies `200`.
4. **Worker:** a separate process claims the job. For card payments, it also works out the card's recent history.
5. **Scoring:** the worker calls the ML service, which returns a score, a decision and a reason.
6. **Result:** the payment is marked `cleared` or `flagged`, and the score, reason, threshold and model version are stored with it.

## Tech stack

| Part | Built with |
|---|---|
| API and workers | TypeScript, Node.js, ExpressJs, Zod |
| Database and job queue | PostgreSQL, Drizzle ORM |
| ML service | Python, FastAPI, scikit-learn |
| Simulator | TypeScript, Node.js |

## Design decisions

**PostgreSQL as the job queue.** The payment and its job are saved in the same transaction, so a payment can't be saved without its job. It also means there is no extra service to run.

**`FOR UPDATE SKIP LOCKED` for claiming jobs.** Several workers can look for work at once without claiming the same job or waiting on each other.

**Scoring happens after the webhook replies.** Payment providers resend webhooks that respond slowly. The API only saves the payment, so a slow or offline ML service doesn't affect it.

**Duplicate webhooks are safe.** Each payment reference is unique in the database. A repeated webhook gets a `200` but doesn't create a second payment or job.

**Retries with exponential backoff.** A failed job is tried up to 5 times, waiting 5, 10, 20 and then 40 seconds. After the last attempt, the job is marked `dead` and the payment `scoring_failed`.

**Rules alongside the models.** The rules cover cases the models handle badly, such as card payments larger than any fraud in the training data.

## Fraud models

Both models are random forest classifiers trained on synthetic data.

| | Wallet model | Card model |
|---|---|---|
| Dataset | PaySim | Sparkov |
| Looks at | Amount, sender's balance, share of balance sent, hour, transfer or cash-out | Amount, amount compared with the card's average, hour, category, recent activity, new merchant |
| Flags at | Score of 0.50 or more | Score of 0.65 or more |
| Precision | 99.9% | 32.6% |
| Recall | 99.6% | 90.6% |
| PR-AUC | Not recored(theres only one rule existing for the dataset) | 0.797 |

## Getting started

You need Node.js 20+, Python 3.12 and PostgreSQL 13+.

### 1. Clone the repo

```bash
git clone https://github.com/Saiyan619/payment-risk-engine.git
cd payment-risk-engine
```

### 2. Add environment variables

Create `backend/.env`:

```env
DATABASE_URL=postgres://user:password@localhost:5432/fraud_engine
WEBHOOK_SECRET=a-long-random-secret
```

Create `simulator/.env` using the **same** secret:

```env
WEBHOOK_SECRET=a-long-random-secret
TARGET_URL=http://localhost:3000/webhooks/payments
```

### 3. Start the ML service

```bash
cd ml-service
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install scikit-learn==1.6.1 fastapi uvicorn pandas joblib
uvicorn app:app --port 8000
```

The trained models are included in the repo.

### 4. Start the API

In a second terminal:

```bash
cd backend
npm install
npx drizzle-kit push           # creates the tables
npm run dev
```

### 5. Start the workers

In a third terminal:

```bash
cd backend
npm run worker
```

### 6. Send some payments

In a fourth terminal:

```bash
cd simulator
npm install
npm run scenario -- mixed
```

This sends 800 wallet and card payments, including simulated fraud, and takes a few minutes. To see the results, run this on your database:

```sql
SELECT kind, status, reason, count(*)
FROM payments
GROUP BY kind, status, reason
ORDER BY kind, status;
```

## Simulator
The simulator acts as a payment provider. It signs its requests, retries failures, and can send bad data on purpose.

| Command | What it tests |
|---|---|
| `npm run scenario -- happy` | Valid payments are accepted |
| `npm run scenario -- duplicates` | The same webhook sent twice is accepted |
| `npm run scenario -- bad-signature` | Wrong signatures are rejected |
| `npm run scenario -- malformed` | Invalid payloads are rejected |
| `npm run scenario -- wallet` | Wallet payments only |
| `npm run scenario -- card` | Card payments only, including simulated fraud |
| `npm run scenario -- mixed` | Wallet and card payments together |

## API

### `POST /webhooks/payments`

Requires an `x-paystack-signature` header: the HMAC-SHA512 of the raw request body, in lowercase hex.

| Response | Meaning |
|---|---|
| `200` | Accepted, or already received |
| `400` | Invalid JSON or payload |
| `401` | Missing or wrong signature |
| `500` | Server error; safe to send again |

See the [webhook reference](simulator/WEBHOOK_DOCS.md) for sample payloads and signing details.

### `GET /health`

Returns `{"status": "ok"}` when the API is running.

## Tests

```bash
cd simulator
npm test
```

These cover the simulator's signing, payloads, payment generation and retry timing. The backend and ML service don't have automated tests yet.

## Known limitations

- The models are trained on simulated data, so the results don't show how they would perform on real payments.
- Card payments must be in USD to match the model's training data. The my API doesn't enforce this yet.

