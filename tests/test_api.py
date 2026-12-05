"""Integration tests for FastAPI endpoints."""

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.main import app


@pytest.fixture()
def client(monkeypatch):
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "test_phishguard.db"
        monkeypatch.setenv("PHISHGUARD_DB_PATH", str(db_file))
        with TestClient(app) as c:
            yield c


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True


def test_scan_url_and_history_flow(client):
    safe_resp = client.post("/api/scan-url", json={"url": "https://github.com/python/cpython"})
    assert safe_resp.status_code == 200
    safe_data = safe_resp.json()
    assert safe_data["verdict"] == "Safe"
    assert 0 <= safe_data["risk_score"] <= 100

    phish_resp = client.post(
        "/api/scan-url",
        json={"url": "http://paypal.login-verify.account-update.xyz/webscr/confirm?session=882910"},
    )
    assert phish_resp.status_code == 200
    phish_data = phish_resp.json()
    assert phish_data["verdict"] in {"Suspicious", "Phishing"}
    assert phish_data["risk_score"] >= 50
    assert len(phish_data["signals"]) > 0

    hist_resp = client.get("/api/history")
    assert hist_resp.status_code == 200
    hist = hist_resp.json()
    assert hist["total_scans"] == 2

    del_resp = client.delete("/api/history")
    assert del_resp.status_code == 200
    assert del_resp.json()["cleared"] is True

    hist_after = client.get("/api/history").json()
    assert hist_after["total_scans"] == 0


def test_scan_url_validation_errors(client):
    assert client.post("/api/scan-url", json={"url": ""}).status_code == 422
    assert client.post("/api/scan-url", json={"url": "not a url"}).status_code == 422


def test_scan_email_endpoint(client):
    resp = client.post(
        "/api/scan-email",
        json={"email_text": "Dear Customer, your account is suspended! Verify password at http://198.51.100.2/login"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["verdict"] in {"Suspicious", "Phishing"}
    assert len(data["extracted_links"]) == 1


def test_model_metrics_endpoint(client):
    resp = client.get("/api/model-metrics")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["models"]) == 3
    assert data["best_model_name"]
