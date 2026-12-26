# Lotwatch · Public supply review desk

**Authorship** — Candice commissioned this contest project and authorized its development and submission. OpenAI Codex chose the implementation, designed the workflow, wrote all code and documentation, ran automated checks and prepared the walkthrough. No human programming, clinical review, user study or FDA endorsement is claimed.

## Run locally

With Python 3.10+ in this directory run `python3 serve.py` then open http://127.0.0.1:8765/ in a modern browser. No dependencies, API keys or accounts. This server binds only to loopback. Do not open the HTML as a file. Optional deterministic tests use Node 20+ with `node --test test.mjs`.

1. Choose **Check openFDA**. A fresh browser has no baseline. Check the source date, expand the audit trail, inspect a profile, then choose **Approve as local baseline**. Reload and check again. Identical data should produce zero changes.
2. Choose **Simulate changes**. Three fictional changes exercise the same validator and ranker. Expand Example A to compare availability. Example B disappearing requires verification. Example C changes to limited availability.
3. Choose **Test stale feed**. Look for HOLD and an empty briefing. Both simulations leave storage untouched. Check openFDA again to return to live mode.

## Architecture

Browser controls → fixed GET adapter → page and row validation → grouped snapshot comparison → nearest-neighbour ranking → evidence and approval. On 127.0.0.1 the Python adapter fetches only the public FDA endpoint. Static HTTPS hosting uses direct browser requests subject to CORS. Use the local server if network policy blocks direct requests. Failure never silently switches to fixtures.

The browser keeps one reviewed snapshot in localStorage. SHA-256 fingerprints support content comparison, not source authentication. The application stops for stale or future feed metadata (project threshold 7 days UTC), malformed required fields, inconsistent totals, repeated full pages, timeouts, rate limits or an older feed. For HTTP 502, 503, 504 or a browser timeout, the affected page gets one retry after 800 ms. Other errors including HTTP 429 stop the run. Retry manually after recovery. Public pagination is not transactional. Partial overlaps can escape detection. Source links reference the current page, which may change. No messaging, purchasing or remote writes.

A key combines generic name, package NDC, company and presentation. Compare multisets over the nine selected fields in engine.mjs, keeping duplicates. Renames can split a change. Current listings may contain available packages. An increase in Current rows marked unavailable takes priority, then missing keys, then other edits. Within each tier rank by mean Euclidean distance to up to three nearest Current names. Features are row fractions starting with unavailable, limited and available, reciprocal supplier count and reciprocal square root of row count. No profile means zero tie-break score. Quadratic peer search is capped at 600 names, ingestion at 25,000 rows. This unsupervised model measures unusual patterns. It has no demonstrated predictive accuracy or clinical purpose.

## Credits

[US FDA openFDA Drug Shortages](https://open.fda.gov/apis/drug/drugshortages/) · [API](https://api.fda.gov/drug/shortages.json?limit=1000) · [terms](https://open.fda.gov/terms/) · [license and exceptions](https://open.fda.gov/license/). Verify inventory findings independently. No medical advice. Runtime uses browser Web APIs and Python standard library. Tests use Node built-ins. Development and walkthrough tools include OpenAI Codex, Playwright, Chromium via @sparticuz/chromium, Pillow, DejaVu fonts and FFmpeg. No external model service.

## Review update

Version 3 binds page metadata to the snapshot digest. Version 2 snapshots stay in browser storage but cannot serve as the new baseline. Approve a new complete read. Comparisons collapse whitespace and trim fields without changing raw audit rows. Review the change summary and expand for prior and latest source rows. Search changed packages by NDC, name or company. Escape clears the filter. Approval always covers the full snapshot, including hidden rows. Simulations and unsuccessful reads never approve a baseline.

[Open the browser app](https://candicewu0515.github.io/lotwatch/) · [56-second technical walkthrough](https://candicewu0515.github.io/lotwatch/walkthrough.mp4). The captioned screenshots show an earlier working build before filters and retries were added.


### Reading the supply summary

The check time is UTC. Feed age uses UTC calendar dates and a seven-day cutoff. Only rows listed as Current enter the availability breakdown. Availability is grouped by the prefixes Available, Limited and Unavailable. Unrecognized or missing values stay in Other / unknown. Expand a profile for each reported package and its date. The walkthrough is hosted on the public site. For local playback use the absolute video link above.
