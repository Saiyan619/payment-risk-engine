from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

HERE = Path(__file__).parent

# PaySim model (wallet transfers / cash-outs, uses the sender's balance)
bundle = joblib.load(HERE / "fraud_model.joblib")
model = bundle["model"]
FEATURES = bundle["features"]
THRESHOLD = bundle["threshold"]
MODEL_VERSION = "rf-5feat-2026-12-09"

# Sparkov model (card payments, uses the card's recent history)
card_bundle = joblib.load(HERE / "fraud_model_card.joblib")
card_model = card_bundle["model"]
CARD_FEATURES = card_bundle["features"]
CARD_THRESHOLD = card_bundle["threshold"]
CARD_MIN_HISTORY = card_bundle["min_history"]
CARD_CATEGORIES = card_bundle["categories"]
CARD_MODEL_VERSION = "rf-card-2026-12-13"

# Rules that sit beside the card model, for the cases it cannot see.
BURST_COUNT = 4          # this many payments on one card in the last hour
EXTREME_AMOUNT = 2000.0  # US dollars; the model never saw fraud above ~1,400

app = FastAPI(title="Fraud scoring service")


class Payment(BaseModel):
    type: str
    amount: float = Field(ge=0)
    step: int = Field(ge=0)
    old_balance: float = Field(ge=0)


class Result(BaseModel):
    score: float
    flagged: bool
    reason: str
    threshold: float
    model_version: str


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_version": MODEL_VERSION,
        "card_model_version": CARD_MODEL_VERSION,
    }


@app.post("/score", response_model=Result)
def score(p: Payment):
    kind = p.type.upper()

    if kind not in ("TRANSFER", "CASH_OUT"):
        return Result(score=0.0, flagged=False, reason="type_not_scored",
                      threshold=THRESHOLD, model_version=MODEL_VERSION)

    share = p.amount / p.old_balance if p.old_balance > 0 else -1
    row = pd.DataFrame([{
        "amount": p.amount,
        "is_transfer": int(kind == "TRANSFER"),
        "hour": p.step % 24,
        "old_balance": p.old_balance,
        "share": share,
    }], columns=FEATURES)

    s = float(model.predict_proba(row)[0, 1])
    drained = abs(p.amount - p.old_balance) < 0.005

    if drained:
        reason = "rule"
    elif s >= THRESHOLD:
        reason = "model"
    else:
        reason = "none"

    return Result(score=s, flagged=drained or s >= THRESHOLD, reason=reason,
                  threshold=THRESHOLD, model_version=MODEL_VERSION)


class CardHistory(BaseModel):
    prev_count: int = Field(ge=0)          # earlier payments on this card
    last_hour_count: int = Field(ge=0)     # of those, how many in the last hour
    secs_since_prev: float | None = None   # seconds since the previous payment
    mean_amount: float | None = None       # average of the earlier payments
    merchant_seen_before: bool


class CardPayment(BaseModel):
    amount: float = Field(ge=0)
    hour: int = Field(ge=0, le=23)
    category: str
    history: CardHistory


@app.post("/score-card", response_model=Result)
def score_card(p: CardPayment):
    if p.category not in CARD_CATEGORIES:
        raise HTTPException(status_code=422, detail=f"unknown category: {p.category}")
    h = p.history

    # The model only scores cards with enough history; it was trained that way.
    score = 0.0
    if h.prev_count >= CARD_MIN_HISTORY:
        row = {c: 0 for c in CARD_FEATURES}
        row["amt"] = p.amount
        row["hour"] = p.hour
        row["cat_" + p.category] = 1
        row["last_hour"] = h.last_hour_count
        row["secs_since_prev"] = h.secs_since_prev if h.secs_since_prev is not None else -1.0
        row["amt_vs_usual"] = p.amount / h.mean_amount if h.mean_amount else -1.0
        row["new_merchant"] = int(not h.merchant_seen_before)
        score = float(card_model.predict_proba(pd.DataFrame([row])[CARD_FEATURES])[0, 1])

    if p.amount > EXTREME_AMOUNT:
        reason = "amount_out_of_range"
    elif h.last_hour_count >= BURST_COUNT:
        reason = "burst"
    elif h.prev_count < CARD_MIN_HISTORY:
        reason = "insufficient_history"
    elif score >= CARD_THRESHOLD:
        reason = "model"
    else:
        reason = "none"

    return Result(score=score,
                  flagged=reason in ("amount_out_of_range", "burst", "model"),
                  reason=reason, threshold=CARD_THRESHOLD,
                  model_version=CARD_MODEL_VERSION)