import { chromium } from "playwright-core";
import { writeFile, mkdir } from "node:fs/promises";
const dir = process.env.TRIPMATE_UX_OUTPUT || ".local/refine/experience";
await mkdir(dir, { recursive: true });
const b = await chromium.launch({ channel: "msedge" });
const rows = [],
  pairs = process.argv.includes("--pairs");
let shared;
for (let i = 0; i < 10; i++) {
  const p =
    pairs && i % 2
      ? shared
      : await b.newPage({ viewport: { width: 390, height: 844 } });
  const row = { i, at: new Date().toISOString(), errors: [] };
  rows.push(row);
  p.on("pageerror", (e) => row.errors.push(e.name));
  p.on("response", (r) => {
    if (r.status() >= 400)
      row.errors.push([new URL(r.url()).pathname, r.status()]);
  });
  const start = Date.now();
  try {
    const res = await p.goto("https://heytripmate.me/community", {
      waitUntil: "commit",
      timeout: 18000,
    });
    row.status = res.status();
    row.head = Date.now() - start;
    await p
      .locator("[data-component=social-post],.tm-feed .tm-empty")
      .first()
      .waitFor({ timeout: 12000 });
    row.feed = Date.now() - start;
    row.type = (await p.locator("[data-component=social-post]").count())
      ? "posts"
      : "empty";
    row.calls = await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((e) => e.name.includes("/v1/"))
        .map((e) => [
          new URL(e.name).pathname,
          Math.round(e.startTime),
          Math.round(e.duration),
        ]),
    );
  } catch (e) {
    row.reason = e.name;
    row.labels = await p
      .locator("h1,h2")
      .allTextContents()
      .catch(() => []);
  }
  row.paint = await p
    .evaluate(() =>
      performance
        .getEntriesByType("paint")
        .map((x) => [x.name, Math.round(x.startTime)]),
    )
    .catch(() => []);
  const h = Date.now();
  try {
    const r = await p.request.get("https://api.heytripmate.me/api/health", {
      timeout: 12000,
    });
    row.api = r.status();
    row.ms = Date.now() - h;
    row.release = (await r.json()).release;
  } catch (e) {
    row.api = e.name;
  }
  if (pairs && i % 2 === 0) shared = p;
  else await p.close();
  await writeFile(
    dir + (pairs ? "/pairs.json" : "/public.json"),
    JSON.stringify(rows, null, 2),
  );
}
await b.close();
