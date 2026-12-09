
# B04 Explore, Community and Saved

B04 uses the closed Firebase Emulator fixture at `demo-tripmate-foundation`. The app uses one catalog release for destinations, places and guide pointers. Explore and Community resolve the same typed references, while Saved stores private relations to those references. The four primary destinations stay in one shell.

- Explore filters the bounded synthetic catalog locally. Post-title search covers the latest feed page. Each server query is limited to 20 records, with a stable ID tie-breaker for place, feed and Saved cursors.
- A guide preview names the exact version. A superseded version requires opening the current preview deliberately. Place facts distinguish observed, estimated, stale and unknown data. Changing the review date or rechecking rereads the current release and recalculates fact applicability.
- Feed and profile queries show current, published member content. Opening a post authorizes its actual current version and resolves its typed attachment separately. An author can remove their seeded post. The publisher rechecks removal in its transaction before updating pointers.
- Saved keys are deterministic by kind and target. A guide key includes the exact version. Save confirms a server transaction, and an unavailable relation remains removable. Previewing and bookmarking have no Trip write path. Trip creation and authoring new posts belong to their later build tasks.
- All images are bundled original raster illustrations of the fictional Porto Vela. The catalog manifest records attribution, eligible fields and the member display and storage permissions. Withdrawal suppresses affected records at publication boundaries. A declared withdrawal of an optional place field suppresses that field and retains the permitted projection. A versioned guide or post affected by a field withdrawal requires an eligible new version. Bundled illustrations remain local app assets. The Newsreader display font is bundled from the [Google Fonts revision](https://github.com/google/fonts/tree/991ce1de6075188e6b8977a5aa9fcd3610a4e946/ofl/newsreader) with its SIL Open Font License.

## Running the local checks

For the H2 host, the local emulator launcher accepts `-LowMemory` to cap its JVM heap and processor count. Use the existing SDK activation and Firebase Emulator workflow in the [starter README](../../../src/README.md). The interactive seed command now runs the B04 pipeline before publishing. The pipeline reconciles accepted and quarantined records and writes the deterministic release and data-quality report under `data/staged/b04/`. Its CLI accepts alternate synthetic input and output directories for evaluation. A rejected validation leaves the previous publication in place.

The existing `scripts/verify.ps1 -WithEmulator -WithWebBuild` runs the B03 regression and B04 Dart, pipeline and rules tests sequentially. Chrome and Android runtime evidence is collected under `docs/evidence/b04/` on the verification host. Keep cloud services disabled and leave inherited acceptance statuses for separate review.
