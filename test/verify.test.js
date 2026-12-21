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

import { parseBatchInput, verifyBatch, batchToMarkdown, normalizeProfile, profileExpectations, proofParams, parseProofParams, bestPayment } from "../lib/verify.js";

test("batch parse: lines, CSV header, invalid hash kept as error row", () => {
  const items = parseBatchInput(`${"a".repeat(64)},12.5,invoice-001\nnot-a-hash,1,x`);
  assert.equal(items.length, 2); assert.equal(items[0].expectations.amount, "12.5"); assert.equal(items[1].invalid, true);
  const csv = parseBatchInput(`hash,amount,asset,destination,source,memo,network\n${"b".repeat(64)},5,XLM,GDEST,GSRC,rent,public`);
  assert.equal(csv[0].network, "public"); assert.equal(csv[0].expectations.destination, "GDEST");
});
test("batch verify: pass/fail/error counted, one bad row does not kill batch", async () => {
  const fetchImpl = async (url) => url.includes("c".repeat(64))
    ? { status: 404, ok: false }
    : { status: 200, ok: true, json: async () => url.includes("operations") ? { _embedded: { records: ops } } : tx };
  const items = parseBatchInput(`${"a".repeat(64)},12.5,invoice-001\n${"a".repeat(64)},99,invoice-001\n${"c".repeat(64)},1,x\nbad,1,x`);
  const b = await verifyBatch(items, { fetchImpl });
  assert.deepEqual([b.total, b.pass, b.fail, b.error], [4, 1, 1, 2]);
  assert.match(batchToMarkdown(b), /Batch Reconciliation/);
});
test("profile normalize + expectations + tolerance", () => {
  const p = normalizeProfile({ name: " Rent ", network: "public", amount: " 50 ", tolerance: "0.5" });
  assert.equal(p.name, "Rent"); assert.equal(p.network, "public"); assert.equal(p.tolerance, 0.5);
  const r = buildReport({ tx, operations: ops, expectations: { ...profileExpectations({ amount: "12.9", tolerance: 0.5 }) } });
  assert.equal(r.checks.find((c) => c.name === "Amount").status, "PASS");
  const r2 = buildReport({ tx, operations: ops, expectations: { amount: "12.9" } });
  assert.equal(r2.checks.find((c) => c.name === "Amount").status, "FAIL");
});
test("shareable proof params round-trip", () => {
  const s = proofParams({ hash: "a".repeat(64), network: "public", expectations: { amount: "12.5", memo: "invoice-001" } });
  const back = parseProofParams("?" + s);
  assert.equal(back.hash, "a".repeat(64)); assert.equal(back.network, "public");
  assert.equal(back.expectations.amount, "12.5"); assert.equal(back.expectations.memo, "invoice-001");
});
test("multi-op tx: best matching payment is verified, not just the first", () => {
  const multi = [
    { type: "payment", amount: "1", asset_type: "native", from: "GX", to: "GY" },
    { type: "payment", amount: "12.5", asset_type: "native", from: "GSRC", to: "GDEST" },
  ];
  assert.equal(bestPayment(multi, { amount: "12.5", destination: "GDEST" }).to, "GDEST");
  const r = buildReport({ tx, operations: multi, expectations: { amount: "12.5", destination: "GDEST" } });
  assert.equal(r.verdict, "PASS");
});
