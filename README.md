# Stellar Tx QA — Payment Proof Checker

Paste a Stellar transaction hash plus what the payment *should* have been
(amount, asset, destination, source, memo). Stellar Tx QA checks it against
live Horizon on-chain data and returns a QA-style **PASS/FAIL report** you can
export as Markdown/JSON — built for merchants, freelancers and support teams
reconciling XLM/USDC payments without reading raw explorer pages.

Built for **Stellar Hacks: Full Orbit** (DoraHacks) by a manual QA engineer:
payment reconciliation, treated as a test case with expected vs actual.

## Try it live

**https://luando-tester.github.io/stellar-tx-qa/** — runs entirely in your
browser against Horizon (no backend). One-click sample PASS / sample FAIL,
expectation profiles, batch reconciliation and shareable proof links included.
Shareable proof example (auto-runs the checks):
https://luando-tester.github.io/stellar-tx-qa/?hash=5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d&network=testnet&amount=12.5&asset=XLM&memo=invoice-001

## Live on-chain evidence (testnet)

A real payment was created and verified with this tool during the hackathon:

- Tx hash: `5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d`
- Ledger: 6359592 · 12.5 XLM · memo `invoice-001`
- From `GA3WUAHF5YB5FY6CT4H22M5YBGA6D3S5V2T5XSIYRJ5GF4TRRRAA44GX`
  to `GAI72BECBP3XYOZLJUWPOZLCK7B74X4LJUFIWYP2AI7AE67YDLXKEYN7`
- Explorer: https://stellar.expert/explorer/testnet/tx/5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d
- Tool verdict with full expectations: **PASS, 7/7 checks** (wrong amount correctly returns FAIL)

## Run it (judges: one command, no dependencies)

Requires Node.js ≥ 18. No `npm install` needed — zero dependencies.

```bash
node server.js          # web UI at http://localhost:4173
npm test                # 13 unit tests (node --test)
```

Verify the evidence transaction from the CLI:

```bash
node cli.js 5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d \
  --amount 12.5 --asset XLM --memo invoice-001 \
  --destination GAI72BECBP3XYOZLJUWPOZLCK7B74X4LJUFIWYP2AI7AE67YDLXKEYN7 \
  --source GA3WUAHF5YB5FY6CT4H22M5YBGA6D3S5V2T5XSIYRJ5GF4TRRRAA44GX --md
# exit code 0 = PASS, 1 = FAIL (CI-friendly)
```

Create your own fresh testnet payment to verify (free, testnet only):

```bash
python3 -m venv .venv && .venv/bin/pip install stellar-sdk
.venv/bin/python scripts/demo_payment.py   # friendbot-funds 2 accounts, sends 12.5 XLM + memo, prints tx hash
```

## Features beyond a single check

- **Batch reconciliation** — paste many payments (`hash,amount,memo` lines or
  CSV with header) and get PASS/FAIL/ERROR counts plus a Markdown report.
  One bad row never kills the batch. CLI: `node cli.js --batch examples-batch.csv --md`
  API: `POST /api/batch` (CSV body).
- **Expectation profiles** — save reusable invoice templates (amount, asset,
  destination, source, memo, tolerance) in the UI (localStorage) or as JSON
  for the CLI: `node cli.js <hash> --profile examples-profile.json`.
- **Shareable proof links** — every verification encodes hash + expectations
  in the URL; anyone opening it re-runs the same checks live against Horizon.
- **Multi-operation transactions** — the payment op that best matches your
  expectations is verified, not just the first op.
- **Amount tolerance** — for fees/FX rounding (e.g. `--tolerance 0.01`).

## How it works

```
Browser UI / CLI ──► lib/verify.js ──► Horizon REST (testnet or public)
                        │  fetch tx + operations
                        ▼
              expected-vs-actual checks ──► PASS/FAIL report (JSON / Markdown)
```

- `lib/verify.js` — pure verification logic (offline-testable) + Horizon fetch.
  Checks: tx successful, payment op present, amount, asset (native XLM or
  `CODE:ISSUER`), destination, source, memo. Empty expectations are SKIP.
- `index.html` — browser UI (also the GitHub Pages build; calls Horizon directly).
- `server.js` — zero-dependency HTTP server: UI + `GET /api/verify` + `POST /api/batch`.
- `cli.js` — same verification for scripts/CI, exit code reflects verdict.
- `scripts/demo_payment.py` — creates/funds testnet accounts via friendbot and
  sends a real payment (secret keys stay in a gitignored local file).
- `test/verify.test.js` — 13 tests covering pass/fail/skip, issued assets,
  Markdown export, hash validation, Horizon 404, batch, profiles, proof
  links and multi-op matching.

## Market fit

Anyone paid in XLM/USDC on Stellar — freelancers, small merchants, support
desks — eventually gets "I sent it, check again". Explorers show raw data;
Stellar Tx QA turns one hash into an auditable expected-vs-actual verdict that
can be attached to an invoice or support ticket.

## Roadmap

Webhook alerts on mismatch, scheduled re-verification,
path-payment asset-in/asset-out checks, Soroban contract-event proofs.

## License

MIT — see [LICENSE](LICENSE).
