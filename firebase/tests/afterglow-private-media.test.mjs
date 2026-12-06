import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from './browser/node_modules/playwright-core/index.mjs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, setDoc } from 'firebase/firestore';
import { startGateway } from '../afterglow-media/gateway.mjs';
import { processSocial } from '../publish-b09.mjs';

assert.match(process.env.TRIPMATE_PRIVATE_MEDIA_RUN ?? '', /^[a-f0-9]{32}$/, 'Run only through the isolated private media test script');

test('gateway enforces audience transitions for photo and video renditions', async () => {
  const projectId = 'demo-tripmate-foundation';
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
  const signup = async name => {
    const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: `${name}@tripmate.test`, password: 'TripMateFixtureOnly-2026', returnSecureToken: true }),
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  let server, browser, page;
  try {
    const owner = await signup('owner'), other = await signup('member');
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      for (const [path, data] of [
        ['catalog/current', { schema: 1, synthetic: true, releaseId: 'fixture', digest: 'fixture', sources: {} }],
        [`members/${owner.localId}`, { enabled: true, profileId: 'mira' }],
        [`members/${other.localId}`, { enabled: true, profileId: 'theo' }],
        ['profiles/mira', { status: 'active', releaseId: 'fixture', name: 'Synthetic author' }],
        ['profiles/theo', { status: 'active', releaseId: 'fixture', name: 'Synthetic reader' }],
      ]) await setDoc(doc(db, path), data);
    });
    server = await startGateway({ port: 7416, webPort: 7415 });
    assert.ok(process.env.TRIPMATE_FFMPEG_PATH);
    const video = execFileSync(process.env.TRIPMATE_FFMPEG_PATH, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=432x256:rate=24', '-t', '1.5', '-c:v', 'libx264', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'], { windowsHide: true, timeout: 10000 });
    const photo = readFileSync(new URL('../../app/assets/coastal/bay.webp', import.meta.url));
    const assets = [];
    for (const [kind, type, bytes] of [['image', 'image/webp', photo], ['video', 'video/mp4', video]]) {
      const response = await fetch('http://127.0.0.1:7416/v5/media/drafts?scope=0123456789abcdef0123456789abcdef', {
        method: 'POST', headers: { origin: 'http://127.0.0.1:7415', authorization: `Bearer ${owner.idToken}`, 'content-type': type }, body: bytes,
      });
      assert.equal(response.status, 200, await response.clone().text());
      assets.push({ ...(await response.json()), kind });
    }
    const actor = env.authenticatedContext(owner.localId).firestore();
    const submit = async (kind, payload) => {
      const op = doc(collection(actor, 'tripMeta')).id;
      const path = `users/${owner.localId}/socialIntents/${op}`;
      await setDoc(doc(actor, path), { status: 'pending', kind, issuedAt: Date.now(), payload });
      await env.withSecurityRulesDisabled(ctx => processSocial(ctx.firestore(), doc(ctx.firestore(), path)));
      return { ...(await getDocFromServer(doc(actor, path))).data(), op };
    };
    const draft = { post: null, base: null, title: 'Synthetic media story', body: 'Synthetic media content', image: null, attachment: null, trip: null, media: assets.map(a => a.id), audience: 'private' };
    const preview = await submit('preview', draft);
    assert.equal(preview.status, 'ready');
    const published = await submit('publish', { preview: preview.op, digest: preview.digest, audience: 'private' });
    assert.equal(published.status, 'confirmed');
    const post = published.post;
    const get = (token, id, variant) => fetch(`http://127.0.0.1:7416/v5/media/posts/${post}/${id}/${variant}`, {
      headers: { origin: 'http://127.0.0.1:7415', authorization: `Bearer ${token}` },
    });
    let version = 1;
    for (const audience of ['private', 'members', 'private']) {
      if (version > 1) {
        const edit = await submit('preview', { ...draft, post, base: `v${version - 1}`, audience });
        assert.equal(edit.status, 'ready');
        const result = await submit('publish', { preview: edit.op, digest: edit.digest, audience });
        assert.equal(result.status, 'confirmed');
      }
      if (audience === 'members') {
        browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
        page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        page.setDefaultTimeout(25000);
        await page.goto(`http://127.0.0.1:7415/#/community/post/${post}`);
        const placeholder = page.locator('flt-semantics-placeholder').first();
        await placeholder.waitFor({ state: 'attached' }); await placeholder.evaluate(node => node.click());
        await page.getByRole('button', { name: 'Fixture member', exact: true }).click();
        await page.getByRole('checkbox', { name: 'Video 2', exact: true }).click();
        await page.getByRole('button', { name: 'Load video', exact: true }).click();
        const player = page.locator('video[aria-label="Travel story video"]');
        await player.waitFor();
        await player.evaluate(async video => { video.muted = true; await video.play(); });
        await page.waitForFunction(() => document.querySelector('video[aria-label="Travel story video"]')?.currentTime > 0.1);
      } else if (version === 3) {
        await page.getByText('Post unavailable', { exact: true }).or(page.getByRole('group', { name: /^Post unavailable/ })).first().waitFor();
        await page.locator('video[aria-label="Travel story video"]').waitFor({ state: 'detached' });
      }
      for (const { id, kind } of assets) for (const variant of ['thumb', 'display']) {
        const own = await get(owner.idToken, id, variant);
        assert.equal(own.status, 200);
        const bytes = Buffer.from(await own.arrayBuffer());
        assert.ok(bytes.length > 0);
        assert.equal(own.headers.get('content-type'), variant === 'display' && kind === 'video' ? 'video/mp4' : 'image/webp');
        assert.equal(own.headers.get('cache-control'), 'private, no-store');
        const member = await get(other.idToken, id, variant);
        assert.equal(member.status, audience === 'members' ? 200 : 403);
        if (audience === 'members') assert.deepEqual(Buffer.from(await member.arrayBuffer()), bytes);
      }
      version++;
    }
    const removed = await submit('remove', { post, base: 'v3' });
    assert.equal(removed.status, 'confirmed');
    for (const { id } of assets) for (const variant of ['thumb', 'display']) {
      assert.equal((await get(owner.idToken, id, variant)).status, 403);
      assert.equal((await get(other.idToken, id, variant)).status, 403);
    }
  } catch (error) {
    if (page) console.error('Browser state:', await page.locator('body').ariaSnapshot());
    throw error;
  } finally {
    await browser?.close();
    if (server) await new Promise(resolve => server.close(resolve));
    await env.cleanup();
  }
});
