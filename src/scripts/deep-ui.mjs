import { chromium } from "playwright-core";
import {
  state as s,
  out,
  fixture,
  t,
  phase,
  save,
  read,
} from "./deep-common.mjs";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" }),
  trace = [],
  errors = [],
  api = [];
const trip = "/" + t() + "/",
  group = "/inbox/" + s.thread;
async function session(i) {
  const width = [0, 1366, 390, 360, 375, 390, 412, 768, 320, 1440, 390][i],
    height = width > 900 ? 900 : 844,
    theme = i % 2 ? "light" : "dark";
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: width < 900,
    colorScheme: theme,
    locale: "vi-VN",
    baseURL: "http://127.0.0.1:4173",
  });
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(25000);
  p.on("pageerror", (e) => errors.push({ i, message: e.name }));
  p.on("response", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/v1/"))
      api.push({ i, path, method: r.request().method(), status: r.status() });
  });
  const l = (a) => p.locator(a),
    go = (path) => p.goto(path, { waitUntil: "domcontentloaded" }),
    btn = (name) => p.getByRole("button", { name, exact: true }).first(),
    c = (name) => btn(name).click(),
    txt = (v) => p.getByText(v, { exact: true }).first(),
    pause = (ms) => p.waitForTimeout(ms);
  await go("/auth");
  await l("[name=email]").fill(fixture.accounts[i - 1]);
  await l("[name=password]").fill(fixture.password);
  await c("Đăng nhập");
  await l(".tm-shell").waitFor({ timeout: 20000 });
  async function step(name, fn) {
    const a = { i, name, width, height, theme };
    trace.push(a);
    try {
      await fn(a);
      a.ok = true;
    } catch (e) {
      a.ok = false;
      a.reason = e.message.split("\n")[0].slice(0, 120);
      console.log(name, a.reason, (await l("body").innerText()).slice(-240));
    }
    await pause(550);
    a.theme = await l("html").getAttribute("data-theme");
    a.route = p.url().split("4173")[1];
    a.overflow = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    await p.screenshot({
      path: out + "/images/" + name + ".png",
      animations: "disabled",
    });
    await save("ui-" + phase, { trace, errors, api });
    console.log(name, a.ok);
  }
  return { p, l, go, btn, c, txt, pause, step };
}
try {
  const runs = {
    fault: [4, 6],
    front: [2, 7, 3, 8, 4, 9, 1, 5],
    back: [6, 10, 1, 8, 7, 2, 3],
    extra: [5, 6, 9, 10],
  };
  for (const i of runs[phase]) {
    const { p, l, go, btn, c, txt, pause, step } = await session(i);
    const planner = async () => {
      await go(trip + "planner");
      await l(".tm-plan-day-list button").nth(4).waitFor();
    };
    const chat = async (text) => {
      await go(group);
      await l(".tm-chat-composer textarea").fill(text);
      await c("Gửi");
      await l(".tm-chat-list").getByText(text).waitFor();
    };
    if (phase === "fault" && i === 4) {
      const field = p.getByLabel("Tên hoạt động");
      const title = "Hẹn ở cửa đến Đà Nẵng, cột 5";
      const { apply, plan } = await import("./deep-common.mjs");
      await step("conflict", async (a) => {
        await planner();
        await p
          .getByRole("button", { name: /^Chi tiết.*Đón nhóm/ })
          .first()
          .click();
        await field.fill(title);
        const other = (await plan(9)).activities.find(
          (r) => r.id === "day0stop1",
        );
        const { id, ...fields } = other;
        const concurrent = await apply(9, "save-stop", {
          stopId: id,
          fields: { ...fields, title: "Gửi hành lý ở quầy lễ tân" },
          privateNote: "",
        });
        a.other = concurrent.http;
        await c("Áp dụng");
        await btn("Dùng bản mới làm mốc").waitFor();
        a.retained = (await l("dialog").innerText()).includes(title);
      });
      await step("rebase", async (a) => {
        await c("Dùng bản mới làm mốc");
        await c("Áp dụng");
        await txt(title).waitFor();
        const trip = await plan();
        a.keptBoth = [title, "Gửi hành lý ở quầy lễ tân"].every((t) =>
          trip.activities.some((r) => r.title === t),
        );
      });
    }
    if (phase === "fault" && i === 6) {
      const { call, apply, base } = await import("./deep-common.mjs");
      const path = t() + "/expenses";
      let committed = false,
        keys = [];
      await step("lostAck", async (a) => {
        await go(trip + "expenses");
        await c("Ghi nhanh chi phí");
        await l("[name=vnd-display]").fill("83000");
        await l(".tm-expense-sheet summary").click();
        await l("input[name=note]").fill("Nước uống cả nhóm");
        await p.route("**/v1/" + path, async (r) => {
          if (r.request().method() !== "POST") return r.continue();
          keys.push(r.request().postDataJSON().operationId);
          if (committed) return r.continue();
          const res = await r.fetch();
          committed = res.ok();
          await r.abort("connectionreset");
        });
        await c("Lưu khoản chi");
        await btn("Kiểm tra & thử lại").waitFor();
        a.committed = committed;
        a.rows = (await call(6, path)).items.filter(
          (x) => x.note === "Nước uống cả nhóm",
        ).length;
      });
      await step("retry", async (a) => {
        await c("Kiểm tra & thử lại");
        await l("[name=vnd-display]").waitFor({ state: "hidden" });
        await pause(850);
        const records = (await call(6, path)).items.filter(
          (x) => x.note === "Nước uống cả nhóm",
        );
        a.rows = records.length;
        a.attempts = keys.length;
        a.sameKey = keys.length === 2 && keys[0] === keys[1];
        for (const x of records)
          await call(
            6,
            path + "/" + x.id,
            { ...(await base()), visibility: "shared" },
            "DELETE",
          );
      });
    }
    if (phase === "front") {
      if (i === 2) {
        await step("photo", async () => {
          await go("/posts/" + s.posts[1]);
          await l(".tm-detail-discussion").waitFor();
          await l(".tm-detail-photo img").first().waitFor();
        });
        await step("chat", () =>
          chat("Mình đã đăng ảnh, ai muốn chụp cùng thì hẹn ở bờ sông."),
        );
      }
      if (i === 7) {
        await step("comment", async () => {
          await go("/posts/" + s.posts[1]);
          await l(".tm-discussion-compose textarea").fill(
            "Mình sẽ mang chân máy, hẹn Minh lúc 17 giờ.",
          );
          await c("Gửi bình luận");
          await txt("Mình sẽ mang chân máy, hẹn Minh lúc 17 giờ.").waitFor();
        });
        await step("story", async () => {
          await go("/community");
          await l('[aria-label="Story 24 giờ"] button')
            .filter({ hasText: "@demo-companion" })
            .click();
          await l("dialog img").first().waitFor();
        });
      }
      if (i === 3) {
        await step("hue", async () => {
          await go("/explore");
          await p.getByRole("searchbox").first().fill("Huế");
          await pause(1500);
        });
        await step("reviews", async () => {
          await go("/places/hoi-an");
          await c("Đánh giá");
          await txt("Đẹp nhưng khá đông vào buổi tối.").waitFor();
        });
        await step("saved", async () => {
          await go("/saved");
          await txt("Miền Trung cùng nhóm").waitFor();
        });
      }
      if (i === 8) {
        await step("readonly", async (a) => {
          await go(trip + "planner");
          await p
            .getByText(/Kết thúc ở Phú Bài/)
            .first()
            .waitFor();
          a.lines = await l(".tm-plan-node").count();
        });
        await step("group", async () => {
          await go(group);
          await l(".tm-chat-list")
            .getByText("Mình đã đăng ảnh, ai muốn chụp cùng thì hẹn ở bờ sông.")
            .waitFor();
        });
      }
      if (i === 4) {
        await planner();
        for (let j = 1; j <= 5; j++)
          await step("day" + j, async (a) => {
            await l(".tm-plan-day-list button")
              .nth(j - 1)
              .click();
            await pause(350);
            a.stops = await l(".tm-plan-timeline .tm-plan-node").count();
            a.content = await l(".tm-plan-timeline").innerText();
          });
      }
      if (i === 9)
        await step("map", async (a) => {
          await planner();
          await c("Bản đồ");
          await l("iframe.tm-map").waitFor();
          await pause(1200);
          a.maps = await l("iframe.tm-map").count();
        });
      if (i === 1)
        await step("members", async () => {
          await go(trip + "members");
          await l("select[aria-label]").nth(8).waitFor();
        });
      if (i === 5)
        await step("change", async () => {
          await planner();
          await p
            .getByRole("button", { name: /^Chi tiết.*Đón nhóm/ })
            .first()
            .click();
          await p
            .getByLabel("Tên hoạt động")
            .fill("Đón nhóm tại cửa đến sân bay Đà Nẵng");
          await c("Áp dụng");
          await txt("Đón nhóm tại cửa đến sân bay Đà Nẵng").waitFor();
        });
    }
    if (phase === "back") {
      if (i === 6) {
        await step("ledger", async () => {
          await go(trip + "expenses");
          await txt("Xe Đà Nẵng – Huế").waitFor();
        });
        await step("private", async () => {
          await c("Chỉ mình tôi");
          await txt("Quà riêng").waitFor();
        });
        await step("settlements", async () => {
          await btn("Đánh dấu đã tất toán").scrollIntoViewIfNeeded();
        });
      }
      if (i === 10) {
        await step("today", async () => {
          await go("/today");
          await pause(1200);
          const option = btn("Miền Trung cùng nhau · 5N4Đ");
          if (await option.isVisible()) await option.click();
          await pause(600);
        });
        await step("album", async () => {
          await go(trip + "memories");
          await txt("Kỷ niệm riêng ngày 1").waitFor();
        });
        await step("footprints", async () => {
          await c("Bản đồ dấu chân");
          await pause(600);
        });
      }
      if (i === 1)
        await step("preview", async () => {
          await go(trip + "memories");
          await c("Biến thành Living Guide");
          await l("dialog").waitFor();
          await pause(750);
        });
      if (i === 8) {
        await step("guide", async () => {
          await go("/guides/" + s.guide);
          await btn("Dùng làm chuyến đi").waitFor();
        });
        for (const id of ["copyTrip", "copyGuide"])
          await step(id, async (a) => {
            await go("/trips/" + s[id] + "/planner");
            await l(".tm-plan-day-list button").first().waitFor();
            a.days = await l(".tm-plan-day-list button").count();
          });
      }
      if (i === 7)
        await step("share", async () => {
          await go("/posts/" + s.shared);
          await l(".tm-discussion-compose textarea").fill(
            "Mọi người muốn ghé Đại Nội vào giờ nào?",
          );
          await c("Gửi bình luận");
          await txt("Mọi người muốn ghé Đại Nội vào giờ nào?").waitFor();
        });
      if (i === 2)
        await step("feed", async () => {
          await go("/community");
          await l(".tm-page-tabs button").last().click();
          await l(".tm-feed .tm-post").first().waitFor();
        });
      if (i === 3)
        await step("received", async () => {
          await go(group);
          await l(".tm-chat-list")
            .getByText("Đây là cẩm nang của cả nhóm.", { exact: true })
            .waitFor();
        });
    }
    if (phase === "extra") {
      if (i === 5)
        await step("overlap", async (a) => {
          await planner();
          await pause(400);
          a.content = await l(".tm-plan-timeline").innerText();
        });
      if (i === 6)
        await step("balance", async () => {
          await go(trip + "expenses");
          await txt("Xe Đà Nẵng – Huế").waitFor();
          await l(".tm-expense-layout")
            .last()
            .evaluate((e) => e.scrollIntoView(false));
        });
      if (i === 9)
        await step("draft", async (a) => {
          await go("/community");
          await c("Bạn vừa đi đâu?");
          await p
            .getByLabel("Nội dung", { exact: true })
            .fill("Đã có lịch đi Huế mới");
          await c("Lưu nháp");
          await btn("Viết tiếp bản nháp").waitFor();
          await p.reload();
          await l(".tm-post").first().waitFor();
          await pause(900);
          a.retained = await btn("Viết tiếp bản nháp").isVisible();
        });
      if (i === 10)
        await step("privacy", async () => {
          await go("/settings/privacy#reports");
          await l("[name=targetId]").waitFor();
        });
    }

    if (phase === "fault" && i === 4) {
      await planner();
      await l(".tm-plan-day-list button").nth(3).click();
      const sizes = [
        1440, 1280, 1024, 1023, 820, 768, 767, 600, 430, 390, 375, 360, 320,
        1280,
      ];
      const checks = [];
      for (const editing of [false, true]) {
        if (editing) {
          await l(".tm-add-day-stop").click();
          await l('[placeholder="Tên hoạt động"]').fill("Ăn tối ở Huế");
        }
        for (const width of sizes) {
          const height = width === 820 ? 390 : 844;
          await p.setViewportSize({ width, height });
          await pause(400);
          const test = await p.evaluate(() => {
            const days = document.querySelector(".tm-plan-day-list");
            const input = document.querySelector(
              '[placeholder="Tên hoạt động"]',
            );
            const bounds = days?.getBoundingClientRect();
            return {
              overflow: document.documentElement.scrollWidth - innerWidth,
              current: days?.querySelector("[aria-current]")?.textContent,
              clipped: [...(days?.children ?? [])].filter((el) => {
                const box = el.getBoundingClientRect();
                return (
                  box.left < bounds.left - 1 ||
                  box.right > bounds.right + 1 ||
                  el.scrollWidth > el.clientWidth + 1
                );
              }).length,
              title: input?.value,
              editorWidth: input?.getBoundingClientRect().width,
            };
          });
          checks.push({ width, height, editing, ...test });
          if ([320, 375, 768, 820, 1024, 1440].includes(width))
            await p.screenshot({
              path:
                out +
                "/images/resize-" +
                width +
                (editing ? "-edit" : "") +
                ".png",
              animations: "disabled",
            });
          await save("resize", checks);
        }
      }
    }
    await p.close();
  }
} finally {
  await b.close();
}
