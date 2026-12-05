import math
import re
from pathlib import Path

import joblib
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.ai.nlp_extractor import nlp_extractor
from app.ml.text_utils import clean_text
from app.services import report_service

ML_DIR = Path(__file__).resolve().parents[1] / "ml"
MODEL_PATH = ML_DIR / "models" / "model.pkl"
VECTORIZER_PATH = ML_DIR / "models" / "vectorizer.pkl"

MISLEADING_LABELS = {1, "1", "FAKE", "fake", "Fake", "misinformation", "false"}

router = APIRouter(prefix="/api/public", tags=["public"])

model = vectorizer = None
try:
    model = joblib.load(MODEL_PATH)
    vectorizer = joblib.load(VECTORIZER_PATH)
    print(f"[TrueNet] Misinformation model loaded. classes_ = {getattr(model, 'classes_', None)}")
except Exception as e:
    print(f"[TrueNet] Misinformation model NOT loaded: {e!r}")

URL_RE = re.compile(r"(?:https?://)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|org|net|co|info|xyz|online|site|link|app|biz))\b", re.I)


def _digits(s: str) -> str:
    return re.sub(r"\D", "", s)


def extract_entities(text: str) -> dict:
    found = nlp_extractor.extract_entities(text)
    phones, orgs, accounts, vehicles, persons, locations = set(), set(), set(), set(), set(), set()
    for e in found:
        if e.type == "PHONE":
            d = _digits(e.text)[-10:]
            if len(d) == 10:
                phones.add(d)
        elif e.type == "ORGANIZATION":
            orgs.add(e.text)
        elif e.type == "BANK_ACCOUNT":
            accounts.add(e.text)
        elif e.type == "VEHICLE":
            vehicles.add(e.text)
        elif e.type == "LOCATION":
            locations.add(e.text)
        elif e.type == "PERSON" and e.confidence >= 0.9:
            persons.add(e.text)
    websites = {m.lower() for m in URL_RE.findall(text)}
    return {
        "phone_numbers": sorted(phones),
        "websites": sorted(websites),
        "organisations": sorted(orgs),
        "bank_accounts": sorted(accounts),
        "vehicles": sorted(vehicles),
        "persons": sorted(persons),
        "locations": sorted(locations),
        "source": "nlp_extractor (rule-based) + regex for websites, run on submitted text",
    }


def predict(text: str) -> dict:
    X = vectorizer.transform([clean_text(text)])
    label = model.predict(X)[0]
    score = 0.5
    if hasattr(model, "decision_function"):
        score = 1 / (1 + math.exp(-abs(float(model.decision_function(X)[0]))))
    misleading = label in MISLEADING_LABELS or str(label) in MISLEADING_LABELS
    return {
        "prediction": "LIKELY_MISLEADING" if misleading else "LIKELY_RELIABLE",
        "confidence": round(score, 3),
        "raw_label": str(label),
    }


class AnalyzeRequest(BaseModel):
    article_text: str = Field(..., min_length=20, max_length=20000)
    article_url: str | None = None


@router.post("/analyze")
def analyze(req: AnalyzeRequest):
    if model is None or vectorizer is None:
        raise HTTPException(503, "Misinformation model is not loaded. Check server logs.")
    return {
        "article_url": req.article_url,
        "article_text": req.article_text,
        **predict(req.article_text),
        "extracted_entities": extract_entities(req.article_text),
        "disclaimer": "The model score is an indicator, not proof that the content is false.",
    }


class ReportRequest(BaseModel):
    complaint_description: str = Field(..., min_length=10, max_length=5000)
    article_text: str | None = Field(None, max_length=20000)
    article_url: str | None = None
    reporter_contact: str | None = Field(None, max_length=200)


@router.post("/reports")
def submit_report(req: ReportRequest):
    combined = f"{req.complaint_description}\n{req.article_text or ''}"
    entities = extract_entities(combined)

    prediction, confidence = None, None
    if req.article_text and len(req.article_text) >= 20 and model is not None:
        p = predict(req.article_text)
        prediction, confidence = p["prediction"], p["confidence"]

    report = report_service.create_report(
        {
            "article_url": req.article_url,
            "article_text": req.article_text,
            "prediction": prediction,
            "confidence": confidence,
            "extracted_entities": entities,
            "complaint_description": req.complaint_description,
            "reporter_contact": req.reporter_contact,
        }
    )
    return {
        "report_id": report["report_id"],
        "status": report["status"],
        "message": "Thank you. Your report was submitted for investigator review.",
    }
