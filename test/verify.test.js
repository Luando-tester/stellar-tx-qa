import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, reportToMarkdown, fetchTxReport, assetLabel } from "../lib/verify.js";

const tx = { hash: "a".repeat(64), successful: true, ledger: 123, created_at: "2026-12-21T00:00:00Z", fee_charged: "100", memo: "invoice-001" };
const ops = [{ type: "payment", amount: "12.5000000", asset_type: "native", from: "GSRC", to: "GDEST" }];

test("full match passes", () => {
  const r = buildReport({ tx, operations: ops, expectations: { amount: "12.5", asset: "XLM", destination: "GDEST", source: "GSRC", memo: "invoice-001" } });
  assert.equal(r.verdict, "PASS");
  assert.match(r.explorerUrl, /testnet\/tx\//);
});
test("wrong amount fails", () => {
  const r = buildReport({ tx, operations: ops, expectations: { amount: "99" } });
  assert.equal(r.verdict, "FAIL");
  assert.equal(r.checks.find((c) => c.name === "Amount").status, "FAIL");
});
test("no expectations skips optional checks but still passes on-chain checks", () => {
  const r = buildReport({ tx, operations: ops });
  assert.equal(r.verdict, "PASS");
  assert.equal(r.checks.filter((c) => c.status === "SKIP").length, 5);
});
test("failed tx and missing payment fail", () => {
  const r = buildReport({ tx: { ...tx, successful: false }, operations: [] });
  assert.equal(r.verdict, "FAIL");
});
test("issued asset label and match", () => {
  const op = { type: "payment", amount: "5", asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: "GISSUER", from: "GSRC", to: "GDEST" };
  assert.equal(assetLabel(op), "USDC:GISSUER");
  const r = buildReport({ tx, operations: [op], expectations: { asset: "usdc:gissuer" } });
  assert.equal(r.checks.find((c) => c.name === "Asset").status, "PASS");
});
test("markdown report contains verdict and hash", () => {
  const md = reportToMarkdown(buildReport({ tx, operations: ops }));
  assert.match(md, /PASS/); assert.match(md, new RegExp("a".repeat(64)));
});
test("fetchTxReport validates hash and 404", async () => {
  await assert.rejects(() => fetchTxReport("nope"), /64 hex/);
  await assert.rejects(() => fetchTxReport("b".repeat(64), { fetchImpl: async () => ({ status: 404, ok: false }) }), /not found/);
});
test("fetchTxReport builds report from Horizon payloads", async () => {
  const fetchImpl = async (url) => ({ status: 200, ok: true, json: async () => url.includes("operations") ? { _embedded: { records: ops } } : tx });
  const r = await fetchTxReport("a".repeat(64), { expectations: { amount: "12.5" }, fetchImpl });
  assert.equal(r.verdict, "PASS");
});
