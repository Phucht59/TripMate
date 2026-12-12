import { createServer } from "vite";
import { spawn } from "node:child_process";
await import("./serve-beta2-demo-api.mjs");
const web = await createServer({
  root: "apps/web",
  server: { port: 4173, host: "127.0.0.1", strictPort: true },
});
await web.listen();
console.log("READY");
let code = 0;
for (const args of [
  "1 2 3 4",
  "5 6 7 8 9 10",
  "--again 1 2 3 4 5 6 8 9",
  "--more 3 4 2 1 6 7 8 10",
]) {
  const child = spawn(
    process.execPath,
    ["scripts/ux-ten.mjs", ...args.split(" ")],
    { windowsHide: true, stdio: "inherit" },
  );
  code = await new Promise((resolve) =>
    child.once("exit", (c) => resolve(c ?? 1)),
  );
  if (code) break;
}
await web.close();
process.exit(code);
