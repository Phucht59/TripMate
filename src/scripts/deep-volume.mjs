import {
  ids,
  call,
  post,
  op,
  save,
  end,
  fixture,
  state as s,
  out,
} from "./deep-common.mjs";
import { chromium } from "playwright-core";
const result = { pages: [], screens: [], comments: [], added: 0, errors: [] };
const topics = [
  "Cổng đến",
  "Gửi hành lý",
  "Chỗ ăn trưa",
  "Vé xe",
  "Dự phòng mưa",
  "Tiền phòng",
  "Giờ đón",
  "Góc chụp ảnh",
  "Quán ven sông",
  "Cổng lên tàu",
];
for (const i of ids) {
  const entries = await Promise.all(
    topics.map((v, j) =>
      post(i, "Thử phân trang " + i + " · " + v + " · " + (j + 1), {
        placeIds: [j % 2 ? "hoi-an" : "son-tra"],
      }),
    ),
  );
  result.added += entries.filter((x) => x.id).length;
  for (let j = 0; j < 4; j++)
    await call(i, "posts/" + s.posts[0] + "/comments", {
      operationId: op(),
      body: topics[j] + " · nhóm " + i,
      placeIds: [],
    });
}
for (const [key, path] of [
  ["pages", "community?mode=following"],
  ["comments", "posts/" + s.posts[0] + "/comments"],
]) {
  let cursor = "";
  const seen = new Set();
  do {
    const r = await call(
      2,
      path +
        (cursor ? (path.includes("?") ? "&" : "?") + "cursor=" + cursor : ""),
    );
    result[key].push(r.items.length);
    for (const x of r.items) {
      if (seen.has(x.id)) result.errors.push("duplicate " + key);
      seen.add(x.id);
    }
    cursor = r.nextCursor;
  } while (cursor && result[key].length < 15);
}
await save("volume", result);
await end();
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    baseURL: "http://127.0.0.1:4173",
    locale: "vi-VN",
  });
  p.setDefaultTimeout(18000);
  const l = (a) => p.locator(a);
  await p.goto("/auth");
  await l("[name=email]").fill(fixture.accounts[1]);
  await l("[name=password]").fill(fixture.password);
  await p.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await l(".tm-shell").waitFor();
  const shot = async (name) => {
    await p.waitForTimeout(650);
    await p.screenshot({ path: out + "/images/" + name + ".png" });
    result.screens.push({
      name,
      i: 2,
      width: 390,
      height: 844,
      route: new URL(p.url()).pathname,
      overflow: await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    });
  };
  await p.goto("/community");
  await l(".tm-post").first().waitFor();
  await Promise.all([
    p.waitForResponse((r) => r.url().includes("mode=following")),
    l(".tm-page-tabs button").last().click(),
  ]);
  await shot("emptyFollowing");
  result.uiPages = [await l(".tm-feed .tm-post").count()];
  for (let j = 0; j < 5; j++) {
    const more = l(".tm-feed").getByRole("button", {
      name: "Tải thêm",
      exact: true,
    });
    if (!(await more.isVisible())) break;
    await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().includes("/v1/community?") && r.url().includes("cursor="),
      ),
      more.click(),
    ]);
    await p.waitForTimeout(500);
    result.uiPages.push(await l(".tm-feed .tm-post").count());
    if (result.uiPages.at(-1)) break;
  }
  await shot("foundFollowing");
  await p.goto("/posts/" + s.posts[0]);
  await l(".tm-discussion-compose textarea").waitFor();
  await shot("longThread");
  console.log(result);
} finally {
  await save("volume", result);
  await b.close();
}
