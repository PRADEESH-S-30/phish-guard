"""
Static URL feature extraction, homograph/punycode detection, optional WHOIS
domain-age check, and plain-English signal explanations for PhishGuard.

Security invariant: This module NEVER visits, fetches, or resolves HTTP
connections to the target URL. Only optional passive WHOIS metadata lookup
with a strict timeout is performed when requested.
"""

from __future__ import annotations

import concurrent.futures
import ipaddress
import math
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

# Known URL shortener domains
URL_SHORTENERS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
    "rebrand.ly", "cutt.ly", "rb.gy", "shorturl.at", "tiny.cc", "soo.gd",
    "s.id", "clck.ru", "adf.ly", "bit.do", "mcaf.ee", "su.pr", "v.gd",
}

# Keywords commonly abused in phishing URLs
SUSPICIOUS_KEYWORDS = [
    "login", "signin", "sign-in", "verify", "verification", "secure",
    "security", "account", "update", "confirm", "password", "passwd",
    "credential", "bank", "banking", "paypal", "apple", "microsoft",
    "amazon", "netflix", "wallet", "billing", "invoice", "support",
    "webscr", "ebayisapi", "unlock", "suspend", "suspended", "urgent",
    "auth", "oauth", "token", "recovery", "reset", "dhl", "fedex", "usps",
]

# TLDs disproportionately seen in disposable/phishing campaigns
SUSPICIOUS_TLDS = {
    "tk", "ml", "ga", "cf", "gq", "xyz", "top", "click", "loan", "work",
    "zip", "mov", "buzz", "rest", "cam", "icu", "monster", "support",
}

# Common brand typosquatting / homoglyph substitutions in ASCII
LOOKALIKE_PATTERNS = [
    (r"paypa[l1!]", "paypal"),
    (r"g[0o]{2}gle", "google"),
    (r"micr[0o]s[0o]ft", "microsoft"),
    (r"app[1l]e", "apple"),
    (r"amaz[0o]n|arnazon", "amazon"),
    (r"faceb[0o]{2}k", "facebook"),
    (r"netf[1l]ix", "netflix"),
    (r"instagr[a@]m", "instagram"),
    (r"ch[a@]se", "chase"),
    (r"we[1l]{2}sfarg[0o]", "wells fargo"),
]

# Ordered list of ML feature names (must stay in sync with ml/train.py)
FEATURE_NAMES = [
    "url_length",
    "domain_length",
    "num_dots",
    "num_hyphens",
    "has_at_symbol",
    "has_ip_address",
    "num_subdomains",
    "is_https",
    "suspicious_keyword_count",
    "is_shortener",
    "special_char_count",
    "digit_ratio",
    "path_depth",
    "has_punycode_or_lookalike",
    "has_suspicious_tld",
    "query_length",
    "url_entropy",
]

FEATURE_LABELS = {
    "url_length": "URL Length",
    "domain_length": "Domain Length",
    "num_dots": "Dot Count",
    "num_hyphens": "Hyphen Count",
    "has_at_symbol": "'@' Symbol",
    "has_ip_address": "Raw IP Address",
    "num_subdomains": "Subdomain Depth",
    "is_https": "HTTPS Protocol",
    "suspicious_keyword_count": "Suspicious Keywords",
    "is_shortener": "URL Shortener",
    "special_char_count": "Special Characters",
    "digit_ratio": "Digit Ratio",
    "path_depth": "Path Depth",
    "has_punycode_or_lookalike": "Punycode / Lookalike",
    "has_suspicious_tld": "High-Risk TLD",
    "query_length": "Query String Length",
    "url_entropy": "Character Entropy",
}


@dataclass
class ParsedUrlResult:
    original_url: str
    normalized_url: str
    scheme_provided: bool
    hostname: str
    features: dict[str, float]
    matched_keywords: list[str]
    signals: list[dict[str, str]]


def _shannon_entropy(text: str) -> float:
    """Compute Shannon entropy in bits per character."""
    if not text:
        return 0.0
    counts: dict[str, int] = {}
    for ch in text:
        counts[ch] = counts.get(ch, 0) + 1
    length = len(text)
    return -sum((c / length) * math.log2(c / length) for c in counts.values())


def _is_ip_address(hostname: str) -> bool:
    """Detect IPv4, IPv6, or decimal/hex IP literals used to mask domains."""
    if not hostname:
        return False
    clean = hostname.strip("[]")
    try:
        ipaddress.ip_address(clean)
        return True
    except ValueError:
        pass
    # Decimal or hex IP representation like http://2130706433 or 0x7f000001
    if re.fullmatch(r"(0x[0-9a-fA-F]+|\d{8,12})", clean):
        return True
    return False


def _detect_punycode_or_lookalike(hostname: str) -> tuple[bool, str]:
    """
    Detect IDN punycode (xn--), non-ASCII homograph characters, or
    common ASCII brand typosquatting patterns (e.g. paypa1, g00gle).
    """
    if not hostname:
        return False, ""
    lower_host = hostname.lower()

    if "xn--" in lower_host:
        return True, "Uses punycode (xn--) encoding which can disguise homograph characters."

    if any(ord(ch) > 127 for ch in hostname):
        return True, "Contains non-ASCII Unicode characters that may visually mimic Latin letters."

    # Check brand lookalikes only when the exact legitimate brand isn't the clean domain
    for pattern, brand in LOOKALIKE_PATTERNS:
        if re.search(pattern, lower_host):
            # Avoid flagging exact clean domains like paypal.com, google.com
            clean_brand = brand.replace(" ", "")
            if f"{clean_brand}." not in lower_host:
                return True, f"Domain resembles '{brand}' using character substitution (typosquatting)."

    return False, ""


def normalize_url(raw_url: str) -> tuple[str, bool]:
    """
    Normalize a raw user-supplied URL string without fetching it.
    Returns (normalized_url, scheme_was_provided).
    """
    if not raw_url or not isinstance(raw_url, str):
        raise ValueError("Please enter a URL to scan.")

    cleaned = raw_url.strip()
    if not cleaned:
        raise ValueError("Please enter a URL to scan.")

    # Reject whitespace inside URLs
    if any(ch.isspace() for ch in cleaned):
        raise ValueError("URL cannot contain spaces or line breaks.")

    has_scheme = bool(re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", cleaned))
    if has_scheme:
        scheme = cleaned.split("://", 1)[0].lower()
        if scheme not in {"http", "https"}:
            raise ValueError(f"Unsupported URL scheme '{scheme}'. Only http and https URLs are supported.")
        return cleaned, True

    # Handle protocol-relative URLs or bare domains like example.com/login
    if cleaned.startswith("//"):
        return f"http:{cleaned}", False

    return f"http://{cleaned}", False


def extract_url_features(raw_url: str) -> ParsedUrlResult:
    """
    Extract static lexical and structural features from a URL and generate
    plain-English explanations for each triggered phishing signal.
    """
    normalized_url, scheme_provided = normalize_url(raw_url)
    parsed = urlparse(normalized_url)
    hostname = (parsed.hostname or "").lower()

    if not hostname or ("." not in hostname and not _is_ip_address(hostname)):
        raise ValueError("Invalid URL: please include a valid domain name (e.g., https://example.com).")

    url_lower = normalized_url.lower()
    url_length = len(normalized_url)
    domain_length = len(hostname)
    num_dots = normalized_url.count(".")
    num_hyphens = normalized_url.count("-")
    has_at_symbol = 1 if "@" in normalized_url else 0
    has_ip = 1 if _is_ip_address(hostname) else 0

    # Subdomain count: number of labels before registrable domain (approx last 2 labels)
    host_parts = [p for p in hostname.split(".") if p]
    if has_ip:
        num_subdomains = 0
    else:
        num_subdomains = max(0, len(host_parts) - 2)

    is_https = 1 if parsed.scheme.lower() == "https" else 0

    # Keyword matching across URL (excluding scheme)
    target_text = url_lower.split("://", 1)[-1]
    matched_keywords = [kw for kw in SUSPICIOUS_KEYWORDS if kw in target_text]
    suspicious_keyword_count = len(matched_keywords)

    # URL shortener check
    is_shortener = 1 if hostname in URL_SHORTENERS or any(hostname.endswith("." + s) for s in URL_SHORTENERS) else 0

    # Special characters excluding standard scheme/dot/slash/hyphen
    special_chars = set("?=&%_!$*+,;~")
    special_char_count = sum(1 for ch in normalized_url if ch in special_chars)

    digit_count = sum(1 for ch in normalized_url if ch.isdigit())
    digit_ratio = round(digit_count / max(1, url_length), 4)

    path_segments = [seg for seg in (parsed.path or "").split("/") if seg]
    path_depth = len(path_segments)

    has_lookalike, lookalike_reason = _detect_punycode_or_lookalike(hostname)
    has_punycode_or_lookalike = 1 if has_lookalike else 0

    tld = host_parts[-1] if host_parts and not has_ip else ""
    has_suspicious_tld = 1 if tld in SUSPICIOUS_TLDS else 0

    query_length = len(parsed.query or "")
    url_entropy = round(_shannon_entropy(hostname + (parsed.path or "")), 4)

    features: dict[str, float] = {
        "url_length": float(url_length),
        "domain_length": float(domain_length),
        "num_dots": float(num_dots),
        "num_hyphens": float(num_hyphens),
        "has_at_symbol": float(has_at_symbol),
        "has_ip_address": float(has_ip),
        "num_subdomains": float(num_subdomains),
        "is_https": float(is_https),
        "suspicious_keyword_count": float(suspicious_keyword_count),
        "is_shortener": float(is_shortener),
        "special_char_count": float(special_char_count),
        "digit_ratio": float(digit_ratio),
        "path_depth": float(path_depth),
        "has_punycode_or_lookalike": float(has_punycode_or_lookalike),
        "has_suspicious_tld": float(has_suspicious_tld),
        "query_length": float(query_length),
        "url_entropy": float(url_entropy),
    }

    # Build human-readable "Why was this flagged?" signals
    signals: list[dict[str, str]] = []

    if has_ip:
        signals.append({
            "feature": "has_ip_address",
            "label": "Raw IP Address Used",
            "severity": "high",
            "explanation": f"The host '{hostname}' is a raw IP address instead of a domain name, a common tactic to evade domain filters.",
        })

    if has_at_symbol:
        signals.append({
            "feature": "has_at_symbol",
            "label": "'@' Symbol in URL",
            "severity": "high",
            "explanation": "Contains an '@' symbol, which browsers treat as userinfo before the real destination host.",
        })

    if has_punycode_or_lookalike:
        signals.append({
            "feature": "has_punycode_or_lookalike",
            "label": "Lookalike / Punycode Domain",
            "severity": "high",
            "explanation": lookalike_reason,
        })

    if is_shortener:
        signals.append({
            "feature": "is_shortener",
            "label": "URL Shortener Detected",
            "severity": "medium",
            "explanation": f"Uses a link shortener ({hostname}) that hides the true destination until clicked.",
        })

    if suspicious_keyword_count > 0:
        preview = ", ".join(matched_keywords[:5])
        sev = "high" if suspicious_keyword_count >= 2 else "medium"
        signals.append({
            "feature": "suspicious_keyword_count",
            "label": f"Suspicious Keywords ({suspicious_keyword_count})",
            "severity": sev,
            "explanation": f"Contains high-risk lure terms ({preview}) commonly used in credential-harvesting links.",
        })

    if num_subdomains >= 3:
        signals.append({
            "feature": "num_subdomains",
            "label": f"Deep Subdomain Nesting ({num_subdomains})",
            "severity": "high" if num_subdomains >= 4 else "medium",
            "explanation": f"Has {num_subdomains} subdomain levels, often used to place a trusted brand name on the left of an attacker's domain.",
        })

    if has_suspicious_tld:
        signals.append({
            "feature": "has_suspicious_tld",
            "label": f"High-Risk TLD (.{tld})",
            "severity": "medium",
            "explanation": f"Uses the '.{tld}' top-level domain, which is frequently abused for disposable phishing infrastructure.",
        })

    if not is_https:
        signals.append({
            "feature": "is_https",
            "label": "No HTTPS Encryption",
            "severity": "medium" if scheme_provided else "low",
            "explanation": (
                "Uses unencrypted HTTP rather than HTTPS."
                if scheme_provided
                else "No scheme was provided (defaulted to HTTP); verify whether the site uses valid HTTPS."
            ),
        })

    if url_length > 75:
        signals.append({
            "feature": "url_length",
            "label": f"Unusually Long URL ({url_length} chars)",
            "severity": "medium" if url_length <= 120 else "high",
            "explanation": "Long URLs are often used to obscure suspicious parameters or push the real domain out of view.",
        })

    if num_hyphens >= 3:
        signals.append({
            "feature": "num_hyphens",
            "label": f"Multiple Hyphens ({num_hyphens})",
            "severity": "medium",
            "explanation": "Excessive hyphens in a URL or domain are typical of hastily registered lookalike domains.",
        })

    if digit_ratio >= 0.2:
        signals.append({
            "feature": "digit_ratio",
            "label": f"High Digit Ratio ({int(digit_ratio * 100)}%)",
            "severity": "low",
            "explanation": "Contains a high proportion of numbers, which can indicate generated or obfuscated URLs.",
        })

    if special_char_count >= 6:
        signals.append({
            "feature": "special_char_count",
            "label": f"Heavy Query/Special Characters ({special_char_count})",
            "severity": "low",
            "explanation": "Contains many special characters or query parameters, sometimes used for redirect chains or tracking.",
        })

    return ParsedUrlResult(
        original_url=raw_url.strip(),
        normalized_url=normalized_url,
        scheme_provided=scheme_provided,
        hostname=hostname,
        features=features,
        matched_keywords=matched_keywords,
        signals=signals,
    )


def _whois_lookup_sync(hostname: str) -> dict[str, Any]:
    """Perform a synchronous python-whois lookup (invoked inside a timeout wrapper)."""
    import whois  # type: ignore

    record = whois.whois(hostname)
    creation_date = record.creation_date
    if isinstance(creation_date, list):
        creation_date = creation_date[0] if creation_date else None

    if not creation_date or not isinstance(creation_date, datetime):
        return {
            "checked": True,
            "age_days": None,
            "status": "unavailable",
            "note": "Domain creation date not disclosed by WHOIS.",
        }

    if creation_date.tzinfo is None:
        creation_date = creation_date.replace(tzinfo=timezone.utc)

    age_days = max(0, (datetime.now(timezone.utc) - creation_date).days)
    is_new = age_days < 30
    return {
        "checked": True,
        "age_days": age_days,
        "status": "newly_registered" if is_new else "established",
        "note": (
            f"Domain was registered {age_days} day(s) ago (newly registered domains carry higher risk)."
            if is_new
            else f"Domain is {age_days} day(s) old."
        ),
    }


def check_domain_age_whois(hostname: str, timeout_seconds: float = 2.0) -> dict[str, Any]:
    """
    Optional WHOIS domain-age check with a strict timeout and graceful fallback.
    Never raises exceptions to callers.
    """
    if not hostname or _is_ip_address(hostname):
        return {
            "checked": False,
            "age_days": None,
            "status": "skipped",
            "note": "WHOIS skipped for raw IP address.",
        }

    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
            future = executor.submit(_whois_lookup_sync, hostname)
            return future.result(timeout=timeout_seconds)
    except concurrent.futures.TimeoutError:
        return {
            "checked": True,
            "age_days": None,
            "status": "timeout",
            "note": f"WHOIS lookup timed out after {timeout_seconds:.1f}s (graceful fallback).",
        }
    except Exception:
        return {
            "checked": True,
            "age_days": None,
            "status": "unavailable",
            "note": "WHOIS lookup unavailable for this domain.",
        }
