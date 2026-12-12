import {
  op,
  A,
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
} from "./deep-common.mjs";
const before = await read("money"),
  payments = [];
const summary = () => call(1, t() + "/expenses/overview");
let overview = await summary();
while (overview.split.length && payments.length < 20) {
  const transfer = overview.split[0],
    i = Number(Object.keys(A).find((k) => A[k].uid === transfer.from));
  const result = await call(i, t() + "/settlements", {
    ...transfer,
    operationId: op(),
  });
  payments.push({ i, transfer, status: result.http });
  if (payments.length === 1)
    await call(
      i,
      t() + "/settlements",
      { ...transfer, operationId: op() },
      "POST",
      409,
    );
  if (result.http !== 200) break;
  overview = await summary();
}
await save("settled", {
  payments,
  remaining: overview.split,
  actual: overview.actual,
});
const row = (await read("actual"))[2];
const { id, ...fields } = row;
const data = await apply(5, "save-stop", {
  stopId: id,
  fields: { ...fields, time: "09:30" },
  privateNote: "",
});
await call(5, "operations/" + data.operationId);
await call(
  5,
  "trips/edits",
  { operationId: op(), baseRevision: 1 },
  "POST",
  404,
);
await end();
