import { randomBytes, createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
export const out = ".local/refine/deep-run",
  op = () => randomBytes(10).toString("hex"),
  save = (file, v) =>
    writeFile(out + "/" + file + ".json", JSON.stringify(v, null, 2)),
  read = async (f) =>
    JSON.parse(await readFile(out + "/" + f + ".json", "utf8"));
await mkdir(out + "/images", { recursive: true });
export const fixture = JSON.parse(
  await readFile(".local/refine/demo.json", "utf8"),
);
assert.equal(new Set(fixture.accounts).size, 10);
export const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  A = {},
  trace = [],
  phase = process.argv[2],
  state = await read("state").catch(() => ({}));
await Promise.all(
  ids.map(async (i) => {
    const email = fixture.accounts[i - 1];
    assert(email.endsWith(".example.test"));
    const r = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password: fixture.password,
          returnSecureToken: true,
        }),
      },
    );
    assert(r.ok);
    const { localId, idToken } = await r.json();
    A[i] = {
      uid: localId,
      token: idToken,
      handle: "demo-" + email.split("@")[0],
    };
  }),
);
export const dur = () => Math.round(performance.now());
export async function call(
  i,
  path,
  body,
  method = body ? "POST" : "GET",
  expect = 200,
) {
  const start = dur();
  const res = await fetch("http://127.0.0.1:8787/v1/" + path, {
    method,
    headers: {
      authorization: "Bearer " + A[i].token,
      "content-type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  const v = res.headers.get("content-type")?.includes("image/")
    ? { bytes: (await res.arrayBuffer()).byteLength }
    : await res.json();
  const row = {
    i,
    path,
    method,
    status: res.status,
    ms: dur() - start,
    code: v.code,
    action: body?.action,
    expect,
  };
  trace.push(row);
  if (![expect].flat().includes(res.status)) console.log("CHECK", row);
  return { ...v, http: res.status };
}
export const put = (i, p, v) => call(i, p, v, "PUT"),
  post = (i, body, extras = {}) =>
    call(i, "community", {
      operationId: op(),
      kind: "status",
      body,
      visibility: "public",
      placeIds: [],
      mediaIds: [],
      guideId: null,
      ...extras,
    });
export const ticket = async (
  i,
  targetId,
  scope = "post",
  index = 0,
  expected = 200,
) => {
  const photo = await readFile(
    "apps/web/public/assets/catalog/hoi-an-evening.webp",
  );
  return call(
    i,
    "media/upload-intent",
    {
      targetId,
      scope,
      index,
      bytes: photo.length,
      sha256: createHash("sha256").update(photo).digest("hex"),
      mime: "image/webp",
    },
    "POST",
    expected,
  );
};
export const date = (n) =>
  new Date(Date.parse(state.start) + 86400000 * n).toISOString().slice(0, 10);
export const t = () => "trips/" + state.trip,
  plan = (i = 1) => call(i, t()),
  base = async () => ({
    operationId: op(),
    baseRevision: (await plan()).trip.revision,
  }),
  apply = async (i, action, args = {}, expected = 200) =>
    call(
      i,
      t() + "/apply",
      { ...(await base()), action, ...args },
      "POST",
      expected,
    );
export const send = (i, id, text, attachment = null) =>
  call(i, "inbox/" + id + "/messages", {
    operationId: op(),
    messageId: op(),
    text,
    attachment,
  });
export const end = async () => {
  await save("state", state);
  await save("api-" + phase, trace);
  console.log(phase, trace.length, "responses");
};
