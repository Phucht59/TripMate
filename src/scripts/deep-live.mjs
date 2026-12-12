import { chromium } from "playwright-core";
import {
  ids,
  put,
  A,
  save,
  end,
  state as s,
  fixture,
  out,
  call,
  dur,
} from "./deep-common.mjs";
import assert from "node:assert/strict";
const inbox = "inbox/" + s.thread;
await put(1, inbox + "/members/" + A[8].handle, { enabled: true });
const b = await chromium.launch({ channel: "msedge" }),
  pages = {},
  result = { errors: [], screens: [], times: [] };
const texts = [
  "Xe sắp đến, mọi người xác nhận nhé",
  "Đã cất máy ảnh",
  "Mình ở cổng khách sạn",
  "Lịch đã cập nhật",
  "Đã kiểm đủ vé",
  "Mình đã thanh toán xe",
  "Mình mang nước",
  "Mình đi cùng Lan",
  "Trời hết mưa rồi",
  "Đủ người rồi, mình lên xe nhé",
];
const setup = async (i) => {
  const p = (pages[i] = await b.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
    locale: "vi-VN",
    colorScheme: i % 2 ? "light" : "dark",
  }));
  p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => result.errors.push([i, e.name]));
  await p.goto("/auth");
  await p.locator("[name=email]").fill(fixture.accounts[i - 1]);
  await p.locator("[name=password]").fill(fixture.password);
  await p.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await p.locator(".tm-shell").waitFor();
  await p.goto("/" + inbox, { waitUntil: "domcontentloaded" });
  await p.locator(".tm-chat-list article").first().waitFor();
  await p.locator(".tm-chat-composer textarea").fill(texts[i - 1]);
};
const shot = async (i, name) => {
  const p = pages[i];
  await p.waitForTimeout(450);
  await p.screenshot({
    path: out + "/images/" + name + ".png",
    animations: "disabled",
  });
  result.screens.push({
    i,
    name,
    ...p.viewportSize(),
    route: "/" + inbox,
    overflow: await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  });
};
const send = async (i) => {
  const p = pages[i],
    start = dur();
  const [res] = await Promise.all([
    p.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().endsWith("/messages"),
    ),
    p.locator('.tm-chat-composer button[aria-label="Gửi"]').click(),
  ]);
  const response = dur() - start;
  await p
    .locator(".tm-chat-list")
    .getByText(texts[i - 1], { exact: true })
    .waitFor();
  result.times.push({
    i,
    response,
    shown: dur() - start,
    status: res.status(),
  });
};
try {
  for (let i = 0; i < 10; i += 2) {
    await Promise.all(ids.slice(i, i + 2).map(setup));
    console.log("online", i + 2);
  }
  const started = dur();
  const arrivals = ids.slice(1).map((i) =>
    pages[i]
      .locator(".tm-chat-list")
      .getByText(texts[0], { exact: true })
      .waitFor({ timeout: 12000 })
      .then(
        () => dur() - started,
        () => null,
      ),
  );
  await send(1);
  await pages[1].waitForTimeout(12000);
  const has = async (i, k) =>
    pages[i]
      .locator(".tm-chat-list")
      .getByText(texts[k - 1], { exact: true })
      .isVisible();
  result.arrivalMs = await Promise.all(arrivals);
  result.passive = await Promise.all(ids.slice(1).map((i) => has(i, 1)));
  await shot(8, "waiting");
  await save("live", result);
  await Promise.all(ids.slice(1).map(send));
  await pages[1].waitForTimeout(3000);
  result.before = await Promise.all(
    ids.map(
      async (i) =>
        (await Promise.all(ids.map((k) => has(i, k)))).filter(Boolean).length,
    ),
  );
  await shot(1, "before");
  for (let k = 0; k < 10; k += 2)
    await Promise.all(
      ids.slice(k, k + 2).map(async (i) => {
        const p = pages[i];
        await p.reload({ waitUntil: "domcontentloaded" });
        await p.locator(".tm-chat-list article").first().waitFor();
      }),
    );
  result.after = await Promise.all(
    ids.map(
      async (i) =>
        (await Promise.all(ids.map((k) => has(i, k)))).filter(Boolean).length,
    ),
  );
  await shot(1, "after");
  await shot(8, "after8");
  const lines = [];
  let cursor = "";
  do {
    const r = await call(
      1,
      inbox + "/messages" + (cursor ? "?cursor=" + cursor : ""),
    );
    lines.push(...r.items.map((x) => x.text));
    cursor = r.nextCursor;
  } while (cursor && lines.length < 150);
  result.counts = texts.map((t) => lines.filter((v) => v === t).length);
  result.count = lines.length;
  assert(result.passive.every(Boolean) && result.counts.every((n) => n === 1));
  assert([...result.before, ...result.after].every((n) => n === 10));
  const reader = pages[8];
  const list = reader.locator(".tm-chat-list");
  await list.evaluate((e) => {
    e.scrollTop = 0;
  });
  await pages[1]
    .locator(".tm-chat-composer textarea")
    .fill("Mình đợi ở cửa phía đông.");
  await pages[1].locator('.tm-chat-composer button[aria-label="Gửi"]').click();
  await reader.locator(".tm-chat-catchup").waitFor({ timeout: 12000 });
  result.scrollHeld = await list.evaluate((e) => e.scrollTop < 5);
  await reader.locator(".tm-chat-catchup").click();
  await list.getByText("Mình đợi ở cửa phía đông.", { exact: true }).waitFor();
  await shot(8, "caughtUp");
  await reader.setViewportSize({width:320,height:844});
  await shot(8, "groupCompact");
  const head = reader.locator(".tm-inbox-conversation-heading");
  assert(await head.evaluate(el => {
    const title=el.querySelector('h2').getBoundingClientRect();
    const action=[...el.querySelectorAll('button')].find(b=>b.offsetWidth)?.getBoundingClientRect();
    return action && action.right<=innerWidth && action.left>=title.right;
  }));
  assert(result.scrollHeld);
  console.log(
    "passive",
    result.passive,
    "before",
    result.before,
    "after",
    result.after,
  );
} finally {
  await save("live", result);
  await end();
  await b.close();
}
