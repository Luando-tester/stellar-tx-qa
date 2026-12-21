import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fetchTxReport, reportToMarkdown } from "./lib/verify.js";

const port = process.env.PORT || 4173;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/api/verify") {
      const q = Object.fromEntries(url.searchParams);
      const report = await fetchTxReport(q.hash, {
        network: q.network || "testnet",
        expectations: { amount: q.amount, asset: q.asset, destination: q.destination, source: q.source, memo: q.memo },
      });
      const fmt = q.format || "json";
      res.writeHead(200, { "content-type": fmt === "md" ? "text/markdown" : "application/json" });
      return res.end(fmt === "md" ? reportToMarkdown(report) : JSON.stringify(report, null, 2));
    }
    if (url.pathname === "/health") { res.writeHead(200, { "content-type": "application/json" }); return res.end('{"ok":true}'); }
    const html = await readFile(new URL("./public/index.html", import.meta.url));
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } catch (e) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: e.message }));
  }
});
server.listen(port, () => console.log(`Stellar Tx QA listening on http://localhost:${port}`));
