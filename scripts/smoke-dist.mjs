import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const dist = path.resolve(process.cwd(), "dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist)) throw new Error("bad path");
    try {
      if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    } catch {
      file = path.join(dist, "index.html"); // SPA fallback like Cloudflare Pages
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch (error) {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end(String(error));
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

function assert(condition, message) {
  if (!condition) throw new Error(`[smoke-dist] ${message}`);
}

try {
  const home = await fetch(`${base}/`);
  assert(home.ok, `GET / returned ${home.status}`);
  const html = await home.text();
  assert(html.includes('id="root"'), "index.html is missing #root");
  assert(!html.includes("__FUN_BUILD_ID__"), "build id placeholder was not replaced");

  const metaBuild = html.match(/<meta name="fun-build-id" content="([^"]+)"/)?.[1];
  assert(metaBuild, "index.html is missing fun-build-id meta");

  const entry = html.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1];
  assert(entry, "index.html is missing hashed entry script");
  const entryRes = await fetch(`${base}${entry}`);
  assert(entryRes.ok, `entry ${entry} returned ${entryRes.status}`);
  assert((entryRes.headers.get("content-type") || "").includes("javascript"), "entry is not JavaScript");
  const entryText = await entryRes.text();
  assert(entryText.length > 1000, "entry script is unexpectedly small");

  const versionRes = await fetch(`${base}/version.json`, { cache: "no-store" });
  assert(versionRes.ok, `/version.json returned ${versionRes.status}`);
  const version = await versionRes.json();
  assert(version.buildId === metaBuild, `version.json ${version.buildId} != meta ${metaBuild}`);

  const lucky = await fetch(`${base}/lucky-envelope`);
  assert(lucky.ok, `GET /lucky-envelope returned ${lucky.status}`);

  console.log(`[smoke-dist] OK build=${metaBuild} entry=${entry}`);
} finally {
  server.close();
}
