from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

bundle = joblib.load(Path(__file__).parent / "fraud_model.joblib")
model = bundle["model"]
FEATURES = bundle["features"]
THRESHOLD = bundle["threshold"]
MODEL_VERSION = "rf-5feat-2026-12-09"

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
    return {"status": "ok", "model_version": MODEL_VERSION}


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