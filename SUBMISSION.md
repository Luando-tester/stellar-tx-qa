# DoraHacks submission — field by field (Stellar Hacks: Full Orbit)
Deadline 30/12/2026 03:00 VN · target submit 28/12 · NOT submitted yet (needs Luân DoraHacks login)

## Project name
Stellar Tx QA — Payment Proof Checker

## Tagline / one-liner
Paste a Stellar tx hash, get a QA-style PASS/FAIL payment proof report verified against Horizon.

## Description
Merchants, freelancers and support teams paid in XLM/USDC constantly hear "I sent it, check again" — and explorers only show raw data. Stellar Tx QA treats payment reconciliation as a test case: enter a transaction hash plus what the payment should have been (amount, asset, destination, source, memo), and it checks expected vs actual against live Horizon on-chain data, returning a PASS/FAIL report exportable as Markdown/JSON for invoices and support tickets. Web UI + CLI (exit code = verdict, CI-friendly), zero dependencies, Node >= 18, one command to run. Built solo during the hackathon by a manual QA engineer.

## GitHub repo
https://github.com/Luando-tester/stellar-tx-qa

## On-chain evidence (testnet tx hash)
5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d
(ledger 6359592, 12.5 XLM, memo invoice-001)
Explorer: https://stellar.expert/explorer/testnet/tx/5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d

## How judges run it
git clone https://github.com/Luando-tester/stellar-tx-qa && cd stellar-tx-qa && node server.js  → http://localhost:4173
Or CLI: node cli.js 5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d --amount 12.5 --asset XLM --memo invoice-001 --md
Tests: npm test (8/8 pass). Fresh testnet payment: scripts/demo_payment.py (friendbot, free).

## Tech stack
Node.js (zero dependencies), Stellar Horizon REST API (testnet + public), stellar-sdk (Python, demo payment script only).

## Video
Optional per rules — add only if time permits before 28/12 (screen recording, machine voice, no facecam).

## Self-score vs rubric (21/12, pre-audit)
- Working product 30: 24 — real testnet tx verified 7/7, UI+CLI+API live locally, tests 8/8; not yet publicly deployed.
- Innovation 25: 15 — QA expected-vs-actual framing is distinct vs generic explorers/wallets, but scope is small.
- Market fit 25: 18 — clear reconciliation pain, exportable proof; no users yet.
- Code quality 20: 16 — zero-dep, pure testable core, README judge steps; small codebase.
- Total ≈ 73/100. Weakest: Innovation. Audit 27/12 before submit.
