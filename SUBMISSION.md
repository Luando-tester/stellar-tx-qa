# DoraHacks submission — field by field (Stellar Hacks: Full Orbit)
Deadline 30/12/2026 03:00 VN · target submit 28/12 · NOT submitted yet (needs Luân DoraHacks login)

## Project name
Stellar Tx QA — Payment Proof Checker

## Tagline / one-liner
Paste a Stellar tx hash, get a QA-style PASS/FAIL payment proof report verified against Horizon.

## Description
Merchants, freelancers and support teams paid in XLM/USDC constantly hear "I sent it, check again" — and explorers only show raw data. Stellar Tx QA treats payment reconciliation as a test case: enter a transaction hash plus what the payment should have been (amount, asset, destination, source, memo), and it checks expected vs actual against live Horizon on-chain data, returning a PASS/FAIL report exportable as Markdown/JSON for invoices and support tickets. Web UI + CLI (exit code = verdict, CI-friendly), zero dependencies, Node >= 18, one command to run. Beyond single checks: batch reconciliation (many invoices at once, PASS/FAIL/ERROR summary), reusable expectation profiles with amount tolerance, shareable proof links that re-run checks live for anyone, and best-match verification for multi-operation transactions. Built solo during the hackathon by a manual QA engineer.

## GitHub repo
https://github.com/Luando-tester/stellar-tx-qa

## Live demo
https://luando-tester.github.io/stellar-tx-qa/ (browser-only, calls Horizon directly; sample PASS/FAIL buttons on the page)

## On-chain evidence (testnet tx hash)
5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d
(ledger 6359592, 12.5 XLM, memo invoice-001)
Explorer: https://stellar.expert/explorer/testnet/tx/5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d

## How judges run it
git clone https://github.com/Luando-tester/stellar-tx-qa && cd stellar-tx-qa && node server.js  → http://localhost:4173
Or CLI: node cli.js 5d9e1c9632edeb82682f542c348642460bc1d4a5d1fe7e057381aa2c7409bb8d --amount 12.5 --asset XLM --memo invoice-001 --md
Tests: npm test (13/13 pass). Batch: node cli.js --batch examples-batch.csv --md. Profile: node cli.js <hash> --profile examples-profile.json. Fresh testnet payment: scripts/demo_payment.py (friendbot, free).

## Tech stack
Node.js (zero dependencies), Stellar Horizon REST API (testnet + public), stellar-sdk (Python, demo payment script only).

## Video
Optional per rules. Demo video built 21/12: video/stellar-tx-qa-demo.mp4 (77.7s, 1920x1080, screen-only, machine voice, PASS+FAIL+batch/profiles/proof links). YouTube upload pending Luân login — upload before submit 28/12 and paste link here.

## Self-score vs rubric (21/12, after innovation upgrade + public deploy)
- Working product 30: 26 — real testnet tx verified 7/7, public live URL, UI+CLI+API, batch/profile/proof links, tests 13/13.
- Innovation 25: 19 — QA expected-vs-actual + batch reconciliation + expectation profiles + shareable re-runnable proof links + multi-op best match; still a focused tool, no Soroban.
- Market fit 25: 19 — clear reconciliation pain, exportable/shareable proof, batch for month-end; no users yet.
- Code quality 20: 17 — zero-dep, pure testable core shared by browser/CLI/server, README judge steps.
- Total ≈ 81/100. Audit 27/12 before submit.
