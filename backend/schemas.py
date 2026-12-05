"""Pydantic request/response schemas with strict input validation."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


VerdictType = Literal["Safe", "Suspicious", "Phishing"]


class ScanUrlRequest(BaseModel):
    url: str = Field(..., min_length=1, max_length=2048, description="URL to statically analyze")
    check_whois: bool = Field(default=False, description="Perform optional passive WHOIS age lookup")

    @field_validator("url")
    @classmethod
    def strip_url(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("URL cannot be empty.")
        return cleaned


class ScanEmailRequest(BaseModel):
    email_text: str = Field(..., min_length=1, max_length=50000, description="Raw email body or headers")

    @field_validator("email_text")
    @classmethod
    def strip_email(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Email text cannot be empty.")
        return cleaned


class SignalItem(BaseModel):
    feature: str
    label: str
    severity: Literal["high", "medium", "low", "info"]
    explanation: str


class FeatureContribution(BaseModel):
    feature: str
    label: str
    value: float
    importance: float
    contribution: float
    direction: Literal["risk", "safe", "neutral"]


class WhoisInfo(BaseModel):
    checked: bool
    age_days: int | None = None
    status: str
    note: str


class ScanUrlResponse(BaseModel):
    url: str
    normalized_url: str
    hostname: str
    verdict: VerdictType
    risk_score: int = Field(..., ge=0, le=100)
    confidence: float = Field(..., ge=0.0, le=100.0)
    model_name: str
    features: dict[str, float]
    signals: list[SignalItem]
    feature_contributions: list[FeatureContribution]
    whois: WhoisInfo


class HighlightedPhrase(BaseModel):
    phrase: str
    category: str
    severity: Literal["high", "medium", "low"]
    explanation: str


class EmailLinkResult(BaseModel):
    url: str
    display_text: str | None = None
    mismatch: bool = False
    verdict: VerdictType
    risk_score: int = Field(..., ge=0, le=100)
    top_reason: str


class ScanEmailResponse(BaseModel):
    verdict: VerdictType
    risk_score: int = Field(..., ge=0, le=100)
    confidence: float = Field(..., ge=0.0, le=100.0)
    summary: str
    signals: list[SignalItem]
    highlighted_phrases: list[HighlightedPhrase]
    extracted_links: list[EmailLinkResult]
    sender_domain: str | None = None
    reply_to_domain: str | None = None


class HistoryItem(BaseModel):
    id: int
    timestamp: str
    input_type: Literal["url", "email"]
    input_text: str
    verdict: VerdictType
    score: int
    summary: str | None = None


class HistoryResponse(BaseModel):
    total_scans: int
    phishing_count: int
    suspicious_count: int
    safe_count: int
    items: list[HistoryItem]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_name: str | None = None
    db_ready: bool
    details: dict[str, Any] = Field(default_factory=dict)
