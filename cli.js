#!/usr/bin/env node
// Usage: node cli.js <tx-hash> [--network testnet|public] [--amount 12.5] [--asset XLM]
//        [--destination G...] [--source G...] [--memo invoice-001] [--md]
import { fetchTxReport, reportToMarkdown } from "./lib/verify.js";
const args = process.argv.slice(2);
const hash = args.find((a) => !a.startsWith("--") && /^[0-9a-fA-F]{64}$/.test(a));
const opt = (name) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : undefined; };
if (!hash) { console.error("Usage: node cli.js <tx-hash> [--amount N] [--asset XLM] [--destination G...] [--source G...] [--memo TEXT] [--network testnet|public] [--md]"); process.exit(2); }
try {
  const report = await fetchTxReport(hash, {
    network: opt("network") || "testnet",
    expectations: { amount: opt("amount"), asset: opt("asset"), destination: opt("destination"), source: opt("source"), memo: opt("memo") },
  });
  console.log(args.includes("--md") ? reportToMarkdown(report) : JSON.stringify(report, null, 2));
  process.exit(report.verdict === "PASS" ? 0 : 1);
} catch (e) { console.error("Error:", e.message); process.exit(2); }
