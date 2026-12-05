"""Unit tests for static URL feature extraction and edge cases."""

import pytest
from backend.url_features import extract_url_features, check_domain_age_whois


def test_safe_url_features():
    res = extract_url_features("https://docs.python.org/3/library/urllib.parse.html")
    assert res.hostname == "docs.python.org"
    assert res.features["is_https"] == 1.0
    assert res.features["has_ip_address"] == 0.0
    assert res.features["has_at_symbol"] == 0.0
    assert res.features["num_subdomains"] == 1.0
    assert res.features["is_shortener"] == 0.0


def test_url_without_scheme_is_normalized():
    res = extract_url_features("example.com/login")
    assert res.normalized_url == "http://example.com/login"
    assert res.scheme_provided is False
    assert res.features["is_https"] == 0.0
    assert res.features["suspicious_keyword_count"] >= 1.0


def test_ip_address_and_at_symbol_detected():
    res = extract_url_features("http://paypal.com@192.168.1.55/verify/login.php")
    assert res.features["has_at_symbol"] == 1.0
    assert res.features["has_ip_address"] == 1.0
    assert any(s["feature"] == "has_at_symbol" for s in res.signals)
    assert any(s["feature"] == "has_ip_address" for s in res.signals)


def test_punycode_and_lookalike_detected():
    res_puny = extract_url_features("https://xn--pypal-4ve.com/login")
    assert res_puny.features["has_punycode_or_lookalike"] == 1.0

    res_look = extract_url_features("http://paypa1-security.xyz/update")
    assert res_look.features["has_punycode_or_lookalike"] == 1.0
    assert res_look.features["has_suspicious_tld"] == 1.0


def test_shortener_detected():
    res = extract_url_features("https://bit.ly/3xYzAbC")
    assert res.features["is_shortener"] == 1.0


def test_empty_and_invalid_urls_raise_value_error():
    with pytest.raises(ValueError):
        extract_url_features("")
    with pytest.raises(ValueError):
        extract_url_features("   ")
    with pytest.raises(ValueError):
        extract_url_features("not a valid url")
    with pytest.raises(ValueError):
        extract_url_features("javascript:alert(1)")


def test_whois_skips_ip_gracefully():
    info = check_domain_age_whois("192.168.1.1", timeout_seconds=1.0)
    assert info["checked"] is False
    assert info["status"] == "skipped"
