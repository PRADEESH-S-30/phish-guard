# PhishGuard — Explainable Phishing URL & Email Detector

PhishGuard is an explainable, static-analysis phishing detection web application built for SOC / security intern portfolio demos. It evaluates URLs and raw emails without ever visiting, fetching, or executing untrusted remote content, and presents a **Safe / Suspicious / Phishing** verdict, a **0–100 risk score**, and plain-English explanations.

---

## Architecture

```mermaid
flowchart LR
    U[User / Browser] -->|React + Vite UI| FE[Frontend :5173]
    FE -->|REST JSON /api/*| API[FastAPI Backend :8000]
    API --> URL[Static URL Feature Extractor]
    API --> EMAIL[Email Heuristic & Link Analyzer]
    EMAIL --> URL
    URL --> ML[Joblib ML Model + Contributions]
    URL -.->|Optional 2s timeout| WHOIS[Passive WHOIS Lookup]
    API --> DB[(SQLite: phishguard.db)]
```

---

## Features

- **Static URL Scanner**: Extracts 17 lexical and structural features (URL length, dot/hyphen count, `@` symbol, raw IP literal, subdomain depth, HTTPS check, suspicious keywords, URL shortener detection, special characters, digit ratio, path depth, punycode/lookalike detection, high-risk TLD, query length, and Shannon entropy). Never visits or fetches the target URL.
- **Optional Passive WHOIS Check**: Checks domain age with a strict 2-second timeout and graceful fallback.
- **Plain-English Explainability**: Lists every triggered signal under *"Why was this flagged?"* alongside a per-feature influence bar chart.
- **Email Phishing Analyzer**: Detects urgent/threatening language, generic greetings, credential/payment requests, `From` vs `Reply-To` domain mismatches, deceptive link display text mismatches, risky attachment references, and scans every embedded URL with the URL engine.
- **Scan History & SOC Dashboard**: Persists scans in SQLite (`data/phishguard.db`) with search, verdict/type filters, phishing-vs-safe ratio chart, and confirmation-guarded history clearing.
- **Model Lab**: Compares Logistic Regression, Random Forest, and XGBoost on accuracy, precision, recall, F1, and confusion matrices, with an explanation of why precision and recall matter more than raw accuracy in SOC triage.
- **Light/Dark Theme**: Security-console dark theme by default (`#0B1220`, `#111A2E`, `#22D3EE`) with an accessible light-mode toggle.

---

## Quick Start (One-Command Setup)

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 1. Clone & Set Up Backend + ML Model
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe ml\train.py
```

### 2. Install Frontend Dependencies
```powershell
cd frontend
npm install
cd ..
```

### 3. Run Backend & Frontend
Terminal 1 (FastAPI backend on `:8000`):
```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

Terminal 2 (Vite frontend on `:5173`):
```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Dataset & Reproducibility

- `ml/dataset_builder.py` attempts to fetch live phishing URLs from the public **OpenPhish** feed (`https://openphish.com/feed.txt`, no login required) and combines them with a curated, clearly-labeled synthetic benchmark dataset (`data/urls_dataset.csv`) representing both legitimate domains and common phishing patterns (IP literals, `@` obfuscation, punycode/typosquatting, deep subdomains, URL shorteners, and credential-lure keywords).
- `ml/train.py` uses a fixed random seed (`RANDOM_STATE = 42`), deduplicates exact URLs before splitting to prevent data leakage, and performs a stratified 80/20 train/test split.

---

## Model Comparison Results

Evaluated on a stratified 80/20 test split (`seed=42`):

| Model | Accuracy | Precision | Recall | F1 Score | Selected |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression | 97.00% | 100.00% | 93.33% | 96.55% | — |
| **Random Forest** | **98.13%** | **100.00%** | **95.83%** | **97.87%** | **Active** |
| XGBoost | 97.38% | 97.48% | 96.67% | 97.07% | — |

---

## Design Decisions & Assumptions

1. **Static-Only Analysis**: PhishGuard intentionally avoids fetching submitted URLs or rendering remote HTML so analysts never trigger tracking pixels, drive-by downloads, or SSRF from the scanner backend.
2. **Deterministic Security Guardrails**: High-confidence static red flags (raw IP host, `@` userinfo obfuscation, punycode/lookalike domains) enforce minimum risk-score floors so obvious evasion tricks are never under-scored.
3. **Model Selection Criterion**: Models are ranked by **F1-score** (tie-broken by **Recall**), because missed phishing links (False Negatives) carry high breach risk while excessive False Positives cause SOC alert fatigue.

---

## Known Limitations

- **HTTPS Phishing**: Attackers routinely use valid TLS certificates (e.g., Let's Encrypt); `is_https=1` does not guarantee safety.
- **Compromised Legitimate Domains**: Phishing hosted on hijacked WordPress sites or legitimate cloud storage/form providers (`docs.google.com`, `sites.google.com`) will have clean domain features.
- **URL Shorteners**: Static analysis can flag a shortener (`bit.ly`) as opaque, but cannot see the final destination without expanding it.
- **Homograph Attacks**: Advanced Unicode lookalikes outside basic ASCII/punycode checks may require visual/rendering inspection.

---

## Ethical Use Note

PhishGuard is intended strictly for defensive security education, SOC triage prototyping, and analyzing suspicious links/emails you are authorized to inspect. Do not use this tool to test or evade defensive filters for unauthorized campaigns.

---

## Future Improvements

- Integrate a live threat-intelligence feed cache (PhishTank / URLhaus) with local SQLite indexing.
- Add SPF/DKIM/DMARC `Authentication-Results` header parsing in the Email Analyzer.
- Compute SHAP values directly for tree models for exact Shapley local explanations.
- Package a Manifest V3 Chrome extension that queries `/api/scan-url` for the active tab.
