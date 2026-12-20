import { chromium } from "playwright-core";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const f = JSON.parse(await readFile(".local/refine/demo.json", "utf8"));
assert.equal(new Set(f.accounts).size, 10);
const dir = process.env.TRIPMATE_UX_OUTPUT || ".local/refine/experience";
await mkdir(dir + "/shots", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
const more = process.argv.includes("--more");
const again = process.argv.includes("--again");
const people = {},
  trip = "/trips/" + f.tripId + "/",
  chat = "/inbox/" + f.threadId;
const use = async (i) => {
  const width = [0, 1366, 390, 320, 375, 360, 768, 1440, 412, 390, 1024][i],
    height = width > 900 ? 900 : 820,
    theme = i % 2 ? "light" : "dark";
  const p = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width, height },
    locale: "vi-VN",
    colorScheme: theme,
    hasTouch: width < 900,
  });
  await p.addInitScript(
    (t) => localStorage.setItem("tripmate.theme", t),
    theme,
  );
  p.setDefaultTimeout(10000);
  p.setDefaultNavigationTimeout(25000);
  const data = {
    i,
    width,
    height,
    theme,
    actions: [],
    requests: [],
    errors: [],
  };
  people[i] = data;
  p.on("pageerror", (e) => data.errors.push(e.name));
  p.on("response", (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith("/v1/"))
      data.requests.push([
        r.request().method(),
        url.pathname,
        r.status(),
        Math.round(r.request().timing().responseStart),
      ]);
  });
  const l = (s) => p.locator(s),
    txt = (t) => p.getByText(t, { exact: true }).first(),
    b = (name) => p.getByRole("button", { name, exact: true }).first(),
    click = (t) => b(t).click(),
    go = (s) => p.goto(s),
    pause = (ms) => p.waitForTimeout(ms),
    body = () => l("body").innerText(),
    check = async (s) => assert((await body()).includes(s), s);
  async function shot(name) {
    await pause(420);
    const state = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll("button,a,summary")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            Math.min(r.width, r.height) < 24
          );
        })
        .map((e) => e.ariaLabel || e.innerText)
        .slice(0, 8),
    }));
    await p.screenshot({
      path: dir + "/shots/" + i + "-" + name + ".png",
      animations: "disabled",
    });
    return state;
  }
  async function step(name, fn) {
    const action = { name };
    data.actions.push(action);
    try {
      await fn();
      action.ok = true;
    } catch (e) {
      action.ok = false;
      action.reason = e.message.split("\n")[0].slice(0, 150);
      console.log(i, name, action.reason, (await body()).slice(-350));
    }
    action.path = new URL(p.url()).pathname;
    Object.assign(action, await shot(name));
    await writeFile(
      dir + "/" + i + (more ? "-more" : again ? "-again" : "") + ".json",
      JSON.stringify(data, null, 2),
    );
  }
  await go("/auth");
  await l("[name=email]").fill(f.accounts[i - 1]);
  await l("[name=password]").fill(f.password);
  await click("Đăng nhập");
  await l(".tm-shell").waitFor({ timeout: 18000 });
  console.log("login", i);
  const msg = async (s) => {
    await l(".tm-chat-composer textarea").fill(s);
    await click("Gửi");
    await txt(s).waitFor();
  };
  const group = async () => {
    await go(chat);
    await l(".tm-chat-list article").first().waitFor();
  };
  const detail = async () => {
    await go("/community");
    await l(".tm-feed .tm-post")
      .filter({ hasText: "@demo-companion" })
      .first()
      .getByLabel("Thảo luận", { exact: true })
      .click();
  };
  if (more) {
    const get = async (id, name) =>
      JSON.parse(await readFile(dir + "/" + id + ".json", "utf8")).actions.find(
        (a) => a.name === name,
      ).path;
    if (i === 1) {
      await step("note", async () => {
        await go(trip + "memories");
        await click("Thêm ảnh hoặc ghi chú");
        await p.getByLabel("Ghi chú riêng").fill("Lần sau mang áo ấm");
        await click("Lưu kỷ niệm");
        await txt("Lần sau mang áo ấm").waitFor();
      });
      await step("map", async () => {
        await click("Bản đồ dấu chân");
        await pause(1000);
      });
      await step("read", async () => {
        await go("/notifications");
        await click("Tất cả");
        await l(".tm-mark-read").first().click();
        await pause(500);
      });
      await step("settle", async () => {
        await go(trip + "expenses");
        await click("Đánh dấu đã tất toán");
        await pause(800);
      });
    }
    if (i === 2)
      await step("accept", async () => {
        await go("/inbox");
        await click("Tin nhắn chờ");
        await l(".tm-thread-link").first().click();
        await click("Chấp nhận");
        await msg("Mình gửi lịch tàu buổi sáng nhé");
      });
    if (i === 3) {
      await step("view3", async () => {
        await go(trip + "planner");
        await p
          .getByText(/Gặp ở bờ hồ lúc 7h15/)
          .first()
          .waitFor();
        assert(!(await b("Thêm hoạt động").isVisible()));
        await click("Bản đồ").catch(() => {});
        await pause(600);
      });
      await step("reply3", async () => {
        await group();
        await l(".tm-chat-picker summary").click();
        await l(".tm-chat-picker button")
          .filter({ hasText: "Địa điểm" })
          .click();
        await l("dialog button").filter({ hasText: "Hội An" }).first().click();
        await msg("Điểm hẹn này đúng không?");
      });
    }
    if (i === 4) {
      const path = await get(4, "new");
      await step("idea", async () => {
        await go(path);
        await l(".tm-plan-ideas-trigger").click();
        await p
          .getByText(/Đón tàu/)
          .first()
          .waitFor();
      });
      for (const [id, label] of [
        ["close", "Đóng chuyến đi"],
        ["open", "Mở lại chuyến đi"],
      ])
        await step(id, async () => {
          await go(path);
          await p.getByLabel("Quản lý chuyến đi").click();
          await click(label);
          await pause(700);
        });
    }
    if (i === 6)
      await step("collection", async () => {
        await go("/saved");
        await click("Tạo bộ sưu tập");
        await p.getByLabel("Tên bộ sưu tập").fill("Mùa hè");
        await l("dialog button.tm-primary").click();
        await pause(800);
        await check("Mùa hè");
      });
    if (i === 7)
      await step("withdraw", async () => {
        await go(await get(7, "guide"));
        await click("Thu hồi cẩm nang");
        await click("Xác nhận thu hồi");
        await pause(950);
      });
    if (i === 8) {
      await step("amend", async () => {
        await go(await get(8, "retry"));
        await l(".tm-expense-row-menu summary").first().click();
        await click("Sửa");
        await l("[name=vnd-display]").fill("225000");
        await click("Lưu khoản chi");
        await pause(900);
        await check("225.000");
      });
      await step("delete", async () => {
        await l(".tm-expense-row-menu summary").first().click();
        await click("Xóa");
        await p.getByRole("alertdialog", { name: "Xóa khoản chi" }).getByRole("button", { name: "Xóa", exact: true }).click();
        await pause(800);
        assert(!(await body()).includes("225.000"));
      });
    }
    if (i === 10)
      await step("report", async () => {
        await go("/settings/privacy#reports");
        await l("[name=targetId]").fill(
          (await get(9, "discuss")).split("/").pop(),
        );
        await l("[name=reason]").fill(
          "Kiểm tra chức năng báo cáo trong giả lập",
        );
        await click("Gửi báo cáo");
        await txt("Đã gửi báo cáo.").waitFor();
      });
  } else if (again) {
    const previous = JSON.parse(
      await readFile(dir + "/" + i + ".json", "utf8"),
    );
    const route = (name) => previous.actions.find((a) => a.name === name).path;
    if (i === 1) {
      await step("memories2", async () => {
        await go(trip + "memories");
        await l("h2").first().waitFor();
        await pause(900);
      });
      await step("permission", async () => {
        await go(trip + "members");
        await l('select[aria-label*="Minh"]').first().selectOption("EDITOR");
        await pause(800);
      });
      await group();
    }
    if (i === 2) {
      await step("edit2", async () => {
        await go(trip + "planner");
        await p
          .getByRole("button", { name: /^Chi tiết/ })
          .first()
          .click();
        await p.getByLabel("Tên hoạt động").fill("Gặp ở bờ hồ lúc 7h15");
        await click("Áp dụng");
        await txt("Gặp ở bờ hồ lúc 7h15").waitFor();
      });
      await step("private2", async () => {
        await go(trip + "expenses");
        await click("Chỉ mình tôi");
        await txt("Mua thuốc riêng").waitFor();
      });
      await step("second", async () => {
        await group();
        await msg("Tài xế đang chờ cạnh hồ.");
      });
    }
    if (i === 3) {
      await step("viewer2", async () => {
        await go(trip + "planner");
        await txt("Gặp ở bờ hồ lúc 7h15").waitFor();
        assert(!(await b("Thêm hoạt động").isVisible()));
      });
      await step("reply2", async () => {
        await group();
        await click("Đính kèm vào tin nhắn");
        await txt("Địa điểm").click();
        await p
          .getByRole("button", { name: /Hội An/ })
          .first()
          .click();
        await msg("Điểm hẹn này đúng không?");
      });
    }
    if (i === 4)
      await step("add", async () => {
        await go(route("new"));
        await l(".tm-plan-ideas-trigger").click();
        await click("Thêm hoạt động");
        await p.getByLabel("Tên hoạt động").fill("Đón tàu");
        await click("Áp dụng");
        await txt("Đón tàu").waitFor();
      });
    if (i === 5) {
      await step("recover", async () => {
        await go("/community");
        await click("Bạn vừa đi đâu?");
        await p
          .getByLabel("Nội dung", { exact: true })
          .fill("Chuyến đi sắp tới");
        await click("Lưu nháp");
        await click("Viết tiếp bản nháp");
        assert.equal(
          await p.getByLabel("Nội dung", { exact: true }).inputValue(),
          "Chuyến đi sắp tới",
        );
        await click("Lưu nháp");
        await pause(1000);
      });
      await step("lost", async () => {
        await p.reload();
        await l(".tm-feed .tm-post").first().waitFor();
        await pause(2000);
        data.draftAfterReload = await b("Viết tiếp bản nháp").isVisible();
        await l(".tm-composer-trigger button").first().click();
        data.after = await p
          .getByLabel("Nội dung", { exact: true })
          .inputValue();
      });
    }
    if (i === 6)
      await step("accent", async () => {
        await go("/explore");
        const input = p.getByRole("searchbox").first();
        for (const q of ["hoi an", "Hội An"]) {
          await input.fill(q);
          await pause(1800);
          data[q] = await p
            .getByRole("link", { name: /Phố cổ Hội An/ })
            .count();
        }
      });
    if (i === 8)
      await step("budget", async () => {
        await go(route("retry"));
        await click("Đặt ngân sách");
        await l("[name=amount]").fill("200000");
        await click("Lưu ngân sách");
        await pause(900);
        await check("200.000");
      });
    if (i === 9)
      await step("dm2", async () => {
        await go("/u/demo-companion");
        await txt("Nhắn tin").click();
        await click("Mở cuộc trò chuyện");
        await msg("Mình có thể xin lịch tàu không?");
      });
  } else {
    if (i === 1) {
      await step("invite", async () => {
        await go(trip + "members");
        await click("Mời bạn đồng hành");
        await p.getByLabel("Tên người dùng").fill("demo-ux4");
        await click("Gửi lời mời");
        await txt("Đã gửi lời mời đến @demo-ux4").waitFor();
      });
      await step("today", async () => {
        await go("/today");
        await click("Đã ghé");
        await txt("Thêm ảnh kỷ niệm").waitFor();
      });
      await step("memories", async () => {
        await go(trip + "memories");
        await l("h2").first().waitFor();
      });
      await group();
    }
    if (i === 2) {
      await step("edit", async () => {
        await go(trip + "planner");
        await p
          .getByRole("button", { name: /^Chi tiết/ })
          .first()
          .click();
        await p.getByLabel("Tên hoạt động").fill("Gặp ở bờ hồ lúc 7h15");
        await click("Áp dụng");
        await txt("Gặp ở bờ hồ lúc 7h15").waitFor();
      });
      await step("private", async () => {
        await go(trip + "expenses");
        await click("Ghi nhanh chi phí");
        await l("[name=vnd-display]").fill("157000");
        await l(".tm-expense-private input").check();
        await l(".tm-expense-sheet summary").click();
        await l("input[name=note]").fill("Mua thuốc riêng");
        await click("Lưu khoản chi");
        await txt("Mua thuốc riêng").waitFor();
      });
      await step("send", async () => {
        await group();
        await msg("Mình đã đặt xe, mọi người ra cổng nhé!");
      });
    }
    if (i === 3) {
      await step("viewer", async () => {
        await go(trip + "planner");
        await txt("Gặp ở bờ hồ lúc 7h15").waitFor();
        assert(!(await b("Thêm hoạt động").isVisible()));
      });
      await step("money", async () => {
        await go(trip + "expenses");
        await pause(900);
        assert(!(await body()).includes("Mua thuốc riêng"));
      });
      await step("reply", async () => {
        await group();
        await check(again ? "Tài xế đang chờ" : "Mình đã đặt xe");
        await click("Gắn địa điểm");
        await p
          .getByRole("button", { name: /Hội An/ })
          .first()
          .click();
        await msg("Điểm hẹn này đúng không?");
      });
    }
    if (i === 4) {
      await step("notice", async () => {
        await go("/notifications");
        await click("Chưa đọc");
        await b("Chấp nhận").waitFor();
      });
      await step("join", async () => {
        await p.getByRole("link", { name: "Xem lời mời" }).first().click();
        await click("Chấp nhận");
        await p.waitForURL("**/planner");
      });
      await step("new", async () => {
        await go("/trips/new");
        await l("[name=title]").fill("Phú Yên cuối tuần");
        await l("[name=destination]").fill("Tuy Hòa");
        await click("Tạo chuyến đi");
        await p.waitForURL("**/planner");
        await click("Thêm hoạt động");
        await p.getByLabel("Tên hoạt động").fill("Đón tàu");
        await click("Áp dụng");
        await txt("Đón tàu").waitFor();
      });
    }
    if (i === 5) {
      const line = "Đèn lồng nhìn từ bên kia sông rất đẹp.";
      const field = p.getByLabel("Nội dung", { exact: true });
      await step("draft", async () => {
        await go("/community");
        await click("Bạn vừa đi đâu?");
        await field.fill(line);
        await click("Lưu nháp");
        await b("Viết tiếp bản nháp").waitFor();
      });
      await step("return", async () => {
        await p.reload();
        await l(".tm-composer-trigger").waitFor();
        await pause(500);
        data.draftAfterReload = await b("Viết tiếp bản nháp").isVisible();
      });
      await step("publish", async () => {
        await click(
          data.draftAfterReload ? "Viết tiếp bản nháp" : "Bạn vừa đi đâu?",
        );
        if ((await field.inputValue()) !== line) await field.fill(line);
        await click("Đăng bài");
        await txt(line).waitFor();
      });
      await step("remove", async () => {
        const article = l(".tm-post").filter({ hasText: line }).first();
        await article.getByLabel("Tùy chọn bài viết").click();
        await click("Xóa bài viết");
        await l("dialog")
          .getByRole("button", { name: "Xóa bài viết", exact: true })
          .click();
        await txt(line).waitFor({ state: "hidden" });
      });
    }
    if (i === 6) {
      await step("search", async () => {
        await go("/search");
        await p.getByRole("searchbox").first().fill("hoi an");
        await pause(950);
        data.ascii = (await body()).includes("Phố cổ Hội An");
      });
      await step("place", async () => {
        await p.getByRole("searchbox").first().fill("Hội An");
        await p
          .getByRole("link", { name: /Phố cổ Hội An/ })
          .first()
          .click();
        await click("Lưu địa điểm");
        await click("Đánh giá");
        await l("[name=stars]").selectOption("4");
        await l("[name=text]").fill("Đi sớm sẽ mát và ít đông hơn.");
        await click("Gửi đánh giá");
        await b("Cập nhật đánh giá").waitFor();
      });
      await step("saved", async () => {
        await go("/saved");
        await click("Chọn nhiều");
        await l(".tm-saved-check")
          .filter({ hasText: "Hội An" })
          .first()
          .click();
        await click("Thêm vào chuyến đi");
        await l("[name=title]").fill("Một ngày dạo phố");
        await l("[name=destination]").fill("Hội An");
        await l("form button.tm-primary").last().click();
        await p.waitForURL("**/planner");
      });
    }
    if (i === 7) {
      await step("guide", async () => {
        await go("/guides/new");
        await l("[name=title]").fill("Một ngày ở Huế");
        await l("[name=destination]").fill("Huế");
        await l(".tm-guide-notes summary").first().click();
        await l("[name=summary]").fill("Dạo quanh phố và ghé quán cà phê.");
        const first = l(".tm-stop-matches button").first();
        await first.click();
        await click("Xuất bản cẩm nang");
        await b("Thu hồi cẩm nang").waitFor();
      });
      await step("share", async () => {
        await txt("Chia sẻ lên Cộng đồng").click();
        await p
          .getByLabel("Nội dung", { exact: true })
          .fill("Lịch gợi ý cho gia đình có trẻ nhỏ");
        await click("Đăng bài");
        await txt("Lịch gợi ý cho gia đình có trẻ nhỏ").waitFor();
      });
    }
    if (i === 8) {
      await step("copy", async () => {
        await go("/explore");
        await l(".tm-guide-featured .tm-photo-action").first().click();
        await click("Tạo chuyến riêng");
        await l("dialog").getByRole("button", { name: "Tạo chuyến riêng", exact: true }).click();
        await p.waitForURL("**/planner");
      });
      await step("offline", async () => {
        await l('a[href$="/expenses"]').first().click();
        await click("Ghi nhanh chi phí");
        await l("[name=vnd-display]").fill("231000");
        await p.context().setOffline(true);
        await click("Lưu khoản chi");
        await pause(1300);
        data.retained = await l("[name=vnd-display]").inputValue();
      });
      await p.context().setOffline(false);
      await step("retry", async () => {
        await p
          .getByRole("button", { name: /thử lại|lưu khoản chi/i })
          .last()
          .click();
        await l("[name=vnd-display]").waitFor({ state: "hidden" });
        await p.reload();
        await pause(1000);
        await check("231.000");
      });
    }
    if (i === 9) {
      await step("discuss", async () => {
        await detail();
        await l(".tm-detail-discussion .tm-post-follow").click();
        await l(".tm-discussion-compose textarea").fill(
          "Mấy giờ thì bến tàu mở cửa?",
        );
        await click("Gửi bình luận");
        await txt("Mấy giờ thì bến tàu mở cửa?").waitFor();
        await l(
          ".tm-detail-discussion .tm-post-actions button[aria-pressed]",
        ).click();
        await l(".tm-detail-discussion").getByLabel("Bỏ lưu").waitFor();
      });
      await step("dm", async () => {
        await go("/u/demo-companion");
        await txt("Nhắn tin").click();
        await msg("Mình có thể xin lịch tàu không?");
      });
      await step("feed", async () => {
        await go("/community");
        await l(".tm-page-tabs").getByText("Đang theo dõi").click();
        await l(".tm-post").first().waitFor();
      });
    }
    if (i === 10) {
      await step("profile", async () => {
        await go("/profile");
        await click("Chỉnh sửa hồ sơ");
        await l("[name=displayName]").fill("Phúc Đặng");
        await click("Lưu hồ sơ");
        await txt("Phúc Đặng").waitFor();
      });
      await step("export", async () => {
        await go("/settings/privacy");
        const [file] = await Promise.all([
          p.waitForEvent("download"),
          click("Xuất dữ liệu cá nhân"),
        ]);
        assert.equal(file.suggestedFilename(), "tripmate-data.json");
        JSON.parse(await readFile(await file.path(), "utf8"));
        await file.delete();
      });
      await step("block", async () => {
        await go("/u/demo-ux9");
        await l('summary[aria-label="Tùy chọn hồ sơ"]').click();
        await click("Chặn");
        await l("dialog")
          .getByRole("button", { name: "Chặn", exact: true })
          .click();
        await pause(750);
      });
      await step("settings", async () => {
        await go("/settings");
        await txt("Sáng").click();
        await pause(300);
        assert.equal(await l("html").getAttribute("data-theme"), "light");
      });
      await step("logout", async () => {
        await click("Đăng xuất");
        await pause(1000);
        await go("/saved");
        await l("[name=email]").waitFor();
      });
    }
  }
  return { p, step, txt, group, check, go, click, l, pause, body, b, msg };
};
try {
  const ids = process.argv.slice(2).map(Number);
  if (!more && ids.includes(1)) {
    const a = await use(1);
    const c = await use(2);
    await a.step(again ? "waiting2" : "waiting", async () => {
      await a.pause(12000);
      people[1].visibleWithoutReload = (await a.body()).includes(
        again ? "Tài xế đang chờ" : "Mình đã đặt xe",
      );
    });
    await a.step(again ? "reload2" : "reload", async () => {
      await a.p.reload();
      await a
        .txt(
          again
            ? "Tài xế đang chờ cạnh hồ."
            : "Mình đã đặt xe, mọi người ra cổng nhé!",
        )
        .waitFor();
      await a.msg(again ? "Mình ra ngay" : "Đã nhận, chờ mình 5 phút");
    });
    await a.p.close();
    await c.p.close();
  }
  for (const i of ids.filter((i) => i > 2 || (more && i > 0))) {
    const a = await use(i);
    await a.p.close();
  }
} finally {
  await browser.close();
}
