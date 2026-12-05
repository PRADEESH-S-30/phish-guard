"""FastAPI application for PhishGuard."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend import database
from backend.email_analyzer import analyze_email
from backend.model_service import model_service
from backend.schemas import (
    HealthResponse,
    HistoryResponse,
    ScanEmailRequest,
    ScanEmailResponse,
    ScanUrlRequest,
    ScanUrlResponse,
)
from backend.url_features import check_domain_age_whois, extract_url_features


@asynccontextmanager
async def lifespan(_app: FastAPI):
    database.init_db()
    model_service.load()
    yield


app = FastAPI(
    title="PhishGuard API",
    description="Explainable static URL and Email phishing detection API.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        model_loaded=model_service.is_loaded,
        model_name=model_service.model_name if model_service.is_loaded else None,
        db_ready=True,
        details={"static_analysis_only": True},
    )


@app.post("/api/scan-url", response_model=ScanUrlResponse)
def scan_url(payload: ScanUrlRequest) -> ScanUrlResponse:
    try:
        parsed = extract_url_features(payload.url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if payload.check_whois:
        whois_info = check_domain_age_whois(parsed.hostname, timeout_seconds=2.0)
    else:
        whois_info = {
            "checked": False,
            "age_days": None,
            "status": "skipped",
            "note": "WHOIS check not requested.",
        }

    prediction = model_service.predict_url(parsed, whois_info=whois_info)
    signals = list(parsed.signals)
    if whois_info.get("status") == "newly_registered":
        signals.insert(
            0,
            {
                "feature": "whois_domain_age",
                "label": "Newly Registered Domain",
                "severity": "high",
                "explanation": whois_info["note"],
            },
        )

    top_summary = signals[0]["label"] if signals else "Clean static URL profile"
    database.insert_scan(
        input_type="url",
        input_text=parsed.original_url,
        verdict=prediction["verdict"],
        score=prediction["risk_score"],
        summary=top_summary,
    )

    return ScanUrlResponse(
        url=parsed.original_url,
        normalized_url=parsed.normalized_url,
        hostname=parsed.hostname,
        verdict=prediction["verdict"],
        risk_score=prediction["risk_score"],
        confidence=prediction["confidence"],
        model_name=prediction["model_name"],
        features=parsed.features,
        signals=signals,
        feature_contributions=prediction["feature_contributions"],
        whois=whois_info,
    )


@app.post("/api/scan-email", response_model=ScanEmailResponse)
def scan_email(payload: ScanEmailRequest) -> ScanEmailResponse:
    try:
        result = analyze_email(payload.email_text)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    first_line = payload.email_text.splitlines()[0][:120] if payload.email_text else "Email scan"
    database.insert_scan(
        input_type="email",
        input_text=first_line,
        verdict=result["verdict"],
        score=result["risk_score"],
        summary=result["summary"],
    )

    return ScanEmailResponse(**result)


@app.get("/api/history", response_model=HistoryResponse)
def get_history(
    search: str | None = Query(default=None, max_length=200),
    verdict: str | None = Query(default=None),
    input_type: str | None = Query(default=None),
) -> HistoryResponse:
    data = database.get_history(search=search, verdict=verdict, input_type=input_type)
    return HistoryResponse(**data)


@app.delete("/api/history")
def delete_history() -> dict[str, Any]:
    deleted = database.clear_history()
    return {"cleared": True, "deleted_count": deleted}


@app.get("/api/model-metrics")
def get_model_metrics() -> dict[str, Any]:
    return model_service.get_metrics()
