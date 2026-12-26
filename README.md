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

Version 3 binds page metadata to the snapshot digest. Version 2 snapshots stay in browser storage but cannot serve as the new baseline. Approve a new complete read. Comparisons collapse whitespace and trim fields without changing raw audit rows. Review the change summary and expand for prior and latest source rows. Search changed packages by NDC, name or company. Escape clears the filter. Clear any filter hiding changes before approving the full snapshot. Simulations and unsuccessful reads never approve a baseline.

[Open the browser app](https://candicewu0515.github.io/lotwatch/) · [Technical walkthrough](https://candicewu0515.github.io/lotwatch/walkthrough.mp4). The captioned walkthrough shows the local application using a public feed and separate fictional simulations.


### Reading the supply summary

The check time is UTC. Feed age uses UTC calendar dates and a seven-day cutoff. Only rows listed as Current enter the availability breakdown. Availability uses recognized labels and comma-delimited qualifiers. Unrecognized or missing values stay in Other / unknown. Expand a profile for each reported package and its date. The walkthrough is hosted on the public site. For local playback use the absolute video link above.

## Verification · December 26, 2026

Start with Simulate changes. Six distinct package keys span both fictional snapshots. Three changed. Open Example A for the closest peer and the features with the largest summed squared differences. This describes the peer comparison, not the cause of a shortage. Select Test missing alert. The simulation drops the top item after ranking. A signed frequency table over the two snapshots detects the omission and blocks the entire report before display or approval. Run Simulate changes again to recover.

The verifier shares key normalization with the ranker but independently counts row differences, checks evidence references, priority classes and tier ordering. It does not validate upstream facts, the feature design or the key definition. It is deterministic, without an external AI service.

Local Chrome, 390 × 844 viewport, December 26: both live runs read 1,608 rows dated December 25. After approval in a disposable browser context and a simulated failed run, 1,591 keys matched with zero changes. Both stale and dropped-alert simulations produced HOLD. The optional browser test requires Chrome and Playwright available to Node. With the local server running, execute `node smoke.cjs`. The application itself requires neither Playwright nor a package install.

## Review 10 · revision, December 26

Try Compare ranking methods to isolate the effect of the nearest-neighbour tie-break on three fictional edits. Test missing alert blocks the report. Simulate changes restores the intact comparison. Download review JSON saves all changes locally, including hidden rows, only after a comparison. Files identify simulated inputs. No remote upload occurs.

The verifier recomputes peer scores with the same model and checks within-tier order. It can catch a reordered list but shares model errors. Missing keys may show same-NDC, same-supplier additions as possible relabels. They remain distinct. A provisional local rule locks approval if at least ten prior keys and at least one quarter disappear together. Inspect sources and retry. Persistent large legitimate changes require separate review. This threshold has no field validation.

Use Find a Current profile to narrow the first read. Expand a match for all its Current rows. Unknown availability descriptions stay separate. Row dates accept US month/day/year or ISO dates. A new upstream format may pause the report. Codex implemented and tested these revisions.

## Filtered review and evidence checks · revision B

Use the changed-package search to narrow the list. Clear the filter to restore full-baseline approval if any package is hidden. Approval does not prove that every row was read. The separate Current profile lookup only navigates profile details.

A JSON download includes every change, the hidden count, a summary and per-row references to the original page URL, global row and within-page row (both one-based). Live URLs can change. Simulations label fictional evidence and fingerprint both inputs. Identical tracked records straddling a page boundary produce a warning. Both records remain counted. Other pagination shifts can still escape detection.

Optional test: with Chrome and Playwright installed run node review.cjs from this directory. Its isolated test browser intercepts the feed locally and uses 1,003 synthetic rows. It does not contact FDA or modify a personal browser profile.
