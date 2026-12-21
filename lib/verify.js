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
  const pay = payments[0] || null;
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
    check("Amount", expectations.amount, actual.amount, normAmount(expectations.amount) === normAmount(actual.amount)),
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
