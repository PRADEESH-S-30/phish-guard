"""Unit tests for the email phishing analyzer."""

import pytest
from backend.email_analyzer import analyze_email
from backend.model_service import model_service


@pytest.fixture(autouse=True, scope="module")
def ensure_model_loaded():
    model_service.load()


def test_phishing_email_detection():
    sample = """From: security@paypa1-alert.xyz
Reply-To: attacker@gmail.com
Subject: Urgent Account Notice

Dear Valued Customer,
Your account has been suspended due to unauthorized login activity.
Verify your password within 24 hours:
<a href="http://198.51.100.10/login.php">https://www.paypal.com/verify</a>
Please open invoice_details.zip immediately.
"""
    res = analyze_email(sample)
    assert res["verdict"] == "Phishing"
    assert res["risk_score"] >= 70
    assert res["sender_domain"] == "paypa1-alert.xyz"
    assert res["reply_to_domain"] == "gmail.com"
    assert len(res["extracted_links"]) == 1
    assert res["extracted_links"][0]["mismatch"] is True
    assert any(s["feature"] == "sender_reply_mismatch" for s in res["signals"])
    assert any(s["feature"] == "urgent_language" for s in res["signals"])


def test_safe_email_detection():
    sample = """From: notifications@github.com
Reply-To: noreply@github.com
Subject: Build succeeded

Hi Sam,
The nightly test suite passed. Details: https://github.com/org/repo/actions
"""
    res = analyze_email(sample)
    assert res["verdict"] == "Safe"
    assert res["risk_score"] < 35
    assert len(res["extracted_links"]) == 1
    assert res["extracted_links"][0]["mismatch"] is False


def test_empty_email_raises():
    with pytest.raises(ValueError):
        analyze_email("   ")
