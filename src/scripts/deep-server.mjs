import { createServer } from "vite";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { usesFirebaseEmulators } from "../services/api/lib/firebase-admin.mjs";
assert(
  usesFirebaseEmulators() &&
    process.env.GCLOUD_PROJECT === "demo-tripmate-foundation",
);
await import("../services/api/stage-vercel-workers.mjs");
const origin = "https://storage.example.test";
Object.assign(process.env, {
  TRIPMATE_STORIES_ENABLED: "true",
  TRIPMATE_MEDIA_SUPABASE_URL: origin,
  TRIPMATE_MEDIA_SUPABASE_KEY: "sb_secret_test_only",
  TRIPMATE_MEDIA_BUCKET: "tripmate-private",
});
const webp = await readFile(
  "apps/web/public/assets/catalog/hoi-an-evening.webp",
);
const native = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  if (new URL(String(input)).origin !== origin) return native(input, options);
  if (options?.method === "POST")
    return Response.json({ url: "/object/upload/sign/test?token=synthetic" });
  if (options?.method === "DELETE") return Response.json({});
  return new Response(webp, {
    headers: {
      "content-type": "image/webp",
      "content-length": String(webp.length),
    },
  });
};
await import("../services/api/server.ts");
const web = await createServer({
  root: "apps/web",
  server: { port: 4173, host: "127.0.0.1", strictPort: true },
});
await web.listen();
console.log("READY");
let rc = 0;
for (const spec of [
  "social",
  "plan",
  "ui front",
  "journey",
  "ui back",
  "auth",
  "balance",
  "ui extra",
  "finish",
  "probe",
  "live",
  "volume",
  "ui fault",
]) {
  const [script, phase = script] = spec.split(" ");
  const child = spawn(
    process.execPath,
    ["scripts/deep-" + script + ".mjs", phase],
    { stdio: "inherit", windowsHide: true },
  );
  rc = await new Promise((resolve) =>
    child.once("exit", (n) => resolve(n ?? 1)),
  );
  if (rc) break;
}
await web.close();
process.exit(rc);
