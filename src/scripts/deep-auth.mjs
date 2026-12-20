import { createAuthOtpHandler } from "../services/api/lib/service.mjs";
import {
  getFirebaseAdmin,
  usesFirebaseEmulators,
} from "../services/api/lib/firebase-admin.mjs";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
assert(
  usesFirebaseEmulators() &&
    process.env.GCLOUD_PROJECT === "demo-tripmate-foundation",
);
const { createAuthority } = await import("../services/api/index.ts");
const admin = getFirebaseAdmin(),
  trace = [];
let code = "";
const app = createAuthority({
  otp: createAuthOtpHandler({
    ...admin,
    emulatorMode: true,
    sendMail: async (m) => {
      code = m.code;
    },
  }),
});
const email = "qa" + randomBytes(5).toString("hex") + "@example.test";
const password = randomBytes(18).toString("hex") + "T1!",
  newPassword = "T" + randomBytes(4).toString("hex").slice(0, 7);
const user = await admin.auth.createUser({
  email,
  password,
  emailVerified: false,
});
const login = async (password) =>
  (
    await (
      await fetch(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
        },
      )
    ).json()
  ).idToken;
const token = await login(password);
async function submit(path, body, auth = false) {
  const res = await app.request("/v1/" + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(auth && { authorization: "Bearer " + token }),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  trace.push({
    i: 0,
    method: "POST",
    path,
    status: res.status,
    ...(!res.ok && { reason: data.code }),
  });
  await writeFile(
    ".local/refine/deep-run/api-auth.json",
    JSON.stringify(trace, null, 2),
  );
  console.log(path, res.status);
  return data;
}
await submit("auth/otp/request-verification", {}, true);
await submit("auth/otp/verify-email", { code }, true);
assert((await admin.auth.getUser(user.uid)).emailVerified);
await submit("auth/otp/request-password-reset", { email });
await submit("auth/otp/confirm-password-reset", { email, code, newPassword });
assert(await login(newPassword));
assert(!(await login(password)));
await submit("auth/otp/request-data-deletion", { email });
const { receiptId } = await submit("auth/otp/confirm-data-deletion", {
  email,
  code,
});
const state = await submit("account/deletion-status", { receiptId });
assert.equal(state.status, "requested");
console.log("Verified, password replaced, deletion requested");
