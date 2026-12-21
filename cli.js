#!/usr/bin/env node
// Usage: node cli.js <tx-hash> [--network testnet|public] [--amount 12.5] [--asset XLM]
//        [--destination G...] [--source G...] [--memo invoice-001] [--tolerance 0.01] [--md]
//        node cli.js --batch payments.csv [--md]     (CSV: hash,amount,asset,destination,source,memo,network)
//        node cli.js <tx-hash> --profile profile.json (expectation profile)
import { readFile } from "node:fs/promises";
import { fetchTxReport, reportToMarkdown, parseBatchInput, verifyBatch, batchToMarkdown, profileExpectations } from "./lib/verify.js";
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : undefined; };
try {
  if (opt("batch")) {
    const items = parseBatchInput(await readFile(opt("batch"), "utf8"), opt("network") || "testnet");
    const batch = await verifyBatch(items);
    console.log(args.includes("--md") ? batchToMarkdown(batch) : JSON.stringify(batch, null, 2));
    process.exit(batch.fail + batch.error === 0 ? 0 : 1);
  }
  const hash = args.find((a) => !a.startsWith("--") && /^[0-9a-fA-F]{64}$/.test(a));
  if (!hash) { console.error("Usage: node cli.js <tx-hash> [--amount N] [--asset XLM] [--destination G...] [--source G...] [--memo TEXT] [--profile p.json] [--network testnet|public] [--md]\n       node cli.js --batch payments.csv [--md]"); process.exit(2); }
  let expectations = { amount: opt("amount"), asset: opt("asset"), destination: opt("destination"), source: opt("source"), memo: opt("memo"), tolerance: Number(opt("tolerance")) || 0 };
  let network = opt("network") || "testnet";
  if (opt("profile")) {
    const profile = JSON.parse(await readFile(opt("profile"), "utf8"));
    expectations = { ...profileExpectations(profile), ...Object.fromEntries(Object.entries(expectations).filter(([, v]) => v !== undefined && v !== 0)) };
    network = opt("network") || profile.network || network;
  }
  const report = await fetchTxReport(hash, { network, expectations });
  console.log(args.includes("--md") ? reportToMarkdown(report) : JSON.stringify(report, null, 2));
  process.exit(report.verdict === "PASS" ? 0 : 1);
} catch (e) { console.error("Error:", e.message); process.exit(2); }
