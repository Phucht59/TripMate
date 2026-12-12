import {
  op,
  ids,
  A,
  call,
  put,
  state as s,
  save,
  end,
  send,
  date,
  t,
  plan,
  base,
  apply,
} from "./deep-common.mjs";
import assert from "node:assert/strict";
const create = {
  operationId: op(),
  title: "Miền Trung cùng nhau · 5N4Đ",
  destination: "Đà Nẵng · Hội An · Huế",
  timezone: "Asia/Ho_Chi_Minh",
  startDate: s.start,
  endDate: date(4),
  savedPlaceIds: ["son-tra"],
};
s.trip = (await call(1, "trips", create)).id;
assert(s.trip);
assert.equal((await call(1, "trips", create)).id, s.trip);
s.thread = (await call(1, "inbox", { tripId: s.trip })).id;
const inbox = "inbox/" + s.thread;
const lines = [
  "Mình gửi lịch nhóm, mọi người xác nhận nhé.",
  "Sáng ngày 2 mình chụp ảnh.",
  "Đề xuất ghé Hội An lúc chiều muộn.",
  "Để mình nhập các điểm dừng.",
  "Mình kiểm tra giờ trùng.",
  "Mình chia chi phí xe, phòng và vé.",
  "Mình đặt bàn ăn tối.",
  "Mình sẽ xem lịch và lưu bản riêng.",
  "Mình lo phương án dự phòng nếu mưa.",
  "Mình ghi kỷ niệm cho cả nhóm.",
];
for (const i of ids.slice(1)) {
  const role = [4, 5, 9].includes(i)
    ? "EDITOR"
    : i === 8
      ? "VIEWER"
      : "COMPANION";
  const invite = await call(1, t() + "/invites", {
    operationId: op(),
    handle: A[i].handle,
    role,
  });
  const notice = (await call(i, "notifications?mode=unread")).items.find(
    (x) => x.href === "/invites/" + invite.id,
  );
  if (notice) await put(i, "notifications/" + notice.id + "/read", {});
  await call(i, "invites/" + invite.id);
  await call(i, "invites/" + invite.id + "/accept", {});
  await put(1, inbox + "/members/" + A[i].handle, { enabled: true });
}
for (const i of ids)
  await send(
    i,
    s.thread,
    lines[i - 1],
    i === 1
      ? { type: "trip", id: s.trip }
      : i === 3
        ? { type: "place", id: "hoi-an" }
        : null,
  );
const group = await call(1, inbox);
const members = await call(1, t() + "/members");
await save("group", {
  members: members.items,
  chat: group.members,
  messages: (await call(8, inbox + "/messages")).items,
});
await apply(3, "suggest", { placeId: "hoi-an" });
const suggestion = (await call(4, t() + "/suggestions")).items[0];
await apply(4, "accept-suggestion", { suggestionId: suggestion.id });
const seed = (await plan()).activities;
const days = [
  [
    "08:00 Đón nhóm tại sân bay Đà Nẵng",
    "09:30 Gửi hành lý tại khách sạn",
    "11:30 Ăn mì Quảng",
    "14:00 Tham quan bán đảo Sơn Trà",
    "19:30 Đi bộ cầu Rồng",
  ],
  [
    "05:45 Đón bình minh Mỹ Khê",
    "08:30 Nhận xe và trả phòng",
    "10:00 Tham quan Ngũ Hành Sơn",
    "14:30 Nhận phòng Hội An",
    "17:00 Dạo phố cổ Hội An",
  ],
  [
    "07:00 Ăn sáng tại chợ Hội An",
    "09:00 Đạp xe làng rau Trà Quế",
    "12:00 Ăn cao lầu",
    "15:30 Uống cà phê ven sông",
    "18:30 Thả hoa đăng sông Hoài",
  ],
  [
    "06:30 Trả phòng và lên xe đi Huế",
    "09:00 Nghỉ ở Lăng Cô",
    "11:30 Ăn bún bò Huế",
    "14:00 Tham quan Đại Nội",
    "19:00 Đi bộ cầu Trường Tiền",
  ],
  [
    "07:30 Ăn sáng và gửi hành lý",
    "09:00 Ghé chùa Thiên Mụ",
    "11:30 Cơm hến và mua quà",
    "14:00 Lấy hành lý ra sân bay",
    "16:30 Kết thúc ở Phú Bài",
  ],
];
const notes = [
  "Tập trung trước giờ hẹn 10 phút",
  "Đi theo cặp, điểm danh trước khi rời đi",
  "Khôi ứng tiền, nhớ giữ hóa đơn",
  "Nếu trời mưa sẽ đổi sang điểm trong nhà",
  "Gửi vị trí về nhóm trước khi tách đoàn",
];
const rows = days.flatMap((list, d) =>
  list.map((x, j) => {
    const placeId =
      d === 0 && j === 3 ? "son-tra" : d === 1 && j === 4 ? "hoi-an" : null;
    return {
      stopId:
        seed.find((a) => a.placeId === placeId)?.id || "day" + d + "stop" + j,
      fields: {
        date: date(d),
        time: x.slice(0, 5),
        title: x.slice(6),
        sharedNote: notes[j],
        dayIndex: null,
        placeId,
      },
      privateNote: "Riêng Mai " + d + "-" + j,
    };
  }),
);
for (const row of rows)
  assert.equal((await apply(4, "save-stop", row)).http, 200);
const change = (idx, title, time) => ({
  ...rows[idx],
  privateNote: "",
  fields: { ...rows[idx].fields, title, time },
});
const rev = (await plan()).trip.revision;
const changes = [
  change(3, "Ghé Sơn Trà sau bữa trưa", "14:15"),
  change(7, "Nếu mưa ghé Bảo tàng Điêu khắc Chăm", "10:15"),
];
const concurrent = await Promise.all(
  changes.map((row, k) =>
    call(
      k ? 9 : 5,
      t() + "/apply",
      { action: "save-stop", baseRevision: rev, operationId: op(), ...row },
      "POST",
      [200, 409],
    ),
  ),
);
for (const [k, r] of concurrent.entries())
  if (r.http !== 200) await apply(k ? 9 : 5, "save-stop", changes[k]);
const overlap = await apply(
  5,
  "save-stop",
  change(2, "Ăn mì Quảng", "09:30"),
  [200, 409, 422],
);
const pair = (await plan()).activities.filter(
  (r) => r.date === s.start && r.time === "09:30",
);
await save("collision", { concurrent, overlap, pair });
await apply(5, "save-stop", rows[2]);
await apply(9, "save-stop", {
  ...change(14, "Thuyền dự phòng", "20:00"),
  stopId: "backup",
});
await apply(9, "remove-stop", { stopId: "backup" });
await apply(
  9,
  "save-stop",
  { ...rows[0], fields: { ...rows[0].fields, date: date(5) } },
  422,
);
const short = await apply(
  1,
  "dates",
  { startDate: s.start, endDate: date(3) },
  422,
);
await apply(1, "dates", { startDate: date(1), endDate: date(5) });
const shifted = await plan();
await apply(1, "dates", { startDate: s.start, endDate: date(4) });
const final = await plan(),
  viewer = await plan(8);
await save("schedule", {
  rows: final.activities.sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  ),
  viewer: viewer.activities?.length,
  short: short.http,
  shifted: shifted.activities.every((x) =>
    rows.some(
      (a) =>
        a.stopId === x.id &&
        Date.parse(x.date) - Date.parse(a.fields.date) === 86400000,
    ),
  ),
  notesMai: Object.keys((await call(4, t() + "/private")).stopNotes).length,
  notesLinh: Object.keys((await call(1, t() + "/private")).stopNotes).length,
});
await apply(8, "save-stop", rows[0], [403, 404]);
await call(8, t() + "/expenses/overview", null, "GET", [403, 404]);
await end();
