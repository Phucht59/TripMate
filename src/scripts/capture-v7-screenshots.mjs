import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const chromePath =
  process.env.CHROME_PATH ||
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = process.argv[2] || 'http://127.0.0.1:4177';
const outDir = path.resolve(process.argv[3] || '../report/docs/v7/screenshots');
const debugPort = 9229;

fs.mkdirSync(outDir, { recursive: true });

const shots = [
  ['01-today-desktop-1440x900.png', '/#/today', 1440, 900],
  ['02-community-desktop-1440x900.png', '/#/community', 1440, 900],
  ['03-post-detail-desktop-1440x900.png', '/#/post/post_hoian', 1440, 900],
  ['04-explore-desktop-1440x900.png', '/#/explore', 1440, 900],
  ['05-place-detail-desktop-1440x900.png', '/#/place/pl_hoian', 1440, 900],
  ['06-trips-list-desktop-1440x900.png', '/#/trips', 1440, 900],
  ['07-day-planner-desktop-1440x900.png', '/#/trips/trip_danang/planner', 1440, 900],
  ['08-publication-snapshot-desktop-1440x900.png', '/#/publication/pub_hoian_3n2d', 1440, 900],
  ['09-living-guide-desktop-1440x900.png', '/#/guide/gd_dalat_3n2d', 1440, 900],
  ['10-saved-collections-desktop-1440x900.png', '/#/saved', 1440, 900],
  ['11-profile-desktop-1440x900.png', '/#/profile/phuc', 1440, 900],
  ['12-inbox-desktop-1440x900.png', '/#/inbox', 1440, 900],
  ['13-gallery-desktop-1440x900.png', '/#/gallery', 1440, 900],
  ['14-today-tablet-768x1024.png', '/#/today', 768, 1024],
  ['15-today-mobile-390x844.png', '/#/today', 390, 844],
  ['16-community-mobile-390x844.png', '/#/community', 390, 844],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const userDataDir = path.join(outDir, '_chrome_profile');
fs.rmSync(userDataDir, { recursive: true, force: true });

const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch (_) {}
    await sleep(250);
  }
  throw new Error('Could not connect to Chrome CDP');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async ready() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

try {
  const wsUrl = await getWsUrl();
  const cdp = new CDP(wsUrl);
  await cdp.ready();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  // Initial boot of Flutter Web CanvasKit
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Page.navigate', { url: `${baseUrl}/#/today` });

  // Wait until <flutter-view> exists and has painted
  for (let i = 0; i < 40; i++) {
    const check = await cdp.send('Runtime.evaluate', {
      expression: `Boolean(document.querySelector('flutter-view') || document.querySelector('flt-glass-pane'))`,
      returnByValue: true,
    });
    if (check.result?.value === true) break;
    await sleep(300);
  }
  await sleep(2500);

  for (const [file, route, w, h] of shots) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: w,
      height: h,
      deviceScaleFactor: 1,
      mobile: w < 680,
    });
    await cdp.send('Runtime.evaluate', {
      expression: `window.location.hash = ${JSON.stringify(route.replace(/^\/#/, '#'))}`,
    });
    await sleep(900);
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
    });
    const outFile = path.join(outDir, file);
    fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
    console.log(`Captured ${file} (${w}x${h}, ${Math.round(data.length * 0.75 / 1024)} KB)`);
  }

  cdp.close();
} finally {
  chrome.kill();
  await sleep(400);
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
