// Serves dist/ locally with the same headers Cloudflare will apply, so a CSP
// mistake shows up here rather than in production.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const port = Number(process.env.PORT) || 4173;
// Private to this computer by default; a container must set HOST=0.0.0.0 to be reachable.
const host = process.env.HOST || "127.0.0.1";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const rules = [];
for (const line of (await readFile(path.join(dist, "_headers"), "utf8")).split(/\r?\n/)) {
  if (!line.trim() || line.trim().startsWith("#")) continue;
  if (!/^\s/.test(line)) {
    rules.push({ prefix: line.trim().replace(/\*$/, ""), headers: [] });
  } else {
    const at = line.indexOf(":");
    rules.at(-1).headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
  }
}

createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const file = path.join(dist, url === "/" ? "index.html" : url);
    if (!file.startsWith(dist + path.sep) || file.endsWith("_headers")) throw new Error("not served");
    let body = await readFile(file);
    const type = types[path.extname(file)] ?? "application/octet-stream";
    for (const rule of rules) {
      if (url.startsWith(rule.prefix)) for (const [k, v] of rule.headers) res.setHeader(k, v);
    }
    res.setHeader("Content-Type", type);
    if (type.startsWith("text/") && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
      body = gzipSync(body);
      res.setHeader("Content-Encoding", "gzip");
    }
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
}).listen(port, host, () => console.log(`Serving dist at http://localhost:${port}`));
