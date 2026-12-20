import {
  op,
  A,
  call,
  put,
  post,
  ticket,
  state as s,
  save,
  end,
  send,
  t,
  plan,
  base,
  apply,
  date,
} from "./deep-common.mjs";
import assert from "node:assert/strict";
const e = t() + "/expenses",
  overview = (i) => call(i, e + "/overview"),
  log = {};
await put(1, t() + "/budget", {
  ...(await base()),
  amount: 15000000,
  currency: "VND",
});
const expenses = [
  [6, 2700000, "Di chuyển", "Xe Đà Nẵng – Huế"],
  [1, 8100000, "Lưu trú", "4 đêm phòng nhóm"],
  [7, 1350001, "Ăn uống", "Bữa tối phố cổ"],
  [5, 1800000, "Vé tham quan", "Vé Đại Nội"],
  [2, 12.35, "Khác", "Ứng dụng bản đồ", "USD"],
  [6, 550000, "Mua sắm", "Quà riêng", "VND", true],
];
for (const [
  i,
  originalAmount,
  category,
  note,
  currency = "VND",
  personal = false,
] of expenses) {
  const input = {
    ...(await base()),
    originalAmount,
    category,
    note,
    currency,
    visibility: personal ? "private" : "shared",
    splitWith: currency === "USD" ? [A[2].uid, A[1].uid] : [],
  };
  const result = await call(i, e, input);
  assert(result.id);
  if (i === 7) {
    const replay = await call(i, e, input);
    log.sameReceipt = result.id === replay.id;
    await call(i, e, { ...input, originalAmount: 1 }, "POST", 409);
  }
}
const spare = {
  ...(await base()),
  originalAmount: 90000,
  category: "Khác",
  note: "Giữ xe",
  currency: "VND",
  visibility: "shared",
  splitWith: [],
};
const temp = await call(6, e, spare);
await call(6, e, {
  ...spare,
  ...(await base()),
  expenseId: temp.id,
  expectedVersion: 1,
  originalAmount: 80000,
});
await call(
  6,
  e + "/" + temp.id,
  { ...(await base()), visibility: "shared", expectedVersion: 2 },
  "DELETE",
);
log.owner = await overview(1);
log.personal = (await overview(6)).actual;
log.common = (await call(6, e)).items;
log.mine = (await call(6, e + "?visibility=private")).items.length;
log.other = (await call(1, e + "?visibility=private")).items.length;
await save("money", log);
const stops = (await plan()).activities.sort((a, b) =>
  (a.date + a.time).localeCompare(b.date + b.time),
);
await save("actual", stops);
const visits = [];
for (const [j, i] of [10, 2, 3, 4, 5].entries()) {
  const stop = stops[j * 5 + 3];
  const early =
    stop.date >
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
      new Date(),
    );
  if (early) await apply(i, "check-in", { stopId: stop.id }, 422);
  for (let attempt = 0; attempt < 2; attempt++)
    await apply(i, "check-in", { stopId: stop.id, confirmedEarly: early });
  const memories = (await call(i, "memories")).items.filter(
    (x) => x.tripId === s.trip && x.stopId === stop.id,
  );
  const m = memories[0];
  assert(m);
  let mediaIds = [];
  if (j < 2) {
    let item = await ticket(i, s.trip, "trip", 0, i === 2 ? 409 : 200);
    if (item.http === 409) item = await ticket(i, s.trip, "trip", 1);
    if (item.id) mediaIds.push(item.id);
  }
  const path = "memories/" + m.id;
  await put(i, path, { note: "Kỷ niệm riêng ngày " + (j + 1), mediaIds });
  if (mediaIds.length) {
    await call(i, path + "/media/" + mediaIds[0]);
    await call(1, path + "/media/" + mediaIds[0], null, "GET", 404);
  }
  visits.push({
    i,
    count: memories.length,
    scheduled: stop.date,
    visited: new Date(m.visitedAt).toISOString(),
    title: m.title,
    photos: mediaIds.length,
  });
}
await save("visits", visits);
const preview = await call(1, t() + "/share/preview?schedule=1");
const guide = await call(1, t() + "/share/guide", {
  includeSchedule: true,
  ...(await base()),
  summary: "Năm ngày từ Sơn Trà qua phố cổ đến cố đô Huế.",
  tips: "Đi sớm và dành thời gian nghỉ giữa chặng.",
  visibility: "public",
});
s.guide = guide.id;
const detail = await call(8, "guides/" + guide.id);
const shared = await post(
  1,
  "Lịch 5 ngày 4 đêm của nhóm mình, mời mọi người tham khảo.",
  { kind: "trip", guideId: guide.id, placeIds: ["son-tra", "hoi-an"] },
);
s.shared = shared.id;
await send(1, s.thread, "Đây là cẩm nang của cả nhóm.", {
  type: "guide",
  id: guide.id,
});
await put(8, "saved/guide/" + guide.id, { enabled: true });
s.copyGuide = (
  await call(8, "trips/copy", {
    operationId: op(),
    guideId: guide.id,
    startDate: date(14),
    version: detail.version,
  })
).id;
s.copyTrip = (await call(8, t() + "/copy", { operationId: op() })).id;
const compare = {
  preview,
  guide: detail,
  fromGuide: await call(8, "trips/" + s.copyGuide),
  fromTrip: await call(8, "trips/" + s.copyTrip),
};
await save("copies", compare);
const sorted = (rows) =>
  rows
    .map(({ title, time, placeId, dayIndex }) => [
      dayIndex,
      time,
      title,
      placeId,
    ])
    .sort();
assert.equal(stops.length, 25);
assert.deepEqual(sorted(compare.fromGuide.activities), sorted(stops));
assert.deepEqual(sorted(compare.fromTrip.activities), sorted(stops));
assert.equal(detail.itinerary.length, 5);
assert(
  detail.itinerary
    .flatMap((day) => day.stops)
    .every((x) =>
      Object.keys(x).every((k) => ["time", "title", "placeId"].includes(k)),
    ),
);
await end();
