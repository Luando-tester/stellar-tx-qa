import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fetchTxReport, reportToMarkdown, parseBatchInput, verifyBatch, batchToMarkdown } from "./lib/verify.js";

const port = process.env.PORT || 4173;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/api/verify") {
      const q = Object.fromEntries(url.searchParams);
      const report = await fetchTxReport(q.hash, {
        network: q.network || "testnet",
        expectations: { amount: q.amount, asset: q.asset, destination: q.destination, source: q.source, memo: q.memo, tolerance: Number(q.tolerance) || 0 },
      });
      const fmt = q.format || "json";
      res.writeHead(200, { "content-type": fmt === "md" ? "text/markdown" : "application/json" });
      return res.end(fmt === "md" ? reportToMarkdown(report) : JSON.stringify(report, null, 2));
    }
    if (url.pathname === "/api/batch" && req.method === "POST") {
      let body = ""; for await (const c of req) body += c;
      const items = parseBatchInput(body, url.searchParams.get("network") || "testnet");
      const batch = await verifyBatch(items);
      const fmt = url.searchParams.get("format") || "json";
      res.writeHead(200, { "content-type": fmt === "md" ? "text/markdown" : "application/json" });
      return res.end(fmt === "md" ? batchToMarkdown(batch) : JSON.stringify(batch, null, 2));
    }
    if (url.pathname === "/health") { res.writeHead(200, { "content-type": "application/json" }); return res.end('{"ok":true}'); }
    if (url.pathname === "/lib/verify.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      return res.end(await readFile(new URL("./lib/verify.js", import.meta.url)));
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(await readFile(new URL("./index.html", import.meta.url)));
  } catch (e) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: e.message }));
  }
});
server.listen(port, () => console.log(`Stellar Tx QA listening on http://localhost:${port}`));
