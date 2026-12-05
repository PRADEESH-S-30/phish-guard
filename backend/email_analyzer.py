"""
Static email text & header analyzer for PhishGuard.

Detects social-engineering lures, header domain mismatches, deceptive link
anchor text, risky attachment mentions, and scans every extracted URL
through the ML + static URL engine.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

from backend.model_service import model_service
from backend.url_features import extract_url_features

URGENCY_PATTERNS = [
    r"\bwithin\s+\d+\s+(?:hours?|minutes?|days?)\b",
    r"\baccount\s+(?:has\s+been\s+)?(?:suspended|locked|disabled|compromised|limited|terminated)\b",
    r"\bunauthorized\s+(?:login|access|activity|transaction)\b",
    r"\bfinal\s+(?:warning|notice|reminder)\b",
    r"\b(?:act|verify|respond)\s+(?:now|immediately|urgently)\b",
    r"\bimmediate\s+action\s+required\b",
    r"\blegal\s+action\b",
    r"\bwill\s+be\s+(?:closed|deleted|suspended|terminated)\b",
    r"\burgent\s+(?:security|account|billing)\s+(?:alert|notice|update)\b",
]

GENERIC_GREETING_PATTERNS = [
    r"\bdear\s+(?:valued\s+)?(?:customer|user|member|client|account\s*holder|sir/madam)\b",
    r"\bhello\s+(?:valued\s+)?(?:customer|user|member)\b",
]

CREDENTIAL_PAYMENT_PATTERNS = [
    r"\b(?:verify|confirm|update|validate)\s+(?:your\s+)?(?:account|identity|password|credentials|billing|payment)\b",
    r"\b(?:enter|provide|submit)\s+(?:your\s+)?(?:password|pin|ssn|social\s+security|credit\s+card|card\s+number|cvv)\b",
    r"\bwire\s+transfer\b",
    r"\bgift\s+cards?\b",
    r"\bpayment\s+(?:declined|failed|overdue|method\s+expired)\b",
    r"\blogin\s+credentials\b",
]

ATTACHMENT_PATTERN = re.compile(
    r"\b[\w\-. ]+\.(?:exe|scr|js|vbs|bat|cmd|ps1|hta|iso|img|zip|rar|7z|docm|xlsm|html?)\b",
    re.IGNORECASE,
)

HIGH_RISK_EXTS = {".exe", ".scr", ".js", ".vbs", ".bat", ".cmd", ".ps1", ".hta", ".iso", ".img", ".docm", ".xlsm"}

HTML_LINK_RE = re.compile(
    r'<a\s+[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',
    re.IGNORECASE | re.DOTALL,
)
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^\s)]+)\)", re.IGNORECASE)
PLAIN_URL_RE = re.compile(r"https?://[^\s<>\"'\]\)]+", re.IGNORECASE)

FROM_HEADER_RE = re.compile(r"^From:\s*.*?([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})", re.IGNORECASE | re.MULTILINE)
REPLY_TO_HEADER_RE = re.compile(r"^Reply-To:\s*.*?([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})", re.IGNORECASE | re.MULTILINE)


def _extract_domain_from_email(addr: str | None) -> str | None:
    if not addr or "@" not in addr:
        return None
    return addr.split("@", 1)[1].strip().lower()


def _extract_host(url: str) -> str:
    try:
        return (urlparse(url).hostname or "").lower()
    except Exception:
        return ""


def _check_link_mismatch(display_text: str | None, actual_url: str) -> bool:
    if not display_text:
        return False
    text = re.sub(r"<[^>]+>", "", display_text).strip()
    # If display text itself looks like a URL or domain, compare hostnames
    url_in_text = re.search(r"(?:https?://)?([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})", text)
    if not url_in_text:
        return False
    claimed_host = url_in_text.group(1).lower().lstrip("www.")
    actual_host = _extract_host(actual_url).lstrip("www.")
    if not claimed_host or not actual_host:
        return False
    return claimed_host != actual_host and not actual_host.endswith("." + claimed_host)


def analyze_email(email_text: str) -> dict[str, Any]:
    """Analyze raw email text/headers for phishing indicators and scan embedded URLs."""
    text = email_text.strip()
    if not text:
        raise ValueError("Email text cannot be empty.")

    signals: list[dict[str, str]] = []
    highlighted_phrases: list[dict[str, str]] = []
    seen_phrases: set[str] = set()
    score = 0

    def add_phrase(phrase: str, category: str, severity: str, explanation: str) -> None:
        key = phrase.lower().strip()
        if key and key not in seen_phrases:
            seen_phrases.add(key)
            highlighted_phrases.append({
                "phrase": phrase.strip(),
                "category": category,
                "severity": severity,
                "explanation": explanation,
            })

    # 1. Urgency / Threats
    urgency_hits = 0
    for pat in URGENCY_PATTERNS:
        for m in re.finditer(pat, text, re.IGNORECASE):
            urgency_hits += 1
            add_phrase(
                m.group(0),
                "Urgency / Threat",
                "high",
                "Creates artificial time pressure or fear of account loss to rush the victim.",
            )
    if urgency_hits > 0:
        score += min(28, 14 + (urgency_hits - 1) * 7)
        signals.append({
            "feature": "urgent_language",
            "label": f"Urgent or Threatening Language ({urgency_hits})",
            "severity": "high",
            "explanation": "Uses high-pressure wording (e.g., suspension threats or tight deadlines) typical of phishing lures.",
        })

    # 2. Generic Greetings
    greeting_hits = 0
    for pat in GENERIC_GREETING_PATTERNS:
        for m in re.finditer(pat, text, re.IGNORECASE):
            greeting_hits += 1
            add_phrase(
                m.group(0),
                "Generic Greeting",
                "medium",
                "Mass phishing campaigns often use generic greetings instead of your real name.",
            )
    if greeting_hits > 0:
        score += 10
        signals.append({
            "feature": "generic_greeting",
            "label": "Generic Greeting Detected",
            "severity": "medium",
            "explanation": "Addresses the recipient generically rather than by name, common in bulk phishing.",
        })

    # 3. Credential / Payment Requests
    cred_hits = 0
    for pat in CREDENTIAL_PAYMENT_PATTERNS:
        for m in re.finditer(pat, text, re.IGNORECASE):
            cred_hits += 1
            add_phrase(
                m.group(0),
                "Credential / Payment Request",
                "high",
                "Directly solicits sensitive credentials, identity details, or payment.",
            )
    if cred_hits > 0:
        score += min(30, 16 + (cred_hits - 1) * 7)
        signals.append({
            "feature": "credential_request",
            "label": f"Credential or Payment Request ({cred_hits})",
            "severity": "high",
            "explanation": "Asks the recipient to verify passwords, payment methods, or sensitive personal data.",
        })

    # 4. Sender / Reply-To Domain Mismatch
    from_match = FROM_HEADER_RE.search(text)
    reply_match = REPLY_TO_HEADER_RE.search(text)
    sender_domain = _extract_domain_from_email(from_match.group(1)) if from_match else None
    reply_to_domain = _extract_domain_from_email(reply_match.group(1)) if reply_match else None

    if sender_domain and reply_to_domain and sender_domain != reply_to_domain:
        score += 22
        signals.append({
            "feature": "sender_reply_mismatch",
            "label": "Sender / Reply-To Domain Mismatch",
            "severity": "high",
            "explanation": f"From domain ({sender_domain}) differs from Reply-To domain ({reply_to_domain}), a classic spoofing indicator.",
        })

    # 5. Suspicious Attachments Mentioned
    attachment_matches = ATTACHMENT_PATTERN.findall(text)
    if attachment_matches:
        unique_attachments = list(dict.fromkeys(attachment_matches))
        has_high_risk_ext = any(
            any(att.lower().endswith(ext) for ext in HIGH_RISK_EXTS)
            for att in unique_attachments
        )
        score += 22 if has_high_risk_ext else 12
        for att in unique_attachments[:5]:
            add_phrase(
                att,
                "Suspicious Attachment",
                "high" if has_high_risk_ext else "medium",
                "Mentions a file type commonly used to deliver malware or HTML credential forms.",
            )
        signals.append({
            "feature": "suspicious_attachment",
            "label": f"Suspicious Attachment Reference ({len(unique_attachments)})",
            "severity": "high" if has_high_risk_ext else "medium",
            "explanation": f"References potentially risky attachment(s): {', '.join(unique_attachments[:3])}.",
        })

    # 6. Extract & Scan Links
    discovered_links: list[tuple[str, str | None]] = []
    seen_urls: set[str] = set()

    for href, anchor in HTML_LINK_RE.findall(text):
        clean_url = href.strip()
        clean_anchor = re.sub(r"<[^>]+>", "", anchor).strip()
        if clean_url.lower().startswith(("http://", "https://")) and clean_url not in seen_urls:
            seen_urls.add(clean_url)
            discovered_links.append((clean_url, clean_anchor))

    for anchor, href in MD_LINK_RE.findall(text):
        clean_url = href.strip()
        if clean_url not in seen_urls:
            seen_urls.add(clean_url)
            discovered_links.append((clean_url, anchor.strip()))

    # Strip HTML/Markdown link blocks before scanning for bare plain-text URLs
    # so anchor display text (e.g. "https://paypal.com") is not treated as a second destination.
    text_without_anchors = HTML_LINK_RE.sub(" ", text)
    text_without_anchors = MD_LINK_RE.sub(" ", text_without_anchors)

    for m in PLAIN_URL_RE.findall(text_without_anchors):
        clean_url = m.rstrip(".,;:!?")
        if clean_url not in seen_urls:
            seen_urls.add(clean_url)
            discovered_links.append((clean_url, None))

    extracted_links: list[dict[str, Any]] = []
    max_link_score = 0
    mismatch_count = 0

    for url, display_text in discovered_links[:25]:
        mismatch = _check_link_mismatch(display_text, url)
        if mismatch:
            mismatch_count += 1
        try:
            parsed = extract_url_features(url)
            pred = model_service.predict_url(parsed)
            link_score = pred["risk_score"]
            if mismatch:
                link_score = max(link_score, 80)
                link_verdict = "Phishing"
            else:
                link_verdict = pred["verdict"]

            top_reason = (
                "Display text domain does not match the actual destination URL."
                if mismatch
                else (
                    parsed.signals[0]["explanation"]
                    if parsed.signals
                    else "No major static URL red flags detected."
                )
            )
            max_link_score = max(max_link_score, link_score)
            extracted_links.append({
                "url": url,
                "display_text": display_text,
                "mismatch": mismatch,
                "verdict": link_verdict,
                "risk_score": link_score,
                "top_reason": top_reason,
            })
        except ValueError:
            continue

    if mismatch_count > 0:
        score += 25
        signals.append({
            "feature": "link_text_mismatch",
            "label": f"Deceptive Link Text Mismatch ({mismatch_count})",
            "severity": "high",
            "explanation": "One or more links display a trusted domain while actually pointing to a different host.",
        })

    if extracted_links:
        # Blend link risk into overall email score
        score = max(score, int(round(max_link_score * 0.85)))
        if max_link_score >= 70:
            score = min(100, score + 15)

    risk_score = max(0, min(100, score))
    if risk_score >= 70:
        verdict = "Phishing"
    elif risk_score >= 35:
        verdict = "Suspicious"
    else:
        verdict = "Safe"

    if verdict == "Phishing":
        summary = "High-confidence phishing indicators detected across email wording, links, or headers."
    elif verdict == "Suspicious":
        summary = "Some suspicious patterns found; verify the sender out-of-band before clicking links."
    else:
        summary = "No strong phishing heuristics or malicious link patterns detected."

    confidence = round(min(98.0, 55.0 + abs(risk_score - 50) * 0.85), 1)

    return {
        "verdict": verdict,
        "risk_score": risk_score,
        "confidence": confidence,
        "summary": summary,
        "signals": signals,
        "highlighted_phrases": highlighted_phrases,
        "extracted_links": extracted_links,
        "sender_domain": sender_domain,
        "reply_to_domain": reply_to_domain,
    }
