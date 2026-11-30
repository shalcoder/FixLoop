"""Zero-key offline ML inference wrapper for FixLoop language, category, and severity."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib

MODEL_PATH = Path(__file__).resolve().parent / "models" / "fixloop_nlu.joblib"


@lru_cache(maxsize=1)
def _load_bundle() -> dict[str, Any] | None:
    """Load the pre-trained scikit-learn NLU bundle once per process."""
    if not MODEL_PATH.is_file():
        return None
    try:
        bundle = joblib.load(MODEL_PATH)
        if isinstance(bundle, dict) and "language_model" in bundle:
            return bundle
    except (OSError, ValueError, EOFError, TypeError, KeyError):
        return None
    return None


def is_ml_model_loaded() -> bool:
    """Return True if the offline ML model artifact is loaded and ready."""
    return _load_bundle() is not None


def get_ml_model_metrics() -> dict[str, Any] | None:
    """Return training metadata metrics stored in the model bundle."""
    bundle = _load_bundle()
    if not bundle:
        return None
    return bundle.get("metrics")


def predict_language_ml(text: str) -> tuple[str, float] | None:
    """Predict (language_code, probability) using the offline TF-IDF + LogisticRegression model."""
    bundle = _load_bundle()
    if not bundle or not text.strip():
        return None
    model = bundle["language_model"]
    probs = model.predict_proba([text])[0]
    best_idx = int(probs.argmax())
    return str(model.classes_[best_idx]), round(float(probs[best_idx]), 4)


def predict_hazard_ml(text: str) -> dict[str, Any] | None:
    """Predict hazard category and severity with calibrated confidence scores."""
    bundle = _load_bundle()
    if not bundle or not text.strip():
        return None
    cat_model = bundle["category_model"]
    sev_model = bundle["severity_model"]

    cat_probs = cat_model.predict_proba([text])[0]
    cat_idx = int(cat_probs.argmax())
    sev_probs = sev_model.predict_proba([text])[0]
    sev_idx = int(sev_probs.argmax())

    return {
        "category": str(cat_model.classes_[cat_idx]),
        "category_confidence": round(float(cat_probs[cat_idx]), 4),
        "severity": str(sev_model.classes_[sev_idx]),
        "severity_confidence": round(float(sev_probs[sev_idx]), 4),
    }
