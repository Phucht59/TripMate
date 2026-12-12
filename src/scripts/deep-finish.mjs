import {
  op,
  A,
  ids,
  call,
  put,
  read,
  state as s,
  save,
  end,
  t,
  plan,
  base,
  apply,
  ticket,
  post,
} from "./deep-common.mjs";
const result = {};
const { id, ...fields } = (await read("actual"))[2];
await apply(5, "save-stop", { stopId: id, fields, privateNote: "" });
const group = "inbox/" + s.thread;
result.roundtrip = [];
for (const i of ids) {
  const path = "posts/" + s.posts[i - 1],
    other = i === 10 ? 1 : i + 1;
  const [item, comments, saved, feed, chat] = await Promise.all([
    call(other, path),
    call(other, path + "/comments"),
    call(other, "saved/post/" + s.posts[i - 1]),
    call(other, "community?mode=following"),
    call(other, group + "/messages"),
  ]);
  result.roundtrip.push({
    author: i,
    reader: other,
    comments: comments.items.length,
    saved: saved.available,
    inFeed: feed.items.some((e) => e.id === s.posts[i - 1]),
    messages: chat.items.length,
    guide: chat.items.find((x) => x.attachment?.type === "guide")?.attachment
      .available,
  });
}
const collection = await call(8, "saved-collections", {
  operationId: op(),
  title: "Dự định năm sau",
});
await put(8, "saved/guide/" + s.guide, {
  enabled: true,
  collectionId: collection.id,
});
await put(8, "saved/guide/" + s.guide, { enabled: false });
await put(8, "saved/place/hoi-an", { enabled: true });
const cp = "trips/" + s.copyTrip;
await call(8, cp + "/apply", {
  action: "append-saved",
  operationId: op(),
  baseRevision: 1,
  placeIds: ["hoi-an"],
});
result.copyCount = (await call(8, cp)).activities.length;
result.originalCount = (await plan()).activities.length;
const draft = {
  operationId: op(),
  title: "Một buổi ở Hội An",
  destination: "Hội An",
  summary: "Dạo phố cổ",
  tips: "Đi bộ",
  itinerary: [{ label: "Chiều", placeIds: ["hoi-an"] }],
  visibility: "members",
};
const g = await call(7, "guides", draft);
const gp = "guides/" + g.id;
await call(7, "guides", {
  ...draft,
  operationId: op(),
  guideId: g.id,
  tips: "Đi bộ sau 16 giờ",
});
result.version = (await call(3, gp)).version;
await call(3, "guides?query=" + encodeURIComponent("Hội An"));
await call(7, gp, null, "DELETE");
await call(3, gp, null, "GET", 404);
const privatePost = await post(9, "Mã màu áo dự phòng", {
  visibility: "private",
});
const followers = await post(9, "Hẹn nhóm theo dõi ở cửa nam", {
  visibility: "followers",
});
await call(9, "posts/" + privatePost.id);
await call(10, "posts/" + privatePost.id, null, "GET", 404);
await call(10, "posts/" + followers.id);
await put(10, "profiles/" + A[9].handle + "/follow", { enabled: false });
await call(10, "posts/" + followers.id, null, "GET", 404);
await call(10, "account/reports", {
  type: "post",
  operationId: op(),
  targetId: s.posts[1],
  reason: "Kiểm tra hàng chờ kiểm duyệt",
});
await call(10, "posts/" + privatePost.id, null, "DELETE", 404);
await call(9, "posts/" + privatePost.id, null, "DELETE");
await call(9, "posts/" + followers.id, null, "DELETE");
await put(10, "profiles/" + A[9].handle + "/block", { enabled: true });
await call(9, "profiles/" + A[10].handle, null, "GET", 404);
await call(10, "profiles/" + A[9].handle, null, "GET", 404);
await put(10, "profiles/" + A[9].handle + "/block", { enabled: false });
await call(10, "profiles/" + A[9].handle);
const media = await ticket(2, op());
await call(2, "media/" + media.id, null, "DELETE", 503);
await call(10, "account/deletion");
await call(10, "account/export", null, "GET", 422);
const exp = await call(10, "account/export?group=profile");
result.exportKeys = Object.keys(exp);
await call(6, "trips");
await put(1, t() + "/members/" + A[8].uid, { role: "COMPANION" });
await call(8, t() + "/expenses/overview");
await put(1, t() + "/members/" + A[8].uid, {
  role: null,
  removeFromChat: true,
});
await call(8, t(), null, "GET", 404);
result.chatAfterRevoke = (
  await call(8, group + "/messages", null, "GET", 404)
).http;
await put(1, group + "/members/" + A[8].handle, { enabled: false });
result.chatAfterRemove = (
  await call(8, group + "/messages", null, "GET", 404)
).http;
await call(1, t() + "/transfer", { ...(await base()), uid: A[4].uid });
result.old = (await plan()).role;
result.new = (await plan(4)).role;
await apply(4, "state", { state: "CLOSED" });
await apply(5, "save-stop", { stopId: id, fields, privateNote: "" }, 403);
await apply(4, "state", { state: "OPEN" });
await call(4, t() + "/transfer", { ...(await base()), uid: A[1].uid });
result.owner = (await plan()).role;
await call(
  8,
  cp,
  { operationId: op(), baseRevision: (await call(8, cp)).trip.revision },
  "DELETE",
);
await call(8, cp, null, "GET", 404);
await save("final", result);
await end();
