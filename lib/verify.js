// Stellar Tx QA — payment proof verification logic.
// Pure functions (testable offline) + Horizon fetch helpers.
export const NETWORKS = {
  testnet: { horizon: "https://horizon-testnet.stellar.org", explorer: "https://stellar.expert/explorer/testnet/tx/" },
  public: { horizon: "https://horizon.stellar.org", explorer: "https://stellar.expert/explorer/public/tx/" },
};

export function assetLabel(op) {
  if (!op || op.asset_type === "native") return "XLM";
  return `${op.asset_code}:${op.asset_issuer}`;
}

function normAmount(a) {
  const n = Number(a);
  return Number.isFinite(n) ? n : NaN;
}

function check(name, expected, actual, pass) {
  return { name, expected: expected ?? "(any)", actual: actual ?? "(none)", status: expected == null || expected === "" ? "SKIP" : pass ? "PASS" : "FAIL" };
}

/**
 * Build a QA report from Horizon transaction + operations payloads.
 * expectations: { amount, asset, destination, source, memo } — all optional.
 */
export function buildReport({ tx, operations, network = "testnet", expectations = {} }) {
  const payments = (operations || []).filter((o) => ["payment", "path_payment_strict_receive", "path_payment_strict_send", "create_account"].includes(o.type));
  const pay = bestPayment(operations, expectations);
  const actual = pay
    ? {
        amount: pay.amount ?? pay.starting_balance ?? null,
        asset: pay.type === "create_account" ? "XLM" : assetLabel(pay),
        destination: pay.to ?? pay.account ?? null,
        source: pay.from ?? pay.funder ?? pay.source_account ?? null,
      }
    : { amount: null, asset: null, destination: null, source: null };
  const memo = tx?.memo ?? null;

  const checks = [
    check("Transaction successful on-chain", "true", String(tx?.successful ?? false), tx?.successful === true),
    check("Payment operation present", ">=1", String(payments.length), payments.length >= 1),
    check("Amount", expectations.amount, actual.amount, Math.abs(normAmount(expectations.amount) - normAmount(actual.amount)) <= (Number(expectations.tolerance) || 0)),
    check("Asset", expectations.asset, actual.asset, (expectations.asset || "").toUpperCase() === (actual.asset || "").toUpperCase()),
    check("Destination", expectations.destination, actual.destination, expectations.destination === actual.destination),
    check("Source", expectations.source, actual.source, expectations.source === actual.source),
    check("Memo", expectations.memo, memo, expectations.memo === memo),
  ];
  const failed = checks.filter((c) => c.status === "FAIL");
  return {
    verdict: failed.length === 0 ? "PASS" : "FAIL",
    network,
    txHash: tx?.hash ?? null,
    ledger: tx?.ledger ?? null,
    createdAt: tx?.created_at ?? null,
    feeChargedStroops: tx?.fee_charged ?? null,
    explorerUrl: tx?.hash ? NETWORKS[network].explorer + tx.hash : null,
    payment: actual,
    memo,
    checks,
    summary: `${checks.filter((c) => c.status === "PASS").length} passed, ${failed.length} failed, ${checks.filter((c) => c.status === "SKIP").length} skipped`,
  };
}

export function reportToMarkdown(r) {
  const rows = r.checks.map((c) => `| ${c.name} | ${c.expected} | ${c.actual} | ${c.status} |`).join("\n");
  return `# Stellar Tx QA Report — ${r.verdict}\n\n- Network: ${r.network}\n- Tx hash: \`${r.txHash}\`\n- Ledger: ${r.ledger}\n- Created: ${r.createdAt}\n- Explorer: ${r.explorerUrl}\n- Summary: ${r.summary}\n\n| Check | Expected | Actual | Result |\n|---|---|---|---|\n${rows}\n`;
}

export async function fetchTxReport(hash, { network = "testnet", expectations = {}, fetchImpl = fetch } = {}) {
  if (!/^[0-9a-fA-F]{64}$/.test(hash || "")) throw new Error("Tx hash must be 64 hex characters");
  const base = NETWORKS[network]?.horizon;
  if (!base) throw new Error(`Unknown network: ${network}`);
  const txRes = await fetchImpl(`${base}/transactions/${hash}`);
  if (txRes.status === 404) throw new Error(`Transaction not found on ${network}`);
  if (!txRes.ok) throw new Error(`Horizon error ${txRes.status}`);
  const tx = await txRes.json();
  const opsRes = await fetchImpl(`${base}/transactions/${hash}/operations?limit=100`);
  if (!opsRes.ok) throw new Error(`Horizon operations error ${opsRes.status}`);
  const ops = await opsRes.json();
  return buildReport({ tx, operations: ops._embedded?.records ?? [], network, expectations });
}

// ---------- Innovation layer: profiles, batch, shareable proofs ----------

/** Pick the payment op that best matches expectations (multi-op txs). */
export function bestPayment(operations, expectations = {}) {
  const payments = (operations || []).filter((o) => ["payment", "path_payment_strict_receive", "path_payment_strict_send", "create_account"].includes(o.type));
  if (payments.length <= 1) return payments[0] || null;
  const score = (p) => {
    let s = 0;
    const amt = p.amount ?? p.starting_balance;
    if (expectations.amount && normAmount(expectations.amount) === normAmount(amt)) s += 3;
    if (expectations.destination && expectations.destination === (p.to ?? p.account)) s += 3;
    if (expectations.asset && expectations.asset.toUpperCase() === assetLabel(p).toUpperCase()) s += 2;
    if (expectations.source && expectations.source === (p.from ?? p.funder ?? p.source_account)) s += 2;
    return s;
  };
  return [...payments].sort((a, b) => score(b) - score(a))[0];
}

/** Expectation profile: reusable invoice template {name, network, amount, asset, destination, source, memo, tolerance}. */
export function normalizeProfile(p = {}) {
  const clean = (v) => (v == null || String(v).trim() === "" ? undefined : String(v).trim());
  return {
    name: clean(p.name) || "Untitled profile",
    network: p.network === "public" ? "public" : "testnet",
    amount: clean(p.amount), asset: clean(p.asset), destination: clean(p.destination),
    source: clean(p.source), memo: clean(p.memo),
    tolerance: Math.max(0, Number(p.tolerance) || 0),
  };
}
export function profileExpectations(p) {
  const n = normalizeProfile(p);
  return { amount: n.amount, asset: n.asset, destination: n.destination, source: n.source, memo: n.memo, tolerance: n.tolerance };
}

/** Parse batch input: CSV with header hash,amount,asset,destination,source,memo,network
 *  or plain lines "hash[,amount[,memo]]". Returns [{hash, network, expectations}]. */
export function parseBatchInput(text, defaultNetwork = "testnet") {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const splitCsv = (l) => l.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  let header = null;
  const rows = [];
  for (const line of lines) {
    const cells = splitCsv(line);
    if (!header && ["hash","tx_hash","txhash","transaction"].includes(cells[0].toLowerCase()) && cells.length > 1) { header = cells.map((c) => c.toLowerCase()); continue; }
    let row;
    if (header) {
      row = {}; header.forEach((h, i) => { row[h] = cells[i]; });
      row.hash = row.hash || row.tx_hash || row.txhash || cells[0];
    } else {
      row = { hash: cells[0], amount: cells[1], memo: cells[2] };
    }
    if (!/^[0-9a-fA-F]{64}$/.test(row.hash || "")) { rows.push({ hash: row.hash || line, invalid: true }); continue; }
    rows.push({
      hash: row.hash,
      network: row.network === "public" ? "public" : defaultNetwork,
      expectations: { amount: row.amount || undefined, asset: row.asset || undefined, destination: row.destination || undefined, source: row.source || undefined, memo: row.memo || undefined },
    });
  }
  return rows;
}

/** Verify many payments (bounded concurrency). One bad row never kills the batch. */
export async function verifyBatch(items, { concurrency = 4, fetchImpl = fetch } = {}) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++; const item = items[i];
      if (item.invalid) { results[i] = { hash: item.hash, verdict: "ERROR", error: "Invalid tx hash (need 64 hex)" }; continue; }
      try {
        const r = await fetchTxReport(item.hash, { network: item.network || "testnet", expectations: item.expectations || {}, fetchImpl });
        results[i] = { hash: item.hash, verdict: r.verdict, summary: r.summary, explorerUrl: r.explorerUrl, payment: r.payment, memo: r.memo, failedChecks: r.checks.filter((c) => c.status === "FAIL").map((c) => c.name) };
      } catch (e) { results[i] = { hash: item.hash, verdict: "ERROR", error: e.message }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, worker));
  const count = (v) => results.filter((r) => r.verdict === v).length;
  return { total: items.length, pass: count("PASS"), fail: count("FAIL"), error: count("ERROR"), results };
}

export function batchToMarkdown(b) {
  const rows = b.results.map((r) => `| \`${String(r.hash).slice(0, 12)}…\` | ${r.verdict} | ${r.summary || r.error || ""} | ${(r.failedChecks || []).join(", ")} |`).join("\n");
  return `# Stellar Tx QA — Batch Reconciliation\n\n- Total: ${b.total} · PASS: ${b.pass} · FAIL: ${b.fail} · ERROR: ${b.error}\n\n| Tx | Verdict | Summary | Failed checks |\n|---|---|---|---|\n${rows}\n`;
}

/** Shareable proof link params: anyone opening it re-runs the same checks live. */
export function proofParams({ hash, network = "testnet", expectations = {} }) {
  const p = new URLSearchParams({ hash, network });
  for (const k of ["amount", "asset", "destination", "source", "memo"]) if (expectations[k]) p.set(k, expectations[k]);
  return p.toString();
}
export function parseProofParams(search) {
  const q = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  return { hash: q.get("hash") || "", network: q.get("network") === "public" ? "public" : "testnet",
    expectations: { amount: q.get("amount") || undefined, asset: q.get("asset") || undefined, destination: q.get("destination") || undefined, source: q.get("source") || undefined, memo: q.get("memo") || undefined } };
}
