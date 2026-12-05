"""
Reproducible ML training script for PhishGuard.

Trains and compares:
  1. Logistic Regression (with StandardScaler pipeline)
  2. Random Forest Classifier
  3. XGBoost Classifier (or GradientBoostingClassifier fallback)

Selects the best model by F1-score (tie-breaking on Recall), saves it to
ml/artifacts/best_model.joblib, and writes evaluation metrics + feature
importances to ml/artifacts/model_metrics.json.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.url_features import FEATURE_LABELS, FEATURE_NAMES, extract_url_features
from ml.dataset_builder import DATASET_PATH, build_dataset

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "best_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "model_metrics.json"
RANDOM_STATE = 42


def _get_boosting_estimator() -> tuple[str, str, Any]:
    try:
        from xgboost import XGBClassifier  # type: ignore

        return (
            "xgboost",
            "XGBoost",
            XGBClassifier(
                n_estimators=200,
                max_depth=5,
                learning_rate=0.08,
                subsample=0.9,
                colsample_bytree=0.9,
                eval_metric="logloss",
                random_state=RANDOM_STATE,
            ),
        )
    except Exception:
        return (
            "gradient_boosting",
            "Gradient Boosting",
            GradientBoostingClassifier(
                n_estimators=150,
                max_depth=4,
                learning_rate=0.08,
                random_state=RANDOM_STATE,
            ),
        )


def _extract_feature_matrix(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    rows: list[list[float]] = []
    labels: list[int] = []
    for url, label in zip(df["url"], df["label"]):
        try:
            parsed = extract_url_features(str(url))
            rows.append([parsed.features[name] for name in FEATURE_NAMES])
            labels.append(int(label))
        except ValueError:
            continue
    X = pd.DataFrame(rows, columns=FEATURE_NAMES)
    y = pd.Series(labels, name="label")
    return X, y


def _normalized_importances(estimator: Any) -> dict[str, float]:
    """Return normalized [0..1] global feature importances for any supported model."""
    if isinstance(estimator, Pipeline):
        clf = estimator.named_steps["clf"]
        raw = np.abs(clf.coef_[0])
    elif hasattr(estimator, "feature_importances_"):
        raw = np.abs(estimator.feature_importances_)
    else:
        raw = np.ones(len(FEATURE_NAMES), dtype=float)

    total = float(np.sum(raw))
    if total <= 0:
        norm = [round(1.0 / len(FEATURE_NAMES), 4)] * len(FEATURE_NAMES)
    else:
        norm = [round(float(v) / total, 4) for v in raw]

    return dict(zip(FEATURE_NAMES, norm))


def train_and_evaluate(dataset_path: Path = DATASET_PATH) -> dict[str, Any]:
    if not dataset_path.exists():
        build_dataset(dataset_path, seed=RANDOM_STATE)

    df = pd.read_csv(dataset_path)
    # Deduplicate by exact URL before feature extraction and splitting to prevent leakage
    df = df.drop_duplicates(subset=["url"]).reset_index(drop=True)

    X, y = _extract_feature_matrix(df)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=RANDOM_STATE
    )

    boost_key, boost_name, boost_est = _get_boosting_estimator()

    candidates: list[tuple[str, str, Any]] = [
        (
            "logistic_regression",
            "Logistic Regression",
            Pipeline([
                ("scaler", StandardScaler()),
                ("clf", LogisticRegression(max_iter=1000, random_state=RANDOM_STATE)),
            ]),
        ),
        (
            "random_forest",
            "Random Forest",
            RandomForestClassifier(
                n_estimators=200,
                max_depth=12,
                min_samples_leaf=2,
                random_state=RANDOM_STATE,
                n_jobs=-1,
            ),
        ),
        (boost_key, boost_name, boost_est),
    ]

    results: list[dict[str, Any]] = []
    best_entry: dict[str, Any] | None = None
    best_estimator: Any = None

    for key, display_name, estimator in candidates:
        estimator.fit(X_train, y_train)
        y_pred = estimator.predict(X_test)
        y_prob = estimator.predict_proba(X_test)[:, 1]

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        tn, fp, fn, tp = [int(v) for v in cm.ravel()]

        metrics_entry = {
            "key": key,
            "name": display_name,
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
            "confusion_matrix": {
                "tn": tn,
                "fp": fp,
                "fn": fn,
                "tp": tp,
            },
            "feature_importances": _normalized_importances(estimator),
        }
        results.append(metrics_entry)

        if best_entry is None or (metrics_entry["f1"], metrics_entry["recall"]) > (
            best_entry["f1"],
            best_entry["recall"],
        ):
            best_entry = metrics_entry
            best_estimator = estimator

    assert best_entry is not None and best_estimator is not None

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    # Save baseline medians from training set for local feature-contribution explanations
    train_medians = {col: float(X_train[col].median()) for col in FEATURE_NAMES}
    train_means = {col: float(X_train[col].mean()) for col in FEATURE_NAMES}
    train_stds = {col: float(X_train[col].std() or 1.0) for col in FEATURE_NAMES}

    artifact_payload = {
        "model": best_estimator,
        "model_key": best_entry["key"],
        "model_name": best_entry["name"],
        "feature_names": FEATURE_NAMES,
        "feature_labels": FEATURE_LABELS,
        "global_importances": best_entry["feature_importances"],
        "train_medians": train_medians,
        "train_means": train_means,
        "train_stds": train_stds,
    }
    joblib.dump(artifact_payload, MODEL_PATH)

    source_counts = df["source"].value_counts().to_dict() if "source" in df.columns else {}
    report = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "random_state": RANDOM_STATE,
        "dataset": {
            "total_samples": int(len(X)),
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
            "safe_count": int((y == 0).sum()),
            "phishing_count": int((y == 1).sum()),
            "sources": {str(k): int(v) for k, v in source_counts.items()},
        },
        "best_model_key": best_entry["key"],
        "best_model_name": best_entry["name"],
        "feature_labels": FEATURE_LABELS,
        "models": results,
    }

    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    return report


if __name__ == "__main__":
    summary = train_and_evaluate()
    print(f"Best model: {summary['best_model_name']}")
    for m in summary["models"]:
        print(
            f"  - {m['name']}: acc={m['accuracy']:.4f}, prec={m['precision']:.4f}, "
            f"rec={m['recall']:.4f}, f1={m['f1']:.4f}"
        )
