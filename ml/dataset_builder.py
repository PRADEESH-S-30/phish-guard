"""
Dataset builder for PhishGuard.

Attempts to fetch public phishing URLs from OpenPhish (no login required).
If offline or unavailable, falls back to a reproducible, clearly labeled
synthetic + curated dataset covering realistic safe and phishing URL patterns.
"""

from __future__ import annotations

import csv
import random
import urllib.request
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATASET_PATH = DATA_DIR / "urls_dataset.csv"

SAFE_DOMAINS = [
    "google.com", "github.com", "microsoft.com", "apple.com", "amazon.com",
    "wikipedia.org", "stackoverflow.com", "python.org", "mozilla.org",
    "cloudflare.com", "nytimes.com", "bbc.co.uk", "linkedin.com", "reddit.com",
    "youtube.com", "paypal.com", "chase.com", "bankofamerica.com", "stripe.com",
    "dropbox.com", "zoom.us", "slack.com", "notion.so", "vercel.com",
    "netlify.com", "heroku.com", "npmjs.com", "pypi.org", "docker.com",
    "kubernetes.io", "ubuntu.com", "debian.org", "archlinux.org", "nasa.gov",
    "nih.gov", "mit.edu", "stanford.edu", "harvard.edu", "coursera.org",
    "khanacademy.org", "medium.com", "dev.to", "gitlab.com", "bitbucket.org",
    "atlassian.com", "shopify.com", "salesforce.com", "oracle.com", "ibm.com",
]

SAFE_PATHS = [
    "", "/", "/about", "/docs", "/blog", "/pricing", "/contact", "/products",
    "/help/getting-started", "/en/documentation/overview", "/search?q=security",
    "/wiki/Phishing", "/questions/12345/how-to-parse-urls", "/questions/987654",
    "/issues/4021", "/pull/1842", "/2025/04/release-notes", "/posts/2026/03/update",
    "/user/profile", "/projects/web-app", "/api/v2/status", "/terms", "/privacy",
    "/news/technology/ai-safety", "/learn/python/basics", "/account/settings",
]

SAFE_SUBDOMAINS = ["", "www.", "docs.", "blog.", "support.", "en.", "developer.", "status.", "learn."]

PHISH_BRANDS = [
    "paypal", "microsoft", "apple", "amazon", "google", "netflix", "chase",
    "bankofamerica", "wellsfargo", "dhl", "fedex", "usps", "instagram", "facebook",
    "dropbox", "linkedin", "coinbase", "binance", "office365", "icloud",
]

PHISH_LOOKALIKES = [
    "paypa1", "micr0soft", "app1e", "arnazon", "g00gle", "netf1ix", "ch4se",
    "wellsfarg0", "instagrarn", "faceb00k", "off1ce365", "ic1oud", "c0inbase",
]

PHISH_TLDS = ["tk", "ml", "ga", "cf", "xyz", "top", "click", "loan", "work", "buzz", "icu", "com", "net", "info"]
PHISH_WORDS = ["login", "verify", "secure", "account", "update", "confirm", "signin", "billing", "unlock", "suspend", "auth", "wallet"]
SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "ow.ly"]


def _fetch_openphish(limit: int = 200, timeout: float = 5.0) -> list[str]:
    """Fetch public phishing URLs from OpenPhish feed without visiting any target."""
    try:
        req = urllib.request.Request(
            "https://openphish.com/feed.txt",
            headers={"User-Agent": "PhishGuard-DatasetBuilder/1.0"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            text = resp.read().decode("utf-8", errors="ignore")
        urls = [line.strip() for line in text.splitlines() if line.strip().startswith(("http://", "https://"))]
        return urls[:limit]
    except Exception:
        return []


def _generate_synthetic_safe(rng: random.Random, count: int) -> list[tuple[str, int, str]]:
    rows: list[tuple[str, int, str]] = []
    for _ in range(count):
        domain = rng.choice(SAFE_DOMAINS)
        sub = rng.choice(SAFE_SUBDOMAINS)
        scheme = "https" if rng.random() < 0.92 else "http"
        path = rng.choice(SAFE_PATHS)
        if rng.random() < 0.15:
            path += f"?id={rng.randint(100, 9999)}&ref=nav"
        url = f"{scheme}://{sub}{domain}{path}"
        rows.append((url, 0, "curated_synthetic"))
    return rows


def _generate_synthetic_phishing(rng: random.Random, count: int) -> list[tuple[str, int, str]]:
    rows: list[tuple[str, int, str]] = []
    for i in range(count):
        pattern = i % 7
        scheme = "http" if rng.random() < 0.65 else "https"
        w1, w2 = rng.sample(PHISH_WORDS, 2)
        brand = rng.choice(PHISH_BRANDS)
        tld = rng.choice(PHISH_TLDS)

        if pattern == 0:
            # Deep subdomain spoofing
            url = f"{scheme}://{brand}.{w1}.{w2}-center.{rng.choice(['portal', 'service', 'check', 'auth'])}.{tld}/{w1}/session.php?id={rng.randint(10000,99999)}"
        elif pattern == 1:
            # Hyphenated brand-action domain
            url = f"{scheme}://{brand}-{w1}-{w2}.{tld}/{w1}/{brand}/index.html?token={rng.randint(100000, 999999)}"
        elif pattern == 2:
            # Raw IP address URL
            ip = f"{rng.randint(11, 220)}.{rng.randint(0, 255)}.{rng.randint(0, 255)}.{rng.randint(1, 254)}"
            url = f"http://{ip}/{brand}/{w1}.php?user=verify&redirect=1"
        elif pattern == 3:
            # Lookalike / typosquatting or punycode
            if rng.random() < 0.4:
                url = f"{scheme}://xn--{brand[:4]}a-9qa.{tld}/{w1}/{w2}"
            else:
                look = rng.choice(PHISH_LOOKALIKES)
                url = f"{scheme}://{look}-{w1}.{tld}/auth/{w2}?next=dashboard"
        elif pattern == 4:
            # '@' obfuscation trick
            url = f"{scheme}://{brand}.com@{rng.randint(100, 999)}-{w1}.{tld}/{w2}/login"
        elif pattern == 5:
            # URL shortener with suspicious query or raw path
            short = rng.choice(SHORTENERS)
            slug = "".join(rng.choices("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", k=7))
            url = f"https://{short}/{slug}?{w1}=1"
        else:
            # Very long obfuscated URL with digits and special chars
            rand_str = "".join(rng.choices("abcdef0123456789", k=24))
            url = f"{scheme}://{w1}-{brand}-support.{tld}/webscr/{w2}/cmd=_login&dispatch={rand_str}&session={rng.randint(1000000,9999999)}"

        rows.append((url, 1, "curated_synthetic"))
    return rows


def build_dataset(output_path: Path = DATASET_PATH, seed: int = 42, include_public_feed: bool = True) -> Path:
    """
    Build and save a balanced, deduplicated CSV dataset of safe (0) and phishing (1) URLs.
    """
    rng = random.Random(seed)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    phish_rows: list[tuple[str, int, str]] = []
    if include_public_feed:
        public_phish = _fetch_openphish(limit=200)
        for u in public_phish:
            phish_rows.append((u, 1, "openphish_public"))

    needed_synthetic_phish = max(400, 600 - len(phish_rows))
    phish_rows.extend(_generate_synthetic_phishing(rng, needed_synthetic_phish))

    safe_rows = _generate_synthetic_safe(rng, len(phish_rows) + 150)

    # Deduplicate by URL
    seen: set[str] = set()
    combined: list[tuple[str, int, str]] = []
    for url, label, source in phish_rows + safe_rows:
        if url not in seen:
            seen.add(url)
            combined.append((url, label, source))

    rng.shuffle(combined)

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["url", "label", "source"])
        writer.writerows(combined)

    return output_path


if __name__ == "__main__":
    path = build_dataset()
    print(f"Dataset written to {path}")
