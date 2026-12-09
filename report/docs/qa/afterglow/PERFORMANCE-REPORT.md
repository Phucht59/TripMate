# Afterglow performance

## Latest QA snapshot · 2026-12-06

The newest seven-sample loopback Emulator run measured verified enrollment commit at **39.11 ms p50 / 175.32 ms p95 nearest-rank** and changing place-review transactions at **34.84 ms / 53.60 ms**. Each p95 is the maximum of seven sequential samples. These are Firestore Emulator SDK acknowledgments, not production network or full-screen interaction times. Receipt: `.local/afterglow-registration-flow/20261206-210019-700/receipt.json`.

The manual browser pass saw a blank first screenshot immediately after opening the local preview; the sandbox sign-in appeared after an approximately three-second wait. This single observation is not a stable timing measurement. No performance workload or build was run during this reporting pass. Existing coverage and open metrics remain below and in [Data efficiency](DATA-EFFICIENCY-REPORT.md).

The baseline and current fixture builds were measured through their normal release entry points with Chrome and the same local Auth and Firestore dataset. Seven paired runs measured first interactive sign-in and Today readiness. Afterglow's median rose by 183 ms to sign-in and 67 ms from sign-in to Today in this sample. The build now excludes 969,156 bytes of unused font families from the startup manifest. Raw browser receipts, payload totals and reproduction steps are in the [data efficiency report](DATA-EFFICIENCY-REPORT.md).

The local Quick Create interruption trace covers open, close, reopen and a short settling window. It records renderer work and browser events between the two supplied user-timing marks. The current capture is `.local/afterglow-motion-current/chrome/quick-create-trace.json`. Run the command in [motion QA](MOTION-QA.md) to inspect it in Chrome Performance. The single capture includes test-driver time and cannot establish a p95 frame budget or field responsiveness.

The isolated real-account workload measured seven enrollment batches and seven review-save transactions under the verified production rules path. Enrollment commit latency was 33.19 ms p50 / 149.64 ms p95 nearest-rank; review transaction latency was 39.53 ms / 72.01 ms. Each p95 is the maximum of seven samples; the first enrollment sample includes a cold connection. This times local SDK acknowledgments, not Auth email delivery, the Flutter screen or a production network. Dataset, raw samples and reproduction are in the [data efficiency report](DATA-EFFICIENCY-REPORT.md#real-account-enrollment-and-review-samples).

The Chrome run rendered the video poster before the member requested the MP4. This moves the full video fetch outside the normal feed path. Private images and video use uncached scoped reads. Content sizes and latency under representative concurrent media, thread and feed loads remain unmeasured.

Open coverage includes LCP, INP and CLS field metrics, warm repeat visits, slow links, memory soak, scrolling through a large feed, timeline reorder, viewer rechecks and per-workflow Firestore latency. [Required workloads](DATA-EFFICIENCY-REPORT.md#measurements-still-required)
