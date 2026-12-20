import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { fixture, save, out } from "./deep-common.mjs";
await import("./serve-beta2-demo-api.mjs");
const web = await createServer({
  root: "apps/web",
  server: { port: 4173, host: "127.0.0.1", strictPort: true },
});
await web.listen();
const browser = await chromium.launch({ channel: "msedge" });
const result = { trace: [], api: [], errors: [] };
try {
  const p = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 375, height: 812 },
    locale: "vi-VN",
    colorScheme: "light",
  });
  await p.addInitScript(() => localStorage.setItem("tripmate.theme","light"));
  p.setDefaultTimeout(13000);
  p.on("pageerror", (e) => result.errors.push(e.name));
  p.on("response", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/v1/"))
      result.api.push({
        path,
        status: r.status(),
        method: r.request().method(),
      });
  });
  const go = (path) => p.goto(path, { waitUntil: "domcontentloaded" }),
    l = (s) => p.locator(s),
    click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click(),
    txt = (t) => p.getByText(t, { exact: true }).first();
  async function step(name, fn) {
    const a = { name, width: 375, height: 812, theme: "light" };
    result.trace.push(a);
    try {
      await fn();
      a.ok = true;
    } catch (e) {
      a.ok = false;
      a.reason = e.message.split("\n")[0];
      process.exitCode = 1;
      console.log((await l("body").innerText()).slice(-280));
    }
    await p.waitForTimeout(600);
    Object.assign(a,p.viewportSize());
    a.theme = await l("html").getAttribute("data-theme");
    a.route = p.url().split("4173")[1];
    a.overflow = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    await p.screenshot({
      path: out + "/images/" + name + ".png",
      animations: "disabled",
    });
    console.log(name, a.ok, a.reason ?? "");
    await save("ui-polish", result);
  }
  await step("guest", async () => {
    await p.route("**/v1/community?*", async (r) => {
      const res = await r.fetch();
      assert(res.ok());
      await r.fulfill({ response: res, json: { items: [], nextCursor: null } });
    });
    await go("/community");
    await txt("Khám phá địa điểm").waitFor();
    await p.unroute("**/v1/community?*");
  });
  await go("/auth");
  await l("[name=email]").fill(fixture.accounts[0]);
  await l("[name=password]").fill(fixture.password);
  await click("Đăng nhập");
  await l(".tm-shell").waitFor();
  await step("accent", async () => {
    await go("/explore");
    await p.getByRole("searchbox").first().fill("hoi an");
    await p.waitForTimeout(1000);
    await l('a[href="/places/hoi-an"]').first().waitFor();
  });
  await step("reportPost", async () => {
    await go("/community");
    const card = l(".tm-post").first();
    const id = (
      await card.locator('a[href^="/posts/"]').first().getAttribute("href")
    ).split("/")[2];
    await card.locator(".tm-post-menu summary").click();
    await txt("Báo cáo bài viết").click();
    await l("[name=targetId]").waitFor();
    assert.equal(await l("[name=targetId]").inputValue(), id);
  });
  await step("privateSaved", async () => {
    await go("/trips/" + fixture.tripId + "/expenses");
    await click("Ghi nhanh chi phí");
    await l("[name=vnd-display]").fill("157000");
    await l(".tm-expense-private input").check();
    await l(".tm-expense-sheet summary").click();
    await l("input[name=note]").fill("Mua thuốc riêng");
    await click("Lưu khoản chi");
    await txt("Mua thuốc riêng").waitFor();
    assert.equal(
      await p
        .getByRole("button", { name: "Chỉ mình tôi", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
  });
  await step("emptyPlan", async () => {
    await go("/trips/new");
    await l("[name=title]").fill("Phú Yên cuối tuần");
    await l("[name=destination]").fill("Tuy Hòa");
    await click("Tạo chuyến đi");
    await p.waitForURL("**/planner");
    await l(".tm-add-day-stop").waitFor();
  });
  await step("newIdea", async () => {
    await click("Thêm hoạt động");
    await p.getByLabel("Tên hoạt động").fill("Đón tàu");
    await click("Áp dụng");
    await txt("Đón tàu").waitFor();
  });
  await step("withdraw", async () => {
    await go("/guides/new");
    await l("[name=title]").fill("Dạo quanh phố cổ");
    await l("[name=destination]").fill("Hội An");
    await l(".tm-stop-matches button").first().click();
    await click("Xuất bản cẩm nang");
    await click("Thu hồi cẩm nang");
    await click("Xác nhận thu hồi");
    await txt("Đã thu hồi hướng dẫn.").waitFor();
  });
  await step("direct", async () => {
    await go("/u/demo-ux9");
    await click("Nhắn tin");
    await l(".tm-chat-composer textarea").waitFor();
    await txt("Đính kèm").waitFor();
  });
  await step("groupNarrow",async () => {
    await p.setViewportSize({width:320,height:844});
    await go("/inbox/"+fixture.threadId);
    await l(".tm-chat-list article").first().waitFor();
    const heading=l(".tm-inbox-conversation-heading");
    assert(await heading.evaluate(el=>{
      const title=el.querySelector("h2").getBoundingClientRect();
      const action=[...el.querySelectorAll("button")].find(b=>b.offsetWidth)?.getBoundingClientRect();
      return action && action.left>=title.right && action.right<=innerWidth;
    }));
  });
  await p.setViewportSize({width:375,height:812});
  await step("blocked", async () => {
    await go("/u/demo-ux9");
    await l('summary[aria-label="Tùy chọn hồ sơ"]').click();
    await click("Chặn");
    await l("dialog")
      .getByRole("button", { name: "Chặn", exact: true })
      .click();
    await txt("Đã chặn người dùng.").waitFor();
  });
} finally {
  await browser.close();
  await web.close();
}
process.exit(process.exitCode || 0);
