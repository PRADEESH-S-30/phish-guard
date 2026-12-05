"""
Model loading, inference, and per-feature explainability service.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from backend.url_features import FEATURE_LABELS, FEATURE_NAMES, ParsedUrlResult

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "ml" / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "best_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "model_metrics.json"

# Features where a HIGHER value generally increases phishing risk
RISK_POSITIVE_FEATURES = {
    "url_length",
    "domain_length",
    "num_dots",
    "num_hyphens",
    "has_at_symbol",
    "has_ip_address",
    "num_subdomains",
    "suspicious_keyword_count",
    "is_shortener",
    "special_char_count",
    "digit_ratio",
    "path_depth",
    "has_punycode_or_lookalike",
    "has_suspicious_tld",
    "query_length",
    "url_entropy",
}


class ModelService:
    def __init__(self) -> None:
        self.artifact: dict[str, Any] | None = None
        self.metrics: dict[str, Any] | None = None

    def load(self) -> None:
        if not MODEL_PATH.exists() or not METRICS_PATH.exists():
            from ml.train import train_and_evaluate

            train_and_evaluate()

        self.artifact = joblib.load(MODEL_PATH)
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            self.metrics = json.load(f)

    @property
    def is_loaded(self) -> bool:
        return self.artifact is not None

    @property
    def model_name(self) -> str:
        if not self.artifact:
            return "Not loaded"
        return str(self.artifact.get("model_name", "Unknown"))

    def get_metrics(self) -> dict[str, Any]:
        if self.metrics is None:
            self.load()
        assert self.metrics is not None
        return self.metrics

    def _compute_contributions(self, features: dict[str, float]) -> list[dict[str, Any]]:
        """
        Estimate per-feature influence for a single URL prediction by combining
        the trained model's global feature importance with how strongly each
        feature deviates from the training-set mean.
        """
        assert self.artifact is not None
        importances: dict[str, float] = self.artifact.get("global_importances", {})
        means: dict[str, float] = self.artifact.get("train_means", {})
        stds: dict[str, float] = self.artifact.get("train_stds", {})

        contributions: list[dict[str, Any]] = []
        for name in FEATURE_NAMES:
            val = float(features[name])
            imp = float(importances.get(name, 0.0))
            mean = float(means.get(name, 0.0))
            std = max(float(stds.get(name, 1.0)), 1e-6)
            z = (val - mean) / std

            if name == "is_https":
                # HTTPS=1 reduces risk; HTTPS=0 increases risk
                signed = -imp * z
            elif name in RISK_POSITIVE_FEATURES:
                signed = imp * z
            else:
                signed = imp * z

            # Clamp magnitude for clean visualization
            magnitude = min(1.0, abs(signed))
            if signed > 0.015:
                direction = "risk"
            elif signed < -0.015:
                direction = "safe"
            else:
                direction = "neutral"

            contributions.append({
                "feature": name,
                "label": FEATURE_LABELS.get(name, name),
                "value": round(val, 4),
                "importance": round(imp * 100, 2),
                "contribution": round(signed * 100, 2),
                "direction": direction,
                "_sort": magnitude,
            })

        contributions.sort(key=lambda c: c["_sort"], reverse=True)
        for item in contributions:
            item.pop("_sort", None)
        return contributions[:8]

    def predict_url(
        self,
        parsed: ParsedUrlResult,
        whois_info: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if not self.is_loaded:
            self.load()
        assert self.artifact is not None

        model = self.artifact["model"]
        X_row = pd.DataFrame([[parsed.features[name] for name in FEATURE_NAMES]], columns=FEATURE_NAMES)
        proba = model.predict_proba(X_row)[0]
        phish_prob = float(proba[1])

        risk_score = int(round(phish_prob * 100))

        # Guardrails for high-confidence static red flags
        if parsed.features["has_ip_address"] == 1 or parsed.features["has_at_symbol"] == 1:
            risk_score = max(risk_score, 72)
        if parsed.features["has_punycode_or_lookalike"] == 1:
            risk_score = max(risk_score, 70)
        if parsed.features["is_shortener"] == 1 and risk_score < 45:
            risk_score = 48

        if whois_info and whois_info.get("status") == "newly_registered":
            risk_score = min(100, max(risk_score + 15, 65))

        risk_score = max(0, min(100, risk_score))

        if risk_score >= 70:
            verdict = "Phishing"
        elif risk_score >= 35:
            verdict = "Suspicious"
        else:
            verdict = "Safe"

        confidence = round(max(phish_prob, 1.0 - phish_prob) * 100.0, 1)
        contributions = self._compute_contributions(parsed.features)

        return {
            "verdict": verdict,
            "risk_score": risk_score,
            "confidence": confidence,
            "model_name": self.model_name,
            "feature_contributions": contributions,
        }


model_service = ModelService()
