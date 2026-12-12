import { A, call, op, read, save, trace, end } from "./deep-common.mjs";
import { editDigest } from "../services/api/worker-source/plan-b06.mjs";
import {
  getFirebaseAdmin,
  usesFirebaseEmulators,
} from "../services/api/lib/firebase-admin.mjs";
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
assert(
  usesFirebaseEmulators() &&
    process.env.GCLOUD_PROJECT === "demo-tripmate-foundation",
);
const { db } = getFirebaseAdmin(),
  tripId = op(),
  operationId = op(),
  uid = A[1].uid;
const changes = [
  {
    type: "add-day",
    id: tripId + ":d:" + op() + "abcd",
    label: "Ngày thứ hai",
  },
];
await db.doc("tripMeta/" + tripId).create({
  ownerId: uid,
  state: "OPEN",
  title: "Hội An",
  destinationId: "hoi-an",
  destinationName: "Hội An",
  zone: "Asia/Ho_Chi_Minh",
  startDay: null,
  origin: null,
  revision: 1,
  planRevision: 1,
});
await db.doc("tripPlans/" + tripId).create({
  schema: 2,
  tripId,
  revision: 1,
  days: [{ id: "initial", label: "Ngày đầu", stops: [] }],
  unscheduled: [],
});
await db.doc("users/" + uid + "/editIntents/" + operationId).create({
  base: 1,
  issuedAt: Date.now(),
  changes,
  digest: editDigest(changes),
  status: "pending",
  tripId,
});
const old = await call(1, "trips/edits", { operationId, baseRevision: 1 });
const rows = {};
for (const group of [
  "profile",
  "posts",
  "comments",
  "reviews",
  "saved",
  "collections",
  "guides",
  "trips",
  "expenses",
  "memories",
  "following",
  "blocks",
  "messages",
]) {
  const data = await call(10, "account/export?group=" + group);
  rows[group] = data.items?.length;
}
const { createAuthority } = await import("../services/api/index.ts");
const { privateKey } = generateKeyPairSync("ed25519");
process.env.TRIPMATE_MEDIA_SIGNING_KEY = privateKey
  .export({ format: "der", type: "pkcs8" })
  .toString("base64");
process.env.TRIPMATE_MEDIA_SUPABASE_URL = "https://storage.example.test";
const native = globalThis.fetch;
let signed = false;
globalThis.fetch = async (url, opts) => {
  if (new URL(String(url)).hostname !== "storage.example.test")
    return native(url, opts);
  signed = Boolean(opts.headers["x-tm-proof"] && opts.method === "DELETE");
  return Response.json({});
};
const path = (await read("api-finish")).find(
  (r) => r.path.startsWith("media/") && r.method === "DELETE",
).path;
const res = await createAuthority().request("/v1/" + path, {
  method: "DELETE",
  headers: { authorization: "Bearer " + A[2].token },
});
trace.push({ i: 2, path, method: "DELETE", status: res.status });
await save("checks", { signed, deleted: res.status, legacy: old.status, rows });
await end();
