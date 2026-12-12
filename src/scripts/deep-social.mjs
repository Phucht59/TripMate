import {
  op,
  ids,
  A,
  call,
  put,
  post,
  ticket,
  state as s,
  save,
  end,
  send,
} from "./deep-common.mjs";
s.start = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh",
}).format(new Date());
const topics = [
  "Cuối tuần nhóm mình đi 5 ngày từ Đà Nẵng tới Huế. Ai đi cùng?",
  "Phố cổ lên đèn, nên đi bộ từ bờ sông lúc 17h.",
  "Mình lưu Sơn Trà để đón bình minh nhé.",
  "Mình chia ngày 1 ở Đà Nẵng, hai ngày tiếp theo Hội An.",
  "Dành một buổi đi Đại Nội, đừng đặt trùng giờ ăn nhé.",
  "Ngân sách chung 15 triệu có đủ cho cả nhóm?",
  "Mình tổng hợp các điểm ăn tối cho mọi người.",
  "Lần đầu đi Huế, cho mình xin lịch của nhóm.",
  "Nếu mưa mình đổi biển thành bảo tàng nhé.",
  "Mình sẽ ghi lại các điểm đã ghé và chụp ảnh.",
];
s.posts = [];
s.story = null;
const summary = [];
for (const i of ids) {
  const v = await call(i, "account");
  const h = A[i].handle;
  await call(i, "account/onboarding", {
    handle: h,
    displayName: v.profile.displayName,
    tastes: ["Văn hóa", "Cà phê", "Thiên nhiên"],
  });
  await call(i, "profiles/" + h);
  const next = i === 10 ? 1 : i + 1;
  await put(next, "profiles/" + h + "/follow", { enabled: true });
  const k = op();
  const photo = i === 2 ? await ticket(i, k) : null;
  const p = await post(i, topics[i - 1], {
    operationId: k,
    placeIds: [i % 2 ? "son-tra" : "hoi-an"],
    ...(photo && { kind: "photo", mediaIds: [photo.id] }),
  });
  s.posts.push(p.id);
  const path = "posts/" + p.id;
  if (photo) await call(next, path + "/media/" + photo.id);
  const comment = [
    "Cho mình đăng ký, mình sẽ chụp ảnh.",
    "Mình sẽ lưu điểm này.",
    "Mình xếp vào ngày đầu nhé.",
    "Nhớ chừa giờ di chuyển.",
    "Mình dự trù thêm tiền vé.",
    "Tính cả xe chưa bạn?",
    "Có quán nào gần phố cổ không?",
    "Mình gửi bạn bản sao sau nhé.",
    "Đồng ý, mình theo dõi thời tiết.",
    "Để mình mở album chung.",
  ][i - 1];
  await call(next, path + "/comments", {
    operationId: op(),
    body: comment,
    placeIds: [],
  });
  await call(i, path + "/comments", {
    operationId: op(),
    body: "Cảm ơn bạn, mình sẽ cập nhật trong nhóm.",
    placeIds: [],
  });
  const replies = await call(next, path + "/comments");
  await put(next, "saved/post/" + p.id, { enabled: true });
  const saved = await call(next, "saved/post/" + p.id);
  const notices = await call(i, "notifications");
  summary.push({
    i,
    name: v.profile.displayName,
    topic: topics[i - 1],
    next,
    comment,
    count: replies.items?.length,
    saved: saved.enabled,
    noticeTypes: notices.items.map((x) => x.type),
  });
}
await save("interactions", summary);
const k = op(),
  ticket1 = await ticket(2, k);
s.story = (
  await call(2, "stories", {
    operationId: k,
    photoId: ticket1.id,
    caption: "Hẹn bên sông Hoài",
  })
).id;
if (s.story) {
  await call(3, "stories");
  await call(3, "stories/" + s.story + "/photo");
  await call(3, "stories/" + s.story + "/reply", {
    operationId: op(),
    messageId: op(),
    text: "Hẹn bạn lúc 17 giờ",
  });
}
const results = {};
for (const q of [
  "son tra",
  "Sơn Trà",
  "Huế",
  "Hội An",
  "hoi an",
  "Đà Nẵng",
  "",
])
  results[q] = (
    await call(3, "places?query=" + encodeURIComponent(q))
  ).items?.map((x) => [x.id, x.name, x.coordinates]);
for (const i of [3, 7, 8, 10])
  await put(i, "places/hoi-an/review", {
    stars: i % 2 ? 5 : 4,
    text: topics[i - 1],
  });
await put(3, "places/hoi-an/review", {
  stars: 4,
  text: "Đẹp nhưng khá đông vào buổi tối.",
});
results.reviews = (await call(8, "places/hoi-an/reviews")).items.map((r) => [
  r.author.handle,
  r.stars,
]);
await call(3, "places/hoi-an");
const c = await call(3, "saved-collections", {
  operationId: op(),
  title: "Miền Trung cùng nhóm",
});
for (const id of ["son-tra", "hoi-an"]) {
  await put(3, "saved/place/" + id, { enabled: true, collectionId: c.id });
  await put(1, "saved/" + id, { enabled: true });
  await call(1, "saved/" + id);
}
await call(3, "saved-collections");
await call(3, "saved");
await call(7, "community?feed=following");
await call(1, "capabilities");
await save("discovery", results);
const dm = await call(8, "inbox", { handle: A[7].handle });
await send(8, dm.id, "Gửi mình địa điểm hẹn với", {
  type: "place",
  id: "hoi-an",
});
await call(7, "inbox?box=waiting");
await call(7, "inbox/" + dm.id + "/accept", {});
await send(7, dm.id, "Hẹn ở phố cổ lúc 17 giờ.");
await end();
