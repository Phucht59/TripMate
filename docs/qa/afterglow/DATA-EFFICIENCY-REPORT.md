# Afterglow data efficiency report

The Trips list listens to the first 20 owner trip headers while visible, then performs a fresh bounded list read on each authoritative snapshot. Each additional page explicitly loaded now has its own listener of at most 20 headers; a changed page resets the list to its first page. Each potentially active trip may require three server document reads per confirmation attempt (header, plan, header recheck), with up to three attempts when revisions race. These are code-path bounds, not measurements of billed Firestore reads. Chrome and Edge verified that an owner change to a first-page trip during a simulated browser disconnection appears after reconnection (`.local/afterglow-trip-list-reconnect/{chrome,edge}/`). Chrome also loaded a second page from 24 synthetic owner headers and verified an online ownership change removes the stale row and resets to page one (`.local/afterglow-trip-list-older-live/chrome-measured/`). The observed logical trip-query targets were 1 with page one, 2 with page two, 1 after its change and 0 after leaving Trips (3 adds, 3 removes, peak 2). The listener was fully torn down at navigation. These WebChannel target counts do not establish billed document reads or cost. Page-two reconnection, later pages, production-scale traffic, actual reads and cost remain unmeasured.

## Inline guide bookmarks

The guide-filter list now queries exact account bookmark IDs in groups of at most 20. The first 20 rendered guides therefore use one bounded query rather than 20 individual gets; further groups each use another query. Only matched bookmark documents are returned, so the result does not depend on Saved pagination. Opening a guide and returning still rechecks its individual bookmark. These counts follow the source code; billed reads, transport bytes and representative latency have not been measured. Chrome and Edge verified multiple guide statuses and save/unsave persistence using the local emulator (`.local/afterglow-guide-batch-multiple/{chrome,edge}/receipt.json`). A read-only emulator check of 25 absent synthetic IDs verified the 20/5 query boundary and denied cross-account and over-limit queries (`.local/afterglow-evidence/bookmark-batch-readonly.log`); its single timing includes denial checks and is not a performance benchmark.

## Destination story recovery

An isolated destination page loaded three catalog collections, then two simulated Firestore failures interrupted the story query. Chrome and Edge reached the retry state; pressing Retry restored the attached story without another catalog collection query. The receipts count three destination/guide/place collection query targets, not billed reads or server work: `.local/afterglow-shared-offline/20261206-115838-451/chrome/receipt.json` and `.local/afterglow-shared-offline/20261206-115905-684/edge/receipt.json`. Successful recovery therefore avoids repeating catalog loading in this transient-error path.

New story publications and catalog-seeded posts copy the current `{kind, id, version}` attachment reference, or `null`, onto `posts/{post}` in the same transaction as the version pointer. A destination page of up to 12 posts can therefore skip up to 12 version-document reads when checking attachments. Headers predating this projection retain the existing authorized version-read fallback, so the saved reads depend on how many legacy posts remain in the first page. The nested attachment field is exempt from automatic single-field indexing; no composite index uses it. A unit test verifies zero version callbacks for projected headers and the legacy fallback, while the isolated ten-test social Emulator verifies publish, edit-clear, current-version authorization and disabled-author denial (`.local/afterglow-social-emulator/20261206-133120-847/receipt.json`). These are code-path/read-target bounds, not billed-read, latency or cost measurements; the page still reads the post headers and representative production workloads remain unmeasured.

Visible bookmark controls in the same repository share one membership stream through `_SavedCoordinator`, and release it when the last control leaves the tree. This replaces one Dart membership subscription per bookmark control with one per active repository; bookmark documents remain individually observed so another tab can update each visible control. A widget test mounted two community feeds and verified one active membership stream, retry after revocation, and teardown. This is a source-level subscription count, not a measured change in billed reads, because the Firestore client can multiplex identical document targets. Browser recovery and cross-session behavior are documented in [functional QA](FUNCTIONAL-QA.md#saved-membership-recovery).

## Fixture cold open

Measured on Windows with an AMD Ryzen 5 5500U, about 16 GB RAM and Chrome 158.0.8127.108. Two static servers on loopback served Flutter release builds. The baseline was the B14 Web V1 release from the start of this workspace. Both releases used the same running Auth and Firestore emulators, the reviewed Singapore fixture and the fixture owner. The local fixture includes activity generated during QA and does not represent a production traffic or data distribution.

Each of seven paired samples started a new Chrome process and browser context, with the viewport at 1440 × 900, service workers blocked and reduced motion enabled. The first timer ends when the fixture login button is available. The second starts at the fixture login action and ends when the Today refresh control is available. The p95 is the nearest-rank statistic, which is the largest observed value at this sample size.

| Local fixture measure | Baseline | Afterglow with photo uploads |
| --- | ---: | ---: |
| Login available, p50 / p95 | 1,096 / 1,744 ms | 1,279 / 1,515 ms |
| Sign-in to Today control, p50 / p95 | 434 / 571 ms | 501 / 606 ms |
| Same-origin responses observed by end of capture | 16 | 26–30 |
| Response `Content-Length` sum | 11,395,563 bytes | 11,321,944–11,575,678 bytes |
| Uncompressed `main.dart.js` | 3,623,468 bytes | 3,957,459 bytes |
| Chromium CanvasKit WASM | 5,463,539 bytes | 5,463,539 bytes |

The Afterglow login median rose by 183 ms and sign-in-to-Today by 67 ms in this lab. JavaScript grew by 333,991 bytes with the added routes and workflows. The browser sample ends around a UI checkpoint, so late responses can be missing. Same-origin header totals omit Firebase endpoint payloads and do not measure LCP, INP, internet transfer, or billed egress.

An earlier seven-run Afterglow capture included two unused fonts requested by CanvasKit. The Afterglow manifest now omits those two families, removing 969,156 bytes of font payload from the observed startup request set. The retained Afterglow Inter file is 365,544 bytes, compared with 517,492 bytes for the original Inter file. The build preserves the original font's 1,081 mapped code points and variable weight axis while fixing its optical size. Other entry points retain the original manifest and font families.

### Reproduce

Run the preserved Web V1 fixture release on port 7414 and the current `-WithMedia` Afterglow release on port 7415 with the same emulator session. Run the two captures sequentially so that one Chrome process is measuring at a time. Receipts for the published sample are in `.local/afterglow-benchmark-final/`.

```powershell
. ./.local/activate.ps1
foreach ($sample in 1..7) {
  node firebase/tests/browser/afterglow.mjs 7414 ".local/afterglow-benchmark/baseline-$sample" baseline --cold-only
  if ($LASTEXITCODE) { throw 'Baseline sample failed' }
  node firebase/tests/browser/afterglow.mjs 7415 ".local/afterglow-benchmark/afterglow-$sample" afterglow --cold-only
  if ($LASTEXITCODE) { throw 'Afterglow sample failed' }
}
```

## Photo storage and retrieval

A 148,912-byte licensed Marina Bay source produced a 142,624-byte display WebP and 15,250-byte thumbnail. The thumbnail transfers about one tenth of the display image on the Community card. The two renditions total 157,874 bytes on disk for this image. The original upload is discarded after normalization. A small ordered reference and dimensions are stored in Firestore instead of image bytes. Private media responses use `no-store`; the gateway checks current membership and story visibility on every fetch. The same image can be published from different drafts with independent ownership and deletion, at the cost of storing separate rendition pairs.

The photo tests confirm actual decoding, metadata removal and expired object removal. The browser path exercises the recognized file, private draft thumbnail, publication and member read after reauthentication. [Preview and test setup](STATUS.md#local-photo-uploads)

The video check uploaded a generated 1.5-second clip and the member fetched a 65,952-byte MP4 only after selecting **Load video**. The poster is fetched separately. This capture verifies on-demand transport and local decoding for one short clip. It does not estimate typical video upload, encoding cost or duration at the configured limit. The cold-open table above predates the optional video build.

## Desktop offline storage

The offline shell build caches one CanvasKit renderer variant. The initial Chrome allowlist covered 44 files totaling 18,665,181 uncompressed bytes on disk. The final Chrome allowlist contained 42 files totaling 13,115,667 bytes, about 30% smaller. The browser vault test measured a 38-byte synthetic payload as 66 encrypted bytes with a separate 55-byte encrypted grant. Its sampled correct-passphrase unlock took 132 ms. These figures measure static output and a bounded storage test. Representative itinerary sizes and cold-cache bandwidth remain open. [Browser QA commands](FUNCTIONAL-QA.md)

## Real-account enrollment and review samples

On 2026-12-06, the isolated Auth and Firestore Emulators ran on loopback under the non-demo test audience `tripmate-production-qa`. The host was Windows (`win32 10.0.26300`) with Node 24.19.0, an AMD Ryzen 5 5500U and 15.3 GiB RAM. Seven sequential verified synthetic accounts each committed one atomic batch containing `members/{uid}`, `profiles/{handle}` and `recipientDirectory/{handle}`. The timer covered only the Firestore SDK batch call through server acknowledgment; email verification, Auth setup and UI time are excluded.

| Local Firestore operation | Samples | Logical document operations | p50 | p95 nearest-rank |
| --- | ---: | --- | ---: | ---: |
| Enrollment commit | 7 sequential batches | 3 writes per account (member, profile, directory) | 33.19 ms | 149.64 ms |
| Review save transaction | 7 sequential changes to one review | 1 transaction read + 1 document write per change | 39.53 ms | 72.01 ms |

For both seven-sample workloads the nearest-rank p95 is the maximum observation. The first enrollment includes a cold emulator connection. Review transactions update one document serially; no concurrent clients contend on the document. The same run exercised verification codes, password reset, unverified-write denial, duplicate-handle denial and review access/validation rules. These are small local protocol checks, not production performance estimates. They do not measure billed Rules reads, request payload bytes, stored/index bytes, egress or cost. Reproduce with `scripts/test-registration-flow.ps1`; receipt: `.local/afterglow-registration-flow/20261206-182816-774/receipt.json`.

## Measurements still required

The Inbox directory performs one current-release lookup and one cursor query after a 220 ms input debounce. The query returns at most 12 compact name records. Opening the result rechecks the canonical profile. Conversation rows resolve names in a single query per page and keep the handle if that projection cannot be read. The composer preview issues one scoped post-header read, with the photo thumbnail fetched separately when present. These request shapes follow the code and rules. Per-request timing, Firestore billed reads and egress were not sampled for this change.

Following reads up to 13 relationship rows to select an initial query. With 12 or fewer followed authors, the feed reads one indexed author-constrained page of up to 12 posts. Above that threshold, it reads a bounded chronological post window and batch-checks its author IDs, at the cost of potentially sparse results. Following does not fan out post writes or duplicate post bodies. The large-account and sparse-window latency and read ratios remain unmeasured.

Community requests a cover once it is within 128 CSS px of the scroll viewport. Small slots use the thumbnail. Large slots use the sharper display photo, and video uses its poster. In the responsive browser fixture, the same Supertree Grove file fetched a 35,782-byte thumbnail at 512 CSS px and a 292,844-byte display rendition at 1440 CSS px. The higher-resolution cover costs more transfer for the image in view. The browser receipt verifies the selected files. A separate cold scroll trace would be needed to quantify deferred fetch savings across a full feed. Evidence is in `.local/afterglow-following-responsive/chrome/receipt.json`.

The current receipts establish a cold-open reference, with additional workflow smoke coverage. Representative small and large datasets, feed pagination, search, place detail, ten-activity reorder, save/reaction/comment, Inbox, photo upload, share/revoke and deletion still need comparable read/write, listener, latency and payload measurements. Firestore document and index storage, cache hit rates, memory, network simulation, recovery and regional cost estimates remain open.

### Community feed listener sample

With 12 synthetic text posts by one author at 1440×900, Chrome and Edge each showed three active targets for each of post access, reaction count, own like and bookmark at the top, and five of each after scrolling to the last post. All targets tied to those posts were removed after navigating to Today. The observed peak across all tracked WebChannel targets was 27 in each run; Chrome observed 63 target additions and 62 removals, Edge 71 and 70. This counts logical SDK targets observed in request bodies, not billed reads, requests, bytes or active network connections; shared member/catalog/profile targets are included in the overall peak, and one unrelated target remained at the end. Receipts: `.local/afterglow-shared-offline/20261206-104430-361/chrome/receipt.json`, `.local/afterglow-shared-offline/20261206-104459-997/edge/receipt.json`. The first attempt saw zero targets because the observer used the redirected port instead of the browser's original port; it was rejected and not used. Reproduce with `scripts/test-shared-offline.ps1 -PreviewPort 7418 -Browser Chrome -FeedListeners` and the local preview running on 7418. This one small, same-author local fixture is not a production estimate or a before/after comparison; measure multiple authors, rapid scrolling, billed reads, latency and larger datasets before accepting the cost.

The individual feed/detail Save control previously re-read its bookmark after any save completed in the same repository, including saves of different items. It now re-reads only when its own key changes; its pending-state coordination remains shared. A two-story widget test verified that saving the first did not invoke the second story's bookmark read, and the existing two-control test verified both controls for the same item still synchronize. This is a call-count observation against a fake repository, not a measured Firestore or billing reduction. Chrome and Edge repeated the interactive isolated-emulator regression (`.local/afterglow-shared-offline/20261206-110053-548/chrome/`, `.local/afterglow-shared-offline/20261206-110139-159/edge/`); 32 Discovery tests, analysis and release build passed. Other Saved grids still use their own broader refresh strategies.

Today content grids now refresh the changed bookmark key instead of re-reading all entries whenever the shared coordinator reports a save. A two-item fake-repository widget test verified the unrelated key was not re-read, while existing pending-write, list-change, account-change and multiple-grid tests still passed (33 Discovery tests total). Chrome repeated the Community save/like workflow on an isolated emulator (`.local/afterglow-shared-offline/20261206-110654-377/chrome/receipt.json`); this browser check did not exercise a Today grid. Analysis and release build passed. A single-key server read replaces the prior bounded batch after a change; actual latency and billed reads on real workloads, concurrent key changes and browser testing of this grid optimization remain open.

The same 12-story workload was rerun with target additions classified by document type. At the first checkpoint, each browser had observed three additions each for reaction count, own-like and bookmark targets; after scrolling, each had observed 12 additions in each category. Chrome observed six post-target additions at the first checkpoint versus three in Edge, and 15 versus 12 after scrolling; the difference is not yet explained. Receipts: `.local/afterglow-shared-offline/20261206-110319-060/chrome/receipt.json` and `.local/afterglow-shared-offline/20261206-110347-648/edge/receipt.json`. SDK target reuse means these counts do not distinguish every `get` from a listener or establish billable reads. Repeat samples and measure actual server-side reads before choosing further optimizations.

## Profile saved stories listener

While the owner profile Saved stories tab is visible, the app keeps one bounded bookmark-page listener and one membership listener, plus up to four logical access subscriptions for each available post near the viewport (post, member, catalog and author). It resolves the received server snapshot rather than issuing a second bookmark-page query, and cancels both listeners when the Community branch is hidden. Each confirmed change may still resolve up to 20 post targets concurrently, with a page-local author cache and a second catalog identity check; listener reads, egress, billed costs and latency have not been measured. Two-tab and reconnect behavior was tested in the local emulator (`.local/afterglow-saved-cross-secure-1/{chrome,edge}/receipt.json`); this is not a production workload measurement.

The per-story access checks are bounded by the 20-item bookmark page but can create substantial listener and resolution work. The SDK may share subscriptions to the same document; actual active listener counts, billed reads, bytes and latency have not been measured. Measure and optimize this before acceptance without weakening live revocation checks.

### Twenty saved stories: before and after

On the same Windows machine and Chrome 158 described above, a release build and loopback Auth/Firestore emulators were used with 20 newly seeded fictional text posts by one author, all saved by the fixture owner. Five sequential browser runs measured the click on Saved stories to the first visible card and to the last card after automated scrolling. A Playwright observer counted Firestore Listen-channel add/remove target messages from that click to the last card. The files contain synthetic data and the seed is deleted after each run.

| Local measurement | Before, median of 5 | After, median of 5 |
| --- | ---: | ---: |
| First visible card | 943.5 ms | 438.4 ms |
| Last visible card, including scripted scrolling | 1,247.8 ms | 749.8 ms |
| Listen add-target messages | 86 | 68 |
| Peak concurrently observed targets | 25 | 25 |

The observed active targets at the final checkpoint comprised 20 post documents and one each for the bookmark query, member, catalog and shared author. Across each run 43 distinct document targets were observed; neither active targets nor unique document targets fell. The new page resolver starts up to 20 target reads concurrently, shares author reads within that page, and performs an additional catalog identity check. This trades a higher concurrency burst and one identity read for shorter local latency and fewer repeated target opens. The per-story access subscriptions remain in place. Samples and browser response receipts: `.local/afterglow-saved-load-baseline/chrome-{1..5}/receipt.json` and `.local/afterglow-saved-load-optimized/chrome-{1..5}/receipt.json`. Reproduce with `node firebase/tests/browser/afterglow.mjs 7418 <evidence-dir> afterglow --cold-only --profile-saved-load` against the documented isolated fixture.

These are lab timings, not production p95, billed reads or cost savings. They exclude cold sign-in, include Flutter layout and the scripted scroll, and use one author, text-only posts, a single viewport and local storage/network. Test multiple authors, real network conditions, larger datasets, media, memory, actual billing and listener teardown before acceptance.

### Twenty distinct authors and viewport-scoped access

A second synthetic workload used 20 available text stories from 20 fictional authors, again with 20 owner bookmarks and a 1440 × 900 viewport. The original implementation checked every available story while the tab was visible. The revised grid attaches a story access check as its card approaches the viewport, stops it after the card leaves the surrounding buffer, and rechecks before displaying it again. A generic keyboard-focusable placeholder provides a way to reach a card before its title is authorized.

| Chrome local measurement | All 20 checked, median of 5 | Viewport-scoped, median of 5 |
| --- | ---: | ---: |
| First visible card | 921.8 ms | 908.7 ms |
| Last visible card, including scripted scroll | 1,179.2 ms | 1,229.2 ms |
| Peak observed Listen targets | 44 | 33 |
| Listen add-target messages during traversal | 106 | 106 |
| Distinct document targets during traversal | 62 | 62 |

At the final scrolled checkpoint the old version had 20 post and 20 author targets, plus the member, catalog and bookmark-query targets; the revised version had 14 post and 14 author targets plus those three. The revised measurement waited one second for removals after the final card appeared; timings were recorded before that wait. No tracked fictional post/author targets remained after leaving Community in either case (40 before leaving in the old run; 28 in the revised run). The emulator was restarted and reseeded between the two batches, so these small lab samples are indicative, not a controlled production comparison. Traversing every card still opens every target and can add rechecks when scrolling back; no billing or long-session cost reduction is claimed. Raw receipts are `.local/afterglow-saved-many/chrome-{1..5}/receipt.json` and `.local/afterglow-saved-lazy-final-measure/chrome-{1..5}/receipt.json`. The observer counts outgoing add/remove messages, not server-side removals or billed reads. Reproduce with `node firebase/tests/browser/afterglow.mjs 7418 <evidence-dir> afterglow --cold-only --profile-saved-load --profile-saved-many-authors --profile-saved-lazy --profile-saved-teardown`.

Chrome and Edge checked that an offscreen withdrawn story was unavailable when scrolled back (`.local/afterglow-saved-offscreen-final/{chrome,edge}/receipt.json`) and that keyboard focus could reach the last story (`.local/afterglow-saved-lazy-keyboard-2/{chrome,edge}/receipt.json`). Chrome and Edge also checked one rapid wheel-scroll pattern (`.local/afterglow-saved-rapid-1/{chrome,edge}/receipt.json`). These tests do not cover every focus path, actual screen readers, varied scrolling devices, real networks, mixed media, billing or memory.
